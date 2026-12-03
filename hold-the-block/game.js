/* PERCI SHORTI: HOLD THE BLOCK (website game, desktop + phone browsers)
   Third-person blaster match on the boardwalk side of the city. BROKE-pilot sent his BROKE-bots to take the block.
   Play as Perci or ChatGPT, zap bots, grab drops, survive the clock. Civilians walk the block: don't hit them. */
import { PreviewStage, styleEditor, randomLook, CREATOR_CSS, THREE, makeRenderer, makeCity, makePerson, animPerson, makeBlaster, holdItem, Input, ThirdCam, Minimap, injectCss, clamp, lerp, wrapA, rng, textTex, makeCar, driveCar, CAR_MODELS, Traffic, CityAudio, Chatter, Police } from '../games/citykit/citykit.js';

const $ = (id) => document.getElementById(id);
const SAVE_K = 'htb_save_v1';
const SAVE = Object.assign({ best: 0, char: 'perci', sens: 1, wins: 0 }, JSON.parse(localStorage.getItem(SAVE_K) || '{}'));
const save = () => localStorage.setItem(SAVE_K, JSON.stringify(SAVE));
injectCss(CREATOR_CSS);

const { renderer, scene, camera, follow } = makeRenderer($('cv'));
// blocks (1,2) HQ + Zap Shack, (3,1) Burger Blast + Taco Tower and (2,3) Block Motors are kept clear for the shops
const SHOP_BLOCKS = ['1,2', '3,1', '2,3', '1,4', '4,2', '3,3', '2,1', '2,2', '4,4'];   // + courthouse 2,2, prison 4,4   // + BLOCK ARMS gun store on 2,1   // + BLOCK PD station on 3,3   // + two Maybe Castle restaurants
const city = makeCity(scene, { blocks: 5, block: 60, road: 16, seed: 11, special: (i, j) => SHOP_BLOCKS.includes(i + ',' + j) });
const cam = new ThirdCam(camera, city);
/* traffic, city sound and talking people (shared city kit) */
const traffic = new Traffic(scene, city, 14, 5);
/* police + wanted level (solo block). Crimes add stars; officers arrest, and from 3 stars they shoot. */
const police = new Police(scene, city, { label: 'BLOCK PD', foot: 7, cars: 3, onCrime: (n, why) => { toast(`${'★'.repeat(n)}  ${why}`, 1600); audio.blip(520, 380, 0.25, 'square', 0.06); } });
const crimeCD = {};
function crime(n, why, key) { if (NET.on || mode === 'match' || custodyMode()) return; if (crimeCD[key] > T) return; crimeCD[key] = T + 2; police.crime(n, why); addCharge(why, n); }
const custodyMode = () => mode === 'jail' || mode === 'prison' || mode === 'court';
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
function assistPick(dir, cone) { let best = null, bs = 1e9; for (const b of BOTS) { if (!b.alive) continue; const v = botAim(b), d = Math.hypot(v.x - pl.x, v.z - pl.z); if (d > WEAPONS[pl.w].range) continue; const a = viewAng(v), da = Math.hypot(angD(a.yaw, dir.yaw), (a.pitch - dir.pitch) * 0.6), width = cone + Math.atan2(0.6 * b.s, Math.max(d, 1)); if (da > width) continue; if (city.blocked(pl.x, pl.z, b.x, b.z)) continue; const sc = da / width + d / 120; if (sc < bs) { bs = sc; best = { b, a, width, da }; } } return best; }
function autoTarget(dir, cone) { let best = null, bs = 1e9; for (const b of BOTS) { if (!b.alive) continue; const d = Math.hypot(b.x - pl.x, b.z - pl.z); if (d > WEAPONS[pl.w].range * 0.8 || city.blocked(pl.x, pl.z, b.x, b.z)) continue; let sc = d; if (dir) { const da = Math.abs(angD(viewAng(botAim(b)).yaw, dir.yaw)); if (da > cone) continue; sc = d * (1 + da * 2); } if (sc < bs) { bs = sc; best = b; } } return best; }
let lockT = null;
function turnToward(b, dt, rate) { const a = viewAng(botAim(b)); cam.yaw += angD(a.yaw, cam.yaw) * Math.min(1, dt * rate); cam.pitch += ((-a.pitch + 0.13) - cam.pitch) * Math.min(1, dt * rate * 0.6); }
const POWER_KINDS = { rapid: { name: "LET'S GOOO!", desc: 'Rapid fire for 4s', cd: 12 }, dash: { name: 'LOG OUT', desc: 'Teleport-dash forward', cd: 7 } };
const powerKind = () => (SAVE.char === 'perci' ? 'rapid' : SAVE.char === 'chatgpt' ? 'dash' : SAVE.customPower);
const POWERS = new Proxy({}, { get: () => POWER_KINDS[powerKind()] });
function usePower() {
  if (custodyMode()) return;
  if (state !== 'play' || pl.dead || pl.pcd > 0) return; const P = POWERS[SAVE.char]; pl.pcd = P.cd; toast(P.name, 1000); sound('pick');
  burst(new THREE.Vector3(pl.x, 1, pl.z), powerKind() === 'rapid' ? '#ffd60a' : '#00e6ff', 20, 0.12);
  if (powerKind() === 'rapid') pl.rapid = 4;
  else { const mv = inp.move(), f = cam.forward(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw); let dx = f.x * -mv.y + rx * -mv.x, dz = f.z * -mv.y + rz * -mv.x; const m = Math.hypot(dx, dz); if (m < 0.2) { dx = f.x; dz = f.z; } else { dx /= m; dz /= m; }
    for (let k = 0; k < 18; k++) { const q = { x: pl.x + dx * 0.5, z: pl.z + dz * 0.5 }; city.collide(q, 0.4, pl.y); pl.x = q.x; pl.z = q.z; }
    burst(new THREE.Vector3(pl.x, 1, pl.z), '#00e6ff', 20, 0.12); }
}

/* ---------- match flow ---------- */
function startMatch() {
  if (typeof police !== 'undefined') police.clear();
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
function show(id) { for (const s of ['title', 'chars', 'over', 'pause', 'help']) $(s).classList.toggle('on', s === id); document.body.classList.toggle('playing', id === 'game'); }

/* ---------- shooting ---------- */
const ray = new THREE.Raycaster();
function muzzle() { const v = new THREE.Vector3(); me.held.getWorldPosition(v); v.y += 0.05; return v; }
function fire() {
  if (custodyMode()) return;
  const w = WEAPONS[pl.w]; if (pl.cd > 0 || pl.reload > 0) return;
  if (pl.ammo[pl.w] <= 0) { reload(); return; }
  pl.ammo[pl.w]--; pl.cd = w.rate * (pl.rapid > 0 ? 0.5 : 1) * (w.spin ? 1 + 3 * (1 - (pl.spin || 0)) : 1);
  const sp = w.spread * (aiming() ? 0.4 : 1) * (Math.hypot(inp.move().x, inp.move().y) > 0.2 ? 1.6 : 1) * (w.spin ? 1 + (1 - (pl.spin || 0)) : 1);
  if (w.explosive) { launch(w); } else for (let k = 0; k < (w.pellets || 1); k++) shootRay(w, sp, k === 0);
  if (w.gun) { const mz = muzzle(); burst(mz, '#ffd36a', 3, 0.07); flashLight(mz); if (!NET.on && mode !== 'match' && police.officers.some((o) => !(o.down > 0) && Math.hypot(o.x - pl.x, o.z - pl.z) < 35 && !city.blocked(o.x, o.z, pl.x, pl.z))) crime(1, 'Shots fired near a cop', 'shots'); }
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
  for (const b of BOTS) { if (!b.alive) continue; const parts = b.kind === 'drone' ? [[b.y, 0.6]] : [[1.0 * b.s, 0.6 * b.s], [1.72 * b.s, 0.36 * b.s], [0.45 * b.s, 0.4 * b.s]]; for (const [hy, r0] of parts) { const r = r0 * (inp.touch ? 1.35 : 1); const c = new THREE.Vector3(b.x, (b.kind === 'drone' ? 0 : 0) + hy, b.z); const t = rayS(o, d, c, r); if (t !== null && t < bt) { bt = t; best = { b, head: hy > 1.5 * b.s && b.kind !== 'drone' }; } } }
  let civHit = null; for (const c of CIVS) { const t = rayS(o, d, new THREE.Vector3(c.x, 1.2, c.z), 0.45); if (t !== null && t < bt) { bt = t; civHit = c; best = null; } }
  const end = o.clone().addScaledVector(d, bt);
  // buildings stop shots
  if (city.blocked(o.x, o.z, end.x, end.z, Math.max(1.4, end.y)) && city.blocked(muzzle().x, muzzle().z, end.x, end.z, Math.max(1.4, end.y))) { best = null; civHit = null; }   // shots clear the low boardwalk walls, buildings stop them
  const mz = muzzle(); tracer(mz, end, w.col, w.id === 'beam' ? 0.09 : w.gun ? 0.022 : 0.045, w.id === 'beam' ? 0.2 : w.gun ? 0.05 : 0.08); if (NET.on) NET.send({ t: 'shot', a: [mz.x, mz.y, mz.z].map((v) => +v.toFixed(2)), b: [end.x, end.y, end.z].map((v) => +v.toFixed(2)), c: w.col });
  burst(end, w.paint ? ['#ff4fd8', '#22e6ff', '#ffd60a', '#7dff6a'][Math.floor(Math.random() * 4)] : w.col, w.paint ? 8 : 4, w.paint ? 0.1 : 0.06); if (w.paint) splat(end);
  if (best) hitBot(best.b, w.dmg * (best.head ? 1.6 : 1), best.head, 'you');
  if (civHit) { civHit.flee = 4; pl.score = Math.max(0, pl.score - 50); crime(1, 'Shot at a civilian', 'civ'); }
  if (!NET.on && mode !== 'match') { let ot = null, od = bt; for (const o of police.officers) { if (o.down > 0) continue; const t = rayS(o2, d2, new THREE.Vector3(o.x, 1.2, o.z), 0.5); if (t !== null && t < od) { od = t; ot = o; } } if (ot && !best && !city.blocked(pl.x, pl.z, ot.x, ot.z)) { police.knock(ot); burst(new THREE.Vector3(ot.x, 1.2, ot.z), '#2a6aff', 10, 0.1); crime(2, 'Took down an officer', 'cop' + Math.random()); } }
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
  for (const b of BOTS) if (b.alive) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < R) hitBot(b, w.dmg * (1 - d / R * 0.6), false, 'you'); }
  for (const c of CIVS) if (Math.hypot(c.x - p.x, c.z - p.z) < R) { c.flee = 4; crime(2, 'Explosion hurt civilians', 'boomciv'); }
  for (const o of police.officers) if (!(o.down > 0) && Math.hypot(o.x - p.x, o.z - p.z) < R) { police.knock(o); crime(2, 'Blew up an officer', 'boomcop' + Math.random()); }
  for (const c of [...traffic.cars, ...police.cars]) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < R + 1) { c.speed = 0; c.root.position.y = 0.3; setTimeout(() => (c.root.position.y = 0), 300); if (c.isCop) crime(2, 'Blew up a cop car', 'boomcar'); else crime(1, 'Blew up a car', 'boomcar2'); } }
  const dme = Math.hypot(pl.x - p.x, pl.z - p.z); if (dme < R * 0.7) hurt(40 * (1 - dme / (R * 0.7)));
}
function tickProj(dt) {
  for (let i = PROJ.length - 1; i >= 0; i--) { const P = PROJ[i]; P.t -= dt; if (P.kind === 'lob') P.v.y -= 16 * dt; P.m.position.addScaledVector(P.v, dt); const p = P.m.position;
    if (P.kind === 'rocket') { P.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), P.v.clone().normalize()); burst(p, '#bbbbbb', 1, 0.12); }
    if (P.kind === 'lob' && p.y < 0.3) { p.y = 0.3; P.v.y *= -0.45; P.v.x *= 0.6; P.v.z *= 0.6; }
    let boom = P.t <= 0 || (P.kind === 'rocket' && (p.y < 0.2 || city.blocked(p.x - P.v.x * dt, p.z - P.v.z * dt, p.x, p.z, p.y)));
    for (const b of BOTS) if (b.alive && Math.hypot(b.x - p.x, b.z - p.z) < 1.2 && Math.abs((b.kind === 'drone' ? b.y : 1) - p.y) < 1.6) boom = true;
    if (P.kind === 'lob' && city.blocked(p.x - P.v.x * dt, p.z - P.v.z * dt, p.x, p.z, p.y)) { P.v.x *= -0.5; P.v.z *= -0.5; }
    if (boom) { explode(p.clone(), P.w); scene.remove(P.m); PROJ.splice(i, 1); } }
}
const SPLATS = []; const splatGeo = new THREE.CircleGeometry(0.35, 12);
function splat(p) { const m = new THREE.Mesh(splatGeo, new THREE.MeshBasicMaterial({ color: ['#ff4fd8', '#22e6ff', '#ffd60a', '#7dff6a', '#ff7a3a'][Math.floor(Math.random() * 5)], transparent: true, opacity: 0.9, depthWrite: false })); m.position.set(p.x, Math.max(0.3, p.y), p.z); m.lookAt(camera.position); scene.add(m); SPLATS.push(m); if (SPLATS.length > 60) scene.remove(SPLATS.shift()); }
let flashL = null; function flashLight(p) { if (!flashL) { flashL = new THREE.PointLight('#ffcf7a', 0, 6); scene.add(flashL); } flashL.position.copy(p); flashL.intensity = 8; setTimeout(() => (flashL.intensity = 0), 40); }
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
    if (byId === NET.me) { if (!NET.on) { SAVE.cash += 10; save(); } pl.kills++; pl.streak++; const pts = (b.kind === 'brute' ? 250 : b.kind === 'drone' ? 150 : 100) + (head ? 50 : 0); pl.score += pts; feed(myName(), name + (head ? ' (HEADSHOT)' : ''), '#ffd60a'); if (pl.streak === 3) toast('3 STREAK!'); if (pl.streak === 6) toast('UNSTOPPABLE!'); }
    else feed(byName, name, '#22e6ff');
    const r = ((b.id * 9301 + 49297) % 233280) / 233280; drop(b.x, b.z, r < 0.45 ? 'ammo' : r < 0.65 ? 'snack' : r < 0.85 ? 'shield' : 'nade');
}
function reload() { const w = WEAPONS[pl.w]; if (pl.reload > 0 || pl.ammo[pl.w] === w.mag || pl.res[pl.w] <= 0) return; pl.reload = 1.1; sound('reload'); }
function throwNade() { if (custodyMode()) return; if (pl.nades <= 0) return; pl.nades--; const f = cam.forward(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: '#7dff6a', emissive: '#3aff2a', emissiveIntensity: 1 })); const p = muzzle(); m.position.copy(p); scene.add(m); NADES.push({ m, v: new THREE.Vector3(f.x * 16, 7 + Math.sin(cam.pitch) * -4, f.z * 16), t: 1.6 }); }
function eatSnack() { if (pl.snacks <= 0 || pl.hp >= 100) return; pl.snacks--; pl.hp = Math.min(100, pl.hp + 50); toast('+50 HP (snack break)'); sound('pick'); }
function hurt(dmg) { if (pl.dead) return; lastHurt = T; const s = Math.min(pl.sh, dmg); pl.sh -= s; pl.hp -= dmg - s; pl.streak = 0; if (pl.hp <= 0) { pl.hp = 0; pl.dead = true; if (NET.on) { toast('DOWN! Back in 5…', 4000); pl.score = Math.max(0, pl.score - 100); setTimeout(() => { if (state !== 'play') return; const sp = city.randomSidewalk(); Object.assign(pl, { x: sp.x, z: sp.z, hp: 100, sh: 50, dead: false }); toast('BACK IN'); }, 5000); } else if (mode !== 'match') roamDeath(); else setTimeout(() => endMatch(false), 900); } }

/* ---------- keys ---------- */
function onKey(c) {
  if (state === 'shop' && (c === 'Escape' || c === 'KeyE')) { shopExit(); return; }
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
  T += dt;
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
    const sp = police.stun > 0 ? 0 : SPEED[SAVE.char] * 0.027 * (pl.boost > 0 ? 1.25 : 1);   // Laser Tag move speed per fighter, no sprint: stick push = speed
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
  if (!DRV.car) cam.update(pl.x, pl.y, pl.z, dt, look, { dist: aiming() ? (WEAPONS[pl.w].zoom ? 1.6 : 2.8) : 4.4, side: 0.7, h: 1.55 });
  camera.fov = lerp(camera.fov, aiming() && WEAPONS[pl.w].zoom ? 30 : innerWidth < innerHeight ? 74 : 62, Math.min(1, dt * 10)); camera.updateProjectionMatrix();
  // ally AI: follows, shoots nearest bot in sight
  if (ally) ally.p.root.visible = !NET.on && !custodyMode();
  if (ally && !NET.on && !custodyMode()) {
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
  // traffic stops for you, your car, bots and the lot staff; honks when you stand in the road
  const obs = [{ x: pl.x, z: pl.z }, ...police.cars.map((c) => ({ x: c.x, z: c.z })), ...BOTS.filter((b) => b.alive && b.kind !== 'drone').map((b) => ({ x: b.x, z: b.z }))];
  for (const c of traffic.update(dt, DRV.car ? [] : obs)) audio.honk(Math.hypot(c.x - pl.x, c.z - pl.z));
  if (DRV.car) for (const c of traffic.cars) { const d = Math.hypot(c.x - DRV.car.x, c.z - DRV.car.z); if (d < 3.4) { const a = Math.atan2(DRV.car.x - c.x, DRV.car.z - c.z); DRV.car.x += Math.sin(a) * (3.4 - d); DRV.car.z += Math.cos(a) * (3.4 - d); if (Math.abs(DRV.car.speed) > 4) { audio.blip(90, 40, 0.25, 'sawtooth', 0.1); audio.honk(3); if (Math.abs(DRV.car.speed) > 9) crime(1, 'Reckless driving', 'reck'); } DRV.car.speed *= -0.3; } }
  { let cd = 1e9, cs = 0; for (const c of traffic.cars) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < cd) { cd = d; cs = c.speed; } }
    const beach = clamp(1 - (pl.x - (city.roadC(0) + city.B * 0.75)) / 50, 0, 1), crowd = CIVS.filter((q) => Math.hypot(q.x - pl.x, q.z - pl.z) < 18).length;
    const mvm = inp.move(); audio.update(dt, { carDist: cd, carSpeed: cs, beach, people: crowd, mySpeed: DRV.car ? Math.abs(DRV.car.speed) : 0, walking: !DRV.car && pl.ground && !pl.dead ? Math.hypot(mvm.x, mvm.y) : 0 }); }
  { const ev = police.update(dt, { x: pl.x, z: pl.z, inCar: !!DRV.car, car: DRV.car });
    audio.siren(ev.siren); if (ev.dmg && !pl.dead) hurt(ev.dmg); if (ev.tased) toast('TASED!', 700); if (ev.lost) { toast(police.stars ? 'Losing them…' : 'You lost the cops', 1400); if (!police.stars && severity() >= 2) issueWarrant('Fled from police'); } if (ev.busted) busted();
    const st = police.stars; $('stars').innerHTML = st ? '★'.repeat(st) + '<i>' + '★'.repeat(5 - st) + '</i>' : ''; $('stars').classList.toggle('flash', st > 0 && ev.seen); $('stars').classList.toggle('arrest', ev.arrest > 0.3); }
  chatter.update(dt, people(), pl, BOTS.some((b) => b.alive && Math.hypot(b.x - pl.x, b.z - pl.z) < 30) ? 'danger' : 'idle');
  follow(pl.x, pl.z);
  if (mode !== 'match') roamTick(dt);
  justiceTick(dt); if (custodyMode()) custodyHold(dt, inp.k.has('KeyE') || !!inp.btn.act);
  phoneTick(dt);
  map.draw(pl.x, pl.z, cam.yaw, [...(mode !== 'match' ? roamDots() : []), ...BOTS.filter((b) => b.alive).map((b) => ({ x: b.x, z: b.z, c: '#ff2a3a', r: 3 })), ...(NET.on ? [...NET.peers.values()].map((q) => ({ x: q.x, z: q.z, c: '#22e6ff', r: 4 })) : [{ x: ally.x, z: ally.z, c: '#22e6ff', r: 3 }]), ...DROPS.map((d) => ({ x: d.x, z: d.z, c: DROP_KIND[d.kind], r: 2 }))]);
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
  // BLOCK ARMS: the gun store. Racks of guns on the wall behind the glass, gunsmith at the counter
  { const L = lotAt(2, 1), cx = L.x0 + 30, z0 = L.z0 + 4;
    storefront(cx, z0, 28, 22, 9, '#3a3330', 'BLOCK ARMS', '#b5121b', { skin: 0, hair: 'fade', top: 'tank', topCol: '#2d3a2a', topCol2: '#b5121b', pants: '#2b2b26', cap: true, capCol: '#2d3a2a', chain: true }, 'GUNSMITH: BIG DEE', 'arms', 'arms');
    sign('GUNS · AMMO · ARMOR', cx, 5.3, z0 + 1.9, 15, '#b5121b', '#ffffff', Math.PI);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(14, 3, 0.2), new THREE.MeshStandardMaterial({ color: '#5a3a24', roughness: 0.8 })); rack.position.set(cx, 2.1, z0 + 4.4); scene.add(rack);
    WEAPONS.filter((w) => w.gun).forEach((w, k) => { const gm = makeGun(w.id); gm.rotation.set(0, Math.PI / 2, 0); gm.scale.setScalar(2.2); gm.position.set(cx - 6 + (k % 5) * 3, 1.4 + Math.floor(k / 5) * 1.3, z0 + 4.2); scene.add(gm); });
    for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), new THREE.MeshBasicMaterial({ map: textTex('◎', 128, 128, '#ffffff', '#b5121b', '900 120px sans-serif') })); t.position.set(cx + sx * 12.5, 2.2, z0 + 1.95); t.rotation.y = Math.PI; scene.add(t); }
    city.building(L.x0 + 30, L.z0 + 46, 50, 18, 13, ['#f6c27a', '#6ab0de', '#ffffff']); }
  // BLOCK PD station: pay off your wanted level, busted players are released here
  { const L = lotAt(3, 3); storefront(L.x0 + 30, L.z0 + 4, 30, 22, 11, '#d8dde6', 'BLOCK PD', '#1b2a4a', { skin: 3, hair: 'bun', hairCol: '#1d1410', body: 'female', top: 'jacket', topCol: '#1b2a4a', pants: '#1b2a4a', cap: true, capCol: '#1b2a4a', chain: false }, 'DESK: SGT. REYES', 'pd', 'pd');
    for (const sx of [-12, 12]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 8), new THREE.MeshStandardMaterial({ color: '#ccc' })); pole.position.set(L.x0 + 30 + sx, 4, L.z0 + 1); scene.add(pole); }
  }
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
  if (P.clerk) chatter.say(P.clerk.p, { gun: 'Welcome to the Zap Shack!', food: P.id === 'taco' ? 'Welcome to Taco Tower!' : P.id.startsWith('castle') ? 'Welcome to Maybe Castle!' : 'Welcome to Burger Blast!', cars: "Lookin' for a ride? I got you!", hq: 'Glad you came. We got work.', pd: police.stars ? 'Hands where I can see them.' : 'How can I help you?', arms: 'Welcome to Block Arms. Range is in the back.' }[P.kind] || 'Hey!');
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
  } else if (P.kind === 'court' || P.kind === 'booking') {
    h += courtPanel(P);
  } else if (P.kind === 'arms') {
    $('shopHi').textContent = 'Big Dee: "Best selection on the block. Look, but buy."';
    h += '<h4>GUNS</h4>';
    WEAPONS.forEach((w, i) => { if (!w.gun) return; const own = owned(i);
      h += `<div class="sr"><div><b>${w.icon} ${w.name}</b><small>${w.desc} · dmg ${w.dmg}${w.pellets ? 'x' + w.pellets : ''} · ${w.mag} rds${w.auto ? ' · auto' : ''}</small></div>${own ? `<button data-act="arm:${i}">${pl.w === i ? 'EQUIPPED' : 'EQUIP'}</button><button data-act="ammo:${i}">AMMO ${money(w.ammoP)}</button>` : `<button data-act="buyg:${i}">${money(w.price)}</button>`}</div>`; });
    h += '<h4>GEAR</h4>' + row('Body armor', 'Shield to 100 and +25 max for this life.', 250, 'armor') + row('Full ammo, every gun', 'Refills everything you own.', 300, 'ammoall');
  } else if (P.kind === 'pd') {
    $('shopHi').textContent = police.stars ? `Sgt. Reyes: "You've got ${police.stars} star${police.stars > 1 ? 's' : ''} on you. Pay up and we'll call it even."` : 'Sgt. Reyes: "Clean record today. Keep it that way."';
    h += row('Pay off your wanted level', `${police.stars} ★ · $100 per star`, 100 * police.stars, 'payfine', !police.stars, police.stars ? null : 'CLEAN');
    h += row('Wanted levels', '1-2 ★ officers tase and arrest you. 3+ ★ they shoot, more units and cop cars join. Lose them by staying out of sight.', 0, 'noop', true, 'INFO');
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
  if (SHOP && (SHOP.kind === 'court' || SHOP.kind === 'booking') && courtAct(a)) return;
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
  else if (a === 'payfine' && pay(100 * police.stars)) { police.clear(); toast('Wanted level cleared'); }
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
  if (custodyMode()) return false;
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
  if (sp > 7) for (const b of BOTS) if (b.alive && b.kind !== 'drone' && Math.hypot(b.x - c.x, b.z - c.z) < 2.3) { hitBot(b, 60 + sp * 3, false, 'you'); c.speed *= 0.7; }
  for (const q of CIVS) if (Math.hypot(q.x - c.x, q.z - c.z) < 1.8 && sp > 6) crime(1, 'Hit a pedestrian', 'ped');
  { const h = police.hitTest(c.x, c.z, 1.6); if (h && sp > 5) { if (h.kind === 'officer') police.knock(h.unit); crime(h.kind === 'officer' ? 2 : 1, h.kind === 'officer' ? 'Ran down an officer' : 'Rammed a cop car', 'ram'); } }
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
  if (SAVE.custody && !fromMatch) setTimeout(() => startCustody(SAVE.custody.kind, SAVE.custody.left), 100);
  toast(fromMatch ? 'Back on the block' : 'Welcome to the block. Shops, jobs and missions are on the map.', 2600);
}
function nearPlace() { let best = null, bd = 3.2; for (const P of PLACES) { const d = Math.hypot(P.x - pl.x, P.z - pl.z); if (d < bd) { bd = d; best = P; } } return best; }
function nearLotCar() { let best = null, bd = 3.6; for (const c of LOT_CARS) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < bd) { bd = d; best = c; } } return best; }
function interact() {
  if (custodyMode()) return false;
  if (state !== 'play' || mode === 'match') return false;
  if (DRV.car) return carToggle();
  const P = nearPlace(); if (P) { if (police.stars && P.kind !== 'pd') { toast('Not while the cops are on you'); return true; } openPlace(P); return true; }
  const lc = nearLotCar(); if (lc) { openPlace(PLACES.find((p) => p.id === 'motors'), lc.model); return true; }
  const q = chatter.nearest(people().filter((x) => !PLACES.some((P) => P.clerk === x)), pl, 2.8); if (q) { chatter.say(q.p, chatter.pick('talk')); q.p.root.rotation.y = Math.atan2(pl.x - q.x, pl.z - q.z); q.flee = 0; q.tx = q.x; q.tz = q.z; return true; }
  if (carToggle()) return true;
  return false;
}
function actLabel() {
  if (mode === 'jail' || mode === 'prison') { if (mode === 'jail') { const c = JUSTICE.jailCells[0]; if (!c.open && Math.hypot(pl.x - c.cx, pl.z - (c.cz - 2.5)) < 1.8) return 'HOLD: PICK LOCK'; if (inCell()) return 'HOLD: SLEEP (SERVE TIME)'; return ''; } if (JUSTICE.phase === 'yard' && Math.hypot(pl.x - JUSTICE.climb.x, pl.z - JUSTICE.climb.z) < 2.2) return 'HOLD: CLIMB THE WALL'; if (inCell()) return JUSTICE.phase === 'lockdown' ? 'HOLD: DIG TUNNEL' : 'HOLD: SLEEP (SERVE TIME)'; if (!JUSTICE.laundry && Math.hypot(pl.x - JUSTICE.laundryBin.x, pl.z - JUSTICE.laundryBin.z) < 2.5) return 'HOLD: LAUNDRY JOB'; return ''; }
  if (mode === 'match' || state !== 'play') return '';
  if (DRV.car) return 'GET OUT';
  const P = nearPlace(); if (P) return P.kind === 'court' ? (SAVE.pending.length || SAVE.warrant ? 'FACE THE JUDGE' : 'COURTHOUSE') : P.kind === 'cars' ? 'TALK TO RICK' : P.kind === 'hq' ? 'MISSIONS' : P.kind === 'arms' ? 'GUN STORE' : P.kind === 'pd' ? 'POLICE DESK' : 'SHOP';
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
  const j = jobTick(dt), m = missionTick(dt), goal = m || j;
  const tline = custodyMode() ? JUSTICE.status : goal ? goal.line : JUSTICE.status; $('task').style.display = tline ? 'block' : 'none'; if (tline) $('task').textContent = tline; $('task').classList.toggle('warn', !!SAVE.warrant || custodyMode()); ROAM_GOAL = goal;
  const lab = actLabel(); $('tAct').style.display = lab && inp.touch ? 'flex' : 'none'; $('tAct').textContent = lab; $('actK').style.display = lab && !inp.touch ? 'block' : 'none'; $('actK').textContent = 'E: ' + lab;
}
let ROAM_GOAL = null;
function busted() { arrest(); }
function roamDeath() { if (mode === 'jail' || mode === 'prison') { toast('Knocked out. Woke up in your cell.', 2200); setTimeout(() => { const c = mode === 'jail' ? JUSTICE.jailCells[0] : JUSTICE.prisonCells[0]; Object.assign(pl, { x: c.cx, z: c.cz + 0.5, hp: 100, dead: false }); }, 2000); return; }
  police.clear(); toast('KNOCKED OUT! -$50. Back at Block HQ', 2600); cash(-50); if (MISSION) { feed('Dez', 'Mission failed', '#ff5a5a'); endMission(false); } setTimeout(() => { const hq = PLACES.find((p) => p.id === 'hq'); Object.assign(pl, { x: hq.x, z: hq.z - 4, hp: 100, sh: 60, dead: false }); }, 2500); }
function roamDots() { const d = PLACES.map((P) => ({ x: P.x, z: P.z, c: P.kind === 'cars' ? '#ffd60a' : P.kind === 'gun' ? '#22c6ff' : P.kind === 'hq' ? '#e23a5a' : P.id.startsWith('castle') ? '#9b59ff' : P.kind === 'pd' ? '#2a6aff' : P.kind === 'arms' ? '#b5121b' : P.kind === 'court' ? '#d8c090' : '#ff9a3a', r: 5 })); if (JUSTICE.prison) d.push({ x: JUSTICE.prison.gx, z: JUSTICE.prison.z0 + 20, c: '#ff7a1a', r: 6 }); if (police.stars) for (const c of police.cars) d.push({ x: c.x, z: c.z, c: Math.sin(T * 12) > 0 ? '#ff2a3a' : '#2a6aff', r: 4 }); for (const o of police.officers) if (police.stars) d.push({ x: o.x, z: o.z, c: '#2a6aff', r: 3 }); if (ROAM_GOAL) d.push({ x: ROAM_GOAL.x, z: ROAM_GOAL.z, c: '#7dff6a', r: 7 }); if (DRV.mine && !DRV.car) d.push({ x: DRV.mine.x, z: DRV.mine.z, c: '#ffffff', r: 4 }); return d; }
$('shopX').onclick = shopExit;
function shopExit() { if (SHOP && SHOP.kind === 'booking') return courtAct('tocourt'); if (SHOP && SHOP.kind === 'court' && mode === 'court') { toast('Make your plea'); return; } closeShop(); }
inp.tap($('tAct'), () => interact()); inp.hold($('tAct'), 'act');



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
  { id: 'lee', name: 'Attorney Lee', av: 'L', col: '#2a6aff', line: 'Stars: $150 each. Warrants: $500.', act: () => { if (SAVE.warrant && !police.stars) { if (!pay(500)) return; SAVE.warrant = null; SAVE.pending = SAVE.pending.slice(-2); save(); toast('Attorney Lee got your warrant recalled ($500)'); return; } if (!police.stars) { phSay('Attorney Lee', "You're clean. Call me when you're not."); return; } if (!pay(150)) return; police.stars--; if (!police.stars) police.clear(); toast('Attorney Lee: one star gone'); } },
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
      <div class="pgrid">${app('jobs', '💼', 'Jobs', badge)}${app('missions', '🎯', 'Missions')}${app('calls', '📞', 'Calls')}${app('map', '🗺️', 'Map')}${app('garage', '🚗', 'Garage')}${app('bank', '💰', 'Bank')}${app('settings', '⚙️', 'Settings')}</div>`;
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
  if (mode === 'match' || NET.on || custodyMode()) return;
  PH.offerT -= dt; for (const o of PH.offers) o.ttl -= dt;
  const exp = PH.offers.filter((o) => o.ttl <= 0); if (exp.length) { PH.offers = PH.offers.filter((o) => o.ttl > 0); phNote(null); }
  if (PH.offerT <= 0) { PH.offerT = 35 + Math.random() * 20; if (!JOB && PH.offers.length < 2) { const o = randomOffer(); PH.offers.push(o); phNote(o); audio.blip(880, 1320, 0.12, 'sine', 0.06); audio.blip(1320, 1760, 0.12, 'sine', 0.05, 0.15); setTimeout(() => { if (PH.offers[0] !== o) return; $('phNote').classList.remove('on'); }, 9000); } }
  PH.drawT = (PH.drawT || 0) - dt; if (PH.drawT <= 0) { PH.drawT = PH.open ? 0.5 : 1; phDraw(); }
}
$('hPhone').onclick = (e) => { e.stopPropagation(); phToggle(); };
$('phHome').onclick = () => phApp('home'); $('phClose').onclick = () => phToggle(false);



/* =====================================================================================================
   JUSTICE: charges, booking, courthouse + judge, jail (BLOCK PD cells), Block State Prison, warrants, breakouts.
   - Every crime goes on your charge sheet (SAVE.pending). Getting BUSTED takes you to booking at BLOCK PD:
     post bail (court date in 4 min) / see the judge now / call Attorney Lee.
   - BLOCK COUNTY COURT: Judge Harmon. Plead guilty (lighter sentence) or not guilty (odds from the charges,
     better with a lawyer). Sentences: fine, community service, jail time at BLOCK PD, or Block State Prison.
   - Going on the run: get away after serious crimes, skip court, or escape custody = WARRANT. Cops who see you
     recognize you. Turn yourself in at the courthouse to clear it (or pay Attorney Lee).
   - Jail: pick the cell lock while the guard isn't looking. Prison: lockdown / yard schedule, posted rules,
     laundry job cuts time, dig a tunnel in your cell or climb the yard wall.
   ===================================================================================================== */
SAVE.pending = SAVE.pending || []; SAVE.warrant = SAVE.warrant || null; SAVE.court = SAVE.court || null; SAVE.custody = SAVE.custody || null; SAVE.priors = SAVE.priors || 0;
const severity = () => Math.min(15, SAVE.pending.reduce((a, c) => a + c.stars, 0));
const JUSTICE = { lawyer: false, cells: {}, prison: null, guardsJ: [], guardsP: [], inmates: [], digT: 0, pickT: 0, phase: 'yard', phaseT: 40, outside: 0, laundry: null, fast: false };
const JUMPSUIT = { top: 'tank', topCol: '#ff7a1a', topCol2: '#ffffff', pants: '#ff7a1a', shoes: '#f4f4f4', cap: false, chain: false };
const GUARD_LOOK = { skin: 2, hair: 'fade', top: 'jacket', topCol: '#6a6a5a', pants: '#3a3a30', shoes: '#111', cap: true, capCol: '#3a3a30', chain: false };

/* ---------- buildings ---------- */
const barMat = new THREE.MeshStandardMaterial({ color: '#6a6e76', metalness: 0.8, roughness: 0.35 });
function cellRow(x0, z0, n, w, d, faceZ = -1) {   // n cells side by side, doors face -z (faceZ -1)
  const cells = [], H = 3, wallM = new THREE.MeshStandardMaterial({ color: '#c9c4b8', roughness: 0.9 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(n * w, 0.2, d), new THREE.MeshStandardMaterial({ color: '#8a8a86' })); slab.position.set(x0 + n * w / 2, 0.35, z0 + d / 2); scene.add(slab);
  const back = new THREE.Mesh(new THREE.BoxGeometry(n * w, H, 0.3), wallM); back.position.set(x0 + n * w / 2, H / 2 + 0.3, z0 + d); back.castShadow = true; scene.add(back); city.solid(x0, z0 + d - 0.15, x0 + n * w, z0 + d + 0.15, H, 'bldg');
  const roof = new THREE.Mesh(new THREE.BoxGeometry(n * w + 0.4, 0.25, d + 0.4), wallM); roof.position.set(x0 + n * w / 2, H + 0.45, z0 + d / 2); scene.add(roof);
  for (let k = 0; k <= n; k++) { const sx = x0 + k * w, m = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, d), wallM); m.position.set(sx, H / 2 + 0.3, z0 + d / 2); m.castShadow = true; scene.add(m); city.solid(sx - 0.15, z0, sx + 0.15, z0 + d, H, 'bldg'); }
  for (let k = 0; k < n; k++) {
    const cx = x0 + k * w + w / 2, door = new THREE.Group();
    for (let b = 0; b < Math.floor(w / 0.32); b++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, H, 6), barMat); bar.position.set(x0 + k * w + 0.2 + b * 0.32, H / 2 + 0.3, z0); door.add(bar); }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), barMat); rail.position.set(cx, H * 0.55 + 0.3, z0); door.add(rail); scene.add(door);
    const solid = city.solid(x0 + k * w, z0 - 0.15, x0 + (k + 1) * w, z0 + 0.15, H, 'cell');
    const bunk = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.4, 0.9), new THREE.MeshStandardMaterial({ color: '#4a5a6a' })); bunk.position.set(cx, 0.65, z0 + d - 0.7); scene.add(bunk); city.solid(cx - w * 0.35, z0 + d - 1.15, cx + w * 0.35, z0 + d - 0.25, 0.9, 'wall');
    const toilet = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.45, 10), new THREE.MeshStandardMaterial({ color: '#e8e8e8' })); toilet.position.set(cx + w * 0.32, 0.6, z0 + 0.9); scene.add(toilet);
    cells.push({ cx, cz: z0 + d / 2, door, solid, open: false });
  }
  return cells;
}
function setDoor(c, open) { c.open = open; c.solid.h = open ? 0 : 3; c.door.position.x = open ? (c.cx > 0 ? 1 : -1) * 0 : 0; c.door.position.y = open ? 2.6 : 0; }
function buildJustice() {
  // BLOCK COUNTY COURT on block (2,2): columns, steps, pediment, Judge Harmon on the steps
  { const L = lotAt(2, 2), cx = L.x0 + 30, z0 = L.z0 + 6;
    const P = storefront(cx, z0, 32, 26, 13, '#ece6da', 'BLOCK COUNTY COURT', '#3a2a1a', { skin: 0, hair: 'fade', hairCol: '#d8d8d8', top: 'suit', topCol: '#0b0b0d', pants: '#0b0b0d', shoes: '#0b0b0d', chain: false, cap: false }, 'JUDGE HARMON', 'court', 'court');
    const stone = new THREE.MeshStandardMaterial({ color: '#efe9dd', roughness: 0.8 });
    for (let k = 0; k < 8; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 10, 16), stone); c.position.set(cx - 14 + k * 4, 5.3, z0 + 2.6); c.castShadow = true; scene.add(c); }
    for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(34 - k * 2, 0.3, 2.4 - k * 0.6), stone); st.position.set(cx, 0.4 + k * 0.3, z0 + 0.6 + k * 0.6); scene.add(st); }
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 34, 3), stone); ped.rotation.z = Math.PI / 2; ped.scale.set(1, 1, 3.2); ped.position.set(cx, 15.2, z0 + 3); scene.add(ped);
    const scale = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), new THREE.MeshBasicMaterial({ map: textTex('⚖', 256, 100, '#ece6da', '#3a2a1a', '900 84px serif') })); scale.position.set(cx, 15, z0 + 0.4); scale.rotation.y = Math.PI; scene.add(scale);
    city.building(L.x0 + 30, L.z0 + 48, 50, 16, 10, ['#d8d2c8', '#7cc4ec', '#fafafa']); JUSTICE.court = P; }
  // JAIL cells behind BLOCK PD (block 3,3)
  { const L = lotAt(3, 3), x0 = L.x0 + 18, z0 = L.z0 + 38;
    JUSTICE.jailCells = cellRow(x0, z0, 4, 6, 5);
    sign('BLOCK PD · HOLDING', x0 + 12, 4.4, z0 - 0.2, 12, '#1b2a4a', '#ffffff', Math.PI);
    JUSTICE.jailExit = { x: L.x0 + 4, z: L.z0 + 32 };
    const g = makePerson(Object.assign({}, GUARD_LOOK, { topCol: '#1b2a4a', pants: '#1b2a4a', capCol: '#1b2a4a' })); scene.add(g.root); const t = tagSprite('OFFICER DIAZ', '#1b2a4a', '#ffffff', 2); t.position.y = 2.25; g.root.add(t);
    JUSTICE.guardsJ.push({ p: g, x: x0, z: z0 - 2.2, x0, x1: x0 + 24, dir: 1, z: z0 - 2.2 }); }
  // BLOCK STATE PRISON on block (4,4)
  { const L = lotAt(4, 4), x0 = L.x0 + 2, z0 = L.z0 + 2, S = city.B - 4, H = 6, wallM = new THREE.MeshStandardMaterial({ color: '#9a9488', roughness: 0.95 });
    const yard = new THREE.Mesh(new THREE.BoxGeometry(S, 0.1, S), new THREE.MeshStandardMaterial({ color: '#b8ad98', roughness: 1 })); yard.position.set(x0 + S / 2, 0.3, z0 + S / 2); scene.add(yard);
    const wall = (ax, az, bx, bz) => { const w = Math.hypot(bx - ax, bz - az), m = new THREE.Mesh(new THREE.BoxGeometry(ax === bx ? 1 : w, H, az === bz ? 1 : w), wallM); m.position.set((ax + bx) / 2, H / 2 + 0.3, (az + bz) / 2); m.castShadow = true; scene.add(m); city.solid(Math.min(ax, bx) - 0.5, Math.min(az, bz) - 0.5, Math.max(ax, bx) + 0.5, Math.max(az, bz) + 0.5, H, 'bldg');
      const wire = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 6, 12), barMat); for (let k = 0; k < Math.floor(w / 1.2); k++) { const r = wire.clone(); const t = k / Math.floor(w / 1.2); r.position.set(ax + (bx - ax) * t, H + 0.65, az + (bz - az) * t); r.rotation.y = ax === bx ? 0 : Math.PI / 2; scene.add(r); } };
    const gx = x0 + S / 2; wall(x0, z0, gx - 4, z0); wall(gx + 4, z0, x0 + S, z0); wall(x0, z0 + S, x0 + S, z0 + S); wall(x0, z0, x0, z0 + S); wall(x0 + S, z0, x0 + S, z0 + S);
    const gate = new THREE.Group(); for (let b = 0; b < 24; b++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, H, 6), barMat); bar.position.set(gx - 4 + b / 3, H / 2 + 0.3, z0); gate.add(bar); } scene.add(gate);
    const gateSolid = city.solid(gx - 4, z0 - 0.4, gx + 4, z0 + 0.4, H, 'cell');
    sign('BLOCK STATE PRISON', gx, H + 2.2, z0 - 0.6, 18, '#3a3a30', '#ffffff', Math.PI);
    // towers at the corners with tower guards
    for (const [tx, tz] of [[x0, z0], [x0 + S, z0], [x0, z0 + S], [x0 + S, z0 + S]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 10, 2.4), wallM); leg.position.set(tx, 5.3, tz); scene.add(leg); const cab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 3.4), new THREE.MeshStandardMaterial({ color: '#6a6a5a' })); cab.position.set(tx, 11.4, tz); scene.add(cab); const g = makePerson(GUARD_LOOK); g.root.position.set(tx, 10.3, tz); scene.add(g.root); JUSTICE.guardsP.push({ p: g, x: tx, z: tz, tower: true }); }
    // cell block along the back wall (6 cells, yours is the first)
    JUSTICE.prisonCells = cellRow(x0 + 8, z0 + S - 9, 6, 6, 5);
    sign('CELL BLOCK C', x0 + 26, 4.4, z0 + S - 9.2, 10, '#3a3a30', '#ffffff', Math.PI);
    // laundry + rules board + hoop + benches
    const lau = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 7), new THREE.MeshStandardMaterial({ color: '#c9c4b8' })); lau.position.set(x0 + S - 7, 2.3, z0 + 16); scene.add(lau); city.solid(x0 + S - 12, z0 + 12.5, x0 + S - 2, z0 + 19.5, 4, 'bldg'); sign('LAUNDRY', x0 + S - 7, 4.8, z0 + 12.4, 6, '#3a3a30', '#ffffff', Math.PI);
    JUSTICE.laundryDoor = { x: x0 + S - 12.8, z: z0 + 16 }; JUSTICE.laundryBin = { x: x0 + 10, z: z0 + 30 };
    const bin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: '#2a5a9a' })); bin.position.set(JUSTICE.laundryBin.x, 0.85, JUSTICE.laundryBin.z); scene.add(bin);
    const rules = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.6), new THREE.MeshBasicMaterial({ map: rulesTex(), side: THREE.DoubleSide })); rules.position.set(x0 + 20, 2.6, z0 + 8); rules.rotation.y = Math.PI; scene.add(rules); const rp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2, 0.2), barMat); rp.position.set(x0 + 20, 1.2, z0 + 8.1); scene.add(rp);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 6, 16), new THREE.MeshStandardMaterial({ color: '#ff6a1a' })); hoop.rotation.x = Math.PI / 2; hoop.position.set(x0 + 30, 3.1, z0 + 24); scene.add(hoop); const bb = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.1), new THREE.MeshStandardMaterial({ color: '#ffffff' })); bb.position.set(x0 + 30, 3.6, z0 + 24.5); scene.add(bb);
    for (const [bx, bz] of [[x0 + 12, z0 + 20], [x0 + 40, z0 + 30]]) city.bench(bx, bz, 0);
    // the weak spot: a stack of crates by the left wall you can climb
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.4), new THREE.MeshStandardMaterial({ color: '#8a6a3a' })); crate.position.set(x0 + 1.4, 1.5, z0 + 30); scene.add(crate); JUSTICE.climb = { x: x0 + 2.5, z: z0 + 30, out: { x: x0 - 3, z: z0 + 30 } };
    JUSTICE.prison = { x0, z0, S, gate, gateSolid, gx, out: { x: gx, z: z0 - 6 }, tunnelOut: { x: x0 + 11, z: z0 + S + 4 } };
    for (let k = 0; k < 3; k++) { const g = makePerson(GUARD_LOOK); scene.add(g.root); const t = tagSprite('C.O. ' + ['MARSH', 'OKAFOR', 'BELL'][k], '#3a3a30', '#ffffff', 2); t.position.y = 2.25; g.root.add(t); JUSTICE.guardsP.push({ p: g, x: x0 + 10 + k * 12, z: z0 + 20, tx: x0 + 10, tz: z0 + 20 }); }
    for (let k = 0; k < 7; k++) { const p = makePerson(Object.assign({}, JUMPSUIT, { skin: k % 6, hair: ['fade', 'twists', 'bun', 'long', 'fade', 'ponytail', 'twists'][k], body: k % 3 === 2 ? 'female' : 'male' })); scene.add(p.root); JUSTICE.inmates.push({ p, x: x0 + 8 + k * 5, z: z0 + 25, tx: x0 + 8 + k * 5, tz: z0 + 25 }); }
  }
}
function rulesTex() { const c = document.createElement('canvas'); c.width = 512; c.height = 308; const g = c.getContext('2d'); g.fillStyle = '#f4f0e6'; g.fillRect(0, 0, 512, 308); g.fillStyle = '#3a3a30'; g.fillRect(0, 0, 512, 56); g.fillStyle = '#fff'; g.font = '900 36px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('PRISON RULES', 256, 42); g.fillStyle = '#1a1a1a'; g.font = '700 22px Poppins, sans-serif'; g.textAlign = 'left';
  ['1. LOCKDOWN = be in your cell.', '2. No fighting guards or inmates.', '3. Stay off the walls and fences.', '4. Work the laundry = less time.', '5. Break a rule = more time.'].forEach((t, i) => g.fillText(t, 22, 96 + i * 44)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/* ---------- charges, warrant ---------- */
function addCharge(why, stars) { SAVE.pending.push({ why, stars, t: Date.now() }); if (SAVE.pending.length > 20) SAVE.pending.shift(); save(); }
function issueWarrant(why) { if (!SAVE.warrant) toast(`⚠ WARRANT ISSUED: ${why}`, 2600); SAVE.warrant = { why, t: Date.now() }; save(); }
function chargeSheet() { const L = SAVE.pending.map((c) => `<li>${c.why} <b>${'★'.repeat(c.stars)}</b></li>`).join(''); return L ? `<ul class="charges">${L}</ul>` : '<p class="dim">No charges.</p>'; }

/* ---------- arrest + booking ---------- */
function arrest() {
  if (DRV.car) carToggle(); if (MISSION) endMission(false); if (JOB) endJob(); PH.offers = []; if (PH.open) phToggle(false);
  police.clear(); $('bigmsg').textContent = 'BUSTED'; $('bigmsg').classList.add('on'); setTimeout(() => $('bigmsg').classList.remove('on'), 2200);
  if (!SAVE.pending.length) addCharge('Resisting arrest', 1);
  setTimeout(() => openPlace({ id: 'booking', name: 'BOOKING · BLOCK PD', kind: 'booking' }), 1200);
}
function wearJumpsuit(on) { scene.remove(me.root); me = makePerson(on ? Object.assign({}, (LOOKS[SAVE.char].look || LOOKS.perci.look), JUMPSUIT, { hair: (LOOKS[SAVE.char].look || {}).hair }) : LOOKS[SAVE.char].look, { screenHead: !on && LOOKS[SAVE.char].screen }); scene.add(me.root); if (!on) swapGun(); }
function startCustody(kind, secs) {
  if (DRV.car) carToggle(); police.clear(); PH.offers = []; phNote(null); if (PH.open) phToggle(false); if (JOB) endJob(); if (MISSION) endMission(false); mode = kind; SAVE.custody = { kind, left: secs }; save(); JUSTICE.digT = 0; JUSTICE.pickT = 0; JUSTICE.laundry = null;
  wearJumpsuit(true); ally.p.root.visible = false;
  if (kind === 'jail') { const c = JUSTICE.jailCells[0]; setDoor(c, false); pl.x = c.cx; pl.z = c.cz + 0.5; toast(`JAIL: ${fmtT(secs)}. Wait it out, or pick the lock (E) when Officer Diaz isn't looking.`, 3600); }
  else { const c = JUSTICE.prisonCells[0]; JUSTICE.phase = 'lockdown'; JUSTICE.phaseT = 20; setDoor(c, false); JUSTICE.prisonCells.forEach((x) => setDoor(x, false)); pl.x = c.cx; pl.z = c.cz + 0.5; toast(`BLOCK STATE PRISON: ${fmtT(secs)}. Read the rules in the yard. Dig out (hold E in your cell) or do your time.`, 4200); }
  Object.assign(pl, { hp: 100, dead: false }); cam.init = false;
}
function release(how) {
  const was = mode; mode = 'roam'; SAVE.custody = null; save(); wearJumpsuit(false); ally.p.root.visible = true;
  if (how === 'served') { SAVE.pending = []; SAVE.warrant = null; save(); const out = was === 'prison' ? JUSTICE.prison.out : JUSTICE.jailExit; pl.x = out.x; pl.z = out.z; toast('Released. Time served. Clean record.', 2600); }
  JUSTICE.jailCells.forEach((c) => setDoor(c, false)); JUSTICE.prisonCells.forEach((c) => setDoor(c, false));
}
function escaped(kind) {
  mode = 'roam'; SAVE.custody = null; SAVE.priors++; addCharge(kind === 'prison' ? 'Prison break' : 'Escaped custody', kind === 'prison' ? 4 : 3); issueWarrant(kind === 'prison' ? 'Prison break' : 'Escaped custody'); save();
  police.crime(kind === 'prison' ? 4 : 3, kind === 'prison' ? 'PRISON BREAK!' : 'JAILBREAK!'); $('bigmsg').textContent = 'ESCAPED'; $('bigmsg').classList.add('on'); setTimeout(() => $('bigmsg').classList.remove('on'), 2000);
  wearJumpsuit(false); ally.p.root.visible = true;
}
const fmtT = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/* ---------- court ---------- */
function sentenceFor(S, guilty) { const k = guilty ? 0.6 : 1; if (S <= 2) return { kind: 'service', fine: 75 * S, secs: 0 }; if (S <= 5) return { kind: 'jail', fine: 60 * S, secs: Math.round(S * 15 * k) }; return { kind: 'prison', fine: 80 * S, secs: Math.round(Math.min(300, S * 22) * k) }; }
function trial(plea) {
  const S = severity() + (SAVE.warrant ? 1 : 0), odds = clamp(0.45 - S * 0.05 + (JUSTICE.lawyer ? 0.3 : 0) - SAVE.priors * 0.1, 0.05, 0.85);
  audio.blip(180, 90, 0.18, 'square', 0.12); setTimeout(() => audio.blip(180, 90, 0.18, 'square', 0.12), 260);
  if (plea === 'not' && Math.random() < odds) { SAVE.pending = []; SAVE.warrant = null; SAVE.court = null; JUSTICE.lawyer = false; save(); chatter.say(JUSTICE.court.clerk.p, 'Not guilty. You are free to go.'); toast('NOT GUILTY! Case dismissed.', 2600); closeShop(); if (mode === 'court') { mode = 'roam'; } return; }
  const sen = sentenceFor(S, plea === 'guilty'); JUSTICE.lawyer = false; SAVE.court = null; SAVE.warrant = null;
  cash(-Math.min(SAVE.cash, sen.fine)); chatter.say(JUSTICE.court.clerk.p, sen.kind === 'service' ? 'Guilty. Community service.' : sen.kind === 'jail' ? `Guilty. ${fmtT(sen.secs)} in county jail.` : `Guilty. ${fmtT(sen.secs)} in Block State Prison.`);
  closeShop(); mode = 'roam';
  if (sen.kind === 'service') { SAVE.pending = []; save(); startService(); toast(`GUILTY: fine ${money(sen.fine)} + community service (pick up 6 bags of trash)`, 3200); }
  else { SAVE.pending = []; save(); startCustody(sen.kind, sen.secs); }
}
function startService() { const bits = []; for (let k = 0; k < 6; k++) { const q = farSidewalk(JUSTICE.court, 20 + k * 10); const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.6 })); m.scale.y = 0.8; m.position.set(q.x, 0.6, q.z); scene.add(m); JOB_OBJ.push(m); bits.push({ m, x: q.x, z: q.z }); } JOB = { kind: 'scrap', bits, got: 0, service: true }; }

/* ---------- per frame ---------- */
function justiceTick(dt) {
  const custody = mode === 'jail' || mode === 'prison'; document.body.classList.toggle('custody', custody);
  // court date
  if (SAVE.court && !custody && Date.now() > SAVE.court.due) { SAVE.court = null; addCharge('Failure to appear in court', 2); issueWarrant('Failure to appear'); }
  // warrant: cops recognize you
  if (SAVE.warrant && !custody && !police.stars && mode !== 'match') for (const o of police.officers) { if (o.down > 0) continue; const d = Math.hypot(o.x - pl.x, o.z - pl.z); if (d < (DRV.car ? 10 : 18) && !city.blocked(o.x, o.z, pl.x, pl.z)) { police.crime(2, 'Officer recognized you: WARRANT'); chatter.say(o.p, 'Hey! You got a warrant!'); break; } }
  for (const g of JUSTICE.guardsJ) { g.x += g.dir * 1.3 * dt; if (g.x > g.x1) g.dir = -1; if (g.x < g.x0) g.dir = 1; g.p.root.position.set(g.x, 0.3, g.z); g.p.root.rotation.y = g.dir > 0 ? Math.PI / 2 : -Math.PI / 2; animPerson(g.p, 1.3, dt); }
  const P = JUSTICE.prison;
  for (const g of JUSTICE.guardsP) { if (g.tower) { g.p.root.rotation.y = Math.atan2(pl.x - g.x, pl.z - g.z); animPerson(g.p, 0, dt); continue; } if (Math.hypot(g.tx - g.x, g.tz - g.z) < 1) { g.tx = P.x0 + 6 + Math.random() * (P.S - 12); g.tz = P.z0 + 6 + Math.random() * (P.S - 18); } const a = Math.atan2(g.tx - g.x, g.tz - g.z); g.x += Math.sin(a) * 1.2 * dt; g.z += Math.cos(a) * 1.2 * dt; g.p.root.position.set(g.x, 0.3, g.z); g.p.root.rotation.y = a; animPerson(g.p, 1.2, dt); }
  for (const m of JUSTICE.inmates) { if (JUSTICE.phase === 'lockdown' && mode === 'prison') { m.p.root.visible = false; continue; } m.p.root.visible = true; if (Math.hypot(m.tx - m.x, m.tz - m.z) < 1) { m.tx = P.x0 + 6 + Math.random() * (P.S - 12); m.tz = P.z0 + 10 + Math.random() * (P.S - 24); } const a = Math.atan2(m.tx - m.x, m.tz - m.z); m.x += Math.sin(a) * 1 * dt; m.z += Math.cos(a) * 1 * dt; m.p.root.position.set(m.x, 0.3, m.z); m.p.root.rotation.y = a; animPerson(m.p, 1, dt); }
  if (!custody) { JUSTICE.status = SAVE.warrant ? `⚠ WARRANT · ${SAVE.warrant.why}` : SAVE.court ? `⚖ COURT DATE · ${fmtT(Math.max(0, (SAVE.court.due - Date.now()) / 1000))} · Block County Court` : ''; return; }
  // serving time (hold SERVE in your bunk to sleep it off 6x faster)
  const C = SAVE.custody, fast = JUSTICE.fast && inCell() ? 6 : 1; C.left -= dt * fast; if (Math.random() < dt) save();
  if (C.left <= 0) return release('served');
  if (mode === 'jail') {
    const c = JUSTICE.jailCells[0], g = JUSTICE.guardsJ[0], watching = Math.hypot(g.x - c.cx, g.z - c.cz) < 6;
    if (c.open) { if (Math.hypot(pl.x - c.cx, pl.z - c.cz) > 25) return escaped('jail'); if (watching && Math.hypot(g.x - pl.x, g.z - pl.z) < 5) { chatter.say(g.p, 'Back in your cell!'); C.left += 30; setDoor(c, false); pl.x = c.cx; pl.z = c.cz + 0.5; toast('Caught! +0:30', 1800); } }
    JUSTICE.status = `JAIL · ${fmtT(C.left)} left${c.open ? ' · DOOR OPEN, RUN!' : JUSTICE.pickT > 0 ? ` · picking lock ${Math.round(JUSTICE.pickT / 6 * 100)}%` : ' · hold E at the door to pick the lock · SERVE in bunk'}`;
  } else {
    JUSTICE.phaseT -= dt * fast; const cell = JUSTICE.prisonCells[0];
    if (JUSTICE.phaseT <= 0) { JUSTICE.phase = JUSTICE.phase === 'yard' ? 'lockdown' : 'yard'; JUSTICE.phaseT = JUSTICE.phase === 'yard' ? 40 : 25; audio.blip(660, 660, 0.6, 'square', 0.08); toast(JUSTICE.phase === 'yard' ? 'YARD TIME: doors open' : 'LOCKDOWN: back to your cell!', 2000); JUSTICE.prisonCells.forEach((x) => setDoor(x, JUSTICE.phase === 'yard')); JUSTICE.outside = 0; }
    const inside = pl.x > P.x0 && pl.x < P.x0 + P.S && pl.z > P.z0 && pl.z < P.z0 + P.S;
    if (!inside) return escaped('prison');
    if (JUSTICE.phase === 'lockdown' && !inCell()) { JUSTICE.outside += dt; if (JUSTICE.outside > 8) { JUSTICE.outside = 0; C.left += 30; toast('RULE BROKEN: out of cell at lockdown. +0:30', 2200); pl.x = cell.cx; pl.z = cell.cz + 0.5; setDoor(cell, false); } }
    if (JUSTICE.laundry) { const L = JUSTICE.laundry; const tgt = L.carrying ? JUSTICE.laundryDoor : JUSTICE.laundryBin; if (Math.hypot(tgt.x - pl.x, tgt.z - pl.z) < 2.2) { if (L.carrying) { L.n++; C.left = Math.max(1, C.left - 12); toast(`Laundry ${L.n}/4 · -0:12`); } L.carrying = !L.carrying; if (L.n >= 4) { JUSTICE.laundry = null; toast('Laundry shift done'); } } ROAM_GOAL = { line: '', x: tgt.x, z: tgt.z }; }
    JUSTICE.status = `PRISON · ${fmtT(C.left)} left · ${JUSTICE.phase === 'yard' ? 'YARD ' + fmtT(JUSTICE.phaseT) : 'LOCKDOWN ' + fmtT(JUSTICE.phaseT)}${JUSTICE.digT > 0 ? ` · tunnel ${Math.round(JUSTICE.digT / 20 * 100)}%` : ''}${JUSTICE.laundry ? ` · laundry ${JUSTICE.laundry.n}/4` : ''}`;
  }
}
function inCell() { const c = mode === 'jail' ? JUSTICE.jailCells[0] : JUSTICE.prisonCells[0]; return Math.abs(pl.x - c.cx) < 2.8 && pl.z > c.cz - 2.4 && pl.z < c.cz + 2.6; }
// hold-E actions in custody: pick lock (jail), dig tunnel (prison, lockdown, in cell), climb crates (yard)
function custodyHold(dt, holding) {
  if (!holding) { JUSTICE.fast = false; return; }
  if (mode === 'jail') { const c = JUSTICE.jailCells[0], g = JUSTICE.guardsJ[0]; if (c.open) return; if (Math.hypot(pl.x - c.cx, pl.z - (c.cz - 2.5)) < 1.8) { if (Math.hypot(g.x - c.cx, g.z - c.cz) < 6) { if (JUSTICE.pickT > 0) { chatter.say(g.p, 'What are you doing with that lock?'); SAVE.custody.left += 20; toast('Caught picking the lock! +0:20'); } JUSTICE.pickT = 0; return; } JUSTICE.pickT += dt; if (JUSTICE.pickT >= 6) { setDoor(c, true); audio.blip(1200, 600, 0.2, 'square', 0.08); toast('Lock picked! Get out the back before Diaz sees you', 2400); JUSTICE.pickT = 0; } } else if (inCell()) JUSTICE.fast = true; return; }
  if (mode === 'prison') {
    if (Math.hypot(pl.x - JUSTICE.climb.x, pl.z - JUSTICE.climb.z) < 2.2 && JUSTICE.phase === 'yard') { JUSTICE.climbT = (JUSTICE.climbT || 0) + dt; if (JUSTICE.climbT > 5) { JUSTICE.climbT = 0; pl.x = JUSTICE.climb.out.x; pl.z = JUSTICE.climb.out.z; toast('Over the wall!'); } return; }
    if (inCell()) { if (JUSTICE.phase === 'lockdown') { const near = JUSTICE.guardsP.some((g) => !g.tower && Math.hypot(g.x - pl.x, g.z - pl.z) < 6); if (near) { if (JUSTICE.digT > 2) { SAVE.custody.left += 30; toast('A guard heard you digging! Tunnel found. +0:30'); JUSTICE.digT = 0; } return; } JUSTICE.digT += dt; if (JUSTICE.digT >= 20) { JUSTICE.digT = 0; pl.x = JUSTICE.prison.tunnelOut.x; pl.z = JUSTICE.prison.tunnelOut.z; toast('Through the tunnel!', 1500); } } else JUSTICE.fast = true; return; }
    if (Math.hypot(pl.x - JUSTICE.laundryBin.x, pl.z - JUSTICE.laundryBin.z) < 2.5 && !JUSTICE.laundry) { JUSTICE.laundry = { n: 0, carrying: false }; toast('Laundry job: carry 4 bags to the laundry room (-0:12 each)'); }
  }
}
function courtPanel(P) {
  const custody = P.kind === 'booking', S = severity();
  $('shopHi').textContent = custody ? 'Sgt. Reyes: "You are under arrest. Here are your charges."' : SAVE.pending.length || SAVE.warrant ? 'Judge Harmon: "This court is in session. How do you plead?"' : 'Judge Harmon: "No case against you today. Stay out of trouble."';
  let h = `<h4>CHARGES ${S ? '· severity ' + S : ''}</h4>${chargeSheet()}${SAVE.warrant ? `<p class="warn">⚠ Warrant: ${SAVE.warrant.why}</p>` : ''}`;
  if (custody) { h += row('Post bail and leave', `Court date in 4:00 at Block County Court. Miss it = warrant.`, 150 + 100 * S, 'bail'); h += row('See the judge now', 'An officer takes you to court.', 0, 'tocourt', false, 'GO'); h += row('Call Attorney Lee', 'Better odds in court.', 300, 'hire', JUSTICE.lawyer, JUSTICE.lawyer ? 'HIRED' : null); }
  else if (S || SAVE.warrant) { const sen = sentenceFor(S + (SAVE.warrant ? 1 : 0), true), odds = clamp(0.45 - (S + (SAVE.warrant ? 1 : 0)) * 0.05 + (JUSTICE.lawyer ? 0.3 : 0) - SAVE.priors * 0.1, 0.05, 0.85);
    h += row('Hire Attorney Lee', '+30% odds of not guilty.', 300, 'hire', JUSTICE.lawyer, JUSTICE.lawyer ? 'HIRED' : null);
    h += row('Plead GUILTY', `Lighter sentence: ${sen.kind === 'service' ? 'community service' : sen.kind + ' ' + fmtT(sen.secs)} + ${money(sen.fine)} fine.`, 0, 'guilty', false, 'GUILTY');
    h += row('Plead NOT GUILTY', `Go to trial. ${Math.round(odds * 100)}% chance you walk. Lose = full sentence.`, 0, 'notguilty', false, 'TRIAL');
    if (mode !== 'court') h += row('Walk away', 'Leave with your warrant / court date.', 0, 'leave', false, 'LEAVE'); }
  return h;
}
function courtAct(a) {
  const S = severity();
  if (a === 'bail') { if (!pay(150 + 100 * S)) return true; SAVE.court = { due: Date.now() + 240000 }; save(); closeShop(); const pd = PLACES.find((p) => p.id === 'pd'); pl.x = pd.x; pl.z = pd.z - 3; toast('Bailed out. Court date in 4:00 at Block County Court.', 3000); return true; }
  if (a === 'tocourt') { closeShop(); mode = 'court'; pl.x = JUSTICE.court.x; pl.z = JUSTICE.court.z - 2; setTimeout(() => openPlace(JUSTICE.court), 900); toast('Escorted to Block County Court', 1500); return true; }
  if (a === 'hire') { if (pay(300)) { JUSTICE.lawyer = true; toast('Attorney Lee is on your case'); } return false; }
  if (a === 'guilty') { trial('guilty'); return true; }
  if (a === 'notguilty') { trial('not'); return true; }
  if (a === 'leave') { closeShop(); return true; }
  return false;
}

buildJustice();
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
  audio.start();
  const n = $('inName').value.trim().slice(0, 14); if (n) { SAVE.name = n; save(); }
  $('bOnline').textContent = 'CONNECTING…';
  try { if (!NET.on) await netJoin(); } catch (e) { $('bOnline').textContent = 'PLAY ONLINE (SQUAD)'; toast('Could not reach the lobby. Try again.'); return; }
  $('bOnline').textContent = 'PLAY ONLINE (SQUAD)';
  startMatch(); toast(NET.peers.size ? `Joined ${NET.peers.size} player${NET.peers.size > 1 ? 's' : ''}. Hold the block together!` : 'You are first in the squad. Friends join your match.', 2800);
}
$('bOnline').onclick = playOnline; $('inName').value = SAVE.name || '';
$('bPlay').onclick = () => { audio.start(); if (NET.on) netLeave(); enterRoam(false); };
$('bQuit').onclick = $('bMenu').onclick = () => { if (NET.on) netLeave(); if (DRV.car) carToggle(); endJob(); if (MISSION) endMission(false); mode = 'match'; document.body.classList.remove('roam'); state = 'title'; show('title'); };
$('bAgain').onclick = () => { if (NET.on) startMatch(); else enterRoam(true); };
addEventListener('pagehide', () => { if (NET.ch) try { NET.ch.untrack(); } catch (e) {} });
window.HTB = { __crime: crime, JUSTICE, arrest, startCustody, release, trial, courtAct, severity, get modeX() { return mode; },  __W: WEAPONS, __pick: pickWeapon, police, busted,  PH, phToggle, phApp, acceptOffer, randomOffer, startDefend, CONTACTS, __civs: CIVS, traffic, audio, chatter,  __truck: P_TRUCK, __hit: (b) => hitBot(b, 999, false, 'you'), __hurt: hurt, NET, enterRoam, interact, openPlace, shopAct, closeShop, PLACES, LOT_CARS, STAFF, DRV, get JOB() { return JOB; }, get MISSION() { return MISSION; }, get mode() { return mode; }, SAVE, carToggle,  pl, BOTS, CIVS, startMatch, get state() { return state; }, inp, cam, city, fire, nextWave, endMatch, update };
