/* DREAM CITY TAKEOVER (website game, desktop + phone browsers)
   Open-world multiplayer city. Make a crew, style your character, buy cars at Dream Motors and take over the city
   through citywide challenges: turf takeovers, street races, delivery rushes and Dream Coin hunts.
   Mature: police + wanted levels (cops shoot at 3+ stars), DREAM ARMS gun store, booking, courthouse + judge, jail, prison,
   warrants and breakouts (all from games/citykit/crimekit.js). A DBC-style phone runs jobs, challenges, calls, map, garage, bank and your record.
   One live lobby (Supabase Realtime presence + broadcast, channel dream-city-1, max 20). */
import { installCrime } from '../games/citykit/crimekit.js?v=25';
import { MenuLobby, LOBBY_CSS, lobbyTicker } from '../games/citykit/lobby.js';
import { initLocalSky } from './localsky.js?v=1';
import { installGangs } from './gangs.js?v=5';
import { installProgress } from './progress.js?v=1';
import { installSignals } from './signals.js?v=1';
import { GPS, feet } from '../games/citykit/gps.js?v=3';
import { mergeStatic, Quality } from '../games/citykit/citykit.js?v=22';
import { buildDealership, CityAudio, Chatter, PreviewStage, styleEditor, CREATOR_CSS, THREE, makeRenderer, makeCity, makePerson, animPerson, makeCar, driveCar, CAR_MODELS, LOOK0, Input, ThirdCam, Minimap, injectCss, clamp, lerp, wrapA, textTex } from '../games/citykit/citykit.js?v=22';

const $ = (id) => document.getElementById(id);
const SK = 'dct_save_v1';
const SAVE = Object.assign({ name: '', crew: '', crewCol: '#ffd60a', cash: 500, cars: ['hatch'], car: 'hatch', carCol: {}, look: Object.assign({}, LOOK0, { top: 'jacket', topCol: '#2a6fd6', cap: true }), turf: {}, best: {}, coins: 0, done: 0 }, JSON.parse(localStorage.getItem(SK) || '{}'));
const save = () => localStorage.setItem(SK, JSON.stringify(SAVE));
injectCss(CREATOR_CSS); injectCss(LOBBY_CSS);

const RR = makeRenderer($('cv')), { renderer, scene, camera, follow } = RR;
// Dream City visual pass 1: local shadow quality, without changing shared games.
RR.sun.shadow.normalBias = 0.035;
RR.sun.shadow.radius = 2;
// Keep the existing adaptive quality manager in charge of shadow enablement and resolution.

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
const CRIME_BLOCKS = { arms: [2, 2], pd: [4, 2], court: [2, 4], prison: [6, 6] }, SHOP_BLOCKS = { clothes: [3, 4], jewelry: [4, 4] }, RESERVED = new Set(['3,3', ...[...Object.values(CRIME_BLOCKS), ...Object.values(SHOP_BLOCKS)].map((b) => b.join(','))]);
const city = makeCity(scene, { midwest: true, blocks: 7, block: 62, road: 16, seed: 23, special: (i, j, x0, z0, B, c) => {
  if (i === 3 && j === 3) { buildDealer(x0, z0, B, c); return true; }
  return RESERVED.has(i + ',' + j);
} });
// salespeople: Big Mike greets you at the showroom door, Keisha works the lot
function seller(look, x, z, yaw, name) { const p = makePerson(look); p.root.position.set(x, 0.33, z); p.root.rotation.y = yaw; scene.add(p.root); const t = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(name, 640, 96, '#120a1c', '#ffd60a', '800 40px Poppins, sans-serif') })); t.scale.set(3, 0.45, 1); t.position.y = 2.3; p.root.add(t); SELLERS.push({ p, x, z }); }
{ const D = DEALER.D, st = D.stalls;
  seller({ skin: 1, hair: 'fade', top: 'suit', topCol: '#2a2a40', pants: '#2a2a40', shoes: '#111', chain: true }, D.door.x - 3.5, D.door.z - 1, Math.PI, 'SALES: BIG MIKE');
  seller({ skin: 4, hair: 'ponytail', body: 'female', top: 'suit', topCol: '#4a2a6a', pants: '#4a2a6a', shoes: '#111', chain: false }, st[6].x + 2.2, st[6].z + 5.5, Math.PI, 'SALES: KEISHA'); }

function buildDealer(x0, z0, B, c) { const c0 = c;
  // a real dealership: glass showroom with display cars, pylon sign, asphalt lot with striped stalls, lights, feather flags
  const D = buildDealership(scene, c, x0, z0, B, { name: 'DREAM MOTORS', tagline: 'NEW · CERTIFIED PRE-OWNED', accent: '#ffd60a' });
  const PAINTS = { hatch: ['#e23a5a', '#22c6ff', '#f2f2f2'], sedan: ['#2a6fd6', '#f2f2f2', '#2d2d34'], suv: ['#2d2d34', '#2a9d8f', '#c0c4cc'], muscle: ['#ffb300', '#e23a5a', '#111111'], sport: ['#9b59ff', '#ff78c8', '#f2f2f2'] };
  const models = Object.keys(CAR_MODELS);
  D.stalls.forEach((st, n) => { const k = models[n % 5], row = Math.floor(n / 5), car = makeCar(k, PAINTS[k][row]); car.root.position.set(st.x, 0.33, st.z); car.root.rotation.y = st.yaw; scene.add(car.root); c.solid(st.x - 1.1, st.z - 2.5, st.x + 1.1, st.z + 2.5, 1.5, 'car');
    if (row === 0) { const M = CAR_MODELS[k], tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(`${M.name} · ${M.price ? '$' + M.price.toLocaleString() : 'FREE STARTER'}`, 640, 96, '#ffffff', '#120a1c', '800 40px Poppins, sans-serif') })); tag.scale.set(3.4, 0.51, 1); tag.position.set(st.x, 2.6, st.z); scene.add(tag); } });
  // powersports: dirt bikes + ATVs parked between the front-row cars
  ['dirt', 'mx', 'atv', 'atvx'].forEach((k, c) => { const st = D.stalls[c], nx = D.stalls[c + 1]; if (!st || !nx) return; const x = (st.x + nx.x) / 2, z = st.z, v = makeCar(k); v.root.position.set(x, 0.33, z); v.root.rotation.y = 0.5; scene.add(v.root); c0.solid(x - 0.8, z - 1.2, x + 0.8, z + 1.2, 1.2, 'car');
    const M = CAR_MODELS[k], tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(`${M.name} · $${M.price.toLocaleString()}`, 640, 96, '#ff6a1a', '#ffffff', '800 38px Poppins, sans-serif') })); tag.scale.set(3.2, 0.48, 1); tag.position.set(x, 2.2, z); scene.add(tag); });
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

/* Local vehicle appearance pass: preserve original model IDs and physics. */
function modernizeCar(c){
 if(!c||!c.body||!c.paint||c.M.kind==='bike'||c.M.kind==='atv'||c.modern)return c;
 c.modern=true;
 const bounds=new THREE.Box3().setFromObject(c.body), w=bounds.max.x-bounds.min.x, front=bounds.max.z, rear=bounds.min.z;
 const trim=new THREE.MeshStandardMaterial({color:'#151a20',roughness:.38,metalness:.5});
 const led=new THREE.MeshStandardMaterial({color:'#e5f6ff',emissive:'#c8e8ff',emissiveIntensity:1.5});
 const brake=new THREE.MeshStandardMaterial({color:'#b91a25',emissive:'#ff182c',emissiveIntensity:.65});
 function part(a,b,d,x,y,z,m){const o=new THREE.Mesh(new THREE.BoxGeometry(a,b,d),m);o.position.set(x,y,z);c.body.add(o);return o;}
 const y=bounds.min.y+.22;
 for(const side of [-1,1]){
  part(w*.27,.035,.045,side*w*.29,y+.20,front+.015,led);
  part(w*.27,.035,.045,side*w*.29,y+.20,rear-.015,brake);
  part(w*.17,.10,.06,side*w*.34,y-.02,front+.02,trim);
 }
 part(w*.78,.075,.12,0,y-.08,front,trim);
 part(w*.72,.10,.12,0,y-.08,rear,trim);
 c.paint.clearcoat=1;c.paint.clearcoatRoughness=.045;c.paint.roughness=.23;
 c.modernBrake=brake;return c;
}

function spawnMyCar(near = true) {
  if (myCar) { if (myCar.own) scene.remove(myCar.root); else if (!PARKED.includes(myCar)) PARKED.push(myCar); } for (const c of PARKED.filter((c) => c.own)) { scene.remove(c.root); PARKED.splice(PARKED.indexOf(c), 1); }
  myCar = modernizeCar(makeCar(SAVE.car, SAVE.carCol[SAVE.car])); myCar.own = true; scene.add(myCar.root);
  const p = near ? nearestRoad(pl.x, pl.z) : { x: pl.x, z: pl.z }; myCar.x = p.x; myCar.z = p.z; myCar.yaw = p.yaw || 0; driveCar(myCar, { gas: 0, brake: 0, steer: 0 }, 0.001, city);
}
// dirt bikes + ATVs: the rider stays visible, sitting on the seat and leaning with the ride
function seatRider(p, v, dt) { const S = v.M.seat, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw); p.root.visible = true; p.root.position.set(v.x + sy * S.z, S.y - 0.85, v.z + cy * S.z); p.root.rotation.set(0, v.yaw, v.body.rotation.z); animPerson(p, 0, dt, false, false, true); }
function nearestRoad(x, z) { let best = null, bd = 1e9; for (const rx of city.roadsX) { const d = Math.abs(x - rx); if (d < bd) { bd = d; best = { x: rx + 3.5, z, yaw: 0 }; } } for (const rz of city.roadsZ) { const d = Math.abs(z - rz); if (d < bd) { bd = d; best = { x, z: rz + 3.5, yaw: Math.PI / 2 }; } } return best; }
function enterExit() {
  if (pl.car) { pl.car = null; me.root.visible = true; me.root.rotation.set(0, me.root.rotation.y, 0); const s = Math.cos(myCar.yaw), c = Math.sin(myCar.yaw); pl.x = myCar.x - s * 2.2; pl.z = myCar.z + c * 2.2; const p = { x: pl.x, z: pl.z }; city.collide(p, 0.4); pl.x = p.x; pl.z = p.z; toast('On foot'); return; }
  if (myCar && Math.hypot(myCar.x - pl.x, myCar.z - pl.z) < 4.5) { pl.car = myCar; me.root.visible = false; toast(myCar.own ? CAR_MODELS[SAVE.car].name : 'Back in the ' + (myCar.cop ? 'cop car' : 'ride')); return; }
  // any other vehicle: parked ones you left, traffic (carjack!), patrol cars. Not lot cars, not other players.
  const near = (c) => Math.hypot(c.x - pl.x, c.z - pl.z) < 4.2;
  const parked = PARKED.find(near); if (parked) { PARKED.splice(PARKED.indexOf(parked), 1); if (myCar) PARKED.push(myCar); myCar = parked; pl.car = myCar; me.root.visible = false; toast(myCar.own ? CAR_MODELS[SAVE.car].name : 'Hot-wired'); return; }
  const tc = TRAFFIC.find(near); if (tc) { TRAFFIC.splice(TRAFFIC.indexOf(tc), 1); jack(tc, false); return; }
  const cc = ck.police.cars.find(near); if (cc) { ck.police.cars.splice(ck.police.cars.indexOf(cc), 1); jack(cc, true); return; }
  // whistle your car over
  spawnMyCar(true); toast('Your ' + CAR_MODELS[SAVE.car].name + ' pulled up');
}

const PARKED = [];   // cars you got out of (stolen or your own) stay where you left them and can be taken again
function tidyParked() { while (PARKED.length > 6) { const c = PARKED.shift(); scene.remove(c.root); } }
function jack(c, cop) { tidyParked();
  // the driver bails out and runs; you take the wheel
  const d = makePerson(PED_LOOKS[Math.floor(Math.random() * PED_LOOKS.length)]); scene.add(d.root); const q = { p: d, x: c.x + Math.cos(c.yaw) * 2, z: c.z - Math.sin(c.yaw) * 2, tx: c.x + Math.cos(c.yaw) * 40, tz: c.z - Math.sin(c.yaw) * 40, sp: 1.4, hop: 0, flee: 6 }; if (!cop) { PEDS.push(q); chatter.say(d, ['Hey! My car!', 'Not my ride!', 'Somebody call the cops!'][Math.floor(Math.random() * 3)]); } else scene.remove(d.root);
  c.stolen = true; c.cop = cop; c.speed = 0; if (myCar) PARKED.push(myCar); myCar = c; pl.car = c; me.root.visible = false;
  const copNear = ck.police.officers.some((o) => Math.hypot(o.x - pl.x, o.z - pl.z) < 45) || ck.police.cars.some((o) => Math.hypot(o.x - pl.x, o.z - pl.z) < 60);
  if (cop) ck.crime(2, 'Stole a police car', 'copcar' + Math.random()); else if (copNear) ck.crime(1, 'Carjacking', 'jack' + Math.random());
  toast(cop ? 'You stole a cop car!' : 'Carjacked!'); beep(520);
}
/* ---------- traffic + pedestrians ---------- */
// smooth play: collapse the static city into a few big meshes, then let the quality manager pick resolution / shadows / view distance
const MERGED = mergeStatic(city.group);
const LSKY = initLocalSky({ scene, RR, camera, toast: (t, ms) => toast(t, ms) });
const Q = new Quality(RR, { mode: SAVE.gfx || 'auto', start: matchMedia('(pointer:coarse)').matches ? 1 : 2 });
const TRAFFIC = [], PEDS = [];
const NPC_COLS = ['#e23a5a', '#2a6fd6', '#f2f2f2', '#1c1c22', '#ffb300', '#2a9d8f', '#9b59ff', '#c0c4cc'];
for (let i = 0; i < 16; i++) { const m = Object.keys(CAR_MODELS)[i % 5], c = makeCar(m, NPC_COLS[i % NPC_COLS.length]); const alongX = i % 2 === 0, lane = (i % 4 < 2 ? 1 : -1); const road = (alongX ? city.roadsZ : city.roadsX)[1 + (i * 3) % (city.N - 1)]; c.alongX = alongX; c.dir = lane; c.lane = road + lane * 3.5 * (alongX ? 1 : -1); c.s = city.roadC(0) + 20 + ((i * 97) % (city.SIZE - 40)); c.v = 9 + (i % 4) * 2; scene.add(c.root); TRAFFIC.push(c); }
const PED_LOOKS = [{ hair: 'long', hairCol: '#b0302a', top: 'tank', topCol: '#9b59ff', topCol2: '#fff', pants: '#e8a0c8', skin: 4, cap: false, chain: false }, { hair: 'fade', top: 'jacket', topCol: '#2a9d8f', pants: '#222', skin: 0, cap: true, capCol: '#ffb300', chain: false }, { hair: 'bun', hairCol: '#2a1a10', top: 'tank', topCol: '#f2d45a', topCol2: '#333', pants: '#1c1c22', skin: 2, cap: false, chain: true }, { hair: 'long', hairCol: '#e8d070', top: 'tank', topCol: '#ffffff', topCol2: '#e23a5a', pants: '#3a5a9a', skin: 5, cap: false, chain: false }, { hair: 'twists', hl: '#ff78c8', top: 'jacket', topCol: '#111', pants: '#3a2a20', skin: 1, cap: false, chain: true }];
/* pedestrians walk the sidewalk ring around a block, corner to corner, and only step into the street at a crosswalk
   (straight across to the next block's corner, when no car is close). */
const LOTAT = new Map(city.lots.map((L) => [L.i + ',' + L.j, L])), SW = 1.1;
const cornerXY = (L, c) => ({ x: c === 1 || c === 2 ? L.x1 - SW : L.x0 + SW, z: c >= 2 ? L.z1 - SW : L.z0 + SW });
function pedHome(q) {   // put a ped (back) on the nearest block corner
  let best = null, bd = 1e9; for (const L of city.lots) for (let c = 0; c < 4; c++) { const p = cornerXY(L, c), d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; best = { L, c }; } }
  q.L = best.L; q.c = best.c; q.dir = Math.random() < 0.5 ? 1 : -1; q.cross = false; const t = cornerXY(q.L, q.c); q.tx = t.x; q.tz = t.z;
}
function pedNext(q) {
  if (!q.L) return pedHome(q);
  const L = q.L, c = q.c;
  if (!q.cross && Math.random() < 0.3) {   // cross the street at this corner's crosswalk
    const viaX = Math.random() < 0.5, di = c === 1 || c === 2 ? 1 : -1, dj = c >= 2 ? 1 : -1, N = viaX ? LOTAT.get((L.i + di) + ',' + L.j) : LOTAT.get(L.i + ',' + (L.j + dj));
    if (N) { const nc = viaX ? c ^ 1 : 3 - c, t = cornerXY(N, nc), mx = (q.x + t.x) / 2, mz = (q.z + t.z) / 2;
      const busy = TRAFFIC.some((v) => Math.hypot(v.x - mx, v.z - mz) < 22) || (pl.car && myCar && Math.hypot(myCar.x - mx, myCar.z - mz) < 22);
      if (busy) { q.wait = 1 + Math.random() * 1.5; return; }   // wait at the curb
      q.L = N; q.c = nc; q.cross = true; q.tx = t.x; q.tz = t.z; return; }
  }
  q.cross = false; if (Math.random() < 0.12) q.dir = -q.dir; if (Math.random() < 0.15) q.wait = 1 + Math.random() * 3;
  q.c = (c + q.dir + 4) % 4; const t = cornerXY(q.L, q.c); q.tx = t.x; q.tz = t.z;
}
for (let i = 0; i < 20; i++) { const p = makePerson(PED_LOOKS[i % PED_LOOKS.length]); const L = city.lots[(i * 5) % city.lots.length], c = i % 4, a = cornerXY(L, c), b = cornerXY(L, (c + 1) % 4), t = Math.random(); scene.add(p.root);
  const q = { p, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, sp: 1.1 + Math.random() * 0.4, hop: 0, L, c: (c + 1) % 4, dir: 1 }; q.tx = b.x; q.tz = b.z; PEDS.push(q); }

/* ---------- crime kit: police, DREAM ARMS, court, jail, prison ---------- */
const lotAt = (i, j) => city.lots.find((l) => l.i === i && l.j === j);
const ck = installCrime({ scene, city, camera, cam, inp, audio, chatter, SAVE, save, toast, pl, paintCash: () => paintCash(), copFoot: 18, copCars: 8, targets: () => (typeof G !== 'undefined' ? G.targets() : []),
  me: () => me, wear: (suit) => { scene.remove(me.root); me = makePerson(suit ? Object.assign({}, SAVE.look, suit, { hair: SAVE.look.hair, hairCol: SAVE.look.hairCol, body: SAVE.look.body }) : SAVE.look); scene.add(me.root); },
  night: () => LSKY.night, inCar: () => !!pl.car, car: () => myCar, exitCar: () => { if (pl.car) enterExit(); }, peds: () => PEDS, traffic: () => TRAFFIC,
  blocks: { arms: lotAt(...CRIME_BLOCKS.arms), pd: lotAt(...CRIME_BLOCKS.pd), court: lotAt(...CRIME_BLOCKS.court), prison: lotAt(...CRIME_BLOCKS.prison) },
  names: { arms: 'DREAM ARMS', pd: 'DREAM CITY PD', court: 'DREAM CITY COURT', prison: 'DREAM STATE PRISON', city: 'Dream City' },
  spawn: () => ({ x: DEALER.x + 6, z: DEALER.z - 4 }), moved: () => { cam.init = false; }, onArrest: () => { clearCh(); phToggle(false); PH.offers = []; phNote(null); }, playing: () => state === 'play' });

/* ---------- ICE BOX JEWELERS + DRIP CITY THREADS: try things on (turning preview), buy them, wear them ----------
   Bought items live in SAVE.ward; what you wear is just part of SAVE.look, so other players see it too. */
SAVE.ward = SAVE.ward || []; if (SAVE.look.chain === true && !SAVE.ward.includes('ch_gold')) SAVE.ward.push('ch_gold');
const SLOT_OFF = { chain: { chain: false, cuban: false }, watch: { watch: false }, ears: { ears: false }, rings: { rings: false }, grill: { grill: false }, shades: { shades: false }, cap: { cap: false } };
const JEWELRY = [
  { id: 'ch_gold', slot: 'chain', name: 'Gold rope chain', price: 400, set: { chain: true, cuban: false } }, { id: 'ch_silver', slot: 'chain', name: 'Silver chain', price: 300, set: { chain: 'silver', cuban: false } },
  { id: 'ch_rose', slot: 'chain', name: 'Rose gold chain', price: 500, set: { chain: 'rose', cuban: false } }, { id: 'ch_cuban', slot: 'chain', name: 'Cuban link (double)', price: 1800, set: { chain: 'gold', cuban: true } },
  { id: 'ch_iced', slot: 'chain', name: 'Iced-out chain + diamond', price: 2500, set: { chain: 'iced', cuban: true } },
  { id: 'w_gold', slot: 'watch', name: 'Gold watch', price: 600, set: { watch: 'gold' } }, { id: 'w_silver', slot: 'watch', name: 'Silver watch', price: 450, set: { watch: 'silver' } }, { id: 'w_iced', slot: 'watch', name: 'Iced-out watch', price: 3000, set: { watch: 'iced' } },
  { id: 'e_studs', slot: 'ears', name: 'Gold studs', price: 150, set: { ears: 'studs' } }, { id: 'e_hoops', slot: 'ears', name: 'Gold hoops', price: 250, set: { ears: 'hoops' } }, { id: 'e_dia', slot: 'ears', name: 'Diamond studs', price: 1200, set: { ears: 'diamonds' } },
  { id: 'r_gold', slot: 'rings', name: 'Gold rings', price: 200, set: { rings: 'gold' } }, { id: 'r_iced', slot: 'rings', name: 'Iced rings', price: 900, set: { rings: 'iced' } },
  { id: 'g_gold', slot: 'grill', name: 'Gold grill', price: 700, set: { grill: 'gold' } }, { id: 'g_iced', slot: 'grill', name: 'Iced grill', price: 2000, set: { grill: 'iced' } },
  { id: 's_gold', slot: 'shades', name: 'Gold-frame shades', price: 180, set: { shades: 'gold' } },
];
const CLOTHES = [
  { id: 't_jacket', slot: 'top', name: 'Track jacket', price: 0, set: { top: 'jacket' } }, { id: 't_tank', slot: 'top', name: 'Tank top', price: 0, set: { top: 'tank' } },
  { id: 't_tee', slot: 'top', name: 'Graphic tee', price: 60, set: { top: 'tee' } }, { id: 't_hoodie', slot: 'top', name: 'Pullover hoodie', price: 120, set: { top: 'hoodie' } }, { id: 't_puffer', slot: 'top', name: 'Puffer jacket', price: 350, set: { top: 'puffer' } },
  { id: 'h_cap', slot: 'cap', name: 'Snapback cap', price: 0, set: { cap: true, capStyle: 'cap' } }, { id: 'h_beanie', slot: 'cap', name: 'Beanie', price: 45, set: { cap: true, capStyle: 'beanie' } },
];
const COLORWAYS = [['topCol', 'Top color', ['#d22b3a', '#2a6fd6', '#111111', '#ffffff', '#2a9d8f', '#9b59ff', '#ffb300', '#ff78c8', '#7a7a80', '#3a5a2a', '#e8d8b0']], ['topCol2', 'Logo / trim', ['#e23a5a', '#ffffff', '#ffd60a', '#22e6ff', '#111111', '#7dff6a']], ['pants', 'Pants', ['#25304a', '#111111', '#3a2a20', '#7a7a80', '#e8e2d0', '#2a5a3a', '#6a2a3a']], ['shoes', 'Shoes', ['#f4f4f4', '#111111', '#d22b3a', '#ffd60a', '#22e6ff', '#ff4fd8', '#7dff6a']], ['capCol', 'Hat color', ['#121212', '#d22b3a', '#2a6fd6', '#ffd60a', '#ffffff', '#9b59ff', '#2a5a3a']]];
const owns = (it) => it.price === 0 || SAVE.ward.includes(it.id), wearing = (look, it) => Object.entries(it.set).every(([k, v]) => (look[k] ?? false) === v || (k === 'capStyle' && v === 'cap' && !look.capStyle));
let BOUT = null, TRY = null;
function boutDraw() {
  const B = BOUT, sw = (c) => `<span style="display:inline-block;width:14px;height:14px;border-radius:50%;vertical-align:-2px;margin-right:6px;background:${c};box-shadow:0 0 0 2px rgba(255,255,255,.25)"></span>`;
  let h = `<p class="sub" style="margin:0 0 6px">${B.hello} · <b style="color:#7dff6a">$${SAVE.cash.toLocaleString()}</b></p>`;
  const groups = {}; for (const it of B.items) (groups[it.slot] = groups[it.slot] || []).push(it);
  for (const [slot, items] of Object.entries(groups)) {
    h += `<h4 class="bh">${{ chain: 'CHAINS', watch: 'WATCHES', ears: 'EARRINGS', rings: 'RINGS', grill: 'GRILLS', shades: 'SHADES', top: 'TOPS', cap: 'HATS' }[slot]}</h4>`;
    for (const it of items) { const own = owns(it), on = wearing(TRY, it), saved = wearing(SAVE.look, it);
      h += `<div class="bi ${on ? 'on' : ''}" data-try="${it.id}"><div><b>${it.name}</b><small>${own ? (saved ? 'WEARING' : 'OWNED') : '$' + it.price.toLocaleString()}</small></div>${own ? `<button class="opt" data-wear="${it.id}">${saved ? '✓ ON' : 'WEAR'}</button>` : `<button class="opt buy" data-buy="${it.id}" ${SAVE.cash < it.price ? 'disabled' : ''}>BUY</button>`}</div>`; }
    if (SLOT_OFF[slot]) h += `<button class="opt off" data-off="${slot}">${slot === 'cap' ? 'NO HAT' : 'TAKE OFF ' + slot.toUpperCase()}</button>`;
  }
  if (B.colors) h += '<h4 class="bh">COLORWAYS (FREE)</h4>' + COLORWAYS.map(([k, n, cs]) => `<div class="srow"><span>${n}</span><div>${cs.map((c) => `<button class="opt ${TRY[k] === c ? 'on' : ''}" data-col="${k}" data-v="${c}" style="background:${c}"></button>`).join('')}</div></div>`).join('');
  $('crRows').innerHTML = h;
  const tryIt = (look) => { TRY = look; stage.show(TRY, {}, { x: pl.x, z: pl.z }); boutDraw(); };
  $('crRows').querySelectorAll('[data-try]').forEach((el) => (el.onclick = (e) => { if (e.target.closest('button')) return; const it = B.items.find((x) => x.id === el.dataset.try); tryIt(Object.assign({}, TRY, it.set)); }));
  $('crRows').querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => { const it = B.items.find((x) => x.id === b.dataset.buy); if (SAVE.cash < it.price) { toast('Not enough cash'); return; } SAVE.cash -= it.price; SAVE.ward.push(it.id); Object.assign(SAVE.look, it.set); save(); paintCash(); beep(990); chatter.say(B.clerk.p, B.thanks[Math.floor(Math.random() * B.thanks.length)]); toast(`${it.name} is yours`); tryIt(Object.assign({}, SAVE.look)); }));
  $('crRows').querySelectorAll('[data-wear]').forEach((b) => (b.onclick = () => { const it = B.items.find((x) => x.id === b.dataset.wear); Object.assign(SAVE.look, it.set); save(); tryIt(Object.assign({}, SAVE.look)); }));
  $('crRows').querySelectorAll('[data-off]').forEach((b) => (b.onclick = () => { Object.assign(SAVE.look, SLOT_OFF[b.dataset.off]); save(); tryIt(Object.assign({}, SAVE.look)); }));
  $('crRows').querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { SAVE.look[b.dataset.col] = b.dataset.v; save(); tryIt(Object.assign({}, SAVE.look)); }));
}
function openBoutique(B) {
  BOUT = B; TRY = Object.assign({}, SAVE.look); document.body.classList.remove('playing'); state = 'create'; $('creator').classList.add('on'); $('crTitle').textContent = B.name; $('crDone').textContent = 'DONE';
  stage.show(TRY, {}, { x: pl.x, z: pl.z }); boutDraw(); chatter.say(B.clerk.p, B.hi);
}
function closeBoutique() { BOUT = null; TRY = null; $('creator').classList.remove('on'); stage.hide(); rebuildMe(); panel(null); }
const BOUTIQUES = [], SPARKLE = [];
{ const mk = (blk, name, short, icon, color, col, signCol, clerkLook, clerkName, hello, hi, thanks, items, colors) => { const L = lotAt(...blk), P = ck.storefront(L.x0 + 31, L.z0 + 4, 30, 22, 10, col, name, signCol, clerkLook, clerkName, 'boutique', short.toLowerCase().replace(/\W+/g, ''));
    Object.assign(P, { icon, color, label: short.toUpperCase(), onOpen: () => openBoutique(B) }); const B = { P, name, short, icon, hello, hi, thanks, items, colors, clerk: P.clerk, L }; BOUTIQUES.push(B); return B; };
  const J = mk(SHOP_BLOCKS.jewelry, 'ICE BOX JEWELERS', 'Ice Box Jewelers', '💎', '#7fe8ff', '#1a1f2e', '#0f6a8a', { body: 'female', skin: 3, hair: 'bun', hairCol: '#1d1410', top: 'jacket', topCol: '#111111', topCol2: '#ffd60a', pants: '#111111', cap: false, chain: 'iced', ears: 'diamonds', watch: 'gold', rings: 'iced' }, 'JEWELER: DIAMOND DANA',
    'Dana: "Everything in the case shines. Tap a piece to try it on."', 'Let me see you shine.', ['Now THAT catches the light.', 'You wear it well.', 'Ice looks good on you.'], JEWELRY, false);
  const C = mk(SHOP_BLOCKS.clothes, 'DRIP CITY THREADS', 'Drip City Threads', '👕', '#ff4fd8', '#f2e9e4', '#ff4fd8', { skin: 1, hair: 'twists', hairCol: '#1d1410', hl: '#ff78c8', top: 'puffer', topCol: '#ff4fd8', topCol2: '#111111', pants: '#111111', shoes: '#ffffff', cap: true, capStyle: 'beanie', capCol: '#111111', chain: 'silver', shades: 'gold' }, 'STYLIST: RICO',
    'Rico: "Try anything on. Colors are free."', 'What are we feeling today?', ['Drip confirmed.', 'Fresh. Very fresh.', 'Now you look like Dream City.'], CLOTHES, true);
  // window displays: sparkling case for the jeweler, mannequins for the clothes shop
  { const X = J.L.x0 + 31, Z = J.L.z0 + 4; const cs = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 1), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.4 })); cs.position.set(X - 9, 0.75, Z - 0.6); scene.add(cs);
    for (let k = 0; k < 6; k++) { const g = new THREE.Mesh(k % 2 ? new THREE.OctahedronGeometry(0.16, 0) : new THREE.TorusGeometry(0.16, 0.04, 8, 18), new THREE.MeshStandardMaterial({ color: k % 3 ? '#ffcc33' : '#e8fbff', metalness: 0.55, roughness: 0.2, emissive: k % 3 ? '#ffcc33' : '#e8fbff', emissiveIntensity: 0.6 })); g.position.set(X - 11.3 + k * 0.9, 1.45, Z - 0.6); g.userData.spin = 1; scene.add(g); SPARKLE.push(g); }
    ck.sign('DIAMONDS · CHAINS', X, 5.4, Z + 3.65, 12, '#0b0f1a', '#7fe8ff', Math.PI); }
  { const X = C.L.x0 + 31, Z = C.L.z0 + 4; [{ top: 'hoodie', topCol: '#d22b3a', topCol2: '#111111', cap: true, capStyle: 'beanie', capCol: '#111111', chain: 'gold' }, { top: 'puffer', topCol: '#ffb300', topCol2: '#111111', cap: false, shades: 'gold' }, { body: 'female', hair: 'long', top: 'tee', topCol: '#9b59ff', topCol2: '#ffffff', cap: false, ears: 'hoops' }].forEach((lk, k) => {
      const m = makePerson(Object.assign({ skin: 5, hair: 'fade', hairCol: '#e8e2d0', pants: '#111111', shoes: '#f4f4f4' }, lk)); m.root.position.set(X - 11 + k * 1.6, 0.25, Z - 0.8); m.root.rotation.y = Math.PI; scene.add(m.root); });
    ck.sign('HOODIES · PUFFERS · HATS', X, 5.4, Z + 3.65, 12, '#ffffff', '#ff4fd8', Math.PI); }
}


/* Original Zev DOD ground-floor residences. Existing reserved retail lots retain
   their shops and district IDs; residences occupy their unused rear courtyards. */
const HOMES = [];
function buildHome(L, luxury) {
  const x=L.x0+31,z=L.z0+45,W=24,D=18,H=3.4, group=new THREE.Group();
  const mats=new Map(), geo=new THREE.BoxGeometry(1,1,1);
  function box(w,h,d,dx,y,dz,col,solid=false) {
    if(!mats.has(col))mats.set(col,new THREE.MeshStandardMaterial({color:col,roughness:.82}));
    const m=new THREE.Mesh(geo,mats.get(col));m.scale.set(w,h,d);m.position.set(x+dx,y,z+dz);m.castShadow=m.receiveShadow=true;group.add(m);
    if(solid)city.solid(x+dx-w/2,z+dz-d/2,x+dx+w/2,z+dz+d/2,y+h/2,'bldg');
    return m;
  }
  const wall=luxury?'#d4c9b7':'#a28a78',floor=luxury?'#a77e55':'#806f5d';
  box(W,.08,D,0,.29,0,floor);
  box(W,.22,D,0,H+.35,0,'#55565a');
  box(W,H,.3,0,H/2+.25,-9,wall,true);
  for(const side of [-1,1]){
    box(.3,H,D,side*12,H/2+.25,0,wall,true);
    box(10.5,H,.3,side*6.75,H/2+.25,9,wall,true);
    box(5,.95,.08,side*6,1.85,9.18,'#526d7b');
    box(5.2,.12,.22,side*6,2.4,9.22,'#282d33');
  }
  box(3,.95,.3,0,3.18,9,wall,true);
  // Separate bedroom and bathroom, with open passages into the main living area.
  for(const side of [-1,1]){
    box(6,H,.22,side*9,H/2+.25,-1,wall,true);
    box(.22,H,8,side*6,H/2+.25,-5,wall,true);
    box(1.8,H,.22,side*3.1,H/2+.25,-1,wall,true);
  }
  // Bedroom: bed, headboard, pillows, wardrobe.
  box(3.2,.55,4,-9,.55,-5.8,'#4c413a',true);
  box(3.1,.25,3.8,-9,.95,-5.8,'#ded9d0');
  box(3.2,.95,.2,-9,1.1,-7.8,'#5b4639');
  for(const a of [-.8,.8])box(1.1,.18,.75,-9+a,1.16,-7,'#f3eee4');
  box(1.2,2.3,2,-10.8,1.4,-2.6,'#675442',true);
  // Bathroom: vanity, shower, toilet.
  box(2,.9,.7,9,.7,-8,'#ece9df',true);
  box(.8,.15,.5,9,1.23,-8,'#ffffff');
  box(1.8,.15,1.8,10,.35,-5.5,'#ddd9d0');
  box(.08,2,1.8,10.9,1.35,-5.5,'#8aa4ae');
  box(.7,.5,.85,7.5,.5,-7,'#eeeeea',true);
  // Kitchen, living area and storage cabinet.
  for(let k=0;k<4;k++){box(1.5,.9,.8,-2.25+k*1.5,.7,-8.2,'#60564c',true);box(1.5,.12,.9,-2.25+k*1.5,1.2,-8.2,'#d5d2c9');}
  box(1.1,2.1,1.1,4.5,1.3,-7.9,'#b9c0c4',true);
  box(4,.55,1.6,-8,.55,4,luxury?'#3e5260':'#686e61',true);
  box(4,.8,.35,-8,1.15,4.65,'#46505a');
  box(2.6,.45,1.25,-8,.52,1.6,'#735a43',true);
  box(3,.65,.7,-8,.58,-.35,'#383330',true);
  box(2.6,1.45,.12,-8,1.65,-.25,'#171d26');
  box(3,.9,1.1,9,.7,4,'#425565',true);
  for(let k=0;k<3;k++)box(.8,.45,.04,8+k,.8,4.58,'#8e9ba4');
  const light=new THREE.PointLight('#fff0d5',13,15,2);light.position.set(x,2.9,z+3);group.add(light);
  scene.add(group);mergeStatic(group);
  ck.sign(luxury?'DREAM LOFTS':'DREAM RESIDENCE',x,3.4,z+9.24,10,'#222a35','#ffffff',0);
  HOMES.push({x,z,entryZ:z+11,storageX:x+9,storageZ:z+2.7,name:luxury?'Dream Lofts':'Dream Residence'});
}
buildHome(lotAt(...SHOP_BLOCKS.clothes),false);
buildHome(lotAt(...SHOP_BLOCKS.jewelry),true);
function homeInside(){return HOMES.some(h=>Math.abs(pl.x-h.x)<11.7&&Math.abs(pl.z-h.z)<8.7);}
const RENT_DAY=86400000;
const RENT_RATES=[150,300];
function lifeData(){const d=SAVE.lifeV1||(SAVE.lifeV1={});d.leases=d.leases||{};return d;}
function leaseActive(i){return Number(lifeData().leases[i]||0)>Date.now();}
function lifeHTML(){
 const d=lifeData();
 return '<h4>HOUSING & EMPLOYMENT</h4>'+HOMES.map((h,i)=>'<div class="pcard"><b>'+h.name+'</b><small>$'+RENT_RATES[i]+' / 24 hours · '+(leaseActive(i)?'Active until '+new Date(d.leases[i]).toLocaleString():'Rent due')+'</small><button class="pbtn wide" data-life="rent:'+i+'">'+(leaseActive(i)?'RENEW':'RENT')+'</button></div>').join('')+
 '<div class="pcard"><b>Employment</b><small>Employer: '+(d.job==='taxi'?'Dream Ride':d.job==='delivery'?'Sunset Tacos':'Unemployed')+' · Completed shifts: '+(d.shifts||0)+'</small><div class="prow"><button class="pbtn" data-life="hire:taxi">TAXI</button><button class="pbtn" data-life="hire:delivery">DELIVERY</button></div><button class="pbtn wide" data-life="shift">START SHIFT</button><button class="pbtn wide" data-life="quit">RESIGN</button><small>Earn $50 additional wages for each successful matching job.</small></div>';
}
function lifeAction(a){
 if(state!=='play'||ck.custody()||ck.K.dead)return;
 const d=lifeData();
 if(a.startsWith('rent:')){const i=Number(a.slice(5));if(!Number.isInteger(i)||!RENT_RATES[i]||SAVE.cash<RENT_RATES[i]){toast('Not enough Dream Cash');return;}SAVE.cash-=RENT_RATES[i];d.leases[i]=Math.max(Date.now(),Number(d.leases[i])||0)+RENT_DAY;save();paintCash();toast('Rent paid');}
 else if(a==='hire:taxi'||a==='hire:delivery'){if(CH)return;d.job=a.slice(5);save();toast('Employment confirmed');}
 else if(a==='quit'){if(CH)return;delete d.job;save();}
 else if(a==='shift'){if(CH||!['taxi','delivery'].includes(d.job))return;phToggle(false);if(d.job==='taxi')startTaxi();else startDelivery();if(CH)CH.employment=d.job;}
}
function homeStorage(){
  if(!invReady()||!HOMES.some((h,i)=>leaseActive(i)&&Math.hypot(pl.x-h.storageX,pl.z-h.storageZ)<2.8))return null;
  const d=inventoryData();return d.home||(d.home={});
}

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
function finishCh(ok, msg) { const pay = ok ? CH.pay : 0; if (CH.rider) { const r = CH.rider; r.root.visible = true; setTimeout(() => scene.remove(r.root), 4000); CH.rider = null; } if (ok) { const d=lifeData(); if(CH.employment && CH.employment===d.job){SAVE.cash+=50;SAVE.stats.earned+=50;d.shifts=(d.shifts||0)+1;toast('Shift wages +$50');} SAVE.cash += pay; SAVE.done++; SAVE.stats.earned += pay; SAVE.stats[CH.job ? 'jobs' : 'challenges']++; save(); } toast(ok ? `${msg || CH.name + ' DONE'} +$${pay}` : msg || 'CHALLENGE FAILED', 2400); clearCh(); paintCash(); }
function updateCh(dt) {
  if (!CH) return; CH.t += dt; let line = '';
  if (CH.kind === 'race') { const q = CH.pts[CH.i]; target = q; CH.objs[CH.i].rotation.y += dt; const d = Math.hypot(q.x - (pl.car ? myCar.x : pl.x), q.z - (pl.car ? myCar.z : pl.z)); if (d < 6) { CH.objs[CH.i].visible = false; CH.i++; beep(880); if (CH.i >= CH.pts.length) { const t = CH.t; const best = SAVE.best.race; if (!best || t < best) SAVE.best.race = t; CH.pay = 400 + Math.max(0, Math.round((120 - t) * 5)); finishCh(true, `RACE ${t.toFixed(1)}s`); return; } CH.objs[CH.i].visible = true; } line = `CHECKPOINT ${CH.i + 1}/8 · ${CH.t.toFixed(1)}s · ${Math.round(d)}m`; target = q; }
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
const JOINED = Date.now();
function isHost() { if (window.__client) return false; if (!ch) return true; try { let best = [JOINED, meId]; for (const [k, v] of Object.entries(ch.presenceState())) { const j = v[0].joined ?? v[0].at; if (j < best[0] || (j === best[0] && k < best[1])) best = [j, k]; } return best[1] === meId; } catch (e) { return true; } }
function meta() { return { joined: JOINED, up: SAVE.crewUp, name: SAVE.name || 'Rider', crew: myCrew(), col: SAVE.crewCol, look: SAVE.look, car: SAVE.car, carCol: SAVE.carCol[SAVE.car] || null, at: Date.now() }; }
function netLook() { if (ch) try { Promise.resolve(ch.track(meta())).catch(() => {}); } catch (e) {} }
function netSend(m) { if (window.__tap) window.__tap(Object.assign({ from: meId }, m)); if (ch) try { Promise.resolve(ch.send({ type: 'broadcast', event: 'm', payload: Object.assign({ from: meId }, m) })).catch(() => {}); } catch (e) {} }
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
  else if (m.t === 'gsnap' || m.t === 'ghit' || m.t === 'gev') G.onMsg(m);
  else if (m.t === 'chat') feed(`${m.name}: ${m.text}`);
}
function crewView() { const mates = [...OTHERS.values()].filter((o) => o.meta && o.meta.crew === myCrew()); $('crewList').innerHTML = `<div class="crewHead" style="border-color:${SAVE.crewCol}">${myCrew().replace(/^SOLO-/, 'Solo: ')}</div>` + (mates.length ? mates.map((o) => `<div>● ${o.meta.name}</div>`).join('') : '<div class="dim">No crewmates online. Share your crew name so friends can join it.</div>') + `<div class="dim" style="margin-top:8px">Everyone in the city: ${[...OTHERS.values()].map((o) => o.meta.name).join(', ') || 'just you right now'}</div>` + G.html(); G.bind($('crewList'), crewView); }
let netT = 0;
function netTick(dt) { netT += dt; if (netT > 0.12 && ch) { netT = 0; const s = pl.car ? myCar : pl; netSend({ t: 'pos', x: +s.x.toFixed(2), z: +s.z.toFixed(2), yaw: +(pl.car ? myCar.yaw : pl.yaw).toFixed(2), sp: +(pl.car ? myCar.speed : pl.sp || 0).toFixed(1), car: !!pl.car }); }
  for (const o of OTHERS.values()) { if (o.tx === undefined) continue; const k = 1 - Math.exp(-dt * 8); o.x = lerp(o.x, o.tx, k); o.z = lerp(o.z, o.tz, k); o.yaw += wrapA(o.tyaw - o.yaw) * k;
    o.p.root.visible = !o.inCar || !!o.c.open; o.c.root.visible = o.inCar;
    if (o.inCar) { o.c.x = o.x; o.c.z = o.z; o.c.yaw = o.yaw; o.c.root.position.set(o.x, 0, o.z); o.c.root.rotation.y = o.yaw; if (o.c.open) seatRider(o.p, o.c, dt); } else { o.p.root.position.set(o.x, city.groundAt(o.x, o.z), o.z); o.p.root.rotation.y = o.yaw; animPerson(o.p, Math.abs(o.sp), dt); } } }

/* ---------- UI ---------- */
function toast(t, ms = 1800) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms); }
function feed(t) { const d = document.createElement('div'); d.className = 'kf'; d.textContent = t; $('feed').prepend(d); setTimeout(() => d.remove(), 6000); while ($('feed').children.length > 4) $('feed').lastChild.remove(); }
function paintCash() { $('cash').textContent = '$' + SAVE.cash.toLocaleString(); if (window.DC_PROG) window.DC_PROG.onCash(); }
let AC; function beep(f) { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.frequency.value = f; o.connect(g); g.connect(AC.destination); g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.start(t); o.stop(t + 0.2); } catch (e) {} }
function panel(id) { if (id && typeof PH !== 'undefined' && PH.open) phToggle(false); for (const p of ['title', 'menu', 'garage', 'crew', 'challenges', 'help', 'setup', 'keys']) $(p).classList.toggle('on', p === id); document.body.classList.toggle('playing', !id); if (id) { document.exitPointerLock?.(); state = id === 'title' || id === 'setup' ? 'title' : 'menu'; } else state = 'play'; }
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

/* character creator: live 3D preview + every style option */
const stage = new PreviewStage(scene, camera); let afterCreate = null;
function openCreator(then) {
  afterCreate = then || null; document.querySelectorAll('.scr').forEach((x) => x.classList.remove('on')); $('title').classList.remove('on'); document.body.classList.remove('playing'); state = 'create'; $('creator').classList.add('on');
  $('crTitle').textContent = then ? 'CREATE YOUR CHARACTER' : 'STYLE'; $('crDone').textContent = then ? 'ENTER THE CITY' : 'SAVE';
  styleEditor($('crRows'), SAVE.look, () => { save(); stage.show(SAVE.look); }); stage.show(SAVE.look, {}, { x: pl.x, z: pl.z });
}
$('crDone').onclick = () => { if (BOUT) return closeBoutique(); $('creator').classList.remove('on'); stage.hide(); rebuildMe(); const f = afterCreate; afterCreate = null; if (f) f(); else panel(null); };
/* garage / dealer */
function garageView() {
  const near = Math.hypot(DEALER.x - pl.x, DEALER.z - pl.z) < 60;
  $('garRows').innerHTML = Object.entries(CAR_MODELS).map(([k, M]) => { const own = SAVE.cars.includes(k); return `${k === 'dirt' ? '<p style="font:16px Anton,Impact,sans-serif;color:#ff6a1a;letter-spacing:1px;margin:10px 0 2px;text-align:left">🏍️ POWERSPORTS · DIRT BIKES + ATVS</p>' : ''}<div class="car ${SAVE.car === k ? 'on' : ''}"><i style="background:${SAVE.carCol[k] || M.col}"></i><div><b>${M.name}</b><small>Top ${Math.round(M.speed * 2.237)} mph · Accel ${M.accel}</small></div>${own ? `<button data-use="${k}">${SAVE.car === k ? 'DRIVING' : 'USE'}</button>` : `<button data-buy="${k}" ${near ? '' : 'disabled'}>$${M.price}</button>`}</div>`; }).join('') +
    `<div class="srow"><span>Paint</span><div>${['#e23a5a', '#2a6fd6', '#ffb300', '#9b59ff', '#111111', '#ffffff', '#2a9d8f', '#ff78c8'].map((c) => `<button class="opt" data-paint="${c}" style="background:${c}"></button>`).join('')}</div></div>` + (near ? '' : '<p class="dim">Buy new cars at DREAM MOTORS (the gold star on the map).</p>');
  document.querySelectorAll('[data-use]').forEach((b) => (b.onclick = () => { SAVE.car = b.dataset.use; save(); spawnMyCar(true); netLook(); garageView(); }));
  document.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => { const k = b.dataset.buy, M = CAR_MODELS[k]; if (SAVE.cash < M.price) { toast('Not enough Dream Cash'); return; } SAVE.cash -= M.price; SAVE.cars.push(k); SAVE.car = k; save(); paintCash(); spawnMyCar(true); netLook(); toast('You bought the ' + M.name + '!'); garageView(); }));
  document.querySelectorAll('[data-paint]').forEach((b) => (b.onclick = () => { SAVE.carCol[SAVE.car] = b.dataset.paint; save(); spawnMyCar(false); netLook(); garageView(); }));
}

/* ---------- update ---------- */
function update(dt) {
  T += dt;
  if (state === 'create') { stage.update(dt); return; }
  if (state !== 'play') { if (state === 'title' || (state === 'menu' && lobby.on)) { lobby.show(); lobby.update(dt); follow(lobby.g.position.x - 60, lobby.g.position.z); LSKY.update(dt, camera.position.x, camera.position.z); scene.environmentIntensity = 0.1 + 0.32 * (1 - Math.min(1, LSKY.night)); city.lampBulb.emissiveIntensity = 0.3 + 2.6 * Math.min(1, LSKY.night); city.lampPool.opacity = Math.min(1, LSKY.night * 1.3); } return; }
  if (lobby.on) lobby.hide();
  const look = inp.takeLook(), mv = inp.move();
  // Laser Tag sticks: the LOOK stick turns the view (|x|^1.3 curve); arrow keys turn on a keyboard
  const st = inp.stickTurn(), turn = st.yaw + inp.keyYaw() + ck.aimTurn(); const frozen = ck.state !== 'play' || ck.stunned() || ck.K.dead; look.dx += turn * dt / 0.0032; look.dy += st.pitch * dt / 0.0032;
  pl.dcd = Math.max(0, (pl.dcd || 0) - dt); $('tDash').innerHTML = pl.dcd > 0 ? `<b>${Math.ceil(pl.dcd)}</b>` : 'DASH'; $('tDash').classList.toggle('ready', !(pl.dcd > 0));
  if (pl.car) {
    const gas = frozen ? 0 : Math.max(0, -mv.y) + (inp.btn.gas ? 1 : 0), brake = Math.max(0, mv.y) + (inp.btn.brake ? 1 : 0);
    driveCar(myCar, { gas: Math.min(1, gas), brake: Math.min(1, brake), steer: -mv.x, hand: inp.k.has('Space') }, dt, city);
    if(myCar.modernBrake)myCar.modernBrake.emissiveIntensity=brake>0.1?3:.65;
    if (myCar.bump > 8) toast('BONK', 600);
    pl.x = myCar.x; pl.z = myCar.z;
    if (myCar.open) seatRider(me, myCar, dt);
    // camera swings behind the car unless the player is looking around
    if (Math.abs(look.dx) < 0.5 && !turn) cam.yaw += wrapA(myCar.yaw - cam.yaw) * Math.min(1, dt * 2.5);
    { const bf = innerWidth < innerHeight ? 74 : 62; if (Math.abs(camera.fov - bf) > 0.1) { camera.fov += (bf - camera.fov) * Math.min(1, dt * 10); camera.updateProjectionMatrix(); } document.body.classList.remove('ads'); }
    cam.update(myCar.x, 0, myCar.z, dt, look, { dist: 9 + Math.abs(myCar.speed) * 0.08, side: 0, h: 2.6, level: 0.3 });
    $('spd').textContent = Math.round(Math.abs(myCar.speed) * 2.237) + ' MPH';
  } else {
    const sp = frozen ? 0 : 5.5;   // Laser Tag movement: one steady speed, the stick push sets how fast
    const f = cam.forward(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    const vx = (f.x * -mv.y + rx * -mv.x) * sp, vz = (f.z * -mv.y + rz * -mv.x) * sp;
    const p = { x: pl.x + vx * dt, z: pl.z + vz * dt }; city.collide(p, 0.4, pl.y); pl.x = p.x; pl.z = p.z;
    const gnd = city.groundAt(pl.x, pl.z); if (inp.k.has('KeyC') && pl.ground) { pl.vy = 6; pl.ground = false; } pl.vy -= 18 * dt; pl.y += pl.vy * dt; if (pl.y <= gnd) { pl.y = gnd; pl.vy = 0; pl.ground = true; }
    pl.sp = Math.hypot(vx, vz); if (ck.armed()) { const fw = cam.forward(); pl.yaw += wrapA(Math.atan2(fw.x, fw.z) - pl.yaw) * Math.min(1, dt * 14); } else if (pl.sp > 0.3) pl.yaw += wrapA(Math.atan2(vx, vz) - pl.yaw) * Math.min(1, dt * 12);
    me.root.position.set(pl.x, pl.y, pl.z); me.root.rotation.y = pl.yaw; const armed = ck.armed() && ck.state === 'play', ads = armed && (inp.btn.aim || (inp.fs && inp.fs.m > 0.05)), zm = armed && ck.WEAPONS[ck.K.w].zoom;
    animPerson(me, pl.sp, dt, armed, !pl.ground, false, cam.pitch - 0.13);
    const baseFov = innerWidth < innerHeight ? 74 : 62, wantFov = baseFov * (ads ? (zm ? 0.4 : 0.76) : 1); camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 10); camera.updateProjectionMatrix();
    if (!ck.camOverride(dt)) cam.update(pl.x, pl.y, pl.z, dt, look, { dist: (ads ? (zm ? 1.8 : 2.6) : armed ? 3.8 : 4.6) * ((ck.indoors() || homeInside()) ? 0.72 : 1), side: ads ? 0.7 : armed ? 0.95 : 0.4, h: ads ? 1.55 : 1.6 });
    document.body.classList.toggle('ads', !!ads);
    $('spd').textContent = myCar && Math.hypot(myCar.x - pl.x, myCar.z - pl.z) < 4.5 ? 'PRESS E / CAR TO DRIVE' : '';
  }
  // coins
  for (let i = COINS.length - 1; i >= 0; i--) { const c = COINS[i]; c.m.rotation.z += dt * 3; if (Math.hypot(c.x - pl.x, c.z - pl.z) < (pl.car ? 2.6 : 1.4)) { scene.remove(c.m); COINS.splice(i, 1); SAVE.cash += 10; SAVE.coins++; paintCash(); beep(1200); if (CH && CH.kind === 'hunt') { CH.got++; if (CH.got >= CH.need) finishCh(true, 'ALL COINS'); } } }
  if (COINS.length < 10 && !(CH && CH.kind === 'hunt')) scatterCoins(30);
  // traffic: drives its lane, brakes for the player car and the player on foot
  for (const c of TRAFFIC) {
    const ahead = (x, z) => { const dx = x - c.x, dz = z - c.z, fwd = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), side = Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)); return fwd > 0 && fwd < 12 && side < 2.4; };
    let want = Math.min(c.v, SIG.stopCap(c)); if (ahead(pl.x, pl.z)) want = 0; for (const o of TRAFFIC) if (o !== c && ahead(o.x, o.z)) want = Math.min(want, 2);
    c.speed = lerp(c.speed, want, 1 - Math.exp(-dt * (want < c.speed ? 4 : 1))); c.s += c.dir * c.speed * dt;
    const lo = city.roadC(0) + 10, hi = city.roadC(city.N) - 10; if (c.s > hi) c.dir = -1, c.s = hi; if (c.s < lo) c.dir = 1, c.s = lo;
    c.lane = (c.alongX ? city.roadsZ : city.roadsX).reduce((a, b) => (Math.abs(b - c.lane) < Math.abs(a - c.lane) ? b : a)) + (c.alongX ? 1 : -1) * c.dir * 3.5;
    if (c.alongX) { c.x = c.s; c.z = c.lane; c.yaw = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2; } else { c.z = c.s; c.x = c.lane; c.yaw = c.dir > 0 ? 0 : Math.PI; }
    c.spin += c.speed * dt / 0.38; c.root.position.set(c.x, 0, c.z); c.root.rotation.y = c.yaw; c.wheels.forEach((w) => w.children.forEach((m) => (m.rotation.x = c.spin)));
    if (pl.car && Math.hypot(c.x - myCar.x, c.z - myCar.z) < 3.4) { myCar.speed *= -0.3; const a = Math.atan2(myCar.x - c.x, myCar.z - c.z); myCar.x += Math.sin(a) * 0.6; myCar.z += Math.cos(a) * 0.6; }
  }
  // pedestrians wander sidewalks and hop out of the way of cars
  for (const c of TRAFFIC) c.root.visible = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < Q.viewDist * 1.4;
  for (const q of PEDS) { if (q.down > 0) continue; const was = q.flee || 0; q.flee = Math.max(0, was - dt); if ((!q.L && !(q.flee > 0)) || (was > 0 && q.flee <= 0)) pedHome(q); if (q.fight > 0) { q.wait = 0; q.tx = pl.x; q.tz = pl.z; } else if (q.wait > 0) { q.wait -= dt; if (q.wait <= 0) pedNext(q); } const dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz); if (d < 0.8 && !(q.wait > 0) && !(q.fight > 0)) pedNext(q);
    let sp = q.sp; if (pl.car && Math.hypot(myCar.x - q.x, myCar.z - q.z) < 6) { const a = Math.atan2(q.x - myCar.x, q.z - myCar.z); q.x += Math.sin(a) * 6 * dt; q.z += Math.cos(a) * 6 * dt; sp = 5; }
    if (q.fight > 0) sp = d < 1.2 || q.flinch > 0 || q.wind > 0 ? 0 : 3.2; else if (q.flee > 0) sp = 4.5; else if (q.wait > 0 || d < 0.8) sp = 0; else if (q.cross) sp = q.sp * 1.5; const p = { x: q.x + (dx / (d || 1)) * sp * dt, z: q.z + (dz / (d || 1)) * sp * dt }; city.collide(p, 0.35); q.x = p.x; q.z = p.z;
    const far = Math.hypot(q.x - camera.position.x, q.z - camera.position.z) > Q.viewDist; q.p.root.visible = !far; if (far) continue;
    q.p.root.position.set(q.x, city.groundAt(q.x, q.z), q.z); q.p.root.rotation.y = Math.atan2(dx, dz); animPerson(q.p, sp, dt); if (q.fight > 0 || q.flinch > 0) { q.flinch = Math.max(0, (q.flinch || 0) - (q.fight > 0 ? 0 : dt)); ck.foePose(q); } }
  for (const d of DISTRICTS) d.cloth.rotation.y = Math.sin(T * 2 + d.x) * 0.3;
  for (const sc of SHOWCARS) { sc.car.root.rotation.y += dt * 0.35; sc.t.rotation.y += dt * 0.35; }
  for (const g of SPARKLE) { g.rotation.y += dt * 1.5; g.material.emissiveIntensity = 0.45 + Math.max(0, Math.sin(T * 3 + g.position.x * 7)) * 0.6; }
  for (const q of SELLERS) { const d = Math.hypot(pl.x - q.x, pl.z - q.z); if (d < 16) q.p.root.rotation.y += wrapA(Math.atan2(pl.x - q.x, pl.z - q.z) - q.p.root.rotation.y) * Math.min(1, dt * 4); animPerson(q.p, 0, dt); }
  const nearSeller = !pl.car && SELLERS.some((q) => Math.hypot(pl.x - q.x, pl.z - q.z) < 3.5); if (nearSeller && !$('spd').textContent) $('spd').textContent = 'E / CAR: TALK TO SALES';
  target = null; updateCh(dt); netTick(dt); ck.tick(dt, true); G.tick(dt); PROG.tick(dt); SIG.tick(dt, pl.car ? myCar : null); phoneTick(dt);
  // city sound + talking people
  { let cd = 1e9, cs = 0; for (const c of TRAFFIC) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < cd) { cd = d; cs = c.speed; } }
    const beach = 0, crowd = PEDS.filter((q) => Math.hypot(q.x - pl.x, q.z - pl.z) < 18).length, mvm = inp.move();
    audio.update(dt, { carDist: cd, carSpeed: cs, beach, people: crowd, mySpeed: pl.car ? Math.abs(myCar.speed) : 0, walking: !pl.car && pl.ground ? Math.hypot(mvm.x, mvm.y) : 0 });
    for (const c of TRAFFIC) if (c.speed < 0.5 && !c.honked && Math.hypot(c.x - pl.x, c.z - pl.z) < 12) { c.honked = 3; audio.honk(Math.hypot(c.x - pl.x, c.z - pl.z)); } else if (c.honked) c.honked = Math.max(0, c.honked - dt); }
  chatter.update(dt, [...PEDS, ...SELLERS], pl);
  // HUD
  follow(pl.x, pl.z); LSKY.update(dt, camera.position.x, camera.position.z); scene.environmentIntensity = 0.1 + 0.32 * (1 - Math.min(1, LSKY.night)); city.lampBulb.emissiveIntensity = 0.3 + 2.6 * Math.min(1, LSKY.night); city.lampPool.opacity = Math.min(1, LSKY.night * 1.3);
  const dots = [...G.dots(), ...[...OTHERS.values()].map((o) => ({ x: o.x, z: o.z, c: o.meta && o.meta.crew === myCrew() ? SAVE.crewCol : '#ff78c8', r: 4 })), { x: DEALER.x, z: DEALER.z, c: '#ffd60a', r: 6 }, ...DISTRICTS.map((d) => ({ x: d.x, z: d.z, c: TURF[d.id] ? TURF[d.id].col : '#999', r: 3 }))];
  if (myCar && !pl.car) dots.push({ x: myCar.x, z: myCar.z, c: '#22e6ff', r: 6, icon: '🚘' });
  for (const c of PARKED) if (c.own) dots.push({ x: c.x, z: c.z, c: '#22e6ff', r: 6, icon: '🚘' });
  dots.push(...ck.dots());
  dots[dots.findIndex((d) => d.x === DEALER.x && d.z === DEALER.z)] = { x: DEALER.x, z: DEALER.z, c: '#ffd60a', r: 7, icon: '🚗' };
  // GPS: challenge target > crime objective (court date, community service) > your own waypoint
  const nav = navTick(dt);
  if (gps.dest) dots.push({ x: gps.dest.x, z: gps.dest.z, c: '#c86bff', r: 8, edge: true, ring: true, icon: '📍' });
  map.s += ((pl.car ? 0.36 - Math.min(0.12, Math.abs(myCar.speed) * 0.004) : 0.55) - map.s) * Math.min(1, dt * 2);
  map.draw(pl.x, pl.z, cam.yaw, dots, { route: (g, s) => gps.drawRoute(g, s, Math.max(3, 9 * s)) });
  paintNav(nav);
  const here = DISTRICTS.find((d) => pl.x > d.L.x0 - 8 && pl.x < d.L.x1 + 8 && pl.z > d.L.z0 - 8 && pl.z < d.L.z1 + 8);
  $('where').innerHTML = `<b>${gps.name(gps.snap(pl.x, pl.z))}</b><br>${here ? `${here.name}${TURF[here.id] ? ' · ' + TURF[here.id].crew.replace(/^SOLO-/, '') : ' · unclaimed'}` : 'Dream City'}`;
  document.body.classList.toggle('driving', !!pl.car);
}

/* ---------- PHONE (same setup as Dirt Bike Crew): lock screen + apps, job offers that buzz in ---------- */
const PH = { open: false, app: 'home', offers: [], offerT: 20 }; let CALL = null;
const PROG = window.DC_PROG = installProgress({ SAVE, save, toast: (t, ms) => toast(t, ms), paintCash: () => paintCash(), beep: (f) => beep(f) });
SAVE.stats = Object.assign({ jobs: 0, challenges: 0, earned: 0 }, SAVE.stats || {});
const SIG = installSignals({ scene, city, pl, ck, toast: (t, ms) => toast(t, ms), SAVE, paintCash: () => paintCash() });
const G = installGangs({ net: { id: meId, send: (m) => netSend(m), host: isHost, look: () => netLook(), peers: () => [...OTHERS.entries()].filter(([, o]) => o.meta).map(([id, o]) => ({ id, x: o.x, z: o.z, car: !!o.inCar, crew: o.meta.crew, up: o.meta.up })) }, scene, city, pl, DISTRICTS, TURF, SAVE, save, toast, feed, ck, claim, paintTurf, myCrew, paintCash: () => paintCash() });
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
function inventoryMove(ammo,stored,total,limit,take) {
  const qty = Math.max(0, Math.min(30, take ? stored : ammo, take ? limit-ammo : 240-total));
  return {qty, ammo: ammo + (take ? qty : -qty), stored: stored + (take ? -qty : qty)};
}
/* Dream City inventory, release candidate 1. Uses the existing crime-kit ownership,
   live ammo and hotbar; only new storage and consumable data live in SAVE.inventoryV1. */
function inventoryData() {
  if (!SAVE.inventoryV1 || typeof SAVE.inventoryV1 !== 'object') SAVE.inventoryV1 = {};
  const d = SAVE.inventoryV1;
  if (!d.trunks || typeof d.trunks !== 'object') d.trunks = {};
  d.medkits = Math.max(0, Math.min(5, Math.floor(Number(d.medkits) || 0)));
  return d;
}
function invReady() { return state === 'play' && ck.state === 'play' && !ck.custody() && !ck.K.dead && !ck.stunned() && !pl.car; }
function invTrunk() {
  if (!invReady() || !myCar || !myCar.own || !SAVE.cars.includes(SAVE.car) || myCar.open || Math.hypot(pl.x-myCar.x,pl.z-myCar.z)>4.5 || Math.abs(myCar.speed || 0)>1) return null;
  const d = inventoryData();
  return d.trunks[SAVE.car] || (d.trunks[SAVE.car] = {});
}
function invStoreCount(trunk) { return ck.WEAPONS.reduce((sum,w)=>sum+Math.max(0,Math.floor(Number(trunk[w.id])||0)),0); }
function invNearArms() { const p = ck.PLACES.find(p=>p.kind==='arms'); return invReady() && p && Math.hypot(pl.x-p.x,pl.z-p.z)<5; }
function invHTML() {
  const d=inventoryData(), home=homeStorage(), trunk=home||invTrunk(), ready=invReady(), guns=ck.WEAPONS.map((w,i)=>({w,i})).filter(({w})=>SAVE.guns2[w.id]);
  const disabled = v=>v?'':'disabled';
  let html='<h4>INVENTORY / LOADOUT</h4><div class="pcard"><small>Equipment slot</small><b>'+ (ck.WEAPONS[ck.K.w]?.name || 'Unarmed')+'</b><small>Health '+Math.ceil(ck.K.hp)+'/100 · Armor '+Math.ceil(ck.K.sh)+'/100</small><button class="pbtn wide" data-inv="unequip" '+disabled(ready)+'>UNEQUIP / FISTS</button></div>';
  html+='<div class="pcard"><b>Backpack · medical supplies</b><small>First aid kit: restores up to 35 health. Capacity: '+d.medkits+'/5</small><div class="prow"><button class="pbtn yes" data-inv="heal" '+disabled(ready&&d.medkits>0&&ck.K.hp<100)+'>USE</button><button class="pbtn" data-inv="buy" '+disabled(invNearArms()&&d.medkits<5&&SAVE.cash>=30)+'>BUY $30</button></div><small>Purchase at the Dream Arms counter.</small></div>';
  html+='<div class="pcard"><b>'+(home?'Apartment cabinet':'Vehicle trunk')+'</b><small>'+ (trunk?'Connected · '+invStoreCount(trunk)+'/240 reserve rounds':'Stand beside your parked car or the blue cabinet inside Dream Residence or Dream Lofts.')+'</small></div>';
  html+='<div class="dcInvGrid">';
  for(const {w,i} of guns) {
    const a=ck.AMMO[w.id], count=trunk?Math.max(0,Math.floor(Number(trunk[w.id])||0)):0;
    html+='<section class="pcard dcInvItem"><b>'+w.icon+' '+w.name+'</b><small>'+w.desc+'</small><small>Loaded '+a.mag+'/'+w.mag+' · Reserve '+a.res+'</small><button class="pbtn wide" data-inv="equip:'+i+'" '+disabled(ready&&ck.K.w!==i)+'>'+ (ck.K.w===i?'EQUIPPED':'EQUIP')+'</button>';
    if(trunk) html+='<small>In storage: '+count+'</small><div class="prow"><button class="pbtn" data-inv="store:'+i+'" '+disabled(a.res>0&&invStoreCount(trunk)<240)+'>STORE</button><button class="pbtn" data-inv="take:'+i+'" '+disabled(count>0&&a.res<w.reserve)+'>TAKE</button></div>';
    html+='</section>';
  }
  html+='</div>';
  if(!guns.length) html+='<div class="pcard"><small>No purchased weapons. Existing equipment from Dream Arms appears here.</small></div>';
  return html+'<div class="pcard"><b>Current mission</b><small>'+(CH?CH.name:'No active challenge')+'</small></div><div class="pfoot">Transfers up to 30 reserve rounds. Apartment cabinet is shared between your two residences; storage is saved locally.</div>';
}
function invAction(action) {
  if(!invReady()) { toast('Inventory actions unavailable right now'); return; }
  const d=inventoryData();
  if(action==='unequip'){ck.pickWeapon(-1);return;}
  if(action==='buy'){
    if(!invNearArms()||d.medkits>=5||SAVE.cash<30)return;
    SAVE.cash-=30;d.medkits++;save();paintCash();toast('First aid kit purchased');return;
  }
  if(action==='heal'){
    if(d.medkits<1||ck.K.hp>=100)return;
    d.medkits--;ck.K.hp=Math.min(100,ck.K.hp+35);save();toast('First aid used');return;
  }
  const [op,raw]=action.split(':'),i=Number(raw),w=ck.WEAPONS[i];
  if(!Number.isInteger(i)||!w||!SAVE.guns2[w.id])return;
  if(op==='equip'){ck.pickWeapon(i);return;}
  if(op!=='store'&&op!=='take')return;
  const trunk=homeStorage()||invTrunk(),a=ck.AMMO[w.id];if(!trunk||!a||ck.K.reload>0)return;
  const v=inventoryMove(a.res,Math.max(0,Math.floor(Number(trunk[w.id])||0)),invStoreCount(trunk),w.reserve,op==='take');
  if(!v.qty)return;
  a.res=v.ammo;trunk[w.id]=v.stored;SAVE.ammo2=ck.AMMO;save();toast(v.qty+' reserve rounds '+(op==='take'?'retrieved':'stored'));
}

function phDraw() {
  $('phClock').textContent = nowStr(); const badge = PH.offers.length; $('phBadge').style.display = badge ? 'block' : 'none'; $('phBadge').textContent = badge; $('hPhone').classList.toggle('buzz', !!badge && !PH.open);
  if (!PH.open) return; const el = $('phScr'); let h = ''; const W = ck.police.stars;
  const app = (id, ic, name, b) => `<button class="pa" data-app="${id}"><span class="pi">${ic}${b ? `<i>${b}</i>` : ''}</span>${name}</button>`;
  const cur = CH ? `<div class="pcard cur"><b>${CH.name}</b><small>${$('chLine').textContent}</small><div class="prow"><button class="pbtn no" data-quit="1">QUIT</button></div></div>` : '';
  if (PH.app === 'home') {
    h = `<div class="plock"><div class="pt">${nowStr()}</div><div class="pd">${new Date().toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}</div><div class="pw">${WX} · Dream City</div><div class="pw" style="color:#7dff6a">${money(SAVE.cash)} Dream Cash</div>${W ? `<div class="pw" style="color:#ffd60a">${'★'.repeat(W)} WANTED</div>` : SAVE.warrant ? '<div class="pw" style="color:#ff6b6b">WARRANT OUT</div>' : ''}</div>
      <div class="pgrid">${app('jobs', '💼', 'Jobs', badge)}${app('challenges', '🏁', 'Challenges')}${app('crew', '🏴', 'Crew')}${app('calls', '📞', 'Calls')}${app('map', '🗺️', 'Maps')}${app('garage', '🚗', 'Garage')}${app('inventory', '🎒', 'Inventory')}${app('life', '🏠', 'Housing & Work')}${app('bank', '💰', 'Bank')}${app('record', '🚨', 'Record', SAVE.warrant ? '!' : '')}${app('settings', '⚙️', 'Settings')}</div>`;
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
    h = `<h4>CREW</h4><div class="pcard"><b style="color:${SAVE.crewCol}">${myCrew().replace(/^SOLO-/, 'Solo: ')}</b><small>Districts held</small><div class="ppay">${mine} / ${DISTRICTS.length}</div></div><div class="plist">` + (mates.length ? mates.map((o) => `<div class="pfr"><span class="pav sm" style="background:${SAVE.crewCol}">${(o.meta.name || '?')[0]}</span><div><b>${o.meta.name}</b><small>online now</small></div></div>`).join('') : '<div class="pcard"><small>No crewmates online. Share your crew name with friends.</small></div>') + '</div>' + G.html();
  } else if (PH.app === 'calls') {
    h = '<h4>CALLS</h4><div class="plist">' + CONTACTS.map((c) => `<div class="pfr"><span class="pav sm" style="background:${c.col}">${c.av}</span><div><b>${c.name}</b><small>${c.line}</small></div><button class="pbtn yes" data-call="${c.id}">CALL</button></div>`).join('') + '</div>';
  } else if (PH.app === 'call') {
    h = `<div class="pcall"><div class="pav">${CALL.who[0]}</div><b>${CALL.who}</b><small>${CALL.text}</small><div class="prow"><button class="pbtn no" data-app="calls">HANG UP</button></div></div>`;
  } else if (PH.app === 'map') {
    const nv = gps.info; MAPV.follow = MAPV.follow ?? true;
    h = `<h4>MAPS</h4><div class="pmapw"><canvas id="phMap" width="520" height="560"></canvas><div class="pmz"><button data-mz="1">＋</button><button data-mz="-1">－</button><button data-mz="0">◎</button></div></div>`
      + (nv ? `<div class="pcard cur pnav2"><b>${nv.arrow} ${nv.text}</b><small>${nv.sub} · ${feet(nv.dist)} · ${Math.max(1, Math.round(nv.eta / 60))} min</small><div class="prow"><button class="pbtn no" data-gps="clear">END ROUTE</button></div></div>` : '<div class="pfoot" style="margin:4px 0 8px">Tap the map to drop a pin and get directions.</div>')
      + '<div class="pdest">' + DESTS().map((d, k) => `<button class="pbtn" data-gps="${k}">${d.icon} ${d.name}</button>`).join('') + '</div>';
  } else if (PH.app === 'garage') {
    h = '<h4>GARAGE</h4>' + SAVE.cars.map((k) => `<div class="pfr"><div><b>${CAR_MODELS[k].name}</b><small>${SAVE.car === k ? 'Current ride' : ''}</small></div><button class="pbtn yes" data-car="${k}">CALL IT</button></div>`).join('') + '<div class="pfoot">Buy more at Dream Motors.</div>';
  } else if (PH.app === 'life') {
    h=lifeHTML();
  } else if (PH.app === 'inventory') {
    h = invHTML();
  } else if (PH.app === 'bank') {
    const guns = ck.WEAPONS.filter((w) => SAVE.guns2[w.id]).map((w) => w.name);
    h = `<h4>BANK</h4><div class="pcard"><small>Balance</small><div class="ppay">${money(SAVE.cash)}</div></div><div class="pcard"><small>Earned from jobs + challenges</small><b>${money(SAVE.stats.earned)}</b><small>Jobs ${SAVE.stats.jobs} · Challenges ${SAVE.stats.challenges} · Coins ${SAVE.coins}</small></div><div class="pcard"><small>Cars</small><b>${SAVE.cars.map((k) => CAR_MODELS[k].name).join(', ')}</b><small>Guns</small><b>${guns.join(', ') || 'None yet'}</b></div>`;
  } else if (PH.app === 'record') {
    h = `<h4>RECORD · DREAM CITY PD</h4><div class="pcard"><small>Wanted level</small><div class="ppay">${W ? '★'.repeat(W) : 'CLEAN'}</div></div>`
      + `<div class="pcard"><small>Warrant</small><b style="color:${SAVE.warrant ? '#ff6b6b' : '#7cff6b'}">${SAVE.warrant ? 'ACTIVE · ' + SAVE.warrant.why : 'None'}</b>${SAVE.court ? `<small>Court date in ${Math.max(0, Math.ceil((SAVE.court.due - Date.now()) / 1000))} s. Go to the courthouse.</small>` : ''}</div>`
      + `<div class="pcard"><small>Pending charges</small>${(SAVE.pending || []).length ? (SAVE.pending || []).map((c) => `<b>${c.why || c}</b>`).join('') : '<b>None</b>'}<small>Priors: ${SAVE.priors || 0}</small></div><div class="pfoot">Call Attorney Lee to recall a warrant, or Sgt. Reyes to pay a 1-2 star fine.</div>`;
  } else if (PH.app === 'settings') {
    h = `<h4>SETTINGS</h4><button class="pbtn wide" data-set="sound">CITY SOUND: ${audio.on ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="voices">NPC VOICES: ${chatter.voices ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="gfx">GRAPHICS: ${Q.label} · ${Math.round(Q.fps)} FPS</button><button class="pbtn wide" data-set="gpsv">GPS VOICE: ${SAVE.gpsVoice !== false ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="menu">OPEN MENU</button>`;
  }
  el.innerHTML = h;
  el.querySelectorAll('[data-life]').forEach(b=>b.onclick=()=>{lifeAction(b.dataset.life);phDraw();});
  el.querySelectorAll('[data-inv]').forEach(b=>b.onclick=()=>{invAction(b.dataset.inv);phDraw();});
  el.querySelectorAll('[data-app]').forEach((b) => (b.onclick = () => phApp(b.dataset.app)));
  el.querySelectorAll('[data-acc]').forEach((b) => (b.onclick = () => acceptOffer(PH.offers.find((o) => o.id === b.dataset.acc))));
  el.querySelectorAll('[data-dec]').forEach((b) => (b.onclick = () => declineOffer(PH.offers.find((o) => o.id === b.dataset.dec))));
  el.querySelectorAll('[data-gig]').forEach((b) => (b.onclick = () => { if (ck.custody()) return; phToggle(false); GIGS.find((g) => g.kind === b.dataset.gig).go(); }));
  G.bind(el, phDraw); el.querySelectorAll('[data-quit]').forEach((b) => (b.onclick = () => { clearCh(); phDraw(); }));
  el.querySelectorAll('[data-call]').forEach((b) => (b.onclick = () => { const c = CONTACTS.find((x) => x.id === b.dataset.call); beep(700); phSay(c.name.split(' · ')[0], c.line); setTimeout(() => c.act(), 600); }));
  el.querySelectorAll('[data-car]').forEach((b) => (b.onclick = () => { SAVE.car = b.dataset.car; save(); if (pl.car) enterExit(); spawnMyCar(true); netLook(); toast(`Your ${CAR_MODELS[SAVE.car].name} pulled up`); phToggle(false); }));
  el.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => { const k = b.dataset.set; if (k === 'sound') { audio.start(); audio.toggle(); } else if (k === 'voices') chatter.toggleVoices(); else if (k === 'gfx') { const L = ['auto', 'high', 'medium', 'low', 'potato'], n = L[(L.indexOf(Q.mode) + 1) % L.length]; Q.set(n); SAVE.gfx = n; save(); toast('Graphics: ' + Q.label); } else if (k === 'gpsv') { SAVE.gpsVoice = !(SAVE.gpsVoice !== false); gps.o.voice = SAVE.gpsVoice; save(); } else { phToggle(false); panel('menu'); return; } phDraw(); }));
  el.querySelectorAll('[data-mz]').forEach((b) => (b.onclick = () => { const v = +b.dataset.mz; if (v) MAPV.z = clamp(MAPV.z * (v > 0 ? 1.35 : 0.74), 0.25, 2.6); else { MAPV.follow = true; MAPV.z = 1.4; } }));
  el.querySelectorAll('[data-gps]').forEach((b) => (b.onclick = () => { const v = b.dataset.gps; if (v === 'clear') { WP = null; gps.clear(); } else { const d = DESTS()[+v]; setPin(d.x, d.z, d.name); } phDraw(); }));
  if (PH.app === 'map') { drawBigMap(); mapInput(); }
}
/* ---------- GPS + MAPS ---------- */
const gps = new GPS(scene, city, { col: '#c86bff', voice: SAVE.gpsVoice !== false });
let WP = null;   // your own pin (from the Maps app)
const MAPV = { cx: 0, cz: 0, z: 1.4, follow: true };
function DESTS() {
  const P = (k) => ck.PLACES.find((p) => p.kind === k), L = [];
  if (gps.dest && !WP) L.push({ icon: '🎯', name: 'Objective', x: gps.dest.x, z: gps.dest.z });
  for (const B of BOUTIQUES) L.push({ icon: B.icon, name: B.short, x: B.P.x, z: B.P.z });
  for(const h of HOMES)L.push({icon:'🏠',name:h.name,x:h.x,z:h.entryZ});
  L.push({ icon: '🚗', name: 'Dream Motors', x: DEALER.x, z: DEALER.z }, { icon: '🔫', name: 'Dream Arms', x: P('arms').x, z: P('arms').z }, { icon: '🚓', name: 'Dream City PD', x: P('pd').x, z: P('pd').z }, { icon: '⚖️', name: 'Courthouse', x: P('court').x, z: P('court').z });
  if (myCar && !pl.car) L.push({ icon: '🚘', name: 'Your car', x: myCar.x, z: myCar.z, car: true });
  const open = DISTRICTS.filter((d) => turfOwner(d.id) !== myCrew()).sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0]; if (open) L.push({ icon: '🏴', name: 'Nearest turf', x: open.x, z: open.z });
  if (COINS.length) { const c = COINS.slice().sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0]; L.push({ icon: '🪙', name: 'Nearest coin', x: c.x, z: c.z }); }
  L.push({ icon: '🌴', name: 'The beach', x: city.roadC(0) - 20, z: 0 });
  return L;
}
function setPin(x, z, label) { const s = gps.snap(x, z); WP = { x: s.d < 12 ? x : s.x, z: s.d < 12 ? z : s.z, label: label || gps.name(s) }; gps.t = 0; toast(`GPS: ${WP.label}`, 1200); beep(990); }
function navTick(dt) {
  // priority: your own pin > challenge target > crime objective > crew under attack > court date
  const raid = G.alert(), court = SAVE.court ? ck.PLACES.find((p) => p.kind === 'court') : null;
  const goal = ck.custody() ? null : WP ? WP : target ? { x: target.x, z: target.z, label: CH ? CH.name : 'Target' } : ck.K.goal ? { x: ck.K.goal.x, z: ck.K.goal.z, label: 'Objective' } : raid ? raid : court ? { x: court.x, z: court.z, label: 'Court date · Courthouse' } : null;
  if (!goal) { gps.clear(); return null; }
  gps.set(goal, goal.label); const sp = pl.car ? Math.abs(myCar.speed) : 5.5, nav = gps.update(dt, { x: pl.car ? myCar.x : pl.x, z: pl.car ? myCar.z : pl.z }, sp, T);
  if (goal === WP && nav && nav.dist < 10) { toast(`You have arrived · ${WP.label}`, 2000); WP = null; gps.clear(); }
  return nav;
}
function paintNav(nav) {
  const el = $('gpsBar'); if (!nav || state !== 'play') { el.classList.remove('on'); return; }
  el.classList.add('on'); el.classList.toggle('soon', nav.turn !== 'arrive' && nav.near < 45);
  $('gpsA').textContent = nav.arrow; $('gpsT').textContent = nav.text; $('gpsS').textContent = nav.sub; $('gpsE').textContent = `${feet(nav.dist)} · ${Math.max(1, Math.round(nav.eta / 60))} min${nav.then ? ' · ' + nav.then : ''}`; el.classList.toggle('rer', !!nav.reroute);
}
function paintMapCard() { const c = document.querySelector('.pnav2'); if (c && gps.info) { c.querySelector('b').textContent = `${gps.info.arrow} ${gps.info.text}`; c.querySelector('small').textContent = `${gps.info.sub} · ${feet(gps.info.dist)} · ${Math.max(1, Math.round(gps.info.eta / 60))} min`; } else if (!!c !== !!gps.info) phDraw(); }
function drawBigMap() {
  const cv = $('phMap'); if (!cv) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height, z = MAPV.z;
  if (MAPV.follow) { MAPV.cx = pl.car ? myCar.x : pl.x; MAPV.cz = pl.car ? myCar.z : pl.z; }
  const X = (x) => (x - MAPV.cx) * z + W / 2, Y = (v) => (v - MAPV.cz) * z + H / 2;
  g.fillStyle = '#e4ded0'; g.fillRect(0, 0, W, H); g.fillStyle = '#3a9ad0'; g.fillRect(0, 0, X(city.roadC(0) - city.RW * 0.2), H);
  g.fillStyle = '#f1d9a0'; g.fillRect(X(city.roadC(0) - city.RW * 0.2 - 40), 0, 40 * z, H);
  for (const d of DISTRICTS) { const o = TURF[d.id]; g.fillStyle = o ? o.col : '#cfc8b6'; g.globalAlpha = o ? 0.32 : 0.35; g.fillRect(X(d.L.x0), Y(d.L.z0), (d.L.x1 - d.L.x0) * z, (d.L.z1 - d.L.z0) * z); } g.globalAlpha = 1;
  g.fillStyle = '#ffffff'; for (const b of city.solids) if (b.tag === 'bldg') g.fillRect(X(b.x0), Y(b.z0), (b.x1 - b.x0) * z, (b.z1 - b.z0) * z);
  g.fillStyle = '#6a6d74'; for (const x of city.roadsX) g.fillRect(X(x - city.RW / 2), Y(city.roadC(0) - 10), city.RW * z, (city.SIZE) * z); for (const v of city.roadsZ) g.fillRect(X(city.roadC(0) - 10), Y(v - city.RW / 2), city.SIZE * z, city.RW * z);
  g.strokeStyle = 'rgba(255,214,10,.7)'; g.lineWidth = 1; g.setLineDash([6, 6]); g.beginPath(); for (const x of city.roadsX) { g.moveTo(X(x), Y(city.roadC(0))); g.lineTo(X(x), Y(city.roadC(city.N))); } for (const v of city.roadsZ) { g.moveTo(X(city.roadC(0)), Y(v)); g.lineTo(X(city.roadC(city.N)), Y(v)); } g.stroke(); g.setLineDash([]);
  // route
  g.save(); g.translate(W / 2 - MAPV.cx * z, H / 2 - MAPV.cz * z); gps.drawRoute(g, z, 7); g.restore();
  // street names
  g.font = `700 ${Math.round(11 + z * 3)}px Poppins, sans-serif`; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.textAlign = 'center'; g.textBaseline = 'middle';
  city.roadsX.forEach((x, i) => { const sx = X(x), sy = H * 0.5 + ((i % 2) ? 90 : -90); if (sx < -20 || sx > W + 20) return; g.save(); g.translate(sx, sy); g.rotate(-Math.PI / 2); g.strokeText(gps.names.x[i], 0, 0); g.fillText(gps.names.x[i], 0, 0); g.restore(); });
  city.roadsZ.forEach((v, j) => { const sy = Y(v), sx = W * 0.5 + ((j % 2) ? 110 : -110); if (sy < -20 || sy > H + 20) return; g.strokeText(gps.names.z[j], sx, sy); g.fillText(gps.names.z[j], sx, sy); });
  if (z > 1.2) { g.font = `800 ${Math.round(9 + z * 3)}px Poppins, sans-serif`; for (const d of DISTRICTS) { const sx = X((d.L.x0 + d.L.x1) / 2), sy = Y((d.L.z0 + d.L.z1) / 2); if (sx < 0 || sx > W || sy < 0 || sy > H) continue; g.fillStyle = 'rgba(18,10,28,.75)'; g.fillText(d.name.toUpperCase(), sx, sy); } }
  // places
  const pois = [{ x: DEALER.x, z: DEALER.z, c: '#ffd60a', icon: '🚗', name: 'Dream Motors' }, ...ck.dots().filter((d) => d.icon)];
  if (myCar && !pl.car) pois.push({ x: myCar.x, z: myCar.z, c: '#22e6ff', icon: '🚘', name: 'Your car' });
  for (const o of OTHERS.values()) { g.fillStyle = o.meta && o.meta.crew === myCrew() ? SAVE.crewCol : '#ff78c8'; g.beginPath(); g.arc(X(o.x), Y(o.z), 6, 0, 7); g.fill(); }
  for (const d of pois) { const sx = X(d.x), sy = Y(d.z); g.fillStyle = d.c; g.beginPath(); g.arc(sx, sy, 15, 0, 7); g.fill(); g.strokeStyle = '#120a1c'; g.lineWidth = 3; g.stroke(); g.font = '16px sans-serif'; g.fillStyle = '#000'; g.fillText(d.icon, sx, sy + 1);
    if (z > 0.6 && d.name) { g.font = '800 12px Poppins, sans-serif'; g.lineWidth = 3; g.strokeStyle = '#fff'; g.strokeText(d.name, sx, sy + 26); g.fillStyle = '#120a1c'; g.fillText(d.name, sx, sy + 26); } }
  if (gps.dest) { const sx = X(gps.dest.x), sy = Y(gps.dest.z); g.fillStyle = '#c86bff'; g.beginPath(); g.moveTo(sx, sy); g.arc(sx, sy - 22, 12, Math.PI * 0.8, Math.PI * 2.2); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(sx, sy - 22, 4.5, 0, 7); g.fill(); }
  // you: heading arrow
  const yaw = pl.car ? myCar.yaw : cam.yaw, sx = X(pl.car ? myCar.x : pl.x), sy = Y(pl.car ? myCar.z : pl.z);
  g.save(); g.translate(sx, sy); g.fillStyle = 'rgba(66,160,255,.25)'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); g.rotate(-yaw + Math.PI); g.fillStyle = '#2a7bff'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -13); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.fillStyle = 'rgba(18,10,28,.7)'; g.fillRect(0, H - 26, W, 26); g.fillStyle = '#fff'; g.font = '700 13px Poppins, sans-serif'; g.textAlign = 'left'; g.fillText(`📍 ${gps.name(gps.snap(pl.x, pl.z))}`, 10, H - 13); g.textAlign = 'center';
}
function mapInput() {
  const cv = $('phMap'); if (!cv || cv._wired) return; cv._wired = true; const ptr = new Map(); let moved = 0, pinch = 0;
  const toCanvas = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, toCanvas(e)); moved = 0; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  cv.addEventListener('pointermove', (e) => { if (!ptr.has(e.pointerId)) return; e.preventDefault(); const p = toCanvas(e), o = ptr.get(e.pointerId);
    if (ptr.size === 2) { ptr.set(e.pointerId, p); const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) MAPV.z = clamp(MAPV.z * d / pinch, 0.25, 2.6); pinch = d; moved = 99; return; }
    const dx = p.x - o.x, dy = p.y - o.y; moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { MAPV.follow = false; MAPV.cx -= dx / MAPV.z; MAPV.cz -= dy / MAPV.z; } ptr.set(e.pointerId, p); });
  const up = (e) => { if (!ptr.has(e.pointerId)) return; const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (ptr.size) return;
    if (moved < 8) { const wx = (p.x - cv.width / 2) / MAPV.z + MAPV.cx, wz = (p.y - cv.height / 2) / MAPV.z + MAPV.cz; const hit = DESTS().find((d) => Math.hypot(d.x - wx, d.z - wz) < 22 / MAPV.z); hit ? setPin(hit.x, hit.z, hit.name) : setPin(wx, wz); phDraw(); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); MAPV.z = clamp(MAPV.z * (e.deltaY > 0 ? 0.88 : 1.14), 0.25, 2.6); }, { passive: false });
}
function phoneTick(dt) {
  PH.offerT -= dt; for (const o of PH.offers) o.ttl -= dt;
  if (PH.offers.some((o) => o.ttl <= 0)) { PH.offers = PH.offers.filter((o) => o.ttl > 0); phNote(null); }
  if (PH.offerT <= 0) { PH.offerT = 35 + Math.random() * 25; if (!CH && !ck.custody() && PH.offers.length < 2) { const g = GIGS[Math.floor(Math.random() * GIGS.length)], o = Object.assign({}, g, { id: Math.random().toString(36).slice(2, 8), ttl: 25 }); PH.offers.push(o); phNote(o); audio.blip(880, 1320, 0.12, 'sine', 0.06); audio.blip(1320, 1760, 0.12, 'sine', 0.05, 0.15); setTimeout(() => { if (PH.offers[0] === o) $('phNote').classList.remove('on'); }, 9000); } }
  PH.drawT = (PH.drawT || 0) - dt; if (PH.open && PH.app === 'map') { drawBigMap(); if (PH.drawT <= 0) { PH.drawT = 0.5; paintMapCard(); } } else if (PH.drawT <= 0) { PH.drawT = PH.open ? 0.5 : 1; if(PH.open && ['inventory','life'].includes(PH.app)) { $('phClock').textContent=nowStr(); } else phDraw(); }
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
/* ---------- KEYS: every computer key can be remapped (MENU → KEYS, or KEYS in the lobby). Saved per device. ---------- */
const ACTIONS = [
  ['KeyW', 'Move forward / gas'], ['KeyS', 'Move back / brake'], ['KeyA', 'Move left / steer left'], ['KeyD', 'Move right / steer right'],
  ['ArrowLeft', 'Look left'], ['ArrowRight', 'Look right'], ['Space', 'Dash (on foot) / handbrake'], ['KeyC', 'Jump'],
  ['KeyE', 'Use: car in/out, talk, shop, LOOK at guns'], ['KeyR', 'Reload'], ['Tab', 'Phone'], ['KeyM', 'Menu'],
  ['KeyY', 'Accept job'], ['KeyN', 'Decline job'], ['KeyT', 'Chat'],
];
const keyName = (c) => !c ? '—' : c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : c.startsWith('Numpad') ? 'NUM ' + c.slice(6) : ({ ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'SPACE', ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', AltLeft: 'L-ALT', AltRight: 'R-ALT', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', CapsLock: 'CAPS' }[c] || c.toUpperCase());
SAVE.keys = SAVE.keys || {};   // action default code -> chosen code
const boundKey = (def) => SAVE.keys[def] || def;
function applyKeys() {
  // pressed key -> the action's default code; a default key that now belongs to nobody does nothing.
  // Secondary keys (F = use, O = phone, ↑/↓ = move) stay as extras unless you bind them to something else.
  const m = {}; for (const [def] of ACTIONS) { const k = boundKey(def); if (k !== def) m[k] = def; }
  const used = new Set(ACTIONS.map(([d]) => boundKey(d))); for (const [def] of ACTIONS) if (boundKey(def) !== def && !used.has(def)) m[def] = '';
  for (const extra of ['KeyF', 'KeyO', 'ArrowUp', 'ArrowDown']) if (used.has(extra) && !(extra in m)) { const owner = ACTIONS.find(([d]) => boundKey(d) === extra); if (owner) m[extra] = owner[0]; }
  inp.map = Object.keys(m).length ? m : null; paintHelpKeys();
}
function keysView(waiting) {
  $('keyRows').innerHTML = ACTIONS.map(([def, label]) => `<div class="krow"><span>${label}</span><button class="kbtn ${waiting === def ? 'wait' : ''} ${boundKey(def) !== def ? 'chg' : ''}" data-k="${def}">${waiting === def ? 'PRESS A KEY…' : keyName(boundKey(def))}</button></div>`).join('')
    + '<div class="krow fixed"><span>Pick gun · fists</span><b>1-9 · 0</b></div><div class="krow fixed"><span>Shoot · aim</span><b>MOUSE L · MOUSE R</b></div><div class="krow fixed"><span>Back / close</span><b>ESC</b></div>';
  $('keyRows').querySelectorAll('.kbtn').forEach((b) => (b.onclick = () => { const def = b.dataset.k; keysView(def);
    inp.capture = (code) => { if (code === 'Escape') { keysView(); return; } if (/^Digit[0-9]$/.test(code)) { toast('1-9 and 0 pick guns'); keysView(); return; }
      const other = ACTIONS.find(([d]) => d !== def && boundKey(d) === code); if (other) { SAVE.keys[other[0]] = boundKey(def); toast(`${keyName(code)} was on "${other[1]}" — swapped`, 1800); }
      SAVE.keys[def] = code; for (const k of Object.keys(SAVE.keys)) if (SAVE.keys[k] === k) delete SAVE.keys[k]; save(); applyKeys(); keysView(); }; }));
}
function paintHelpKeys() { const el = $('helpKeys'); if (el) el.textContent = `${keyName(boundKey('KeyW'))}${keyName(boundKey('KeyA'))}${keyName(boundKey('KeyS'))}${keyName(boundKey('KeyD'))} move · ${keyName(boundKey('KeyE'))} use · ${keyName(boundKey('Space'))} dash · ${keyName(boundKey('KeyC'))} jump · ${keyName(boundKey('KeyR'))} reload · ${keyName(boundKey('Tab'))} phone · ${keyName(boundKey('KeyM'))} menu`; }
$('mGfx').onclick = () => { const L = ['auto', 'high', 'medium', 'low', 'potato'], n = L[(L.indexOf(Q.mode) + 1) % L.length]; Q.set(n); SAVE.gfx = n; save(); $('mGfx').textContent = 'GRAPHICS: ' + Q.label; };
setInterval(() => { const b = $('mGfx'); if (b) b.textContent = `GRAPHICS: ${Q.label} · ${Math.round(Q.fps)} FPS`; }, 1500);
$('mKeys').onclick = () => { BACK = 'menu'; keysView(); panel('keys'); };
$('lbKeys').onclick = () => { BACK = 'title'; keysView(); panel('keys'); };
$('kReset').onclick = () => { SAVE.keys = {}; save(); applyKeys(); keysView(); toast('Keys reset'); };
$('kDone').onclick = () => { inp.capture = null; const to = BACK; BACK = 'menu'; panel(to); };
applyKeys();
$('lbStyle').onclick = () => { openCreator(() => { save(); lobbyCast(); panel('title'); }); $('crTitle').textContent = 'YOUR CHARACTER'; $('crDone').textContent = 'SAVE'; };
$('lbCrew').onclick = () => { $('inName').value = SAVE.name || ''; $('inCrew').value = SAVE.crew || ''; panel('setup'); };
$('lbHelp').onclick = () => { BACK = 'title'; panel('help'); };
$('lbSound').onclick = () => { audio.start(); audio.toggle(); lobbyCast(); };
$('bSetupBack').onclick = () => { SAVE.name = $('inName').value.trim().slice(0, 16) || SAVE.name; SAVE.crew = $('inCrew').value.trim().toUpperCase().slice(0, 18); save(); lobbyCast(); panel('title'); };

/* ---------- boot ---------- */
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now; if (state === 'play') Q.tick(raw); try { update(dt); renderer.render(scene, camera); } catch (e) { console.error(e); } }
function begin() {
  audio.start();
  const n = $('inName').value.trim().slice(0, 16), c = $('inCrew').value.trim().toUpperCase().slice(0, 18);
  if (!n) { $('inName').focus(); toast('Pick a name'); return; } SAVE.name = n; SAVE.crew = c; save();
  if (!SAVE.made) { SAVE.made = true; save(); return openCreator(enterCity); }
  enterCity();
}
function enterCity() {
  panel(null); spawnMyCar(true); paintCash(); paintTurf(); netJoin(); toast(`Welcome to Dream City, ${SAVE.name}`); cam.init = false; ck.start(); PH.offerT = 8; setTimeout(() => PROG.daily(), 1400);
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
// boot screen: fade out once the first frames (and their shader compiles) are done
{ const b = document.getElementById('boot'); if (b) { document.getElementById('bootBar').style.width = '90%'; document.getElementById('bootTxt').textContent = 'Warming up…'; let n = 0; const done = () => { if (++n < 3) return requestAnimationFrame(done); b.style.opacity = '0'; setTimeout(() => b.remove(), 450); }; requestAnimationFrame(done); } }
addEventListener('pagehide', () => { if (ch) try { ch.untrack(); } catch (e) {} });
window.DCT = { get myCar() { return myCar; }, PARKED, enterExit, TRAFFIC, Q, MERGED, renderer, scene, camera, inp, gps, setPin, ck, PH, phToggle, phApp, acceptOffer, CONTACTS, startTaxi, SELLERS, audio, chatter, PEDS, onKey,  SAVE, pl, city, startRace, startDelivery, startHunt, startTakeover, enterExit, get CH() { return CH; }, get car() { return myCar; }, inp, OTHERS, TURF, claim, begin, panel, update, DISTRICTS, cam };
window.__dct = { get me() { return me; }, cam, camera, pl, ck, get traffic() { return TRAFFIC; }, sky: LSKY, get SIG() { return SIG; }, get G() { return G; }, netMsg: (m) => netMsg(m), TURF, DISTRICTS, claim, myCrew };
