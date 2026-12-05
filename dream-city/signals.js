/* Dream City traffic signals (traffic laws removed: the player is never ticketed, fined or starred for driving).
   Every inner intersection gets a 4-way signal (28 s cycle: green 10, yellow 2, all-red 2 each way). NPC traffic stops at the
   stop line on red. The player is free to drive however they like. */
import { THREE } from '../games/citykit/citykit.js?v=27';

export function installSignals({ scene, city, pl, ck, toast, SAVE, paintCash, myCar }) {
  const N = city.N, RW = city.RW, PER = 28, S = [];
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) S.push({ i, j, x: city.roadC(i), z: city.roadC(j), off: ((i * 5 + j * 3) % 7) * 4, cam: (i + j) % 3 === 0, last: '' });
  const at = (i, j) => S.find((s) => s.i === i && s.j === j);
  let clock = 0;
  const stateOf = (s, axis) => { const t = ((clock + s.off + (axis === 'x' ? 0 : 14)) % PER); return t < 10 ? 'g' : t < 12 ? 'y' : 'r'; };
  const near = (v) => { const k = Math.round((v - city.roadC(0)) / (city.B + RW)); return k; };

  /* ----- visuals: poles, housings, bulbs and stop lines are all instanced (4 draw calls for the whole city) ----- */
  const APP = [[1, 0, 'x'], [-1, 0, 'x'], [0, 1, 'z'], [0, -1, 'z']];   // approach direction vectors
  const heads = S.length * 4;
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.12, 5.4, 8), new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 0.5, roughness: 0.5 }), heads);
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1.5, 0.42), new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.6 }), heads);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), heads * 3);
  const lines = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#f2f2f2' }), heads);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  let h = 0;
  for (const s of S) for (const [fx, fz] of APP) {
    const rx = -fz, rz = fx, px = s.x - fx * (RW / 2 + 0.7) + rx * (RW / 2 + 3), pz = s.z - fz * (RW / 2 + 0.7) + rz * (RW / 2 + 3), ry = Math.atan2(-fx, -fz);
    q.identity(); m4.compose(v.set(px, 2.7, pz), q, one); poles.setMatrixAt(h, m4);
    q.setFromEuler(e.set(0, ry, 0)); m4.compose(v.set(px, 5.0, pz), q, one); boxes.setMatrixAt(h, m4);
    for (let b = 0; b < 3; b++) { const lx = px - fx * 0.24, lz = pz - fz * 0.24; q.identity(); m4.compose(v.set(lx, 5.5 - b * 0.5, lz), q, one); bulbs.setMatrixAt(h * 3 + b, m4); bulbs.setColorAt(h * 3 + b, col.set('#222')); }
    // stop line across the approaching lane
    const lx = s.x - fx * (RW / 2 + 1.2) + rx * 4, lz = s.z - fz * (RW / 2 + 1.2) + rz * 4;
    q.setFromEuler(e.set(-Math.PI / 2, 0, fx ? Math.PI / 2 : 0)); m4.compose(v.set(lx, 0.04, lz), q, v.clone().set(7.2, 0.5, 1)); lines.setMatrixAt(h, m4);
    s.heads = s.heads || []; s.heads.push({ k: h, axis: fx ? 'x' : 'z' }); h++;
  }
  for (const m of [poles, boxes, bulbs, lines]) { m.frustumCulled = false; m.castShadow = false; scene.add(m); }
  const RED = new THREE.Color('#ff2a1a'), YEL = new THREE.Color('#ffc21a'), GRN = new THREE.Color('#27ff5a'), DIM = [new THREE.Color('#3a0d0a'), new THREE.Color('#3a2c08'), new THREE.Color('#0a3216')];
  function paint(s) {
    const key = stateOf(s, 'x') + stateOf(s, 'z'); if (key === s.last) return; s.last = key;
    for (const hd of s.heads) { const st = stateOf(s, hd.axis); for (let b = 0; b < 3; b++) bulbs.setColorAt(hd.k * 3 + b, (b === 0 && st === 'r') ? RED : (b === 1 && st === 'y') ? YEL : (b === 2 && st === 'g') ? GRN : DIM[b]); }
    bulbs.instanceColor.needsUpdate = true;
  }

  /* ----- NPC rules: stop at the line on red, ease off on yellow ----- */
  const laneRoad = (c) => { const arr = c.alongX ? city.roadsZ : city.roadsX; let b = 0; arr.forEach((r, i) => { if (Math.abs(r - c.lane) < Math.abs(arr[b] - c.lane)) b = i; }); return b; };
  function stopCap(c) {
    const j = laneRoad(c); if (j < 1 || j >= N) return Infinity;
    const axis = c.alongX ? 'x' : 'z'; let best = null;
    for (let k = 1; k < N; k++) { const d = (city.roadC(k) - c.s) * c.dir; if (d > -2 && (best === null || d < best.d)) best = { d, k }; }
    if (!best) return Infinity;
    const s = c.alongX ? at(best.k, j) : at(j, best.k); if (!s) return Infinity;
    const dist = best.d - (RW / 2 + 3.4); if (dist < -1.5) return Infinity;
    const st = stateOf(s, axis); if (st === 'g' || (st === 'y' && dist < c.speed * 0.9)) return Infinity;
    return Math.max(0, dist * 1.1);
  }

  /* ----- laws for the player ----- */
  let inKey = '', spdCD = 0, fineCD = 0, told = false;
  const copNear = (r) => ck.police.officers.some((o) => !(o.down > 0) && Math.hypot(o.x - pl.x, o.z - pl.z) < r) || ck.police.cars.some((c) => Math.hypot(c.x - pl.x, c.z - pl.z) < r * 1.4);
  function law(dt, car) {
    spdCD -= dt; fineCD -= dt;
    if (!pl.car || !car) { inKey = ''; return; }
    if (!told) { told = true; setTimeout(() => toast('Obey the lights: cops and red-light cameras are watching', 3200), 4000); }
    const i = near(car.x), j = near(car.z), s = i >= 1 && i < N && j >= 1 && j < N ? at(i, j) : null;
    const inside = s && Math.abs(car.x - s.x) < RW / 2 && Math.abs(car.z - s.z) < RW / 2, key = inside ? s.i + ',' + s.j : '';
    if (key && key !== inKey && Math.abs(car.speed) > 4) {
      const axis = Math.abs(Math.sin(car.yaw)) > Math.abs(Math.cos(car.yaw)) ? 'x' : 'z';
      if (stateOf(s, axis) === 'r') {
        if (copNear(55)) ck.crime(1, 'Ran a red light', 'rl' + key);
        else if (s.cam && fineCD <= 0) { fineCD = 6; const f = Math.min(SAVE.cash, 100); SAVE.cash -= f; paintCash(); toast(`📸 Red-light camera! Fine $${f}`, 2600); document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 180); }
        else toast('You ran a red light', 1400);
      }
    }
    inKey = key;
    if (spdCD <= 0 && Math.abs(car.speed) > 30 && copNear(40)) { spdCD = 8; ck.crime(1, 'Speeding in front of a cop', 'spd' + Math.random()); }
  }
  function tick(dt, car) { clock += dt; for (const s of S) paint(s); }   // no traffic laws: lights only pace NPC traffic
  return { tick, stopCap, stateOf, S };
}
