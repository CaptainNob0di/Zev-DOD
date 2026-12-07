/* DREAM CITY GENERAL HOSPITAL + EMS
   - A real hospital on its own block: ER entrance, ambulance bay, lobby with a nurse at reception, ER beds with patients,
     doctors and nurses doing rounds. Walk in and talk to the nurse to get treated.
   - Two ambulances with two EMTs each. Dispatch watches for anyone down (you, or an NPC on the street): an ambulance
     drives there with lights and siren, the EMTs get out, run over, kneel and work on the patient, then head back.
   - When YOU go down you stay down until the EMTs reach you (revived on the spot, small bill) or you choose to be
     taken to the hospital (bigger bill, you wake up in an ER bed). */
import { THREE, makePerson, animPerson, makeCar, driveCar, textTex, wrapA, clamp } from '../games/citykit/citykit.js?v=46';

const SCRUBS = (col, o = {}) => Object.assign({ top: 'tee', topCol: col, pants: col, shoes: '#f2f2f2' }, o);
export function installHospital(C) {
  const { scene, city, ck, pl, SAVE, save, toast, paintCash, chatter, L, peds, me, audio } = C;
  const X0 = L.x0 + 7, X1 = L.x1 - 7, Z0 = L.z0 + 16, Z1 = L.z1 - 6, CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2, GH = 5.2, FLOORS = 5;
  const mat = (c, r = .7, m = 0, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...(e ? { emissive: e, emissiveIntensity: 1.2 } : {}) });
  const M = { white: mat('#eef2f4', .6), teal: mat('#2a9d8f', .5), glass: new THREE.MeshStandardMaterial({ color: '#7fb7c9', roughness: .08, metalness: .35, transparent: true, opacity: .55 }), floor: mat('#d9e1e4', .35), red: mat('#e63946', .45, 0, '#e63946'), dark: mat('#2b2f33', .6), steel: mat('#b9c2c8', .3, .7), mattress: mat('#f6f8fa', .9), blue: mat('#4a90c2', .8), curtain: mat('#9fd3c7', .95), wood: mat('#9a7350', .7), light: mat('#ffffff', .4, 0, '#f4fbff') };
  const group = new THREE.Group(), upper = new THREE.Group(); scene.add(group, upper);
  function box(w, h, d, m, x, y, z, solid, parent = group) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = m !== M.glass; o.receiveShadow = true; parent.add(o); if (solid) city.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + h / 2, 'bldg'); return o; }
  function label(text, w, h, x, y, z, bg, fg, ry = 0, font) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTex(text, 1024, Math.round(1024 * h / w), bg, fg, font || `900 ${Math.round(1024 * h / w * .62)}px Anton, Impact, sans-serif`), transparent: bg === 'rgba(0,0,0,0)' })); m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m; }
  function cross(x, y, z, s, ry = 0, parent = group) { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.BoxGeometry(s, s * .32, .08), M.red), b = new THREE.Mesh(new THREE.BoxGeometry(s * .32, s, .08), M.red); g.add(a, b); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; }

  /* ---------- the building ---------- */
  const W = X1 - X0, D = Z1 - Z0, Y0 = .25;
  box(W, .12, D, M.floor, CX, Y0 + .02, CZ);   // lobby floor
  // ground floor: walls with a wide sliding-door entrance in the front (z0 side)
  box(W, GH, .4, M.white, CX, Y0 + GH / 2, Z1, true);
  box(.4, GH, D, M.white, X0, Y0 + GH / 2, CZ, true); box(.4, GH, D, M.white, X1, Y0 + GH / 2, CZ, true);
  const DOOR = 6; for (const s of [-1, 1]) { const w = (W - DOOR) / 2; box(w, 1.1, .4, M.white, CX + s * (DOOR / 2 + w / 2), Y0 + .55, Z0, true); box(w, GH - 3.2, .4, M.white, CX + s * (DOOR / 2 + w / 2), Y0 + GH - (GH - 3.2) / 2, Z0, true); box(w, 2.1, .12, M.glass, CX + s * (DOOR / 2 + w / 2), Y0 + 2.15, Z0, true); }
  box(DOOR, GH - 3, .4, M.white, CX, Y0 + GH - (GH - 3) / 2, Z0, false);
  box(W + 1, .3, D + 1, M.white, CX, Y0 + GH + .15, CZ, false, upper);   // ceiling (hidden while you're inside)
  // tower above: alternating white bands and teal glass, rooftop helipad
  for (let f = 1; f < FLOORS; f++) { const y = Y0 + GH + (f - 1) * 4; box(W, .9, D, M.white, CX, y + .45, CZ, true, upper); box(W - .3, 3.1, D - .3, M.glass, CX, y + 2.45, CZ, false, upper); for (let k = 0; k <= 8; k++) box(.25, 3.1, .3, M.white, X0 + k * W / 8, y + 2.45, Z0, false, upper); }
  const top = Y0 + GH + (FLOORS - 1) * 4; box(W + .4, .6, D + .4, M.white, CX, top + .3, CZ, true, upper);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, .15, 40), M.dark); pad.position.set(CX, top + .7, CZ); upper.add(pad);
  { const h = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: textTex('H', 256, 256, 'rgba(0,0,0,0)', '#ffffff', '900 210px Anton, sans-serif'), transparent: true })); h.rotation.x = -Math.PI / 2; h.position.set(CX, top + .79, CZ); upper.add(h); }
  // signs
  label('DREAM CITY GENERAL HOSPITAL', 22, 1.8, CX, Y0 + GH + 1.6, Z0 - .45, '#ffffff', '#1d3557', Math.PI);
  cross(CX - 13.5, Y0 + GH + 1.6, Z0 - .5, 2.2, Math.PI); cross(CX + 13.5, Y0 + GH + 1.6, Z0 - .5, 2.2, Math.PI);
  cross(CX, top + 4, Z0 + 2, 4, Math.PI); box(.3, 3.4, .3, M.steel, CX, top + 2, Z0 + 2.2);
  // ER canopy + EMERGENCY sign over the door, ambulance bay off to the side
  box(DOOR + 6, .35, 6, M.white, CX, Y0 + 3.6, Z0 - 3); for (const s of [-1, 1]) box(.3, 3.4, .3, M.steel, CX + s * (DOOR / 2 + 2.6), Y0 + 1.75, Z0 - 5.7, true);
  label('EMERGENCY', 8, 1.1, CX, Y0 + 4.35, Z0 - 6.05, '#e63946', '#ffffff', Math.PI);
  box(16, .05, 10, mat('#3a3f44', .8), X0 + 9, Y0 + .03, Z0 - 6); for (let k = 0; k < 3; k++) box(.15, .02, 9, mat('#ffd60a', .6), X0 + 3 + k * 5.5, Y0 + .07, Z0 - 6);
  label('AMBULANCE ONLY', 5, .6, X0 + 9, .5, Z0 - 10.8, 'rgba(0,0,0,0)', '#ffd60a', Math.PI);
  // lobby: reception desk, waiting area, ER bays with beds and curtains, ceiling lights
  box(7, 1.1, 1.2, M.white, CX, Y0 + .55, Z0 + 6, true); box(7.2, .08, 1.4, M.teal, CX, Y0 + 1.14, Z0 + 6); label('RECEPTION', 3.2, .5, CX, Y0 + 2.6, Z0 + 9.3, M.teal.color.getStyle(), '#ffffff', Math.PI);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) { const x = X0 + 4 + k * 1.2, z = Z0 + 6 + r * 2.4; box(.9, .45, .9, M.blue, x, Y0 + .45, z); box(.9, .7, .15, M.blue, x, Y0 + .9, z + .45); }
  const BEDS = [];
  for (let k = 0; k < 5; k++) { const x = X1 - 4, z = Z0 + 6 + k * 4.4;
    box(2.2, .6, 1.1, M.steel, x, Y0 + .45, z, true); box(2.1, .2, 1, M.mattress, x, Y0 + .85, z); box(.5, .12, .7, M.mattress, x + .8, Y0 + 1, z);
    box(.05, 2.4, 4, M.curtain, x - 2.5, Y0 + 1.5, z - .2); box(.6, .9, .4, M.dark, x + 1.6, Y0 + 1.6, z - .5); box(.5, .3, .03, mat('#0b1', .3, 0, '#22ff88'), x + 1.6, Y0 + 1.75, z - .29);
    box(.04, 2, .04, M.steel, x - .9, Y0 + 1.1, z - .7); box(.25, .35, .1, mat('#cfe8ff', .2), x - .9, Y0 + 1.9, z - .7);
    BEDS.push({ x, z }); }
  for (const [lx, lz] of [[CX - 8, Z0 + 8], [CX + 8, Z0 + 8], [CX - 8, Z0 + 20], [CX + 8, Z0 + 20], [CX, Z0 + 14]]) box(2.4, .06, .6, M.light, lx, Y0 + GH - .08, lz);
  const lamps = [new THREE.PointLight('#f4fbff', 0, 26, 1.3), new THREE.PointLight('#f4fbff', 0, 26, 1.3)]; lamps[0].position.set(CX - 6, Y0 + 4, Z0 + 10); lamps[1].position.set(CX + 6, Y0 + 4, Z0 + 18); scene.add(...lamps);
  const inside = (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1;
  ck.INTERIORS.push({ cx: CX, fz: Z0, D, h: GH, w: W, roof: upper, glassMats: [], inside });

  /* ---------- staff and patients ---------- */
  const STAFF = [];
  function person(look, x, z, yaw) { const p = makePerson(look); p.root.position.set(x, Y0 + .08, z); p.root.rotation.y = yaw; scene.add(p.root); return p; }
  function tag(p, text, col) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(text, 512, 96, '#ffffff', col, '800 44px Poppins, sans-serif'), depthTest: true })); s.scale.set(1.6, .3, 1); s.position.y = 2.25; p.root.add(s); }
  const nurse = person(SCRUBS('#6fc2b4', { skin: 2, hair: 'bun', hairCol: '#1d1410', body: 'female' }), CX, Z0 + 7.4, Math.PI); tag(nurse, 'NURSE JOY', '#2a9d8f');
  const docs = [person(SCRUBS('#ffffff', { skin: 0, hair: 'fade', hairCol: '#6b4a2a', top: 'jacket', topCol: '#ffffff', pants: '#3b5d7a' }), X1 - 7, Z0 + 8, 0), person(SCRUBS('#ffffff', { skin: 4, hair: 'long', hairCol: '#111', body: 'female', top: 'jacket', topCol: '#ffffff', pants: '#2a3a4a' }), X1 - 7, Z0 + 20, 0)];
  tag(docs[0], 'DR. OKAFOR', '#1d3557'); tag(docs[1], 'DR. LIN', '#1d3557');
  const nurses2 = [person(SCRUBS('#7aa6e0', { skin: 5, hair: 'ponytail', body: 'female' }), CX + 4, Z0 + 16, 0), person(SCRUBS('#c28fd6', { skin: 1, hair: 'fade' }), CX - 2, Z0 + 22, 0)];
  for (const p of [...docs, ...nurses2]) STAFF.push({ p, x: p.root.position.x, z: p.root.position.z, wp: 0, wait: Math.random() * 3 });
  // patients lying in some beds
  for (const k of [0, 2, 3]) { const b = BEDS[k], p = makePerson({ skin: k, top: 'tee', topCol: '#bcd4e6', pants: '#bcd4e6', hair: k === 2 ? 'long' : 'fade' }); p.root.position.set(b.x + .1, Y0 + 1.25, b.z); p.root.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, 'YXZ'); scene.add(p.root); }
  const ROUND = () => BEDS.map((b) => ({ x: b.x - 1.6, z: b.z })).concat([{ x: CX + 2, z: Z0 + 12 }, { x: CX - 3, z: Z0 + 18 }]);
  function staffTick(dt) {
    const near = Math.hypot(pl.x - CX, pl.z - CZ) < 60; if (!near) return;
    const R = ROUND();
    for (const s of STAFF) { if (s.wait > 0) { s.wait -= dt; animPerson(s.p, 0, dt); continue; } const t = R[s.wp % R.length], dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz);
      if (d < .4) { s.wp = (s.wp + 1 + Math.floor(Math.random() * 3)) % R.length; s.wait = 2 + Math.random() * 4; s.p.root.rotation.y = Math.PI / 2; continue; }
      s.x += dx / d * 1.3 * dt; s.z += dz / d * 1.3 * dt; s.p.root.position.set(s.x, Y0 + .08, s.z); s.p.root.rotation.y = Math.atan2(dx, dz); animPerson(s.p, 1.3, dt); }
    animPerson(nurse, 0, dt);
  }

  /* ---------- ambulances + EMTs ---------- */
  function makeAmbulance() {
    const c = makeCar('suv', '#ffffff');
    const stripe = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: .4 });
    for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(.03, .22, 4.4), stripe); s.position.set(sx * 1.03, .78, 0); c.body.add(s);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .36), new THREE.MeshBasicMaterial({ map: textTex('AMBULANCE', 512, 84, 'rgba(0,0,0,0)', '#e63946', '900 64px Impact, Anton, sans-serif'), transparent: true })); t.position.set(sx * 1.05, 1.15, -.3); t.rotation.y = sx * Math.PI / 2; c.body.add(t);
      const cr = cross(sx * 1.06, 1.25, 1.35, .45, sx * Math.PI / 2, c.body); cr.scale.setScalar(1); }
    const bar = new THREE.Group(); bar.position.set(0, 2.0, -.2); c.body.add(bar);
    const red = new THREE.MeshStandardMaterial({ color: '#ff1a2a', emissive: '#ff1a2a', emissiveIntensity: .2 }), wht = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: .2 });
    const a = new THREE.Mesh(new THREE.BoxGeometry(.55, .14, .3), red); a.position.x = -.3; const b = new THREE.Mesh(new THREE.BoxGeometry(.55, .14, .3), wht); b.position.x = .3; bar.add(a, b);
    c.lights = { red, wht }; c.isAmbulance = true; return c;
  }
  const BAY = [{ x: X0 + 4, z: Z0 - 6, yaw: Math.PI }, { x: X0 + 9.5, z: Z0 - 6, yaw: Math.PI }];
  const EMTLOOK = (k) => ({ skin: [3, 0, 5, 2][k], hair: k % 2 ? 'bun' : 'fade', body: k % 2 ? 'female' : undefined, top: 'jacket', topCol: '#1d3557', pants: '#1d3557', shoes: '#111', cap: k % 2 === 0, capCol: '#1d3557' });
  const UNITS = BAY.map((b, i) => { const c = makeAmbulance(); c.x = b.x; c.z = b.z; c.yaw = b.yaw; scene.add(c.root); driveCar(c, { gas: 0, brake: 0, steer: 0 }, .001, city);
    const crew = [0, 1].map((k) => { const p = makePerson(EMTLOOK(i * 2 + k)); p.root.visible = false; scene.add(p.root); const s = new THREE.Mesh(new THREE.BoxGeometry(.35, .25, .2), mat('#e63946', .6)); s.position.set(0, -.25, .05); p.arms[0].hand.add(s); s.visible = k === 0; return { p, x: c.x, z: c.z }; });
    return { i, c, bay: b, crew, state: 'idle', job: null, t: 0, stuck: 0 }; });

  // who needs help: you (when down) first, then people knocked down on the street
  const playerDown = { on: false, t: 0, unit: null };
  function patients() { const list = []; if (playerDown.on) list.push({ kind: 'me', get x() { return pl.x; }, get z() { return pl.z; } });
    for (const q of peds()) if (q.down > 4 && q.patient && !q.taken) list.push({ kind: 'ped', q, get x() { return q.x; }, get z() { return q.z; } });
    return list; }
  function dispatch() {
    for (const pt of patients()) { if (UNITS.some((u) => u.job && (u.job.kind === 'me' ? pt.kind === 'me' : u.job.q === pt.q))) continue;
      const free = UNITS.filter((u) => u.state === 'idle' || u.state === 'return').sort((a, b) => Math.hypot(a.c.x - pt.x, a.c.z - pt.z) - Math.hypot(b.c.x - pt.x, b.c.z - pt.z))[0]; if (!free) break;
      free.job = pt; free.state = 'drive'; free.t = 0; if (pt.q) pt.q.taken = true; if (pt.kind === 'me') { playerDown.unit = free; } }
  }
  let dispT = 0, sirenOn = 0;
  function driveTo(u, tx, tz, dt, fast) { const c = u.c, goal = Math.hypot(tx - c.x, tz - c.z) < 26 ? { x: tx, z: tz } : ck.police.route(c, { x: tx, z: tz }), err = wrapA(Math.atan2(goal.x - c.x, goal.z - c.z) - c.yaw), d = Math.hypot(tx - c.x, tz - c.z);
    const turning = Math.abs(err) > .5 && Math.abs(c.speed) > 10;
    u.stuck = Math.abs(c.speed) < 1 && d > 8 ? u.stuck + dt : Math.max(0, u.stuck - dt); if (u.stuck > 1.6) { u.rev = 1.1; u.stuck = 0; }
    if (u.rev > 0) { u.rev -= dt; driveCar(c, { gas: 0, brake: 1, steer: -Math.sign(err) }, dt, city); return d; }
    driveCar(c, { gas: turning ? 0 : d > 10 ? (fast ? (Math.abs(c.speed) > 24 ? .55 : .95) : .5) : .25, brake: turning ? .6 : 0, steer: clamp(err * 1.6, -1, 1) }, dt, city); return d; }
  function hold(c, dt) { if (c.speed > .5) driveCar(c, { gas: 0, brake: 1, steer: 0 }, dt, city); else c.speed = 0; }
  function crewOut(u, on) { u.crew.forEach((m, k) => { m.p.root.visible = on; if (on) { m.x = u.c.x + Math.cos(u.c.yaw) * (k ? -1.4 : 1.4); m.z = u.c.z - Math.sin(u.c.yaw) * (k ? -1.4 : 1.4); m.p.root.position.set(m.x, city.groundAt(m.x, m.z), m.z); m.p.root.rotation.x = 0; } }); }
  function walkCrew(u, tx, tz, dt, sp) { let all = true; u.crew.forEach((m, k) => { const ox = k ? .9 : -.9, dx = tx + ox - m.x, dz = tz - m.z, d = Math.hypot(dx, dz); if (d > .5) { all = false; m.x += dx / d * sp * dt; m.z += dz / d * sp * dt; m.p.root.rotation.y = Math.atan2(dx, dz); animPerson(m.p, sp, dt); } else animPerson(m.p, 0, dt); m.p.root.position.set(m.x, city.groundAt(m.x, m.z), m.z); }); return all; }
  const helpTime = 1.2;
  function helpProgress(u) {
    const t = clamp(u.t / helpTime, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function poseCrew(u, patient, dt, lifting) {
    const rise = lifting ? helpProgress(u) : 0;
    for (const m of u.crew) {
      const p = m.p;
      animPerson(p, 0, dt);
      p.root.position.y = city.groundAt(m.x, m.z) - .38 * (1 - rise);
      p.root.rotation.y = Math.atan2(patient.x - m.x, patient.z - m.z);
      p.hips.rotation.x = .28 * (1 - rise);
      for (const leg of p.legs) {
        leg.thigh.rotation.x = -.95 * (1 - rise);
        leg.shin.rotation.x = 1.4 * (1 - rise);
      }
      for (const arm of p.arms) {
        arm.up.rotation.x = lifting ? -.85 - .3 * rise : -.9 + Math.sin(u.t * 9) * .25;
        arm.fore.rotation.x = -.55;
      }
    }
  }

  function unitTick(u, dt) {
    const c = u.c, J = u.job; u.t += dt;
    const lit = ['drive', 'walk', 'treat', 'assist'].includes(u.state), ph = Math.sin(performance.now() / 70) > 0; c.lights.red.emissiveIntensity = lit ? (ph ? 2.5 : .1) : .15; c.lights.wht.emissiveIntensity = lit ? (ph ? .1 : 2.5) : .15;
    if (u.state === 'drive') { sirenOn = Math.max(sirenOn, 1 - Math.min(1, Math.hypot(c.x - pl.x, c.z - pl.z) / 120));
      if (!J || (J.kind === 'ped' && !(J.q.down > 0))) { u.state = 'return'; u.job = null; return; }
      const d = driveTo(u, J.x, J.z, dt, true); if (d < 9 || u.t > 70) { u.state = 'walk'; u.t = 0; hold(c, dt); crewOut(u, true); } return; }
    if (u.state === 'walk') { hold(c, dt); if (!J) { u.state = 'back'; return; } if (walkCrew(u, J.x, J.z, dt, 4.2) || u.t > 14) { u.state = 'treat'; u.t = 0; if (J.kind === 'me') toast('🚑 EMTs are working on you…', 2000); else chatter.say(u.crew[0].p, ['Stay with me!', 'Pulse is weak, let\'s go!', 'Sir, can you hear me?'][Math.floor(Math.random() * 3)]); } return; }
    if (u.state === 'treat' || u.state === 'assist') {
      hold(c, dt);
      if (!J) { u.state = 'back'; u.t = 0; return; }
      poseCrew(u, J, dt, u.state === 'assist');
      if (u.state === 'assist') {
        if (u.t >= helpTime) revivePlayer(true);
      } else if (u.t >= 4.5) {
        u.t = 0;
        if (J.kind === 'me') u.state = 'assist';
        else {
          J.q.down = .01; J.q.patient = false; J.q.taken = false;
          u.job = null; u.state = 'back';
          chatter.say(J.q.p, 'Thank you… thank you.');
        }
      }
      return;
    }
    if (u.state === 'back') { hold(c, dt); if (walkCrew(u, c.x, c.z, dt, 3) || u.t > 10) { crewOut(u, false); u.state = 'return'; u.t = 0; } return; }
    if (u.state === 'return') { const d = driveTo(u, u.bay.x, u.bay.z, dt, false); if (d < 3) { u.state = 'idle'; hold(c, dt); } return; }
    if (u.state === 'idle') hold(c, dt);
  }

  /* ---------- you, down ---------- */
  function downUI(on) { let el = document.getElementById('emsUI'); if (!el) { el = document.createElement('div'); el.id = 'emsUI'; el.style.cssText = 'position:fixed;inset:0;z-index:35;display:none;align-items:flex-end;justify-content:center;padding-bottom:calc(max(20px,env(safe-area-inset-bottom)) + 140px);background:radial-gradient(ellipse at center,rgba(120,0,0,.0) 30%,rgba(90,0,10,.55));pointer-events:none';
      el.innerHTML = '<div style="pointer-events:auto;text-align:center;background:rgba(10,10,18,.9);border:2px solid #e63946;border-radius:16px;padding:12px 16px;color:#fff;font:600 13px Poppins,system-ui;max-width:92vw"><div style="font:28px Anton,Impact;color:#ff5a6a;letter-spacing:2px">YOU\'RE DOWN</div><div id="emsTxt" style="margin:4px 0 10px">Calling 911…</div><button id="emsGo" style="padding:10px 14px;border-radius:11px;border:2px solid #000;background:#ffffff;font:800 13px Poppins;cursor:pointer">🏥 Go to the hospital ($150)</button></div>';
      document.body.appendChild(el); const go = (e) => { e.preventDefault(); e.stopPropagation(); if (playerDown.on) revivePlayer(false); }; el.querySelector('#emsGo').addEventListener('click', go); el.querySelector('#emsGo').addEventListener('touchstart', go, { passive: false }); }
    el.style.display = on ? 'flex' : 'none'; return el; }
  function onDowned() {
    playerDown.on = true; playerDown.t = 0; playerDown.unit = null; downUI(true); dispT = 0; audio && audio.blip && audio.blip(300, 120, .5, 'sawtooth', .06);
  }
  function revivePlayer(onScene, assisted = true) {
    if (!playerDown.on) return; playerDown.on = false; downUI(false);
    const u = playerDown.unit;
    playerDown.unit = null;
    if (u?.job?.kind === 'me') { u.job = null; u.state = u.state === 'drive' ? 'return' : 'back'; u.t = 0; }
    me().root.rotation.x = 0; const K = ck.K;
    if (onScene) {
      if (assisted) { const bill = Math.min(SAVE.cash, 75); SAVE.cash -= bill; paintCash(); save(); toast(`🚑 Treated on scene. EMT bill $${bill}`, 2600); }
      else toast('You got back on your feet while waiting for help.', 2600);
      K.hp = 60; K.dead = false;
    }
    else { const bill = Math.min(SAVE.cash, 150); SAVE.cash -= bill; paintCash(); save(); const b = BEDS[1]; pl.x = b.x - 1.8; pl.z = b.z; pl.y = 0; K.hp = 100; K.sh = 0; K.dead = false; if (C.moved) C.moved(); toast(`🏥 You woke up in the ER at Dream City General. Bill $${bill}`, 3200); chatter.say(docs[0], 'Easy now. You were lucky.'); }
  }

  /* ---------- treatment at reception ---------- */
  const nearNurse = () => Math.hypot(pl.x - CX, pl.z - (Z0 + 5)) < 2.6;
  function treat() { const K = ck.K; if (K.hp >= 100 && K.sh >= 25) { chatter.say(nurse, 'You look healthy to me!'); return; } if (SAVE.cash < 60) { toast('Treatment is $60'); return; } SAVE.cash -= 60; paintCash(); save(); K.hp = 100; K.sh = Math.max(K.sh, 25); chatter.say(nurse, 'All patched up. Be careful out there.'); toast('🏥 Treated: full health + 25 armor ($60)', 2200); }

  /* ---------- per frame ---------- */
  function tick(dt) {
    staffTick(dt); const inn = inside(pl.x, pl.z); for (const l of lamps) l.intensity = inn ? 2.4 : 0;
    // NPCs knocked down near an available ambulance stay down until help comes (they get up on their own otherwise)
    for (const q of peds()) { if (q.down > 0 && !q.patient && q.down > 8) { q.patient = true; q.down = 75; } else if (!(q.down > 0) && q.patient) { q.patient = false; q.taken = false; } }
    dispT -= dt; if (dispT <= 0) { dispT = 1; dispatch(); }
    sirenOn = 0; for (const u of UNITS) unitTick(u, dt);
    if (playerDown.on) {
      const u = playerDown.unit, el = document.getElementById('emsTxt'), root = me().root;
      ck.K.dead = true;
      root.visible = true;
      root.rotation.x = -Math.PI / 2 * (u?.state === 'assist' ? 1 - helpProgress(u) : 1);
      playerDown.t += dt;
      if (el) el.textContent = u ? (u.state === 'drive' ? `🚑 Ambulance on the way · ${Math.round(Math.hypot(u.c.x - pl.x, u.c.z - pl.z))}m` : u.state === 'walk' ? '🚑 EMTs are running to you' : u.state === 'assist' ? '🚑 EMTs are helping you stand' : '🚑 EMTs are working on you') : 'Calling 911…';
      if (playerDown.t > 95 && u?.state !== 'assist') revivePlayer(true, false);
    }
    return { siren: sirenOn };
  }
  const dots = () => [{ x: CX, z: Z0 - 2, c: '#e63946', r: 7, icon: '🏥', name: 'Hospital' }, ...UNITS.filter((u) => u.state !== 'idle').map((u) => ({ x: u.c.x, z: u.c.z, c: '#ffffff', r: 4 }))];
  const target = () => (nearNurse() && !ck.K.dead ? { name: 'TREATMENT $60', use: treat } : null);
  return { tick, onDowned, revivePlayer, dots, target, inside, entrance: { x: CX, z: Z0 - 4 }, roofHeight: top + 6, get downed() { return playerDown.on; }, UNITS };
}
