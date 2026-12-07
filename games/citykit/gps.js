/* ZEV GPS: street names, shortest route along the road grid, turn-by-turn directions, a glowing route
   painted on the street (chevrons for the next stretch), a light beam at the destination, and helpers to draw
   the route on the minimap and the phone map. Optional voice ("Turn right in 300 feet").
   Used by Dream City Takeover. */
import { THREE } from './citykit.js?v=45';

const AVES = ['Ocean Dr', 'Palm Ave', 'Coral Ave', 'Sunset Blvd', 'Neon Ave', 'Harbor Ave', 'Bayview Ave', 'Dream Pkwy', 'Skyline Ave', 'Vista Ave'];
const STS = ['Marina St', 'Mango St', 'Vine St', 'Main St', 'Lotus St', 'Pearl St', 'Bay St', 'Gulf St', 'Shell St', 'Reef St'];
export const feet = (m) => { const f = m * 3.28; return f < 900 ? `${Math.max(50, Math.round(f / 50) * 50)} ft` : `${(f / 5280).toFixed(1)} mi`; };

export class GPS {
  constructor(scene, city, opts = {}) {
    this.city = city; this.scene = scene; this.o = Object.assign({ col: '#b45cff', voice: false }, opts);
    this.N = city.N; this.R = city.roadsX; this.dest = null; this.pts = []; this.steps = []; this.len = 0; this.t = 0; this.lastSaid = ''; this.info = null;
    this.names = { x: this.R.map((_, i) => AVES[i % AVES.length]), z: this.R.map((_, i) => STS[i % STS.length]) };
    // chevrons painted on the road: one instanced mesh, re-laid along the route each update
    const sh = new THREE.Shape(); sh.moveTo(0, 0.9); sh.lineTo(0.9, -0.2); sh.lineTo(0.55, -0.45); sh.lineTo(0, 0.25); sh.lineTo(-0.55, -0.45); sh.lineTo(-0.9, -0.2); sh.closePath();
    const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2);
    this.MAX = 60; this.chev = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: this.o.col, transparent: true, opacity: 0.85, depthWrite: false }), this.MAX); this.chev.count = 0; this.chev.frustumCulled = false; this.chev.renderOrder = 2; scene.add(this.chev);
    // destination beacon
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 70, 20, 1, true), new THREE.MeshBasicMaterial({ color: this.o.col, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.beam.visible = false; scene.add(this.beam);
    this.pin = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.18, 8, 36), new THREE.MeshBasicMaterial({ color: this.o.col })); this.pin.rotation.x = Math.PI / 2; this.pin.visible = false; scene.add(this.pin);
    // big turn arrow that floats over the next corner
    const mk = (ch) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = this.o.col; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '900 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    this.arrowTex = { right: mk('↱'), left: mk('↰') };
    this.sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.arrowTex.right, depthTest: false, transparent: true })); this.sign.renderOrder = 5; this.sign.visible = false; scene.add(this.sign);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.sc = new THREE.Vector3(1, 1, 1);
  }
  // nearest point on the road grid: {x, z, ax: 'x'|'z' (road runs along z for 'x' roads), i (road index), a, b (node indices along it)}
  snap(x, z) {
    const R = this.R, lo = R[0], hi = R[R.length - 1], cl = (v) => Math.max(lo, Math.min(hi, v));
    let best = null;
    R.forEach((rx, i) => { const zz = cl(z), d = Math.hypot(x - rx, z - zz); if (!best || d < best.d) best = { d, x: rx, z: zz, ax: 'x', i }; });
    R.forEach((rz, j) => { const xx = cl(x), d = Math.hypot(x - xx, z - rz); if (!best || d < best.d) best = { d, x: xx, z: rz, ax: 'z', i: j }; });
    const along = best.ax === 'x' ? best.z : best.x; let k = 0; while (k < R.length - 2 && R[k + 1] < along) k++; best.a = k; best.b = k + 1; return best;
  }
  name(s) { return s.ax === 'x' ? this.names.x[s.i] : this.names.z[s.i]; }
  nodeXY(n) { return { x: this.R[n % (this.N + 1)], z: this.R[Math.floor(n / (this.N + 1))] }; }
  // shortest route along the road grid. Dijkstra over (corner, heading) so every turn costs a little:
  // routes take long straight runs instead of zig-zagging, and a U-turn is only suggested when it really pays off.
  route(from, to) {
    const N1 = this.N + 1, R = this.R, s = this.snap(from.x, from.z), e = this.snap(to.x, to.z), id = (i, j) => j * N1 + i, TURN = 18, UT = 140;
    const turnCost = (a, b) => (a < 0 || a === b ? 0 : a === (b ^ 1) ? UT : TURN);
    if (s.ax === e.ax && s.i === e.i && s.a === e.a) return this.build([from, s, e, to]);
    // the two corners at the ends of a road point: [corner, metres, heading when driving from the point to that corner]  (0 +x, 1 -x, 2 +z, 3 -z)
    const ends = (p) => (p.ax === 'x' ? [[id(p.i, p.a), Math.abs(p.z - R[p.a]), 3], [id(p.i, p.b), Math.abs(p.z - R[p.b]), 2]] : [[id(p.a, p.i), Math.abs(p.x - R[p.a]), 1], [id(p.b, p.i), Math.abs(p.x - R[p.b]), 0]]);
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]], M = N1 * N1 * 4, dist = new Float64Array(M).fill(1e9), prev = new Int32Array(M).fill(-1), done = new Uint8Array(M);
    for (const [n, c, d] of ends(s)) { const k = n * 4 + d, v = c + turnCost(this.hd, d); if (v < dist[k]) { dist[k] = v; prev[k] = -2; } }
    for (;;) { let u = -1, ud = 1e9; for (let k = 0; k < M; k++) if (!done[k] && dist[k] < ud) { ud = dist[k]; u = k; } if (u < 0) break; done[u] = 1;
      const n = u >> 2, d = u & 3, i = n % N1, j = Math.floor(n / N1);
      for (let nd = 0; nd < 4; nd++) { const a = i + DIRS[nd][0], b = j + DIRS[nd][1]; if (a < 0 || b < 0 || a >= N1 || b >= N1) continue;
        const v = id(a, b) * 4 + nd, w = ud + Math.abs(R[a] - R[i]) + Math.abs(R[b] - R[j]) + turnCost(d, nd); if (w < dist[v]) { dist[v] = w; prev[v] = u; } } }
    let best = -1, bc = 1e9;
    for (const [n, c, d] of ends(e)) for (let hd = 0; hd < 4; hd++) { const k = n * 4 + hd, v = dist[k] + c + turnCost(hd, d ^ 1); if (v < bc) { bc = v; best = k; } }
    const path = []; for (let k = best; k >= 0; k = prev[k]) { const q = this.nodeXY(k >> 2); const l = path[0]; if (!l || l.x !== q.x || l.z !== q.z) path.unshift(q); }
    return this.build([from, s, ...path, e, to]);
  }
  build(raw) {
    const pts = []; for (const p of raw) { const q = { x: p.x, z: p.z }; const l = pts[pts.length - 1]; if (!l || Math.hypot(l.x - q.x, l.z - q.z) > 0.5) pts.push(q); }
    // drop points in the middle of straight runs
    const out = [pts[0]]; for (let k = 1; k < pts.length - 1; k++) { const a = out[out.length - 1], b = pts[k], c = pts[k + 1], cr = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x); if (Math.abs(cr) > 1) out.push(b); } if (pts.length > 1) out.push(pts[pts.length - 1]);
    let len = 0; for (let k = 1; k < out.length; k++) len += Math.hypot(out[k].x - out[k - 1].x, out[k].z - out[k - 1].z);
    // turns: at every corner, left / right and the street you turn onto
    const steps = []; for (let k = 1; k < out.length - 1; k++) { const a = out[k - 1], b = out[k], c = out[k + 1], d1x = b.x - a.x, d1z = b.z - a.z, d2x = c.x - b.x, d2z = c.z - b.z, cr = d2x * d1z - d2z * d1x;
      if (Math.hypot(d2x, d2z) < 6 && k === out.length - 2) continue;   // the last little hop from the road to the door is not a turn
      const onto = this.snap((b.x + c.x) / 2, (b.z + c.z) / 2); steps.push({ x: b.x, z: b.z, turn: cr > 0 ? 'left' : 'right', street: this.name(onto) }); }
    const L = out[out.length - 1]; steps.push({ x: L.x, z: L.z, turn: 'arrive', street: '' });
    // which side of the street the destination is on
    let side = 'ahead'; if (out.length >= 3) { const a = out[out.length - 3], b = out[out.length - 2], ux = b.x - a.x, uz = b.z - a.z, vx = L.x - b.x, vz = L.z - b.z; if (Math.hypot(vx, vz) > 2.5) side = (vx * uz - vz * ux) > 0 ? 'left' : 'right'; }
    return { pts: out, len, steps, side };
  }
  set(dest, label = '') { if (!dest) { this.clear(); return; } const ch = !this.dest || Math.hypot(this.dest.x - dest.x, this.dest.z - dest.z) > 2; this.dest = { x: dest.x, z: dest.z, label: label || dest.label || '' }; if (ch) { this.t = 0; this.lastSaid = ''; this.pts = []; this.rer = 0; } }
  clear() { this.dest = null; this.pts = []; this.steps = []; this.info = null; this.chev.count = 0; this.beam.visible = this.pin.visible = this.sign.visible = false; this.rer = 0; }
  offRoute(pos) { const P = this.pts; if (P.length < 2) return 0; let best = 1e9; for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((pos.x - a.x) * dx + (pos.z - a.z) * dz) / L2)); best = Math.min(best, Math.hypot(a.x + dx * t - pos.x, a.z + dz * t - pos.z)); } return best; }
  // call every frame; pos {x,z}, speed (m/s) -> info { arrow, text, sub, dist, eta, street, then, reroute }
  update(dt, pos, speed = 0, time = 0) {
    if (!this.dest) return null; this.t -= dt; this.rer = Math.max(0, (this.rer || 0) - dt);
    // which way we are heading (so the route doesn't tell you to pull a U-turn every time you pass a corner)
    if (this.lp) { const mx = pos.x - this.lp.x, mz = pos.z - this.lp.z; if (Math.hypot(mx, mz) > 0.4) { const ml = Math.hypot(mx, mz); this.hv = { x: mx / ml, z: mz / ml }; this.hd = speed > 2.5 ? (Math.abs(mx) > Math.abs(mz) ? (mx > 0 ? 0 : 1) : (mz > 0 ? 2 : 3)) : -1; this.lp = { x: pos.x, z: pos.z }; } } else { this.lp = { x: pos.x, z: pos.z }; this.hd = -1; }
    if (speed < 1) this.hd = -1;
    if (this.t <= 0) { this.t = 0.4;
      if (this.pts.length > 1 && this.offRoute(pos) > 14 && !this.rer) { this.rer = 2; if (this.o.voice) this.say('Rerouting'); }
      const r = this.route(pos, this.dest); this.pts = r.pts; this.steps = r.steps; this.len = r.len; this.side = r.side; }
    const d = this.dest, near = Math.hypot(pos.x - d.x, pos.z - d.z); this.beam.visible = near > 14; this.pin.visible = true; this.beam.material.opacity = 0.22 * Math.min(1, Math.max(0, (near - 14) / 30)); this.beam.position.set(d.x, 35, d.z);   // fade the light column as you get close: never look through it this.pin.position.set(d.x, 0.4 + Math.sin(time * 3) * 0.2, d.z); this.pin.rotation.z = time;
    // distance left along the route from where we are
    let left = 0; for (let k = 1; k < this.pts.length; k++) left += Math.hypot(this.pts[k].x - this.pts[k - 1].x, this.pts[k].z - this.pts[k - 1].z);
    const si = Math.max(0, this.steps.findIndex((s) => Math.hypot(s.x - pos.x, s.z - pos.z) > 7)), st = this.steps[si] || this.steps[this.steps.length - 1], nx = this.steps[si + 1];
    let toStep = 0; { let k = 1; for (; k < this.pts.length; k++) { toStep += Math.hypot(this.pts[k].x - this.pts[k - 1].x, this.pts[k].z - this.pts[k - 1].z); if (this.pts[k].x === st.x && this.pts[k].z === st.z) break; } }
    const here = this.snap(pos.x, pos.z), AR = { right: '↱', left: '↰', arrive: '🏁' }, arrow = AR[st.turn];
    const sideTxt = this.side && this.side !== 'ahead' ? ` on your ${this.side}` : '';
    const text = this.rer ? 'Rerouting…' : st.turn === 'arrive' ? (left < 12 ? 'You have arrived' : `Destination in ${feet(left)}`) : toStep < 25 ? `Turn ${st.turn} now` : `Turn ${st.turn} in ${feet(toStep)}`;
    // "then": the turn right after this one, when they come close together
    const then = nx && st.turn !== 'arrive' && Math.hypot(nx.x - st.x, nx.z - st.z) < 90 ? (nx.turn === 'arrive' ? `then arrive${sideTxt}` : `then ${AR[nx.turn]} ${nx.street}`) : '';
    const sp = Math.max(speed, 4), eta = left / (speed > 6 ? sp : 5.5);
    this.info = { arrow: this.rer ? '⟳' : arrow, text, sub: st.turn === 'arrive' ? (d.label || 'Destination') + sideTxt : `onto ${st.street}`, dist: left, eta, street: this.name(here), near: toStep, turn: st.turn, then, reroute: !!this.rer };
    // voice: a heads-up a block out, then "turn now" at the corner, then the arrival side
    // what the turn really is from where the car is pointing (the route's own corner maths can be thrown off by lane offsets and snapping)
    const realTurn = () => { const P = this.pts; let k = P.findIndex((q) => q.x === st.x && q.z === st.z); if (k < 0 || k >= P.length - 1 || !this.hv || speed < 2) return st.turn; const ox = P[k + 1].x - P[k].x, oz = P[k + 1].z - P[k].z, ol = Math.hypot(ox, oz) || 1, hx = this.hv.x, hz = this.hv.z;
      const dot = (hx * ox + hz * oz) / ol, cr = (ox * hz - oz * hx) / ol; if (dot > 0.82) return 'straight'; if (dot < -0.7) return 'uturn'; return cr > 0 ? 'left' : 'right'; };
    const stepKey = st.turn + st.x + st.z; this.stable = this.lastStep === stepKey ? (this.stable || 0) + dt : 0; this.lastStep = stepKey;
    if (this.o.voice && 'speechSynthesis' in window && !this.rer && this.stable > 0.8) { const key = st.turn + st.x + st.z;
      if (st.turn !== 'arrive') { const rt = realTurn(); if (rt === 'straight') { /* already lined up with the next road: nothing to say */ } else {
        const word = rt === 'uturn' ? 'make a U-turn' : `turn ${rt}`;
        if (toStep > 55 && toStep < 140 && this.lastSaid !== 'far' + key && this.lastSaid !== key) { this.lastSaid = 'far' + key; this.say(`In ${feet(toStep).replace('ft', 'feet').replace('mi', 'miles')}, ${word} onto ${st.street}`); }
        else if (toStep <= 40 && toStep > 6 && this.lastSaid !== key) { this.lastSaid = key; this.say(word.charAt(0).toUpperCase() + word.slice(1) + (nx && nx.turn !== 'arrive' && Math.hypot(nx.x - st.x, nx.z - st.z) < 90 ? `, then ${nx.turn}` : '')); } } }
      else if (left < 30 && this.lastSaid !== 'arr' + d.x) { this.lastSaid = 'arr' + d.x; this.say(`Your destination is${sideTxt || ' ahead'}`); } }
    this.layChevrons(pos, time);
    // floating turn arrow over the next corner
    if (st.turn !== 'arrive' && toStep < 170 && toStep > 9) { this.sign.visible = true; this.sign.material.map = this.arrowTex[st.turn]; this.sign.position.set(st.x, 5.5 + Math.sin(time * 2.5) * 0.3, st.z); const s = 4 + Math.min(4, toStep / 30); this.sign.scale.set(s, s, 1); } else this.sign.visible = false;
    return this.info;
  }
  say(t) { try { const u = new SpeechSynthesisUtterance(t); u.rate = 1.05; u.pitch = 1; u.volume = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
  layChevrons(pos, time) {
    // walk the route from the player, dropping a chevron every 4.5 m for ~180 m, pulsing forward
    let n = 0, carry = (time * 6) % 4.5; const P = this.pts;
    for (let k = 1; k < P.length && n < this.MAX; k++) { const a = P[k - 1], b = P[k], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 0.01) continue; const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, yaw = Math.atan2(ux, uz);
      for (let s = carry; s < L && n < this.MAX; s += 4.5) { const x = a.x + ux * s, z = a.z + uz * s; if (k === 1 && s < 3) continue; this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw); this.v.set(x, 0.34, z); const f = 1 - n / this.MAX; this.sc.set(1.1 * f + 0.4, 1, 1.1 * f + 0.4); this.m4.compose(this.v, this.q, this.sc); this.chev.setMatrixAt(n++, this.m4); }
      carry = (carry - L) % 4.5; if (carry < 0) carry += 4.5; }
    this.chev.count = n; this.chev.instanceMatrix.needsUpdate = true;
  }
  // draw the route in world coordinates on a 2D context already transformed to the map (s = px per metre)
  drawRoute(g, s, w = 5) { if (!this.pts.length) return; g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = w + 3; g.beginPath(); this.pts.forEach((p, k) => (k ? g.lineTo(p.x * s, p.z * s) : g.moveTo(p.x * s, p.z * s))); g.stroke(); g.strokeStyle = this.o.col; g.lineWidth = w; g.stroke(); g.restore(); }
}
