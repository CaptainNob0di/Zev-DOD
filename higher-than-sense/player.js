// Collision (signed distance fields), movement and the procedural character.
import * as THREE from 'three';
import { mat } from './tex.js';
import { buildBody } from './cast.js';
import { castOf, dressUp } from './closet.js';
const { sin, cos, PI, max, min, hypot, abs } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = .34, SPH = [R, .85, 1.36];
export class Physics {
  constructor(props) {
    this.t = 0; this.near = []; this._o = { p: V(), yaw: 0, roll: 0 }; this.setup(props);
  }
  setup(props) {
    this.props = props;
    for (const p of props) { p.M = new THREE.Matrix4(); p.prev = new THREE.Matrix4(); p.rad = 0; p.drop = 0; for (const c of p.cols) { c.w = V(); c.wq = new THREE.Quaternion(); c.prop = p; const d = c.d; c.br = c.t === 'b' ? hypot(...d) : c.t === 'c' ? hypot(d[0], d[1]) : d[0]; p.rad = max(p.rad, c.p.length() + (c.t === 'k' ? 0 : c.br)); if (c.t === 'k') p.rad = max(p.rad, 5); } this.pose(p, 0, true); p.prev.copy(p.M); }
  }
  pose(p, t, force) {
    if (!p.anim && !p.crumble && !force) return; const o = this._o; o.p.set(0, 0, 0); o.yaw = 0; o.roll = 0; p.prev.copy(p.M); if (p.anim) p.anim(t, o);
    const cy = cos(p.yaw), sy = sin(p.yaw), g = p.g; let y = o.p.y; if (p.crumble && p.touch) { const a = t - p.touch, H = p.hold || .9; if (a > H) y -= (a - H) ** 2 * 14; if (a > H && !p.fell) { p.fell = 1; this.onCrack?.(); } if (a > 5) { p.touch = 0; p.fell = 0; y = o.p.y; } else if (a < H) o.p.x += sin(a * 70) * .025; }
    g.position.set(p.base.x + o.p.x * cy + o.p.z * sy, p.base.y + y, p.base.z - o.p.x * sy + o.p.z * cy); g.rotation.set(o.roll, p.yaw + o.yaw, 0, 'YXZ'); g.updateMatrix(); p.M.copy(g.matrix);
    if (force) p.prev.copy(p.M); const iq = g.quaternion; for (const c of p.cols) { c.w.copy(c.p).applyMatrix4(p.M); c.wq.copy(iq).multiply(c.q).invert(); }
  }
  gather(pos, r = 4.5) { this.near.length = 0; for (const p of this.props) { const b = p.base, d = p.rad + r + (p.anim ? 3 : 0); if (abs(b.y - pos.y) < d + 3 && (b.x - pos.x) ** 2 + (b.z - pos.z) ** 2 < d * d) for (const c of p.cols) this.near.push(c); } }
  sdf(c, x, y, z) {
    x -= c.w.x; y -= c.w.y; z -= c.w.z; const q = c.wq, d = c.d, tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x); const X = x + q.w * tx + q.y * tz - q.z * ty, Y = y + q.w * ty + q.z * tx - q.x * tz, Z = z + q.w * tz + q.x * ty - q.y * tx; let a, b, e;
    switch (c.t) { case 'b': a = abs(X) - d[0]; b = abs(Y) - d[1]; e = abs(Z) - d[2]; return hypot(max(a, 0), max(b, 0), max(e, 0)) + min(max(a, b, e), 0); case 'c': a = hypot(X, Z) - d[0]; b = abs(Y) - d[1]; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0); case 's': return hypot(X, Y, Z) - d[0]; default: return max(hypot(X, Y, Z) - d[0], d[1] - Y); }
  }
  normal(c, x, y, z, o) { const e = .002; return o.set(this.sdf(c, x + e, y, z) - this.sdf(c, x - e, y, z), this.sdf(c, x, y + e, z) - this.sdf(c, x, y - e, z), this.sdf(c, x, y, z + e) - this.sdf(c, x, y, z - e)).normalize(); }
  dist(x, y, z) { let m = y; this.hit = null; for (const c of this.near) { const d = this.sdf(c, x, y, z); if (d < m) { m = d; this.hit = c; } } return m; }
  ray(o, d, L, r = .15) { let t = 0; for (let i = 0; i < 40 && t < L; i++) { const k = this.dist(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t) - r; if (k < .01) return t; t += max(k, .03); } return L; }
}
export class Player {
  constructor(ph) { this.ph = ph; this.pos = V(); this.vel = V(); this.carry = V(); this.yaw = 0; this.n = V(); this._a = V(); this._m = new THREE.Matrix4(); this.g = 21; this.reset(V(11, .1, -3)); }
  reset(p) { this.pos.copy(p); this.vel.set(0, 0, 0); this.carry.set(0, 0, 0); this.ground = null; this.on = false; this.coy = 0; this.buf = 0; this.mantle = null; this.glide = 0; this.air = 1; this.gliding = false; this.peak = p.y; this.roll = 0; this.dist = 0; this.held = false; this.lastProp = null; this.want = this.jumping = false; this.ropeL = 7.2; this.taut = 0; this.storm = 0; this.ledge = p.y; this.cling = null; this.clW = 0; this.grip = 1; }
  // inp: {x,z (world wish, len<=1), run, jump(held), press(edge)}
  step(dt, inp) {
    const ph = this.ph, p = this.pos, v = this.vel, ev = this.ev = this.ev || []; if (!this.npc) ph.t += dt; ph.gather(p); const seen = new Set(); for (const c of ph.near) if (!seen.has(c.prop)) { seen.add(c.prop); if (!this.npc || c.prop.stamp !== ph.t) ph.pose(c.prop, ph.t); c.prop.stamp = ph.t; }
    if (inp.press) this.buf = .13; else this.buf -= dt; if (this.roll > 0) this.roll -= dt;
    if (this.clW > 0) this.clW -= dt; if (this.mantle) this.cling = null; else if (this.cling) return this.clingStep(dt, inp, ev);
    if (this.mantle) { const m = this.mantle; m.t += dt / m.d; const k = min(1, m.t), to = this._a.copy(m.to); if (m.prop) to.applyMatrix4(m.prop.M); const up = min(1, k * 1.55), fw = max(0, (k - .45) / .55), ob = m.out ? sin(PI * min(1, k * 1.02)) ** .7 * m.out : 0; p.set(m.from.x + (to.x - m.from.x) * fw * fw, m.from.y + (to.y - m.from.y) * (1 - (1 - up) ** 2), m.from.z + (to.z - m.from.z) * fw * fw); if (ob > 0) { p.x += m.nx * ob; p.z += m.nz * ob; } if (k >= 1 && m.prop?.bounce) { this.mantle = null; this.ground = null; this.lastProp = m.prop; v.set(0, m.prop.bounce, 0); this.on = false; this.coy = 0; m.prop.squash = 1; this.glide = 0; this.ledge = this.peak = p.y; ev.push(['bounce']); return; } if (k >= 1) { this.mantle = null; v.set(0, 0, 0); this.on = true; this.ground = m.prop; this.coy = .12; this.glide = 0; this.peak = p.y; } return; }
    if (this.on && this.ground && (this.ground.anim || this.ground.crumble)) { const g = this.ground, a = this._a.copy(p).applyMatrix4(this._m.copy(g.prev).invert()).applyMatrix4(g.M); this.carry.copy(a).sub(p).divideScalar(dt); if (this.carry.length() < 30) p.copy(a); else this.carry.set(0, 0, 0); } else if (this.on) this.carry.set(0, 0, 0);
    this.brace = !!(inp.brace && this.on && this.links); if (this.brace) { inp = { ...inp, x: 0, z: 0, press: false }; this.buf = 0; }
    const ice = this.on && this.ground?.ice && !this.brace, sp = (inp.run ? 8.6 : 5.6) * (this.roll > 0 ? .35 : 1), acc = this.on ? (ice ? 7 : 55) : this.gliding ? 26 : 17, il = hypot(inp.x, inp.z);
    let wx = inp.x * sp, wz = inp.z * sp; if (this.on || il > .1) { const dx = wx - v.x, dz = wz - v.z, l = hypot(dx, dz), s = min(l, acc * dt); if (l > 1e-5) { v.x += dx / l * s; v.z += dz / l * s; } }
    if (il > .1) { let d = Math.atan2(inp.x, inp.z) - this.yaw; d = Math.atan2(sin(d), cos(d)); this.yaw += d * min(1, dt * 13); }
    this.coy = this.on ? .13 : this.coy - dt;
    if (this.buf > 0 && this.coy > 0) { v.y = 8.6; v.x += this.carry.x; v.z += this.carry.z; if (this.carry.y > 0) v.y += min(this.carry.y, 2); this.on = false; this.coy = 0; this.buf = 0; this.jumping = true; ev.push(['jump']); }
    if (this.jumping && !inp.jump && v.y > 3) { v.y = 3; this.jumping = false; } if (v.y <= 0) this.jumping = false;
    if (inp.press && !this.on && this.coy <= 0) this.want = true; if (!inp.jump) this.want = false;
    const drop = this.ledge - p.y; if (inp.jump && drop > 3.5 && v.y < -4 && !this.noAuto) this.want = true; this.glideMax = 4.5 + (drop > 8 ? 3.5 : 0) + this.storm; const gl = this.want && this.taut <= 0 && v.y < 0 && this.glide < this.glideMax && !this.on; if (gl && !this.gliding) ev.push(['glide']); this.gliding = gl; if (gl) { this.glide += dt; const sink = this.storm ? 1.5 : 2.3; v.y = max(v.y, -sink - max(0, -v.y - sink) * Math.exp(-dt * 9)); this.peak = min(this.peak, p.y + 6); }
    v.y -= this.g * dt * (gl ? .35 : 1); if (v.y < -55) v.y = -55; if (this.links) this.rope(dt, inp); const was = this.on, ox = p.x, oz = p.z; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; this.on = false; let gp = null; const pv = v.y;
    for (let it = 0; it < 3; it++) { let any = false; const ln = ph.near.length; for (let i = -1; i < ln; i++) { const c = i < 0 ? null : ph.near[i]; for (let s = 0; s < 3; s++) { const y = p.y + SPH[s], d = (c ? ph.sdf(c, p.x, y, p.z) : y) - R; if (d < 0) { const n = c ? ph.normal(c, p.x, y, p.z, this.n) : this.n.set(0, 1, 0); p.addScaledVector(n, -d); const vn = v.dot(n); if (n.y > .55) { this.on = true; gp = c ? c.prop : null; if (vn < 0) v.y = max(v.y, 0); } else if (vn < 0) v.addScaledVector(n, -vn); any = true; } } } if (!any) break; }
    if (was && !this.on && v.y <= .5 && !this.jumping) { for (const c of ph.near) { const d = ph.sdf(c, p.x, p.y + R, p.z) - R; if (d > 0 && d < .14) { const n = ph.normal(c, p.x, p.y + R, p.z, this.n); if (n.y > .55) { p.addScaledVector(n, -d); this.on = true; gp = c.prop; v.y = 0; break; } } } }
    const rr = hypot(p.x, p.z); if (rr > 150) { p.x *= 150 / rr; p.z *= 150 / rr; }
    if (this.on) { this.ground = gp; if (!was) { const fell = this.peak - p.y; ev.push(['land', -pv, fell]); if (-pv > 21) this.roll = .75; if (gp && gp.crumble && !gp.touch) gp.touch = ph.t; if (!gp?.anim) this.carry.set(0, 0, 0); else { v.x -= this.carry.x; v.z -= this.carry.z; } } if (gp && gp.bounce) { v.y = gp.bounce; this.on = false; this.coy = 0; this.jumping = false; gp.squash = 1; ev.push(['bounce']); } this.glide = 0; this.storm = 0; this.ledge = this.peak = p.y; this.lastProp = gp; this.grip = 1; this.dist += hypot(p.x - ox, p.z - oz); }
    else { this.peak = max(this.peak, p.y); if (il > .3 && v.y < 5.5) { this.tryMantle(inp, il); if (!this.mantle) this.tryCling(inp, il); } }
  }
  // The safety line. Slack does nothing; past full length it pulls like a stiff bungee.
  rope(dt, inp) {
    const p = this.pos, v = this.vel, n = this.n; let taut = 0, reel = false;
    for (const k of this.links) { n.copy(k.pos).sub(p); const d = n.length(), s = d - this.ropeL; if (s <= 0 || d < .01) continue; n.multiplyScalar(1 / d); taut = max(taut, s);
      if (this.on) { if (this.brace) continue; const f = min(95, s * (k.on ? 26 : 44)); v.x += n.x * f * dt; v.z += n.z * f * dt; if (s > 1.6 && !k.gliding) { v.y += max(0, n.y) * f * dt * 1.4; p.x += n.x * dt * 1.5; p.z += n.z * dt * 1.5; } }
      else { const w = k.on || k.mantle || k.cling ? 1 : .5; v.addScaledVector(n, min(130, s * 42) * w * dt); const r = (v.x - k.vel.x) * n.x + (v.y - (k.on || k.cling ? 0 : k.vel.y)) * n.y + (v.z - k.vel.z) * n.z; if (r < 0) v.addScaledVector(n, -r * min(1, 5 * w * dt)); if (s > 2.6 && w === 1) { p.addScaledVector(n, min(s - 2.6, 9 * dt)); if (r < 0) v.addScaledVector(n, -r * min(1, 26 * dt)); } if (w === 1) { this.peak = p.y; if (inp.jump && n.y > .35) reel = true; } } }
    this.taut = taut; if (reel) { this.ropeL = max(1.5, this.ropeL - 3 * dt); if (v.y < 2.4) v.y += 14 * dt; } else if (this.on || !taut) this.ropeL = min(7.2, this.ropeL + 9 * dt);
  }
  // ---- latching on to the side of things. Push into a wall in mid-air to grab it; grip runs down until you stand on something.
  wall(prop, x, y, z) { let d = 9; this._w = null; for (const c of this.ph.near) if (c.prop === prop) { const k = this.ph.sdf(c, x, y, z); if (k < d) { d = k; this._w = c; } } return d; }
  tryCling(inp, il) {
    const ph = this.ph, p = this.pos, v = this.vel; if (this.npc || this.noCling || this.clW > 0 || this.grip < .08 || v.y > 2 || v.y < -27) return;
    let c = null, d = R + .12; for (const q of ph.near) { if (!q.prop || q.prop.bounce) continue; const k = ph.sdf(q, p.x, p.y + 1.1, p.z); if (k < d) { d = k; c = q; } } if (!c || this.wall(c.prop, p.x, p.y + 1.5, p.z) > R + .22 || ph.dist(p.x, p.y - .5, p.z) < .1) return;
    const n = ph.normal(c, p.x, p.y + 1.1, p.z, this.n), h = hypot(n.x, n.z); if (abs(n.y) > .5 || -(inp.x * n.x + inp.z * n.z) / (h * il) < .45) return;
    this.grip = max(.1, this.grip - .03 - max(0, -v.y - 12) / 45); if (c.prop.crumble && !c.prop.touch) c.prop.touch = ph.t; this.cling = { prop: c.prop, lp: p.clone().applyMatrix4(this._m.copy(c.prop.M).invert()), n: V(n.x / h, 0, n.z / h), away: 0, t: 0 }; v.set(0, 0, 0); this.carry.set(0, 0, 0); this.gliding = this.want = this.jumping = false; this.buf = this.coy = 0; this.ledge = this.peak = p.y; this.ev.push(['grab'], ['latch']);
  }
  letGo(wait, out = 0, up = 0) { const n = this.cling.n; this.cling = null; this.clW = wait; this.vel.set(n.x * out, up, n.z * out); this.jumping = up > 0; this.ledge = this.peak = this.pos.y; }
  clingStep(dt, inp, ev) {
    const ph = this.ph, p = this.pos, v = this.vel, C = this.cling, q = C.prop, ox = p.x, oy = p.y, oz = p.z; this.on = false; this.coy = this.buf = 0; C.t += dt; p.copy(C.lp).applyMatrix4(q.M); if (q.fell) return this.letGo(.5);
    let d = this.wall(q, p.x, p.y + 1.1, p.z); if (d > .75) return this.letGo(.3); const n = ph.normal(this._w, p.x, p.y + 1.1, p.z, this.n), h = hypot(n.x, n.z); if (abs(n.y) > .7 || h < .2) return n.y > .5 && h > .05 ? this.letGo(.15, -2.6, 2.4) : this.letGo(.3); const nx = n.x / h, nz = n.z / h; C.n.set(nx, 0, nz);
    const into = -(inp.x * nx + inp.z * nz), sv = inp.x * nz - inp.z * nx, ice = q.ice; let a = Math.atan2(-nx, -nz) - this.yaw; this.yaw += Math.atan2(sin(a), cos(a)) * min(1, dt * 14);
    if ((into > .3 || inp.press) && into > -.3) { this.tryMantle({ x: -nx, z: -nz }, 1); if (this.mantle) { this.cling = null; return; } }
    if (inp.press) { if (into < -.3) { this.grip -= .08; this.letGo(.2, 6.2, 7.6); this.yaw = Math.atan2(nx, nz); } else { this.grip -= .17; this.letGo(.2, -.6, 7.2); } ev.push(['jump']); return; }
    C.away = into < -.5 ? C.away + dt : 0; if (C.away > .2) return this.letGo(.35, 1.6);
    let up = into > .3 ? 2.4 * into : 0, sd = abs(sv) > .3 ? 1.9 * sv : 0; if (up && this.wall(q, p.x, p.y + 1.1 + up * dt, p.z) > R + .5) up = 0; if (sd && this.wall(q, p.x + nz * sd * dt * 4, p.y + 1.1, p.z - nx * sd * dt * 4) > R + .45) sd = 0; if (ice) up = up * .6 - .7;
    let tug = 0; for (const k of this.links || []) { const far = k.pos.distanceTo(p) - this.ropeL; if (far > 0 && !k.on && !k.mantle && !k.cling) tug = max(tug, far); if (far > 3.2) return this.letGo(.5); } this.taut = tug;
    this.grip -= dt * ((up || sd ? .19 : .11) * (ice ? 1.8 : 1) + (tug ? .16 : 0)); if (this.grip <= 0) { this.grip = 0; ev.push(['slip']); return this.letGo(.6, .8); }
    const sl = -n.y / h; p.x += (nx * up * -sl + nz * sd) * dt; p.z += (nz * up * -sl - nx * sd) * dt; p.y += up * dt; d = this.wall(q, p.x, p.y + 1.1, p.z); { const f = max(-3 * dt, min(3 * dt, R + .03 - d)); p.x += nx * f; p.z += nz * f; }
    for (let it = 0; it < 2; it++) for (let i = -1; i < ph.near.length; i++) { const c = i < 0 ? null : ph.near[i]; for (const s of SPH) { const y = p.y + s, k = (c ? ph.sdf(c, p.x, y, p.z) : y) - R; if (k < 0) { const m = c ? ph.normal(c, p.x, y, p.z, this.n) : this.n.set(0, 1, 0); p.addScaledVector(m, -k); } } }
    if (this.wall(q, p.x, p.y + 1.1, p.z) > R + .5) return this.letGo(.3); if (up > 0 && p.y - oy < up * dt * .4) { C.stall = (C.stall || 0) + dt; if (C.stall > .12) { C.stall = 0; if (this.overLip(nx, nz)) { this.cling = null; return; } } } else C.stall = 0; C.lp.copy(p).applyMatrix4(this._m.copy(q.M).invert()); C.m = up || sd ? 1 : 0; v.set((p.x - ox) / dt, (p.y - oy) / dt, (p.z - oz) / dt); if (v.length() > 20) v.set(0, 0, 0); this.peak = this.ledge = p.y;
  }
  // the top sticks out over your head: swing out around the lip and up onto it
  overLip(nx, nz) {
    const ph = this.ph, p = this.pos; for (let o = .25; o < 2.3; o += .15) { const x = p.x + nx * o, z = p.z + nz * o; let clear = true; for (let y = .5; y < 3.6; y += .35) if (ph.dist(x, p.y + y, z) < R - .06) { clear = false; break; } if (!clear) continue;
      for (const b of [.55, .8, 1.1]) { const tx = x - nx * b, tz = z - nz * b, top = p.y + 3.3; if (ph.dist(tx, top, tz) < .12) continue; let y = top, h = null; while (y > p.y + 1.2) { const d = ph.dist(tx, y, tz) - .03; if (d < .01) { h = ph.hit; break; } y -= max(d, .02); } if (!h || !h.prop || h.prop.bounce) continue; const n = ph.normal(h, tx, y, tz, this.n); if (n.y < .75) continue; y -= .03; if (ph.dist(tx, y + R + .06, tz) < R - .1 || ph.dist(tx, y + 1.3, tz) < R - .08) continue;
        const to = V(tx, y + .02, tz).applyMatrix4(this._m.copy(h.prop.M).invert()); this.mantle = { from: p.clone(), to, prop: h.prop, t: 0, d: .42 + (y - p.y) * .14, h: y - p.y, out: o, nx, nz }; if (h.prop.crumble && !h.prop.touch) h.prop.touch = ph.t; this.ev.push(['grab']); return true; } return false; }
    return false;
  }
  tryMantle(inp, il) {
    const ph = this.ph, p = this.pos, fx = inp.x / il, fz = inp.z / il;
    for (const f of [.55, .85]) { const x = p.x + fx * f, z = p.z + fz * f, top = p.y + 2.15; if (ph.dist(x, top, z) < .12) continue; let y = top, h = null; while (y > p.y + .3) { const d = ph.dist(x, y, z) - .03; if (d < .01) { h = ph.hit; break; } y -= max(d, .02); } if (!h) continue; const n = ph.normal(h, x, y, z, this.n); if (n.y < .75) continue; y -= .03; if (ph.dist(x, y + R + .06, z) < R - .1 || ph.dist(x, y + 1.3, z) < R - .08 || ph.dist(p.x, y + .9, p.z) < .12) continue;
      const to = V(x, y + .02, z); if (h.prop) to.applyMatrix4(this._m.copy(h.prop.M).invert()); this.mantle = { from: p.clone(), to, prop: h.prop, t: 0, d: .24 + (y - p.y) * .13, h: y - p.y }; if (h.prop.crumble && !h.prop.touch) h.prop.touch = ph.t; this.gliding = false; this.yaw = Math.atan2(fx, fz); this.ev.push(['grab']); return; }
  }
}
// ------------------------------------------------------------------ the window cleaner
export class Hero {
  constructor(who = 0, team) { // team tints the scarf and safety line in co-op
    const cfg = this.cfg = castOf(who); buildBody(this, cfg); dressUp(this, cfg); const { M, J } = this.kit, tint = team ?? cfg.scarf ?? cfg.color, org = mat('drape', tint, { ds: 1, rough: .9, sheen: .5 }), boot = mat('plain', 0x3a2a22, { rough: .55 });
    for (let i = 0; i < 3; i++) M(new THREE.TorusGeometry(.072 + i * .006, .017, 8, 26), org, this.chest, 0, .45 - i * .017, .003).rotation.set(Math.PI / 2 + (i - 1) * .12, 0, 0);
    M(new THREE.TorusGeometry(.168, .011, 8, 30), org, this.hips, 0, .075, 0, [1.12 * (cfg.build || 1), .92 * (cfg.build || 1), 1]).rotation.x = Math.PI / 2;
    const N = this.N = 11, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 4).map((_, i) => i % 2 ? (i >> 2) * .06 : (i >> 1) % 2 * .06), 2)); const ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); this.scarf = new THREE.Mesh(g, org); this.scarf.frustumCulled = false; this.scarf.castShadow = true; this.sp = Array.from({ length: N }, () => ({ p: V(0, -99, 0), o: V(0, -99, 0) }));
    const um = this.umb = J(this.Rr.h, 0, 0, 0); M(new THREE.CylinderGeometry(.012, .012, 1.2, 8), boot, um, 0, .5, 0); for (let i = 0; i < 8; i++) M(new THREE.SphereGeometry(1.05, 4, 6, i * PI / 4, PI / 4, 0, .85), mat('cloth', i % 2 ? 0xf0e6cf : 0xf2592a, { ds: 1 }), um, 0, .1, 0); um.scale.setScalar(.001); this.ph = 0; this.k = {}; this.open = 0; this.sq = 0; this.fear = 0; this.bl = Math.random() * 4;
  }
  lerp(o, x, y = 0, z = 0, k = .2) { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; }
  update(pl, dt, t, wipe) {
    const r = this.root, sp = hypot(pl.vel.x, pl.vel.z), k = 1 - Math.exp(-dt * 16), j = (o, x, y, z) => this.lerp(o, x, y, z, k); r.position.copy(pl.pos); r.rotation.y = pl.yaw; let hy = .88, lean = 0;
    if (wipe) { const w = sin(t * 7); j(this.Rr.a, -2.5, 0, w * .45); j(this.Rr.e, -.3); j(this.L.a, .1, 0, .15); j(this.L.e, -.3); j(this.l.a, 0); j(this.r.a, 0); j(this.l.k, 0); j(this.r.k, 0); }
    else if (pl.mantle) { const q = min(1, pl.mantle.t); lean = .35 * q; j(this.L.a, -2.9 + q * 2.7, 0, .15); j(this.Rr.a, -2.9 + q * 2.7, 0, -.15); j(this.L.e, -.5 * (1 - q)); j(this.Rr.e, -.5 * (1 - q)); j(this.l.a, -1.7 * q); j(this.l.k, 1.9 * q); j(this.r.a, .2); j(this.r.k, .5); hy = .88 - .2 * q; }
    else if (pl.cling) { const mv = pl.cling.m ?? (hypot(sp, pl.vel.y) > .5 ? 1 : 0); this.ph += dt * (mv ? 8 : 0); const q = sin(this.ph) * .42, w = (pl.grip ?? 1) < .28 ? sin(t * 38) * .05 : 0; lean = -.06; hy = .84; j(this.L.a, -2.65 - q + w, 0, .2); j(this.Rr.a, -2.65 + q - w, 0, -.2); j(this.L.e, -.45 + q * .7); j(this.Rr.e, -.45 - q * .7); j(this.l.a, -.95 + q * .8, 0, .16); j(this.l.k, 1.35 - q * .5); j(this.r.a, -.75 - q * .8, 0, -.16); j(this.r.k, 1.2 + q * .5); j(this.head, -.35, sin(t * .9) * .15, 0); }
    else if (pl.roll > 0) { hy = .5; lean = .9; j(this.l.a, -1.6); j(this.r.a, -1.3); j(this.l.k, 2.2); j(this.r.k, 2.2); j(this.L.a, -.9, 0, .3); j(this.Rr.a, -.9, 0, -.3); }
    else if (!pl.on) { const f = Math.max(-1, min(1, pl.vel.y / 8)), pan = pl.vel.y < -14 ? sin(t * 17) * .6 : 0; lean = .12 + max(0, -f) * .1; if (pl.gliding) { j(this.Rr.a, -3.05, 0, .12); j(this.Rr.e, 0); j(this.L.a, -.5, 0, .7); j(this.L.e, -.5); j(this.l.a, .25 + sin(t * 4) * .15); j(this.r.a, .1 - sin(t * 4) * .15); j(this.l.k, .5); j(this.r.k, .8); } else { j(this.L.a, -1.1 - pan, 0, .5 + max(0, -f) * 1); j(this.Rr.a, .5 + pan, 0, -.5 - max(0, -f) * 1); j(this.L.e, -.7); j(this.Rr.e, -.7); j(this.l.a, -1.05 * (.4 + max(0, f) * .6)); j(this.l.k, 1.1); j(this.r.a, .5); j(this.r.k, .8); } }
    else if (sp > .4) { const run = min(1, sp / 8); this.ph += dt * (5.2 + sp * 1.05); const a = sin(this.ph), b = cos(this.ph), A = .45 + run * .55, kn = (s, c) => max(.08, .35 + run * .3 + c * (.45 + run * .75)); j(this.l.a, -a * A - run * .15); j(this.r.a, a * A - run * .15); j(this.l.k, kn(a, -b)); j(this.r.k, kn(-a, b)); j(this.L.a, a * A * .95, 0, .12); j(this.Rr.a, -a * A * .95, 0, -.12); j(this.L.e, -.5 - run * 1); j(this.Rr.e, -.5 - run * 1); j(this.l.f, a * .3); j(this.r.f, -a * .3); hy = .86 - run * .03 + abs(b) * .06 * (.4 + run); lean = .05 + run * .2; j(this.chest, .03, -a * .16 * run, 0); if ((this.pa || 0) * a < 0) this.foot = true; this.pa = a; }
    else { const b = sin(t * 1.8) * .025; j(this.l.a, 0, 0, .05); j(this.r.a, 0, 0, -.05); j(this.l.k, .03); j(this.r.k, .03); j(this.L.a, .05 + b, 0, .14); j(this.Rr.a, .05 + b, 0, -.14); j(this.L.e, -.22); j(this.Rr.e, -.22); j(this.chest, b, sin(t * .5) * .08, 0); j(this.head, 0, sin(t * .37) * .35, 0); }
    if (pl.shove > 0) { const q = sin(min(1, pl.shove / .28) * PI); this.L.a.rotation.set(-1.55 * q, 0, .1); this.Rr.a.rotation.set(-1.55 * q, 0, -.1); this.L.e.rotation.x = this.Rr.e.rotation.x = -.05; }
    const scare = !pl.on && !pl.mantle && !pl.cling && !pl.gliding && pl.vel.y < -13; this.scared.visible = scare; this.calm.visible = !scare; this.fear += ((scare ? 1 : 0) - this.fear) * k; if (this.lids) { const q = (t + this.bl) % 4.3, sh = !scare && (q < .11 || (q > .26 && q < .35 && this.bl > 2)); for (const l of this.lids) l.visible = sh; } const F = this.fear; for (const q of [this.L, this.Rr]) for (const f of q.h.fingers) { f.rotation.z = (f.i - 1.5) * (.05 + F * .2); f.rotation.x = -.35 * (1 - F) - F * .12; f.tip.rotation.x = -.45 * (1 - F) - F * .25; }
    if (scare) { const w = sin(t * 13), u = cos(t * 11.3); j(this.L.a, -2.1 + w * .5, 0, .75 + u * .3); j(this.Rr.a, -1.9 - u * .5, 0, -.8 + w * .3); j(this.L.e, -.5 + u * .3); j(this.Rr.e, -.55 - w * .3); j(this.l.a, -.9 + w * .5, 0, .25); j(this.r.a, -.3 - w * .5, 0, -.25); j(this.l.k, 1 + u * .5); j(this.r.k, 1.1 - u * .5); j(this.head, -.35 + w * .06, u * .18, 0); j(this.chest, -.15, w * .12, u * .08); }
    const sk = this.kit.skirt; if (sk) { const up = max(0, min(1, -pl.vel.y / 26)); sk.rotation.x += (min(.32, sp * .035) + up * .3 - sk.rotation.x) * k; sk.scale.x += (1 + up * .45 - sk.scale.x) * k; sk.scale.z += (1 + up * .5 - sk.scale.z) * k; sk.scale.y += (1 - up * .3 - sk.scale.y) * k; }
    if (pl.tumble) { r.rotation.set(-.95 + sin(t * .8) * .55, pl.yaw + t * .35, sin(t * .63) * .5, 'YXZ'); r.position.sub(this._up = V(0, .95, 0).applyEuler(r.rotation)); } else r.rotation.set(0, pl.yaw, 0, 'YXZ');
    this.sq += (0 - this.sq) * (1 - Math.exp(-dt * 11)); this.hips.position.y += (hy - this.sq * .3 - this.hips.position.y) * k; this.hips.rotation.x += (lean + this.sq * .35 - this.hips.rotation.x) * k; this.open += ((pl.gliding ? 1 : 0) - this.open) * (1 - Math.exp(-dt * 18)); this.umb.scale.set(max(.001, this.open), this.open > .02 ? 1 : .001, max(.001, this.open)); this.umb.rotation.x = PI;
    r.updateMatrixWorld(true); const s = this.sp, a = this.chest.localToWorld(V(0, .46, -.1)), bk = V(-sin(pl.yaw), 0, -cos(pl.yaw)); if (a.distanceTo(s[0].p) > 3) s.forEach((q, i) => { q.p.copy(a).addScaledVector(bk, i * .1); q.o.copy(q.p); }); s[0].p.copy(a); const d = min(dt, .03); for (let i = 1; i < s.length; i++) { const q = s[i], vx = (q.p.x - q.o.x) * .93, vy = (q.p.y - q.o.y) * .93, vz = (q.p.z - q.o.z) * .93; q.o.copy(q.p); q.p.x += vx + sin(t * 3 + i * .6) * d * .1; q.p.y += vy - 6 * d * d + sin(t * 7 + i) * d * .05 * min(4, sp); q.p.z += vz + cos(t * 2.3 + i * .5) * d * .1; } for (let n = 0; n < 5; n++) for (let i = 1; i < s.length; i++) { const e = V().copy(s[i].p).sub(s[i - 1].p), l = e.length() || 1; s[i].p.addScaledVector(e, .1 / l - 1); const h = V().copy(s[i].p).sub(a), hb = h.dot(bk); if (hb < .06 + i * .01) s[i].p.addScaledVector(bk, .06 + i * .01 - hb); }
    const P = this.scarf.geometry.attributes.position, sx = cos(pl.yaw), sz = -sin(pl.yaw); s.forEach((q, i) => { const w = .055 + i * .004; P.setXYZ(i * 2, q.p.x - sx * w, q.p.y, q.p.z - sz * w); P.setXYZ(i * 2 + 1, q.p.x + sx * w, q.p.y, q.p.z + sz * w); }); P.needsUpdate = true; this.scarf.geometry.computeVertexNormals();
  }
}
