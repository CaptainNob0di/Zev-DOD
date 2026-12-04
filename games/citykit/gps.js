/* ZEV GPS: street names, shortest route along the road grid, turn-by-turn directions, a glowing route
   painted on the street (chevrons for the next stretch), a light beam at the destination, and helpers to draw
   the route on the minimap and the phone map. Optional voice ("Turn right in 300 feet").
   Used by Dream City Takeover. */
import { THREE } from './citykit.js?v=18';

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
  route(from, to) {
    const N1 = this.N + 1, R = this.R, s = this.snap(from.x, from.z), e = this.snap(to.x, to.z), id = (i, j) => j * N1 + i;
    const ends = (p) => (p.ax === 'x' ? [[id(p.i, p.a), Math.abs(p.z - R[p.a])], [id(p.i, p.b), Math.abs(p.z - R[p.b])]] : [[id(p.a, p.i), Math.abs(p.x - R[p.a])], [id(p.b, p.i), Math.abs(p.x - R[p.b])]]);
    // same road segment: straight shot
    if (s.ax === e.ax && s.i === e.i && s.a === e.a) return this.build([from, s, e, to]);
    const dist = new Array(N1 * N1).fill(1e9), prev = new Array(N1 * N1).fill(-1), done = new Array(N1 * N1).fill(false);
    for (const [n, c] of ends(s)) { dist[n] = c; prev[n] = -2; }
    const endC = new Map(ends(e));
    for (;;) { let u = -1, ud = 1e9; for (let n = 0; n < dist.length; n++) if (!done[n] && dist[n] < ud) { ud = dist[n]; u = n; } if (u < 0) break; done[u] = true;
      const i = u % N1, j = Math.floor(u / N1);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N1 || b >= N1) continue; const v = id(a, b), w = Math.abs(R[a] - R[i]) + Math.abs(R[b] - R[j]); if (ud + w < dist[v]) { dist[v] = ud + w; prev[v] = u; } } }
    let bestN = -1, bc = 1e9; for (const [n, c] of endC) if (dist[n] + c < bc) { bc = dist[n] + c; bestN = n; }
    const path = []; for (let n = bestN; n >= 0; n = prev[n]) path.unshift(this.nodeXY(n));
    return this.build([from, s, ...path, e, to]);
  }
  build(raw) {
    const pts = []; for (const p of raw) { const q = { x: p.x, z: p.z }; const l = pts[pts.length - 1]; if (!l || Math.hypot(l.x - q.x, l.z - q.z) > 0.5) pts.push(q); }
    // drop points in the middle of straight runs
    const out = [pts[0]]; for (let k = 1; k < pts.length - 1; k++) { const a = out[out.length - 1], b = pts[k], c = pts[k + 1], cr = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x); if (Math.abs(cr) > 1) out.push(b); } if (pts.length > 1) out.push(pts[pts.length - 1]);
    let len = 0; for (let k = 1; k < out.length; k++) len += Math.hypot(out[k].x - out[k - 1].x, out[k].z - out[k - 1].z);
    // turns: at every corner, left / right and the street you turn onto
    const steps = []; for (let k = 1; k < out.length - 1; k++) { const a = out[k - 1], b = out[k], c = out[k + 1], d1x = b.x - a.x, d1z = b.z - a.z, d2x = c.x - b.x, d2z = c.z - b.z, cr = d2x * d1z - d2z * d1x;
      const onto = this.snap((b.x + c.x) / 2, (b.z + c.z) / 2); steps.push({ x: b.x, z: b.z, turn: cr > 0 ? 'left' : 'right', street: this.name(onto) }); }
    steps.push({ x: out[out.length - 1].x, z: out[out.length - 1].z, turn: 'arrive', street: '' });
    return { pts: out, len, steps };
  }
  set(dest, label = '') { if (!dest) { this.clear(); return; } const ch = !this.dest || Math.hypot(this.dest.x - dest.x, this.dest.z - dest.z) > 2; this.dest = { x: dest.x, z: dest.z, label: label || dest.label || '' }; if (ch) { this.t = 0; this.lastSaid = ''; } }
  clear() { this.dest = null; this.pts = []; this.steps = []; this.info = null; this.chev.count = 0; this.beam.visible = this.pin.visible = false; }
  // call every frame; pos {x,z}, speed (m/s) -> info { arrow, text, sub, dist, eta, street }
  update(dt, pos, speed = 0, time = 0) {
    if (!this.dest) return null; this.t -= dt;
    if (this.t <= 0) { this.t = 0.4; const r = this.route(pos, this.dest); this.pts = r.pts; this.steps = r.steps; this.len = r.len; }
    const d = this.dest; this.beam.visible = this.pin.visible = true; this.beam.position.set(d.x, 35, d.z); this.pin.position.set(d.x, 0.4 + Math.sin(time * 3) * 0.2, d.z); this.pin.rotation.z = time;
    // distance left along the route from where we are
    let left = 0; for (let k = 1; k < this.pts.length; k++) left += Math.hypot(this.pts[k].x - this.pts[k - 1].x, this.pts[k].z - this.pts[k - 1].z);
    const st = this.steps.find((s) => Math.hypot(s.x - pos.x, s.z - pos.z) > 7) || this.steps[this.steps.length - 1];
    let toStep = 0; { let k = 1; for (; k < this.pts.length; k++) { toStep += Math.hypot(this.pts[k].x - this.pts[k - 1].x, this.pts[k].z - this.pts[k - 1].z); if (this.pts[k].x === st.x && this.pts[k].z === st.z) break; } }
    const here = this.snap(pos.x, pos.z), arrow = st.turn === 'right' ? '↱' : st.turn === 'left' ? '↰' : '🏁';
    const text = st.turn === 'arrive' ? (left < 12 ? 'You have arrived' : `Destination in ${feet(left)}`) : `Turn ${st.turn} in ${feet(toStep)}`;
    const sp = Math.max(speed, 4), eta = left / (speed > 6 ? sp : 5.5);
    this.info = { arrow, text, sub: st.turn === 'arrive' ? (d.label || 'Destination') : `onto ${st.street}`, dist: left, eta, street: this.name(here), near: toStep, turn: st.turn };
    // voice: say each instruction once, when it gets close
    if (this.o.voice && 'speechSynthesis' in window) { const key = st.turn + st.x + st.z; if (st.turn !== 'arrive' && toStep < 90 && this.lastSaid !== key) { this.lastSaid = key; this.say(`Turn ${st.turn} onto ${st.street}`); } else if (st.turn === 'arrive' && left < 25 && this.lastSaid !== 'arr' + d.x) { this.lastSaid = 'arr' + d.x; this.say('You have arrived'); } }
    this.layChevrons(pos, time);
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
