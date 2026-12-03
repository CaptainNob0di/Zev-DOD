/* PERCI SHORTI: HOLD THE BLOCK (website game, desktop + phone browsers)
   Third-person blaster match on the boardwalk side of the city. BROKE-pilot sent his BROKE-bots to take the block.
   Play as Perci or ChatGPT, zap bots, grab drops, survive the clock. Civilians walk the block: don't hit them. */
import { THREE, makeRenderer, makeCity, makePerson, animPerson, makeBlaster, holdItem, Input, ThirdCam, Minimap, injectCss, clamp, lerp, wrapA, rng, textTex } from '../games/citykit/citykit.js';

const $ = (id) => document.getElementById(id);
const SAVE_K = 'htb_save_v1';
const SAVE = Object.assign({ best: 0, char: 'perci', sens: 1, wins: 0 }, JSON.parse(localStorage.getItem(SAVE_K) || '{}'));
const save = () => localStorage.setItem(SAVE_K, JSON.stringify(SAVE));
injectCss('');

const { renderer, scene, camera, follow } = makeRenderer($('cv'));
const city = makeCity(scene, { blocks: 5, block: 60, road: 16, seed: 11 });
const cam = new ThirdCam(camera, city);
const inp = new Input($('cv'), { onKey });
const map = new Minimap($('map'), city, 0.7);

/* ---------- weapons ---------- */
const WEAPONS = [
  { id: 'blaster', name: 'Pocket Blaster', dmg: 22, rate: 0.28, mag: 12, reserve: 60, spread: 0.012, range: 70, col: '#22e6ff', auto: false },
  { id: 'zapper', name: 'Zapper SMG', dmg: 11, rate: 0.08, mag: 32, reserve: 120, spread: 0.03, range: 55, col: '#7dff6a', auto: true },
  { id: 'beam', name: 'Beam Rifle', dmg: 70, rate: 0.9, mag: 4, reserve: 20, spread: 0.002, range: 140, col: '#ff4fd8', auto: false, zoom: true },
];
const pl = { x: 0, y: 0, z: 0, vy: 0, yaw: 0, hp: 100, sh: 100, w: 0, ammo: WEAPONS.map((w) => w.mag), res: WEAPONS.map((w) => w.reserve), cd: 0, reload: 0, nades: 3, snacks: 2, ground: true, score: 0, kills: 0, streak: 0, dead: false };
let state = 'title', T = 0, matchT = 180, wave = 0, waveT = 0, lastHurt = 0;
const MATCH = 180;

/* ---------- characters ---------- */
const LOOKS = {
  perci: { look: { skin: 1, hair: 'twists', hl: '#9b59ff', top: 'jacket', topCol: '#d22b3a', pants: '#25304a', shoes: '#ffffff', cap: false, chain: true }, name: 'Perci' },
  chatgpt: { look: { skin: 1, top: 'suit', topCol: '#121216', pants: '#121216', shoes: '#0b0b0d', cap: false, chain: false }, name: 'ChatGPT', screen: true },
};
let me, ally;
function spawnHero() {
  if (me) scene.remove(me.root); if (ally) scene.remove(ally.p.root);
  const L = LOOKS[SAVE.char]; me = makePerson(L.look, { screenHead: L.screen }); holdItem(me, makeBlaster(WEAPONS[0].col)); scene.add(me.root);
  const other = SAVE.char === 'perci' ? 'chatgpt' : 'perci', LA = LOOKS[other];
  ally = { p: makePerson(LA.look, { screenHead: LA.screen }), name: LA.name, x: 0, z: 0, yaw: 0, cd: 0, hp: 100, down: 0 }; holdItem(ally.p, makeBlaster('#22e6ff')); scene.add(ally.p.root);
}

/* ---------- BROKE-bots ---------- */
const faceTex = new THREE.TextureLoader().load('../perci-game/assets/brokepilot.png'); faceTex.colorSpace = THREE.SRGBColorSpace;
const botMat = new THREE.MeshStandardMaterial({ color: '#2a2a31', metalness: 0.7, roughness: 0.35 }), redGlow = new THREE.MeshStandardMaterial({ color: '#ff2a3a', emissive: '#ff1028', emissiveIntensity: 1.6 });
function makeBot(kind) {
  const g = new THREE.Group(), big = kind === 'brute';
  const s = big ? 1.35 : 1;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32 * s, 0.6 * s, 6, 12), botMat); body.position.y = 1.0 * s; g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.42 * s, 0.42 * s), botMat); head.position.y = 1.72 * s; g.add(head);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.38 * s, 0.34 * s), new THREE.MeshBasicMaterial({ map: faceTex })); face.position.set(0, 1.72 * s, 0.215 * s); g.add(face);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52 * s, 0.06 * s, 0.44 * s), redGlow); visor.position.y = 1.95 * s; g.add(visor);
  const legs = []; for (const x of [-0.16, 0.16]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.1 * s, 0.6 * s, 8), botMat); l.geometry.translate(0, -0.3 * s, 0); l.position.set(x * s, 0.62 * s, 0); g.add(l); legs.push(l); }
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.6), botMat); gun.position.set(0.38 * s, 1.15 * s, 0.3); g.add(gun);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), redGlow); tip.position.set(0.38 * s, 1.15 * s, 0.62); g.add(tip);
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.08), new THREE.MeshBasicMaterial({ color: '#ff2a3a', depthTest: false })); bar.position.y = 2.3 * s; bar.renderOrder = 5; g.add(bar);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { g, legs, bar, kind, s, hp: big ? 160 : kind === 'drone' ? 40 : 70, max: big ? 160 : kind === 'drone' ? 40 : 70, x: 0, z: 0, y: kind === 'drone' ? 3.2 : 0, yaw: 0, cd: 1 + Math.random(), ph: Math.random() * 6, alive: true, strafe: Math.random() < 0.5 ? 1 : -1 };
}
function makeDrone() {
  const g = new THREE.Group(); const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), botMat); g.add(core);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshBasicMaterial({ map: faceTex })); face.position.z = 0.4; g.add(face);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 24), redGlow); ring.rotation.x = Math.PI / 2; g.add(ring);
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.08), new THREE.MeshBasicMaterial({ color: '#ff2a3a', depthTest: false })); bar.position.y = 0.8; bar.renderOrder = 5; g.add(bar);
  return { g, legs: [], bar, kind: 'drone', s: 1, hp: 40, max: 40, x: 0, z: 0, y: 3.4, yaw: 0, cd: 1.5, ph: Math.random() * 6, alive: true, strafe: 1 };
}
const BOTS = [];
function spawnBot(kind) {
  const b = kind === 'drone' ? makeDrone() : makeBot(kind);
  let p, tries = 0; do { p = city.randomRoadPoint(); tries++; } while (tries < 30 && Math.hypot(p.x - pl.x, p.z - pl.z) < 45);
  b.x = p.x; b.z = p.z; scene.add(b.g); BOTS.push(b); return b;
}

/* ---------- civilians (don't zap them) ---------- */
const CIVS = []; const CIV_LOOKS = [{ hair: 'long', hairCol: '#b0302a', top: 'tank', topCol: '#9b59ff', topCol2: '#ffffff', pants: '#e8a0c8', skin: 4, cap: false, chain: false }, { hair: 'fade', top: 'jacket', topCol: '#2a6fd6', pants: '#222', skin: 0, cap: true, capCol: '#e23a5a', chain: false }, { hair: 'bun', hairCol: '#e8e2d0', top: 'tank', topCol: '#f2d45a', topCol2: '#333', pants: '#1c1c22', skin: 5, cap: false, chain: false }, { hair: 'long', hairCol: '#38c6c0', top: 'tank', topCol: '#e8b84a', pants: '#2b3445', skin: 3, cap: false, chain: false }, { hair: 'twists', top: 'tank', topCol: '#111', topCol2: '#e23a5a', pants: '#3a2a20', skin: 2, cap: true, chain: true }];
for (let i = 0; i < 22; i++) { const p = makePerson(CIV_LOOKS[i % CIV_LOOKS.length]); const s = city.randomSidewalk(); const c = { p, x: s.x, z: s.z, tx: s.x, tz: s.z, sp: 1.3 + Math.random() * 0.5, flee: 0 }; scene.add(p.root); CIVS.push(c); }

/* ---------- pickups + fx ---------- */
const DROPS = [];
const dropGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
const DROP_KIND = { ammo: '#ffd60a', snack: '#ff78c8', shield: '#22a8ff', nade: '#7dff6a' };
function drop(x, z, kind) { const m = new THREE.Mesh(dropGeo, new THREE.MeshStandardMaterial({ color: DROP_KIND[kind], emissive: DROP_KIND[kind], emissiveIntensity: 0.5, roughness: 0.4 })); m.position.set(x, 0.7, z); m.castShadow = true; scene.add(m); DROPS.push({ m, kind, x, z, t: 20 }); }
const FX = [];
function tracer(a, b, col, w = 0.06, life = 0.09) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(w, w, L, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); scene.add(m); FX.push({ m, t: life, life });
}
function burst(p, col, n = 10, sz = 0.12) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(sz, 6, 4), new THREE.MeshBasicMaterial({ color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(p); const v = new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8); scene.add(m); FX.push({ m, t: 0.5, life: 0.5, v }); } }
const NADES = [];

/* ---------- UI ---------- */
function feed(a, b, col = '#fff') { const d = document.createElement('div'); d.className = 'kf'; d.innerHTML = `<b style="color:${col}">${a}</b> <span>⚡</span> ${b}`; $('feed').prepend(d); setTimeout(() => d.remove(), 4500); while ($('feed').children.length > 5) $('feed').lastChild.remove(); }
function toast(t, ms = 1600) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms); }
function hud() {
  const w = WEAPONS[pl.w];
  $('hp').style.width = pl.hp + '%'; $('sh').style.width = pl.sh + '%'; $('hpN').textContent = Math.ceil(pl.hp); $('shN').textContent = Math.ceil(pl.sh);
  const m = Math.max(0, Math.ceil(matchT)); $('timer').textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  $('score').textContent = pl.score; $('lvl').textContent = 1 + Math.floor(pl.kills / 5);
  document.querySelectorAll('.slot').forEach((s, i) => { s.classList.toggle('on', i === pl.w); const a = s.querySelector('em'); if (i < 3) a.textContent = `${pl.ammo[i]}/${pl.res[i]}`; else if (i === 3) a.textContent = pl.nades; else a.textContent = pl.snacks; });
  $('rel').style.display = pl.reload > 0 ? 'block' : 'none';
  $('wave').textContent = 'WAVE ' + wave + ' · ' + BOTS.filter((b) => b.alive).length + ' BOTS';
  $('cross').classList.toggle('zoom', !!(w.zoom && aiming()));
  $('hurt').style.opacity = clamp(1 - (T - lastHurt) * 2, 0, 0.7);
}
function aiming() { return inp.btn.aim || inp.k.has('KeyX'); }

/* ---------- match flow ---------- */
function startMatch() {
  BOTS.forEach((b) => scene.remove(b.g)); BOTS.length = 0; DROPS.forEach((d) => scene.remove(d.m)); DROPS.length = 0;
  spawnHero();
  const s = city.lots[2]; pl.x = s.cx; pl.z = s.z0 - 4; pl.y = 0; pl.vy = 0; Object.assign(pl, { hp: 100, sh: 100, w: 0, ammo: WEAPONS.map((w) => w.mag), res: WEAPONS.map((w) => w.reserve), cd: 0, reload: 0, nades: 3, snacks: 2, score: 0, kills: 0, streak: 0, dead: false });
  ally.x = pl.x + 2; ally.z = pl.z - 2; ally.hp = 100; ally.down = 0;
  cam.yaw = 0; cam.init = false; matchT = MATCH; wave = 0; waveT = 2; T = 0;
  state = 'play'; show('game'); toast('BROKE-pilot sent bots to the block. Hold it down!', 2600);
}
function nextWave() {
  wave++; const n = 3 + wave * 2; for (let i = 0; i < n; i++) spawnBot(wave >= 2 && i % 4 === 3 ? 'drone' : wave >= 3 && i % 6 === 5 ? 'brute' : 'bot');
  toast('WAVE ' + wave); feed('BROKE-pilot', `sent ${n} bots`, '#ff5a5a');
}
function endMatch(won) {
  state = 'over'; document.exitPointerLock?.();
  const best = pl.score > SAVE.best; if (best) SAVE.best = pl.score; if (won) SAVE.wins++; save();
  $('rTitle').textContent = won ? 'BLOCK HELD!' : 'KNOCKED OUT'; $('rTitle').style.color = won ? '#7dff6a' : '#ff5a5a';
  $('rStats').innerHTML = `Score <b>${pl.score}</b>${best ? ' · NEW BEST' : ''}<br>Bots zapped <b>${pl.kills}</b> · Waves <b>${wave}</b><br>Best <b>${SAVE.best}</b> · Blocks held <b>${SAVE.wins}</b>`;
  $('rGrade').textContent = pl.kills >= 30 ? 'A+' : pl.kills >= 20 ? 'A' : pl.kills >= 12 ? 'B' : pl.kills >= 6 ? 'C' : pl.kills >= 2 ? 'D' : 'F';
  show('over');
}
function show(id) { for (const s of ['title', 'chars', 'over', 'pause', 'help']) $(s).classList.toggle('on', s === id); document.body.classList.toggle('playing', id === 'game'); }

/* ---------- shooting ---------- */
const ray = new THREE.Raycaster();
function muzzle() { const v = new THREE.Vector3(); me.held.getWorldPosition(v); v.y += 0.05; return v; }
function fire() {
  const w = WEAPONS[pl.w]; if (pl.cd > 0 || pl.reload > 0) return;
  if (pl.ammo[pl.w] <= 0) { reload(); return; }
  pl.ammo[pl.w]--; pl.cd = w.rate;
  const sp = w.spread * (aiming() ? 0.4 : 1) * (Math.hypot(inp.move().x, inp.move().y) > 0.2 ? 1.6 : 1);
  ray.setFromCamera(new THREE.Vector2((Math.random() - 0.5) * sp * 2, (Math.random() - 0.5) * sp * 2), camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  // nearest bot hit (sphere tests) vs building
  let best = null, bt = w.range;
  for (const b of BOTS) { if (!b.alive) continue; const parts = b.kind === 'drone' ? [[b.y, 0.6]] : [[1.0 * b.s, 0.6 * b.s], [1.72 * b.s, 0.36 * b.s], [0.45 * b.s, 0.4 * b.s]]; for (const [hy, r0] of parts) { const r = r0 * (inp.touch ? 1.35 : 1); const c = new THREE.Vector3(b.x, (b.kind === 'drone' ? 0 : 0) + hy, b.z); const t = rayS(o, d, c, r); if (t !== null && t < bt) { bt = t; best = { b, head: hy > 1.5 * b.s && b.kind !== 'drone' }; } } }
  let civHit = null; for (const c of CIVS) { const t = rayS(o, d, new THREE.Vector3(c.x, 1.2, c.z), 0.45); if (t !== null && t < bt) { bt = t; civHit = c; best = null; } }
  const end = o.clone().addScaledVector(d, bt);
  // buildings stop shots
  if (city.blocked(o.x, o.z, end.x, end.z, end.y) && city.blocked(muzzle().x, muzzle().z, end.x, end.z, end.y)) { best = null; civHit = null; }
  tracer(muzzle(), end, w.col, w.id === 'beam' ? 0.09 : 0.045, w.id === 'beam' ? 0.2 : 0.08);
  burst(end, w.col, 4, 0.06);
  if (best) hitBot(best.b, w.dmg * (best.head ? 1.6 : 1), best.head, 'you');
  if (civHit) { civHit.flee = 4; pl.score = Math.max(0, pl.score - 50); toast('Watch the civilians! -50'); }
  me.recoil = 0.12; sound('shot', w.id);
}
function rayS(o, d, c, r) { const oc = new THREE.Vector3().subVectors(o, c), b = oc.dot(d), cc = oc.lengthSq() - r * r, h = b * b - cc; if (h < 0) return null; const t = -b - Math.sqrt(h); return t > 0 ? t : null; }
function hitBot(b, dmg, head, by) {
  b.hp -= dmg; b.flash = 0.1; burst(new THREE.Vector3(b.x, b.kind === 'drone' ? b.y : 1.2 * b.s, b.z), '#ffb0b0', 4, 0.07);
  if (by === 'you') { $('hitm').classList.remove('on'); void $('hitm').offsetWidth; $('hitm').classList.add('on'); if (head) $('hitm').classList.add('head'); else $('hitm').classList.remove('head'); }
  if (b.hp <= 0 && b.alive) {
    b.alive = false; burst(new THREE.Vector3(b.x, 1, b.z), '#ff3a4a', 18, 0.14); scene.remove(b.g); sound('boom');
    const name = b.kind === 'drone' ? 'BROKE-drone' : b.kind === 'brute' ? 'BROKE-brute' : 'BROKE-bot';
    if (by === 'you') { pl.kills++; pl.streak++; const pts = (b.kind === 'brute' ? 250 : b.kind === 'drone' ? 150 : 100) + (head ? 50 : 0); pl.score += pts; feed(LOOKS[SAVE.char].name, name + (head ? ' (HEADSHOT)' : ''), '#ffd60a'); if (pl.streak === 3) toast('3 STREAK!'); if (pl.streak === 6) toast('UNSTOPPABLE!'); }
    else feed(ally.name, name, '#22e6ff');
    const r = Math.random(); drop(b.x, b.z, r < 0.45 ? 'ammo' : r < 0.65 ? 'snack' : r < 0.85 ? 'shield' : 'nade');
  }
}
function reload() { const w = WEAPONS[pl.w]; if (pl.reload > 0 || pl.ammo[pl.w] === w.mag || pl.res[pl.w] <= 0) return; pl.reload = 1.1; sound('reload'); }
function throwNade() { if (pl.nades <= 0) return; pl.nades--; const f = cam.forward(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: '#7dff6a', emissive: '#3aff2a', emissiveIntensity: 1 })); const p = muzzle(); m.position.copy(p); scene.add(m); NADES.push({ m, v: new THREE.Vector3(f.x * 16, 7 + Math.sin(cam.pitch) * -4, f.z * 16), t: 1.6 }); }
function eatSnack() { if (pl.snacks <= 0 || pl.hp >= 100) return; pl.snacks--; pl.hp = Math.min(100, pl.hp + 50); toast('+50 HP (snack break)'); sound('pick'); }
function hurt(dmg) { if (pl.dead) return; lastHurt = T; const s = Math.min(pl.sh, dmg); pl.sh -= s; pl.hp -= dmg - s; pl.streak = 0; if (pl.hp <= 0) { pl.hp = 0; pl.dead = true; setTimeout(() => endMatch(false), 900); } }

/* ---------- keys ---------- */
function onKey(c) {
  if (c === 'Escape' || c === 'KeyP') { if (state === 'play') { state = 'pause'; show('pause'); } else if (state === 'pause') { state = 'play'; show('game'); } return; }
  if (state === 'title' && (c === 'Enter' || c === 'Space')) startMatch();
  if (state !== 'play') return;
  if (c === 'Digit1' || c === 'Digit2' || c === 'Digit3') { pl.w = +c.slice(-1) - 1; pl.reload = 0; swapGun(); }
  if (c === 'KeyR') reload(); if (c === 'KeyQ' || c === 'KeyG') throwNade(); if (c === 'KeyF' || c === 'KeyE') eatSnack();
}
function swapGun() { if (me.held) me.held.parent.remove(me.held); holdItem(me, makeBlaster(WEAPONS[pl.w].col, pl.w === 2)); }

/* ---------- audio (synth, no files) ---------- */
let AC; function sound(k, v) {
  try { AC = AC || new AudioContext(); const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.connect(g); g.connect(AC.destination);
    if (k === 'shot') { o.type = 'square'; o.frequency.setValueAtTime(v === 'beam' ? 1400 : v === 'zapper' ? 900 : 1100, t); o.frequency.exponentialRampToValueAtTime(120, t + (v === 'beam' ? 0.3 : 0.1)); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); }
    else if (k === 'boom') { o.type = 'sawtooth'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.4); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45); }
    else if (k === 'pick') { o.type = 'sine'; o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(990, t + 0.07); g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); }
    else if (k === 'reload') { o.type = 'triangle'; o.frequency.setValueAtTime(300, t); o.frequency.setValueAtTime(500, t + 0.12); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); }
    else if (k === 'enemy') { o.type = 'sawtooth'; o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.12); g.gain.setValueAtTime(0.025, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14); }
    o.start(t); o.stop(t + 0.5);
  } catch (e) {}
}

/* ---------- update ---------- */
const BOLTS = [];
function update(dt) {
  T += dt;
  if (state !== 'play') return;
  matchT -= dt; if (matchT <= 0) { endMatch(true); return; }
  waveT -= dt; if (waveT <= 0 && BOTS.filter((b) => b.alive).length < 3) { nextWave(); waveT = 6; }
  const look = inp.takeLook(); const sensMul = (aiming() && WEAPONS[pl.w].zoom ? 0.4 : 1) * SAVE.sens;
  look.dx *= sensMul; look.dy *= sensMul;
  if (!pl.dead) {
    // movement relative to camera
    const mv = inp.move(); const sprint = (inp.k.has('ShiftLeft') || inp.btn.sprint) && mv.y < -0.3 && !aiming();
    const sp = (sprint ? 7.5 : 4.6) * (aiming() ? 0.6 : 1);
    const f = cam.forward(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    const vx = (f.x * -mv.y + rx * -mv.x) * sp, vz = (f.z * -mv.y + rz * -mv.x) * sp;
    const p = { x: pl.x + vx * dt, z: pl.z + vz * dt }; city.collide(p, 0.4, pl.y); pl.x = p.x; pl.z = p.z;
    const gnd = city.groundAt(pl.x, pl.z);
    if ((inp.k.has('Space') || inp.btn.jump) && pl.ground) { pl.vy = 6.2; pl.ground = false; }
    pl.vy -= 18 * dt; pl.y += pl.vy * dt; if (pl.y <= gnd) { pl.y = gnd; pl.vy = 0; pl.ground = true; }
    const moving = Math.hypot(vx, vz);
    // body faces camera direction when aiming/shooting, else movement
    const want = (aiming() || inp.fire || inp.btn.fire || pl.cd > 0) ? cam.yaw : moving > 0.3 ? Math.atan2(vx, vz) : pl.yaw;
    pl.yaw += wrapA(want - pl.yaw) * Math.min(1, dt * 12);
    me.root.position.set(pl.x, pl.y, pl.z); me.root.rotation.y = pl.yaw;
    animPerson(me, moving, dt, aiming() || inp.fire || inp.btn.fire || pl.cd > 0, !pl.ground);
    // shooting
    pl.cd -= dt; const w = WEAPONS[pl.w];
    if (pl.reload > 0) { pl.reload -= dt; if (pl.reload <= 0) { const need = w.mag - pl.ammo[pl.w], n = Math.min(need, pl.res[pl.w]); pl.ammo[pl.w] += n; pl.res[pl.w] -= n; } }
    if (inp.fire || inp.btn.fire) { fire(); if (!w.auto) { inp.fire = false; inp.btn.fire = false; } }
  }
  cam.update(pl.x, pl.y, pl.z, dt, look, { dist: aiming() ? (WEAPONS[pl.w].zoom ? 1.6 : 2.8) : 4.4, side: 0.7, h: 1.55 });
  camera.fov = lerp(camera.fov, aiming() && WEAPONS[pl.w].zoom ? 30 : innerWidth < innerHeight ? 74 : 62, Math.min(1, dt * 10)); camera.updateProjectionMatrix();
  // ally AI: follows, shoots nearest bot in sight
  if (ally) {
    const tx = pl.x - Math.sin(pl.yaw + 0.9) * 3, tz = pl.z - Math.cos(pl.yaw + 0.9) * 3, dx = tx - ally.x, dz = tz - ally.z, dd = Math.hypot(dx, dz);
    const sp = dd > 2 ? Math.min(7, dd * 1.5) : 0; if (dd > 0.1) { const p = { x: ally.x + (dx / dd) * sp * dt, z: ally.z + (dz / dd) * sp * dt }; city.collide(p, 0.4); ally.x = p.x; ally.z = p.z; }
    if (dd > 30) { ally.x = pl.x - 2; ally.z = pl.z - 2; }
    let tgt = null, td = 40; for (const b of BOTS) { if (!b.alive) continue; const d = Math.hypot(b.x - ally.x, b.z - ally.z); if (d < td && !city.blocked(ally.x, ally.z, b.x, b.z)) { td = d; tgt = b; } }
    ally.cd -= dt; let face = sp > 0.3 ? Math.atan2(dx, dz) : ally.yaw;
    if (tgt) { face = Math.atan2(tgt.x - ally.x, tgt.z - ally.z); if (ally.cd <= 0) { ally.cd = 0.55 + Math.random() * 0.4; const a = new THREE.Vector3(); ally.p.held.getWorldPosition(a); const hitIt = Math.random() < 0.55; const e = new THREE.Vector3(tgt.x + (hitIt ? 0 : (Math.random() - 0.5) * 2), tgt.kind === 'drone' ? tgt.y : 1.2, tgt.z); tracer(a, e, '#22e6ff', 0.04); if (hitIt) hitBot(tgt, 14, false, 'ally'); } }
    ally.yaw += wrapA(face - ally.yaw) * Math.min(1, dt * 10); ally.p.root.position.set(ally.x, city.groundAt(ally.x, ally.z), ally.z); ally.p.root.rotation.y = ally.yaw; animPerson(ally.p, sp, dt, !!tgt);
  }
  // bots
  for (const b of BOTS) {
    if (!b.alive) continue; b.ph += dt;
    const dx = pl.x - b.x, dz = pl.z - b.z, d = Math.hypot(dx, dz), see = d < 48 && !city.blocked(b.x, b.z, pl.x, pl.z);
    let mx = 0, mz = 0; const want = b.kind === 'brute' ? 6 : b.kind === 'drone' ? 10 : 13;
    if (d > want || !see) { mx = dx / d; mz = dz / d; } else { mx = (-dz / d) * b.strafe * 0.6; mz = (dx / d) * b.strafe * 0.6; if (Math.random() < dt * 0.4) b.strafe *= -1; }
    const sp = b.kind === 'drone' ? 5 : b.kind === 'brute' ? 2.6 : 3.4;
    const p = { x: b.x + mx * sp * dt, z: b.z + mz * sp * dt }; if (b.kind !== 'drone') city.collide(p, 0.5 * b.s); b.x = p.x; b.z = p.z;
    b.yaw = Math.atan2(dx, dz); b.g.position.set(b.x, b.kind === 'drone' ? b.y + Math.sin(b.ph * 3) * 0.25 : city.groundAt(b.x, b.z), b.z); b.g.rotation.y = b.yaw;
    b.legs.forEach((l, k) => (l.rotation.x = Math.sin(b.ph * 7 + k * Math.PI) * 0.5));
    b.bar.scale.x = Math.max(0.01, b.hp / b.max); b.bar.lookAt(camera.position);
    if (b.flash > 0) { b.flash -= dt; b.g.scale.setScalar(1.06); } else b.g.scale.setScalar(1);
    b.cd -= dt;
    if (see && b.cd <= 0 && d < 45 && !pl.dead) {
      b.cd = (b.kind === 'brute' ? 0.5 : 1.1) + Math.random() * 1.0;
      const from = new THREE.Vector3(b.x, b.kind === 'drone' ? b.y : 1.15 * b.s, b.z), aim = new THREE.Vector3(pl.x + (Math.random() - 0.5) * 1.2, pl.y + 1.1, pl.z + (Math.random() - 0.5) * 1.2);
      const v = aim.sub(from).normalize().multiplyScalar(26); const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a3a' })); m.position.copy(from); scene.add(m);
      BOLTS.push({ m, v, t: 2.2, dmg: b.kind === 'brute' ? 12 : b.kind === 'drone' ? 6 : 8 }); sound('enemy');
    }
  }
  for (let i = BOLTS.length - 1; i >= 0; i--) { const o = BOLTS[i]; o.t -= dt; o.m.position.addScaledVector(o.v, dt); const p = o.m.position;
    if (Math.hypot(p.x - pl.x, p.z - pl.z) < 0.55 && p.y > pl.y + 0.2 && p.y < pl.y + 2.1) { hurt(o.dmg); o.t = 0; }
    else if (city.blocked(p.x - o.v.x * dt, p.z - o.v.z * dt, p.x, p.z, p.y)) o.t = 0;
    if (o.t <= 0) { scene.remove(o.m); BOLTS.splice(i, 1); } }
  // grenades
  for (let i = NADES.length - 1; i >= 0; i--) { const n = NADES[i]; n.t -= dt; n.v.y -= 18 * dt; n.m.position.addScaledVector(n.v, dt); if (n.m.position.y < 0.2) { n.m.position.y = 0.2; n.v.y *= -0.4; n.v.x *= 0.6; n.v.z *= 0.6; }
    if (n.t <= 0) { const c = n.m.position; burst(c, '#7dff6a', 26, 0.2); sound('boom'); for (const b of BOTS) if (b.alive && Math.hypot(b.x - c.x, b.z - c.z) < 6) hitBot(b, 90, false, 'you'); scene.remove(n.m); NADES.splice(i, 1); } }
  // drops
  for (let i = DROPS.length - 1; i >= 0; i--) { const d = DROPS[i]; d.t -= dt; d.m.rotation.y += dt * 2; d.m.position.y = 0.7 + Math.sin(T * 3 + i) * 0.12;
    if (Math.hypot(d.x - pl.x, d.z - pl.z) < 1.3) { if (d.kind === 'ammo') pl.res = pl.res.map((r, k) => r + WEAPONS[k].mag); if (d.kind === 'snack') pl.snacks++; if (d.kind === 'shield') pl.sh = Math.min(100, pl.sh + 40); if (d.kind === 'nade') pl.nades++; toast({ ammo: '+AMMO', snack: '+SNACK', shield: '+40 SHIELD', nade: '+GLITCH BOMB' }[d.kind], 900); sound('pick'); d.t = 0; }
    if (d.t <= 0) { scene.remove(d.m); DROPS.splice(i, 1); } }
  // civilians stroll, flee from fights
  for (const c of CIVS) {
    let near = false; for (const b of BOTS) if (b.alive && Math.hypot(b.x - c.x, b.z - c.z) < 14) { near = true; break; }
    if (near && c.flee <= 0) { c.flee = 3; const a = Math.random() * 6.28; c.tx = c.x + Math.cos(a) * 20; c.tz = c.z + Math.sin(a) * 20; }
    c.flee -= dt; const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
    if (d < 1) { const s = city.randomSidewalk(); if (Math.hypot(s.x - c.x, s.z - c.z) < 70) { c.tx = s.x; c.tz = s.z; } }
    const sp = c.flee > 0 ? 5 : c.sp; const p = { x: c.x + (dx / (d || 1)) * sp * dt, z: c.z + (dz / (d || 1)) * sp * dt }; city.collide(p, 0.35); if (p.hit) { c.tx = c.x - dx; c.tz = c.z - dz; } c.x = p.x; c.z = p.z;
    c.p.root.position.set(c.x, city.groundAt(c.x, c.z), c.z); c.p.root.rotation.y = Math.atan2(dx, dz); animPerson(c.p, sp, dt);
  }
  for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t -= dt; f.m.material.opacity = Math.max(0, f.t / f.life); if (f.v) { f.v.y -= 14 * dt; f.m.position.addScaledVector(f.v, dt); } if (f.t <= 0) { scene.remove(f.m); f.m.geometry.dispose(); FX.splice(i, 1); } }
  follow(pl.x, pl.z);
  map.draw(pl.x, pl.z, cam.yaw, [...BOTS.filter((b) => b.alive).map((b) => ({ x: b.x, z: b.z, c: '#ff2a3a', r: 3 })), { x: ally.x, z: ally.z, c: '#22e6ff', r: 3 }, ...DROPS.map((d) => ({ x: d.x, z: d.z, c: DROP_KIND[d.kind], r: 2 }))]);
  hud();
}

/* ---------- title screen camera orbit ---------- */
function titleCam(t) { const a = t * 0.06; camera.position.set(Math.cos(a) * 120, 55, Math.sin(a) * 120); camera.lookAt(0, 0, 0); follow(0, 0); }

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { if (state === 'title' || state === 'chars') titleCam(now / 1000); update(dt); renderer.render(scene, camera); } catch (e) { console.error(e); }
}

/* ---------- menus + touch buttons ---------- */
function charsView() { $('chList').innerHTML = Object.entries(LOOKS).map(([k, v]) => `<button class="ch ${SAVE.char === k ? 'on' : ''}" data-k="${k}"><img src="../perci-game/assets/${k}.png" alt="${v.name}"><b>${v.name}</b><small>${k === 'perci' ? 'Twists, red jacket, too relaxed' : 'Screen face, cyan tie, too knowing'}</small></button>`).join(''); document.querySelectorAll('.ch').forEach((b) => (b.onclick = () => { SAVE.char = b.dataset.k; save(); charsView(); })); }
$('bPlay').onclick = startMatch; $('bChars').onclick = () => { charsView(); show('chars'); state = 'chars'; }; $('bChDone').onclick = () => { show('title'); state = 'title'; };
$('bHelp').onclick = () => show('help'); $('bHelpX').onclick = () => show('title');
$('bAgain').onclick = startMatch; $('bMenu').onclick = () => { state = 'title'; show('title'); };
$('bResume').onclick = () => { state = 'play'; show('game'); }; $('bQuit').onclick = () => { state = 'title'; show('title'); };
$('hPause').onclick = () => { state = 'pause'; show('pause'); document.exitPointerLock?.(); };
$('sens').value = SAVE.sens; $('sens').oninput = (e) => { SAVE.sens = +e.target.value; save(); };
inp.hold($('tFire'), 'fire'); inp.hold($('tAim'), 'aim'); inp.hold($('tJump'), 'jump'); inp.hold($('tRun'), 'sprint');
inp.tap($('tRel'), reload); inp.tap($('tNade'), throwNade);
document.querySelectorAll('.slot').forEach((s, i) => inp.tap(s, () => { if (state !== 'play') return; if (i < 3) { pl.w = i; pl.reload = 0; swapGun(); } else if (i === 3) throwNade(); else eatSnack(); }));
$('best').textContent = SAVE.best;
spawnHero(); me.root.visible = ally.p.root.visible = true; me.root.position.set(0, 0, 0);
requestAnimationFrame(frame);
window.HTB = { pl, BOTS, CIVS, startMatch, get state() { return state; }, inp, cam, city, fire, nextWave, endMatch, update };
