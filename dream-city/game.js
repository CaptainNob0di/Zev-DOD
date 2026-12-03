/* DREAM CITY TAKEOVER (website game, desktop + phone browsers)
   Open-world multiplayer city. Make a crew, style your character, buy cars at Dream Motors and take over the city
   through citywide challenges: turf takeovers, street races, delivery rushes and Dream Coin hunts.
   Mature: police + wanted levels (cops shoot at 3+ stars), DREAM ARMS gun store, booking, courthouse + judge, jail, prison,
   warrants and breakouts (all from games/citykit/crimekit.js). A DBC-style phone runs jobs, challenges, calls, map, garage, bank and your record.
   One live lobby (Supabase Realtime presence + broadcast, channel dream-city-1, max 20). */
import { installCrime } from '../games/citykit/crimekit.js';
import { MenuLobby, LOBBY_CSS, lobbyTicker } from '../games/citykit/lobby.js';
import { buildDealership, CityAudio, Chatter, PreviewStage, styleEditor, CREATOR_CSS, THREE, makeRenderer, makeCity, makePerson, animPerson, makeCar, driveCar, CAR_MODELS, LOOK0, Input, ThirdCam, Minimap, injectCss, clamp, lerp, wrapA, textTex } from '../games/citykit/citykit.js';

const $ = (id) => document.getElementById(id);
const SK = 'dct_save_v1';
const SAVE = Object.assign({ name: '', crew: '', crewCol: '#ffd60a', cash: 500, cars: ['hatch'], car: 'hatch', carCol: {}, look: Object.assign({}, LOOK0, { top: 'jacket', topCol: '#2a6fd6', cap: true }), turf: {}, best: {}, coins: 0, done: 0 }, JSON.parse(localStorage.getItem(SK) || '{}'));
const save = () => localStorage.setItem(SK, JSON.stringify(SAVE));
injectCss(CREATOR_CSS); injectCss(LOBBY_CSS);

const { renderer, scene, camera, follow } = makeRenderer($('cv'));
/* ---------- the city: 7x7 blocks, beach on the west, Dream Motors lot, districts ---------- */
const DISTRICTS = [];
const DEALER = { x: 0, z: 0 }; const SELLERS = []; const SHOWCARS = [];
const audio = new CityAudio();
const chatter = new Chatter({
  greet: ['Welcome to Dream City!', 'Which crew you with?', 'Somebody just took Neon Square!', 'Dream Motors got a sale today.', 'Nice fit!', 'Seen any Dream Coins around?', 'Watch the traffic, it\'s wild today.', 'This city never sleeps.'],
  danger: ['Look out!'],
  talk: ['What\'s good?', 'Crews been fighting over Palm Heights all day.', 'I need a faster car for the street race.', 'Big Mike at Dream Motors will hook you up.', 'Delivery jobs pay pretty good, honestly.', 'The beach at sunset? Unreal.', 'Join a crew, it\'s more fun.', 'I found three coins by the bay this morning.'],
  convo: [['You see that race earlier?', 'Somebody hit every checkpoint!'], ['Which crew runs Bay Row?', 'Not sure. It keeps changing.'], ['Keisha sold me an SUV.', 'Big Mike sold me two!'], ['Beach later?', 'Bet.'], ['My car needs paint.', 'Garage got every color.']],
});
// reserved blocks: Dream Motors (3,3), DREAM ARMS gun store (2,2), Dream City PD + jail (4,2), courthouse (2,4), state prison (6,6)
const CRIME_BLOCKS = { arms: [2, 2], pd: [4, 2], court: [2, 4], prison: [6, 6] }, RESERVED = new Set(['3,3', ...Object.values(CRIME_BLOCKS).map((b) => b.join(','))]);
const city = makeCity(scene, { blocks: 7, block: 62, road: 16, seed: 23, special: (i, j, x0, z0, B, c) => {
  if (i === 3 && j === 3) { buildDealer(x0, z0, B, c); return true; }
  return RESERVED.has(i + ',' + j);
} });
// salespeople: Big Mike greets you at the showroom door, Keisha works the lot
function seller(look, x, z, yaw, name) { const p = makePerson(look); p.root.position.set(x, 0.33, z); p.root.rotation.y = yaw; scene.add(p.root); const t = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(name, 640, 96, '#120a1c', '#ffd60a', '800 40px Poppins, sans-serif') })); t.scale.set(3, 0.45, 1); t.position.y = 2.3; p.root.add(t); SELLERS.push({ p, x, z }); }
{ const D = DEALER.D, st = D.stalls;
  seller({ skin: 1, hair: 'fade', top: 'suit', topCol: '#2a2a40', pants: '#2a2a40', shoes: '#111', chain: true }, D.door.x - 3.5, D.door.z - 1, Math.PI, 'SALES: BIG MIKE');
  seller({ skin: 4, hair: 'ponytail', body: 'female', top: 'suit', topCol: '#4a2a6a', pants: '#4a2a6a', shoes: '#111', chain: false }, st[6].x + 2.2, st[6].z + 5.5, Math.PI, 'SALES: KEISHA'); }

function buildDealer(x0, z0, B, c) {
  // a real dealership: glass showroom with display cars, pylon sign, asphalt lot with striped stalls, lights, feather flags
  const D = buildDealership(scene, c, x0, z0, B, { name: 'DREAM MOTORS', tagline: 'NEW · CERTIFIED PRE-OWNED', accent: '#ffd60a' });
  const PAINTS = { hatch: ['#e23a5a', '#22c6ff', '#f2f2f2'], sedan: ['#2a6fd6', '#f2f2f2', '#2d2d34'], suv: ['#2d2d34', '#2a9d8f', '#c0c4cc'], muscle: ['#ffb300', '#e23a5a', '#111111'], sport: ['#9b59ff', '#ff78c8', '#f2f2f2'] };
  const models = Object.keys(CAR_MODELS);
  D.stalls.forEach((st, n) => { const k = models[n % 5], row = Math.floor(n / 5), car = makeCar(k, PAINTS[k][row]); car.root.position.set(st.x, 0.33, st.z); car.root.rotation.y = st.yaw; scene.add(car.root); c.solid(st.x - 1.1, st.z - 2.5, st.x + 1.1, st.z + 2.5, 1.5, 'car');
    if (row === 0) { const M = CAR_MODELS[k], tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(`${M.name} · ${M.price ? '$' + M.price.toLocaleString() : 'FREE STARTER'}`, 640, 96, '#ffffff', '#120a1c', '800 40px Poppins, sans-serif') })); tag.scale.set(3.4, 0.51, 1); tag.position.set(st.x, 2.6, st.z); scene.add(tag); } });
  D.display.forEach((d, k) => { const car = makeCar(k ? 'muscle' : 'sport', k ? '#e23a5a' : '#ffd60a'); car.root.position.set(d.x, 0.6, d.z); scene.add(car.root); SHOWCARS.push({ car, t: d.turntable, k }); });
  DEALER.x = D.door.x; DEALER.z = D.door.z - 2; DEALER.D = D;
}
// districts = every non-beach block; each has a capture ring at its centre
for (const L of city.lots) { if (L.i === 0 || RESERVED.has(L.i + ',' + L.j)) continue; DISTRICTS.push({ id: `${L.i}-${L.j}`, x: (L.x0 + L.x1) / 2, z: (L.z0 + L.z1) / 2, L, name: districtName(L.i, L.j) }); }
function districtName(i, j) { const A = ['Bay', 'Palm', 'Neon', 'Coral', 'Sunset', 'Harbor', 'Ocean'], B = ['Row', 'Heights', 'Park', 'Square', 'Flats', 'Point', 'Yard']; return A[(i * 3 + j) % 7] + ' ' + B[(i + j * 5) % 7]; }
// the capture spot: a plaza-like ring at a street corner of the block (always reachable on foot or by car)
for (const d of DISTRICTS) { d.x = d.L.x0 + 4; d.z = d.L.z0 + 4; const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.8, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(d.x, 0.3, d.z); scene.add(ring); const flag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4, 0.12), new THREE.MeshStandardMaterial({ color: '#333' })); flag.position.set(d.x, 2.3, d.z); scene.add(flag); const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshStandardMaterial({ color: '#888', side: THREE.DoubleSide })); cloth.position.set(d.x + 0.9, 3.7, d.z); scene.add(cloth); d.ring = ring; d.cloth = cloth; }

/* ---------- player ---------- */
const cam = new ThirdCam(camera, city), inp = new Input($('cv'), { onKey, dragLook: true, fire: true, aimLabel: 'LOOK' }); inp.keyTurn = true; inp.qTurn = inp.eTurn = false;
const map = new Minimap($('map'), city, 0.55);
let me = makePerson(SAVE.look); scene.add(me.root);
const pl = { x: city.roadC(1) + 4 + Math.random() * 6, z: city.roadC(2) + 10 + Math.random() * 30, y: 0, vy: 0, yaw: 0, ground: true, car: null };
let myCar = null, state = 'title', T = 0;
function rebuildMe() { scene.remove(me.root); me = makePerson(SAVE.look); scene.add(me.root); netLook(); if (typeof ck !== 'undefined') ck.holdGun(); }
function spawnMyCar(near = true) {
  if (myCar) scene.remove(myCar.root);
  myCar = makeCar(SAVE.car, SAVE.carCol[SAVE.car]); scene.add(myCar.root);
  const p = near ? nearestRoad(pl.x, pl.z) : { x: pl.x, z: pl.z }; myCar.x = p.x; myCar.z = p.z; myCar.yaw = p.yaw || 0; driveCar(myCar, { gas: 0, brake: 0, steer: 0 }, 0.001, city);
}
function nearestRoad(x, z) { let best = null, bd = 1e9; for (const rx of city.roadsX) { const d = Math.abs(x - rx); if (d < bd) { bd = d; best = { x: rx + 3.5, z, yaw: 0 }; } } for (const rz of city.roadsZ) { const d = Math.abs(z - rz); if (d < bd) { bd = d; best = { x, z: rz + 3.5, yaw: Math.PI / 2 }; } } return best; }
function enterExit() {
  if (pl.car) { pl.car = null; me.root.visible = true; const s = Math.cos(myCar.yaw), c = Math.sin(myCar.yaw); pl.x = myCar.x - s * 2.2; pl.z = myCar.z + c * 2.2; const p = { x: pl.x, z: pl.z }; city.collide(p, 0.4); pl.x = p.x; pl.z = p.z; toast('On foot'); return; }
  if (myCar && Math.hypot(myCar.x - pl.x, myCar.z - pl.z) < 4.5) { pl.car = myCar; me.root.visible = false; toast(CAR_MODELS[SAVE.car].name); return; }
  // whistle your car over
  spawnMyCar(true); toast('Your ' + CAR_MODELS[SAVE.car].name + ' pulled up');
}

/* ---------- traffic + pedestrians ---------- */
const TRAFFIC = [], PEDS = [];
const NPC_COLS = ['#e23a5a', '#2a6fd6', '#f2f2f2', '#1c1c22', '#ffb300', '#2a9d8f', '#9b59ff', '#c0c4cc'];
for (let i = 0; i < 16; i++) { const m = Object.keys(CAR_MODELS)[i % 5], c = makeCar(m, NPC_COLS[i % NPC_COLS.length]); const alongX = i % 2 === 0, lane = (i % 4 < 2 ? 1 : -1); const road = (alongX ? city.roadsZ : city.roadsX)[1 + (i * 3) % (city.N - 1)]; c.alongX = alongX; c.dir = lane; c.lane = road + lane * 3.5 * (alongX ? -1 : 1); c.s = city.roadC(0) + 20 + ((i * 97) % (city.SIZE - 40)); c.v = 9 + (i % 4) * 2; scene.add(c.root); TRAFFIC.push(c); }
const PED_LOOKS = [{ hair: 'long', hairCol: '#b0302a', top: 'tank', topCol: '#9b59ff', topCol2: '#fff', pants: '#e8a0c8', skin: 4, cap: false, chain: false }, { hair: 'fade', top: 'jacket', topCol: '#2a9d8f', pants: '#222', skin: 0, cap: true, capCol: '#ffb300', chain: false }, { hair: 'bun', hairCol: '#2a1a10', top: 'tank', topCol: '#f2d45a', topCol2: '#333', pants: '#1c1c22', skin: 2, cap: false, chain: true }, { hair: 'long', hairCol: '#e8d070', top: 'tank', topCol: '#ffffff', topCol2: '#e23a5a', pants: '#3a5a9a', skin: 5, cap: false, chain: false }, { hair: 'twists', hl: '#ff78c8', top: 'jacket', topCol: '#111', pants: '#3a2a20', skin: 1, cap: false, chain: true }];
for (let i = 0; i < 34; i++) { const p = makePerson(PED_LOOKS[i % PED_LOOKS.length]); const s = city.randomSidewalk(); scene.add(p.root); PEDS.push({ p, x: s.x, z: s.z, tx: s.x, tz: s.z, sp: 1.2 + Math.random() * 0.5, hop: 0 }); }

/* ---------- crime kit: police, DREAM ARMS, court, jail, prison ---------- */
const lotAt = (i, j) => city.lots.find((l) => l.i === i && l.j === j);
const ck = installCrime({ scene, city, camera, cam, inp, audio, chatter, SAVE, save, toast, pl, paintCash: () => paintCash(),
  me: () => me, wear: (suit) => { scene.remove(me.root); me = makePerson(suit ? Object.assign({}, SAVE.look, suit, { hair: SAVE.look.hair, hairCol: SAVE.look.hairCol, body: SAVE.look.body }) : SAVE.look); scene.add(me.root); },
  inCar: () => !!pl.car, car: () => myCar, exitCar: () => { if (pl.car) enterExit(); }, peds: () => PEDS, traffic: () => TRAFFIC,
  blocks: { arms: lotAt(...CRIME_BLOCKS.arms), pd: lotAt(...CRIME_BLOCKS.pd), court: lotAt(...CRIME_BLOCKS.court), prison: lotAt(...CRIME_BLOCKS.prison) },
  names: { arms: 'DREAM ARMS', pd: 'DREAM CITY PD', court: 'DREAM CITY COURT', prison: 'DREAM STATE PRISON', city: 'Dream City' },
  spawn: () => ({ x: DEALER.x + 6, z: DEALER.z - 4 }), moved: () => { cam.init = false; }, onArrest: () => { clearCh(); phToggle(false); PH.offers = []; phNote(null); }, playing: () => state === 'play' });

/* ---------- Dream Coins ---------- */
const COINS = []; const coinGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.12, 20), coinMat = new THREE.MeshStandardMaterial({ color: '#ffd60a', metalness: 0.9, roughness: 0.25, emissive: '#7a5a00', emissiveIntensity: 0.4 });
function scatterCoins(n = 40) { COINS.forEach((c) => scene.remove(c.m)); COINS.length = 0; for (let i = 0; i < n; i++) { const p = i % 3 ? city.randomSidewalk() : city.randomRoadPoint(); const m = new THREE.Mesh(coinGeo, coinMat); m.rotation.x = Math.PI / 2; m.position.set(p.x, 1.1, p.z); scene.add(m); COINS.push({ m, x: p.x, z: p.z }); } }
scatterCoins();

/* ---------- challenges ---------- */
let CH = null;   // active challenge
const ringGeo = new THREE.TorusGeometry(4, 0.35, 8, 32);
function clearCh() { if (CH && CH.objs) CH.objs.forEach((o) => scene.remove(o)); CH = null; $('chHud').classList.remove('on'); }
function startRace() {
  clearCh(); const pts = []; let p = { x: pl.x, z: pl.z };
  for (let k = 0; k < 8; k++) { let q, tries = 0; do { q = city.randomRoadPoint(); tries++; } while (tries < 40 && (Math.hypot(q.x - p.x, q.z - p.z) < 70 || Math.hypot(q.x - p.x, q.z - p.z) > 170)); pts.push(q); p = q; }
  const objs = pts.map((q, k) => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: k === pts.length - 1 ? '#7dff6a' : '#ffd60a' })); m.position.set(q.x, 4, q.z); m.visible = k === 0; scene.add(m); return m; });
  CH = { kind: 'race', name: 'STREET RACE', pts, i: 0, t: 0, objs, pay: 400 }; showCh(); toast('STREET RACE: hit 8 checkpoints!'); if (!pl.car) enterExit();
}
function startDelivery() {
  clearCh(); const from = city.randomSidewalk(), to = (() => { let q; do q = city.randomSidewalk(); while (Math.hypot(q.x - from.x, q.z - from.z) < 180); return q; })();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), new THREE.MeshStandardMaterial({ color: '#c8935a' })); box.position.set(from.x, 0.6, from.z); scene.add(box);
  const goal = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.2, 24), new THREE.MeshBasicMaterial({ color: '#22e6ff', transparent: true, opacity: 0.6 })); goal.position.set(to.x, 0.35, to.z); goal.visible = false; scene.add(goal);
  CH = { kind: 'delivery', name: 'DELIVERY RUSH', from, to, have: false, t: 0, limit: 75, objs: [box, goal], box, goal, pay: 300 }; showCh(); toast('DELIVERY RUSH: grab the box, beat the clock');
}
function startHunt() { clearCh(); scatterCoins(30); CH = { kind: 'hunt', name: 'COIN HUNT', got: 0, need: 12, t: 0, limit: 120, objs: [], pay: 250 }; showCh(); toast('COIN HUNT: 12 Dream Coins in 2:00'); }
function startTakeover() { clearCh(); const free = DISTRICTS.filter((d) => turfOwner(d.id) !== myCrew()); const d = free.sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0] || DISTRICTS[0]; CH = { kind: 'takeover', name: 'TURF TAKEOVER', d, hold: 0, t: 0, objs: [], pay: 200 }; showCh(); toast('TAKEOVER: hold the ring in ' + d.name); }
function showCh() { $('chHud').classList.add('on'); }
function finishCh(ok, msg) { const pay = ok ? CH.pay : 0; if (CH.rider) { const r = CH.rider; r.root.visible = true; setTimeout(() => scene.remove(r.root), 4000); CH.rider = null; } if (ok) { SAVE.cash += pay; SAVE.done++; SAVE.stats.earned += pay; SAVE.stats[CH.job ? 'jobs' : 'challenges']++; save(); } toast(ok ? `${msg || CH.name + ' DONE'} +$${pay}` : msg || 'CHALLENGE FAILED', 2400); clearCh(); paintCash(); }
function updateCh(dt) {
  if (!CH) return; CH.t += dt; let line = '';
  if (CH.kind === 'race') { const q = CH.pts[CH.i]; CH.objs[CH.i].rotation.y += dt; const d = Math.hypot(q.x - (pl.car ? myCar.x : pl.x), q.z - (pl.car ? myCar.z : pl.z)); if (d < 6) { CH.objs[CH.i].visible = false; CH.i++; beep(880); if (CH.i >= CH.pts.length) { const t = CH.t; const best = SAVE.best.race; if (!best || t < best) SAVE.best.race = t; CH.pay = 400 + Math.max(0, Math.round((120 - t) * 5)); finishCh(true, `RACE ${t.toFixed(1)}s`); return; } CH.objs[CH.i].visible = true; } line = `CHECKPOINT ${CH.i + 1}/8 · ${CH.t.toFixed(1)}s · ${Math.round(d)}m`; target = q; }
  else if (CH.kind === 'delivery') { const left = CH.limit - CH.t; if (left <= 0) return finishCh(false, 'TOO SLOW!'); const px = pl.car ? myCar.x : pl.x, pz = pl.car ? myCar.z : pl.z;
    if (!CH.have) { CH.box.rotation.y += dt; target = CH.from; if (Math.hypot(CH.from.x - px, CH.from.z - pz) < 3) { CH.have = true; CH.box.visible = false; CH.goal.visible = true; beep(660); toast('Got it! Deliver to the blue spot'); } }
    else { target = CH.to; if (Math.hypot(CH.to.x - px, CH.to.z - pz) < 3.2) { CH.pay = 300 + Math.round(left * 4); return finishCh(true, 'DELIVERED'); } }
    line = `${CH.have ? 'DELIVER IT' : 'PICK UP THE BOX'} · ${Math.ceil(left)}s · ${Math.round(Math.hypot(target.x - px, target.z - pz))}m`; }
  else if (CH.kind === 'hunt') { const left = CH.limit - CH.t; if (left <= 0) return finishCh(CH.got >= CH.need / 2, CH.got >= CH.need / 2 ? `${CH.got} COINS` : 'TIME UP'); line = `COINS ${CH.got}/${CH.need} · ${Math.ceil(left)}s`; let n = null, nd = 1e9; for (const c of COINS) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < nd) { nd = d; n = c; } } target = n; }
  else if (CH.kind === 'taxi') { const px = pl.car ? myCar.x : pl.x, pz = pl.car ? myCar.z : pl.z;
    if (!CH.got) { target = CH.at; if (Math.hypot(CH.at.x - px, CH.at.z - pz) < 4) { CH.got = true; CH.t = 0; chatter.say(CH.rider, 'Thanks! Step on it!'); beep(660); } line = `PICK UP YOUR RIDER · ${Math.round(Math.hypot(CH.at.x - px, CH.at.z - pz))}m`; }
    else { target = CH.to; const r = CH.rider; r.root.visible = !pl.car; if (!pl.car) { r.root.position.set(pl.x - Math.sin(pl.yaw) * 1.6, 0.25, pl.z - Math.cos(pl.yaw) * 1.6); r.root.rotation.y = pl.yaw; animPerson(r, 3, dt); }
      const tip = Math.max(0, Math.round(70 - CH.t)), d = Math.hypot(CH.to.x - px, CH.to.z - pz);
      if (d < 5) { r.root.position.set(CH.to.x, 0.25, CH.to.z); chatter.say(r, tip > 25 ? 'Fastest ride in Dream City!' : 'Thanks!'); CH.pay = 120 + tip; return finishCh(true, tip ? `FARE + $${tip} TIP` : 'FARE PAID'); }
      line = `DROP OFF · ${Math.round(d)}m · tip $${tip}`; } }
  else if (CH.kind === 'takeover') { const d = CH.d; target = d; const px = pl.car ? myCar.x : pl.x, pz = pl.car ? myCar.z : pl.z, inside = Math.hypot(d.x - px, d.z - pz) < 3.8 && !pl.car;
    if (inside) { CH.hold += dt; if (CH.hold >= 8) { claim(d.id, myCrew(), SAVE.crewCol, true); return finishCh(true, d.name.toUpperCase() + ' IS YOURS'); } } else CH.hold = Math.max(0, CH.hold - dt * 0.5);
    line = inside ? `HOLDING ${d.name.toUpperCase()} ${Math.ceil(8 - CH.hold)}s` : `GO TO ${d.name.toUpperCase()} (on foot) · ${Math.round(Math.hypot(d.x - px, d.z - pz))}m`; }
  $('chName').textContent = CH.name; $('chLine').textContent = line;
}
let target = null;

/* ---------- turf ---------- */
const TURF = Object.assign({}, SAVE.turf);   // id -> {crew,col,t}
function myCrew() { return SAVE.crew || 'SOLO-' + (SAVE.name || 'RIDER'); }
function turfOwner(id) { return TURF[id] && TURF[id].crew; }
function claim(id, crew, col, mine) { TURF[id] = { crew, col, t: Date.now() }; if (mine) { SAVE.turf = TURF; save(); netSend({ t: 'turf', id, crew, col }); feed(`${SAVE.name || 'You'} took ${DISTRICTS.find((d) => d.id === id).name}`); } paintTurf(); }
function paintTurf() { for (const d of DISTRICTS) { const o = TURF[d.id]; d.cloth.material.color.set(o ? o.col : '#888888'); d.ring.material.color.set(o ? o.col : '#ffffff'); } boardView(); }
function boardView() { const n = {}; for (const id in TURF) { const c = TURF[id].crew; n[c] = n[c] || { n: 0, col: TURF[id].col }; n[c].n++; } const rows = Object.entries(n).sort((a, b) => b[1].n - a[1].n).slice(0, 5); $('board').innerHTML = rows.length ? rows.map(([c, v]) => `<div><i style="background:${v.col}"></i>${c.replace(/^SOLO-/, '')}<b>${v.n}</b></div>`).join('') : '<div>No turf taken yet</div>'; }

/* ---------- multiplayer lobby (Supabase Realtime) ---------- */
const SB_URL = 'https://gfxtobocpqagikouxqmp.supabase.co', SB_KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev', LOBBY = 'dream-city-1', MAX = 20;
const meId = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random())).slice(0, 12);
let ch = null, sb = null; const OTHERS = new Map();
async function netJoin() {
  try {
    if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    sb = sb || window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 20 } } });
    lobbyUnpeek(); ch = sb.channel(LOBBY, { config: { broadcast: { self: false, ack: false }, presence: { key: meId } } });
    ch.on('presence', { event: 'sync' }, netSync);
    ch.on('broadcast', { event: 'm' }, ({ payload }) => netMsg(payload));
    ch.subscribe(async (st) => { if (st === 'SUBSCRIBED') { await ch.track(meta()); $('net').textContent = 'LIVE LOBBY'; netSend({ t: 'hello' }); } });
  } catch (e) { $('net').textContent = 'OFFLINE'; }
}
function meta() { return { name: SAVE.name || 'Rider', crew: myCrew(), col: SAVE.crewCol, look: SAVE.look, car: SAVE.car, carCol: SAVE.carCol[SAVE.car] || null, at: Date.now() }; }
function netLook() { if (ch) try { Promise.resolve(ch.track(meta())).catch(() => {}); } catch (e) {} }
function netSend(m) { if (ch) try { Promise.resolve(ch.send({ type: 'broadcast', event: 'm', payload: Object.assign({ from: meId }, m) })).catch(() => {}); } catch (e) {} }
function netSync() {
  const st = ch.presenceState(); const all = Object.entries(st).map(([k, v]) => [k, v[0]]).sort((a, b) => a[1].at - b[1].at).slice(0, MAX); const keep = new Set();
  for (const [id, m] of all) { if (id === meId) continue; keep.add(id); let o = OTHERS.get(id); const key = JSON.stringify([m.look, m.car, m.carCol]);
    if (!o || o.key !== key) { if (o) { scene.remove(o.p.root); scene.remove(o.c.root); } o = Object.assign(o || { x: 0, z: 0, yaw: 0, sp: 0, inCar: false }, { key, p: makePerson(m.look), c: makeCar(m.car, m.carCol) }); const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(`${m.name} · ${String(m.crew).replace(/^SOLO-/, '')}`, 512, 80, m.col, '#120a1c', '800 36px Poppins, sans-serif'), depthTest: false })); tag.scale.set(2.4, 0.38, 1); tag.position.y = 2.5; o.p.root.add(tag); const tag2 = tag.clone(); tag2.position.y = 3; o.c.root.add(tag2); scene.add(o.p.root); scene.add(o.c.root); o.c.root.visible = false; OTHERS.set(id, o); }
    o.meta = m; }
  for (const [id, o] of OTHERS) if (!keep.has(id)) { scene.remove(o.p.root); scene.remove(o.c.root); OTHERS.delete(id); }
  $('players').textContent = `${all.length}/${MAX} IN CITY`; crewView();
}
function netMsg(m) {
  if (m.t === 'pos') { const o = OTHERS.get(m.from); if (!o) return; o.tx = m.x; o.tz = m.z; o.tyaw = m.yaw; o.sp = m.sp; o.inCar = m.car; if (o.x === 0 && o.z === 0) { o.x = m.x; o.z = m.z; } }
  else if (m.t === 'turf') { claim(m.id, m.crew, m.col, false); feed(`${m.crew.replace(/^SOLO-/, '')} took ${DISTRICTS.find((d) => d.id === m.id)?.name || 'a district'}`); }
  else if (m.t === 'hello') netSend({ t: 'turfs', all: TURF });
  else if (m.t === 'turfs') { for (const id in m.all) if (!TURF[id] || TURF[id].t < m.all[id].t) TURF[id] = m.all[id]; paintTurf(); }
  else if (m.t === 'chat') feed(`${m.name}: ${m.text}`);
}
function crewView() { const mates = [...OTHERS.values()].filter((o) => o.meta && o.meta.crew === myCrew()); $('crewList').innerHTML = `<div class="crewHead" style="border-color:${SAVE.crewCol}">${myCrew().replace(/^SOLO-/, 'Solo: ')}</div>` + (mates.length ? mates.map((o) => `<div>● ${o.meta.name}</div>`).join('') : '<div class="dim">No crewmates online. Share your crew name so friends can join it.</div>') + `<div class="dim" style="margin-top:8px">Everyone in the city: ${[...OTHERS.values()].map((o) => o.meta.name).join(', ') || 'just you right now'}</div>`; }
let netT = 0;
function netTick(dt) { netT += dt; if (netT > 0.12 && ch) { netT = 0; const s = pl.car ? myCar : pl; netSend({ t: 'pos', x: +s.x.toFixed(2), z: +s.z.toFixed(2), yaw: +(pl.car ? myCar.yaw : pl.yaw).toFixed(2), sp: +(pl.car ? myCar.speed : pl.sp || 0).toFixed(1), car: !!pl.car }); }
  for (const o of OTHERS.values()) { if (o.tx === undefined) continue; const k = 1 - Math.exp(-dt * 8); o.x = lerp(o.x, o.tx, k); o.z = lerp(o.z, o.tz, k); o.yaw += wrapA(o.tyaw - o.yaw) * k;
    o.p.root.visible = !o.inCar; o.c.root.visible = o.inCar;
    if (o.inCar) { o.c.x = o.x; o.c.z = o.z; o.c.yaw = o.yaw; o.c.root.position.set(o.x, 0, o.z); o.c.root.rotation.y = o.yaw; } else { o.p.root.position.set(o.x, city.groundAt(o.x, o.z), o.z); o.p.root.rotation.y = o.yaw; animPerson(o.p, Math.abs(o.sp), dt); } } }

/* ---------- UI ---------- */
function toast(t, ms = 1800) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms); }
function feed(t) { const d = document.createElement('div'); d.className = 'kf'; d.textContent = t; $('feed').prepend(d); setTimeout(() => d.remove(), 6000); while ($('feed').children.length > 4) $('feed').lastChild.remove(); }
function paintCash() { $('cash').textContent = '$' + SAVE.cash.toLocaleString(); }
let AC; function beep(f) { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.frequency.value = f; o.connect(g); g.connect(AC.destination); g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.start(t); o.stop(t + 0.2); } catch (e) {} }
function panel(id) { if (id && typeof PH !== 'undefined' && PH.open) phToggle(false); for (const p of ['title', 'menu', 'garage', 'crew', 'challenges', 'help', 'setup']) $(p).classList.toggle('on', p === id); document.body.classList.toggle('playing', !id); if (id) { document.exitPointerLock?.(); state = id === 'title' || id === 'setup' ? 'title' : 'menu'; } else state = 'play'; }
function onKey(c) {
  if (state === 'title') return;
  if (state === 'play' && ck.onKey(c)) return;
  if (state === 'play' && (c === 'Tab' || c === 'KeyO')) { phToggle(); return; }
  if (state === 'play' && PH.offers[0] && c === 'KeyY') { acceptOffer(PH.offers[0]); return; }
  if (state === 'play' && PH.offers[0] && c === 'KeyN') { declineOffer(PH.offers[0]); return; }
  if (c === 'Escape' && PH.open) { phToggle(false); return; }
  if (c === 'Escape' || c === 'KeyM') { if (state === 'play') { panel('menu'); } else panel(null); return; }
  if (state !== 'play') return;
  if (c === 'KeyE' || c === 'KeyF') { if (!pl.car && SELLERS.some((q) => Math.hypot(pl.x - q.x, pl.z - q.z) < 3.5)) { chatter.say(SELLERS.find((q) => Math.hypot(pl.x - q.x, pl.z - q.z) < 3.5).p, "Let's find you a ride!"); garageView(); panel('garage'); } else if (!pl.car && chatter.nearest(PEDS, pl, 2.6) && !(myCar && Math.hypot(myCar.x - pl.x, myCar.z - pl.z) < 4.5)) { const q = chatter.nearest(PEDS, pl, 2.6); chatter.say(q.p, chatter.pick('talk')); q.tx = q.x; q.tz = q.z; } else enterExit(); }
  if (c === 'Space' && !pl.car) dash();
  if (c === 'KeyT') { const t = prompt('Say something to the city:'); if (t) { const msg = t.slice(0, 80); netSend({ t: 'chat', name: SAVE.name || 'Rider', text: msg }); feed(`${SAVE.name || 'You'}: ${msg}`); } }
}

/* character creator: live 3D preview + every style option (shared with Hold the Block) */
const stage = new PreviewStage(scene, camera); let afterCreate = null;
function openCreator(then) {
  afterCreate = then || null; document.querySelectorAll('.scr').forEach((x) => x.classList.remove('on')); document.body.classList.remove('playing'); state = 'create'; $('creator').classList.add('on');
  $('crTitle').textContent = then ? 'CREATE YOUR CHARACTER' : 'STYLE'; $('crDone').textContent = then ? 'ENTER THE CITY' : 'SAVE';
  styleEditor($('crRows'), SAVE.look, () => { save(); stage.show(SAVE.look); }); stage.show(SAVE.look, {}, { x: pl.x, z: pl.z });
}
$('crDone').onclick = () => { $('creator').classList.remove('on'); stage.hide(); rebuildMe(); const f = afterCreate; afterCreate = null; if (f) f(); else panel(null); };
/* garage / dealer */
function garageView() {
  const near = Math.hypot(DEALER.x - pl.x, DEALER.z - pl.z) < 60;
  $('garRows').innerHTML = Object.entries(CAR_MODELS).map(([k, M]) => { const own = SAVE.cars.includes(k); return `<div class="car ${SAVE.car === k ? 'on' : ''}"><i style="background:${SAVE.carCol[k] || M.col}"></i><div><b>${M.name}</b><small>Top ${Math.round(M.speed * 2.237)} mph · Accel ${M.accel}</small></div>${own ? `<button data-use="${k}">${SAVE.car === k ? 'DRIVING' : 'USE'}</button>` : `<button data-buy="${k}" ${near ? '' : 'disabled'}>$${M.price}</button>`}</div>`; }).join('') +
    `<div class="srow"><span>Paint</span><div>${['#e23a5a', '#2a6fd6', '#ffb300', '#9b59ff', '#111111', '#ffffff', '#2a9d8f', '#ff78c8'].map((c) => `<button class="opt" data-paint="${c}" style="background:${c}"></button>`).join('')}</div></div>` + (near ? '' : '<p class="dim">Buy new cars at DREAM MOTORS (the gold star on the map).</p>');
  document.querySelectorAll('[data-use]').forEach((b) => (b.onclick = () => { SAVE.car = b.dataset.use; save(); spawnMyCar(true); netLook(); garageView(); }));
  document.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => { const k = b.dataset.buy, M = CAR_MODELS[k]; if (SAVE.cash < M.price) { toast('Not enough Dream Cash'); return; } SAVE.cash -= M.price; SAVE.cars.push(k); SAVE.car = k; save(); paintCash(); spawnMyCar(true); netLook(); toast('You bought the ' + M.name + '!'); garageView(); }));
  document.querySelectorAll('[data-paint]').forEach((b) => (b.onclick = () => { SAVE.carCol[SAVE.car] = b.dataset.paint; save(); spawnMyCar(false); netLook(); garageView(); }));
}

/* ---------- update ---------- */
function update(dt) {
  T += dt;
  if (state === 'create') { stage.update(dt); return; }
  if (state !== 'play') { if (state === 'title' || (state === 'menu' && lobby.on)) { lobby.show(); lobby.update(dt); follow(lobby.g.position.x - 60, lobby.g.position.z); } return; }
  if (lobby.on) lobby.hide();
  const look = inp.takeLook(), mv = inp.move();
  // Laser Tag sticks: the LOOK stick turns the view (|x|^1.3 curve); arrow keys turn on a keyboard
  const st = inp.stickTurn(), turn = st.yaw + inp.keyYaw() + ck.aimTurn(); const frozen = ck.state !== 'play' || ck.stunned() || ck.K.dead; look.dx += turn * dt / 0.0032; look.dy += st.pitch * dt / 0.0032;
  pl.dcd = Math.max(0, (pl.dcd || 0) - dt); $('tDash').innerHTML = pl.dcd > 0 ? `<b>${Math.ceil(pl.dcd)}</b>` : 'DASH'; $('tDash').classList.toggle('ready', !(pl.dcd > 0));
  if (pl.car) {
    const gas = frozen ? 0 : Math.max(0, -mv.y) + (inp.btn.gas ? 1 : 0), brake = Math.max(0, mv.y) + (inp.btn.brake ? 1 : 0);
    driveCar(myCar, { gas: Math.min(1, gas), brake: Math.min(1, brake), steer: -mv.x, hand: inp.k.has('Space') }, dt, city);
    if (myCar.bump > 8) toast('BONK', 600);
    pl.x = myCar.x; pl.z = myCar.z;
    // camera swings behind the car unless the player is looking around
    if (Math.abs(look.dx) < 0.5 && !turn) cam.yaw += wrapA(myCar.yaw - cam.yaw) * Math.min(1, dt * 2.5);
    cam.update(myCar.x, 0, myCar.z, dt, look, { dist: 9 + Math.abs(myCar.speed) * 0.08, side: 0, h: 2.6, level: 0.3 });
    $('spd').textContent = Math.round(Math.abs(myCar.speed) * 2.237) + ' MPH';
  } else {
    const sp = frozen ? 0 : 5.5;   // Laser Tag movement: one steady speed, the stick push sets how fast
    const f = cam.forward(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    const vx = (f.x * -mv.y + rx * -mv.x) * sp, vz = (f.z * -mv.y + rz * -mv.x) * sp;
    const p = { x: pl.x + vx * dt, z: pl.z + vz * dt }; city.collide(p, 0.4, pl.y); pl.x = p.x; pl.z = p.z;
    const gnd = city.groundAt(pl.x, pl.z); if (inp.k.has('KeyC') && pl.ground) { pl.vy = 6; pl.ground = false; } pl.vy -= 18 * dt; pl.y += pl.vy * dt; if (pl.y <= gnd) { pl.y = gnd; pl.vy = 0; pl.ground = true; }
    pl.sp = Math.hypot(vx, vz); if (ck.armed()) { const fw = cam.forward(); pl.yaw += wrapA(Math.atan2(fw.x, fw.z) - pl.yaw) * Math.min(1, dt * 14); } else if (pl.sp > 0.3) pl.yaw += wrapA(Math.atan2(vx, vz) - pl.yaw) * Math.min(1, dt * 12);
    me.root.position.set(pl.x, pl.y, pl.z); me.root.rotation.y = pl.yaw; animPerson(me, pl.sp, dt, false, !pl.ground);
    cam.update(pl.x, pl.y, pl.z, dt, look, { dist: 4.6, side: 0.4, h: 1.6 });
    $('spd').textContent = myCar && Math.hypot(myCar.x - pl.x, myCar.z - pl.z) < 4.5 ? 'PRESS E / CAR TO DRIVE' : '';
  }
  // coins
  for (let i = COINS.length - 1; i >= 0; i--) { const c = COINS[i]; c.m.rotation.z += dt * 3; if (Math.hypot(c.x - pl.x, c.z - pl.z) < (pl.car ? 2.6 : 1.4)) { scene.remove(c.m); COINS.splice(i, 1); SAVE.cash += 10; SAVE.coins++; paintCash(); beep(1200); if (CH && CH.kind === 'hunt') { CH.got++; if (CH.got >= CH.need) finishCh(true, 'ALL COINS'); } } }
  if (COINS.length < 10 && !(CH && CH.kind === 'hunt')) scatterCoins(30);
  // traffic: drives its lane, brakes for the player car and the player on foot
  for (const c of TRAFFIC) {
    const ahead = (x, z) => { const dx = x - c.x, dz = z - c.z, fwd = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), side = Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)); return fwd > 0 && fwd < 12 && side < 2.4; };
    let want = c.v; if (ahead(pl.x, pl.z)) want = 0; for (const o of TRAFFIC) if (o !== c && ahead(o.x, o.z)) want = Math.min(want, 2);
    c.speed = lerp(c.speed, want, 1 - Math.exp(-dt * (want < c.speed ? 4 : 1))); c.s += c.dir * c.speed * dt;
    const lo = city.roadC(0) + 10, hi = city.roadC(city.N) - 10; if (c.s > hi) c.dir = -1, c.s = hi; if (c.s < lo) c.dir = 1, c.s = lo;
    c.lane = (c.alongX ? city.roadsZ : city.roadsX).reduce((a, b) => (Math.abs(b - c.lane) < Math.abs(a - c.lane) ? b : a)) + (c.alongX ? -1 : 1) * c.dir * 3.5;
    if (c.alongX) { c.x = c.s; c.z = c.lane; c.yaw = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2; } else { c.z = c.s; c.x = c.lane; c.yaw = c.dir > 0 ? 0 : Math.PI; }
    c.spin += c.speed * dt / 0.38; c.root.position.set(c.x, 0, c.z); c.root.rotation.y = c.yaw; c.wheels.forEach((w) => w.children.forEach((m) => (m.rotation.x = c.spin)));
    if (pl.car && Math.hypot(c.x - myCar.x, c.z - myCar.z) < 3.4) { myCar.speed *= -0.3; const a = Math.atan2(myCar.x - c.x, myCar.z - c.z); myCar.x += Math.sin(a) * 0.6; myCar.z += Math.cos(a) * 0.6; }
  }
  // pedestrians wander sidewalks and hop out of the way of cars
  for (const q of PEDS) { if (q.down > 0) continue; q.flee = Math.max(0, (q.flee || 0) - dt); const dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz); if (d < 1) { const s = city.randomSidewalk(); if (Math.hypot(s.x - q.x, s.z - q.z) < 80) { q.tx = s.x; q.tz = s.z; } }
    let sp = q.sp; if (pl.car && Math.hypot(myCar.x - q.x, myCar.z - q.z) < 6) { const a = Math.atan2(q.x - myCar.x, q.z - myCar.z); q.x += Math.sin(a) * 6 * dt; q.z += Math.cos(a) * 6 * dt; sp = 5; }
    if (q.flee > 0) sp = 4.5; const p = { x: q.x + (dx / (d || 1)) * sp * dt, z: q.z + (dz / (d || 1)) * sp * dt }; city.collide(p, 0.35); if (p.hit) { q.tx = q.x; q.tz = q.z; } q.x = p.x; q.z = p.z;
    q.p.root.position.set(q.x, city.groundAt(q.x, q.z), q.z); q.p.root.rotation.y = Math.atan2(dx, dz); animPerson(q.p, sp, dt); }
  for (const d of DISTRICTS) d.cloth.rotation.y = Math.sin(T * 2 + d.x) * 0.3;
  for (const sc of SHOWCARS) { sc.car.root.rotation.y += dt * 0.35; sc.t.rotation.y += dt * 0.35; }
  for (const q of SELLERS) { const d = Math.hypot(pl.x - q.x, pl.z - q.z); if (d < 16) q.p.root.rotation.y += wrapA(Math.atan2(pl.x - q.x, pl.z - q.z) - q.p.root.rotation.y) * Math.min(1, dt * 4); animPerson(q.p, 0, dt); }
  const nearSeller = !pl.car && SELLERS.some((q) => Math.hypot(pl.x - q.x, pl.z - q.z) < 3.5); if (nearSeller && !$('spd').textContent) $('spd').textContent = 'E / CAR: TALK TO SALES';
  target = null; updateCh(dt); netTick(dt); ck.tick(dt, true); phoneTick(dt);
  // city sound + talking people
  { let cd = 1e9, cs = 0; for (const c of TRAFFIC) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < cd) { cd = d; cs = c.speed; } }
    const beach = clamp(1 - (pl.x - (city.roadC(0) + city.B * 0.75)) / 50, 0, 1), crowd = PEDS.filter((q) => Math.hypot(q.x - pl.x, q.z - pl.z) < 18).length, mvm = inp.move();
    audio.update(dt, { carDist: cd, carSpeed: cs, beach, people: crowd, mySpeed: pl.car ? Math.abs(myCar.speed) : 0, walking: !pl.car && pl.ground ? Math.hypot(mvm.x, mvm.y) : 0 });
    for (const c of TRAFFIC) if (c.speed < 0.5 && !c.honked && Math.hypot(c.x - pl.x, c.z - pl.z) < 12) { c.honked = 3; audio.honk(Math.hypot(c.x - pl.x, c.z - pl.z)); } else if (c.honked) c.honked = Math.max(0, c.honked - dt); }
  chatter.update(dt, [...PEDS, ...SELLERS], pl);
  // HUD
  follow(pl.x, pl.z);
  const dots = [...[...OTHERS.values()].map((o) => ({ x: o.x, z: o.z, c: o.meta && o.meta.crew === myCrew() ? SAVE.crewCol : '#ff78c8', r: 4 })), { x: DEALER.x, z: DEALER.z, c: '#ffd60a', r: 6 }, ...DISTRICTS.map((d) => ({ x: d.x, z: d.z, c: TURF[d.id] ? TURF[d.id].col : '#999', r: 3 }))];
  if (target) dots.push({ x: target.x, z: target.z, c: '#7dff6a', r: 7 });
  if (myCar && !pl.car) dots.push({ x: myCar.x, z: myCar.z, c: '#22e6ff', r: 4 });
  dots.push(...ck.dots());
  map.draw(pl.x, pl.z, cam.yaw, dots);
  const here = DISTRICTS.find((d) => pl.x > d.L.x0 - 8 && pl.x < d.L.x1 + 8 && pl.z > d.L.z0 - 8 && pl.z < d.L.z1 + 8);
  $('where').textContent = here ? `${here.name}${TURF[here.id] ? ' · ' + TURF[here.id].crew.replace(/^SOLO-/, '') : ' · unclaimed'}` : 'Dream City';
  document.body.classList.toggle('driving', !!pl.car);
}

/* ---------- PHONE (same setup as Dirt Bike Crew / Hold the Block): lock screen + apps, job offers that buzz in ---------- */
const PH = { open: false, app: 'home', offers: [], offerT: 20 }; let CALL = null;
SAVE.stats = Object.assign({ jobs: 0, challenges: 0, earned: 0 }, SAVE.stats || {});
const money = (n) => '$' + Math.round(n).toLocaleString();
function startTaxi() {
  clearCh(); const far = (o, m) => { let q, n = 0; do { q = city.randomSidewalk(); n++; } while (n < 60 && Math.hypot(q.x - o.x, q.z - o.z) < m); return q; };
  const at = far(pl, 60), to = far(at, 170), rider = makePerson(PED_LOOKS[Math.floor(Math.random() * PED_LOOKS.length)]); rider.root.position.set(at.x, 0.25, at.z); scene.add(rider.root);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd60a', transparent: true, opacity: 0.25, depthWrite: false })); beam.position.set(at.x, 20, at.z); scene.add(beam);
  CH = { kind: 'taxi', name: 'DREAM RIDE', job: true, at, to, rider, got: false, t: 0, objs: [beam], pay: 120 }; showCh(); toast('DREAM RIDE: pick up your rider (yellow beam)');
}
const GIGS = [
  { kind: 'taxi', title: 'Dream Ride · pickup', desc: 'Drive a rider across the city. Faster = bigger tip.', pay: '$120+', go: startTaxi },
  { kind: 'delivery', title: 'Delivery Rush · Sunset Tacos', desc: 'Grab the box, beat the clock.', pay: '$300+', go: startDelivery },
  { kind: 'race', title: 'Street race invite', desc: '8 checkpoints across the city.', pay: '$400', go: startRace },
  { kind: 'hunt', title: 'Coin Hunt', desc: '12 Dream Coins in 2:00.', pay: '$250', go: startHunt },
  { kind: 'takeover', title: 'Turf call', desc: 'A district is open. Hold its ring 8 s.', pay: '$350', go: startTakeover },
];
function acceptOffer(o) { if (!o) return; if (CH) { toast('Finish what you are doing first'); return; } if (ck.custody()) return; PH.offers = PH.offers.filter((x) => x !== o); phNote(null); phToggle(false); o.go(); }
function declineOffer(o) { PH.offers = PH.offers.filter((x) => x !== o); phNote(null); phDraw(); }
const CONTACTS = [
  { id: 'mike', name: 'Big Mike · Dream Motors', av: 'M', col: '#ffd60a', line: "Your ride's pulling up now.", act: () => { if (pl.car) enterExit(); spawnMyCar(true); toast(`Your ${CAR_MODELS[SAVE.car].name} pulled up`); } },
  { id: 'dee', name: 'Big Dee · Dream Arms', av: 'D', col: '#b5121b', line: 'Ammo drop for every gun you own. $80.', act: () => { if (!ck.WEAPONS.some((w) => SAVE.guns2[w.id])) { phSay('Big Dee', "You don't own a gun yet. Come see me at DREAM ARMS."); return; } if (SAVE.cash < 80) { toast('Not enough cash'); return; } SAVE.cash -= 80; save(); paintCash(); setTimeout(() => { ck.WEAPONS.forEach((w) => { if (SAVE.guns2[w.id]) ck.AMMO[w.id] = { mag: w.mag, res: w.reserve }; }); toast('Ammo drop landed'); beep(990); }, 3500); } },
  { id: 'tacos', name: 'Rosa · Sunset Tacos', av: 'R', col: '#ff7a1a', line: 'Tacos on the way. $25.', act: () => { if (SAVE.cash < 25) { toast('Not enough cash'); return; } SAVE.cash -= 25; save(); paintCash(); setTimeout(() => { ck.K.hp = Math.min(100, ck.K.hp + 50); toast('Tacos delivered: +50 health'); beep(990); }, 4000); } },
  { id: 'lee', name: 'Attorney Lee', av: 'L', col: '#2a9d8f', line: 'I can make that warrant go away. $500.', act: () => { if (!SAVE.warrant) { phSay('Attorney Lee', 'No warrant on you. Keep it that way.'); return; } if (SAVE.cash < 500) { toast('Not enough cash'); return; } SAVE.cash -= 500; SAVE.warrant = null; save(); paintCash(); toast('Warrant recalled'); } },
  { id: 'reyes', name: 'Sgt. Reyes · Dream City PD', av: 'S', col: '#1b2a4a', line: 'Pay your fine by phone: $150 a star.', act: () => { const n = ck.police.stars; if (!n) { phSay('Sgt. Reyes', 'You are clean right now.'); return; } if (n >= 3) { phSay('Sgt. Reyes', 'Three stars? No phone deals. Turn yourself in.'); return; } if (SAVE.cash < 150 * n) { toast('Not enough cash'); return; } SAVE.cash -= 150 * n; save(); paintCash(); ck.police.clear(); toast('Fine paid. Wanted level cleared'); } },
];
function phSay(who, text) { CALL = { who, text }; phApp('call'); }
const nowStr = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const WX = ['☀️ 84°F · Sunny', '🌤️ 79°F · Clear', '🌅 76°F · Golden hour', '⛅ 81°F · Ocean breeze'][new Date().getDate() % 4];
function phToggle(force) { PH.open = force ?? !PH.open; if (PH.open) { document.exitPointerLock?.(); PH.app = PH.offers.length ? 'jobs' : 'home'; } $('phone').classList.toggle('on', PH.open); phDraw(); }
function phApp(a) { if (!PH.open) phToggle(true); PH.app = a; phDraw(); }
function phNote(o) { const n = $('phNote'); if (!o) { n.classList.remove('on'); return; } n.innerHTML = `📱 <b>${o.title}</b> · ${o.pay} <span class="pk">Y ✓ · N ✕</span>`; n.classList.add('on'); n.onclick = () => phApp('jobs'); }
function phDraw() {
  $('phClock').textContent = nowStr(); const badge = PH.offers.length; $('phBadge').style.display = badge ? 'block' : 'none'; $('phBadge').textContent = badge; $('hPhone').classList.toggle('buzz', !!badge && !PH.open);
  if (!PH.open) return; const el = $('phScr'); let h = ''; const W = ck.police.stars;
  const app = (id, ic, name, b) => `<button class="pa" data-app="${id}"><span class="pi">${ic}${b ? `<i>${b}</i>` : ''}</span>${name}</button>`;
  const cur = CH ? `<div class="pcard cur"><b>${CH.name}</b><small>${$('chLine').textContent}</small><div class="prow"><button class="pbtn no" data-quit="1">QUIT</button></div></div>` : '';
  if (PH.app === 'home') {
    h = `<div class="plock"><div class="pt">${nowStr()}</div><div class="pd">${new Date().toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}</div><div class="pw">${WX} · Dream City</div><div class="pw" style="color:#7dff6a">${money(SAVE.cash)} Dream Cash</div>${W ? `<div class="pw" style="color:#ffd60a">${'★'.repeat(W)} WANTED</div>` : SAVE.warrant ? '<div class="pw" style="color:#ff6b6b">WARRANT OUT</div>' : ''}</div>
      <div class="pgrid">${app('jobs', '💼', 'Jobs', badge)}${app('challenges', '🏁', 'Challenges')}${app('crew', '🏴', 'Crew')}${app('calls', '📞', 'Calls')}${app('map', '🗺️', 'Map')}${app('garage', '🚗', 'Garage')}${app('bank', '💰', 'Bank')}${app('record', '🚨', 'Record', SAVE.warrant ? '!' : '')}${app('settings', '⚙️', 'Settings')}</div>`;
  } else if (PH.app === 'jobs') {
    h = '<h4>JOBS</h4>' + cur;
    for (const o of PH.offers) h += `<div class="pcard"><b>${o.title}</b><small>${o.desc}</small><div class="ppay">${o.pay}</div><div class="pbar"><i style="width:${(o.ttl / 25) * 100}%"></i></div><div class="prow"><button class="pbtn yes" data-acc="${o.id}">ACCEPT</button><button class="pbtn no" data-dec="${o.id}">DECLINE</button></div></div>`;
    if (!PH.offers.length && !CH) h += '<div class="pcard"><small>No offers right now. New gigs buzz in every minute or so, or start one yourself in CHALLENGES.</small></div>';
    h += `<div class="pfoot">Jobs done: ${SAVE.stats.jobs}</div>`;
  } else if (PH.app === 'challenges') {
    h = '<h4>CITYWIDE CHALLENGES</h4>' + cur;
    for (const g of GIGS) h += `<div class="pcard"><b>${g.title.split(' · ')[0]}</b><small>${g.desc}</small><div class="ppay">${g.pay}</div><div class="prow"><button class="pbtn yes" data-gig="${g.kind}" ${CH ? 'disabled' : ''}>START</button></div></div>`;
    h += `<div class="pfoot">Challenges done: ${SAVE.stats.challenges}</div>`;
  } else if (PH.app === 'crew') {
    const mine = Object.values(TURF).filter((t) => t.crew === myCrew()).length, mates = [...OTHERS.values()].filter((o) => o.meta && o.meta.crew === myCrew());
    h = `<h4>CREW</h4><div class="pcard"><b style="color:${SAVE.crewCol}">${myCrew().replace(/^SOLO-/, 'Solo: ')}</b><small>Districts held</small><div class="ppay">${mine} / ${DISTRICTS.length}</div></div><div class="plist">` + (mates.length ? mates.map((o) => `<div class="pfr"><span class="pav sm" style="background:${SAVE.crewCol}">${(o.meta.name || '?')[0]}</span><div><b>${o.meta.name}</b><small>online now</small></div></div>`).join('') : '<div class="pcard"><small>No crewmates online. Share your crew name with friends.</small></div>') + '</div>';
  } else if (PH.app === 'calls') {
    h = '<h4>CALLS</h4><div class="plist">' + CONTACTS.map((c) => `<div class="pfr"><span class="pav sm" style="background:${c.col}">${c.av}</span><div><b>${c.name}</b><small>${c.line}</small></div><button class="pbtn yes" data-call="${c.id}">CALL</button></div>`).join('') + '</div>';
  } else if (PH.app === 'call') {
    h = `<div class="pcall"><div class="pav">${CALL.who[0]}</div><b>${CALL.who}</b><small>${CALL.text}</small><div class="prow"><button class="pbtn no" data-app="calls">HANG UP</button></div></div>`;
  } else if (PH.app === 'map') {
    h = '<h4>MAP</h4><canvas id="phMap" width="460" height="460" style="width:100%;border-radius:14px;background:#d9d4c8"></canvas><div class="pfoot">🟡 Dream Motors · 🔴 Dream Arms · 🔵 PD · 🟤 Court · 🟠 Prison · 🟢 job · 🔷 your car</div>';
  } else if (PH.app === 'garage') {
    h = '<h4>GARAGE</h4>' + SAVE.cars.map((k) => `<div class="pfr"><div><b>${CAR_MODELS[k].name}</b><small>${SAVE.car === k ? 'Current ride' : ''}</small></div><button class="pbtn yes" data-car="${k}">CALL IT</button></div>`).join('') + '<div class="pfoot">Buy more at Dream Motors.</div>';
  } else if (PH.app === 'bank') {
    const guns = ck.WEAPONS.filter((w) => SAVE.guns2[w.id]).map((w) => w.name);
    h = `<h4>BANK</h4><div class="pcard"><small>Balance</small><div class="ppay">${money(SAVE.cash)}</div></div><div class="pcard"><small>Earned from jobs + challenges</small><b>${money(SAVE.stats.earned)}</b><small>Jobs ${SAVE.stats.jobs} · Challenges ${SAVE.stats.challenges} · Coins ${SAVE.coins}</small></div><div class="pcard"><small>Cars</small><b>${SAVE.cars.map((k) => CAR_MODELS[k].name).join(', ')}</b><small>Guns</small><b>${guns.join(', ') || 'None yet'}</b></div>`;
  } else if (PH.app === 'record') {
    h = `<h4>RECORD · DREAM CITY PD</h4><div class="pcard"><small>Wanted level</small><div class="ppay">${W ? '★'.repeat(W) : 'CLEAN'}</div></div>`
      + `<div class="pcard"><small>Warrant</small><b style="color:${SAVE.warrant ? '#ff6b6b' : '#7cff6b'}">${SAVE.warrant ? 'ACTIVE · ' + SAVE.warrant.why : 'None'}</b>${SAVE.court ? `<small>Court date in ${Math.max(0, Math.ceil((SAVE.court.due - Date.now()) / 1000))} s. Go to the courthouse.</small>` : ''}</div>`
      + `<div class="pcard"><small>Pending charges</small>${(SAVE.pending || []).length ? (SAVE.pending || []).map((c) => `<b>${c.why || c}</b>`).join('') : '<b>None</b>'}<small>Priors: ${SAVE.priors || 0}</small></div><div class="pfoot">Call Attorney Lee to recall a warrant, or Sgt. Reyes to pay a 1-2 star fine.</div>`;
  } else if (PH.app === 'settings') {
    h = `<h4>SETTINGS</h4><button class="pbtn wide" data-set="sound">CITY SOUND: ${audio.on ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="voices">NPC VOICES: ${chatter.voices ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="menu">OPEN MENU</button>`;
  }
  el.innerHTML = h;
  el.querySelectorAll('[data-app]').forEach((b) => (b.onclick = () => phApp(b.dataset.app)));
  el.querySelectorAll('[data-acc]').forEach((b) => (b.onclick = () => acceptOffer(PH.offers.find((o) => o.id === b.dataset.acc))));
  el.querySelectorAll('[data-dec]').forEach((b) => (b.onclick = () => declineOffer(PH.offers.find((o) => o.id === b.dataset.dec))));
  el.querySelectorAll('[data-gig]').forEach((b) => (b.onclick = () => { if (ck.custody()) return; phToggle(false); GIGS.find((g) => g.kind === b.dataset.gig).go(); }));
  el.querySelectorAll('[data-quit]').forEach((b) => (b.onclick = () => { clearCh(); phDraw(); }));
  el.querySelectorAll('[data-call]').forEach((b) => (b.onclick = () => { const c = CONTACTS.find((x) => x.id === b.dataset.call); beep(700); phSay(c.name.split(' · ')[0], c.line); setTimeout(() => c.act(), 600); }));
  el.querySelectorAll('[data-car]').forEach((b) => (b.onclick = () => { SAVE.car = b.dataset.car; save(); if (pl.car) enterExit(); spawnMyCar(true); netLook(); toast(`Your ${CAR_MODELS[SAVE.car].name} pulled up`); phToggle(false); }));
  el.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => { const k = b.dataset.set; if (k === 'sound') { audio.start(); audio.toggle(); } else if (k === 'voices') chatter.toggleVoices(); else { phToggle(false); panel('menu'); return; } phDraw(); }));
  if (PH.app === 'map') drawBigMap();
}
function drawBigMap() {
  const cv = $('phMap'); if (!cv) return; const g = cv.getContext('2d'), Wd = cv.width, s = Wd / (city.SIZE + 40), o = -city.SIZE / 2 - 20, X = (x) => (x - o) * s;
  g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, Wd, Wd); g.fillStyle = '#2f8fc4'; g.fillRect(0, 0, X(city.roadC(0) + city.RW * 0.4), Wd);
  g.fillStyle = '#5f6268'; for (const x of city.roadsX) g.fillRect(X(x - city.RW / 2), 0, city.RW * s, Wd); for (const z of city.roadsZ) g.fillRect(0, X(z - city.RW / 2), Wd, city.RW * s);
  g.fillStyle = '#ffffff'; for (const b of city.solids) if (b.tag === 'bldg') g.fillRect(X(b.x0), X(b.z0), (b.x1 - b.x0) * s, (b.z1 - b.z0) * s);
  for (const d of DISTRICTS) if (TURF[d.id]) { g.fillStyle = TURF[d.id].col; g.globalAlpha = 0.35; g.fillRect(X(d.L.x0), X(d.L.z0), (d.L.x1 - d.L.x0) * s, (d.L.z1 - d.L.z0) * s); g.globalAlpha = 1; }
  const dots = [{ x: DEALER.x, z: DEALER.z, c: '#ffd60a' }, ...ck.dots()]; if (target) dots.push({ x: target.x, z: target.z, c: '#7dff6a' }); if (myCar && !pl.car) dots.push({ x: myCar.x, z: myCar.z, c: '#22e6ff' });
  for (const d of dots) { g.fillStyle = d.c; g.beginPath(); g.arc(X(d.x), X(d.z), 7, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); }
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(X(pl.x), X(pl.z), 9, 0, 7); g.fill(); g.strokeStyle = '#000'; g.stroke();
}
function phoneTick(dt) {
  PH.offerT -= dt; for (const o of PH.offers) o.ttl -= dt;
  if (PH.offers.some((o) => o.ttl <= 0)) { PH.offers = PH.offers.filter((o) => o.ttl > 0); phNote(null); }
  if (PH.offerT <= 0) { PH.offerT = 35 + Math.random() * 25; if (!CH && !ck.custody() && PH.offers.length < 2) { const g = GIGS[Math.floor(Math.random() * GIGS.length)], o = Object.assign({}, g, { id: Math.random().toString(36).slice(2, 8), ttl: 25 }); PH.offers.push(o); phNote(o); audio.blip(880, 1320, 0.12, 'sine', 0.06); audio.blip(1320, 1760, 0.12, 'sine', 0.05, 0.15); setTimeout(() => { if (PH.offers[0] === o) $('phNote').classList.remove('on'); }, 9000); } }
  PH.drawT = (PH.drawT || 0) - dt; if (PH.drawT <= 0) { PH.drawT = PH.open ? 0.5 : 1; phDraw(); }
}
$('hPhone').onclick = (e) => { e.stopPropagation(); if (state === 'play') phToggle(); };
$('phHome').onclick = () => phApp('home'); $('phClose').onclick = () => phToggle(false);

/* ---------- MAIN MENU LOBBY: rooftop stage over the east side of the city, your character + crew + your car ---------- */
const lobby = new MenuLobby(scene, camera, { at: { x: city.SIZE / 2 + 22, z: 10 }, y: 17, yaw: Math.PI / 2, title: 'DREAM CITY', kicker: 'TAKEOVER', accent: '#ffd60a', accent2: '#ff4fd8' });
function lobbyCast() {
  const cc = SAVE.crewCol, mate = (k) => Object.assign({}, PED_LOOKS[k % PED_LOOKS.length], { top: 'jacket', topCol: cc, topCol2: '#111111', cap: true, capCol: cc });
  const g = ck.WEAPONS.find((w) => SAVE.guns2 && SAVE.guns2[w.id]);
  lobby.setCast({ look: SAVE.look }, [{ look: mate(1), aim: true, item: g ? ck.makeGun(g.id) : null }, { look: mate(2) }, { look: mate(3) }, { look: mate(0) }], makeCar(SAVE.car, SAVE.carCol[SAVE.car]));
  const turfN = Object.values(TURF).filter((t) => t.crew === myCrew()).length, guns = ck.WEAPONS.filter((w) => SAVE.guns2 && SAVE.guns2[w.id]).length;
  $('lbCard').innerHTML = `<div class="nm">${(SAVE.name || 'NEW PLAYER').toUpperCase()}</div><div class="sb" style="color:${SAVE.crewCol}">${SAVE.crew ? 'CREW · ' + SAVE.crew : 'Riding solo'}${SAVE.warrant ? ' · <span style="color:#ff6b6b">WARRANT</span>' : ''}</div>
    <div class="st"><div><b>$${SAVE.cash.toLocaleString()}</b>Dream Cash</div><div><b>${turfN}</b>Districts</div><div><b>${SAVE.cars.length}</b>Cars</div><div><b>${guns}</b>Guns</div></div>`;
  $('lbWho').textContent = SAVE.name ? `Back in as ${SAVE.name}${SAVE.crew ? ' · ' + SAVE.crew : ''}` : 'Pick a name and a crew';
  $('lbSound').textContent = audio.on ? '🔊 SOUND' : '🔇 SOUND';
}
lobbyTicker($('lbTick'), ['🏁 Street races pay $400. Hit all 8 checkpoints.', '🚨 Dream City PD: 3 stars and they start shooting.', '🔫 DREAM ARMS has 10 guns, from a 9mm to a rocket launcher.', '🚗 Big Mike has a full lot at Dream Motors.', '⚖️ Skip your court date and you get a warrant.', '📱 Your phone buzzes with jobs. Y to accept.', '🏴 Same crew name = same crew. Take the city together.', '🌴 Dream Rides: faster drive, bigger tip.']);
// live count: peek at the lobby's presence without joining it
let PEEK = null;
async function lobbyPeek() {
  try { if (PEEK || ch) return; if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    sb = sb || window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 20 } } });
    PEEK = sb.channel(LOBBY, { config: { presence: { key: 'peek-' + meId } } });
    const paint = () => { const n = Object.keys(PEEK.presenceState()).length; $('lbLive').classList.remove('off'); $('lbLive').querySelector('span').textContent = `${n} IN THE CITY NOW`; };
    PEEK.on('presence', { event: 'sync' }, paint); PEEK.subscribe((st) => { if (st === 'SUBSCRIBED') paint(); });
  } catch (e) { $('lbLive').querySelector('span').textContent = 'OFFLINE'; }
}
function lobbyUnpeek() { if (PEEK && sb) { try { sb.removeChannel(PEEK); } catch (e) {} } PEEK = null; }
setTimeout(() => { if (!PEEK && !ch) { const sp = $('lbLive').querySelector('span'); if (sp.textContent === 'CONNECTING…') sp.textContent = 'CITY OFFLINE'; } }, 9000);
let BACK = 'menu';
$('lbStyle').onclick = () => { openCreator(() => { save(); lobbyCast(); panel('title'); }); $('crTitle').textContent = 'YOUR CHARACTER'; $('crDone').textContent = 'SAVE'; };
$('lbCrew').onclick = () => { $('inName').value = SAVE.name || ''; $('inCrew').value = SAVE.crew || ''; panel('setup'); };
$('lbHelp').onclick = () => { BACK = 'title'; panel('help'); };
$('lbSound').onclick = () => { audio.start(); audio.toggle(); lobbyCast(); };
$('bSetupBack').onclick = () => { SAVE.name = $('inName').value.trim().slice(0, 16) || SAVE.name; SAVE.crew = $('inCrew').value.trim().toUpperCase().slice(0, 18); save(); lobbyCast(); panel('title'); };

/* ---------- boot ---------- */
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; try { update(dt); renderer.render(scene, camera); } catch (e) { console.error(e); } }
function begin() {
  audio.start();
  const n = $('inName').value.trim().slice(0, 16), c = $('inCrew').value.trim().toUpperCase().slice(0, 18);
  if (!n) { $('inName').focus(); toast('Pick a name'); return; } SAVE.name = n; SAVE.crew = c; save();
  if (!SAVE.made) { SAVE.made = true; save(); return openCreator(enterCity); }
  enterCity();
}
function enterCity() {
  panel(null); spawnMyCar(true); paintCash(); paintTurf(); netJoin(); toast(`Welcome to Dream City, ${SAVE.name}`); cam.init = false; ck.start(); PH.offerT = 8;
}
$('bStart').onclick = () => { if (SAVE.name) { $('inName').value = SAVE.name; $('inCrew').value = SAVE.crew; } panel('setup'); };
$('bGo').onclick = begin;
document.querySelectorAll('.crewCol').forEach((b) => { b.style.background = b.dataset.c; b.onclick = () => { SAVE.crewCol = b.dataset.c; save(); document.querySelectorAll('.crewCol').forEach((x) => x.classList.toggle('on', x === b)); }; if (b.dataset.c === SAVE.crewCol) b.classList.add('on'); });
$('hMenu').onclick = () => panel('menu');
$('mResume').onclick = () => panel(null);
$('mStyle').onclick = () => openCreator(); $('mGarage').onclick = () => { garageView(); panel('garage'); }; $('mCrew').onclick = () => { crewView(); $('crewName').value = SAVE.crew; panel('crew'); };
$('mCh').onclick = () => panel('challenges'); $('mHelp').onclick = () => panel('help');
$('mSound').onclick = () => { audio.start(); $('mSound').textContent = 'CITY SOUND: ' + (audio.toggle() ? 'ON' : 'OFF'); };
$('mVoices').onclick = () => { $('mVoices').textContent = 'NPC VOICES: ' + (chatter.toggleVoices() ? 'ON' : 'OFF'); };
$('mSound').textContent = 'CITY SOUND: ' + (audio.on ? 'ON' : 'OFF'); $('mVoices').textContent = 'NPC VOICES: ' + (chatter.voices ? 'ON' : 'OFF');
document.querySelectorAll('.back2').forEach((b) => (b.onclick = () => { const to = BACK; BACK = 'menu'; panel(to); }));
$('crewSave').onclick = () => { SAVE.crew = $('crewName').value.trim().toUpperCase().slice(0, 18); save(); netLook(); crewView(); toast(SAVE.crew ? 'Crew: ' + SAVE.crew : 'Riding solo'); };
$('cRace').onclick = () => { panel(null); startRace(); }; $('cDel').onclick = () => { panel(null); startDelivery(); }; $('cHunt').onclick = () => { panel(null); startHunt(); }; $('cTurf').onclick = () => { panel(null); startTakeover(); }; $('cQuit').onclick = () => { clearCh(); panel(null); };
$('tCar').onclick = () => onKey('KeyE');
inp.hold($('tGas'), 'gas'); inp.hold($('tBrake'), 'brake'); inp.tap($('tDash'), () => { if (state === 'play' && !pl.car) dash(); });
// DASH: the Laser Tag LOG OUT teleport-dash, on foot (Space / DASH button), 6 s cooldown
function dash() { if (pl.dcd > 0) return; pl.dcd = 6; const mv = inp.move(), f = cam.forward(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw); let dx = f.x * -mv.y + rx * -mv.x, dz = f.z * -mv.y + rz * -mv.x; const m = Math.hypot(dx, dz); if (m < 0.2) { dx = Math.sin(pl.yaw); dz = Math.cos(pl.yaw); } else { dx /= m; dz /= m; }
  for (let k = 0; k < 16; k++) { const q = { x: pl.x + dx * 0.5, z: pl.z + dz * 0.5 }; city.collide(q, 0.4, pl.y); pl.x = q.x; pl.z = q.z; } beep(1400); toast('DASH', 500); }
paintCash(); paintTurf(); lobbyCast(); lobbyPeek();
requestAnimationFrame(frame);
addEventListener('pagehide', () => { if (ch) try { ch.untrack(); } catch (e) {} });
window.DCT = { ck, PH, phToggle, phApp, acceptOffer, CONTACTS, startTaxi, SELLERS, audio, chatter, PEDS, onKey,  SAVE, pl, city, startRace, startDelivery, startHunt, startTakeover, enterExit, get CH() { return CH; }, get car() { return myCar; }, inp, OTHERS, TURF, claim, begin, panel, update, DISTRICTS, cam };
