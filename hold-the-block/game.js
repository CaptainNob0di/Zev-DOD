/* PERCI SHORTI: HOLD THE BLOCK (website game, desktop + phone browsers)
   Third-person blaster match on the boardwalk side of the city. BROKE-pilot sent his BROKE-bots to take the block.
   Play as Perci or ChatGPT, zap bots, grab drops, survive the clock. Civilians walk the block: don't hit them. */
import { PreviewStage, styleEditor, randomLook, CREATOR_CSS, THREE, makeRenderer, makeCity, makePerson, animPerson, makeBlaster, holdItem, Input, ThirdCam, Minimap, injectCss, clamp, lerp, wrapA, rng, textTex } from '../games/citykit/citykit.js';

const $ = (id) => document.getElementById(id);
const SAVE_K = 'htb_save_v1';
const SAVE = Object.assign({ best: 0, char: 'perci', sens: 1, wins: 0 }, JSON.parse(localStorage.getItem(SAVE_K) || '{}'));
const save = () => localStorage.setItem(SAVE_K, JSON.stringify(SAVE));
injectCss(CREATOR_CSS);

const { renderer, scene, camera, follow } = makeRenderer($('cv'));
const city = makeCity(scene, { blocks: 5, block: 60, road: 16, seed: 11 });
const cam = new ThirdCam(camera, city);
const inp = new Input($('cv'), { onKey, fire: true, aimLabel: 'AIM' }); inp.keyTurn = true; inp.qTurn = false; inp.eTurn = false;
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
  custom: { look: null, name: 'You' },   // made in the character creator (SAVE.custom, SAVE.customPower)
};
SAVE.custom = SAVE.custom || Object.assign(randomLook(), { top: 'jacket' }); SAVE.customPower = SAVE.customPower || 'rapid';
function syncCustom() { LOOKS.custom.look = SAVE.custom; LOOKS.custom.name = SAVE.name || 'You'; }
syncCustom();
let me, ally;
function spawnHero() {
  if (me) scene.remove(me.root); if (ally) scene.remove(ally.p.root);
  const L = LOOKS[SAVE.char]; me = makePerson(L.look, { screenHead: L.screen }); holdItem(me, makeBlaster(WEAPONS[0].col)); scene.add(me.root);
  const other = SAVE.char === 'chatgpt' ? 'perci' : 'chatgpt', LA = LOOKS[other];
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
const BOTS = []; let BOT_ID = 0;
function spawnBot(kind, id, x, z) {
  const b = kind === 'drone' ? makeDrone() : makeBot(kind); b.id = id ?? ++BOT_ID;
  if (x !== undefined) { b.x = b.tx = x; b.z = b.tz = z; scene.add(b.g); BOTS.push(b); return b; }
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
  const P = POWERS[SAVE.char]; $('tPow').innerHTML = pl.pcd > 0 ? `<b>${Math.ceil(pl.pcd)}</b>` : 'POWER'; $('tPow').classList.toggle('ready', !(pl.pcd > 0)); $('powK').textContent = pl.pcd > 0 ? `POWER ${Math.ceil(pl.pcd)}s` : `SPACE: ${P.name}`;
  $('wave').textContent = 'WAVE ' + wave + ' · ' + BOTS.filter((b) => b.alive).length + ' BOTS';
  $('cross').classList.toggle('zoom', !!(w.zoom && aiming()));
  $('hurt').style.opacity = clamp(1 - (T - lastHurt) * 2, 0, 0.7);
}
function aiming() { return inp.btn.aim || inp.k.has('KeyX'); }
/* ---------- Laser Tag controls: aim assist (Off / Light / Strong), FIRE modes, lead, POWER abilities ---------- */
const SPEED = { perci: 205, chatgpt: 195, custom: 205 };   // Laser Tag stats (px/s), scaled to metres below
let aimAssist = +(SAVE.assist || (inp.touch ? 3 : 2)), fireMode = SAVE.fireMode || 'stick';
const BOLT_V = 60;   // our shots are hitscan, but bots move: lead a little anyway so the assist lands on moving targets
function botAim(b) { const y = b.kind === 'drone' ? b.y : 1.15 * b.s; return new THREE.Vector3(b.x + (b.vx || 0) * 0.08, y, b.z + (b.vz || 0) * 0.08); }
function viewAng(v) { const o = camera.position; return { yaw: Math.atan2(v.x - o.x, v.z - o.z), pitch: Math.atan2(v.y - o.y, Math.hypot(v.x - o.x, v.z - o.z)) }; }
function aimDir() { const d = new THREE.Vector3(); camera.getWorldDirection(d); return { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(clamp(d.y, -1, 1)) }; }
const angD = (a, b) => wrapA(a - b);
// best bot inside a cone around a view direction, visible, in range (Laser Tag assistPick)
function assistPick(dir, cone) { let best = null, bs = 1e9; for (const b of BOTS) { if (!b.alive) continue; const v = botAim(b), d = Math.hypot(v.x - pl.x, v.z - pl.z); if (d > WEAPONS[pl.w].range) continue; const a = viewAng(v), da = Math.hypot(angD(a.yaw, dir.yaw), (a.pitch - dir.pitch) * 0.6), width = cone + Math.atan2(0.6 * b.s, Math.max(d, 1)); if (da > width) continue; if (city.blocked(pl.x, pl.z, b.x, b.z)) continue; const sc = da / width + d / 120; if (sc < bs) { bs = sc; best = { b, a, width, da }; } } return best; }
function autoTarget(dir, cone) { let best = null, bs = 1e9; for (const b of BOTS) { if (!b.alive) continue; const d = Math.hypot(b.x - pl.x, b.z - pl.z); if (d > WEAPONS[pl.w].range * 0.8 || city.blocked(pl.x, pl.z, b.x, b.z)) continue; let sc = d; if (dir) { const da = Math.abs(angD(viewAng(botAim(b)).yaw, dir.yaw)); if (da > cone) continue; sc = d * (1 + da * 2); } if (sc < bs) { bs = sc; best = b; } } return best; }
let lockT = null;
function turnToward(b, dt, rate) { const a = viewAng(botAim(b)); cam.yaw += angD(a.yaw, cam.yaw) * Math.min(1, dt * rate); cam.pitch += ((-a.pitch + 0.13) - cam.pitch) * Math.min(1, dt * rate * 0.6); }
const POWER_KINDS = { rapid: { name: "LET'S GOOO!", desc: 'Rapid fire for 4s', cd: 12 }, dash: { name: 'LOG OUT', desc: 'Teleport-dash forward', cd: 7 } };
const powerKind = () => (SAVE.char === 'perci' ? 'rapid' : SAVE.char === 'chatgpt' ? 'dash' : SAVE.customPower);
const POWERS = new Proxy({}, { get: () => POWER_KINDS[powerKind()] });
function usePower() {
  if (state !== 'play' || pl.dead || pl.pcd > 0) return; const P = POWERS[SAVE.char]; pl.pcd = P.cd; toast(P.name, 1000); sound('pick');
  burst(new THREE.Vector3(pl.x, 1, pl.z), powerKind() === 'rapid' ? '#ffd60a' : '#00e6ff', 20, 0.12);
  if (powerKind() === 'rapid') pl.rapid = 4;
  else { const mv = inp.move(), f = cam.forward(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw); let dx = f.x * -mv.y + rx * -mv.x, dz = f.z * -mv.y + rz * -mv.x; const m = Math.hypot(dx, dz); if (m < 0.2) { dx = f.x; dz = f.z; } else { dx /= m; dz /= m; }
    for (let k = 0; k < 18; k++) { const q = { x: pl.x + dx * 0.5, z: pl.z + dz * 0.5 }; city.collide(q, 0.4, pl.y); pl.x = q.x; pl.z = q.z; }
    burst(new THREE.Vector3(pl.x, 1, pl.z), '#00e6ff', 20, 0.12); }
}

/* ---------- match flow ---------- */
function startMatch() {
  BOTS.forEach((b) => scene.remove(b.g)); BOTS.length = 0; DROPS.forEach((d) => scene.remove(d.m)); DROPS.length = 0;
  spawnHero();
  const s = city.lots[2]; pl.x = s.cx; pl.z = s.z0 - 4; pl.y = 0; pl.vy = 0; Object.assign(pl, { pcd: 0, rapid: 0, hp: 100, sh: 100, w: 0, ammo: WEAPONS.map((w) => w.mag), res: WEAPONS.map((w) => w.reserve), cd: 0, reload: 0, nades: 3, snacks: 2, score: 0, kills: 0, streak: 0, dead: false });
  ally.x = pl.x + 2; ally.z = pl.z - 2; ally.hp = 100; ally.down = 0;
  cam.yaw = 0; cam.init = false; T = 0; if (!NET.on || NET.host) { matchT = MATCH; wave = 0; waveT = 2; if (NET.on) NET.send({ t: 'new' }); } else { const sp = city.randomSidewalk(); pl.x = sp.x; pl.z = sp.z; }
  state = 'play'; show('game'); toast('BROKE-pilot sent bots to the block. Hold it down!', 2600);
}
function nextWave() {
  wave++; const n = 3 + wave * 2; for (let i = 0; i < n; i++) spawnBot(wave >= 2 && i % 4 === 3 ? 'drone' : wave >= 3 && i % 6 === 5 ? 'brute' : 'bot');
  toast('WAVE ' + wave); feed('BROKE-pilot', `sent ${n} bots`, '#ff5a5a');
}
function endMatch(won) {
  state = 'over'; document.exitPointerLock?.();
  const best = pl.score > SAVE.best; if (best) SAVE.best = pl.score; if (won) SAVE.wins++; save();
  $('rTitle').textContent = won ? (NET.on ? 'SQUAD HELD THE BLOCK!' : 'BLOCK HELD!') : 'KNOCKED OUT'; $('rTitle').style.color = won ? '#7dff6a' : '#ff5a5a';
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
  pl.ammo[pl.w]--; pl.cd = w.rate * (pl.rapid > 0 ? 0.5 : 1);
  const sp = w.spread * (aiming() ? 0.4 : 1) * (Math.hypot(inp.move().x, inp.move().y) > 0.2 ? 1.6 : 1);
  ray.setFromCamera(new THREE.Vector2((Math.random() - 0.5) * sp * 2, (Math.random() - 0.5) * sp * 2), camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  // aim assist pull (Laser Tag assistAim): full near the middle of the cone, nothing at its edge
  if (aimAssist > 1) { const cone = aimAssist === 3 ? 0.42 : 0.24, maxPull = aimAssist === 3 ? 0.9 : 0.6, dir = { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(clamp(d.y, -1, 1)) }, pk = assistPick(dir, cone);
    if (pk) { const k = maxPull * (1 - Math.pow(Math.min(1, pk.da / pk.width), 2)), want = new THREE.Vector3().subVectors(botAim(pk.b), o).normalize(); d.lerp(want, k).normalize(); } }
  // nearest bot hit (sphere tests) vs building
  let best = null, bt = w.range;
  for (const b of BOTS) { if (!b.alive) continue; const parts = b.kind === 'drone' ? [[b.y, 0.6]] : [[1.0 * b.s, 0.6 * b.s], [1.72 * b.s, 0.36 * b.s], [0.45 * b.s, 0.4 * b.s]]; for (const [hy, r0] of parts) { const r = r0 * (inp.touch ? 1.35 : 1); const c = new THREE.Vector3(b.x, (b.kind === 'drone' ? 0 : 0) + hy, b.z); const t = rayS(o, d, c, r); if (t !== null && t < bt) { bt = t; best = { b, head: hy > 1.5 * b.s && b.kind !== 'drone' }; } } }
  let civHit = null; for (const c of CIVS) { const t = rayS(o, d, new THREE.Vector3(c.x, 1.2, c.z), 0.45); if (t !== null && t < bt) { bt = t; civHit = c; best = null; } }
  const end = o.clone().addScaledVector(d, bt);
  // buildings stop shots
  if (city.blocked(o.x, o.z, end.x, end.z, Math.max(1.4, end.y)) && city.blocked(muzzle().x, muzzle().z, end.x, end.z, Math.max(1.4, end.y))) { best = null; civHit = null; }   // shots clear the low boardwalk walls, buildings stop them
  const mz = muzzle(); tracer(mz, end, w.col, w.id === 'beam' ? 0.09 : 0.045, w.id === 'beam' ? 0.2 : 0.08); if (NET.on) NET.send({ t: 'shot', a: [mz.x, mz.y, mz.z].map((v) => +v.toFixed(2)), b: [end.x, end.y, end.z].map((v) => +v.toFixed(2)), c: w.col });
  burst(end, w.col, 4, 0.06);
  if (best) hitBot(best.b, w.dmg * (best.head ? 1.6 : 1), best.head, 'you');
  if (civHit) { civHit.flee = 4; pl.score = Math.max(0, pl.score - 50); toast('Watch the civilians! -50'); }
  me.recoil = 0.12; sound('shot', w.id);
}
function rayS(o, d, c, r) { const oc = new THREE.Vector3().subVectors(o, c), b = oc.dot(d), cc = oc.lengthSq() - r * r, h = b * b - cc; if (h < 0) return null; const t = -b - Math.sqrt(h); return t > 0 ? t : null; }
function hitBot(b, dmg, head, by) {
  if (NET.on && !NET.host) { b.flash = 0.1; if (by === 'you') { NET.send({ t: 'hit', id: b.id, dmg, head }); $('hitm').classList.remove('on'); void $('hitm').offsetWidth; $('hitm').classList.add('on'); $('hitm').classList.toggle('head', !!head); } return; }
  hitBotAuth(b, dmg, head, by === 'you' ? NET.me : by === 'ally' ? 'ally' : by, by === 'you' ? myName() : by === 'ally' ? ally.name : (NET.peers.get(by)?.name || 'Crew'));
}
function hitBotAuth(b, dmg, head, byId, byName) {
  const by = byId === NET.me ? 'you' : byId === 'ally' ? 'ally' : 'peer';
  b.hp -= dmg; b.flash = 0.1; burst(new THREE.Vector3(b.x, b.kind === 'drone' ? b.y : 1.2 * b.s, b.z), '#ffb0b0', 4, 0.07);
  if (by === 'you') { $('hitm').classList.remove('on'); void $('hitm').offsetWidth; $('hitm').classList.add('on'); if (head) $('hitm').classList.add('head'); else $('hitm').classList.remove('head'); }
  if (b.hp <= 0 && b.alive) { if (NET.on) NET.send({ t: 'kill', id: b.id, by: byId, name: byName, head: !!head }); killBot(b, head, byId, byName); }
}
function killBot(b, head, byId, byName) {
    if (!b.alive) return;
    b.alive = false; burst(new THREE.Vector3(b.x, 1, b.z), '#ff3a4a', 18, 0.14); scene.remove(b.g); sound('boom');
    const name = b.kind === 'drone' ? 'BROKE-drone' : b.kind === 'brute' ? 'BROKE-brute' : 'BROKE-bot';
    if (byId === NET.me) { pl.kills++; pl.streak++; const pts = (b.kind === 'brute' ? 250 : b.kind === 'drone' ? 150 : 100) + (head ? 50 : 0); pl.score += pts; feed(myName(), name + (head ? ' (HEADSHOT)' : ''), '#ffd60a'); if (pl.streak === 3) toast('3 STREAK!'); if (pl.streak === 6) toast('UNSTOPPABLE!'); }
    else feed(byName, name, '#22e6ff');
    const r = ((b.id * 9301 + 49297) % 233280) / 233280; drop(b.x, b.z, r < 0.45 ? 'ammo' : r < 0.65 ? 'snack' : r < 0.85 ? 'shield' : 'nade');
}
function reload() { const w = WEAPONS[pl.w]; if (pl.reload > 0 || pl.ammo[pl.w] === w.mag || pl.res[pl.w] <= 0) return; pl.reload = 1.1; sound('reload'); }
function throwNade() { if (pl.nades <= 0) return; pl.nades--; const f = cam.forward(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: '#7dff6a', emissive: '#3aff2a', emissiveIntensity: 1 })); const p = muzzle(); m.position.copy(p); scene.add(m); NADES.push({ m, v: new THREE.Vector3(f.x * 16, 7 + Math.sin(cam.pitch) * -4, f.z * 16), t: 1.6 }); }
function eatSnack() { if (pl.snacks <= 0 || pl.hp >= 100) return; pl.snacks--; pl.hp = Math.min(100, pl.hp + 50); toast('+50 HP (snack break)'); sound('pick'); }
function hurt(dmg) { if (pl.dead) return; lastHurt = T; const s = Math.min(pl.sh, dmg); pl.sh -= s; pl.hp -= dmg - s; pl.streak = 0; if (pl.hp <= 0) { pl.hp = 0; pl.dead = true; if (NET.on) { toast('DOWN! Back in 5…', 4000); pl.score = Math.max(0, pl.score - 100); setTimeout(() => { if (state !== 'play') return; const sp = city.randomSidewalk(); Object.assign(pl, { x: sp.x, z: sp.z, hp: 100, sh: 50, dead: false }); toast('BACK IN'); }, 5000); } else setTimeout(() => endMatch(false), 900); } }

/* ---------- keys ---------- */
function onKey(c) {
  if (c === 'Escape' || c === 'KeyP') { if (state === 'play') { state = 'pause'; show('pause'); } else if (state === 'pause') { state = 'play'; show('game'); } return; }
  if (state === 'title' && (c === 'Enter' || c === 'Space')) startMatch();
  if (state !== 'play') return;
  if (c === 'Digit1' || c === 'Digit2' || c === 'Digit3') { pl.w = +c.slice(-1) - 1; pl.reload = 0; swapGun(); }
  if (c === 'Space') usePower();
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
function spawnBolt(from, v, dmg) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a3a' })); m.position.copy(from); scene.add(m); BOLTS.push({ m, v, t: 2.2, dmg }); sound('enemy'); }
function nearestTarget(b) { let best = { x: pl.x, z: pl.z, dead: pl.dead }, bd = pl.dead ? 1e9 : Math.hypot(pl.x - b.x, pl.z - b.z); for (const q of NET.peers.values()) { if (q.tx === undefined || q.dead) continue; const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < bd) { bd = d; best = { x: q.x, z: q.z, dead: false }; } } return best; }
function update(dt) {
  T += dt;
  if (state !== 'play') return;
  const auth = !NET.on || NET.host; netTick(dt);
  if (auth) { matchT -= dt; if (matchT <= 0) { if (NET.on) NET.send({ t: 'end' }); endMatch(true); return; }
  waveT -= dt; if (waveT <= 0 && BOTS.filter((b) => b.alive).length < 3) { nextWave(); waveT = 6; } } else matchT -= dt;
  const look = inp.takeLook(); const sensMul = (aiming() && WEAPONS[pl.w].zoom ? 0.4 : 1) * SAVE.sens;
  look.dx *= sensMul; look.dy *= sensMul;
  // Laser Tag sticks: AIM stick and FIRE stick turn the view (|x|^1.3 curve), Q/E and arrow keys turn on a keyboard
  const st = inp.stickTurn(); let turn = st.yaw * SAVE.sens + inp.keyYaw();
  pl.pcd = Math.max(0, (pl.pcd || 0) - dt); pl.rapid = Math.max(0, (pl.rapid || 0) - dt); inp.quick = Math.max(0, inp.quick - dt);
  if (aimAssist > 1 && turn) { const pk = assistPick(aimDir(), 0.12); if (pk) turn *= aimAssist === 3 ? 0.5 : 0.7; }   // friction over a target
  look.dx += turn * dt / 0.0032; look.dy += st.pitch * dt / 0.0032;
  // firing: FIRE stick drag = shoot that way (snaps onto a bot near it), hold the middle = closest bot, quick tap = short burst, AUTO mode fires at bots in front
  let tFire = false;
  if (inp.fs) { tFire = true; if (inp.fs.m > 0.15) { const pk = aimAssist > 1 ? assistPick(aimDir(), aimAssist === 3 ? 0.55 : 0.35) : null; if (pk) turnToward(pk.b, dt, 6); } else { const t0 = (lockT && lockT.alive && !city.blocked(pl.x, pl.z, lockT.x, lockT.z)) ? lockT : autoTarget(); lockT = t0; if (t0) turnToward(t0, dt, 9); else tFire = false; } }
  else if (inp.quick > 0) { const t0 = autoTarget(); if (t0) { turnToward(t0, dt, 10); tFire = true; } }
  else if (inp.touch && fireMode === 'auto' && !(inp.aim && inp.aim.m > 0.12)) { const t0 = (lockT && lockT.alive && !city.blocked(pl.x, pl.z, lockT.x, lockT.z)) ? lockT : autoTarget(aimDir(), 0.6); lockT = t0; if (t0) { turnToward(t0, dt, 6); tFire = true; } }
  if (!pl.dead) {
    // movement relative to camera
    const mv = inp.move();
    const sp = SPEED[SAVE.char] * 0.027;   // Laser Tag move speed per fighter, no sprint: stick push = speed
    const f = cam.forward(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    const vx = (f.x * -mv.y + rx * -mv.x) * sp, vz = (f.z * -mv.y + rz * -mv.x) * sp;
    const p = { x: pl.x + vx * dt, z: pl.z + vz * dt }; city.collide(p, 0.4, pl.y); pl.x = p.x; pl.z = p.z;
    const gnd = city.groundAt(pl.x, pl.z);
    if (inp.k.has('KeyC') && pl.ground) { pl.vy = 6.2; pl.ground = false; }
    pl.vy -= 18 * dt; pl.y += pl.vy * dt; if (pl.y <= gnd) { pl.y = gnd; pl.vy = 0; pl.ground = true; }
    const moving = Math.hypot(vx, vz);
    // body faces camera direction when aiming/shooting, else movement
    const want = (aiming() || inp.fire || tFire || pl.cd > 0 || inp.touch) ? cam.yaw : moving > 0.3 ? Math.atan2(vx, vz) : pl.yaw;
    pl.yaw += wrapA(want - pl.yaw) * Math.min(1, dt * 12);
    me.root.position.set(pl.x, pl.y, pl.z); me.root.rotation.y = pl.yaw;
    animPerson(me, moving, dt, aiming() || inp.fire || tFire || pl.cd > 0, !pl.ground);
    // shooting
    pl.cd -= dt; const w = WEAPONS[pl.w];
    if (pl.reload > 0) { pl.reload -= dt; if (pl.reload <= 0) { const need = w.mag - pl.ammo[pl.w], n = Math.min(need, pl.res[pl.w]); pl.ammo[pl.w] += n; pl.res[pl.w] -= n; } }
    if (inp.fire || tFire) { fire(); if (!w.auto && !inp.touch) inp.fire = false; }
  }
  cam.update(pl.x, pl.y, pl.z, dt, look, { dist: aiming() ? (WEAPONS[pl.w].zoom ? 1.6 : 2.8) : 4.4, side: 0.7, h: 1.55 });
  camera.fov = lerp(camera.fov, aiming() && WEAPONS[pl.w].zoom ? 30 : innerWidth < innerHeight ? 74 : 62, Math.min(1, dt * 10)); camera.updateProjectionMatrix();
  // ally AI: follows, shoots nearest bot in sight
  if (ally) ally.p.root.visible = !NET.on;
  if (ally && !NET.on) {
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
    if (!auth) { const k = 1 - Math.exp(-dt * 10); const ox = b.x, oz = b.z; b.x = lerp(b.x, b.tx, k); b.z = lerp(b.z, b.tz, k); b.yaw = b.tyaw ?? b.yaw; b.g.position.set(b.x, b.kind === 'drone' ? b.y + Math.sin(b.ph * 3) * 0.25 : city.groundAt(b.x, b.z), b.z); b.g.rotation.y = b.yaw; b.legs.forEach((l, k2) => (l.rotation.x = Math.sin(b.ph * 7 + k2 * Math.PI) * 0.5 * Math.min(1, Math.hypot(b.x - ox, b.z - oz) * 30))); b.bar.scale.x = Math.max(0.01, b.hp / b.max); b.bar.lookAt(camera.position); if (b.flash > 0) b.flash -= dt; continue; }
    const tg = nearestTarget(b), dx = tg.x - b.x, dz = tg.z - b.z, d = Math.hypot(dx, dz) || 1, see = d < 48 && !city.blocked(b.x, b.z, tg.x, tg.z);
    let mx = 0, mz = 0; const want = b.kind === 'brute' ? 6 : b.kind === 'drone' ? 10 : 13;
    if (d > want || !see) { mx = dx / d; mz = dz / d; } else { mx = (-dz / d) * b.strafe * 0.6; mz = (dx / d) * b.strafe * 0.6; if (Math.random() < dt * 0.4) b.strafe *= -1; }
    const sp = b.kind === 'drone' ? 5 : b.kind === 'brute' ? 2.6 : 3.4;
    const p = { x: b.x + mx * sp * dt, z: b.z + mz * sp * dt }; if (b.kind !== 'drone') city.collide(p, 0.5 * b.s); b.vx = (p.x - b.x) / dt; b.vz = (p.z - b.z) / dt; b.x = p.x; b.z = p.z;
    b.yaw = Math.atan2(dx, dz); b.g.position.set(b.x, b.kind === 'drone' ? b.y + Math.sin(b.ph * 3) * 0.25 : city.groundAt(b.x, b.z), b.z); b.g.rotation.y = b.yaw;
    b.legs.forEach((l, k) => (l.rotation.x = Math.sin(b.ph * 7 + k * Math.PI) * 0.5));
    b.bar.scale.x = Math.max(0.01, b.hp / b.max); b.bar.lookAt(camera.position);
    if (b.flash > 0) { b.flash -= dt; b.g.scale.setScalar(1.06); } else b.g.scale.setScalar(1);
    b.cd -= dt;
    if (see && b.cd <= 0 && d < 45 && !tg.dead) {
      b.cd = (b.kind === 'brute' ? 0.5 : 1.1) + Math.random() * 1.0;
      const from = new THREE.Vector3(b.x, b.kind === 'drone' ? b.y : 1.15 * b.s, b.z), aim = new THREE.Vector3(tg.x + (Math.random() - 0.5) * 1.2, 1.1, tg.z + (Math.random() - 0.5) * 1.2);
      const v = aim.sub(from).normalize().multiplyScalar(26), dmg = b.kind === 'brute' ? 12 : b.kind === 'drone' ? 6 : 8; spawnBolt(from, v, dmg); if (NET.on) NET.send({ t: 'bolt', f: from.toArray().map((q) => +q.toFixed(2)), v: v.toArray().map((q) => +q.toFixed(2)), d: dmg });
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
  map.draw(pl.x, pl.z, cam.yaw, [...BOTS.filter((b) => b.alive).map((b) => ({ x: b.x, z: b.z, c: '#ff2a3a', r: 3 })), ...(NET.on ? [...NET.peers.values()].map((q) => ({ x: q.x, z: q.z, c: '#22e6ff', r: 4 })) : [{ x: ally.x, z: ally.z, c: '#22e6ff', r: 3 }]), ...DROPS.map((d) => ({ x: d.x, z: d.z, c: DROP_KIND[d.kind], r: 2 }))]);
  hud();
}

/* ---------- title screen camera orbit ---------- */
function titleCam(t) { const a = t * 0.06; camera.position.set(Math.cos(a) * 120, 55, Math.sin(a) * 120); camera.lookAt(0, 0, 0); follow(0, 0); }

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { if (state === 'create') stage.update(Math.min(0.05, dt)); else if (state === 'title' || state === 'chars') titleCam(now / 1000); update(dt); renderer.render(scene, camera); } catch (e) { console.error(e); }
}

/* ---------- menus + touch buttons ---------- */
function charsView() {
  syncCustom();
  $('chList').innerHTML = Object.entries(LOOKS).map(([k, v]) => `<button class="ch ${SAVE.char === k ? 'on' : ''}" data-k="${k}">${k === 'custom' ? '<div class="mk">✨</div>' : `<img src="../perci-game/assets/${k}.png" alt="${v.name}">`}<b>${k === 'custom' ? esc(v.name).toUpperCase() : v.name}</b><small>${k === 'perci' ? "Power: LET'S GOOO! rapid fire" : k === 'chatgpt' ? 'Power: LOG OUT dash' : 'Your own fighter · ' + POWER_KINDS[SAVE.customPower].name}</small>${k === 'custom' ? '<span class="edit">CREATE / EDIT</span>' : ''}</button>`).join('');
  document.querySelectorAll('.ch').forEach((b) => (b.onclick = () => { SAVE.char = b.dataset.k; save(); if (b.dataset.k === 'custom') openCreator(); else charsView(); }));
}
const esc = (t) => String(t).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
/* character creator: live 3D preview on a lit pad above the city, options on the side */
const stage = new PreviewStage(scene, camera);
function openCreator() {
  state = 'create'; show(null); $('creator').classList.add('on'); document.body.classList.remove('playing');
  $('crName').value = SAVE.name || ''; const preview = () => stage.show(SAVE.custom, { blaster: makeBlaster(SAVE.customPower === 'rapid' ? '#ffd60a' : '#22e6ff') });
  styleEditor($('crRows'), SAVE.custom, () => { save(); preview(); });
  document.querySelectorAll('#crPower button').forEach((b) => { b.classList.toggle('sel', b.dataset.v === SAVE.customPower); b.onclick = () => { SAVE.customPower = b.dataset.v; save(); document.querySelectorAll('#crPower button').forEach((x) => x.classList.toggle('sel', x === b)); preview(); }; });
  preview();
}
$('crDone').onclick = () => { const n = $('crName').value.trim().slice(0, 14); if (n) SAVE.name = n; SAVE.char = 'custom'; save(); syncCustom(); stage.hide(); $('creator').classList.remove('on'); spawnHero(); charsView(); show('chars'); state = 'chars'; if (NET.on) try { NET.ch.track({ name: myName(), char: SAVE.char, look: SAVE.custom, at: NET.at }); } catch (e) {} };
$('bPlay').onclick = startMatch; $('bChars').onclick = () => { charsView(); show('chars'); state = 'chars'; }; $('bChDone').onclick = () => { show('title'); state = 'title'; };
$('bHelp').onclick = () => show('help'); $('bHelpX').onclick = () => show('title');
$('bAgain').onclick = startMatch; $('bMenu').onclick = () => { state = 'title'; show('title'); };
$('bResume').onclick = () => { state = 'play'; show('game'); }; $('bQuit').onclick = () => { state = 'title'; show('title'); };
$('hPause').onclick = () => { state = 'pause'; show('pause'); document.exitPointerLock?.(); };
$('sens').value = SAVE.sens; $('sens').oninput = (e) => { SAVE.sens = +e.target.value; save(); };
inp.tap($('tPow'), usePower);
document.querySelectorAll('#setAssist button').forEach((b) => (b.onclick = () => { aimAssist = +b.dataset.v; SAVE.assist = aimAssist; save(); syncSet(); }));
document.querySelectorAll('#setFire button').forEach((b) => (b.onclick = () => { fireMode = b.dataset.v; SAVE.fireMode = fireMode; save(); syncSet(); }));
function syncSet() { document.querySelectorAll('#setAssist button').forEach((b) => b.classList.toggle('sel', +b.dataset.v === aimAssist)); document.querySelectorAll('#setFire button').forEach((b) => b.classList.toggle('sel', b.dataset.v === fireMode)); }
syncSet();
inp.tap($('tRel'), reload); inp.tap($('tNade'), throwNade);
document.querySelectorAll('.slot').forEach((s, i) => inp.tap(s, () => { if (state !== 'play') return; if (i < 3) { pl.w = i; pl.reload = 0; swapGun(); } else if (i === 3) throwNade(); else eatSnack(); }));
$('best').textContent = SAVE.best;
spawnHero(); me.root.visible = ally.p.root.visible = true; me.root.position.set(0, 0, 0);
requestAnimationFrame(frame);

/* ---------- online squad (Supabase Realtime: presence + broadcast, channel htb-squad-1, max 8) ----------
   The oldest player in the lobby is the host: it runs the clock, waves and bots and sends their state 10x a second.
   Everyone else sends hits to the host. If the host leaves, the next oldest player takes over the bots it already has. */
const SB_URL = 'https://gfxtobocpqagikouxqmp.supabase.co', SB_KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev', SQUAD = 'htb-squad-1', SQUAD_MAX = 8;
const NET = { on: false, ch: null, me: (crypto.randomUUID ? crypto.randomUUID() : String(Math.random())).slice(0, 12), host: false, peers: new Map(), at: Date.now(), t: 0, send(m) { if (this.ch) try { Promise.resolve(this.ch.send({ type: 'broadcast', event: 'm', payload: Object.assign({ from: this.me }, m) })).catch(() => {}); } catch (e) {} } };
function myName() { return SAVE.name || LOOKS[SAVE.char].name; }
let sbc = null;
async function netJoin() {
  if (!window.supabase) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
  sbc = sbc || window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 30 } } });
  NET.at = Date.now();
  const ch = sbc.channel(SQUAD, { config: { broadcast: { self: false, ack: false }, presence: { key: NET.me } } }); NET.ch = ch;
  ch.on('presence', { event: 'sync' }, netSync);
  ch.on('broadcast', { event: 'm' }, ({ payload }) => netMsg(payload));
  await new Promise((ok, no) => { const to = setTimeout(() => no(new Error('timeout')), 12000); ch.subscribe(async (st) => { if (st === 'SUBSCRIBED') { clearTimeout(to); await ch.track({ name: myName(), char: SAVE.char, look: SAVE.char === 'custom' ? SAVE.custom : null, at: NET.at }); ok(); } }); });
  NET.on = true; await new Promise((r) => setTimeout(r, 900)); netSync();
}
function netLeave() { if (NET.ch) { try { NET.ch.untrack(); sbc.removeChannel(NET.ch); } catch (e) {} } for (const q of NET.peers.values()) scene.remove(q.p.root); NET.peers.clear(); NET.on = false; NET.ch = null; NET.host = false; }
function netSync() {
  if (!NET.ch) return; const st = NET.ch.presenceState();
  const all = Object.entries(st).map(([k, v]) => [k, v[0]]).sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : 1)).slice(0, SQUAD_MAX);
  const wasHost = NET.host; NET.host = !all.length || all[0][0] === NET.me;
  if (NET.host && !wasHost && state === 'play' && NET.on) { toast('You are running the bots now'); BOTS.forEach((b) => { b.cd = 1 + Math.random(); }); }
  const keep = new Set();
  for (const [id, m] of all) { if (id === NET.me) continue; keep.add(id); let q = NET.peers.get(id);
    const lk = m.char === 'custom' && m.look ? m.look : null; if (!q || q.char !== m.char || JSON.stringify(q.lk) !== JSON.stringify(lk)) { if (q) scene.remove(q.p.root); const L = LOOKS[m.char] || LOOKS.perci; const p = makePerson(lk || (m.char === 'custom' ? LOOKS.perci.look : L.look), { screenHead: !lk && L.screen }); holdItem(p, makeBlaster('#22e6ff')); const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(m.name, 256, 48, 'rgba(14,10,24,.7)', '#22e6ff', '800 30px Poppins, sans-serif'), depthTest: false })); tag.scale.set(1.6, 0.3, 1); tag.position.y = 2.25; p.root.add(tag); scene.add(p.root); q = Object.assign(q || { x: 0, z: 0, y: 0, yaw: 0 }, { p, char: m.char, lk }); NET.peers.set(id, q); }
    q.name = m.name; }
  for (const [id, q] of NET.peers) if (!keep.has(id)) { scene.remove(q.p.root); NET.peers.delete(id); }
  $('squad').textContent = NET.on ? `ONLINE SQUAD · ${all.length}/${SQUAD_MAX}${NET.host ? ' · HOST' : ''}` : '';
  if (all.length >= SQUAD_MAX && !all.some(([id]) => id === NET.me)) { toast('Squad lobby is full, try again soon'); netLeave(); }
}
function netMsg(m) {
  const q = NET.peers.get(m.from);
  if (m.t === 'p' && q) { q.tx = m.x; q.ty = m.y; q.tz = m.z; q.tyaw = m.yaw; q.sp = m.sp; q.aim = m.aim; q.dead = m.dead; if (q.x === 0 && q.z === 0) { q.x = m.x; q.z = m.z; } }
  else if (m.t === 'st' && !NET.host) {
    matchT = m.mt; wave = m.w; const seen = new Set();
    for (const [id, kind, x, z, hp, yaw] of m.b) { seen.add(id); let b = BOTS.find((o) => o.id === id); if (!b) { if (state !== 'play') continue; b = spawnBot(['bot', 'drone', 'brute'][kind], id, x, z); } b.tx = x; b.tz = z; b.hp = hp; b.tyaw = yaw; BOT_ID = Math.max(BOT_ID, id); }
    for (const b of BOTS) if (b.alive && !seen.has(b.id)) { b.alive = false; scene.remove(b.g); }
    for (let i = BOTS.length - 1; i >= 0; i--) if (!BOTS[i].alive) BOTS.splice(i, 1);
  }
  else if (m.t === 'hit' && NET.host) { const b = BOTS.find((o) => o.id === m.id && o.alive); if (b) hitBotAuth(b, Math.min(m.dmg, 120), m.head, m.from, q?.name || 'Crew'); }
  else if (m.t === 'kill') { const b = BOTS.find((o) => o.id === m.id); if (b) killBot(b, m.head, m.by, m.name); }
  else if (m.t === 'bolt') spawnBolt(new THREE.Vector3(...m.f), new THREE.Vector3(...m.v), m.d);
  else if (m.t === 'shot') { tracer(new THREE.Vector3(...m.a), new THREE.Vector3(...m.b), m.c, 0.045, 0.08); }
  else if (m.t === 'end' && state === 'play') endMatch(true);
  else if (m.t === 'new' && state === 'over') { toast('New match started. Press PLAY AGAIN to jump in', 2600); }
}
function netTick(dt) {
  if (!NET.on) return; NET.t += dt;
  for (const q of NET.peers.values()) { if (q.tx === undefined) continue; const k = 1 - Math.exp(-dt * 10); const ox = q.x, oz = q.z; q.x = lerp(q.x, q.tx, k); q.z = lerp(q.z, q.tz, k); q.y = lerp(q.y, q.ty, k); q.yaw += wrapA(q.tyaw - q.yaw) * k; q.p.root.visible = !q.dead; q.p.root.position.set(q.x, q.y, q.z); q.p.root.rotation.y = q.yaw; animPerson(q.p, q.sp || 0, dt, q.aim); }
  if (NET.t < 0.1) return; NET.t = 0;
  NET.send({ t: 'p', x: +pl.x.toFixed(2), y: +pl.y.toFixed(2), z: +pl.z.toFixed(2), yaw: +pl.yaw.toFixed(2), sp: +(Math.hypot(inp.move().x, inp.move().y) * 4.6).toFixed(1), aim: aiming() || inp.fire || inp.btn.fire, dead: pl.dead });
  if (NET.host) NET.send({ t: 'st', mt: +matchT.toFixed(1), w: wave, b: BOTS.filter((b) => b.alive).map((b) => [b.id, b.kind === 'drone' ? 1 : b.kind === 'brute' ? 2 : 0, +b.x.toFixed(2), +b.z.toFixed(2), Math.round(b.hp), +b.yaw.toFixed(2)]) });
}
async function playOnline() {
  const n = $('inName').value.trim().slice(0, 14); if (n) { SAVE.name = n; save(); }
  $('bOnline').textContent = 'CONNECTING…';
  try { if (!NET.on) await netJoin(); } catch (e) { $('bOnline').textContent = 'PLAY ONLINE (SQUAD)'; toast('Could not reach the lobby. Try again.'); return; }
  $('bOnline').textContent = 'PLAY ONLINE (SQUAD)';
  startMatch(); toast(NET.peers.size ? `Joined ${NET.peers.size} player${NET.peers.size > 1 ? 's' : ''}. Hold the block together!` : 'You are first in the squad. Friends join your match.', 2800);
}
$('bOnline').onclick = playOnline; $('inName').value = SAVE.name || '';
$('bPlay').onclick = () => { if (NET.on) netLeave(); startMatch(); };
$('bQuit').onclick = $('bMenu').onclick = () => { if (NET.on) netLeave(); state = 'title'; show('title'); };
$('bAgain').onclick = () => { startMatch(); };
addEventListener('pagehide', () => { if (NET.ch) try { NET.ch.untrack(); } catch (e) {} });
window.HTB = { NET,  pl, BOTS, CIVS, startMatch, get state() { return state; }, inp, cam, city, fire, nextWave, endMatch, update };
