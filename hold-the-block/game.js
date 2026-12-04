/* PERCI SHORTI: HOLD THE BLOCK (website game, desktop + phone browsers)
   Third-person blaster match on the boardwalk side of the city. BROKE-pilot sent his BROKE-bots to take the block.
   Play as Perci or ChatGPT, zap bots, grab drops, survive the clock. Civilians walk the block: don't hit them. */
import { PreviewStage, styleEditor, randomLook, CREATOR_CSS, THREE, makeRenderer, makeCity, makePerson, animPerson, makeBlaster, holdItem, Input, ThirdCam, Minimap, injectCss, clamp, lerp, wrapA, rng, textTex, makeCar, driveCar, CAR_MODELS, Traffic, CityAudio, Chatter, Police } from '../games/citykit/citykit.js';
import { MenuLobby, LOBBY_CSS, lobbyTicker } from '../games/citykit/lobby.js';
import { buildGunShop, GunInspect } from '../games/citykit/gunshop.js';

const $ = (id) => document.getElementById(id);
const SAVE_K = 'htb_save_v1';
const SAVE = Object.assign({ best: 0, char: 'perci', sens: 1, wins: 0 }, JSON.parse(localStorage.getItem(SAVE_K) || '{}'));
const save = () => localStorage.setItem(SAVE_K, JSON.stringify(SAVE));
injectCss(CREATOR_CSS);

const { renderer, scene, camera, follow } = makeRenderer($('cv'));
// blocks (1,2) HQ + Zap Shack, (3,1) Burger Blast + Taco Tower and (2,3) Block Motors are kept clear for the shops
const SHOP_BLOCKS = ['1,2', '3,1', '2,3', '1,4', '4,2', '2,1'];   // + two Maybe Castle restaurants + BLOCK ARMS gun store (2,1)
const city = makeCity(scene, { blocks: 5, block: 60, road: 16, seed: 11, special: (i, j) => SHOP_BLOCKS.includes(i + ',' + j) });
const cam = new ThirdCam(camera, city);
/* traffic, city sound and talking people (shared city kit) */
const traffic = new Traffic(scene, city, 14, 5);
const audio = new CityAudio();
const chatter = new Chatter({
  greet: ['Nice day on the block.', 'You hear the Zap Shack restocked?', 'Watch out for those BROKE-bots.', 'Taco Tower got a deal today!', 'Block Motors got new rides.', 'Hey, I seen you on the news!', 'Keep the block safe out there.', 'Is that a Beam Rifle? Fancy.', 'My cousin works at Burger Blast.', 'Maybe Castle sliders hit different.', 'Meet me at Maybe Castle.', 'Don\'t jaywalk, okay?'],
  danger: ['Bots! Run!', 'Get down!', 'Somebody stop those bots!', 'Not again, BROKE-pilot!', 'Hold the block!'],
  talk: ['What\'s good?', 'Just tryna get a burger.', 'BROKE-pilot gave my car a D minus.', 'You ever drive the Neon GT? Fast!', 'Rick tried to sell me a car three times today.', 'The beach is nice this time of day.', 'Hold it down for us, okay?', 'Dez at HQ says you\'re the real deal.', 'I saw a drone over the boardwalk.', 'Nia at the Zap Shack is the best.'],
  convo: [['You going to the beach later?', 'Only if the bots ain\'t there.'], ['Burger Blast or Taco Tower?', 'Both. Obviously.'], ['Maybe Castle tonight?', 'Maybe. Ha!'], ['How many sliders you get?', 'Twelve. Don\'t judge.'], ['Did you see that car fly by?', 'Yeah, a Thunder Muscle.'], ['My phone keeps glitching.', 'Blame BROKE-pilot.'], ['Rick sold me a hatch.', 'The free one? Nice.'], ['Traffic is crazy today.', 'Every day, man.']],
});
const people = () => [...CIVS, ...(typeof STAFF !== 'undefined' ? STAFF : [])];
const inp = new Input($('cv'), { onKey, fire: true, aimLabel: 'AIM' }); inp.keyTurn = true; inp.qTurn = false; inp.eTurn = false;
const map = new Minimap($('map'), city, 0.7);

/* ---------- weapons ---------- */
const WEAPONS = [
  { id: 'blaster', name: 'Pocket Blaster', dmg: 22, rate: 0.28, mag: 12, reserve: 60, spread: 0.012, range: 70, col: '#22e6ff', auto: false },
  { id: 'zapper', name: 'Zapper SMG', dmg: 11, rate: 0.08, mag: 32, reserve: 120, spread: 0.03, range: 55, col: '#7dff6a', auto: true },
  { id: 'beam', name: 'Beam Rifle', dmg: 70, rate: 0.9, mag: 4, reserve: 20, spread: 0.002, range: 140, col: '#ff4fd8', auto: false, zoom: true },
  // BLOCK ARMS (gun store). Fictional guns, bullets with tracers + muzzle flash. price = store price, ammoP = price per refill
  { id: 'pistol', gun: 1, icon: '🔫', name: '9mm Pistol', desc: 'Light, accurate, 15 rounds.', price: 300, ammoP: 30, dmg: 26, rate: 0.2, mag: 15, reserve: 90, spread: 0.01, range: 80, col: '#ffe08a' },
  { id: 'revolver', gun: 1, icon: '🤠', name: 'Heavy Revolver', desc: 'Six shots that hit like a truck.', price: 650, ammoP: 40, dmg: 65, rate: 0.55, mag: 6, reserve: 36, spread: 0.006, range: 90, col: '#ffd36a' },
  { id: 'smg', gun: 1, icon: '💨', name: 'Compact SMG', desc: 'Full-auto, sprays fast.', price: 900, ammoP: 50, dmg: 13, rate: 0.065, mag: 30, reserve: 180, spread: 0.035, range: 60, col: '#ffe08a', auto: true },
  { id: 'shotgun', gun: 1, icon: '💥', name: 'Pump Shotgun', desc: '8 pellets a blast. Point blank king.', price: 1100, ammoP: 50, dmg: 15, pellets: 8, rate: 0.85, mag: 6, reserve: 36, spread: 0.09, range: 32, col: '#ffb85a' },
  { id: 'rifle', gun: 1, icon: '🎖️', name: 'Assault Rifle', desc: 'Full-auto, steady, long range.', price: 1800, ammoP: 70, dmg: 21, rate: 0.1, mag: 30, reserve: 180, spread: 0.016, range: 110, col: '#ffe08a', auto: true },
  { id: 'sniper', gun: 1, icon: '🎯', name: 'Sniper Rifle', desc: 'Scope zoom, one-shot most bots.', price: 2500, ammoP: 80, dmg: 160, rate: 1.3, mag: 5, reserve: 25, spread: 0.001, range: 220, col: '#fff2b0', zoom: true },
  { id: 'minigun', gun: 1, icon: '🌀', name: 'Minigun', desc: 'Spins up, then shreds. 200 rounds.', price: 6000, ammoP: 200, dmg: 12, rate: 0.045, mag: 200, reserve: 400, spread: 0.05, range: 70, col: '#ffd36a', auto: true, spin: true },
  { id: 'glauncher', gun: 1, icon: '🥚', name: 'Grenade Launcher', desc: 'Lobs bouncing grenades. Boom.', price: 4000, ammoP: 120, dmg: 130, rate: 0.9, mag: 6, reserve: 18, spread: 0, range: 60, col: '#7dff6a', explosive: 'lob' },
  { id: 'rpg', gun: 1, icon: '🚀', name: 'Rocket Launcher', desc: 'One rocket, one huge explosion.', price: 7500, ammoP: 250, dmg: 240, rate: 1.6, mag: 1, reserve: 8, spread: 0, range: 120, col: '#ff7a3a', explosive: 'rocket' },
  { id: 'paint', gun: 1, icon: '🎨', name: 'Paintball Gun', desc: 'Full-auto paint. Splats everything. Pure fun.', price: 150, ammoP: 15, dmg: 5, rate: 0.11, mag: 40, reserve: 200, spread: 0.02, range: 60, col: '#ff4fd8', auto: true, paint: true },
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
  $('hp').style.width = pl.hp + '%'; $('sh').style.width = Math.min(100, pl.sh) + '%'; $('hpN').textContent = Math.ceil(pl.hp); $('shN').textContent = Math.ceil(pl.sh);
  const m = Math.max(0, Math.ceil(matchT)); $('timer').textContent = mode === 'match' ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : money(SAVE.cash);
  $('score').textContent = pl.score; $('lvl').textContent = 1 + Math.floor(pl.kills / 5);
  document.querySelectorAll('#bar .slot').forEach((s) => { const k = s.dataset.w, a = s.querySelector('em'); if (k === 'nade') a.textContent = pl.nades; else if (k === 'snack') a.textContent = pl.snacks; else { s.classList.toggle('on', +k === pl.w); a.textContent = `${pl.ammo[+k]}/${pl.res[+k]}`; } });
  $('rel').style.display = pl.reload > 0 ? 'block' : 'none';
  const P = POWERS[SAVE.char]; $('tPow').innerHTML = pl.pcd > 0 ? `<b>${Math.ceil(pl.pcd)}</b>` : 'POWER'; $('tPow').classList.toggle('ready', !(pl.pcd > 0)); $('powK').textContent = pl.pcd > 0 ? `POWER ${Math.ceil(pl.pcd)}s` : `SPACE: ${P.name}`;
  $('wave').textContent = mode === 'match' ? 'WAVE ' + wave + ' · ' + BOTS.filter((b) => b.alive).length + ' BOTS' : MISSION ? MISSION.name : DRV.car ? Math.round(Math.abs(DRV.car.speed) * 2.237) + ' MPH' : 'THE BLOCK';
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
function assistPick(dir, cone) { let best = null, bs = 1e9; for (const b of targets()) { if (!b.alive) continue; const v = botAim(b), d = Math.hypot(v.x - pl.x, v.z - pl.z); if (d > WEAPONS[pl.w].range) continue; const a = viewAng(v), da = Math.hypot(angD(a.yaw, dir.yaw), (a.pitch - dir.pitch) * 0.6), width = cone + Math.atan2(0.6 * b.s, Math.max(d, 1)); if (da > width) continue; if (city.blocked(pl.x, pl.z, b.x, b.z)) continue; const sc = da / width + d / 120; if (sc < bs) { bs = sc; best = { b, a, width, da }; } } return best; }
function autoTarget(dir, cone) { let best = null, bs = 1e9; for (const b of targets()) { if (!b.alive) continue; const d = Math.hypot(b.x - pl.x, b.z - pl.z); if (d > WEAPONS[pl.w].range * 0.8 || city.blocked(pl.x, pl.z, b.x, b.z)) continue; let sc = d; if (dir) { const da = Math.abs(angD(viewAng(botAim(b)).yaw, dir.yaw)); if (da > cone) continue; sc = d * (1 + da * 2); } if (sc < bs) { bs = sc; best = b; } } return best; }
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
  document.body.classList.remove('roam'); if (typeof PH !== 'undefined' && PH.open) phToggle(false);
  if (typeof DRV !== 'undefined' && DRV.car) carToggle(); mode = 'match'; if (typeof MISSION !== 'undefined' && MISSION) endMission(false);
  BOTS.forEach((b) => scene.remove(b.g)); BOTS.length = 0; DROPS.forEach((d) => scene.remove(d.m)); DROPS.length = 0;
  spawnHero();
  const s = city.lots[2]; pl.x = s.cx; pl.z = s.z0 - 4; pl.y = 0; pl.vy = 0; Object.assign(pl, { pcd: 0, rapid: 0, hp: 100, sh: 100, w: 0, ammo: WEAPONS.map((w) => w.mag), res: WEAPONS.map((w) => w.reserve), cd: 0, reload: 0, nades: 3, snacks: 2, score: 0, kills: 0, streak: 0, dead: false });
  ally.x = pl.x + 2; ally.z = pl.z - 2; ally.hp = 100; ally.down = 0;
  cam.yaw = 0; cam.init = false; T = 0; if (!NET.on || NET.host) { matchT = MATCH; wave = 0; waveT = 2; if (NET.on) NET.send({ t: 'new' }); } else { const sp = city.randomSidewalk(); pl.x = sp.x; pl.z = sp.z; }
  state = 'play'; show('game'); if (!loadout().includes(pl.w)) pl.w = 0; swapGun(); buildBar(); toast('BROKE-pilot sent bots to the block. Hold it down!', 2600);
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
  if (!NET.on) { const payout = (won ? 150 : 0) + pl.kills * 15; SAVE.cash += payout; save(); $('rStats').innerHTML += `<br>Block Cash earned <b>${money(payout + pl.kills * 10)}</b>`; }
  $('bAgain').textContent = NET.on ? 'PLAY AGAIN' : 'BACK TO THE BLOCK';
  $('rGrade').textContent = pl.kills >= 30 ? 'A+' : pl.kills >= 20 ? 'A' : pl.kills >= 12 ? 'B' : pl.kills >= 6 ? 'C' : pl.kills >= 2 ? 'D' : 'F';
  show('over');
}
function show(id) { if (id === 'title' && typeof lobbyCast === 'function') { lobbyCast(); lobbyPeek(); } for (const s of ['title', 'chars', 'over', 'pause', 'help']) $(s).classList.toggle('on', s === id); document.body.classList.toggle('playing', id === 'game'); }

/* ---------- shooting ---------- */
const ray = new THREE.Raycaster();
function muzzle() { const v = new THREE.Vector3(); me.held.getWorldPosition(v); v.y += 0.05; return v; }
function fire() {
  const w = WEAPONS[pl.w]; if (pl.cd > 0 || pl.reload > 0) return;
  if (pl.ammo[pl.w] <= 0) { reload(); return; }
  pl.ammo[pl.w]--; pl.cd = w.rate * (pl.rapid > 0 ? 0.5 : 1) * (w.spin ? 1 + 3 * (1 - (pl.spin || 0)) : 1);
  const sp = w.spread * (aiming() ? 0.4 : 1) * (Math.hypot(inp.move().x, inp.move().y) > 0.2 ? 1.6 : 1) * (w.spin ? 1 + (1 - (pl.spin || 0)) : 1);
  if (w.explosive) { launch(w); } else for (let k = 0; k < (w.pellets || 1); k++) shootRay(w, sp, k === 0);
  if (w.gun) { const mz = muzzle(); burst(mz, '#ffd36a', 3, 0.07); flashLight(mz); }
  me.recoil = 0.12; sound('shot', w.id);
}
function shootRay(w, sp, first) {
  ray.setFromCamera(new THREE.Vector2((Math.random() - 0.5) * sp * 2, (Math.random() - 0.5) * sp * 2), camera);
  const o = ray.ray.origin, d = ray.ray.direction, o2 = o, d2 = d;
  // aim assist pull (Laser Tag assistAim): full near the middle of the cone, nothing at its edge
  if (aimAssist > 1) { const cone = aimAssist === 3 ? 0.42 : 0.24, maxPull = aimAssist === 3 ? 0.9 : 0.6, dir = { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(clamp(d.y, -1, 1)) }, pk = assistPick(dir, cone);
    if (pk) { const k = maxPull * (1 - Math.pow(Math.min(1, pk.da / pk.width), 2)), want = new THREE.Vector3().subVectors(botAim(pk.b), o).normalize(); d.lerp(want, k).normalize(); } }
  // nearest bot hit (sphere tests) vs building
  let best = null, bt = w.range;
  for (const b of targets(true)) { if (!b.alive) continue; const parts = b.kind === 'drone' ? [[b.y, 0.6]] : [[1.0 * b.s, 0.6 * b.s], [1.72 * b.s, 0.36 * b.s], [0.45 * b.s, 0.4 * b.s]]; for (const [hy, r0] of parts) { const r = r0 * (inp.touch ? 1.35 : 1); const c = new THREE.Vector3(b.x, (b.kind === 'drone' ? 0 : 0) + hy, b.z); const t = rayS(o, d, c, r); if (t !== null && t < bt) { bt = t; best = { b, head: hy > 1.5 * b.s && b.kind !== 'drone' }; } } }
  let civHit = null; for (const c of CIVS) { const t = rayS(o, d, new THREE.Vector3(c.x, 1.2, c.z), 0.45); if (t !== null && t < bt) { bt = t; civHit = c; best = null; } }
  const end = o.clone().addScaledVector(d, bt);
  // buildings stop shots
  if (city.blocked(o.x, o.z, end.x, end.z, Math.max(1.4, end.y)) && city.blocked(muzzle().x, muzzle().z, end.x, end.z, Math.max(1.4, end.y))) { best = null; civHit = null; }   // shots clear the low boardwalk walls, buildings stop them
  const mz = muzzle(); tracer(mz, end, w.col, w.id === 'beam' ? 0.09 : w.gun ? 0.022 : 0.045, w.id === 'beam' ? 0.2 : w.gun ? 0.05 : 0.08); if (NET.on) NET.send({ t: 'shot', a: [mz.x, mz.y, mz.z].map((v) => +v.toFixed(2)), b: [end.x, end.y, end.z].map((v) => +v.toFixed(2)), c: w.col });
  burst(end, w.paint ? ['#ff4fd8', '#22e6ff', '#ffd60a', '#7dff6a'][Math.floor(Math.random() * 4)] : w.col, w.paint ? 8 : 4, w.paint ? 0.1 : 0.06); if (w.paint) splat(end);
  if (best) hitBot(best.b, w.dmg * (best.head ? 1.6 : 1), best.head, 'you');
  if (civHit) { civHit.flee = 4; pl.score = Math.max(0, pl.score - 50); toast('Watch the civilians! -50'); }
  me.recoil = 0.12; sound('shot', w.id);
}
const PROJ = [];
function launch(w) {
  const mz = muzzle(), f = new THREE.Vector3(); camera.getWorldDirection(f);
  const m = new THREE.Mesh(w.explosive === 'rocket' ? new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8) : new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshStandardMaterial({ color: w.explosive === 'rocket' ? '#555' : '#3a5a2a', emissive: w.col, emissiveIntensity: 0.6 }));
  m.position.copy(mz); scene.add(m); const v = f.clone().multiplyScalar(w.explosive === 'rocket' ? 45 : 22); if (w.explosive === 'lob') v.y += 5;
  PROJ.push({ m, v, w, t: w.explosive === 'rocket' ? 3 : 2.2, kind: w.explosive });
}
function explode(p, w) {
  sound('boom'); audio.blip(70, 30, 0.7, 'sawtooth', 0.14); burst(p, '#ff9a3a', 30, 0.25); burst(p, '#ffe08a', 16, 0.15); burst(p, '#444', 12, 0.3);
  const fl = new THREE.PointLight('#ff9a3a', 60, 18); fl.position.copy(p).add(new THREE.Vector3(0, 1, 0)); scene.add(fl); setTimeout(() => scene.remove(fl), 160);
  const R = w.explosive === 'rocket' ? 7 : 6;
  for (const b of targets(true)) if (b.alive) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < R) hitBot(b, w.dmg * (1 - d / R * 0.6), false, 'you'); }
  for (const c of CIVS) if (Math.hypot(c.x - p.x, c.z - p.z) < R) c.flee = 4;
  for (const c of traffic.cars) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < R + 1) { c.speed = 0; c.root.position.y = 0.3; setTimeout(() => (c.root.position.y = 0), 300); } }
  const dme = Math.hypot(pl.x - p.x, pl.z - p.z); if (dme < R * 0.7) hurt(40 * (1 - dme / (R * 0.7)));
}
function tickProj(dt) {
  for (let i = PROJ.length - 1; i >= 0; i--) { const P = PROJ[i]; P.t -= dt; if (P.kind === 'lob') P.v.y -= 16 * dt; P.m.position.addScaledVector(P.v, dt); const p = P.m.position;
    if (P.kind === 'rocket') { P.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), P.v.clone().normalize()); burst(p, '#bbbbbb', 1, 0.12); }
    if (P.kind === 'lob' && p.y < 0.3) { p.y = 0.3; P.v.y *= -0.45; P.v.x *= 0.6; P.v.z *= 0.6; }
    let boom = P.t <= 0 || (P.kind === 'rocket' && (p.y < 0.2 || city.blocked(p.x - P.v.x * dt, p.z - P.v.z * dt, p.x, p.z, p.y)));
    for (const b of targets(true)) if (b.alive && Math.hypot(b.x - p.x, b.z - p.z) < 1.2 && Math.abs((b.kind === 'drone' ? b.y : 1) - p.y) < 1.6) boom = true;
    if (P.kind === 'lob' && city.blocked(p.x - P.v.x * dt, p.z - P.v.z * dt, p.x, p.z, p.y)) { P.v.x *= -0.5; P.v.z *= -0.5; }
    if (boom) { explode(p.clone(), P.w); scene.remove(P.m); PROJ.splice(i, 1); } }
}
const SPLATS = []; const splatGeo = new THREE.CircleGeometry(0.35, 12);
function splat(p) { const m = new THREE.Mesh(splatGeo, new THREE.MeshBasicMaterial({ color: ['#ff4fd8', '#22e6ff', '#ffd60a', '#7dff6a', '#ff7a3a'][Math.floor(Math.random() * 5)], transparent: true, opacity: 0.9, depthWrite: false })); m.position.set(p.x, Math.max(0.3, p.y), p.z); m.lookAt(camera.position); scene.add(m); SPLATS.push(m); if (SPLATS.length > 60) scene.remove(SPLATS.shift()); }
let flashL = null; function flashLight(p) { if (!flashL) { flashL = new THREE.PointLight('#ffcf7a', 0, 6); scene.add(flashL); } flashL.position.copy(p); flashL.intensity = 8; setTimeout(() => (flashL.intensity = 0), 40); }
function rayS(o, d, c, r) { const oc = new THREE.Vector3().subVectors(o, c), b = oc.dot(d), cc = oc.lengthSq() - r * r, h = b * b - cc; if (h < 0) return null; const t = -b - Math.sqrt(h); return t > 0 ? t : null; }
function hitBot(b, dmg, head, by) {
  if (b.kind === 'thug') return hitThug(b, dmg, head, by);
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
    if (byId === NET.me) { if (!NET.on) { SAVE.cash += 10; save(); } pl.kills++; pl.streak++; const pts = (b.kind === 'brute' ? 250 : b.kind === 'drone' ? 150 : 100) + (head ? 50 : 0); pl.score += pts; feed(myName(), name + (head ? ' (HEADSHOT)' : ''), '#ffd60a'); if (pl.streak === 3) toast('3 STREAK!'); if (pl.streak === 6) toast('UNSTOPPABLE!'); }
    else feed(byName, name, '#22e6ff');
    const r = ((b.id * 9301 + 49297) % 233280) / 233280; drop(b.x, b.z, r < 0.45 ? 'ammo' : r < 0.65 ? 'snack' : r < 0.85 ? 'shield' : 'nade');
}
function reload() { const w = WEAPONS[pl.w]; if (pl.reload > 0 || pl.ammo[pl.w] === w.mag || pl.res[pl.w] <= 0) return; pl.reload = 1.1; sound('reload'); }
function throwNade() { if (pl.nades <= 0) return; pl.nades--; const f = cam.forward(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: '#7dff6a', emissive: '#3aff2a', emissiveIntensity: 1 })); const p = muzzle(); m.position.copy(p); scene.add(m); NADES.push({ m, v: new THREE.Vector3(f.x * 16, 7 + Math.sin(cam.pitch) * -4, f.z * 16), t: 1.6 }); }
function eatSnack() { if (pl.snacks <= 0 || pl.hp >= 100) return; pl.snacks--; pl.hp = Math.min(100, pl.hp + 50); toast('+50 HP (snack break)'); sound('pick'); }
function hurt(dmg) { if (pl.dead) return; lastHurt = T; const s = Math.min(pl.sh, dmg); pl.sh -= s; pl.hp -= dmg - s; pl.streak = 0; if (pl.hp <= 0) { pl.hp = 0; pl.dead = true; if (NET.on) { toast('DOWN! Back in 5…', 4000); pl.score = Math.max(0, pl.score - 100); setTimeout(() => { if (state !== 'play') return; const sp = city.randomSidewalk(); Object.assign(pl, { x: sp.x, z: sp.z, hp: 100, sh: 50, dead: false }); toast('BACK IN'); }, 5000); } else if (mode !== 'match') roamDeath(); else setTimeout(() => endMatch(false), 900); } }

/* ---------- keys ---------- */
function onKey(c) {
  if (state === 'shop' && (c === 'Escape' || c === 'KeyE')) { shopExit(); return; }
  if (state === 'inspect') { if (c === 'Escape' || c === 'KeyE' || c === 'KeyS' || c === 'ArrowDown') GINSP.close(); else if (c === 'KeyA' || c === 'ArrowLeft') GINSP.go(-1); else if (c === 'KeyD' || c === 'ArrowRight') GINSP.go(1); return; }
  if (state === 'play' && mode !== 'match') { if (c === 'Tab' || c === 'KeyO') { phToggle(); return; } if (c === 'KeyY' && PH.offers[0]) { acceptOffer(PH.offers[0]); return; } if (c === 'KeyN' && PH.offers[0]) { declineOffer(PH.offers[0]); return; } if (c === 'Escape' && PH.open) { phToggle(false); return; } }
  if (c === 'Escape' || c === 'KeyP') { if (state === 'play') { state = 'pause'; show('pause'); } else if (state === 'pause') { state = 'play'; show('game'); } return; }
  if (state === 'title' && (c === 'Enter' || c === 'Space')) enterRoam(false);
  if (state !== 'play') return;
  if (/^Digit[1-9]$/.test(c)) { const L = loadout(), n = +c.slice(-1) - 1; if (L[n] !== undefined) pickWeapon(L[n]); }
  if (c === 'Space' && !DRV.car) usePower();
  if (c === 'KeyR') reload(); if (c === 'KeyQ' || c === 'KeyG') throwNade(); if (c === 'KeyE') { if (!interact()) eatSnack(); } if (c === 'KeyF') eatSnack();
}
function makeGun(id) {
  const g = new THREE.Group(), black = new THREE.MeshStandardMaterial({ color: '#1b1c20', roughness: 0.4, metalness: 0.7 }), steel = new THREE.MeshStandardMaterial({ color: '#8a8f98', roughness: 0.3, metalness: 0.9 }), wood = new THREE.MeshStandardMaterial({ color: '#7a4a24', roughness: 0.7 }), olive = new THREE.MeshStandardMaterial({ color: '#4a5a3a', roughness: 0.6 });
  const B = (w, h, d, m, x, y, z, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx; g.add(b); return b; };
  const C = (r, l, m, x, y, z) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 10), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); g.add(c); return c; };
  if (id === 'pistol') { B(0.05, 0.07, 0.24, black, 0, 0.03, 0.08); B(0.045, 0.12, 0.06, black, 0, -0.05, 0, -0.2); }
  else if (id === 'revolver') { C(0.02, 0.2, steel, 0, 0.04, 0.15); C(0.045, 0.06, steel, 0, 0.03, 0.04); B(0.045, 0.12, 0.06, wood, 0, -0.05, -0.02, -0.3); }
  else if (id === 'smg') { B(0.06, 0.09, 0.34, black, 0, 0.03, 0.1); B(0.04, 0.16, 0.05, black, 0, -0.08, 0.12); B(0.045, 0.1, 0.05, black, 0, -0.04, -0.02, -0.2); C(0.015, 0.1, steel, 0, 0.04, 0.3); }
  else if (id === 'shotgun') { C(0.022, 0.7, steel, 0, 0.05, 0.28); C(0.03, 0.22, wood, 0, 0.0, 0.32); B(0.05, 0.09, 0.26, wood, 0, 0.0, -0.12, 0.15); }
  else if (id === 'rifle') { B(0.06, 0.1, 0.5, olive, 0, 0.03, 0.12); C(0.016, 0.24, black, 0, 0.04, 0.48); B(0.045, 0.16, 0.06, black, 0, -0.09, 0.16, 0.2); B(0.05, 0.1, 0.22, olive, 0, 0.0, -0.22); B(0.03, 0.05, 0.18, black, 0, 0.11, 0.12); }
  else if (id === 'sniper') { B(0.05, 0.08, 0.6, black, 0, 0.03, 0.1); C(0.014, 0.4, black, 0, 0.04, 0.6); C(0.03, 0.26, black, 0, 0.12, 0.1); B(0.05, 0.1, 0.26, black, 0, 0.0, -0.3); }
  else if (id === 'minigun') { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; C(0.014, 0.6, steel, Math.cos(a) * 0.05, 0.04 + Math.sin(a) * 0.05, 0.35); } C(0.08, 0.25, black, 0, 0.04, 0.0); B(0.05, 0.12, 0.08, black, 0, 0.12, 0.0); }
  else if (id === 'glauncher') { C(0.055, 0.42, olive, 0, 0.05, 0.18); C(0.07, 0.14, black, 0, 0.05, -0.02); B(0.045, 0.13, 0.06, black, 0, -0.06, 0.0, -0.2); }
  else if (id === 'rpg') { C(0.06, 1.0, olive, 0, 0.08, 0.15); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 10), new THREE.MeshStandardMaterial({ color: '#7a7a6a' })); cone.rotation.x = Math.PI / 2; cone.position.set(0, 0.08, 0.75); g.add(cone); B(0.04, 0.12, 0.05, black, 0, -0.03, 0.05); }
  else if (id === 'paint') { B(0.06, 0.1, 0.32, new THREE.MeshStandardMaterial({ color: '#ff4fd8', roughness: 0.4 }), 0, 0.03, 0.1); const hop = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: '#22e6ff', transparent: true, opacity: 0.8 })); hop.position.set(0, 0.15, 0.05); g.add(hop); B(0.04, 0.12, 0.05, black, 0, -0.07, 0.0, -0.2); C(0.018, 0.22, black, 0, 0.04, 0.34); }
  g.rotation.x = -Math.PI / 2; g.position.y = -0.04; g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
function swapGun() { if (me.held) me.held.parent.remove(me.held); const w = WEAPONS[pl.w]; holdItem(me, w.gun ? makeGun(w.id) : makeBlaster(w.col, pl.w === 2)); }

/* ---------- audio (synth, no files) ---------- */
const GUNSND = { pistol: [420, 60, 0.12, 0.1, 'square'], revolver: [260, 40, 0.25, 0.14, 'square'], smg: [520, 80, 0.07, 0.07, 'square'], shotgun: [180, 30, 0.35, 0.16, 'sawtooth'], rifle: [380, 60, 0.1, 0.1, 'square'], sniper: [220, 30, 0.45, 0.16, 'sawtooth'], minigun: [600, 120, 0.05, 0.06, 'square'], glauncher: [200, 90, 0.2, 0.1, 'triangle'], rpg: [140, 60, 0.4, 0.12, 'sawtooth'], paint: [900, 500, 0.06, 0.05, 'sine'] };
let AC; function sound(k, v) {
  try { AC = AC || new AudioContext(); const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.connect(g); g.connect(AC.destination);
    if (k === 'shot' && GUNSND[v]) { const [f0, f1, dur, vol, type] = GUNSND[v]; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); audio.blip(f0 * 0.5, 40, dur * 0.8, 'sawtooth', vol * 0.8); }
    else if (k === 'shot') { o.type = 'square'; o.frequency.setValueAtTime(v === 'beam' ? 1400 : v === 'zapper' ? 900 : 1100, t); o.frequency.exponentialRampToValueAtTime(120, t + (v === 'beam' ? 0.3 : 0.1)); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); }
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
  T += dt; if (GSHOP) GSHOP.update(pl.x, pl.z, T);
  if (state === 'inspect') { GINSP.update(dt); $('tAct').style.display = 'none'; $('actK').style.display = 'none'; return; }
  if (state !== 'play') return;
  const auth = !NET.on || NET.host; netTick(dt);
  if (auth && mode === 'match') { matchT -= dt; if (matchT <= 0) { if (NET.on) NET.send({ t: 'end' }); endMatch(true); return; }
  waveT -= dt; if (waveT <= 0 && BOTS.filter((b) => b.alive).length < 3) { nextWave(); waveT = 6; } } else if (mode === 'match') matchT -= dt;
  const look = inp.takeLook(); const sensMul = (aiming() && WEAPONS[pl.w].zoom ? 0.4 : 1) * SAVE.sens;
  look.dx *= sensMul; look.dy *= sensMul;
  // Laser Tag sticks: AIM stick and FIRE stick turn the view (|x|^1.3 curve), Q/E and arrow keys turn on a keyboard
  const st = inp.stickTurn(); let turn = st.yaw * SAVE.sens + inp.keyYaw();
  pl.pcd = Math.max(0, (pl.pcd || 0) - dt); pl.rapid = Math.max(0, (pl.rapid || 0) - dt); inp.quick = Math.max(0, inp.quick - dt);
  if (aimAssist > 1 && turn) { const pk = assistPick(aimDir(), 0.12); if (pk) turn *= aimAssist === 3 ? 0.5 : 0.7; }   // friction over a target
  look.dx += turn * dt / 0.0032; look.dy += st.pitch * dt / 0.0032;
  if (DRV.car) driveFrame(dt, look);
  // firing: FIRE stick drag = shoot that way (snaps onto a bot near it), hold the middle = closest bot, quick tap = short burst, AUTO mode fires at bots in front
  let tFire = false;
  if (inp.fs) { tFire = true; if (inp.fs.m > 0.15) { const pk = aimAssist > 1 ? assistPick(aimDir(), aimAssist === 3 ? 0.55 : 0.35) : null; if (pk) turnToward(pk.b, dt, 6); } else { const t0 = (lockT && lockT.alive && !city.blocked(pl.x, pl.z, lockT.x, lockT.z)) ? lockT : autoTarget(); lockT = t0; if (t0) turnToward(t0, dt, 9); else tFire = false; } }
  else if (inp.quick > 0) { const t0 = autoTarget(); if (t0) { turnToward(t0, dt, 10); tFire = true; } }
  else if (inp.touch && fireMode === 'auto' && !(inp.aim && inp.aim.m > 0.12)) { const t0 = (lockT && lockT.alive && !city.blocked(pl.x, pl.z, lockT.x, lockT.z)) ? lockT : autoTarget(aimDir(), 0.6); lockT = t0; if (t0) { turnToward(t0, dt, 6); tFire = true; } }
  if (!pl.dead && !DRV.car) {
    // movement relative to camera
    const mv = inp.move();
    const sp = SPEED[SAVE.char] * 0.027 * (pl.boost > 0 ? 1.25 : 1);   // Laser Tag move speed per fighter, no sprint: stick push = speed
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
  if (!DRV.car) cam.update(pl.x, pl.y, pl.z, dt, look, { dist: aiming() ? (WEAPONS[pl.w].zoom ? 1.6 : 2.8) : GSHOP && GSHOP.inside(pl.x, pl.z) ? 3.4 : 4.4, side: 0.7, h: 1.55 });
  camera.fov = lerp(camera.fov, aiming() && WEAPONS[pl.w].zoom ? 30 : innerWidth < innerHeight ? 74 : 62, Math.min(1, dt * 10)); camera.updateProjectionMatrix();
  // ally AI: follows, shoots nearest bot in sight
  if (ally) ally.p.root.visible = !NET.on;
  if (ally && !NET.on) {
    const tx = pl.x - Math.sin(pl.yaw + 0.9) * 3, tz = pl.z - Math.cos(pl.yaw + 0.9) * 3, dx = tx - ally.x, dz = tz - ally.z, dd = Math.hypot(dx, dz);
    const sp = dd > 2 ? Math.min(7, dd * 1.5) : 0; if (dd > 0.1) { const p = { x: ally.x + (dx / dd) * sp * dt, z: ally.z + (dz / dd) * sp * dt }; city.collide(p, 0.4); ally.x = p.x; ally.z = p.z; }
    if (dd > 30) { ally.x = pl.x - 2; ally.z = pl.z - 2; }
    let tgt = null, td = 40; for (const b of targets()) { if (!b.alive) continue; const d = Math.hypot(b.x - ally.x, b.z - ally.z); if (d < td && !city.blocked(ally.x, ally.z, b.x, b.z)) { td = d; tgt = b; } }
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
    if (b.camp && (d > 45 || !see) && Math.hypot(b.x - b.camp.x, b.z - b.camp.z) < 4) { mx = 0; mz = 0; } else if (d > want || !see) { mx = dx / d; mz = dz / d; } else { mx = (-dz / d) * b.strafe * 0.6; mz = (dx / d) * b.strafe * 0.6; if (Math.random() < dt * 0.4) b.strafe *= -1; }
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
  tickProj(dt);
  // minigun spin-up
  pl.spin = clamp((pl.spin || 0) + ((WEAPONS[pl.w].spin && (inp.fire || tFire)) ? dt * 1.4 : -dt * 2), 0, 1);
  // grenades
  for (let i = NADES.length - 1; i >= 0; i--) { const n = NADES[i]; n.t -= dt; n.v.y -= 18 * dt; n.m.position.addScaledVector(n.v, dt); if (n.m.position.y < 0.2) { n.m.position.y = 0.2; n.v.y *= -0.4; n.v.x *= 0.6; n.v.z *= 0.6; }
    if (n.t <= 0) { const c = n.m.position; burst(c, '#7dff6a', 26, 0.2); sound('boom'); for (const b of targets(true)) if (b.alive && Math.hypot(b.x - c.x, b.z - c.z) < 6) hitBot(b, 90, false, 'you'); scene.remove(n.m); NADES.splice(i, 1); } }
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
  // traffic stops for you, your car, bots and the lot staff; honks when you stand in the road
  const obs = [{ x: pl.x, z: pl.z }, ...BOTS.filter((b) => b.alive && b.kind !== 'drone').map((b) => ({ x: b.x, z: b.z }))];
  for (const c of traffic.update(dt, DRV.car ? [] : obs)) audio.honk(Math.hypot(c.x - pl.x, c.z - pl.z));
  if (DRV.car) for (const c of traffic.cars) { const d = Math.hypot(c.x - DRV.car.x, c.z - DRV.car.z); if (d < 3.4) { const a = Math.atan2(DRV.car.x - c.x, DRV.car.z - c.z); DRV.car.x += Math.sin(a) * (3.4 - d); DRV.car.z += Math.cos(a) * (3.4 - d); if (Math.abs(DRV.car.speed) > 4) { audio.blip(90, 40, 0.25, 'sawtooth', 0.1); audio.honk(3); } DRV.car.speed *= -0.3; } }
  { let cd = 1e9, cs = 0; for (const c of traffic.cars) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < cd) { cd = d; cs = c.speed; } }
    const beach = clamp(1 - (pl.x - (city.roadC(0) + city.B * 0.75)) / 50, 0, 1), crowd = CIVS.filter((q) => Math.hypot(q.x - pl.x, q.z - pl.z) < 18).length;
    const mvm = inp.move(); audio.update(dt, { carDist: cd, carSpeed: cs, beach, people: crowd, mySpeed: DRV.car ? Math.abs(DRV.car.speed) : 0, walking: !DRV.car && pl.ground && !pl.dead ? Math.hypot(mvm.x, mvm.y) : 0 }); }
  chatter.update(dt, people(), pl, BOTS.some((b) => b.alive && Math.hypot(b.x - pl.x, b.z - pl.z) < 30) ? 'danger' : 'idle');
  follow(pl.x, pl.z);
  if (mode !== 'match') roamTick(dt);
  phoneTick(dt);
  map.draw(pl.x, pl.z, cam.yaw, [...(mode !== 'match' ? roamDots() : []), ...BOTS.filter((b) => b.alive).map((b) => ({ x: b.x, z: b.z, c: '#ff2a3a', r: 3 })), ...(NET.on ? [...NET.peers.values()].map((q) => ({ x: q.x, z: q.z, c: '#22e6ff', r: 4 })) : [{ x: ally.x, z: ally.z, c: '#22e6ff', r: 3 }]), ...DROPS.map((d) => ({ x: d.x, z: d.z, c: DROP_KIND[d.kind], r: 2 }))]);
  hud();
}

/* ---------- title screen camera orbit ---------- */

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { if (state === 'create') stage.update(Math.min(0.05, dt)); else if (state === 'title' || state === 'chars') { lobby.show(); lobby.update(dt); follow(lobby.g.position.x - 60, lobby.g.position.z); } else if (lobby.on) lobby.hide(); update(dt); renderer.render(scene, camera); } catch (e) { console.error(e); }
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
$('setSound').onclick = () => { audio.start(); const on = audio.toggle(); $('setSound').textContent = 'CITY SOUND: ' + (on ? 'ON' : 'OFF'); };
$('setVoices').onclick = () => { const on = chatter.toggleVoices(); $('setVoices').textContent = 'NPC VOICES: ' + (on ? 'ON' : 'OFF'); };
$('setSound').textContent = 'CITY SOUND: ' + (audio.on ? 'ON' : 'OFF'); $('setVoices').textContent = 'NPC VOICES: ' + (chatter.voices ? 'ON' : 'OFF');
inp.tap($('tRel'), reload); inp.tap($('tNade'), throwNade);
addEventListener('wheel', (e) => { if (state === 'play' && !PH.open) cycleWeapon(e.deltaY > 0 ? 1 : -1); }, { passive: true });
$('best').textContent = SAVE.best;
spawnHero(); me.root.visible = ally.p.root.visible = true; me.root.position.set(0, 0, 0);
requestAnimationFrame(frame);



/* =====================================================================================================
   THE BLOCK (free roam, solo): stores, a car lot, restaurants, jobs and missions, all paid in Block Cash.
   - ZAP SHACK: blaster shop (Zapper SMG, Beam Rifle, ammo, glitch bombs, shield, upgrades) + crate restock job
   - BLOCK MOTORS: fully stocked lot (every model, several paints, price tags), two salesmen, garage, drive your car
   - BURGER BLAST / TACO TOWER: food that heals or boosts you, plus a delivery shift job (3-stop routes)
   - BLOCK HQ: missions (Hold the Block 3:00 waves, Bot Bounty, Drone Swarm, Brute Boss)
   ===================================================================================================== */
let mode = 'match';   // 'match' (3:00 waves, also online squads), 'roam' (free roam), 'bounty' (mission bots, no clock)
SAVE.cash = SAVE.cash ?? 250; SAVE.guns = SAVE.guns || [true, false, false]; SAVE.cars = SAVE.cars || []; SAVE.car = SAVE.car || null; SAVE.carCol = SAVE.carCol || {};
SAVE.up = SAVE.up || { mag: 0, dmg: 0 };
const cash = (n, why) => { SAVE.cash = Math.max(0, SAVE.cash + n); save(); if (why) toast(`${n >= 0 ? '+' : '-'}$${Math.abs(n)} ${why}`, 1400); };
const money = (n) => '$' + Math.round(n).toLocaleString();
const owned = (i) => !!SAVE.guns[i];
let GSHOP = null, GINSP = null;
const loadout = () => WEAPONS.map((w, i) => i).filter((i) => (NET.on && i < 3) || owned(i));
function pickWeapon(i) { if (!loadout().includes(i)) { toast(i < 3 ? 'Buy it at the Zap Shack' : 'Buy it at Block Arms'); return; } pl.w = i; pl.reload = 0; pl.spin = 0; swapGun(); buildBar(); }
function cycleWeapon(dir) { const L = loadout(), k = L.indexOf(pl.w); pickWeapon(L[(k + dir + L.length) % L.length]); }
function buildBar() { const L = loadout(); $('bar').innerHTML = L.map((i, n) => `<div class="slot glass ${i === pl.w ? 'on' : ''}" data-w="${i}"><small>${n < 9 ? n + 1 : ''}</small><b>${WEAPONS[i].icon || ['🔫', '⚡', '🎯'][i]}</b><em></em></div>`).join('') + '<div class="slot glass" data-w="nade"><small>Q</small><b>💣</b><em></em></div><div class="slot glass" data-w="snack"><small>F</small><b>🍔</b><em></em></div>'; $('bar').querySelectorAll('.slot').forEach((s) => inp.tap(s, () => { if (state !== 'play') return; const k = s.dataset.w; if (k === 'nade') throwNade(); else if (k === 'snack') eatSnack(); else pickWeapon(+k); })); }
// weapon upgrades from the Zap Shack apply to every blaster
const BASE = WEAPONS.map((w) => ({ mag: w.mag, dmg: w.dmg }));
function applyUpgrades() { WEAPONS.forEach((w, i) => { w.mag = Math.round(BASE[i].mag * (1 + 0.5 * SAVE.up.mag)); w.dmg = Math.round(BASE[i].dmg * (1 + 0.2 * SAVE.up.dmg)); }); }
applyUpgrades();

/* ---------- places ---------- */
const lotAt = (i, j) => city.lots.find((L) => L.i === i && L.j === j);
const PLACES = [];   // {id, name, kind, x, z, clerk, ring}
const ringGeo = new THREE.RingGeometry(1.1, 1.45, 36);
function placeRing(x, z, col) { const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.3, z); scene.add(r); return r; }
function sign(text, x, y, z, w, bg, fg, rotY = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.18), new THREE.MeshBasicMaterial({ map: textTex(text, 1024, 184, bg, fg), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m); return m; }
function tagSprite(text, bg, fg, w = 2.4) { const cw = Math.max(512, text.length * 24 + 40); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(text, cw, 96, bg, fg, '800 40px Poppins, sans-serif'), depthTest: true })); s.scale.set(w, w * 96 / cw, 1); return s; }
const STAFF = [];
function staff(look, x, z, yaw, label, walk) { const p = makePerson(look); p.root.position.set(x, 0.25, z); p.root.rotation.y = yaw; scene.add(p.root); if (label) { const t = tagSprite(label, '#120a1c', '#ffd60a', 2.6); t.position.y = 2.25; p.root.add(t); } const s = { p, x, z, yaw, walk, t: Math.random() * 10 }; STAFF.push(s); return s; }
// a storefront building: solid block with a glass shop window, awning, big sign, a clerk at the counter out front
function storefront(cx, z0, w, d, h, col, name, signCol, clerkLook, clerkName, kind, id) {
  const z1 = z0 + d; city.building(cx, z0 + d / 2 + 2, w, d - 4, h, [col, '#bfe6ff', '#ffffff']);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, 3.2), new THREE.MeshPhysicalMaterial({ color: '#cfefff', transparent: true, opacity: 0.45, roughness: 0.05, emissive: '#ffe9b0', emissiveIntensity: 0.25 })); glass.position.set(cx, 1.9, z0 + 1.98); glass.rotation.y = Math.PI; scene.add(glass);
  sign(name, cx, h + 1.6, z0 + 1.9, Math.min(w, 22), signCol, '#ffffff', Math.PI);
  const aw = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.25, 2.6), new THREE.MeshStandardMaterial({ color: signCol })); aw.position.set(cx, 3.9, z0 + 0.8); aw.rotation.x = -0.15; scene.add(aw);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4, 1.1, 0.9), new THREE.MeshStandardMaterial({ color: '#e8e2d6' })); counter.position.set(cx, 0.8, z0 + 0.6); counter.castShadow = true; scene.add(counter);
  city.solid(cx - 2, z0 + 0.15, cx + 2, z0 + 1.05, 1.3, 'wall');
  const c = staff(clerkLook, cx, z0 + 1.5, Math.PI, clerkName);
  const P = { id, name, kind, x: cx, z: z0 - 1.6, clerk: c, ring: placeRing(cx, z0 - 1.6, signCol) }; PLACES.push(P); return P;
}
const UNIFORM = { burger: { top: 'tank', topCol: '#e23a3a', topCol2: '#ffd60a', pants: '#1c1c22', cap: true, capCol: '#ffd60a', chain: false }, taco: { top: 'tank', topCol: '#2a9d8f', topCol2: '#ffb300', pants: '#2b3445', cap: true, capCol: '#ff78c8', chain: false }, gun: { top: 'jacket', topCol: '#22252c', pants: '#2b3445', cap: true, capCol: '#22e6ff', chain: true }, suit: { top: 'suit', topCol: '#2a2a40', pants: '#2a2a40', shoes: '#111111', cap: false, chain: true } };
function buildBlock() {
  // BLOCK HQ (mission board) + ZAP SHACK on block (1,2)
  const A = lotAt(1, 2); storefront(A.x0 + 16, A.z0 + 4, 24, 22, 10, '#3a3550', 'BLOCK HQ', '#e23a5a', Object.assign({}, UNIFORM.suit, { skin: 0, hair: 'fade', top: 'jacket', topCol: '#e23a5a' }), 'MISSIONS: DEZ', 'hq', 'hq');
  storefront(A.x0 + 44, A.z0 + 4, 22, 22, 9, '#2a2d36', 'ZAP SHACK', '#13a8d6', Object.assign({ skin: 3, hair: 'bun', hairCol: '#2a1a10', body: 'female' }, UNIFORM.gun), 'BLASTERS: NIA', 'gun', 'gun');
  // the Zap Shack's delivery truck (crate restock job)
  const truck = makeCarLike('#f4f4f4', A.x0 + 44, A.z0 - 12); P_TRUCK.x = A.x0 + 44; P_TRUCK.z = A.z0 - 9.5;
  // BURGER BLAST + TACO TOWER on block (3,1)
  const B = lotAt(3, 1); storefront(B.x0 + 16, B.z0 + 4, 24, 20, 8, '#f6c27a', 'BURGER BLAST', '#e23a3a', Object.assign({ skin: 4, hair: 'long', hairCol: '#b0302a', body: 'female' }, UNIFORM.burger), 'CASHIER: JO', 'food', 'burger');
  storefront(B.x0 + 44, B.z0 + 4, 22, 20, 8, '#7fd6c8', 'TACO TOWER', '#2a9d8f', Object.assign({ skin: 1, hair: 'twists', hl: '#ff78c8' }, UNIFORM.taco), 'CASHIER: MANNY', 'food', 'taco');
  // MAYBE CASTLE x2: white-and-purple castle restaurants with turrets and battlements
  const crewLooks = [{ skin: 2, hair: 'bun', hairCol: '#1d1410', body: 'female' }, { skin: 5, hair: 'fade' }];
  [[1, 4, 'castle1', 'CREW: TONI'], [4, 2, 'castle2', 'CREW: RAY']].forEach(([i, j, id, nm], k) => {
    const L = lotAt(i, j), cx = L.x0 + 30, z0 = L.z0 + 4;
    const P = storefront(cx, z0, 26, 20, 7, '#f4f2ff', 'MAYBE CASTLE', '#6a3ad6', Object.assign({}, crewLooks[k], { top: 'tank', topCol: '#6a3ad6', topCol2: '#ffd60a', pants: '#1c1c22', cap: true, capCol: '#ffd60a', chain: false }), nm, 'food', id);
    const wallM = new THREE.MeshStandardMaterial({ color: '#f4f2ff', roughness: 0.7 }), roofM = new THREE.MeshStandardMaterial({ color: '#6a3ad6', roughness: 0.5 }), goldM = new THREE.MeshStandardMaterial({ color: '#ffd60a', metalness: 0.6, roughness: 0.3 });
    for (let x = -12; x <= 12; x += 2.4) for (const zz of [z0 + 4.2, z0 + 19.8]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 0.6), wallM); m.position.set(cx + x, 7.5, zz); m.castShadow = true; scene.add(m); }   // battlements
    for (const sx of [-13.5, 13.5]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, 11, 16), wallM); t.position.set(cx + sx, 5.5, z0 + 4.2); t.castShadow = true; scene.add(t); const r = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.6, 16), roofM); r.position.set(cx + sx, 12.8, z0 + 4.2); scene.add(r); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.MeshStandardMaterial({ color: '#ffd60a', side: THREE.DoubleSide })); f.position.set(cx + sx + 0.6, 15.2, z0 + 4.2); scene.add(f); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4), goldM); pole.position.set(cx + sx, 14.9, z0 + 4.2); scene.add(pole); city.solid(cx + sx - 2, z0 + 2.2, cx + sx + 2, z0 + 6.2, 11, 'bldg'); }
    const tag = sign('SLIDERS · FRIES · SHAKES', cx, 5.4, z0 + 1.9, 14, '#ffd60a', '#3a1a7a', Math.PI);
    for (const [lx, lz] of [[L.x0 + 1.5, L.z0 + 1.5], [L.x1 - 1.5, L.z0 + 1.5]]) city.lamp(lx, lz);
    city.building(L.x0 + 30, L.z0 + 46, 50, 18, 12, ['#7fd6c8', '#5aa9d6', '#f4f4f4']);
  });
  // BLOCK ARMS: walk-in gun store. Long guns on the back pegboard, handguns on the left wall, ammo + armor on the right,
  // Big Dee behind the counter. Walk up to any piece to look at it up close (GunInspect).
  { const L = lotAt(2, 1), cx = L.x0 + 30, z0 = L.z0 + 6, LONG = ['rifle', 'shotgun', 'sniper', 'minigun', 'glauncher', 'rpg'];
    GSHOP = buildGunShop(scene, city, { cx, z0, w: 26, d: 20, h: 6, name: 'BLOCK ARMS', accent: '#b5121b', makeGun, guns: WEAPONS.map((w, i) => ({ i, id: w.id, name: w.name, price: w.price, long: LONG.includes(w.id), gun: w.gun })).filter((q) => q.gun) });
    sign('BLOCK ARMS', cx, 8.2, z0 - 0.3, 18, '#b5121b', '#ffffff', Math.PI); sign('WALK IN · GUNS · AMMO', cx, 4.25, z0 - 0.3, 11, '#111111', '#ffd60a', Math.PI);
    const C = GSHOP.clerk, c = staff({ skin: 0, hair: 'fade', top: 'tank', topCol: '#2d3a2a', topCol2: '#b5121b', pants: '#2b2b26', cap: true, capCol: '#2d3a2a', chain: true }, C.x, C.z, C.face, 'GUNSMITH: BIG DEE');
    PLACES.push({ id: 'arms', name: 'BLOCK ARMS', kind: 'arms', x: GSHOP.counter.x, z: GSHOP.counter.z, clerk: c, ring: placeRing(GSHOP.counter.x, GSHOP.counter.z, '#b5121b') });
    GINSP = new GunInspect(camera, GSHOP, {
      info: (sp) => { const w = WEAPONS[sp.i], rps = 1 / w.rate; return { owned: owned(sp.i), equipped: pl.w === sp.i, canAfford: SAVE.cash >= w.price, desc: w.desc, ammo: `Ammo ${pl.ammo[sp.i] ?? w.mag}/${pl.res[sp.i] ?? w.reserve}`, ammoPrice: w.ammoP,
        stats: [['DAMAGE', (w.dmg * (w.pellets || 1)) / 160, String(w.dmg * (w.pellets || 1))], ['FIRE RATE', rps / 14, rps.toFixed(1) + '/s'], ['RANGE', w.range / 220, Math.round(w.range) + 'm'], ['MAG', w.mag / 120, String(w.mag)], ['ACCURACY', 1 - w.spread * 9, w.spread < 0.01 ? 'pin' : w.spread < 0.04 ? 'tight' : 'wide']] }; },
      buy: (sp) => { shopAct('buyg:' + sp.i); chatter.say(c.p, ['Good pick.', 'That one hits hard.', 'Treat her right.', 'Pleasure doing business.'][Math.floor(Math.random() * 4)]); },
      equip: (sp) => shopAct('arm:' + sp.i), ammo: (sp) => shopAct('ammo:' + sp.i),
      close: () => { state = 'play'; me.root.visible = true; document.body.classList.add('playing'); },
    }, '#b5121b');
    city.building(L.x0 + 30, L.z0 + 46, 50, 18, 13, ['#f6c27a', '#6ab0de', '#ffffff']); }
  for (const L of [A, B]) { city.building(L.x0 + 30, L.z0 + 48, 50, 18, 14 + (L.i % 2) * 8, ['#b39ddb', '#7cc4ec', '#fafafa']); for (const [lx, lz] of [[L.x0 + 1.5, L.z0 + 1.5], [L.x1 - 1.5, L.z0 + 1.5]]) city.lamp(lx, lz); }
}
const P_TRUCK = { x: 0, z: 0 };
function makeCarLike(col, x, z) { const c = makeCar('suv', col); c.root.position.set(x, 0, z); c.root.rotation.y = Math.PI / 2; scene.add(c.root); city.solid(x - 2.6, z - 1.2, x + 2.6, z + 1.2, 1.6, 'car'); return c; }
/* BLOCK MOTORS: a whole block of lot. Every model, several paints, price tags, bunting, sales office, two salesmen. */
const LOT_CARS = [];
function buildMotors(x0, z0, B) {
  const g = new THREE.Group(); scene.add(g);
  const pave = new THREE.Mesh(new THREE.BoxGeometry(B, 0.06, B), new THREE.MeshStandardMaterial({ color: '#3d4046', roughness: 0.9 })); pave.position.set(x0 + B / 2, 0.28, z0 + B / 2); pave.receiveShadow = true; g.add(pave);
  const lineM = new THREE.MeshBasicMaterial({ color: '#f4f4f4' });
  // sales office at the back with a glass front and a big sign
  city.building(x0 + B / 2, z0 + B - 7, 26, 10, 6, ['#ffffff', '#8bd0f0', '#ffd60a']);
  sign('BLOCK MOTORS', x0 + B / 2, 8.2, z0 + B - 12.1, 22, '#120a1c', '#ffd60a', Math.PI);
  sign('NEW + USED · FREE TEST DRIVES', x0 + B / 2, 5.2, z0 + B - 12.1, 16, '#ffd60a', '#120a1c', Math.PI);
  // bunting flags
  const cols = ['#e23a5a', '#ffd60a', '#22e6ff', '#7dff6a'];
  for (let k = 0; k < 4; k++) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6), new THREE.MeshStandardMaterial({ color: '#ddd' })); const px = x0 + 2 + (k % 2) * (B - 4), pz = z0 + 2 + Math.floor(k / 2) * (B - 16); pole.position.set(px, 3.3, pz); g.add(pole); }
  for (let k = 0; k < 24; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 3), new THREE.MeshStandardMaterial({ color: cols[k % 4], side: THREE.DoubleSide })); f.rotation.x = Math.PI; f.position.set(x0 + 2 + k * (B - 4) / 23, 5.4 - Math.sin(k / 23 * Math.PI) * 0.8, z0 + 2); g.add(f); }
  // three rows of stalls, fully stocked: every model in 2-3 paints
  const PAINTS = { hatch: ['#e23a5a', '#22e6ff', '#ffd60a'], sedan: ['#2a6fd6', '#f2f2f2', '#2d2d34'], suv: ['#2d2d34', '#2a9d8f', '#c0c4cc'], muscle: ['#ffb300', '#e23a5a', '#111111'], sport: ['#9b59ff', '#ff78c8', '#7dff6a'] };
  const models = Object.keys(CAR_MODELS); let n = 0;
  for (let row = 0; row < 3; row++) for (let c = 0; c < 5; c++) {
    const model = models[c], col = PAINTS[model][row % PAINTS[model].length], x = x0 + 7 + c * 11.5, z = z0 + 10 + row * 12;
    for (const sx of [-2.2, 2.2]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 5.6), lineM); l.rotation.x = -Math.PI / 2; l.position.set(x + sx * 1.3, 0.32, z); g.add(l); }
    const car = makeCar(model, col); car.root.position.set(x, 0.3, z); car.root.rotation.y = row === 1 ? 0.35 : -0.35; scene.add(car.root);
    city.solid(x - 1.3, z - 2.6, x + 1.3, z + 2.6, 1.5, 'car');
    const M = CAR_MODELS[model], price = M.price || 600;
    const tag = tagSprite(`${M.name} · ${money(price)}`, '#ffffff', '#120a1c', 3.4); tag.position.set(x, 3.0, z); scene.add(tag);
    LOT_CARS.push({ model, col, x, z, price, car, tag }); n++;
  }
  // salesmen: Smooth Rick greets you at the entrance, Tasha walks the lot
  const rick = staff(Object.assign({ skin: 2, hair: 'fade', eye: '#3a2010' }, UNIFORM.suit), x0 + B / 2, z0 + 3.2, Math.PI, 'SALES: SMOOTH RICK');
  const bub = tagSprite("Lookin' for a ride? Step on up!", '#ffd60a', '#120a1c', 4.2); bub.position.y = 2.7; rick.p.root.add(bub); rick.bub = bub;
  const tasha = staff(Object.assign({ skin: 4, hair: 'ponytail', hairCol: '#1d1410', body: 'female' }, UNIFORM.suit, { topCol: '#4a2a6a', pants: '#4a2a6a' }), x0 + 10, z0 + 16, 0, 'SALES: TASHA', { x0: x0 + 6, x1: x0 + B - 6, z0: z0 + 15.5, z1: z0 + 28 });
  PLACES.push({ id: 'motors', name: 'BLOCK MOTORS', kind: 'cars', x: x0 + B / 2, z: z0 + 5.5, clerk: rick, ring: placeRing(x0 + B / 2, z0 + 5.5, '#ffd60a') });
  MOTORS.x = x0 + B / 2; MOTORS.z = z0 - 4;   // where bought cars roll out (the street in front)
}
const MOTORS = { x: 0, z: 0 };

/* ---------- shop panel ---------- */
let SHOP = null;
function openPlace(P, focus) {
  if (P.clerk) chatter.say(P.clerk.p, { gun: 'Welcome to the Zap Shack!', food: P.id === 'taco' ? 'Welcome to Taco Tower!' : P.id.startsWith('castle') ? 'Welcome to Maybe Castle!' : 'Welcome to Burger Blast!', cars: "Lookin' for a ride? I got you!", hq: 'Glad you came. We got work.', arms: 'Welcome to Block Arms. Range is in the back.' }[P.kind] || 'Hey!');
  SHOP = P; state = 'shop'; document.exitPointerLock?.(); $('shop').classList.add('on'); document.body.classList.remove('playing'); shopDraw(focus); sound('pick');
}
function closeShop() { $('shop').classList.remove('on'); SHOP = null; state = 'play'; show('game'); }
function row(label, sub, price, act, disabled, btnText) { return `<div class="sr"><div><b>${label}</b><small>${sub}</small></div><button data-act="${act}" ${disabled ? 'disabled' : ''}>${btnText || money(price)}</button></div>`; }
function shopDraw(focus) {
  const P = SHOP; if (!P) return; let h = '';
  $('shopTitle').textContent = P.name; $('shopCash').textContent = money(SAVE.cash);
  if (P.kind === 'gun') {
    $('shopHi').textContent = 'Nia: "Cartoon blasters only. Zap bots, not people."';
    h += row('Zapper SMG', 'Full-auto, 32 shots. Slot 2.', 400, 'gun1', owned(1), owned(1) ? 'OWNED' : null);
    h += row('Beam Rifle', 'Zoom + 70 dmg, 4 shots. Slot 3.', 1200, 'gun2', owned(2), owned(2) ? 'OWNED' : null);
    h += row('Ammo refill', 'Fills every blaster you own.', 40, 'ammo');
    h += row('3 glitch bombs', 'Q to throw.', 60, 'nades');
    h += row('Shield charge', 'Shield back to 100.', 50, 'shield', pl.sh >= 100);
    h += row(`Extended mags Lv ${SAVE.up.mag}/2`, '+50% shots per mag.', 600 * (SAVE.up.mag + 1), 'upMag', SAVE.up.mag >= 2, SAVE.up.mag >= 2 ? 'MAX' : null);
    h += row(`Overcharge Lv ${SAVE.up.dmg}/3`, '+20% damage, every blaster.', 900 * (SAVE.up.dmg + 1), 'upDmg', SAVE.up.dmg >= 3, SAVE.up.dmg >= 3 ? 'MAX' : null);
    h += `<h4>JOB</h4>` + row('Restock the Zap Shack', 'Carry 4 crates from the truck to the counter. Pays $120.', 0, 'jobCrates', !!JOB, JOB ? 'ON A JOB' : 'START');
  } else if (P.kind === 'food') {
    const M = menuOf(P); $('shopHi').textContent = M.hi;
    for (const [n, d, pr, act] of M.items) h += row(n, d, pr, act, act === 'heal' && pl.hp >= 100);
    h += `<h4>JOB</h4>` + row('Delivery shift', 'Take 3 orders to houses around the block. $45 each + speed tips. Drive or walk.', 0, 'jobDeliver', !!JOB, JOB ? 'ON A JOB' : 'START');
  } else if (P.kind === 'cars') {
    $('shopHi').textContent = focus ? `Rick: "Ooh, the ${CAR_MODELS[focus].name}. Great choice."` : 'Rick: "Every car on this lot runs. Pick one!"';
    for (const [k, M] of Object.entries(CAR_MODELS)) { const own = SAVE.cars.includes(k), price = M.price || 600;
      h += `<div class="sr ${focus === k ? 'focus' : ''}"><div><b>${M.name}</b><small>Top ${Math.round(M.speed * 2.237)} mph · accel ${M.accel}</small></div>${own ? `<button data-act="drive:${k}">${SAVE.car === k && DRV.mine ? 'YOURS' : 'DRIVE'}</button>` : `<button data-act="buy:${k}">${money(price)}</button>`}</div>`; }
    h += `<h4>PAINT YOUR CAR</h4><div class="paints">${['#e23a5a', '#2a6fd6', '#ffb300', '#9b59ff', '#111111', '#ffffff', '#2a9d8f', '#ff78c8'].map((c) => `<button data-act="paint:${c}" style="background:${c}"></button>`).join('')}</div>`;
    h += row('Test drive', 'Take any car around the block free for 60 s.', 0, 'test', false, 'TEST DRIVE');
  } else if (P.kind === 'arms') {
    $('shopHi').textContent = 'Big Dee: "Best selection on the block. Look, but buy."';
    h += '<h4>GUNS</h4>';
    WEAPONS.forEach((w, i) => { if (!w.gun) return; const own = owned(i);
      h += `<div class="sr"><div><b>${w.icon} ${w.name}</b><small>${w.desc} · dmg ${w.dmg}${w.pellets ? 'x' + w.pellets : ''} · ${w.mag} rds${w.auto ? ' · auto' : ''}</small></div>${own ? `<button data-act="arm:${i}">${pl.w === i ? 'EQUIPPED' : 'EQUIP'}</button><button data-act="ammo:${i}">AMMO ${money(w.ammoP)}</button>` : `<button data-act="buyg:${i}">${money(w.price)}</button>`}</div>`; });
    h += '<h4>GEAR</h4>' + row('Body armor', 'Shield to 100 and +25 max for this life.', 250, 'armor') + row('Full ammo, every gun', 'Refills everything you own.', 300, 'ammoall');
  } else if (P.kind === 'hq') {
    $('shopHi').textContent = 'Dez: "BROKE-pilot is pushing on the block. Pick a mission."';
    h += row('HOLD THE BLOCK', '3:00 of waves right here. $150 + $15 per bot.', 0, 'mHold', false, 'START');
    h += row('BOT BOUNTY', 'Clear 8 bots camped across the city. $300.', 0, 'mBounty', !!MISSION, 'START');
    h += row('DRONE SWARM', '6 drones over the beach. $350.', 0, 'mDrones', !!MISSION, 'START');
    h += row('BRUTE BOSS', 'A giant BROKE-brute and his crew. $600.', 0, 'mBoss', !!MISSION, 'START');
    if (MISSION || JOB) h += row('Quit current mission / job', '', 0, 'quit', false, 'QUIT');
  }
  $('shopRows').innerHTML = h;
  $('shopRows').querySelectorAll('button[data-act]').forEach((b) => (b.onclick = () => shopAct(b.dataset.act)));
}
const MENUS = {
  burger: { hi: 'Jo: "Order up! What can I get you?"', items: [['Blast Burger', '+1 snack (F = +50 HP).', 15, 'snack1'], ['Double Blast combo', '+2 snacks, +30 shield.', 35, 'combo'], ['Lightning shake', 'Move 25% faster for 60 s.', 20, 'boost'], ['Eat here now', 'Full health right away.', 25, 'heal']] },
  taco: { hi: 'Manny: "Tacos heal the soul. And your health bar."', items: [['Taco plate', '+1 snack (F = +50 HP).', 12, 'snack1'], ['Burrito bowl combo', '+2 snacks, +30 shield.', 30, 'combo'], ['Horchata', 'Move 25% faster for 60 s.', 18, 'boost'], ['Eat here now', 'Full health right away.', 22, 'heal']] },
  castle: { hi: 'Crew: "Welcome to Maybe Castle! Maybe you\'re hungry?"', items: [['Sack of Maybe Sliders', '4 sliders = +1 snack.', 10, 'snack1'], ['Crave Crate', '+3 snacks, +20 shield.', 40, 'crate'], ['Castle fries', '+25 HP right now.', 6, 'fries'], ['Royal shake', 'Move 25% faster for 60 s.', 16, 'boost'], ['Eat here now', 'Full health right away.', 20, 'heal']] },
};
const menuOf = (P) => MENUS[P.id.startsWith('castle') ? 'castle' : P.id];
const priceOf = (act) => (menuOf(SHOP).items.find((it) => it[3] === act) || [0, 0, 0])[2];
function pay(n) { if (SAVE.cash < n) { toast('Not enough Block Cash'); sound('enemy'); return false; } cash(-n); return true; }
function shopAct(a) {
  if (a === 'gun1' && pay(400)) { SAVE.guns[1] = true; save(); toast('Zapper SMG is yours (slot 2)'); }
  else if (a === 'gun2' && pay(1200)) { SAVE.guns[2] = true; save(); toast('Beam Rifle is yours (slot 3)'); }
  else if (a === 'ammo' && pay(40)) { pl.res = WEAPONS.map((w) => w.reserve); pl.ammo = WEAPONS.map((w) => w.mag); toast('Ammo full'); }
  else if (a === 'nades' && pay(60)) { pl.nades += 3; toast('+3 glitch bombs'); }
  else if (a === 'shield' && pay(50)) { pl.sh = 100; toast('Shield charged'); }
  else if (a === 'upMag' && pay(600 * (SAVE.up.mag + 1))) { SAVE.up.mag++; save(); applyUpgrades(); toast('Extended mags!'); }
  else if (a === 'upDmg' && pay(900 * (SAVE.up.dmg + 1))) { SAVE.up.dmg++; save(); applyUpgrades(); toast('Overcharged!'); }
  else if (a === 'snack1' && pay(priceOf(a))) { pl.snacks++; toast('+1 snack'); }
  else if (a === 'crate' && pay(priceOf(a))) { pl.snacks += 3; pl.sh = Math.min(100, pl.sh + 20); toast('Crave Crate: +3 snacks +20 shield'); }
  else if (a === 'fries' && pay(priceOf(a))) { pl.hp = Math.min(100, pl.hp + 25); toast('+25 HP'); }
  else if (a === 'combo' && pay(priceOf(a))) { pl.snacks += 2; pl.sh = Math.min(100, pl.sh + 30); toast('+2 snacks +30 shield'); }
  else if (a === 'boost' && pay(priceOf(a))) { pl.boost = 60; toast('Speed boost 60 s'); }
  else if (a === 'heal' && pay(priceOf(a))) { pl.hp = 100; toast('Full health'); }
  else if (a === 'jobCrates') { closeShop(); return startCrates(); }
  else if (a === 'jobDeliver') { const P = SHOP; closeShop(); return startDelivery(P); }
  else if (a.startsWith('buy:')) { const k = a.slice(4), M = CAR_MODELS[k]; if (pay(M.price || 600)) { SAVE.cars.push(k); SAVE.car = k; save(); toast(`SOLD! The ${M.name} is yours`, 2200); closeShop(); return rollOut(k, true); } }
  else if (a.startsWith('drive:')) { const k = a.slice(6); SAVE.car = k; save(); closeShop(); return rollOut(k, true); }
  else if (a.startsWith('paint:')) { if (!SAVE.car) { toast('Buy a car first'); } else if (pay(100)) { SAVE.carCol[SAVE.car] = a.slice(6); save(); toast('Fresh paint ($100)'); if (DRV.mine) { const was = DRV.car === DRV.mine; rollOut(SAVE.car, was); } } }
  else if (a === 'test') { const k = Object.keys(CAR_MODELS)[Math.floor(Math.random() * 5)]; closeShop(); rollOut(k, true, 60); return toast(`Test drive: ${CAR_MODELS[k].name} for 60 s`, 2000); }
  else if (a === 'mHold') { closeShop(); return startMatch(); }
  else if (a === 'mBounty') { closeShop(); return startBounty('bounty'); }
  else if (a === 'mDrones') { closeShop(); return startBounty('drones'); }
  else if (a === 'mBoss') { closeShop(); return startBounty('boss'); }
  else if (a.startsWith('buyg:')) { const i = +a.slice(5), w = WEAPONS[i]; if (pay(w.price)) { SAVE.guns[i] = true; save(); pl.ammo[i] = w.mag; pl.res[i] = w.reserve; pickWeapon(i); toast(`${w.name} is yours`); } }
  else if (a.startsWith('arm:')) { pickWeapon(+a.slice(4)); }
  else if (a.startsWith('ammo:')) { const i = +a.slice(5), w = WEAPONS[i]; if (pay(w.ammoP)) { pl.ammo[i] = w.mag; pl.res[i] = w.reserve; toast(`${w.name}: ammo full`); } }
  else if (a === 'armor' && pay(250)) { pl.sh = 125; toast('Body armor on'); }
  else if (a === 'ammoall' && pay(300)) { WEAPONS.forEach((w, i) => { if (owned(i)) { pl.ammo[i] = w.mag; pl.res[i] = w.reserve; } }); toast('All guns loaded'); }
  else if (a === 'quit') { endJob(false); endMission(false); }
  shopDraw();
}

/* ---------- driving ---------- */
const DRV = { car: null, mine: null, test: 0 };
function rollOut(model, getIn, test = 0) {
  if (DRV.mine) { scene.remove(DRV.mine.root); }
  const c = makeCar(model, SAVE.carCol[model]); c.x = MOTORS.x; c.z = MOTORS.z; c.yaw = Math.PI / 2; scene.add(c.root); driveCar(c, { gas: 0, brake: 0, steer: 0 }, 0.001, city);
  DRV.mine = c; DRV.test = test; DRV.testModel = test ? model : null;
  if (getIn) { DRV.car = c; me.root.visible = false; }
}
function carToggle() {
  if (DRV.car) { const c = DRV.car; DRV.car = null; me.root.visible = true; pl.x = c.x - Math.cos(c.yaw) * 2.2; pl.z = c.z + Math.sin(c.yaw) * 2.2; const p = { x: pl.x, z: pl.z }; city.collide(p, 0.4); pl.x = p.x; pl.z = p.z; return true; }
  if (JOB && JOB.kind === 'cardeliver' && Math.hypot(JOB.car.x - pl.x, JOB.car.z - pl.z) < 4.5) { DRV.car = JOB.car; me.root.visible = false; return true; }
  if (DRV.mine && Math.hypot(DRV.mine.x - pl.x, DRV.mine.z - pl.z) < 4.5) { DRV.car = DRV.mine; me.root.visible = false; return true; }
  return false;
}
function driveFrame(dt, look) {
  const c = DRV.car, mv = inp.move();
  driveCar(c, { gas: Math.max(0, -mv.y), brake: Math.max(0, mv.y), steer: -mv.x, hand: inp.k.has('Space') }, dt, city);
  pl.x = c.x; pl.z = c.z; pl.y = 0;
  // run-over damage on bots, civilians jump clear
  const sp = Math.abs(c.speed);
  if (sp > 7) for (const b of targets(true)) if (b.alive && b.kind !== 'drone' && Math.hypot(b.x - c.x, b.z - c.z) < 2.3) { hitBot(b, 60 + sp * 3, false, 'you'); c.speed *= 0.7; }
  for (const q of CIVS) if (Math.hypot(q.x - c.x, q.z - c.z) < 4 && sp > 2) { q.flee = 2; const a = Math.atan2(q.x - c.x, q.z - c.z); q.x += Math.sin(a) * 5 * dt; q.z += Math.cos(a) * 5 * dt; }
  if (Math.abs(look.dx) < 0.5) cam.yaw += wrapA(c.yaw - cam.yaw) * Math.min(1, dt * 2.5);
  cam.update(c.x, 0, c.z, dt, look, { dist: 8.5 + sp * 0.08, side: 0, h: 2.6, level: 0.3 });
  if (DRV.test > 0) { DRV.test -= dt; if (DRV.test <= 0) { toast('Test drive over. Like it? Buy it at Block Motors'); carToggle(); scene.remove(DRV.mine.root); DRV.mine = null; if (SAVE.car && SAVE.cars.includes(SAVE.car)) rollOut(SAVE.car, false); } }
}

/* ---------- jobs ---------- */
let JOB = null; const JOB_OBJ = [];
function beacon(x, z, col) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, 20, z); scene.add(m); const r = placeRing(x, z, col); JOB_OBJ.push(m, r); return [m, r]; }
function clearJobObjs() { JOB_OBJ.forEach((o) => scene.remove(o)); JOB_OBJ.length = 0; }
function startCrates() {
  JOB = { kind: 'crates', n: 0, carrying: false, pay: 120 }; beacon(P_TRUCK.x, P_TRUCK.z, '#ffd60a'); toast('Grab a crate from the truck', 2200);
}
function startDelivery(P) {
  const stops = []; for (let k = 0; k < 3; k++) { let q, tries = 0; do { q = city.randomSidewalk(); tries++; } while (tries < 40 && (Math.hypot(q.x - P.x, q.z - P.z) < 60 || stops.some((s) => Math.hypot(s.x - q.x, s.z - q.z) < 40))); stops.push(q); }
  JOB = { kind: 'deliver', from: P, stops, i: 0, t: 0, earned: 0 }; const [b] = beacon(stops[0].x, stops[0].z, '#7dff6a'); JOB.b = b; toast(`Order up! 3 deliveries for ${P.name}`, 2200);
}
const crateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.5), new THREE.MeshStandardMaterial({ color: '#c8935a' }));
function jobTick(dt) {
  if (!JOB) return null; const px = pl.x, pz = pl.z;
  if (['taxi', 'scrap', 'cardeliver'].includes(JOB.kind)) return jobTick2(dt);
  if (JOB.kind === 'crates') {
    const gun = PLACES.find((p) => p.id === 'gun');
    if (!JOB.carrying && Math.hypot(P_TRUCK.x - px, P_TRUCK.z - pz) < 2.5 && !DRV.car) { JOB.carrying = true; me.arms[0].hand.add(crateMesh); crateMesh.position.set(0.15, -0.1, 0.2); clearJobObjs(); beacon(gun.x, gun.z, '#7dff6a'); sound('pick'); }
    if (JOB.carrying && Math.hypot(gun.x - px, gun.z - pz) < 2.2) { JOB.carrying = false; crateMesh.parent?.remove(crateMesh); JOB.n++; clearJobObjs(); sound('pick'); if (JOB.n >= 4) { jobPaid(JOB.pay, 'Zap Shack restocked'); return null; } beacon(P_TRUCK.x, P_TRUCK.z, '#ffd60a'); toast(`Crate ${JOB.n}/4 stocked`); }
    return { line: JOB.carrying ? `CARRY THE CRATE IN (${JOB.n}/4)` : `GRAB A CRATE FROM THE TRUCK (${JOB.n}/4)`, x: JOB.carrying ? gun.x : P_TRUCK.x, z: JOB.carrying ? gun.z : P_TRUCK.z };
  }
  if (JOB.kind === 'deliver') {
    JOB.t += dt; const s = JOB.stops[JOB.i], d = Math.hypot(s.x - px, s.z - pz);
    if (d < 3) { const tip = Math.max(0, Math.round(40 - JOB.t)); const amt = 45 + tip; JOB.earned += amt; cash(amt, tip ? `delivery + $${tip} tip` : 'delivery'); JOB.i++; JOB.t = 0; clearJobObjs();
      if (JOB.i >= JOB.stops.length) { toast(`Shift done: ${money(JOB.earned)}`, 2200); SAVE.stats.jobs++; SAVE.stats.earned += JOB.earned; save(); endJob(); return null; } beacon(JOB.stops[JOB.i].x, JOB.stops[JOB.i].z, '#7dff6a'); }
    const s2 = JOB.stops[JOB.i] || s; return { line: `DELIVERY ${JOB.i + 1}/3 · ${Math.round(Math.hypot(s2.x - px, s2.z - pz))}m · tip ${money(Math.max(0, 40 - JOB.t))}`, x: s2.x, z: s2.z };
  }
}
function endJob() { if (!JOB) return; endJob2(); if (JOB.kind === 'crates') crateMesh.parent?.remove(crateMesh); JOB = null; clearJobObjs(); }

/* ---------- missions ---------- */
let MISSION = null;
function startBounty(kind) {
  BOTS.forEach((b) => scene.remove(b.g)); BOTS.length = 0;
  let L; do { L = city.lots[Math.floor(Math.random() * city.lots.length)]; } while (L.i === 0 || Math.hypot(L.cx - pl.x, L.cz - pl.z) < 90);
  const at = { x: L.x0 - 8, z: L.z0 + 20 }, plan = kind === 'drones' ? ['drone', 'drone', 'drone', 'drone', 'drone', 'drone'] : kind === 'boss' ? ['brute', 'bot', 'bot', 'bot', 'bot'] : ['bot', 'bot', 'bot', 'bot', 'bot', 'bot', 'brute', 'drone'];
  plan.forEach((k, i) => { const b = spawnBot(k, undefined, at.x + Math.cos(i) * 6, at.z + Math.sin(i) * 6); b.camp = { x: b.x, z: b.z }; if (kind === 'boss' && i === 0) { b.hp = b.max = 600; b.g.scale.setScalar(1.6); b.boss = true; } });
  MISSION = { kind, at, pay: kind === 'boss' ? 600 : kind === 'drones' ? 350 : 300, name: kind === 'boss' ? 'BRUTE BOSS' : kind === 'drones' ? 'DRONE SWARM' : 'BOT BOUNTY', n: plan.length };
  mode = 'bounty'; beacon(at.x, at.z, '#ff2a3a'); toast(`${MISSION.name}: follow the red beam`, 2400); feed('Dez', MISSION.name + ' started', '#e23a5a');
}
function missionTick(dt) {
  if (!MISSION) return null; if (MISSION.kind === 'defend') return defendTick(dt); const left = BOTS.filter((b) => b.alive).length;
  if (!left) { cash(MISSION.pay, MISSION.name + ' complete!'); SAVE.stats.missions++; SAVE.stats.earned += MISSION.pay; save(); endMission(true); return null; }
  return { line: `${MISSION.name} · ${left}/${MISSION.n} LEFT`, x: MISSION.at.x, z: MISSION.at.z };
}
function endMission() { if (!MISSION) return; MISSION = null; mode = 'roam'; clearJobObjs(); if (JOB) { const j = JOB; JOB = null; if (j.kind === 'deliver') startDeliveryResume(j); else if (j.kind === 'crates') { JOB = j; beacon(P_TRUCK.x, P_TRUCK.z, '#ffd60a'); } } BOTS.forEach((b) => { if (b.alive) { b.alive = false; scene.remove(b.g); } }); BOTS.length = 0; }
function startDeliveryResume(j) { JOB = j; beacon(j.stops[j.i].x, j.stops[j.i].z, '#7dff6a'); }

/* ---------- roam start, interactions, per-frame ---------- */
buildBlock(); { const L = lotAt(2, 3); buildMotors(L.x0, L.z0, city.B); }
function enterRoam(fromMatch) {
  BOTS.forEach((b) => scene.remove(b.g)); BOTS.length = 0; DROPS.forEach((d) => scene.remove(d.m)); DROPS.length = 0;
  mode = 'roam'; MISSION = null;
  if (!fromMatch) { spawnHero(); const hq = PLACES.find((p) => p.id === 'hq'); pl.x = hq.x; pl.z = hq.z - 4; pl.y = 0; Object.assign(pl, { pcd: 0, rapid: 0, hp: 100, sh: 100, w: 0, ammo: WEAPONS.map((w) => w.mag), res: WEAPONS.map((w) => w.reserve), cd: 0, reload: 0, nades: 3, snacks: 2, score: 0, kills: 0, streak: 0, dead: false, boost: 0 }); cam.yaw = Math.PI; cam.init = false;
    if (SAVE.car && SAVE.cars.includes(SAVE.car) && !DRV.mine) rollOut(SAVE.car, false); }
  else { spawnHero(); }
  ally.x = pl.x + 2; ally.z = pl.z - 2;
  state = 'play'; show('game'); document.body.classList.add('roam'); if (!loadout().includes(pl.w)) pl.w = 0; swapGun(); buildBar();
  toast(fromMatch ? 'Back on the block' : 'Welcome to the block. Shops, jobs and missions are on the map.', 2600);
}
function nearPlace() { let best = null, bd = 3.2; for (const P of PLACES) { const d = Math.hypot(P.x - pl.x, P.z - pl.z); if (d < bd) { bd = d; best = P; } } return best; }
function nearLotCar() { let best = null, bd = 3.6; for (const c of LOT_CARS) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < bd) { bd = d; best = c; } } return best; }
function interact() {
  if (state !== 'play' || mode === 'match') return false;
  if (DRV.car) return carToggle();
  if (GSHOP && GSHOP.inside(pl.x, pl.z)) { const sp = GSHOP.near(pl.x, pl.z); if (sp) { state = 'inspect'; me.root.visible = false; GINSP.open(sp); return true; } }
  const P = nearPlace(); if (P) { openPlace(P); return true; }
  const lc = nearLotCar(); if (lc) { openPlace(PLACES.find((p) => p.id === 'motors'), lc.model); return true; }
  const q = chatter.nearest(people().filter((x) => !PLACES.some((P) => P.clerk === x)), pl, 2.8); if (q) { chatter.say(q.p, chatter.pick('talk')); q.p.root.rotation.y = Math.atan2(pl.x - q.x, pl.z - q.z); q.flee = 0; q.tx = q.x; q.tz = q.z; return true; }
  if (carToggle()) return true;
  return false;
}
function actLabel() {
  if (mode === 'match' || state !== 'play') return '';
  if (DRV.car) return 'GET OUT';
  if (GSHOP && GSHOP.inside(pl.x, pl.z)) { const sp = GSHOP.near(pl.x, pl.z); if (sp) return 'LOOK: ' + sp.name.toUpperCase(); }
  const P = nearPlace(); if (P) return P.kind === 'cars' ? 'TALK TO RICK' : P.kind === 'hq' ? 'MISSIONS' : P.kind === 'arms' ? 'GUN STORE' : 'SHOP';
  const lc = nearLotCar(); if (lc) return `${CAR_MODELS[lc.model].name.toUpperCase()} · ${money(lc.price)}`;
  if (JOB && JOB.kind === 'cardeliver' && Math.hypot(JOB.car.x - pl.x, JOB.car.z - pl.z) < 4.5) return 'DRIVE THE DELIVERY';
  if (DRV.mine && Math.hypot(DRV.mine.x - pl.x, DRV.mine.z - pl.z) < 4.5) return 'DRIVE';
  if (chatter.nearest(CIVS, pl, 2.8)) return 'TALK';
  return '';
}
function roamTick(dt) {
  // staff idle / walk the lot; Rick turns to face you
  for (const s of STAFF) { s.t += dt;
    if (s.walk) { const W = s.walk; s.tx = s.tx ?? W.x1; const dx = s.tx - s.x; if (Math.abs(dx) < 0.3) { s.tx = s.tx === W.x1 ? W.x0 : W.x1; s.zz = W.z0 + Math.random() * (W.z1 - W.z0); } s.x += Math.sign(dx) * 1.2 * dt; s.z += ((s.zz ?? s.z) - s.z) * Math.min(1, dt); s.p.root.position.set(s.x, 0.3, s.z); s.p.root.rotation.y = Math.sign(dx) > 0 ? Math.PI / 2 : -Math.PI / 2; animPerson(s.p, 1.2, dt); }
    else { const d = Math.hypot(pl.x - s.x, pl.z - s.z); if (d < 14) s.p.root.rotation.y += wrapA(Math.atan2(pl.x - s.x, pl.z - s.z) - s.p.root.rotation.y) * Math.min(1, dt * 4); animPerson(s.p, 0, dt); s.p.hips.rotation.y = Math.sin(s.t * 1.3) * 0.08; if (s.bub) s.bub.visible = d < 22; } }
  for (const P of PLACES) P.ring.material.opacity = 0.55 + Math.sin(T * 4) * 0.3;
  for (const c of LOT_CARS) c.tag.visible = Math.hypot(c.x - pl.x, c.z - pl.z) < 30;
  pl.boost = Math.max(0, (pl.boost || 0) - dt);
  const j = jobTick(dt), m = missionTick(dt), c = crewTick(dt), goal = m || j || c;
  $('task').style.display = goal ? 'block' : 'none'; if (goal) $('task').textContent = goal.line; ROAM_GOAL = goal;
  const lab = actLabel(); $('tAct').style.display = lab && inp.touch ? 'flex' : 'none'; $('tAct').textContent = lab; $('actK').style.display = lab && !inp.touch ? 'block' : 'none'; $('actK').textContent = 'E: ' + lab;
}
let ROAM_GOAL = null;
function roamDeath() { toast('KNOCKED OUT! -$50. Back at Block HQ', 2600); cash(-50); if (MISSION) { feed('Dez', 'Mission failed', '#ff5a5a'); endMission(false); } setTimeout(() => { const hq = PLACES.find((p) => p.id === 'hq'); Object.assign(pl, { x: hq.x, z: hq.z - 4, hp: 100, sh: 60, dead: false }); }, 2500); }
function roamDots() { const d = PLACES.map((P) => ({ x: P.x, z: P.z, c: P.kind === 'cars' ? '#ffd60a' : P.kind === 'gun' ? '#22c6ff' : P.kind === 'hq' ? '#e23a5a' : P.id.startsWith('castle') ? '#9b59ff' : P.kind === 'arms' ? '#b5121b' : '#ff9a3a', r: 5 })); for (const t of TERR) d.push({ x: t.x, z: t.z, c: CREWS[t.owner].col, r: 4 }); for (const q of hostileThugs()) d.push({ x: q.x, z: q.z, c: '#ff2a3a', r: 3 }); if (ROAM_GOAL) d.push({ x: ROAM_GOAL.x, z: ROAM_GOAL.z, c: '#7dff6a', r: 7 }); if (DRV.mine && !DRV.car) d.push({ x: DRV.mine.x, z: DRV.mine.z, c: '#ffffff', r: 4 }); return d; }
$('shopX').onclick = closeShop;
inp.tap($('tAct'), () => interact());



/* =====================================================================================================
   PHONE (same setup as Dirt Bike Crew): Tab / O / 📱 to pull it out. Lock screen with real time + Omaha weather,
   job offers pop up at the top (Y accept / N decline), apps: JOBS, MISSIONS, CALLS, MAP, GARAGE, BANK, SETTINGS.
   New jobs here: TAXI rides, SCRAP runs, CAR DELIVERY for Block Motors. New mission: DEFEND the spot.
   ===================================================================================================== */
const PH = { open: false, app: 'home', offers: [], offerT: 12, wx: null };
SAVE.stats = SAVE.stats || { jobs: 0, missions: 0, earned: 0 };
const JOB_KINDS = {
  deliver: (src) => ({ kind: 'deliver', title: `Delivery shift · ${src.name}`, desc: '3 orders to houses. $45 each + speed tips.', pay: '$135+', src }),
  crates: () => ({ kind: 'crates', title: 'Restock · Zap Shack', desc: 'Carry 4 crates from the truck to the counter.', pay: '$120' }),
  taxi: () => ({ kind: 'taxi', title: 'Taxi ride', desc: 'Pick someone up and get them across the city.', pay: '$80+' }),
  scrap: () => ({ kind: 'scrap', title: 'Scrap run · Zap Shack', desc: 'Grab 5 pieces of bot scrap, bring them to Nia.', pay: '$125' }),
  cardeliver: () => ({ kind: 'cardeliver', title: 'Car delivery · Block Motors', desc: 'Drive a sold car to its new owner. No scratches.', pay: '$150' }),
};
function randomOffer() {
  const foods = PLACES.filter((p) => p.kind === 'food'), r = Math.random();
  const o = r < 0.35 ? JOB_KINDS.deliver(foods[Math.floor(Math.random() * foods.length)]) : r < 0.5 ? JOB_KINDS.crates() : r < 0.7 ? JOB_KINDS.taxi() : r < 0.85 ? JOB_KINDS.scrap() : JOB_KINDS.cardeliver();
  o.id = Math.random().toString(36).slice(2, 8); o.ttl = 25; return o;
}
function acceptOffer(o) {
  if (JOB) { toast('Finish your current job first'); return; }
  PH.offers = PH.offers.filter((x) => x !== o); phNote(null);
  if (o.kind === 'deliver') startDelivery(o.src); else if (o.kind === 'crates') startCrates(); else if (o.kind === 'taxi') startTaxi(); else if (o.kind === 'scrap') startScrap(); else if (o.kind === 'cardeliver') startCarDeliver();
  phDraw();
}
function declineOffer(o) { PH.offers = PH.offers.filter((x) => x !== o); phNote(null); phDraw(); }

/* ---------- new jobs ---------- */
function farSidewalk(from, min = 120) { let q, n = 0; do { q = city.randomSidewalk(); n++; } while (n < 50 && Math.hypot(q.x - from.x, q.z - from.z) < min); return q; }
function startTaxi() {
  const at = farSidewalk(pl, 50), to = farSidewalk(at, 140), rider = makePerson(CIV_LOOKS[Math.floor(Math.random() * CIV_LOOKS.length)]); rider.root.position.set(at.x, 0.25, at.z); scene.add(rider.root);
  JOB = { kind: 'taxi', at, to, rider, got: false, t: 0 }; beacon(at.x, at.z, '#ffd60a'); toast('Taxi: pick up your rider (yellow beam)', 2200);
}
const scrapGeo = new THREE.OctahedronGeometry(0.35), scrapMat = new THREE.MeshStandardMaterial({ color: '#9aa0aa', metalness: 0.9, roughness: 0.3, emissive: '#ff2a3a', emissiveIntensity: 0.35 });
function startScrap() {
  const bits = []; for (let k = 0; k < 5; k++) { const q = farSidewalk(pl, 25 + k * 12); const m = new THREE.Mesh(scrapGeo, scrapMat); m.position.set(q.x, 0.8, q.z); scene.add(m); bits.push({ m, x: q.x, z: q.z }); JOB_OBJ.push(m); }
  JOB = { kind: 'scrap', bits, got: 0 }; toast('Scrap run: 5 pieces of bot scrap are on your map', 2200);
}
function startCarDeliver() {
  const models = Object.keys(CAR_MODELS), m = models[1 + Math.floor(Math.random() * 4)], c = makeCar(m, ['#e23a5a', '#2a6fd6', '#2a9d8f', '#ffb300'][Math.floor(Math.random() * 4)]);
  c.x = MOTORS.x + 6; c.z = MOTORS.z; c.yaw = Math.PI / 2; scene.add(c.root); driveCar(c, { gas: 0, brake: 0, steer: 0 }, 0.001, city);
  const to = farSidewalk({ x: MOTORS.x, z: MOTORS.z }, 160); JOB = { kind: 'cardeliver', car: c, to, model: m, dmg: 0 }; beacon(c.x, c.z, '#ffd60a');
  toast(`Car delivery: grab the ${CAR_MODELS[m].name} at Block Motors`, 2400);
}
function jobTick2(dt) {
  const px = pl.x, pz = pl.z;
  if (JOB.kind === 'taxi') {
    JOB.t += dt;
    if (!JOB.got) { if (Math.hypot(JOB.at.x - px, JOB.at.z - pz) < 3.5) { JOB.got = true; JOB.t = 0; clearJobObjs(); beacon(JOB.to.x, JOB.to.z, '#7dff6a'); chatter.say(JOB.rider, 'Thanks for the ride! Step on it!'); } return { line: `TAXI · PICK UP YOUR RIDER · ${Math.round(Math.hypot(JOB.at.x - px, JOB.at.z - pz))}m`, x: JOB.at.x, z: JOB.at.z }; }
    // rider rides with you (hidden in a car, walks behind you on foot)
    JOB.rider.root.visible = !DRV.car; if (!DRV.car) { const r = JOB.rider.root.position; r.x = lerp(r.x, px - Math.sin(pl.yaw) * 1.6, Math.min(1, dt * 4)); r.z = lerp(r.z, pz - Math.cos(pl.yaw) * 1.6, Math.min(1, dt * 4)); JOB.rider.root.rotation.y = pl.yaw; animPerson(JOB.rider, 3, dt); }
    const d = Math.hypot(JOB.to.x - px, JOB.to.z - pz), tip = Math.max(0, Math.round(60 - JOB.t));
    if (d < 4) { const r = JOB.rider; r.root.visible = true; r.root.position.set(JOB.to.x, 0.25, JOB.to.z); chatter.say(r, tip > 20 ? 'Fastest ride ever!' : 'Thanks!'); setTimeout(() => scene.remove(r.root), 4000); JOB.rider = null; jobPaid(80 + tip, tip ? `fare + $${tip} tip` : 'fare'); return null; }
    return { line: `TAXI · DROP OFF · ${Math.round(d)}m · tip ${money(tip)}`, x: JOB.to.x, z: JOB.to.z };
  }
  if (JOB.kind === 'scrap') {
    for (const b of JOB.bits) if (!b.got) { b.m.rotation.y += dt * 3; if (Math.hypot(b.x - px, b.z - pz) < 2.4) { b.got = true; b.m.visible = false; JOB.got++; sound('pick'); toast(`Scrap ${JOB.got}/5`); } }
    const gun = PLACES.find((p) => p.id === 'gun');
    if (JOB.got >= 5) { if (!JOB.back) { JOB.back = true; beacon(gun.x, gun.z, '#7dff6a'); } if (Math.hypot(gun.x - px, gun.z - pz) < 3) { chatter.say(gun.clerk.p, 'Nice haul! I can build blasters with this.'); jobPaid(125, 'scrap run'); return null; } return { line: 'SCRAP · BRING IT TO THE ZAP SHACK', x: gun.x, z: gun.z }; }
    let n = null, nd = 1e9; for (const b of JOB.bits) if (!b.got) { const d = Math.hypot(b.x - px, b.z - pz); if (d < nd) { nd = d; n = b; } }
    return { line: `SCRAP ${JOB.got}/5 · nearest ${Math.round(nd)}m`, x: n.x, z: n.z };
  }
  if (JOB.kind === 'cardeliver') {
    const c = JOB.car, inIt = DRV.car === c;
    if (inIt && c.bump > 6) { JOB.dmg++; toast(`Scratch! -$15 (${JOB.dmg})`, 900); }
    if (!inIt) { if (!JOB.started) return { line: `CAR DELIVERY · GET IN THE ${CAR_MODELS[JOB.model].name.toUpperCase()}`, x: c.x, z: c.z }; return { line: 'CAR DELIVERY · GET BACK IN THE CAR', x: c.x, z: c.z }; }
    if (!JOB.started) { JOB.started = true; clearJobObjs(); beacon(JOB.to.x, JOB.to.z, '#7dff6a'); }
    const d = Math.hypot(JOB.to.x - c.x, JOB.to.z - c.z);
    if (d < 6) { carToggle(); const car = JOB.car; setTimeout(() => scene.remove(car.root), 1500); jobPaid(Math.max(40, 150 - JOB.dmg * 15), JOB.dmg ? `delivered (${JOB.dmg} scratches)` : 'delivered, not a scratch'); return null; }
    return { line: `CAR DELIVERY · ${Math.round(d)}m · scratches ${JOB.dmg}`, x: JOB.to.x, z: JOB.to.z };
  }
}
function jobPaid(n, why) { cash(n, why); SAVE.stats.jobs++; SAVE.stats.earned += n; save(); endJob(); }
function endJob2() { if (!JOB) return; if (JOB.rider) scene.remove(JOB.rider.root); if (JOB.kind === 'cardeliver') { if (DRV.car === JOB.car) carToggle(); scene.remove(JOB.car.root); } }

/* ---------- new mission: DEFEND (hold a ring 60 s while bots come at you) ---------- */
function startDefend() {
  BOTS.forEach((b) => scene.remove(b.g)); BOTS.length = 0;
  const L = city.lots.filter((l) => l.i > 0)[Math.floor(Math.random() * 20)], at = { x: L.x0 + 4, z: L.z0 + 4 };
  MISSION = { kind: 'defend', at, pay: 450, name: 'DEFEND THE SPOT', hold: 0, need: 60, spawnT: 0, n: 0 }; mode = 'bounty'; beacon(at.x, at.z, '#ff2a3a');
  toast('DEFEND: stand in the red ring for 60 s', 2400);
}
function defendTick(dt) {
  const M = MISSION, inRing = Math.hypot(M.at.x - pl.x, M.at.z - pl.z) < 8 && !pl.dead;
  if (inRing) { M.hold += dt; M.spawnT -= dt; if (M.spawnT <= 0) { M.spawnT = 6; for (let k = 0; k < 2 + Math.floor(M.hold / 20); k++) { const a = Math.random() * 6.28; spawnBot(Math.random() < 0.25 ? 'drone' : 'bot', undefined, M.at.x + Math.cos(a) * 30, M.at.z + Math.sin(a) * 30); } } }
  if (M.hold >= M.need) { cash(M.pay, 'Spot defended!'); SAVE.stats.missions++; SAVE.stats.earned += M.pay; save(); endMission(true); return null; }
  return { line: inRing ? `DEFEND · ${Math.ceil(M.need - M.hold)}s LEFT · ${BOTS.filter((b) => b.alive).length} BOTS` : `DEFEND · GET IN THE RING · ${Math.round(Math.hypot(M.at.x - pl.x, M.at.z - pl.z))}m`, x: M.at.x, z: M.at.z };
}

/* ---------- calls ---------- */
const CONTACTS = [
  { id: 'dez', name: 'Dez · Block HQ', av: 'D', col: '#e23a5a', line: 'Got something for you. Check your MISSIONS app.', act: () => { phApp('missions'); } },
  { id: 'rick', name: 'Smooth Rick · Block Motors', av: 'R', col: '#ffd60a', line: "Your ride's on the way, boss.", act: () => { if (!SAVE.car || !SAVE.cars.includes(SAVE.car)) { phSay('Rick', "You ain't got a car yet! Come see me at Block Motors."); return; } const c = rollOutNear(SAVE.car); toast(`Your ${CAR_MODELS[SAVE.car].name} pulled up`); } },
  { id: 'nia', name: 'Nia · Zap Shack', av: 'N', col: '#13a8d6', line: 'Sending an ammo drone. $60.', act: () => { if (!pay(60)) return; setTimeout(() => { burst(new THREE.Vector3(pl.x, 4, pl.z), '#22e6ff', 20, 0.12); pl.res = WEAPONS.map((w) => w.reserve); pl.ammo = WEAPONS.map((w) => w.mag); pl.nades += 1; toast('Ammo drone dropped your order'); sound('pick'); }, 4000); } },
  { id: 'jo', name: 'Jo · Burger Blast', av: 'J', col: '#e23a3a', line: 'Two Blast Burgers coming to you. $25.', act: () => { if (!pay(25)) return; foodDrop('Burger Blast'); } },
  { id: 'toni', name: 'Toni · Maybe Castle', av: 'T', col: '#6a3ad6', line: 'Maybe sliders, on the way. $20.', act: () => { if (!pay(20)) return; foodDrop('Maybe Castle'); } },
];
function foodDrop(from) { setTimeout(() => { pl.snacks += 2; toast(`${from} delivery: +2 snacks`); sound('pick'); }, 6000); }
function rollOutNear(model) { if (DRV.mine) scene.remove(DRV.mine.root); const c = makeCar(model, SAVE.carCol[model]); const p = nearestRoadPt(pl.x, pl.z); c.x = p.x; c.z = p.z; c.yaw = p.yaw; scene.add(c.root); driveCar(c, { gas: 0, brake: 0, steer: 0 }, 0.001, city); DRV.mine = c; return c; }
function nearestRoadPt(x, z) { let best = null, bd = 1e9; for (const rx of city.roadsX) { const d = Math.abs(x - rx); if (d < bd) { bd = d; best = { x: rx + 3.6, z, yaw: 0 }; } } for (const rz of city.roadsZ) { const d = Math.abs(z - rz); if (d < bd) { bd = d; best = { x, z: rz - 3.6, yaw: Math.PI / 2 }; } } return best; }
let CALL = null;
function phSay(who, text) { CALL = { who, text, t: 0 }; phApp('call'); }

/* ---------- drawing ---------- */
const WX_CODES = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Fog', 51: 'Drizzle', 53: 'Drizzle', 55: 'Drizzle', 61: 'Rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Showers', 81: 'Showers', 82: 'Storms', 95: 'Thunderstorm' };
async function fetchWx() { try { const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=41.26&longitude=-95.94&current=temperature_2m,weather_code&temperature_unit=fahrenheit'); const j = await r.json(); PH.wx = `${Math.round(j.current.temperature_2m)}°F · ${WX_CODES[j.current.weather_code] || 'Weather'} · Omaha`; } catch (e) { PH.wx = null; } }
fetchWx(); setInterval(fetchWx, 15 * 60 * 1000);
const nowStr = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function phToggle(force) { PH.open = force ?? !PH.open; if (PH.open) { document.exitPointerLock?.(); PH.app = PH.offers.length ? 'jobs' : 'home'; } $('phone').classList.toggle('on', PH.open); phDraw(); }
function phApp(a) { if (!PH.open) phToggle(true); PH.app = a; phDraw(); }
function phNote(o) { const n = $('phNote'); if (!o) { n.classList.remove('on'); return; } n.innerHTML = `📱 <b>${o.title}</b> · ${o.pay} <span class="pk">Y ✓ · N ✕</span>`; n.classList.add('on'); n.onclick = () => phApp('jobs'); }
function phDraw() {
  $('phClock').textContent = nowStr(); const badge = PH.offers.length; $('phBadge').style.display = badge ? 'block' : 'none'; $('phBadge').textContent = badge; $('hPhone').classList.toggle('buzz', !!badge && !PH.open);
  if (!PH.open) return; const el = $('phScr'); let h = '';
  const app = (id, ic, name, b) => `<button class="pa" data-app="${id}"><span class="pi">${ic}${b ? `<i>${b}</i>` : ''}</span>${name}</button>`;
  if (PH.app === 'home') {
    h = `<div class="plock"><div class="pt">${nowStr()}</div><div class="pd">${new Date().toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}</div><div class="pw">${PH.wx || 'Weather loading…'}</div><div class="pw" style="color:#7dff6a">${money(SAVE.cash)} Block Cash</div></div>
      <div class="pgrid">${app('jobs', '💼', 'Jobs', badge)}${app('missions', '🎯', 'Missions')}${app('turf', '🏴', 'Turf', RAID ? '!' : '')}${app('calls', '📞', 'Calls')}${app('map', '🗺️', 'Map')}${app('garage', '🚗', 'Garage')}${app('bank', '💰', 'Bank')}${app('settings', '⚙️', 'Settings')}</div>`;
  } else if (PH.app === 'jobs') {
    h = '<h4>JOBS</h4>';
    if (JOB) h += `<div class="pcard cur"><b>On the job</b><small>${(ROAM_GOAL && ROAM_GOAL.line) || ''}</small><div class="prow"><button class="pbtn no" data-act="quitjob">QUIT JOB</button></div></div>`;
    for (const o of PH.offers) h += `<div class="pcard"><b>${o.title}</b><small>${o.desc}</small><div class="ppay">${o.pay}</div><div class="pbar"><i style="width:${(o.ttl / 25) * 100}%"></i></div><div class="prow"><button class="pbtn yes" data-acc="${o.id}">ACCEPT</button><button class="pbtn no" data-dec="${o.id}">DECLINE</button></div></div>`;
    if (!PH.offers.length && !JOB) h += '<div class="pcard"><small>No offers right now. New ones pop up every minute or so. You can also start shifts at any restaurant or the Zap Shack.</small></div>';
    h += `<div class="pfoot">Jobs done: ${SAVE.stats.jobs}</div>`;
  } else if (PH.app === 'missions') {
    h = '<h4>MISSIONS · BLOCK HQ</h4>';
    if (MISSION) h += `<div class="pcard cur"><b>${MISSION.name}</b><small>${(ROAM_GOAL && ROAM_GOAL.line) || ''}</small><div class="prow"><button class="pbtn no" data-act="quitmission">QUIT</button></div></div>`;
    for (const [id, n, d, p] of [['mHold', 'HOLD THE BLOCK', '3:00 of waves.', '$150 + $15/bot'], ['mBounty', 'BOT BOUNTY', 'Clear 8 bots across the city.', '$300'], ['mDrones', 'DRONE SWARM', '6 drones.', '$350'], ['mDefend', 'DEFEND THE SPOT', 'Stand in the ring 60 s.', '$450'], ['mBoss', 'BRUTE BOSS', 'Giant brute + crew.', '$600']])
      h += `<div class="pcard"><b>${n}</b><small>${d}</small><div class="ppay">${p}</div><div class="prow"><button class="pbtn yes" data-mis="${id}" ${MISSION ? 'disabled' : ''}>START</button></div></div>`;
    h += `<div class="pfoot">Missions done: ${SAVE.stats.missions}</div>`;
  } else if (PH.app === 'turf') {
    const mine = TERR.filter((t) => t.owner === 'you').length; h = `<h4>TURF · BLOCK HQ</h4><div class="pcard"><small>Blocks you run · pays $40 each every minute</small><div class="ppay">${mine} / ${TERR.length}</div><small>Turf income so far ${money(SAVE.turfEarned)}</small></div>`;
    if (RAID) h += `<div class="pcard cur"><b>UNDER ATTACK: ${RAID.t.name}</b><small>${CREWS[RAID.crew].name} · ${Math.ceil(RAID.left)}s to stop them</small></div>`;
    h += '<div class="plist">' + ['kings', 'vipers', 'ghosts', 'you'].map((k) => `<div class="pfr"><span class="pav sm" style="background:${CREWS[k].col}">${CREWS[k].name[0]}</span><div><b>${CREWS[k].name}</b><small>${TERR.filter((t) => t.owner === k).map((t) => t.name).join(', ') || 'no blocks'}</small></div></div>`).join('') + '</div><div class="pfoot">Walk onto rival turf, clear their set, hold the flag 6 s to take it. Raids hit your blocks: defend in 90 s.</div>';
  } else if (PH.app === 'calls') {
    h = '<h4>CALLS</h4><div class="plist">' + CONTACTS.map((c) => `<div class="pfr"><span class="pav sm" style="background:${c.col}">${c.av}</span><div><b>${c.name}</b><small>${c.line}</small></div><button class="pbtn yes" data-call="${c.id}">CALL</button></div>`).join('') + '</div>';
  } else if (PH.app === 'call') {
    h = `<div class="pcall"><div class="pav">${CALL.who[0]}</div><b>${CALL.who}</b><small>${CALL.text}</small><div class="prow"><button class="pbtn no" data-app="calls">HANG UP</button></div></div>`;
  } else if (PH.app === 'map') {
    h = '<h4>MAP</h4><canvas id="phMap" width="460" height="460" style="width:100%;border-radius:14px;background:#d9d4c8"></canvas><div class="pfoot">🔴 HQ · 🔵 Zap Shack · 🟡 Block Motors · 🟠 food · 🟣 Maybe Castle · 🟢 job / mission</div>';
  } else if (PH.app === 'garage') {
    h = '<h4>GARAGE</h4>' + (SAVE.cars.length ? SAVE.cars.map((k) => `<div class="pfr"><div><b>${CAR_MODELS[k].name}</b><small>${SAVE.car === k ? 'Current ride' : ''}</small></div><button class="pbtn yes" data-car="${k}">CALL IT</button></div>`).join('') : '<div class="pcard"><small>No cars yet. Smooth Rick at Block Motors has a full lot.</small></div>');
  } else if (PH.app === 'bank') {
    h = `<h4>BANK</h4><div class="pcard"><small>Balance</small><div class="ppay">${money(SAVE.cash)}</div></div><div class="pcard"><small>Earned from jobs + missions</small><b>${money(SAVE.stats.earned)}</b><small>Jobs ${SAVE.stats.jobs} · Missions ${SAVE.stats.missions} · Best match ${SAVE.best}</small></div><div class="pcard"><small>Owned</small><b>${['Pocket Blaster', 'Zapper SMG', 'Beam Rifle'].filter((_, i) => SAVE.guns[i]).join(', ')}</b><small>${SAVE.cars.map((k) => CAR_MODELS[k].name).join(', ') || 'No cars'}</small></div>`;
  } else if (PH.app === 'settings') {
    h = `<h4>SETTINGS</h4><button class="pbtn wide" data-set="sound">CITY SOUND: ${audio.on ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="voices">NPC VOICES: ${chatter.voices ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="assist">AIM ASSIST: ${['', 'OFF', 'LIGHT', 'STRONG'][aimAssist]}</button><button class="pbtn wide" data-set="fire">FIRE MODE: ${fireMode === 'auto' ? 'AUTO' : 'FIRE STICK'}</button>`;
  }
  el.innerHTML = h;
  el.querySelectorAll('[data-app]').forEach((b) => (b.onclick = () => phApp(b.dataset.app)));
  el.querySelectorAll('[data-acc]').forEach((b) => (b.onclick = () => acceptOffer(PH.offers.find((o) => o.id === b.dataset.acc))));
  el.querySelectorAll('[data-dec]').forEach((b) => (b.onclick = () => declineOffer(PH.offers.find((o) => o.id === b.dataset.dec))));
  el.querySelectorAll('[data-mis]').forEach((b) => (b.onclick = () => { phToggle(false); if (b.dataset.mis === 'mDefend') startDefend(); else { SHOP = { kind: 'hq' }; shopAct(b.dataset.mis); SHOP = null; } }));
  el.querySelectorAll('[data-call]').forEach((b) => (b.onclick = () => { const c = CONTACTS.find((x) => x.id === b.dataset.call); sound('pick'); phSay(c.name.split(' · ')[0], c.line); setTimeout(() => c.act(), 600); }));
  el.querySelectorAll('[data-car]').forEach((b) => (b.onclick = () => { SAVE.car = b.dataset.car; save(); rollOutNear(SAVE.car); toast(`Your ${CAR_MODELS[SAVE.car].name} pulled up`); phToggle(false); }));
  el.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => { if (b.dataset.act === 'quitjob') endJob(); else endMission(false); phDraw(); }));
  el.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => { const k = b.dataset.set; if (k === 'sound') { audio.start(); audio.toggle(); } else if (k === 'voices') chatter.toggleVoices(); else if (k === 'assist') { aimAssist = aimAssist % 3 + 1; SAVE.assist = aimAssist; save(); syncSet(); } else { fireMode = fireMode === 'auto' ? 'stick' : 'auto'; SAVE.fireMode = fireMode; save(); syncSet(); } phDraw(); }));
  if (PH.app === 'map') drawBigMap();
}
function drawBigMap() {
  const cv = $('phMap'); if (!cv) return; const g = cv.getContext('2d'), W = cv.width, s = W / (city.SIZE + 40), o = -city.SIZE / 2 - 20, X = (x) => (x - o) * s;
  g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, W, W); g.fillStyle = '#2f8fc4'; g.fillRect(0, 0, X(city.roadC(0) + city.RW * 0.4), W);
  g.fillStyle = '#5f6268'; for (const x of city.roadsX) g.fillRect(X(x - city.RW / 2), 0, city.RW * s, W); for (const z of city.roadsZ) g.fillRect(0, X(z - city.RW / 2), W, city.RW * s);
  g.fillStyle = '#ffffff'; for (const b of city.solids) if (b.tag === 'bldg') g.fillRect(X(b.x0), X(b.z0), (b.x1 - b.x0) * s, (b.z1 - b.z0) * s);
  for (const d of roamDots()) { g.fillStyle = d.c; g.beginPath(); g.arc(X(d.x), X(d.z), 7, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); }
  g.fillStyle = '#ffd60a'; g.beginPath(); g.arc(X(pl.x), X(pl.z), 9, 0, 7); g.fill(); g.strokeStyle = '#000'; g.stroke();
}
function phoneTick(dt) {
  if (mode === 'match' || NET.on) return;
  PH.offerT -= dt; for (const o of PH.offers) o.ttl -= dt;
  const exp = PH.offers.filter((o) => o.ttl <= 0); if (exp.length) { PH.offers = PH.offers.filter((o) => o.ttl > 0); phNote(null); }
  if (PH.offerT <= 0) { PH.offerT = 35 + Math.random() * 20; if (!JOB && PH.offers.length < 2) { const o = randomOffer(); PH.offers.push(o); phNote(o); audio.blip(880, 1320, 0.12, 'sine', 0.06); audio.blip(1320, 1760, 0.12, 'sine', 0.05, 0.15); setTimeout(() => { if (PH.offers[0] !== o) return; $('phNote').classList.remove('on'); }, 9000); } }
  PH.drawT = (PH.drawT || 0) - dt; if (PH.drawT <= 0) { PH.drawT = PH.open ? 0.5 : 1; phDraw(); }
}
$('hPhone').onclick = (e) => { e.stopPropagation(); phToggle(); };
$('phHome').onclick = () => phApp('home'); $('phClose').onclick = () => phToggle(false);

/* ---------- NPC CREWS + TERRITORIES (solo free roam) ----------
   Every regular block is a territory run by a rival crew. Their members hang out at the crew flag on the block's corner.
   Walk onto their turf and they warn you, stay or shoot and the whole set turns hostile. Clear the set, then hold the flag
   6 s to take the block for BLOCK HQ. Your blocks pay turf income every minute and your own crew hangs out there.
   Rivals send hit squads to take blocks back: defend them in 90 s or lose them. */
const CREWS = {
  kings: { name: 'Corner Kings', col: '#ff8a1a', boss: 'Big Smoke Tony' },
  vipers: { name: 'Neon Vipers', col: '#1fe0a0', boss: 'Lady V' },
  ghosts: { name: 'Violet Ghosts', col: '#a05aff', boss: 'Casper Ray' },
  you: { name: 'Block HQ', col: '#ffd60a', boss: 'Dez' },
};
const TERR = []; const THUGS = []; let TURF_T = 0, RAID = null;
SAVE.terr = SAVE.terr || {}; SAVE.turfEarned = SAVE.turfEarned || 0;
{ const A = ['Brick', 'Corner', 'Alley', 'Rail', 'Mill', 'Canal', 'Dock', 'Market', 'Signal'], Bn = ['Row', 'Court', 'Yard', 'Side', 'Square', 'Lane', 'Flats', 'Ave'], order = ['kings', 'vipers', 'ghosts'];
  let n = 0; for (const L of city.lots) { if (L.i < 1 || SHOP_BLOCKS.includes(L.i + ',' + L.j)) continue;
    const id = L.i + ',' + L.j, x = L.x0 + 5, z = L.z0 + 5, owner = SAVE.terr[id] || order[n % 3];
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 6, 8), new THREE.MeshStandardMaterial({ color: '#bbbbbb', metalness: 0.8, roughness: 0.3 })); pole.position.set(x, 3, z); scene.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshStandardMaterial({ color: '#888', side: THREE.DoubleSide, roughness: 0.8 })); cloth.geometry.translate(1.1, 0, 0); cloth.position.set(x, 5.2, z); scene.add(cloth);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.1, 32), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.32, z); scene.add(ring);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex('', 512, 96, '#120a1c', '#fff', '800 36px Poppins, sans-serif'), depthTest: false })); tag.scale.set(3.4, 0.64, 1); tag.position.set(x, 6.4, z); scene.add(tag);
    TERR.push({ id, L, x, z, owner, name: A[(L.i * 3 + L.j) % A.length] + ' ' + Bn[(L.i + L.j * 5) % Bn.length], cloth, ring, tag, hostile: 0, warn: 0, claim: 0, respawn: 0 }); n++; } }
function paintTerr(t) { const C = CREWS[t.owner]; t.cloth.material.color.set(C.col); t.ring.material.color.set(C.col); t.tag.material.map = textTex(`${t.name.toUpperCase()} · ${C.name.toUpperCase()}`, 512, 96, '#120a1c', C.col, '800 34px Poppins, sans-serif'); t.tag.material.needsUpdate = true; }
const THUG_HAIR = ['fade', 'twists', 'long', 'bun', 'ponytail'];
function spawnThug(t, crew, x, z, raider) {
  const C = CREWS[crew], k = THUGS.length, fem = k % 4 === 3;
  const p = makePerson({ body: fem ? 'female' : 'male', skin: k % 6, hair: fem ? ['long', 'bun', 'ponytail'][k % 3] : THUG_HAIR[k % 2], hairCol: '#1d1410', top: k % 3 ? 'jacket' : 'tank', topCol: crew === 'you' ? '#ffd60a' : C.col, topCol2: '#111111', pants: ['#111111', '#25304a', '#3a2a20'][k % 3], shoes: '#111111', cap: !fem, capCol: C.col, chain: k % 2 === 0 });
  holdItem(p, makeBlaster(C.col)); scene.add(p.root);
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.08), new THREE.MeshBasicMaterial({ color: C.col, depthTest: false })); bar.position.y = 2.25; bar.renderOrder = 5; p.root.add(bar); bar.visible = false;
  const q = { kind: 'thug', s: 1, y: 0, p, bar, crew, t, x, z, hx: x, hz: z, yaw: Math.random() * 6, hp: 60, max: 60, alive: true, cd: 1 + Math.random(), ph: Math.random() * 6, strafe: Math.random() < 0.5 ? 1 : -1, raider: !!raider, friendly: crew === 'you', id: 'th' + k };
  THUGS.push(q); return q;
}
function setFor(t) { return THUGS.filter((q) => q.alive && q.t === t && !q.raider); }
function populate(t) { setFor(t).forEach((q) => { q.alive = false; scene.remove(q.p.root); }); const n = t.owner === 'you' ? 2 : 3 + ((t.L.i + t.L.j) % 2);
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, p = { x: t.x + 3 + Math.cos(a) * 3, z: t.z + 3 + Math.sin(a) * 3 }; city.collide(p, 0.4); spawnThug(t, t.owner, p.x, p.z); } }
for (const t of TERR) { paintTerr(t); populate(t); }
const crewsOn = () => mode !== 'match' && !NET.on && state === 'play';
const hostileThugs = () => THUGS.filter((q) => q.alive && !q.friendly && (q.raider || q.t.hostile > 0));
const targets = (all) => (crewsOn() ? BOTS.concat(all ? THUGS.filter((q) => q.alive && !q.friendly) : hostileThugs()) : BOTS);
function provoke(t, why) { if (!t || t.owner === 'you') return; if (!(t.hostile > 0)) { const C = CREWS[t.owner]; feed(C.name, why || 'You are on our turf!', C.col); const q = setFor(t)[0]; if (q) chatter.say(q.p, ['You lost?', 'Wrong block!', 'Get him!', 'Run up then!'][Math.floor(Math.random() * 4)]); } t.hostile = 45; }
function hitThug(q, dmg, head, by = 'you') {
  if (!q.alive || q.friendly) return; q.hp -= dmg; q.flash = 0.1; q.bar.visible = true; burst(new THREE.Vector3(q.x, 1.2, q.z), '#ffb0b0', 4, 0.07);
  if (by === 'you') { $('hitm').classList.remove('on'); void $('hitm').offsetWidth; $('hitm').classList.add('on'); $('hitm').classList.toggle('head', !!head); }
  if (!q.raider) provoke(q.t, 'Shots fired at our set!');
  if (q.hp <= 0) { q.alive = false; q.dead = 3; q.p.root.rotation.x = -Math.PI / 2; q.p.root.position.y = 0.4; q.bar.visible = false; const C = CREWS[q.crew]; feed(by === 'you' ? myName() : ally.name, C.name + (head ? ' (HEADSHOT)' : ''), C.col); if (by === 'you') { pl.kills++; pl.score += 120; cash(25); }
    if (Math.random() < 0.6) drop(q.x, q.z, Math.random() < 0.6 ? 'ammo' : 'snack'); }
}
function claimTerr(t, owner) { t.owner = owner; SAVE.terr[t.id] = owner; save(); t.hostile = 0; t.claim = 0; paintTerr(t); populate(t); }
function startRaid() {
  const mine = TERR.filter((t) => t.owner === 'you'); if (!mine.length || RAID) return; const t = mine[Math.floor(Math.random() * mine.length)], crew = ['kings', 'vipers', 'ghosts'][Math.floor(Math.random() * 3)];
  const sq = []; for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28, p = { x: t.x + Math.cos(a) * 26, z: t.z + Math.sin(a) * 26 }; city.collide(p, 0.4); sq.push(spawnThug(t, crew, p.x, p.z, true)); }
  RAID = { t, crew, sq, left: 90 }; const C = CREWS[crew]; toast(`${C.name} are hitting ${t.name}!`, 2600); feed(C.name, `Coming for ${t.name}`, C.col);
  audio.blip(660, 440, 0.3, 'square', 0.07); audio.blip(660, 440, 0.3, 'square', 0.07, 0.35);
}
function crewTick(dt) {
  const on = crewsOn(); for (const q of THUGS) q.p.root.visible = on && (q.alive || q.dead > 0); for (const t of TERR) { t.tag.visible = on && Math.hypot(t.x - pl.x, t.z - pl.z) < 60; t.ring.visible = on; }
  if (!on) return null;
  let goal = null;
  // turf income
  TURF_T += dt; if (TURF_T >= 60) { TURF_T = 0; const n = TERR.filter((t) => t.owner === 'you').length; if (n) { const pay = n * 40; SAVE.turfEarned += pay; cash(pay, `turf income (${n} block${n > 1 ? 's' : ''})`); } }
  // raids every few minutes once you own turf
  if (!RAID && TERR.some((t) => t.owner === 'you') && Math.random() < dt / 200) startRaid();
  for (const t of TERR) {
    const d = Math.hypot(pl.x - t.x, pl.z - t.z), set = setFor(t); t.ring.material.opacity = 0.45 + Math.sin(T * 3 + t.x) * 0.2; t.cloth.rotation.y = Math.sin(T * 2 + t.z) * 0.3;
    if (t.owner === 'you') continue;
    if (t.hostile > 0) { t.hostile -= dt; if (d < 30) t.hostile = Math.max(t.hostile, 8); }
    if (d < 14 && !pl.dead && !(t.hostile > 0)) { t.warn += dt; if (t.warn > 0.1 && t.warn < 0.2) { const q = set[0]; if (q) chatter.say(q.p, 'This is ' + CREWS[t.owner].name + ' turf. Keep walking.'); } if (t.warn > 4) provoke(t); } else if (d > 20) t.warn = 0;
    if (!set.length) { // cleared: hold the flag to take it, or they regroup
      t.respawn += dt; if (d < 3.4 && !DRV.car && !pl.dead) { t.claim += dt; t.respawn = 0; if (t.claim >= 6) { claimTerr(t, 'you'); toast(`${t.name.toUpperCase()} IS YOURS`, 2600); feed(myName(), 'took ' + t.name, '#ffd60a'); cash(200); SAVE.stats.turf = (SAVE.stats.turf || 0) + 1; } }
      else t.claim = Math.max(0, t.claim - dt);
      if (t.respawn > 90) { t.respawn = 0; t.hostile = 0; populate(t); }
      if (d < 60) goal = goal || { line: d < 3.4 ? `TAKING ${t.name.toUpperCase()} · ${Math.ceil(6 - t.claim)}s` : `${t.name.toUpperCase()} IS OPEN · HOLD THE FLAG`, x: t.x, z: t.z };
    } else if (t.hostile > 0 && d < 60) goal = goal || { line: `${CREWS[t.owner].name.toUpperCase()} TURF · ${set.length} LEFT`, x: t.x, z: t.z };
    else if (d < 16) goal = goal || { line: `${CREWS[t.owner].name.toUpperCase()} TURF · ${t.name}`, x: t.x, z: t.z };
  }
  // raid timer
  if (RAID) { RAID.left -= dt; const alive = RAID.sq.filter((q) => q.alive); const t = RAID.t;
    if (!alive.length) { cash(250); toast(`${t.name} defended! +$250`, 2400); RAID = null; }
    else if (RAID.left <= 0) { alive.forEach((q) => { q.alive = false; scene.remove(q.p.root); }); claimTerr(t, RAID.crew); toast(`${CREWS[RAID.crew].name} took ${t.name}`, 2600); RAID = null; }
    else goal = { line: `DEFEND ${t.name.toUpperCase()} · ${alive.length} ${CREWS[RAID.crew].name.toUpperCase()} · ${Math.ceil(RAID.left)}s`, x: t.x, z: t.z }; }
  // members
  for (const q of THUGS) {
    if (!q.alive) { if (q.dead > 0) { q.dead -= dt; if (q.dead <= 0) scene.remove(q.p.root); } continue; }
    q.ph += dt; q.cd -= dt; if (q.flash > 0) { q.flash -= dt; q.p.root.scale.setScalar(1.06); } else q.p.root.scale.setScalar(1);
    const hostile = !q.friendly && (q.raider || q.t.hostile > 0);
    let tx = q.hx, tz = q.hz, aim = false, mvx = 0, mvz = 0, sp = 0, face = q.yaw;
    if (q.friendly) { // your crew: guard the flag, shoot raiders that come close
      let tg = null, td = 26; for (const o of THUGS) if (o.alive && !o.friendly && (o.raider || o.t.hostile > 0)) { const dd = Math.hypot(o.x - q.x, o.z - q.z); if (dd < td && !city.blocked(q.x, q.z, o.x, o.z)) { td = dd; tg = o; } }
      if (tg) { aim = true; face = Math.atan2(tg.x - q.x, tg.z - q.z); if (q.cd <= 0) { q.cd = 0.9 + Math.random() * 0.6; const a = new THREE.Vector3(); q.p.held.getWorldPosition(a); const hit = Math.random() < 0.45; tracer(a, new THREE.Vector3(tg.x, 1.2, tg.z), CREWS.you.col, 0.04, 0.08); if (hit) { tg.hp -= 20; if (tg.hp <= 0) { tg.alive = false; tg.dead = 3; tg.p.root.rotation.x = -Math.PI / 2; tg.p.root.position.y = 0.4; } } } }
      else { const d = Math.hypot(pl.x - q.x, pl.z - q.z); if (d < 10) face = Math.atan2(pl.x - q.x, pl.z - q.z); }
    } else if (hostile && !pl.dead) {
      const dx = pl.x - q.x, dz = pl.z - q.z, d = Math.hypot(dx, dz) || 1, see = d < 40 && !city.blocked(q.x, q.z, pl.x, pl.z), leash = q.raider ? 999 : Math.hypot(q.x - q.hx, q.z - q.hz);
      face = Math.atan2(dx, dz); aim = see;
      if ((d > 12 || !see) && leash < 34) { mvx = dx / d; mvz = dz / d; sp = 3.6; } else if (see) { mvx = (-dz / d) * q.strafe * 0.6; mvz = (dx / d) * q.strafe * 0.6; sp = 2.4; if (Math.random() < dt * 0.5) q.strafe *= -1; }
      else if (leash >= 34) { const hx = q.hx - q.x, hz = q.hz - q.z, hd = Math.hypot(hx, hz) || 1; mvx = hx / hd; mvz = hz / hd; sp = 3; }
      if (see && q.cd <= 0 && d < 38) { q.cd = 1.0 + Math.random() * 1.1; const from = new THREE.Vector3(q.x, 1.25, q.z), at = new THREE.Vector3(pl.x + (Math.random() - 0.5) * 1.3, 1.1, pl.z + (Math.random() - 0.5) * 1.3); spawnBolt(from, at.sub(from).normalize().multiplyScalar(26), 7); }
    } else { // idle: hang out, sway, face whoever walks up
      const d = Math.hypot(pl.x - q.x, pl.z - q.z); if (Math.hypot(q.x - q.hx, q.z - q.hz) > 1) { const hx = q.hx - q.x, hz = q.hz - q.z, hd = Math.hypot(hx, hz); mvx = hx / hd; mvz = hz / hd; sp = 2; face = Math.atan2(hx, hz); } else if (d < 16) face = Math.atan2(pl.x - q.x, pl.z - q.z);
    }
    if (sp) { const p = { x: q.x + mvx * sp * dt, z: q.z + mvz * sp * dt }; city.collide(p, 0.4); q.x = p.x; q.z = p.z; if (!aim) face = Math.atan2(mvx, mvz); }
    q.yaw += wrapA(face - q.yaw) * Math.min(1, dt * 8); q.p.root.position.set(q.x, city.groundAt(q.x, q.z), q.z); q.p.root.rotation.y = q.yaw; animPerson(q.p, sp, dt, aim); if (!sp && !aim) q.p.hips.rotation.y = Math.sin(q.ph * 1.2) * 0.1;
    q.bar.scale.x = Math.max(0.01, q.hp / q.max); q.bar.lookAt(camera.position);
  }
  return goal;
}

/* ---------- MAIN MENU LOBBY: rooftop stage on the east edge of the block, your fighter + partner + Block HQ crew + your ride ---------- */
injectCss(LOBBY_CSS);
const lobby = new MenuLobby(scene, camera, { at: { x: city.SIZE / 2 + 22, z: 6 }, y: 15, yaw: Math.PI / 2, title: 'HOLD THE BLOCK', kicker: 'PERCI SHORTI', accent: '#ffd60a', accent2: '#e23a5a' });
function lobbyCast() {
  syncCustom(); const L = LOOKS[SAVE.char] || LOOKS.perci, other = SAVE.char === 'chatgpt' ? 'perci' : 'chatgpt', LA = LOOKS[other];
  const gi = WEAPONS.map((w, i) => i).filter((i) => WEAPONS[i].gun && owned(i)).pop(), item = gi !== undefined ? makeGun(WEAPONS[gi].id) : makeBlaster(WEAPONS[0].col);
  const hq = (k) => ({ body: k % 2 ? 'female' : 'male', skin: (k * 2) % 6, hair: k % 2 ? 'ponytail' : 'fade', hairCol: '#1d1410', top: 'jacket', topCol: '#ffd60a', topCol2: '#111111', pants: '#111111', shoes: '#111111', cap: !(k % 2), capCol: '#e23a5a', chain: true });
  const carM = SAVE.car && SAVE.cars.includes(SAVE.car) ? SAVE.car : 'muscle';
  lobby.setCast({ look: L.look, opts: { screenHead: L.screen }, item }, [{ look: LA.look, opts: { screenHead: LA.screen }, item: makeBlaster('#22e6ff'), aim: true }, { look: hq(1) }, { look: hq(2), item: makeBlaster('#ffd60a'), aim: true }, { look: hq(3) }], makeCar(carM, SAVE.carCol[carM] || '#e23a5a'));
  const turf = TERR.filter((t) => t.owner === 'you').length, guns = WEAPONS.filter((w, i) => w.gun && owned(i)).length;
  $('lbCard').innerHTML = `<div class="nm">${(SAVE.char === 'custom' ? (SAVE.name || 'YOU') : L.name).toUpperCase()}</div><div class="sb" style="color:#ffd60a">${SAVE.name ? 'Player · ' + SAVE.name : 'Block HQ'}</div>
    <div class="st"><div><b>${SAVE.best}</b>Best score</div><div><b>${money(SAVE.cash)}</b>Block Cash</div><div><b>${turf}/${TERR.length}</b>Blocks run</div><div><b>${guns}</b>Guns</div></div>`;
  $('lbSound').textContent = audio.on ? '🔊 SOUND' : '🔇 SOUND';
}
lobbyTicker($('lbTick'), ['🤖 BROKE-pilot sent more bots. Squad up online.', '🔫 BLOCK ARMS restocked: minigun, rocket launcher, paintball gun.', '🏴 Corner Kings, Neon Vipers and Violet Ghosts run the corners. Take their blocks.', '💰 Every block you run pays $40 a minute.', '🍔 Two Maybe Castles on the block. Sliders heal.', '📱 Jobs buzz in on your phone. Y to accept.', '🚗 Smooth Rick has a full lot at Block Motors.']);
let PEEK = null;
async function lobbyPeek() {
  try { if (PEEK || NET.ch) return; if (!window.supabase) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
    sbc = sbc || window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 30 } } });
    PEEK = sbc.channel(SQUAD, { config: { presence: { key: 'peek-' + NET.me } } });
    const paint = () => { const n = Object.keys(PEEK.presenceState()).length; $('lbLive').classList.remove('off'); $('lbLive').querySelector('span').textContent = n ? `${n}/${SQUAD_MAX} IN THE SQUAD LOBBY` : 'SQUAD LOBBY OPEN · BE FIRST'; };
    PEEK.on('presence', { event: 'sync' }, paint); PEEK.subscribe((st) => { if (st === 'SUBSCRIBED') paint(); });
  } catch (e) { $('lbLive').querySelector('span').textContent = 'OFFLINE'; }
}
function lobbyUnpeek() { if (PEEK && sbc) { try { sbc.removeChannel(PEEK); } catch (e) {} } PEEK = null; }
setTimeout(() => { const sp = $('lbLive').querySelector('span'); if (sp.textContent === 'CONNECTING…') sp.textContent = 'LOBBY OFFLINE'; }, 9000);
$('lbSound').onclick = () => { audio.start(); audio.toggle(); lobbyCast(); };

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
  NET.at = Date.now(); lobbyUnpeek();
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
  audio.start();
  const n = $('inName').value.trim().slice(0, 14); if (n) { SAVE.name = n; save(); }
  $('bOnline').querySelector('small').textContent = 'Connecting…';
  try { if (!NET.on) await netJoin(); } catch (e) { $('bOnline').querySelector('small').textContent = 'Squad match vs. waves of bots'; toast('Could not reach the lobby. Try again.'); return; }
  $('bOnline').querySelector('small').textContent = 'Squad match vs. waves of bots';
  startMatch(); toast(NET.peers.size ? `Joined ${NET.peers.size} player${NET.peers.size > 1 ? 's' : ''}. Hold the block together!` : 'You are first in the squad. Friends join your match.', 2800);
}
lobbyCast(); lobbyPeek();
$('bOnline').onclick = playOnline; $('inName').value = SAVE.name || '';
$('bPlay').onclick = () => { audio.start(); if (NET.on) netLeave(); enterRoam(false); };
$('bQuit').onclick = $('bMenu').onclick = () => { if (NET.on) netLeave(); if (DRV.car) carToggle(); endJob(); if (MISSION) endMission(false); mode = 'match'; document.body.classList.remove('roam'); state = 'title'; show('title'); };
$('bAgain').onclick = () => { if (NET.on) startMatch(); else enterRoam(true); };
addEventListener('pagehide', () => { if (NET.ch) try { NET.ch.untrack(); } catch (e) {} });
window.HTB = { get GSHOP() { return GSHOP; }, get GINSP() { return GINSP; }, onKey, TERR, THUGS, CREWS, crewTick, claimTerr, startRaid, provoke, get RAID() { return RAID; }, __W: WEAPONS, __pick: pickWeapon, get modeX() { return mode; },  PH, phToggle, phApp, acceptOffer, randomOffer, startDefend, CONTACTS, __civs: CIVS, traffic, audio, chatter,  __truck: P_TRUCK, __hit: (b) => hitBot(b, 999, false, 'you'), __hurt: hurt, NET, enterRoam, interact, openPlace, shopAct, closeShop, PLACES, LOT_CARS, STAFF, DRV, get JOB() { return JOB; }, get MISSION() { return MISSION; }, get mode() { return mode; }, SAVE, carToggle,  pl, BOTS, CIVS, startMatch, get state() { return state; }, inp, cam, city, fire, nextWave, endMatch, update };
