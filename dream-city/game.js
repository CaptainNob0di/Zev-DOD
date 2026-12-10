/* DREAM CITY TAKEOVER (website game, desktop + phone browsers)
   Open-world multiplayer city. Make a crew, style your character, buy cars at Dream Motors and take over the city
   through citywide challenges: turf takeovers, street races, delivery rushes and Dream Coin hunts.
   Mature: police + wanted levels (cops shoot at 3+ stars), DREAM ARMS gun store, booking, courthouse + judge, jail, prison,
   warrants and breakouts (all from games/citykit/crimekit.js). A DBC-style phone runs jobs, challenges, calls, map, garage, bank and your record.
   One live lobby (Supabase Realtime presence + broadcast, channel dream-city-1, max 20). */
import { installCrime } from '../games/citykit/crimekit.js?v=64';
import { createFacilityBooks, facilityPhoneStations, BOOKS_DEPOSIT } from './facility-phone.js?v=1';
import { MenuLobby, lobbyTicker } from '../games/citykit/lobby.js?v=16';
import { createPrisonHustles } from './prison-hustles.js?v=1';
import { createCrewInvites, escapeCrewText } from './crew-invites.js?v=1';
import { createCornerSales, CORNER_RULES } from './corner-sales.js?v=4';
import { createMobileFrameBudget } from './mobile-frame-budget.js?v=2';
import { useLocalCitySolids } from './local-city-solids.js?v=2';
import { tileScenery } from './tile-scenery.js?v=1';
import { createBodyLoot } from './body-loot.js?v=1';
import { JEWELRY, JEWELRY_OFF, addPlayerJewelry, sanitizePlayerJewelry } from './player-jewelry.js?v=2';
import { buildParkingLot, createActiveParking } from './active-parking.js?v=1';
import { sidewalkBudget, pickNeighborhoodWalk, nearbyLaneSpec } from './neighborhood-traffic.js?v=1';
import { trafficBudget, trafficSpec, moveStreetTraffic } from './street-traffic.js?v=1';
import { createApartmentCrew } from './apartment-crew.js?v=1';
import { createDriverResistance } from './driver-resistance.js?v=1';
import { createHealthRegen } from './health-regen.js?v=1';
import { initLocalSky } from './localsky.js?v=20';
import { installGangs, RIVALS } from './gangs.js?v=35';
import { inDefendedCorner } from './corner-defense.js?v=1';
import { installMissions, MISSIONS } from './missions.js?v=12';
import { installHospital } from './hospital.js?v=5';
import { installProgress } from './progress.js?v=2';
import { installSignals } from './signals.js?v=16';
import { GPS, feet } from '../games/citykit/gps.js?v=18';
import { createLocationMarkers } from './location-markers.js?v=3';
import { createLobbyCalls } from './lobby-calls.js?v=2';
import { createPrisonVisits } from './prison-visits.js?v=1';
import * as cityKit from '../games/citykit/citykit.js?v=46';
const { mergeStatic, Quality } = cityKit;
import { REFL, makeReflections, PEOPLE, holdItem, STYLE_OPTS, buildDealership, CityAudio, Chatter, PreviewStage, styleEditor, CREATOR_CSS, THREE, makeRenderer, makeCity, makePerson as makeBasePerson, withoutJewelry, animPerson, driveCar, LOOK0, Input, ThirdCam, Minimap, injectCss, clamp, lerp, wrapA, textTex } from '../games/citykit/citykit.js?v=46';

import { CAR_MODELS, STREET_MODELS, makeCar as buildCar, fitCabin, updateCarRide, damageCar, showDamage, createEngine } from './vehicles.js?v=18';
import { createSharedRides, validRideId } from './shared-rides.js?v=1';
import { FLOOR_COUNT, buildResidence, updateResidence, inResidence, floorAt, leaseKey, levelY, rentRate } from './residences.js?v=21';
import { addStreetwear, streetwearEditor } from './streetwear.js?v=3';
import { createInventory } from './inventory.js?v=4';
import { benchSeats, createFurniture, seatLabel } from './furniture.js?v=1';
import { createApartmentMedia } from './apartment-media.js?v=1';
import { roadSurface, streetDetails } from './streets.js?v=18';
import { building as archBuilding, archNight, archRefresh } from './architecture.js?v=22';
import { createBloom, createLightBudget } from './post.js?v=17';
import { installPlaces } from './places.js?v=31';
import { inShop, SHOP_SPOTS } from './shops.js?v=22';
import { buildProjects, PROJECT_BLOCKS } from './projects.js?v=1';
import { installFitness, posePerson } from '../games/citykit/fitness.js?v=13';
import { createSoundscape } from './sound.js?v=8';
import { installOps } from './ops.js?v=18';
import { createKicksStore, insideKicksBasement, KICKS_ADDRESS, KICKS_BASEMENT_Y } from './kicks-store.js?v=2';
import { installNetwork, CHIPS } from './network.js?v=22';
import { BASKETBALL, SPORTS_PARK, TRACKS, crossedGate, parkContains, trackDriver } from './race-circuits.js?v=1';
import { buildSportsPark } from './sports-park.js?v=1';
import { createBasketball } from './basketball.js?v=1';
import { createMinimapWindow } from './minimap-window.js?v=1';
import { createDriveCinematic, easeCameraFov } from './cinematic-camera.js?v=1';
import { advanceCityMomentum, cityMomentumHint } from './city-momentum.js?v=1';

const $ = (id) => document.getElementById(id);
function updateVisibleRig(force) {
  if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
}
function makeCar(model, paint) { const rig = buildCar(model, paint); rig.root.updateMatrixWorld = updateVisibleRig; return rig; }
function makePerson(look, opts) { const rig = addStreetwear(makeBasePerson(look, opts)); rig.root.updateMatrixWorld = updateVisibleRig; return rig; }
const makePlayer = (look, opts) => addPlayerJewelry(makePerson(look, opts), look);
const SK = 'dct_save_v1';
let previousSave;
try { previousSave = JSON.parse(localStorage.getItem(SK) || '{}'); } catch { previousSave = {}; }
const starterLook = Object.assign({}, LOOK0, { top: 'jacket', topCol: '#2a6fd6', cap: true });
const SAVE = Object.assign({ name: '', crew: '', crewCol: '#ffd60a', cash: 500, cars: ['hatch'], car: 'hatch', carCol: {}, look: starterLook, turf: {}, best: {}, coins: 0, done: 0 }, previousSave);
const record = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
// Fill malformed legacy fields in memory, keeping the original save and unrelated progress intact.
SAVE.look = withoutJewelry(Object.assign({}, starterLook, record(SAVE.look)));
SAVE.ward = Array.isArray(SAVE.ward) ? SAVE.ward : [];
sanitizePlayerJewelry(SAVE.look, SAVE.ward);
SAVE.carCol = record(SAVE.carCol);
SAVE.best = record(SAVE.best);
SAVE.turf = Object.fromEntries(Object.entries(record(SAVE.turf)).filter(([, entry]) => entry && typeof entry === 'object'));
// Saved operations check territory ownership during world startup.
const TURF = Object.assign({}, SAVE.turf);   // id -> {crew,col,t}
if (typeof SAVE.name !== 'string') SAVE.name = '';
if (typeof SAVE.crew !== 'string') SAVE.crew = '';
if (!Number.isFinite(SAVE.cash)) SAVE.cash = 500;
if (!Array.isArray(SAVE.ward)) SAVE.ward = [];
if (!Array.isArray(SAVE.cars)) SAVE.cars = ['hatch'];
if (!Object.prototype.hasOwnProperty.call(CAR_MODELS, SAVE.car)) SAVE.car = 'hatch';
const save = () => localStorage.setItem(SK, JSON.stringify(SAVE));
const facilityBooks = createFacilityBooks(SAVE, save);
injectCss(CREATOR_CSS);

const safeGraphics = new URLSearchParams(location.search).get('safe') === '1';
const touchGraphics = matchMedia('(pointer:coarse)').matches;
const mobileFrameBudget = createMobileFrameBudget({ safe: safeGraphics });
const canRestoreGraphics = typeof cityKit.keepStaticMeshesForRecovery === 'function';
cityKit.keepStaticMeshesForRecovery?.();
const letMenuPaint = () => new Promise((resolve) => setTimeout(resolve, 0));
await letMenuPaint();
window.dctBootPhase = 'graphics';
const RR = makeRenderer($('cv'), {
  environment: false, antialias: false, maxPixelRatio: .6,
});
const { renderer, scene, camera, follow } = RR;
scene.matrixAutoUpdate = false;
const gl = renderer.getContext();
const gpuInfo = gl.getExtension('WEBGL_debug_renderer_info');
const softwareGraphics = !!gpuInfo && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL));
const lightStartup = safeGraphics || touchGraphics || softwareGraphics;
let rendered = false, graphicsPaused = false, restartingGraphics = false, recoveringDraw = false, recoveredGraphics = false, contextRetry;
let reflectionProbe;
const REFLX = { live: false, tick(...args) {
  reflectionProbe ||= makeReflections(renderer, scene);
  reflectionProbe.live = REFLX.live;
  reflectionProbe.tick(...args);
} };
// Dream City visual pass 1: local shadow quality, without changing shared games.
RR.sun.shadow.normalBias = 0.035;
RR.sun.shadow.radius = 2;
// Keep the existing adaptive quality manager in charge of shadow enablement and resolution.

/* ---------- the city: 7x7 blocks, beach on the west, Dream Motors lot, districts ---------- */
const DISTRICTS = [], parkingLots = [];
const DEALER = { x: 0, z: 0 }; const SELLERS = []; const SHOWCARS = [];
const displayCars = [];
const audio = new CityAudio();
// fuller street soundscape + car radio (sound.js). The old hum/crowd/beep honks are retired; footsteps and waves stay.
const SCAPE = createSoundscape(); audio.honk = (d = 20) => SCAPE.horn(d, 0);
const engine = createEngine(audio);
const chatter = new Chatter({
  greet: ['Welcome to Dream City!', 'Which crew you with?', 'Somebody just took Neon Square!', 'Dream Motors got a sale today.', 'Nice fit!', 'Seen any Dream Coins around?', 'Watch the traffic, it\'s wild today.', 'This city never sleeps.'],
  danger: ['Look out!'],
  talk: ['What\'s good?', 'Crews been fighting over Palm Heights all day.', 'I need a faster car for the street race.', 'Big Mike at Dream Motors will hook you up.', 'Delivery jobs pay pretty good, honestly.', 'The beach at sunset? Unreal.', 'Join a crew, it\'s more fun.', 'I found three coins by the bay this morning.'],
  convo: [['You see that race earlier?', 'Somebody hit every checkpoint!'], ['Which crew runs Bay Row?', 'Not sure. It keeps changing.'], ['Keisha sold me an SUV.', 'Big Mike sold me two!'], ['Beach later?', 'Bet.'], ['My car needs paint.', 'Garage got every color.']],
});
// reserved blocks: Dream Motors (3,3), DREAM ARMS gun store (2,2), Dream City PD + jail (4,2), courthouse (2,4), state prison (6,6)
const CRIME_BLOCKS = { arms: [2, 2], pd: [4, 2], court: [2, 4], prison: [6, 6] }, SHOP_BLOCKS = { clothes: [3, 4], outfit: [4, 4] }, HOSP_BLOCK = [5, 2], RESERVED = new Set(['3,3', '3,2', '4,3', '2,3', '5,3', '5,2', ...[...Object.values(CRIME_BLOCKS), ...Object.values(SHOP_BLOCKS)].map((b) => b.join(','))]);
window.dctBootPhase = 'world';
const city = makeCity(scene, { midwest: true, blocks: 7, block: 62, road: 16, seed: 23, liveRoadMaterial: true,
  eastExtension: SPORTS_PARK, lampSegments: lightStartup ? 4 : 8,
  roadSurface: safeGraphics ? undefined : () => roadSurface(!lightStartup), detailedFacades: !safeGraphics, building: archBuilding, special: (i, j, x0, z0, B, c) => {
  if (i === 3 && j === 3) { buildDealer(x0, z0, B, c); return true; }
  const parking = buildParkingLot(c, i, j, x0, z0, B);
  if (parking) { parkingLots.push(parking); return true; }
  if (PROJECT_BLOCKS.has(i + ',' + j)) return buildProjects(c, i, j, x0, z0, B, { plain: safeGraphics });
  return RESERVED.has(i + ',' + j);
} });
await letMenuPaint();
// salespeople: Big Mike greets you at the showroom door, Keisha works the lot
function seller(look, x, z, yaw, name) { const p = makePerson(look); p.root.position.set(x, 0.33, z); p.root.rotation.y = yaw; scene.add(p.root); const t = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(name, 640, 96, '#120a1c', '#ffd60a', '800 40px Poppins, sans-serif') })); t.scale.set(3, 0.45, 1); t.position.y = 2.3; p.root.add(t); SELLERS.push({ p, x, z }); }
{ const D = DEALER.D, st = D.stalls;
  seller({ skin: 1, hair: 'fade', top: 'suit', topCol: '#2a2a40', pants: '#2a2a40', shoes: '#111' }, D.door.x - 3.5, D.door.z - 1, Math.PI, 'SALES: BIG MIKE');
  seller({ skin: 4, hair: 'ponytail', body: 'female', top: 'suit', topCol: '#4a2a6a', pants: '#4a2a6a', shoes: '#111' }, st[6].x + 2.2, st[6].z + 5.5, Math.PI, 'SALES: KEISHA'); }

function buildDealer(x0, z0, B, c) { const c0 = c;
  // a real dealership: glass showroom with display cars, pylon sign, asphalt lot with striped stalls, lights, feather flags
  const D = buildDealership(scene, c, x0, z0, B, { name: 'DREAM MOTORS', tagline: 'NEW · CERTIFIED PRE-OWNED', accent: '#ffd60a' });
  const paints = ['#abcdc6', '#4f5361', '#e9e6dc', '#9d363c', '#455b73', '#e3ac4f', '#65797d'];
  D.stalls.forEach((st, n) => { const k = STREET_MODELS[n % STREET_MODELS.length], row = Math.floor(n / STREET_MODELS.length), car = makeCar(k, row ? paints[n % paints.length] : undefined); car.root.position.set(st.x, 0.33, st.z); car.root.rotation.y = st.yaw; scene.add(car.root); displayCars.push(car.root); c.solid(st.x - 1.1, st.z - 2.5, st.x + 1.1, st.z + 2.5, 1.5, 'car');
    if (row === 0) { const M = CAR_MODELS[k], tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(`${M.name} · ${M.price ? '$' + M.price.toLocaleString() : 'FREE STARTER'}`, 640, 96, '#ffffff', '#120a1c', '800 40px Poppins, sans-serif') })); tag.scale.set(3.4, 0.51, 1); tag.position.set(st.x, 2.6, st.z); scene.add(tag); } });
  // powersports: dirt bikes + ATVs parked between the front-row cars
  ['dirt', 'mx', 'atv', 'atvx'].forEach((k, c) => { const st = D.stalls[c], nx = D.stalls[c + 1]; if (!st || !nx) return; const x = (st.x + nx.x) / 2, z = st.z, v = makeCar(k); v.root.position.set(x, 0.33, z); v.root.rotation.y = 0.5; scene.add(v.root); displayCars.push(v.root); c0.solid(x - 0.8, z - 1.2, x + 0.8, z + 1.2, 1.2, 'car');
    const M = CAR_MODELS[k], tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(`${M.name} · $${M.price.toLocaleString()}`, 640, 96, '#ff6a1a', '#ffffff', '800 38px Poppins, sans-serif') })); tag.scale.set(3.2, 0.48, 1); tag.position.set(x, 2.2, z); scene.add(tag); });
  D.display.forEach((d, k) => { const car = makeCar(k ? 'muscle' : 'sport', k ? '#e23a5a' : '#ffd60a'); car.root.position.set(d.x, 0.6, d.z); scene.add(car.root); SHOWCARS.push({ car, t: d.turntable, k }); });
  DEALER.x = D.door.x; DEALER.z = D.door.z - 2; DEALER.D = D;
}
// districts = every non-beach block; each has a capture ring at its centre
for (const L of city.lots) { if (L.i === 0 || RESERVED.has(L.i + ',' + L.j)) continue; DISTRICTS.push({ id: `${L.i}-${L.j}`, x: (L.x0 + L.x1) / 2, z: (L.z0 + L.z1) / 2, L, name: districtName(L.i, L.j) }); }
function districtName(i, j) { const A = ['Bay', 'Palm', 'Neon', 'Coral', 'Sunset', 'Harbor', 'Ocean'], B = ['Row', 'Heights', 'Park', 'Square', 'Flats', 'Point', 'Yard']; return A[(i * 3 + j) % 7] + ' ' + B[(i + j * 5) % 7]; }
// the capture spot: a plaza-like ring at a street corner of the block (always reachable on foot or by car)
/* ---------- turf markers: painted curbs around the whole block, a spray-painted crew tag at the corner and a glowing crew
   totem with the crew's emblem (snake, crown, owl, or your crew's initials). Unclaimed blocks show a faded FREE stencil. ---------- */
const CREW_ICON = (crew) => !crew ? '' : /VIPER/.test(crew) ? '🐍' : /KING/.test(crew) ? '👑' : /OWL/.test(crew) ? '🦉' : '★';
const crewInitials = (crew) => (crew || '').replace(/^SOLO-/, '').split(/[\s_-]+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 3).toUpperCase() || '?';
const TAGS = new Map();
function tagTex(crew, col) {
  const key = (crew || 'free') + col; if (TAGS.has(key)) return TAGS.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  if (!crew) { g.globalAlpha = .6; g.strokeStyle = '#5c5c62'; g.lineWidth = 8; g.setLineDash([18, 10]); g.strokeRect(28, 70, 200, 116); g.setLineDash([]); g.fillStyle = '#5c5c62'; g.font = '900 78px Impact, Anton, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FREE', 128, 130); }
  else {
    let seed = [...key].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0; const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < 900; k++) { const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 104; g.fillStyle = col; g.globalAlpha = .08 + r() * .12; g.beginPath(); g.arc(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 2 + r() * 7, 0, 7); g.fill(); }   // spray splatter
    g.globalAlpha = .92; g.fillStyle = col; g.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2, rr = 86 + Math.sin(k * 2.7) * 6 + r() * 5; g.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } g.fill();
    for (let k = 0; k < 7; k++) { const x = 70 + r() * 116, len = 20 + r() * 40; g.fillRect(x, 190, 5, len); g.beginPath(); g.arc(x + 2.5, 190 + len, 4, 0, 7); g.fill(); }   // drips
    g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '64px serif'; g.fillText(CREW_ICON(crew), 128, 92);
    g.font = 'italic 900 66px Impact, Anton, sans-serif'; g.lineWidth = 9; g.strokeStyle = '#111'; g.strokeText(crewInitials(crew), 128, 160); g.fillStyle = '#fff'; g.fillText(crewInitials(crew), 128, 160);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TAGS.set(key, t); return t;
}
const EMBLEMS = new Map();
function emblemTex(crew, col) { const key = (crew || '') + col; if (EMBLEMS.has(key)) return EMBLEMS.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = col; g.globalAlpha = .9; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.globalAlpha = 1;
  g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '62px serif'; g.fillText(CREW_ICON(crew) || '?', 64, 60);
  if (CREW_ICON(crew) === '★') { g.font = '900 30px Impact, sans-serif'; g.fillStyle = '#111'; g.fillText(crewInitials(crew), 64, 66); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; EMBLEMS.set(key, t); return t; }
for (const d of DISTRICTS) { d.x = d.L.x0 + 4; d.z = d.L.z0 + 4;
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.8, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(d.x, 0.3, d.z); scene.add(ring);
  // totem: dark hex post, glowing crew band, floating emblem
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.32, .42, 3.2, 6), new THREE.MeshStandardMaterial({ color: '#1c1c22', roughness: .5, metalness: .4 })); post.position.set(d.x - 2.2, 1.85, d.z - 2.2); scene.add(post);
  const bandM = new THREE.MeshStandardMaterial({ color: '#888', emissive: '#888', emissiveIntensity: .8 }); for (const y of [1.2, 2.4]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .22, 6), bandM); band.position.set(d.x - 2.2, y, d.z - 2.2); scene.add(band); }
  const emb = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTex('', '#888') })); emb.scale.set(1.3, 1.3, 1); emb.position.set(d.x - 2.2, 4.1, d.z - 2.2); scene.add(emb);
  // spray-painted tag on the ground at the corner
  const tagM = new THREE.MeshBasicMaterial({ map: tagTex(null, '#888'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); const tag = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), tagM); tag.rotation.x = -Math.PI / 2; tag.rotation.z = .2; tag.position.set(d.L.x0 + 11.5, 0.3, d.L.z0 + 3.1); scene.add(tag);
  // painted curb around the whole block
  const curbM = new THREE.MeshStandardMaterial({ color: '#777', emissive: '#777', emissiveIntensity: .0, roughness: .6 }); const L = d.L, w = L.x1 - L.x0, dd = L.z1 - L.z0;
  for (const [sx, sz, px, pz] of [[w, .32, (L.x0 + L.x1) / 2, L.z0 + .16], [w, .32, (L.x0 + L.x1) / 2, L.z1 - .16], [.32, dd, L.x0 + .16, (L.z0 + L.z1) / 2], [.32, dd, L.x1 - .16, (L.z0 + L.z1) / 2]]) { const cb = new THREE.Mesh(new THREE.BoxGeometry(sx, .06, sz), curbM); cb.position.set(px, .29, pz); scene.add(cb); }
  d.ring = ring; d.band = bandM; d.emb = emb; d.tag = tagM; d.curb = curbM; }

/* ---------- player ---------- */
const cam = new ThirdCam(camera, city), inp = new Input($('cv'), { lift: 62, onKey, ignoreKey: e => PH.open && e.target.closest?.('#phone') && !['Escape', 'KeyO'].includes(e.code), dragLook: true, fire: true, aimLabel: 'LOOK', swipeLook: 1.8 }); inp.keyTurn = true; inp.qTurn = inp.eTurn = false;
const mapCity = Object.create(city);
mapCity.solids = [];
const mapFootprints = createMinimapWindow(city);
const map = new Minimap($('map'), mapCity, 0.55);
const driveCinematic = createDriveCinematic();
let me = makePlayer(SAVE.look); scene.add(me.root);
const pl = { x: city.roadC(1) + 4 + Math.random() * 6, z: city.roadC(2) + 10 + Math.random() * 30, y: 0, vy: 0, yaw: 0, ground: true, car: null };
let myCar = null, passengerCar = null, state = 'title', T = 0;
const hoopUI = Object.fromEntries(['panel', 'score', 'tip', 'start', 'shoot', 'meter', 'power'].map((key) =>
  [key, $('hoop' + (key === 'panel' ? 'Hud' : key[0].toUpperCase() + key.slice(1))) ]));
const basketball = createBasketball({ scene, ui: hoopUI, toast, beep, best: () => SAVE.best.hoops || 0,
  setBest: (points) => { SAVE.best.hoops = points; save(); } });
let touchShot = false;
hoopUI.shoot.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  hoopUI.shoot.setPointerCapture(event.pointerId);
  touchShot = true;
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) hoopUI.shoot.addEventListener(event, () => { touchShot = false; });
addEventListener('blur', () => { touchShot = false; });
hoopUI.start.onclick = () => { if (canPlayHoops()) basketball.start(pl); };
function rebuildMe() { scene.remove(me.root); me = makePlayer(SAVE.look); scene.add(me.root); netLook(); if (typeof ck !== 'undefined') ck.holdGun(); }

let carTransition = null, cockpit = false, throttle = 0, cockpitLook = 0, cockpitPitch = 0;
const seatEye = new THREE.Vector3(), seatTarget = new THREE.Vector3();

function visibleCar() { return pl.car || passengerCar; }
function setCockpit(value) {
  cockpit = value && !!visibleCar()?.cabin;
  cockpitLook = cockpitPitch = 0;
  camera.near = cockpit ? .025 : .1;
  camera.updateProjectionMatrix();
  cam.init = false;
  viewBtn();
}
/* ---------- first-person view on foot (V / the view button); the same setting puts you in the cockpit when you drive ---------- */
let fp = !!SAVE.fp;
const fpEye = new THREE.Vector3(), fpAt = new THREE.Vector3();
function setFP(v) {
  fp = !!v; SAVE.fp = fp; save(); cam.init = false;
  if (!fp) { me.head.visible = true; camera.near = .1; camera.updateProjectionMatrix(); }
  document.body.classList.toggle('fp', fp && !pl.car); viewBtn(); toast(fp ? 'First person' : 'Third person', 900);
}
function viewBtn() {
  const b = $('tView'); if (!b) return;
  if (visibleCar()) { b.setAttribute('aria-pressed', String(cockpit)); b.textContent = cockpit ? 'CHASE' : 'COCKPIT'; }
  else { b.setAttribute('aria-pressed', String(fp)); b.textContent = fp ? '3RD PERSON' : '1ST PERSON'; }
}
document.body.classList.toggle('fp', fp); setTimeout(viewBtn, 0);
// phones: pin the view button just above the FIRE stick, measured from where the stick really is (browser toolbars shift the bottom edge)
function placeViewBtn() { const b = $('tView'); if (!b || !inp.touch || !inp.home) return; const f = inp.home('fire'), h = b.offsetHeight || 36; let top = f.y - 46;
  for (const id of ['ckPunch', 'ckBlock']) { const el = $(id); if (el && el.offsetParent) top = Math.min(top, el.getBoundingClientRect().top); }   // fists out: stay above PUNCH / BLOCK too
  b.style.bottom = 'auto'; b.style.top = Math.max(60, Math.round(top - 14 - h)) + 'px'; }
addEventListener('resize', () => setTimeout(placeViewBtn, 50)); setInterval(placeViewBtn, 400); setTimeout(placeViewBtn, 0);
const AUTOCAM = { wait: 0, from: null };
function toggleView() { if (visibleCar()) setCockpit(!cockpit); else setFP(!fp); }
function fpCam(dt, look) {
  cam.yaw -= look.dx * .0032; cam.pitch = clamp(cam.pitch + look.dy * .0032, -1.05, 1.25);
  me.root.updateMatrixWorld(true); me.head.getWorldPosition(fpEye);
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw), a = cam.pitch - .13;
  fpEye.x += fx * .14; fpEye.z += fz * .14; fpEye.y += .06;   // just in front of the eyes, so you never see inside your own head
  camera.position.copy(fpEye);
  camera.lookAt(fpAt.set(fpEye.x + fx * Math.cos(a) * 10, fpEye.y - Math.sin(a) * 10, fpEye.z + fz * Math.cos(a) * 10));
}

function spawnMyCar(near = true) {
  if (pl.car || carTransition) leaveCar(true);
  if (myCar) {
    if (myCar.own) scene.remove(myCar.root);
    else if (!PARKED.includes(myCar)) PARKED.push(myCar);
  }
  for (const c of PARKED.filter(c => c.own)) {
    scene.remove(c.root);
    PARKED.splice(PARKED.indexOf(c), 1);
  }
  myCar = makeCar(SAVE.car, SAVE.carCol[SAVE.car]);
  myCar.own = true; applyTune(myCar);
  if (myCar.cabin) {
    myCar.cabin.wear = clamp(Number(SAVE.carWear?.[myCar.model]) || 0, 0, 1);
    showDamage(myCar);
  }
  scene.add(myCar.root);
  const p = near ? nearestRoad(pl.x, pl.z) : { x: pl.x, z: pl.z };
  myCar.x = p.x;
  myCar.z = p.z;
  myCar.yaw = p.yaw || 0;
  driveCar(myCar, { gas: 0, brake: 0, steer: 0 }, .001, city);
}

function carSide(car, side, distance) {
  return { x: car.x + Math.cos(car.yaw) * side * distance, z: car.z - Math.sin(car.yaw) * side * distance };
}

function leaveCar(force = false) {
  if (rides.passenger) { exitPassenger(force); return; }
  const car = pl.car || carTransition?.car;
  if (!car) return;
  if (!force && Math.abs(car.speed) > 3.5) { toast('Slow down to exit'); return; }
  const dist = car.M.wid * .5 + .77;
  const right = carSide(car, 1, dist), left = carSide(car, -1, dist);
  const clear = p => !city.collide({ ...p }, .43, 0).hit &&
    !city.blocked(car.x, car.z, p.x, p.z, .7);
  const side = clear(right) ? 1 : clear(left) ? -1 : 0;
  if (!side && !force) { toast('No room to open the door'); return; }
  const dest = side === 1 ? right : left;
  city.collide(dest, .43, 0);
  const y = streetGround(dest.x, dest.z);
  if (carTransition?.car.cabin) carTransition.car.cabin.doors.forEach(door => { door.rotation.y = 0; });
  pl.car = null;
  rides.endTrip();
  setCockpit(false);
  if (force) {
    carTransition = null;
    Object.assign(pl, { x: dest.x, z: dest.z, y, vx: 0, vz: 0, vy: 0 });
    me.root.visible = true;
    return;
  }
  car.speed = 0;
  const start = carSide(car, side, car.M.wid * .23);
  carTransition = { car, side, start: { ...start, y: y - .24 }, end: { ...dest, y }, entering: false, time: 0 };
}

function startBoard(car) {
  const view = fitCabin(car);
  const side = (pl.x - car.x) * Math.cos(car.yaw) - (pl.z - car.z) * Math.sin(car.yaw) >= 0 ? 1 : -1;
  const end = carSide(car, side, car.M.wid * .21);
  view.speed = 0;
  carTransition = { car, side, start: { x: pl.x, y: pl.y, z: pl.z }, end: { ...end, y: car.open ? .2 : streetGround(car.x, car.z) - .24 }, entering: true, time: 0 };
}

function animateBoarding(dt) {
  const move = carTransition;
  if (!move) return;
  const { car, start, end, side, entering } = move;
  move.time = Math.min(1, move.time + dt / (car.open ? .44 : .72));
  const t = move.time;
  const blend = clamp((t - .17) / .59, 0, 1);
  const p = blend * blend * (3 - 2 * blend);
  pl.x = lerp(start.x, end.x, p);
  pl.z = lerp(start.z, end.z, p);
  pl.y = lerp(start.y, end.y, p) + Math.sin(Math.PI * p) * (car.open ? .23 : .08);
  pl.yaw = car.yaw;
  pl.vx = pl.vz = pl.vy = 0;
  animPerson(me, 2 * Math.sin(Math.PI * p), dt, false, false, entering ? p > .74 : p < .25);
  me.torso.rotation.z = side * .22 * Math.sin(Math.PI * p);
  me.root.position.set(pl.x, pl.y, pl.z);
  me.root.rotation.set(0, car.yaw, 0);
  me.root.visible = car.open || (entering ? p < .86 : p > .14);
  if (car.cabin) car.cabin.doors[side > 0 ? 1 : 0].rotation.y = -side * Math.min(1, Math.sin(Math.PI * t) * 1.4);
  if (t < 1) return;
  carTransition = null;
  me.torso.rotation.z = 0;
  if (entering) {
    pl.car = car;
    cam.yaw = car.yaw;
    if (fp && car.cabin) setCockpit(true); else viewBtn();
    me.head.visible = true; document.body.classList.remove('fp');
    toast(car.own ? car.M.name : (car.cop ? 'Patrol car' : car.M.name));
  } else { toast('On foot'); viewBtn(); document.body.classList.toggle('fp', fp); }
}

// dirt bikes + ATVs: the rider stays visible, sitting on the seat and leaning with the ride
function seatRider(p, v, dt) { const S = v.M.seat, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw); p.root.visible = true; p.root.position.set(v.x + sy * S.z, S.y - 0.85, v.z + cy * S.z); p.root.rotation.set(0, v.yaw, v.body.rotation.z); animPerson(p, 0, dt, false, false, true); }
function nearestRoad(x, z) { let best = null, bd = 1e9; for (const rx of city.roadsX) { const d = Math.abs(x - rx); if (d < bd) { bd = d; best = { x: rx + 3.5, z, yaw: 0 }; } } for (const rz of city.roadsZ) { const d = Math.abs(z - rz); if (d < bd) { bd = d; best = { x, z: rz + 3.5, yaw: Math.PI / 2 }; } } return best; }
function nearTraffic() {
  const distance = c => Math.hypot(c.x - pl.x, c.z - pl.z);
  const active = driverResistance.car;
  if (active && distance(active) < 4.2) return active;
  let best = null, closest = 4.2;
  for (const c of TRAFFIC) { if (activeParking.owns(c) && !activeParking.canTake(c)) continue; const d = distance(c); if (d < closest) { best = c; closest = d; } }
  return best;
}
function enterExit() {
  if (carTransition || rides.pending) return;
  if (pl.car) { leaveCar(); return; }
  if (homeInside()) return;
  const passenger = nearbyDriver();
  if (passenger && rides.request(passenger.id)) return;
  const near = c => Math.hypot(c.x - pl.x, c.z - pl.z) < 4.2;
  if (myCar && Math.hypot(myCar.x - pl.x, myCar.z - pl.z) < 4.5) { startBoard(myCar); return; }
  const parked = PARKED.find(near);
  if (parked) {
    PARKED.splice(PARKED.indexOf(parked), 1);
    if (myCar) PARKED.push(myCar);
    myCar = parked;
    startBoard(myCar);
    return;
  }
  const tc = nearTraffic();
  if (tc) {
    const vacant = activeParking.canTake(tc) && activeParking.take(tc);
    if (vacant || driverResistance.attempt(tc)) {
      TRAFFIC.splice(TRAFFIC.indexOf(tc), 1);
      trafficRestock.set(tc.trafficSlot, trafficClock + 35);
      jack(tc, false, vacant);
    }
    return;
  }
  const cc = ck.police.cars.find(near);
  if (cc) { ck.police.cars.splice(ck.police.cars.indexOf(cc), 1); jack(cc, true); return; }
  spawnMyCar(true);
  toast('Your ' + CAR_MODELS[SAVE.car].name + ' pulled up');
}

const PARKED = [];   // cars you got out of (stolen or your own) stay where you left them and can be taken again
function tidyParked() { while (PARKED.length > 6) { const c = PARKED.shift(); scene.remove(c.root); } }
function jack(c, cop, vacant = false) { tidyParked();
  c.stolen = true; c.cop = cop; c.speed = 0; if (myCar) PARKED.push(myCar); myCar = c; startBoard(c);
  const copNear = ck.police.officers.some((o) => Math.hypot(o.x - pl.x, o.z - pl.z) < 45) || ck.police.cars.some((o) => Math.hypot(o.x - pl.x, o.z - pl.z) < 60);
  if (cop) ck.crime(2, 'Stole a police car', 'copcar' + Math.random()); else if (copNear) ck.crime(1, vacant ? 'Stole a parked car' : 'Carjacking', 'jack' + Math.random());
  toast(cop ? 'You stole a cop car!' : vacant ? 'Took a parked car' : 'Carjacked!'); beep(520);
}
/* ---------- traffic + pedestrians ---------- */
// smooth play: collapse the static city into a few big meshes, then let the quality manager pick resolution / shadows / view distance
if (!safeGraphics) streetDetails(city);
const staticSeats = [];
// CityKit emits the plaza benches before game modules can register interactions.
for (const mesh of city.group.children) {
  if (mesh.isMesh && mesh.scale.x === 2.6 && mesh.scale.y === .18 && mesh.scale.z === .7 && mesh.position.y === .75) {
    staticSeats.push(...benchSeats(mesh.position.x, mesh.position.z, mesh.rotation.y));
  }
}
if (lightStartup) tileScenery(city.group);
const buildCityBench = city.bench;
city.bench = (x, z, yaw) => {
  buildCityBench(x, z, yaw);
  staticSeats.push(...benchSeats(x, z, yaw));
};
const addFurnitureSeat = seat => staticSeats.push(seat);
const sportsPark = buildSportsPark(scene, city);
const MERGED = mergeStatic(city.group, lightStartup ? 78 : 150, { bake: true }); archRefresh(); city.refreshLamps();
city.group.matrixAutoUpdate = false;
await letMenuPaint();
const LSKY = initLocalSky({ scene, RR, safe: safeGraphics, toast });
const GRAPHICS = ['auto', 'ultra', 'high', 'medium', 'low', 'potato'];
const Q = new Quality(RR, { mode: 'auto', start: 0 });
Q.farMul = SAVE.viewMul || 1;
const limitedGraphics = () => lightStartup || recoveredGraphics || mobileFrameBudget.tier > 0;
function selectGraphics() {
  const requested = GRAPHICS.includes(SAVE.gfx) ? SAVE.gfx : 'auto';
  const max = safeGraphics || recoveredGraphics || mobileFrameBudget.tier >= 2 ? 0 : limitedGraphics() ? 1 : 4;
  const level = { auto: 1, ultra: 4, high: 3, medium: 2, low: 1, potato: 0 }[requested];
  Q.mode = level > max ? 'auto' : requested;
  Q.slow = Q.fast = Q.acc = Q.n = 0;
  Q.apply(Math.min(level, max));
  applyRenderBudget();
  if (Q.level < 2) {
    POST?.dispose?.();
    POST = undefined;
    reflectionProbe?.dispose?.();
    reflectionProbe = undefined;
    RR.sun.shadow.map?.dispose();
    RR.sun.shadow.map = null;
  }
}
function applyRenderBudget() {
  if (!limitedGraphics()) return;
  const cap = mobileFrameBudget.limits(Q.level, SAVE.viewMul);
  const pixelLimit = softwareGraphics ? 400000 : 850000;
  const ratio = Math.min(cap.ratio, Math.sqrt(pixelLimit / (innerWidth * innerHeight)));
  Q.dpr = ratio;
  if (Math.abs(renderer.getPixelRatio() - ratio) > .001) renderer.setPixelRatio(ratio);
  if (camera.far !== cap.far) {
    camera.far = cap.far;
    scene.fog.near = cap.far * .48;
    scene.fog.far = cap.far * .94;
    camera.updateProjectionMatrix();
  }
}
applyRenderBudget();
// weather: live / dynamic / fixed; thunder follows lightning
LSKY.setMode(SAVE.weather || 'live'); LSKY.onThunder = (delay, close) => setTimeout(() => SCAPE.thunder(close), delay * 1000);
const WEATHERS = ['live', 'dynamic', 'clear', 'cloudy', 'rain', 'storm', 'fog'], VIEWS = [[.75, 'NEAR'], [1, 'NORMAL'], [1.3, 'FAR']], CAPS = [0, 60, 30];
const TRAFFIC = [], PEDS = [];
const trafficSpare = new Map(), trafficRestock = new Map();
let trafficClock = 0, trafficRefresh = 0;
function addTraffic(slot) {
  const base = trafficSpec(city, slot, RIVALS);
  let spec = slot >= 16 ? nearbyLaneSpec(city, pl, base, slot, TRAFFIC) : base;
  if (slot === 16) {
    const lot = parkingLots.slice().sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0];
    if (lot && Math.hypot(lot.x - pl.x, lot.z - pl.z) < 56) {
      const z = lot.entry.z, x = lot.entry.x - 27;
      if (Math.hypot(x - pl.x, z - pl.z) > 14 && !TRAFFIC.some(c => Math.hypot(c.x - x, c.z - z) < 12))
        spec = { ...base, x, z, s: x, lane: z, road: lot.road, alongX: true, dir: 1, yaw: Math.PI / 2, nearSlot: true };
    }
  }
  if (TRAFFIC.some(car => Math.hypot(car.x - spec.x, car.z - spec.z) < 5) ||
      (state === 'play' && Math.hypot(pl.x - spec.x, pl.z - spec.z) < 14)) return;
  const c = trafficSpare.get(slot) || makeCar(STREET_MODELS[slot % STREET_MODELS.length], spec.color);
  trafficSpare.delete(slot);
  Object.assign(c, { nearSlot: false }, spec, { trafficSlot: slot, speed: 0 });
  c.root.position.set(c.x, 0, c.z);
  c.root.rotation.y = c.yaw;
  c.root.visible = false;
  scene.add(c.root);
  TRAFFIC.push(c);
}
function refreshTraffic(dt) {
  trafficClock += dt;
  if ((trafficRefresh -= dt) > 0) return;
  trafficRefresh = .6;
  const limit = trafficBudget(safeGraphics ? 0 : Q.level);
  for (let i = TRAFFIC.length - 1; i >= 0; i--) {
    const c = TRAFFIC[i];
    const away = Math.hypot(pl.x - c.x, pl.z - c.z);
    const outsideNeighborhood = c.nearSlot && away > Math.max(92, Q.viewDist * 1.4);
    if ((!outsideNeighborhood && (c.trafficSlot < limit || away < 125)) || driverResistance.holds(c) || activeParking.owns(c)) continue;
    TRAFFIC.splice(i, 1); scene.remove(c.root); trafficSpare.set(c.trafficSlot, c);
  }
  if (TRAFFIC.length >= limit) return;
  for (let slot = 0; slot < limit; slot++) {
    if (TRAFFIC.some(c => c.trafficSlot === slot) || trafficClock < (trafficRestock.get(slot) || 0)) continue;
    const before = TRAFFIC.length;
    addTraffic(slot);
    if (TRAFFIC.length > before) break;   // don't allocate a whole batch of meshes in one frame
  }
}
for (let slot = 0; slot < 16; slot++) addTraffic(slot);
const PED_LOOKS = [{ hair: 'long', hairCol: '#b0302a', top: 'tank', topCol: '#9b59ff', topCol2: '#fff', pants: '#e8a0c8', skin: 4, cap: false }, { hair: 'fade', top: 'jacket', topCol: '#2a9d8f', pants: '#222', skin: 0, cap: true, capCol: '#ffb300' }, { hair: 'bun', hairCol: '#2a1a10', top: 'tank', topCol: '#f2d45a', topCol2: '#333', pants: '#1c1c22', skin: 2, cap: false }, { hair: 'long', hairCol: '#e8d070', top: 'tank', topCol: '#ffffff', topCol2: '#e23a5a', pants: '#3a5a9a', skin: 5, cap: false }, { hair: 'twists', hl: '#ff78c8', top: 'jacket', topCol: '#111', pants: '#3a2a20', skin: 1, cap: false }];
const driverResistance = createDriverResistance({
  player: pl,
  available: () => !pl.car && !carTransition && !ck.K.dead && !ck.custody() && !ck.stunned() && !homeInside(),
  spawn(car) {
    const dist = car.M.wid * .5 + .68;
    const left = carSide(car, -1, dist), right = carSide(car, 1, dist);
    const at = [left, right].sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))
      .find(at => !city.collide({ ...at }, .35, 0).hit && !city.blocked(car.x, car.z, at.x, at.z));
    if (!at) return null;
    const look = PED_LOOKS[Math.floor(Math.random() * PED_LOOKS.length)];
    const p = makePerson(car.crew ? { ...look, top: 'hoodie', topCol: car.crew.col, cap: true, capCol: car.crew.col } : look);
    p.root.position.set(at.x, city.groundAt(at.x, at.z), at.z);
    p.root.rotation.y = Math.atan2(pl.x - at.x, pl.z - at.z);
    scene.add(p.root);
    const q = { p, ...at, tx: pl.x, tz: pl.z, sp: 1.4, hop: 0, fight: 14, atk: .32, brave: true, tag: car.crew?.name || 'DRIVER', carOwner: true };
    pedHome(q);
    PEDS.push(q);
    chatter.bubble(p, 'Hey! That’s my car!', 1.5);
    return q;
  },
  remove(driver) {
    const i = PEDS.indexOf(driver);
    if (i >= 0) PEDS.splice(i, 1);
    PEOPLE.delete(driver.p.root);
    scene.remove(driver.p.root);
  },
  notify: toast,
});
const activeParking = createActiveParking({
  scene, city, lots: parkingLots, traffic: TRAFFIC, player: pl,
  low: () => safeGraphics || Q.level <= 1, held: c => driverResistance.holds(c),
});
/* pedestrians walk the sidewalk ring around a block, corner to corner, and only step into the street at a crosswalk
   (straight across to the next block's corner, when no car is close). */
const LOTAT = new Map(city.lots.map((L) => [L.i + ',' + L.j, L])), SW = 1.1;
const cornerXY = (L, c) => ({ x: c === 1 || c === 2 ? L.x1 - SW : L.x0 + SW, z: c >= 2 ? L.z1 - SW : L.z0 + SW });
function pedHome(q) {   // put a ped (back) on the nearest block corner
  let best = null, bd = 1e9; for (const L of city.lots) for (let c = 0; c < 4; c++) { const p = cornerXY(L, c), d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; best = { L, c }; } }
  q.L = best.L; q.c = best.c; q.dir = Math.random() < 0.5 ? 1 : -1; q.cross = false; const t = cornerXY(q.L, q.c); q.tx = t.x; q.tz = t.z;
}
// a pedestrian who ends up in the road (fleeing, fighting, shoved by a car) is put straight back on the nearest curb
function curb(q) { if (city.groundAt(q.x, q.z) > 0.1) return; let bd = 1e9, bx = q.x, bz = q.z;
  for (const L of city.lots) { const x = Math.max(L.x0 + 0.6, Math.min(L.x1 - 0.6, q.x)), z = Math.max(L.z0 + 0.6, Math.min(L.z1 - 0.6, q.z)), d = (x - q.x) ** 2 + (z - q.z) ** 2; if (d < bd) { bd = d; bx = x; bz = z; } }
  q.x = bx; q.z = bz; }
function pedNext(q) {
  if (!q.L) return pedHome(q);
  const L = q.L, c = q.c;
  if (false) {   // pedestrians no longer cross the street: they stay on their block's sidewalk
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

const sideWalkers = [], spareWalkers = [];
let sidewalkRefresh = 0, sidewalkSerial = 0;
function refreshSidewalks(dt) {
  if ((sidewalkRefresh -= dt) > 0) return;
  sidewalkRefresh = .28;
  if (ck.custody() || ck.K.dead || ck.indoors() || homeInside() || pl.y > 3) return;
  const budget = sidewalkBudget(safeGraphics ? 0 : Q.level);
  const retireBeyond = Math.max(42, [27, 35, 48, 62, 78][Q.level] + 13);
  for (let i = sideWalkers.length - 1; i >= 0; i--) {
    const q = sideWalkers[i];
    if (q.fight > 0 || q.down > 0 || Math.hypot(q.x - pl.x, q.z - pl.z) < retireBeyond) continue;
    sideWalkers.splice(i, 1);
    PEDS.splice(PEDS.indexOf(q), 1);
    PEOPLE.delete(q.p.root); scene.remove(q.p.root);
    spareWalkers.push(q.p);
  }
  if (sideWalkers.length >= budget) return;
  const n = sidewalkSerial;
  const view = { x: camera.position.x, z: camera.position.z, yaw: cam.yaw };
  const at = pickNeighborhoodWalk(city, pl, view, PEDS, n, q => !inShop(q.x, q.z) && city.groundAt(q.x, q.z) < 1);
  if (!at) return;
  sidewalkSerial++;
  const role = n % 5 === 4 ? 'fighter' : n % 3 === 1 ? 'customer' : 'walker';
  const p = spareWalkers.pop() || makePerson(PED_LOOKS[n % PED_LOOKS.length]);
  p.root.name = 'Neighborhood ' + role;
  p.root.rotation.set(0, 0, 0);
  p.root.position.set(at.x, city.groundAt(at.x, at.z), at.z);
  p.root.traverse(o => { if (o.isMesh) o.castShadow = false; });
  scene.add(p.root); PEOPLE.add(p.root);
  const goal = cornerXY(at.L, at.c);
  const q = { p, x: at.x, z: at.z, L: at.L, c: at.c, dir: at.dir, tx: goal.x, tz: goal.z,
    sp: role === 'fighter' ? 1.65 : 1.24 + n % 4 * .12, hop: 0, neighborhoodRole: role,
    brave: role === 'fighter' ? true : undefined, tag: role === 'fighter' ? 'LOCAL FIGHTER' : role === 'customer' ? 'CUSTOMER' : undefined };
  if (role === 'customer') {
    const shops = ck.PLACES.filter(store => ['food', 'boutique'].includes(store.kind) && store.room);
    for (const store of shops) {
      const front = { x: store.room.cx + 2.6, z: store.room.fz - 1.22 };
      if (Math.hypot(front.x - q.x, front.z - q.z) > 18 ||
          city.groundAt(front.x, front.z) < .2 || city.collide({ ...front }, .35, .24).hit ||
          city.blocked(q.x, q.z, front.x, front.z)) continue;
      q.tx = front.x; q.tz = front.z; q.shopVisit = true; break;
    }
  }
  PEDS.push(q); sideWalkers.push(q);
}

/* ---------- crime kit: police, DREAM ARMS, court, jail, prison ---------- */
const lotAt = (i, j) => city.lots.find((l) => l.i === i && l.j === j);
const streetGround = (x, z) => city.groundAt(x, z);
const OWNER = { on: false };   // set once the server confirms the site owner is signed in (bottom of this file)
const ck = installCrime({
  pedAttacked: (ped) => { G.civilianHit(ped); return true; },
  addFurnitureSeat,
  onNpcLoot: dropNpcLoot,
  onBookingSearch: () => {
    const units = cornerSales.confiscate();
    if (!units) return null;
    toast(`Booking search: ${units} units confiscated. Possession added.`, 3000);
    return { why: 'Possession of weed stock', stars: 1 };
  },
  onPrisonSearch: () => {
    const found = [], units = cornerSales.confiscate();
    if (units) found.push(`weed stock (${units})`);
    if (prisonHustles.confiscate()) found.push('yard parcel');
    return found;
  },
  creditBooks: facilityBooks.credit,
  visitBoothBusy: i => visitBoothBusy(i),
  prisonHustleLabel: () => prisonHustles.label(),
  prisonHustleUse: () => prisonHustles.use(), immune: () => OWNER.on, onDowned: () => HOSP && HOSP.onDowned(), noStops: () => !!(typeof CH !== 'undefined' && CH && (CH.kind === 'race' || CH.kind === 'mission')), barExtra: () => { let inv = null; try { inv = inventory.data(); } catch (e) { return []; } if (!inv) return []; const n = inv.medkits || 0; return [{ icon: '✚', name: 'FIRST AID', n, off: !n || ck.K.hp >= 100, use() { if (!inv.medkits || ck.K.hp >= 100) return; inv.medkits--; ck.K.hp = Math.min(100, ck.K.hp + 35); save(); toast('First aid used · +35 health'); } }]; }, scene, city, camera, cam, inp, audio, chatter, SAVE, save, toast, pl, paintCash: () => paintCash(), copFoot: 6, copCars: 3, targets: () => [...(typeof G !== 'undefined' ? G.targets() : []), ...(typeof MIS !== 'undefined' ? MIS.targets() : []), ...pvpTargets(), ...(MUG.m && MUG.m.state !== 'down' ? [MUG.m] : [])], onShot: (a, b, col) => pvpShot(a, b, col),
  me: () => me, wear: (suit) => { scene.remove(me.root); me = (suit ? makePerson : makePlayer)(suit ? Object.assign({}, SAVE.look, suit, { hair: SAVE.look.hair, hairCol: SAVE.look.hairCol, body: SAVE.look.body }) : SAVE.look); scene.add(me.root); },
  night: () => LSKY.night, inCar: () => !!visibleCar(), car: () => visibleCar() || myCar, exitCar: () => leaveCar(true), peds: () => PEDS, traffic: () => TRAFFIC,
  blocks: { arms: lotAt(...CRIME_BLOCKS.arms), pd: lotAt(...CRIME_BLOCKS.pd), court: lotAt(...CRIME_BLOCKS.court), prison: lotAt(...CRIME_BLOCKS.prison) },
  names: { arms: 'DREAM ARMS', pd: 'DREAM CITY PD', court: 'DREAM CITY COURT', prison: 'DREAM STATE PRISON', city: 'Dream City' },
  spawn: () => { const sp = spawnPoint(false); pl.y = 0; return { x: sp.x, z: sp.z }; }, moved: () => { cam.init = false; pl.vx = pl.vz = 0; }, onArrest: () => { closePrisonVisit(); clearCh(); phToggle(false); lobbyCalls.hangUp(); PH.offers = []; phNote(null); }, playing: () => state === 'play', aboveStreet: () => (pl.y > 2.8 && homeInside()) || insideKicksBasement(pl), canFire: () => !passengerCar && !furniture.seat && !PH.open && !visitBlocksControls() && !carTransition && !occupiedHome()?.moving && !insideKicksBasement(pl) });

/* ---------- FITNESS: gym machines in the city, yard gym + hoops + visiting booths in prison. STR = harder punches, CARDIO = faster sprint ---------- */
const FIT = installFitness({ scene, SAVE, save, toast, audio, pl, me: () => me,
  canStart: (running) => state === 'play' && !visibleCar() && !carTransition && !ck.K.dead && !ck.stunned() && ck.state === 'play' && (running || !PH.open) });
for (const st of ck.JUSTICE.fit) FIT.add(st);
ck.K.fitLabel = () => { const t = FIT.target(); return t && t.name; };
ck.K.fitUse = () => { const st = FIT.near(); if (!st) return false; FIT.start(st); return true; };
ck.K.punchMul = FIT.punchMul;
let gymsAdded = 0;
{ const st = document.createElement('style'); st.textContent = `#raceLights{position:fixed;left:50%;top:30%;transform:translate(-50%,-50%) scale(.8);z-index:70;font:900 120px Anton,Impact,sans-serif;color:#ff2d2d;text-shadow:0 6px 30px rgba(0,0,0,.6),0 0 40px #ff2d2d;opacity:0;transition:.15s;pointer-events:none}#raceLights.on{opacity:1;transform:translate(-50%,-50%) scale(1)}#raceLights.go{color:#3ddc84;text-shadow:0 0 40px #3ddc84}
#raceInv{position:fixed;left:50%;top:86px;transform:translateX(-50%);z-index:66;display:none;gap:10px;align-items:center;background:rgba(12,14,20,.92);border:2px solid #ffd60a;border-radius:14px;padding:10px 12px;color:#fff;font:600 13px system-ui;max-width:94vw}#raceInv.on{display:flex}#raceInv b{display:block;font:900 15px system-ui}#raceInv small{opacity:.8}#raceInv button{font:900 14px system-ui;border:0;border-radius:10px;padding:10px 14px;background:#ffd60a;color:#111}#raceInv button.no{background:#333;color:#fff}
#zevShop{position:fixed;inset:0;z-index:68;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.55)}#zevShop.on{display:flex}#zevShop .zevBox{width:min(440px,94vw);max-height:86vh;overflow:auto;background:#0d0d10;border:2px solid #ff2d55;border-radius:18px;padding:14px;color:#fff;font:600 13px system-ui}#zevShop h3{margin:0 0 8px;font:900 26px Anton,Impact,sans-serif;color:#ff2d55;letter-spacing:1px}
.zevCar{background:#1a1b20;border-radius:12px;padding:8px 10px;margin-bottom:8px}.zevCar b{display:block;font-size:15px}.zevCar small,.zevRow small{display:block;opacity:.7}.zevRow{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #222}.zevRow i{color:#ff2d55;font-style:normal;letter-spacing:2px}.zevRow button,.zevFull{font:900 13px system-ui;border:0;border-radius:10px;padding:9px 12px;background:#ff2d55;color:#fff;white-space:nowrap}.zevRow button:disabled{background:#333;color:#888}.zevFull{width:100%;margin-top:10px;padding:13px;background:linear-gradient(90deg,#ff2d55,#ffd60a);color:#111}.zevDone{text-align:center;color:#ffd60a;font-weight:900}
#nosBtn{position:fixed;right:150px;bottom:200px;z-index:40;width:66px;height:66px;border-radius:50%;border:3px solid #22e6ff;background:rgba(10,30,60,.8);color:#22e6ff;font:900 15px system-ui}#nosBtn.cd{opacity:.4}`; document.head.appendChild(st);
  document.body.insertAdjacentHTML('beforeend', '<div id="raceLights"></div><div id="raceInv"><div><b></b><small></small></div><button class="yes">JOIN</button><button class="no">✕</button></div><div id="zevShop"><div class="zevBox"><h3>ZEV SPORTS</h3><div id="zevBody"></div><button class="zevFull" id="zevClose" style="background:#333;color:#fff">DONE</button></div></div><button id="nosBtn" hidden>NOS</button>');
  $('raceInv').querySelector('.yes').onclick = raceJoin; $('raceInv').querySelector('.no').onclick = () => { RACE_INV = null; $('raceInv').classList.remove('on'); };
  $('zevClose').onclick = () => $('zevShop').classList.remove('on'); $('nosBtn').addEventListener('touchstart', (e) => { e.preventDefault(); nitro(); }, { passive: false }); $('nosBtn').onclick = nitro; }
function addGyms() { if (gymsAdded === SHOP_SPOTS.length) return; for (const S of SHOP_SPOTS.slice(gymsAdded)) for (const g of S.gear || []) FIT.add(Object.assign({ ok: () => !ck.custody() }, g)); gymsAdded = SHOP_SPOTS.length; }

/* ---------- clothing boutiques: try things on (turning preview), buy them, wear them ---------- */
const SLOT_OFF = { ...JEWELRY_OFF, shades: { shades: false }, cap: { cap: false } };
const CLOTHES = [
  { id: 's_gold', slot: 'shades', name: 'Sunglasses', price: 180, set: { shades: 'gold' } },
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
  const tryIt = (look) => { TRY = look; previewActor(TRY, pl); boutDraw(); };
  $('crRows').querySelectorAll('[data-try]').forEach((el) => (el.onclick = (e) => { if (e.target.closest('button')) return; const it = B.items.find((x) => x.id === el.dataset.try); tryIt(Object.assign({}, TRY, it.set)); }));
  $('crRows').querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => { const it = B.items.find((x) => x.id === b.dataset.buy); if (!it || owns(it)) return; if (SAVE.cash < it.price) { toast('Not enough cash'); return; } SAVE.cash -= it.price; SAVE.ward.push(it.id); if (!it.visual) Object.assign(SAVE.look, it.set); save(); paintCash(); beep(990); chatter.say(B.clerk.p, B.thanks[Math.floor(Math.random() * B.thanks.length)]); toast(`${it.name} is yours`); tryIt(Object.assign({}, SAVE.look)); }));
  $('crRows').querySelectorAll('[data-wear]').forEach((b) => (b.onclick = () => { const it = B.items.find((x) => x.id === b.dataset.wear); Object.assign(SAVE.look, it.set); save(); tryIt(Object.assign({}, SAVE.look)); }));
  $('crRows').querySelectorAll('[data-off]').forEach((b) => (b.onclick = () => { Object.assign(SAVE.look, SLOT_OFF[b.dataset.off]); save(); tryIt(Object.assign({}, SAVE.look)); }));
  $('crRows').querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { SAVE.look[b.dataset.col] = b.dataset.v; save(); tryIt(Object.assign({}, SAVE.look)); }));
}
function openBoutique(B) {
  $('crWear').hidden = true;
  BOUT = B; TRY = Object.assign({}, SAVE.look); document.body.classList.remove('playing'); state = 'create'; $('creator').classList.add('on'); $('crTitle').textContent = B.name; $('crDone').textContent = 'DONE';
  previewActor(TRY, pl); boutDraw(); chatter.say(B.clerk.p, B.hi);
}
function closeBoutique() { BOUT = null; TRY = null; $('creator').classList.remove('on'); closePreview(); rebuildMe(); panel(null); }
// bank, ATMs and Maybe Castle (counter screens pause the world like the shops do)
const SPOTS = installPlaces({ addFurnitureSeat, high: (secs, kind) => getHigh(secs, kind), scene, city, ck, SAVE, save, toast, lotAt, textTex, pl, chatter,
  medkit: () => { let inv = null; try { inv = inventory.data(); } catch (e) { return false; } if ((inv.medkits || 0) >= 5) return false; inv.medkits = (inv.medkits || 0) + 1; return true; },
  restyle: (k) => { const O = STYLE_OPTS[k] || []; if (!O.length) return 'Done'; const cur = SAVE.look[k], nx = O[(O.indexOf(cur) + 1 + Math.floor(Math.random() * (O.length - 1))) % O.length]; SAVE.look[k] = nx; if (k === 'capCol') SAVE.look.cap = true; rebuildMe(); return k === 'hair' ? 'New hairstyle: ' + nx : 'Looking fresh'; }, paintCash: () => paintCash(), money: (n) => money(n), hp: () => ck.K.hp,
  pause: () => { state = 'counter'; document.exitPointerLock?.(); document.body.classList.remove('playing'); }, resume: () => { state = 'play'; document.body.classList.add('playing'); } });
// crew operations (ops.js): chop shop, knockoff kicks, dice den, smuggling warehouse
const OPSYS = installOps({ scene, city, ck, SAVE, save, toast, money: (n) => money(n), paintCash: () => paintCash(), DISTRICTS, beep: (f) => beep(f),
  crew: () => SAVE.crew,
  isMine: (id) => turfOwner(id) === myCrew(),
  nearestMine: () => DISTRICTS.filter((d) => turfOwner(d.id) === myCrew()).sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0],
  route: (p, name) => { setPin(p.x, p.z, name); phApp('map'); },
  startRun: (spec) => startOpRun(spec) });
const kicksStore = createKicksStore({ scene, city, player: pl, camera, business: OPSYS.kicks, isOpen: OPSYS.kicksOpen,
  makePerson, crewColor: () => SAVE.crewCol, toast, beep, paintCash,
  canUse: () => state === 'play' && !visibleCar() && !carTransition && !ck.K.dead && !ck.custody() && !ck.stunned(),
  moved: () => { cam.init = false; pl.vx = pl.vz = 0; } });
// THE NETWORK (network.js): the underground chip empire, the 5th operation
const NET = installNetwork({ canDispatchCrew: () => !!SAVE.crew && state === 'play' && ck.state === 'play' && !ck.custody() && !ck.K.dead, scene, city, ck, SAVE, save, toast, pl, lotAt, chatter, money: (n) => money(n), paintCash: () => paintCash(), beep: (f) => beep(f),
  openApp: () => phApp('network'), redraw: () => phDraw(), notify: (t) => toast(t, 2800), pin: (x, z, n) => setPin(x, z, n) });
{ const t = SPOTS.taco, open0 = t.onOpen; t.onOpen = () => { if (CH && CH.kind === 'tacoshift' && CH.started) { const it = !CH.cleaning && (CH.mess || []).find((q) => !q.got && Math.hypot(q.x - pl.x, q.z - pl.z) < (q.kind === 'table' ? 2.0 : 1.9)); return it ? startClean(it) : tacoServe(); } return open0(); }; }
const BOUTIQUES = [];
{ const mk = (blk, name, short, icon, color, col, signCol, clerkLook, clerkName, hello, hi, thanks, items, colors) => { const L = lotAt(...blk), P = ck.storefront(L.x0 + 31, L.z0 + 4, 30, 22, 10, col, name, signCol, clerkLook, clerkName, 'boutique', short.toLowerCase().replace(/\W+/g, ''));
    Object.assign(P, { icon, color, label: short.toUpperCase(), onOpen: () => openBoutique(B) }); const B = { P, name, short, icon, hello, hi, thanks, items, colors, clerk: P.clerk, L }; BOUTIQUES.push(B); return B; };
  mk(SHOP_BLOCKS.outfit, 'ICE BOX JEWELERS', 'Ice Box Jewelers', '💎', '#7fe8ff', '#1a1f2e', '#0f6a8a', { body: 'female', skin: 3, hair: 'bun', hairCol: '#1d1410', top: 'jacket', topCol: '#111111', topCol2: '#ffd60a', pants: '#111111', cap: false }, 'JEWELER: DIAMOND DANA',
    'Dana: "Tap an item to try it on. Buy it, then tap Wear if you want to keep it on."', 'See anything you like?', ['Good choice.', 'That one is yours.', 'Enjoy it.'], JEWELRY, false);
  const C = mk(SHOP_BLOCKS.clothes, 'DRIP CITY THREADS', 'Drip City Threads', '👕', '#ff4fd8', '#f2e9e4', '#ff4fd8', { skin: 1, hair: 'twists', hairCol: '#1d1410', hl: '#ff78c8', top: 'puffer', topCol: '#ff4fd8', topCol2: '#111111', pants: '#111111', shoes: '#ffffff', cap: true, capStyle: 'beanie', capCol: '#111111', shades: 'gold' }, 'STYLIST: RICO',
    'Rico: "Try anything on. Colors are free."', 'What are we feeling today?', ['Drip confirmed.', 'Fresh. Very fresh.', 'Now you look like Dream City.'], CLOTHES, true);
  // window mannequins at Drip City Threads
  { const X = C.L.x0 + 31, Z = C.L.z0 + 4; [{ top: 'hoodie', topCol: '#d22b3a', topCol2: '#111111', cap: true, capStyle: 'beanie', capCol: '#111111' }, { top: 'puffer', topCol: '#ffb300', topCol2: '#111111', cap: false, shades: 'gold' }, { body: 'female', hair: 'long', top: 'tee', topCol: '#9b59ff', topCol2: '#ffffff', cap: false }].forEach((lk, k) => {
      const m = makePerson(Object.assign({ skin: 5, hair: 'fade', hairCol: '#e8e2d0', pants: '#111111', shoes: '#f4f4f4' }, lk)); m.root.position.set(X - 11 + k * 1.6, 0.25, Z - 0.8); m.root.rotation.y = Math.PI; scene.add(m.root); });
    ck.sign('HOODIES · PUFFERS · HATS', X, 5.4, Z + 3.65, 12, '#ffffff', '#ff4fd8', Math.PI); }
}


/* ---------- apartments, elevator and employment ---------- */
const HOMES = [
  buildResidence(scene, city, lotAt(...SHOP_BLOCKS.clothes), 0),
  buildResidence(scene, city, lotAt(...SHOP_BLOCKS.outfit), 1),
];
const livingRoomLight = new THREE.PointLight('#ffdfad', 0, 18, 1.65);
scene.add(livingRoomLight);
const occupiedHome = () => HOMES.find(home => inResidence(home, pl));
let safeOpen = null, safeMoving = null, mediaControl = null;
const apartmentMedia = createApartmentMedia(SCAPE.stations, () => ({ clock: nowStr(), weather: LSKY.raining ? 'Rain' : 'Clear' }));
// is there a roof over this spot? (cached on a 2 m grid; used so rain never falls through buildings)
const ROOF = new Map(); let ROOF_SOL = null;
function roofOver(x, z) {
  const k = Math.floor(x / 2) * 100003 + Math.floor(z / 2); let v = ROOF.get(k); if (v !== undefined) return v;
  if (!ROOF_SOL) ROOF_SOL = city.solids.filter((q) => q.h >= 3.5 && q.tag !== 'sea' && q.tag !== 'edge' && q.tag !== 'pole' && q.tag !== 'tree' && (q.x1 - q.x0) * (q.z1 - q.z0) > 6);
  const p = { x: x, z: z };
  v = ck.INTERIORS.some((R) => R.inside(x, z)) || HOMES.some((h) => inResidence(h, p)) || inShop(x, z) || !!ck.JUSTICE.cellHouse?.inside(x, z) || ROOF_SOL.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1);
  if (ROOF.size > 60000) ROOF.clear(); ROOF.set(k, v); return v;
}
function homeInside() { return !!occupiedHome(); }

const RENT_DAY = 86400000;
const EMPLOYERS = { taxi: 'Dream Ride', delivery: 'Sunset Tacos' };
let liftHome = null;
const lifeData = () => {
  const data = SAVE.lifeV1 ||= {};
  data.leases ||= {};
  if (!data.career) data.career = data.job && data.shifts ? { [data.job]: Number(data.shifts) || 0 } : {};
  return data;
};
const unitActive = (u) => Number(lifeData().leases[u.key]) > Date.now();
const leaseActive = (home, floor) => home.units.some((u) => u.floor === floor && unitActive(u));
const unitAt = (home) => { const fl = floorAt(pl, home.floors); let best = null, bd = 1e9; for (const u of home.units) if (u.floor === fl) { const d = Math.hypot(pl.x - u.door.x, pl.z - u.door.z); if (d < bd) { bd = d; best = u; } } return best; };
const myUnitHere = (home) => { const fl = floorAt(pl, home.floors), inside = pl.z < home.z + 2.2; if (!inside) return null; return home.units.find((u) => u.floor === fl && (home.units.filter((v) => v.floor === fl).length === 1 || Math.sign(pl.x - home.x) === u.side)) || null; };
function leasedUnit() {
  if (!invReady()) return null;
  const home = occupiedHome();
  const unit = home && myUnitHere(home);
  return unit && unitActive(unit) && Math.abs(pl.y - levelY(unit.floor)) < .65 ? unit : null;
}
const withinReach = (device, radius = 1.45) =>
  Math.hypot(pl.x - device.x, pl.z - device.z) < radius &&
  !city.collide({ x: (pl.x + device.x) / 2, z: (pl.z + device.z) / 2 }, .10, pl.y).hit;
function closeSafe() { safeOpen = null; }
function mediaUnit() {
  return mediaControl && leasedUnit() === mediaControl.unit && withinReach(mediaControl.unit[mediaControl.kind], 1.75)
    ? mediaControl.unit : null;
}
function apartmentTarget(unit) {
  const access = [
    { kind: 'safe', name: 'STASH SAFE' },
    { kind: 'tv', name: 'TELEVISION' },
    { kind: 'radio', name: 'RADIO' },
  ].filter(({ kind }) => withinReach(unit[kind]));
  if (!access.length) return null;
  const { kind, name } = access.reduce((a, b) =>
    Math.hypot(pl.x - unit[a.kind].x, pl.z - unit[a.kind].z) <= Math.hypot(pl.x - unit[b.kind].x, pl.z - unit[b.kind].z) ? a : b);
  return { name, use() {
    if (kind === 'safe') {
      safeOpen = safeMoving = unit;
      phApp('inventory');
    } else {
      mediaControl = { unit, kind };
      phApp('room-media');
    }
  } };
}
const furniture = createFurniture({
  player: pl,
  usable(seat) {
    if (visibleCar() || carTransition || ck.K.dead || ck.stunned() || ck.state !== 'play' ||
        visitBlocksControls() || FIT.active || !pl.ground || occupiedHome()?.moving) return false;
    if (seat.area && ck.mode !== seat.area) return false;
    if (seat.unit && leasedUnit() !== seat.unit) return false;
    return Math.abs(pl.y - (seat.floor ?? seat.h - .59)) < .36;
  },
  occupied: seat => SPOTS.seatTaken(seat) || [...OTHERS.values()].some(o =>
    o.seatY !== null && o.seatY !== undefined && Math.abs(o.seatY - (seat.h - .85)) < .30 &&
    Math.hypot(o.tx - seat.x, o.tz - seat.z) < .55),
  clear: (at, y, radius) => !city.collide({ ...at }, radius, y).hit,
  blocked: (at, y, seat) => {
    if (seat.area !== 'jail' && seat.area !== 'prison') return false;
    const hit = city.collide({ ...at }, .08, y).hit;
    return hit?.tag === 'cell' || hit?.tag === 'bldg';
  },
});
furniture.add(staticSeats);
furniture.add(HOMES.flatMap(home => home.seats));
furniture.add(SHOP_SPOTS.flatMap(shop => shop.seats.map(seat => Object.assign(seat, { kind: 'chair', area: 'free', floor: .25, space: .94 }))));
function furnitureTarget() {
  if (furniture.seat) return { name: 'STAND UP', use: furniture.stand };
  const seat = furniture.nearest();
  return seat ? { name: seatLabel(seat), use: () => furniture.sit(seat) } : null;
}

const apartmentCrew = createApartmentCrew({
  SAVE, save, homes: HOMES, player: pl, leaseEnd: u => Number(lifeData().leases[u.key]) || 0,
  crew: () => String(SAVE.crew || '').trim(), color: () => SAVE.crewCol,
  unitHere: home => inResidence(home, pl) ? myUnitHere(home) : null,
  levelY, groundAt: city.groundAt, clearAt: at => !city.collide({ x: at.x, z: at.z }, .38, at.y).hit,
  makePerson, attach: root => scene.add(root),
  remove: root => { PEOPLE.delete(root); scene.remove(root); },
  pose: (p, dt) => animPerson(p, 0, dt), notify: toast,
});
const wage = completed => 50 + Math.min(4, Math.floor(completed / 3)) * 20;

function lifeHTML() {
  const d = lifeData(), employer = d.job && EMPLOYERS[d.job];
  const completed = Number(d.career[d.job]) || 0;
  const housing = HOMES.map(home => '<div class="pcard"><b>' + home.name +
    '</b><button class="pbtn" data-life="route:' + home.index + '">ROUTE</button>' +
    home.units.map((u) => {
      const active = unitActive(u);
      return '<div class="dcLease"><small>' + u.label + ' · $' + u.rate +
        '/day' + (active ? '<br>Paid through ' + new Date(d.leases[u.key]).toLocaleString() : '') +
        '</small><button class="pbtn" data-life="rent:' + home.index + ':' + u.i + '">' +
        (active ? 'RENEW' : 'RENT') + '</button></div>' + apartmentCrew.html(home, u);
    }).join('') + '</div>').join('');
  return '<h4>HOUSING</h4>' + housing +
    '<h4>EMPLOYMENT</h4><div class="pcard"><b>' + (employer || 'Unemployed') +
    '</b><small>' + (Number(d.shifts) || 0) + ' completed shifts · $' + (Number(d.wages) || 0) + ' in wages</small>' +
    (employer ? '<small>Grade ' + (1 + Math.min(4, Math.floor(completed / 3))) + ' · $' + wage(completed) +
      ' shift wage plus job pay. Advance every three shifts.</small>' : '') +
    '<div class="prow"><button class="pbtn" data-life="hire:taxi" ' + (CH || d.job === 'taxi' ? 'disabled' : '') +
    '>DREAM RIDE</button><button class="pbtn" data-life="hire:delivery" ' + (CH || d.job === 'delivery' ? 'disabled' : '') +
    '>SUNSET TACOS</button></div><div class="prow">' + (d.job === 'delivery'
      ? '<button class="pbtn" data-life="shift" ' + (CH ? 'disabled' : '') + '>🛵 DELIVERY RUN</button><button class="pbtn" data-life="shift:store" ' + (CH ? 'disabled' : '') + '>🌮 WORK IN RESTAURANT</button></div><div class="prow">'
      : '<button class="pbtn" data-life="shift" ' + (CH || !employer ? 'disabled' : '') + '>START SHIFT</button>') + '<button class="pbtn" data-life="quit" ' + (CH || !employer ? 'disabled' : '') + '>RESIGN</button></div></div>';
}

function lifeAction(code) {
  if (state !== 'play' || ck.state !== 'play' || ck.custody() || ck.K.dead || ck.stunned()) return;
  if (code.startsWith('aptcrew:')) { apartmentCrew.action(code); return; }
  const d = lifeData(), [op, id, rawFloor] = code.split(':');
  if (op === 'route') {
    const home = HOMES[Number(id)];
    if (home) { setPin(home.x, home.entryZ, home.name); phApp('map'); }
  } else if (op === 'rent') {
    const home = HOMES[Number(id)], u = home && home.units[Number(rawFloor)];
    if (!u) return;
    const rate = u.rate;
    if (SAVE.cash < rate) { toast('Not enough Dream Cash'); return; }
    const key = u.key;
    SAVE.cash -= rate;
    const previousExpiry = Number(d.leases[key]) || 0;
    d.leases[key] = Math.max(Date.now(), previousExpiry) + RENT_DAY;
    apartmentCrew.onLeasePaid(u, previousExpiry, d.leases[key]);
    save();
    paintCash();
    toast('Rent paid · ' + u.label);
  } else if (!CH && op === 'hire' && Object.hasOwn(EMPLOYERS, id)) {
    d.job = id;
    save();
    toast('Hired by ' + EMPLOYERS[id]);
  } else if (!CH && op === 'quit') {
    delete d.job;
    save();
    toast('You resigned');
  } else if (!CH && op === 'shift' && Object.hasOwn(EMPLOYERS, d.job)) {
    phToggle(false);
    if (d.job === 'taxi') startTaxi();
    else if (id === 'store') startTacoShift();
    else startDelivery(true);
    if (CH) CH.employment = d.job;
  }
}

function homeTarget() {
  if (furniture.seat) return furnitureTarget();
  if (pl.car || carTransition || ck.custody() || ck.K.dead || ck.stunned()) return null;
  if (CH?.mis?.kind === 'bank') {
    const target = MIS.bankTarget();
    if (target) return target;
  }
  { const ft = FIT.target(); if (ft) return ft; }
  { const ht = HOSP.target(); if (ht) return ht; }
  const near = (x, z, r) => Math.hypot(pl.x - x, pl.z - z) < r;
  for (const home of HOMES) {
    const floor = floorAt(pl, home.floors);
    if (!floor && near(home.entry.x, home.entry.z, 2.5)) return { name: 'ENTRY', use: () => { home.entry.open = true; } };
    if (!inResidence(home, pl)) continue;
    if (home.moving) return null;
    const u = unitAt(home), door = u && u.door;
    if (door && near(door.x, door.z, 2.0)) {
      return { name: unitActive(u) || pl.z < door.z ? u.label.toUpperCase() : 'RENT ' + u.label.toUpperCase(), use: () => {
        if (unitActive(u) || pl.z < door.z) door.open = true;
        else { toast('Rent ' + u.label + ' to unlock it'); phApp('life'); }
      } };
    }
    if (near(home.lift.x, home.lift.z, 2.9)) return { name: 'LIFT', use: () => {
      const inCar = pl.z > home.lift.z + .42;
      if (inCar) { liftHome = home; phApp('lift'); }
      else if (Math.abs(home.elevator.position.y - levelY(floor)) < .04) home.liftDoors[floor].open = true;
      else {
        home.liftDoors.forEach(door => { door.open = false; });
        home.moving = { from: Math.round((home.elevator.position.y - .25) / 3.3), to: floor, t: 0, empty: true };
        toast('Elevator called');
      }
    } };
    const unit = leasedUnit();
    if (unit) {
      const device = apartmentTarget(unit);
      if (device) return device;
      if (near(unit.cabinet.x, unit.cabinet.z, 2.15)) return { name: 'STORAGE', use: () => phApp('inventory') };
    }
  }
  { const nt = NET.target(); if (nt) return nt; }
  if (CH && CH.kind === 'tacoshift' && CH.started && CH.mess && !CH.cleaning) for (const it of CH.mess) if (!it.got && near(it.x, it.z, it.kind === 'table' ? 2.0 : 1.9)) return { name: it.kind === 'table' ? 'WIPE TABLE' : 'MOP SPILL', use: () => startClean(it) };
  if (CH && CH.kind === 'tacoshift' && CH.started && CH.cust && CH.cust.state === 'wait') { const F = SPOTS.taco.stations.front; if (near(F.x, F.z + 1.5, 3.4)) return { name: 'SERVE ORDER', use: tacoServe }; }
  if (CH && CH.kind === 'tacoshift' && CH.started && !CH.cook) for (const st of ['grill', 'salsa', 'drinks']) { const S = SPOTS.taco.stations[st]; if (near(S.x, S.z, 2.2)) return { name: 'USE ' + STATION_NAME[st], use: () => tacoStation(st) }; }
  // any district flag you don't own: take it over
  for (const d of DISTRICTS) if (near(d.x, d.z, 3.6) && turfOwner(d.id) !== myCrew() && !(CH && CH.kind === 'takeover' && CH.d === d)) return { name: 'TAKE OVER', use: () => takeoverAt(d) };
  return null;
}

function sendLift(floor) {
  const home = liftHome;
  if (!home || home.moving || !invReady() || !inResidence(home, pl) ||
      Math.abs(pl.x - home.lift.x) > 1.8 || pl.z < home.lift.z + .28 || pl.z > home.lift.z + 2.8 ||
      !Number.isInteger(floor) || floor < 0 || floor >= home.floors) return;
  const from = floorAt(pl, home.floors);
  phToggle(false);
  if (floor === from) { home.liftDoors[from].open = true; return; }
  home.liftDoors.forEach(door => { door.open = false; });
  home.moving = { from, to: floor, t: 0 };
}

function updateHousing(dt) {
  for (const home of HOMES) updateResidence(home, pl, dt, !pl.car && !ck.custody() && !ck.K.dead && inResidence(home, pl),
    (u) => unitActive(u), Q.level);
  apartmentCrew.tick(dt);
  const unit = leasedUnit();
  if (safeOpen && (!PH.open || PH.app !== 'inventory' || unit !== safeOpen || !withinReach(safeOpen.safe, 1.75))) closeSafe();
  if (safeMoving) {
    const hinge = safeMoving.safe.hinge;
    const target = safeMoving === safeOpen ? -1.65 : 0;
    hinge.rotation.y = lerp(hinge.rotation.y, target, Math.min(1, dt * 10));
    if (!safeOpen && Math.abs(hinge.rotation.y) < .01) {
      hinge.rotation.y = 0;
      safeMoving = null;
    }
  }
  apartmentMedia.tick(unit, T);
  const home = occupiedHome();
  livingRoomLight.intensity = home ? 9 : 0;
  if (home) livingRoomLight.position.set(home.floors > 3 && pl.z < home.z + 2 ? home.x + Math.sign(pl.x - home.x) * 6 : home.x, levelY(floorAt(pl, home.floors)) + 2.5, pl.z < home.z + 2 ? home.z - 3 : home.z + 4.8);
}
function walkingGround() {
  const home = occupiedHome();
  return home ? levelY(floorAt(pl, home.floors)) : kicksStore.floorAt(pl) ??
    Math.max(streetGround(pl.x, pl.z), ck.floorAt ? ck.floorAt(pl.x, pl.z, pl.y || 0) : -Infinity);
}

/* ---------- Dream Coins ---------- */
const coinLayer = new THREE.Group();
coinLayer.visible = false;
scene.add(coinLayer);
const COINS = []; const coinGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.12, 20), coinMat = new THREE.MeshStandardMaterial({ color: '#ffd60a', metalness: 0.9, roughness: 0.25, emissive: '#7a5a00', emissiveIntensity: 0.4 });
function scatterCoins(n = 40) { coinLayer.clear(); COINS.length = 0; for (let i = 0; i < n; i++) { const p = i % 3 ? city.randomSidewalk() : city.randomRoadPoint(); const m = new THREE.Mesh(coinGeo, coinMat); m.rotation.x = Math.PI / 2; m.position.set(p.x, 1.1, p.z); coinLayer.add(m); COINS.push({ m, x: p.x, z: p.z }); } }
scatterCoins();

/* ---------- challenges ---------- */
let CH = null;   // active challenge
const ringGeo = new THREE.TorusGeometry(4, 0.35, 8, 32);
function clearCh() {
  if (typeof ck !== 'undefined') ck.K.clean = null;
  if (CH?.kind === 'mission' && typeof MIS !== 'undefined') {
    if (CH.mis?.kind === 'bank') MIS.stop();
    else setTimeout(() => { if (!CH || CH.kind !== 'mission') MIS.stop(); }, 3500);
  }
  if (CH?.kind === 'takeover') setTimeout(paintTurf, 0);
  if (CH?.kind === 'race') {
    for (let i = 0; i < CH.pts.length; i++) CH.objs[i].material.dispose();
    if (CH.phase !== 'go') raceLight('');
  }
  if (CH?.rider) scene.remove(CH.rider.root);
  CH?.objs?.forEach(object => scene.remove(object));
  CH = null;
  $('chHud').classList.remove('on');
}
/* ---------- STREET RACES: real grid start + 3-2-1 lights, AI racers driving the road grid, live positions.
   Online, the starter's race is sent as an invite to everyone in the lobby; whoever joins lines up on the same grid. ---------- */
const RACE_AI = [
  { name: 'NEON NINA', model: 'sport', col: '#22e6ff', k: .985 }, { name: 'BIG TONE', model: 'muscle', col: '#ff3b3b', k: 1.0 }, { name: 'DRIFT KING', model: 'sport', col: '#ff9f1a', k: 1.02 },
  { name: 'SLIM', model: 'muscle', col: '#7dff6a', k: .955 }, { name: 'LIL RICO', model: 'sedan', col: '#ffd60a', k: .93 } ];
const RACE_PAY = [900, 500, 300, 160, 90, 60];
const raceRng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function raceRoute(seed, sx, sz) {
  const R = raceRng(seed), RX = city.roadsX, RZ = city.roadsZ, near = (A, v) => A.reduce((b, a, k) => Math.abs(a - v) < Math.abs(A[b] - v) ? k : b, 0);
  let i = near(RX, sx), j = near(RZ, sz); i = clamp(i, 1, RX.length - 2); j = clamp(j, 1, RZ.length - 2);
  const start = { x: RX[i], z: RZ[j] }, pts = []; let dir = null;
  for (let k = 0; k < 8; k++) {
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter((d) => (!dir || !(d[0] === -dir[0] && d[1] === -dir[1])) && i + d[0] >= 0 && i + d[0] < RX.length && j + d[1] >= 0 && j + d[1] < RZ.length);
    const d = opts[Math.floor(R() * opts.length)]; let n = 1 + Math.floor(R() * 2); while (n-- > 0 && i + d[0] >= 0 && i + d[0] < RX.length && j + d[1] >= 0 && j + d[1] < RZ.length) { i += d[0]; j += d[1]; }
    pts.push({ x: RX[i], z: RZ[j] }); dir = d; }
  return { start, pts };
}
function gridSlot(R, k) { const a = R.pts[0], dx = a.x - R.start.x, dz = a.z - R.start.z, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, back = 9 + Math.floor(k / 2) * 8, lat = (k % 2 ? -1 : 1) * 2.8;
  if (R.id) { const p = R.point(-back, lat); return { x: p.x, z: p.z, yaw: Math.atan2(p.ux, p.uz) }; }
  return { x: R.start.x - fx * back - fz * lat, z: R.start.z - fz * back + fx * lat, yaw: Math.atan2(fx, fz) }; }
function raceBuild(R, id, host, slot, nAI) {
  clearCh();
  if (R.id) WP = null;
  const ringM = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9 });
  const objs = R.pts.map((q, k) => { const m = new THREE.Mesh(ringGeo, ringM(k === R.pts.length - 1 ? '#7dff6a' : '#ffd60a')); m.position.set(q.x, 4, q.z); m.visible = k < 2; if (k === 1) m.material.opacity = .35;
    if (R.id) { m.scale.x = R.width / 8.6; m.rotation.y = Math.atan2(q.ux, q.uz); }
    scene.add(m); return m; });
  if (!R.id) { const s = gridSlot(R, 0), line = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.2), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 24; const g = c.getContext('2d'); for (let x = 0; x < 32; x++) for (let y = 0; y < 3; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 8, y * 8, 8, 8); } const t = new THREE.CanvasTexture(c); return t; })() }));
    line.rotation.x = -Math.PI / 2; line.rotation.z = -s.yaw; line.position.set(R.start.x - Math.sin(s.yaw) * 5, .32, R.start.z - Math.cos(s.yaw) * 5); scene.add(line); objs.push(line); }
  const racers = [];
  const myTop = myCar ? myCar.M.speed : 30, myAcc = myCar ? myCar.M.accel : 12;
  const freeSlots = [0, 1, 2, 3, 4, 5, 6, 7].filter((q) => q !== slot);
  for (let k = 0; k < nAI; k++) { const A = RACE_AI[k % RACE_AI.length], car = makeCar(R.id === 'dirt' ? ['pickup', 'suv', 'atv', 'pickup', 'atvx'][k] : A.model, A.col), gs = gridSlot(R, freeSlots[k]);
    car.M = Object.assign({}, car.M, { speed: Math.max(26, myTop * A.k * (.97 + Math.random() * .05)), accel: Math.max(9, myAcc * A.k) }); car.x = gs.x; car.z = gs.z; car.yaw = gs.yaw; car.speed = 0; scene.add(car.root); driveCar(car, { gas: 0, brake: 0, steer: 0 }, .001, city);
    const drv = makePerson({ skin: (k * 2) % 6, hair: ['fade', 'twists', 'long', 'fade', 'bun'][k], top: 'jacket', topCol: A.col, cap: k % 2 === 0, capCol: '#111' }); car.root.add(drv.root); drv.root.position.set(-.38, -.42, -.2); animPerson(drv, 0, .016, false, false, true);
    racers.push({ ai: true, name: A.name, col: A.col, car, i: 0, done: false, time: 0, lane: (k % 2 ? -1 : 1) * (1.2 + Math.random() * 1.4), stuck: 0, rev: 0 }); objs.push(car.root); }
  CH = { kind: 'race', name: R.name?.toUpperCase() || (host === meId ? 'STREET RACE' : 'STREET RACE · LOBBY'), id, host, R, pts: R.pts, i: 0, t: 0, objs, racers, humans: new Map(), phase: 'wait', slot, pay: 0, progT: 0, lastLight: -1 };
  showCh();
  // line up: your car on your grid slot, you behind the wheel
  if (!myCar) spawnMyCar(false);
  const g = gridSlot(R, slot); if (pl.car || carTransition) leaveCar(true);
  myCar.x = g.x; myCar.z = g.z; myCar.yaw = g.yaw; myCar.speed = 0; driveCar(myCar, { gas: 0, brake: 0, steer: 0 }, .001, city);
  pl.x = g.x + Math.cos(g.yaw) * 1.6; pl.z = g.z - Math.sin(g.yaw) * 1.6; pl.y = .25; cam.init = false; startBoard(myCar);
}
function startRace(course) {
  if (ck.custody() || rides.passenger || ck.K.dead || ck.stunned()) return;
  const id = Math.random().toString(36).slice(2, 9), seed = Math.floor(Math.random() * 1e9);
  const R = Object.hasOwn(TRACKS, course) ? TRACKS[course] : raceRoute(seed, pl.car ? myCar.x : pl.x, pl.car ? myCar.z : pl.z);
  const online = ch && [...OTHERS.values()].some((o) => o.meta), waitMs = online ? 15000 : 0;
  raceBuild(R, id, meId, 0, 5);
  CH.joined = 1; CH.goMs = performance.now() + waitMs + (online ? 4000 : 6500); CH.phase = online ? 'wait' : 'count';
  if (online) { netSend({ t: 'raceinv', id, name: SAVE.name || 'Rider', seed, sx: R.start.x, sz: R.start.z, inMs: waitMs + 4000, track: R.id }); toast('🏁 Race invite sent to the lobby · starting in 15s', 3000); }
  else toast(R.id ? `🏁 ${R.name} · ${R.laps} laps · beat 5 drivers` : '🏁 STREET RACE · 8 checkpoints · beat 5 drivers', 2600);
}
/* invites */
let RACE_INV = null;
function raceInvite(m) {
  if (!m || typeof m.id !== 'string' || !Number.isFinite(m.seed) || !Number.isFinite(m.inMs)) return;
  if (m.track && !Object.hasOwn(TRACKS, m.track)) return;
  if (ck.custody() || (CH && CH.kind === 'race')) return;
  RACE_INV = { m, at: performance.now() }; const el = $('raceInv');
  el.querySelector('b').textContent = `🏁 ${String(m.name || 'A rider').slice(0, 18)} · ${TRACKS[m.track]?.name || 'Street Race'}`;
  el.classList.add('on');
}
function raceInviteTick() {
  const el = $('raceInv'); if (!RACE_INV) { el.classList.remove('on'); return; }
  const left = RACE_INV.m.inMs - (performance.now() - RACE_INV.at) - 3000;
  if (left <= 0 || (CH && CH.kind === 'race')) { RACE_INV = null; el.classList.remove('on'); return; }
  const track = TRACKS[RACE_INV.m.track];
  el.querySelector('small').textContent = `Join in ${Math.ceil(left / 1000)}s · ${track ? `${track.laps} laps` : '8 checkpoints'} · winner takes $${RACE_PAY[0]}`;
}
function raceJoin() {
  const I = RACE_INV; if (!I) return; RACE_INV = null; $('raceInv').classList.remove('on');
  if (ck.custody() || rides.passenger || ck.K.dead || ck.stunned()) return;
  const m = I.m, R = (m.track && TRACKS[m.track]) || raceRoute(m.seed, m.sx, m.sz), slot = 1 + Math.floor(Math.random() * 5);
  raceBuild(R, m.id, m.from, slot, 0); CH.goMs = I.at + m.inMs; CH.phase = 'wait';
  netSend({ t: 'racejoin', id: m.id, name: SAVE.name || 'Rider' }); toast('🏁 You joined the race · get to the line', 2400);
}
function raceMsg(m) {
  if (m.t === 'raceinv') return raceInvite(m);
  if (!CH || CH.kind !== 'race' || m.id !== CH.id) return;
  if (m.t === 'racejoin' && CH.host === meId) { CH.joined++; const slot = CH.joined - 1; netSend({ t: 'raceslot', id: CH.id, to: m.from, slot });
    const ai = CH.racers.filter((r) => r.ai && !r.gone); if (ai.length && CH.joined + ai.length > 6) { const r = ai[ai.length - 1]; r.gone = true; scene.remove(r.car.root); }
    toast(`🏁 ${String(m.name || 'A rider').slice(0, 18)} joined your race`); }
  if (m.t === 'raceslot' && m.to === meId && CH.phase !== 'go') { const g = gridSlot(CH.R, clamp(+m.slot || 1, 1, 7)); CH.slot = m.slot; myCar.x = g.x; myCar.z = g.z; myCar.yaw = g.yaw; driveCar(myCar, { gas: 0, brake: 0, steer: 0 }, .001, city); }
  if (m.t === 'raceprog') { const h = CH.humans.get(m.from) || { name: String(m.name || 'Rider').slice(0, 18) }; h.i = +m.i || 0; h.d = +m.d || 0; h.done = !!m.done; h.time = +m.time || 0; CH.humans.set(m.from, h); }
}
function raceStandings() {
  const L = [{ me: true, name: SAVE.name || 'YOU', i: CH.i, d: CH.d || 0, done: CH.done, time: CH.time || 0 }];
  for (const r of CH.racers) if (!r.gone) L.push({ name: r.name, i: r.i, d: Math.hypot(CH.pts[Math.min(r.i, CH.pts.length - 1)].x - r.car.x, CH.pts[Math.min(r.i, CH.pts.length - 1)].z - r.car.z), done: r.done, time: r.time });
  for (const [, h] of CH.humans) L.push(h);
  return L.sort((a, b) => (a.done && b.done) ? a.time - b.time : a.done ? -1 : b.done ? 1 : b.i - a.i || a.d - b.d);
}
function raceTick(dt) {
  const now = performance.now(), toGo = (CH.goMs - now) / 1000, N = CH.pts.length;
  const course = CH.R.id ? CH.R : null;
  if (CH.phase !== 'go') {
    if (myCar) { myCar.speed = 0; }
    if (toGo > 4) { CH.phase = 'wait'; return `WAITING FOR RACERS · ${Math.ceil(toGo - 4)}s · ${CH.joined || 1} in`; }
    CH.phase = 'count'; const n = Math.ceil(toGo); if (n !== CH.lastLight) { CH.lastLight = n; raceLight(n > 3 ? '' : n > 0 ? String(n) : 'GO!'); beep(n > 0 ? 440 : 880); }
    if (toGo <= 0) { CH.phase = 'go'; CH.t0 = now; CH.lastAt = { x: myCar?.x ?? pl.x, z: myCar?.z ?? pl.z }; setTimeout(() => raceLight(''), 900); }
    return 'GET READY';
  }
  const t = (now - CH.t0) / 1000; CH.t = t;
  // AI drivers: aim down the road at the next checkpoint (own lane), brake for corners, unstick themselves
  for (const r of CH.racers) { if (r.gone) continue; const c = r.car;
    if (r.done) { driveCar(c, { gas: 0, brake: c.speed > 1 ? 1 : 0, steer: 0 }, dt, city); continue; }
    if (course) {
      const before = { x: c.x, z: c.z };
      driveCar(c, trackDriver(course, c, r.lane), dt, city);
      if (crossedGate(before, c, CH.pts[r.i], course.width / 2) && ++r.i === N) {
        r.done = true; r.time = t; feed(`🏁 ${r.name} finished · ${t.toFixed(1)}s`);
      }
      continue;
    }
    const q = CH.pts[r.i], prev = r.i ? CH.pts[r.i - 1] : CH.R.start, nx = CH.pts[r.i + 1], sx = q.x - prev.x, sz = q.z - prev.z, sl = Math.hypot(sx, sz) || 1;
    const tx = q.x - sz / sl * r.lane, tz = q.z + sx / sl * r.lane, d = Math.hypot(tx - c.x, tz - c.z);
    let corner = 1; if (nx) { const ax = nx.x - q.x, az = nx.z - q.z, cs = (sx * ax + sz * az) / (sl * (Math.hypot(ax, az) || 1)); corner = cs > .7 ? 1 : cs > -.3 ? .45 : .3; }
    const brakeZone = 10 + c.speed * c.speed / 24, want = c.M.speed * (d < brakeZone ? corner : 1);
    const ang = wrapA(Math.atan2(tx - c.x, tz - c.z) - c.yaw); let steer = clamp(ang * 2.4, -1, 1), gas = c.speed < want ? 1 : 0, brake = c.speed > want + 1.5 ? 1 : 0;
    if (Math.abs(c.speed) < 1.2) r.stuck += dt; else r.stuck = 0; if (r.stuck > 1.6) { r.rev = 1.1; r.stuck = 0; }
    if (r.rev > 0) { r.rev -= dt; gas = 0; brake = 1; steer = -steer; }
    driveCar(c, { gas, brake, steer }, dt, city);
    if (d < 10 || (r.i > 0 && ((c.x - q.x) * sx + (c.z - q.z) * sz) > 0 && d < 18)) { r.i++; if (r.i >= N) { r.done = true; r.time = t; feed(`🏁 ${r.name} finished · ${t.toFixed(1)}s`); } } }
  // bumping: racers (and your car) push each other apart
  const all = CH.racers.filter((r) => !r.gone).map((r) => r.car); if (pl.car) all.push(myCar);
  for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) { const A = all[a], B = all[b], dx = B.x - A.x, dz = B.z - A.z, dd = Math.hypot(dx, dz); if (dd > 0 && dd < 2.4) { const k = (2.4 - dd) / 2 / dd; A.x -= dx * k; A.z -= dz * k; B.x += dx * k; B.z += dz * k; A.speed *= .985; B.speed *= .985; A.root.position.set(A.x, A.root.position.y, A.z); B.root.position.set(B.x, B.root.position.y, B.z); } }
  // you
  if (!CH.done) { const q = CH.pts[CH.i], px = pl.car ? myCar.x : pl.x, pz = pl.car ? myCar.z : pl.z, d = Math.hypot(q.x - px, q.z - pz); CH.d = d;
    const at = { x: px, z: pz };
    const passed = course ? pl.car && CH.lastAt && crossedGate(CH.lastAt, at, q, course.width / 2) : d < 8;
    CH.lastAt = at;
    if (!course) { target = q; CH.objs[CH.i].rotation.y += dt; }
    if (passed) { CH.objs[CH.i].visible = false; CH.i++; beep(880); if (CH.i < N) { CH.objs[CH.i].visible = true; CH.objs[CH.i].material.opacity = .9; if (CH.objs[CH.i + 1] && CH.i + 1 < N) { CH.objs[CH.i + 1].visible = true; CH.objs[CH.i + 1].material.opacity = .35; } }
      else { CH.done = true; CH.time = t; const place = raceStandings().findIndex((s) => s.me) + 1; CH.place = place; if (ch) netSend({ t: 'raceprog', id: CH.id, name: SAVE.name || 'Rider', i: CH.i, d: 0, done: 1, time: t });
        const key = course?.id || 'race', best = SAVE.best[key]; if (!best || t < best) SAVE.best[key] = t; CH.pay = RACE_PAY[place - 1] || 50; raceLight(place === 1 ? '1ST!' : `P${place}`); setTimeout(() => raceLight(''), 2200);
        finishCh(true, `${place === 1 ? 'YOU WON' : 'FINISHED P' + place} · ${t.toFixed(1)}s`); return null; } } }
  if (ch && (CH.progT -= dt) <= 0) { CH.progT = .3; netSend({ t: 'raceprog', id: CH.id, name: SAVE.name || 'Rider', i: CH.i, d: +(CH.d || 0).toFixed(1), done: 0, time: 0 }); }
  if (t > 300) { finishCh(false, 'RACE TIMED OUT'); return null; }
  const S = raceStandings(), pos = S.findIndex((s) => s.me) + 1;
  const lap = course ? `LAP ${Math.floor(CH.i / course.gatesPerLap) + 1}/${course.laps} · ` : '';
  const gate = course ? `${CH.i % course.gatesPerLap + 1}/${course.gatesPerLap}` : `${Math.min(CH.i + 1, N)}/${N}`;
  return `P${pos}/${S.length} · ${lap}CHECKPOINT ${gate} · ${t.toFixed(1)}s · ${Math.round(CH.d || 0)}m · ${S.slice(0, 3).map((s, k) => `${k + 1}.${s.me ? 'YOU' : s.name}`).join(' ')}`;
}
function raceLight(txt) { const el = $('raceLights'); el.textContent = txt; el.classList.toggle('on', !!txt); el.classList.toggle('go', txt === 'GO!'); }

/* ---------- ZEV SPORTS: performance auto shop beside Dream Motors. Drive into the bay, buy upgrades or the full build. ---------- */
const TUNE = { eng: { name: 'Engine', icon: '🔥', desc: 'Top speed +8% per stage', price: [1500, 3000, 5000] }, turbo: { name: 'Turbo', icon: '🌀', desc: 'Acceleration +12% per stage', price: [1200, 2500, 4500] },
  tires: { name: 'Race Tires', icon: '🛞', desc: 'Grip + cornering per stage', price: [600, 1200, 2000] }, brakes: { name: 'Brakes', icon: '🛑', desc: 'Stops harder per stage', price: [500, 1000, 1800] },
  susp: { name: 'Suspension', icon: '🔩', desc: 'Lowered, sharper steering', price: [700, 1400, 2400] }, nitro: { name: 'Nitrous', icon: '💨', desc: 'Press N (or the NOS button) for a 3 s boost', price: [3500] } };
SAVE.tune = SAVE.tune || {};
const tuneOf = (id) => (SAVE.tune[id] = SAVE.tune[id] || { eng: 0, turbo: 0, tires: 0, brakes: 0, susp: 0, nitro: 0 });
function applyTune(car) {
  if (!car || !car.model) return; const base = CAR_MODELS[car.model]; if (!base) return; const T2 = tuneOf(car.model);
  const { wid, len, hgt } = car.M;
  car.M = Object.assign({}, base, { wid, len, hgt, speed: base.speed * (1 + .08 * T2.eng), accel: base.accel * (1 + .12 * T2.turbo + .04 * T2.eng), grip: base.grip + .25 * T2.tires, turn: (base.turn || 1) * (1 + .05 * T2.tires + .05 * T2.susp), brakeMul: 1 + .25 * T2.brakes });
  car.tuned = T2;
  // looks: a wing once the engine/turbo is built, neon underglow on a full build, lowered on suspension
  if (car.kit) { car.body.remove(car.kit); car.kit = null; }
  const kit = new THREE.Group(), full = Object.keys(TUNE).every((k) => T2[k] >= TUNE[k].price.length), M = base;
  if (!M.kind && T2.eng + T2.turbo >= 3) { const wm = new THREE.MeshStandardMaterial({ color: '#111', roughness: .4, metalness: .4 }); const wing = new THREE.Mesh(new THREE.BoxGeometry(M.wid * .9, .06, .38), wm); wing.position.set(0, M.hgt + .02, -M.len / 2 + .3); kit.add(wing); for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.06, .28, .2), wm); st.position.set(s * M.wid * .3, M.hgt - .12, -M.len / 2 + .3); kit.add(st); } }
  if (full) { const glow = new THREE.Mesh(new THREE.PlaneGeometry(M.wid * .9, M.len * .8), new THREE.MeshBasicMaterial({ color: '#22e6ff', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = -.25; kit.add(glow); }
  car.body.add(kit); car.kit = kit; car.body.position.y = -.05 * T2.susp;
}
const NOS = { t: 0, cd: 0 };
function nitro() { if (!pl.car || !myCar.tuned || !myCar.tuned.nitro || NOS.t > 0 || NOS.cd > 0) return; NOS.t = 3; NOS.cd = 12; beep(220); toast('💨 NITROUS!', 900); }
function nitroTick(dt) {
  NOS.cd = Math.max(0, NOS.cd - dt); if (NOS.t <= 0) return; NOS.t -= dt;
  if (pl.car && myCar) { const cap = myCar.M.speed * 1.3; myCar.speed = Math.min(cap, myCar.speed + myCar.M.accel * 1.4 * dt); }
}
let ZEV = null;
function buildZevSports() {
  const L = lotAt(3, 3); if (!L) return; const x0 = L.x0 + 50, x1 = L.x1 - .6, z0 = L.z0 + 38, z1 = L.z1 - 2, cx = (x0 + x1) / 2, w = x1 - x0, d = z1 - z0, H = 6;
  const mat = (c, r = .8, m = 0, e) => { const q = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); if (e) { q.emissive = new THREE.Color(e); q.emissiveIntensity = .9; } return q; };
  const box = (bw, bh, bd, m, x, y, z, solid) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); if (solid) city.solid(x - bw / 2, z - bd / 2, x + bw / 2, z + bd / 2, bh + y - bh / 2, 'bldg'); return o; };
  const wall = mat('#1c1d22', .6, .3), acc = mat('#ff2d55', .5, .2, '#ff2d55'), floorM = mat('#3a3d44', .25, .3);
  box(w, .06, d, floorM, cx, .33, (z0 + z1) / 2, false);
  box(w, H, .4, wall, cx, H / 2 + .3, z1, true); box(.4, H, d, wall, x0, H / 2 + .3, (z0 + z1) / 2, true); box(.4, H, d, wall, x1, H / 2 + .3, (z0 + z1) / 2, true);
  box(w + .4, 1.6, .5, wall, cx, H - .5, z0, false); box(w + .4, .14, .3, acc, cx, H - 1.35, z0 - .26, false);   // header over the open bay door + neon strip
  const roofG = new THREE.Group(); scene.add(roofG); { const r = new THREE.Mesh(new THREE.BoxGeometry(w + .8, .3, d + .6), mat('#26272c')); r.position.set(cx, H + .45, (z0 + z1) / 2); roofG.add(r); }
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(w * .9, 1.4), new THREE.MeshBasicMaterial({ map: textTex('ZEV SPORTS', 1024, 160, '#0d0d10', '#ff2d55', '900 110px Anton, Impact, sans-serif') })); s.position.set(cx, H - .5, z0 - .27); s.rotation.y = Math.PI; scene.add(s); }
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.4, .7), new THREE.MeshBasicMaterial({ map: textTex('PERFORMANCE · TUNING · NOS', 1024, 160, '#ff2d55', '#ffffff', '800 64px Poppins, sans-serif') })); p.position.set(cx, H - 1.75, z0 - .27); p.rotation.y = Math.PI; roofG.add(p); }
  // bay: lift posts, yellow bay lines, tool chests, tire rack, dyno rollers, a mechanic
  const by = (z0 + z1) / 2 + 1; for (const s of [-1, 1]) { box(.25, 3.4, .25, mat('#d62828', .5, .5), cx + s * 2.1, 2, by, false); box(.12, .02, d - 4, mat('#ffd60a', .6), cx + s * 2.4, .37, by - 1, false); }
  box(4.6, .14, .5, mat('#9aa3ad', .4, .7), cx, 3.6, by, false);
  for (let k = 0; k < 3; k++) box(1.1, 1.2 + (k % 2) * .3, .6, mat(['#d62828', '#1d4ed8', '#111'][k], .4, .5), x0 + 1, .9 + (k % 2) * .15, z0 + 4 + k * 2.2, true);
  for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(.32, .12, 8, 16), mat('#141416', .9)); t.position.set(x1 - .5, .6 + k * .55, z1 - 2 - (k % 2) * .4); t.rotation.y = Math.PI / 2; scene.add(t); }
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 1.8, 14), mat('#8d939b', .3, .8)); r.rotation.z = Math.PI / 2; r.position.set(cx, .36, by + s * 1.3); scene.add(r); }
  const mech = makePerson({ skin: 3, hair: 'fade', top: 'jacket', topCol: '#ff2d55', pants: '#1c1d22', shoes: '#111', cap: true, capCol: '#111' }); mech.root.position.set(x1 - 1.4, .33, z0 + 3); mech.root.rotation.y = -Math.PI / 2; scene.add(mech.root);
  { const t = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex('MECHANIC: DRE', 640, 96, '#0d0d10', '#ff2d55', '800 40px Poppins, sans-serif') })); t.scale.set(3, .45, 1); t.position.y = 2.3; mech.root.add(t); }
  const light = new THREE.PointLight('#ffffff', 1.2, 18, 1.5); light.position.set(cx, H - .6, by); scene.add(light);
  ZEV = { x: cx, z: by, x0, x1, z0, z1, mech, roof: roofG };
  ck.INTERIORS.push({ cx, fz: z0, D: d, h: H, w, roof: roofG, glassMats: [], inside: (x, z) => x > x0 && x < x1 && z > z0 + .3 && z < z1 });
}
function zevPanel() {
  if (!myCar || !CAR_MODELS[myCar.model]) return; const id = myCar.model, T2 = tuneOf(id), M = CAR_MODELS[id];
  let left = 0; for (const [k, D] of Object.entries(TUNE)) for (let s = T2[k]; s < D.price.length; s++) left += D.price[s]; const pkg = Math.round(left * .85 / 50) * 50;
  $('zevBody').innerHTML = `<div class="zevCar"><b>${M.name}</b><small>Top ${Math.round(myCar.M.speed * 2.237)} mph · 0-60 ${(26.8 / myCar.M.accel).toFixed(1)}s · grip ${myCar.M.grip.toFixed(1)}</small></div>` +
    Object.entries(TUNE).map(([k, D]) => { const lv = T2[k], max = D.price.length, nxt = D.price[lv]; return `<div class="zevRow"><div><b>${D.icon} ${D.name}</b> <i>${'▮'.repeat(lv)}${'▯'.repeat(max - lv)}</i><small>${D.desc}</small></div>${lv >= max ? '<button disabled>MAXED</button>' : `<button data-tune="${k}">$${nxt.toLocaleString()}</button>`}</div>`; }).join('') +
    (left ? `<button class="zevFull" data-tune="full">⚡ FULL BUILD · EVERYTHING MAXED · $${pkg.toLocaleString()}</button>` : '<p class="zevDone">⚡ FULLY BUILT. Nothing left to bolt on.</p>');
  $('zevBody').querySelectorAll('[data-tune]').forEach((b) => b.onclick = () => {
    const k = b.dataset.tune, cost = k === 'full' ? pkg : TUNE[k].price[T2[k]]; if (SAVE.cash < cost) { toast(`Need $${cost.toLocaleString()}`); return; }
    SAVE.cash -= cost; paintCash(); if (k === 'full') for (const q of Object.keys(TUNE)) T2[q] = TUNE[q].price.length; else T2[k]++;
    save(); applyTune(myCar); beep(990); chatter.say(ZEV.mech, k === 'full' ? "She's a monster now. Go win something." : 'Bolted on. Feel that?'); toast(k === 'full' ? '⚡ FULL BUILD installed' : `${TUNE[k].icon} ${TUNE[k].name} stage ${T2[k]} installed`); zevPanel(); });
  $('zevShop').classList.add('on');
}
const nearZev = () => ZEV && !(CH && CH.kind === 'race') && pl.car && myCar && Math.hypot(myCar.x - ZEV.x, myCar.z - ZEV.z) < 4.5 && Math.abs(myCar.speed) < 2;
buildZevSports();
/* ---------- performance: people are ~20 draw calls each, so far-away ones stop rendering (and stop casting shadows sooner) ---------- */
let cullT = 0;
function cullPeople(dt) {
  cullT -= dt; if (cullT > 0) return; cullT = .2;
  const cp = camera.position, far = [26, 34, 46, 60, 75][Q.level] || 46, shad = [0, 12, 18, 24, 30][Q.level] || 18;
  for (const r of PEOPLE) {
    if (!r.parent) { PEOPLE.delete(r); continue; }
    const e = r.matrixWorld.elements, d = Math.hypot(e[12] - cp.x, e[14] - cp.z), want = r === me.root || d < shad ? 2 : d < far + (r.userData.roamingRival ? 8 : 0) ? 1 : 0;
    if (r.userData.lod === want) continue; r.userData.lod = want;
    r.traverse((o) => { if (!o.isMesh && !o.isSprite) return; if (o.userData.cs === undefined) o.userData.cs = o.castShadow; o.layers.set(want ? 0 : 1); if (o.isMesh) o.castShadow = want === 2 && o.userData.cs; });
  }
}
/* ---------- HIGH TIDE effects: mellow haze, slow health regen (gummies kick in late), vape steadies your aim ---------- */
const HIGH = { t: 0, kind: '', delay: 0 };
function getHigh(secs, kind) { HIGH.t = Math.max(HIGH.t, secs); HIGH.kind = kind; HIGH.delay = kind === 'gummies' ? 12 : 0; }
function highTick(dt) {
  const cv = $('cv'); if (HIGH.t <= 0) { if (cv.style.filter) cv.style.filter = ''; return; }
  if (HIGH.delay > 0) { HIGH.delay -= dt; if (HIGH.delay <= 0) toast('🍬 …okay, the gummies hit', 1800); return; }
  HIGH.t -= dt; const k = Math.min(1, HIGH.t / 8);
  ck.K.hp = Math.min(100, ck.K.hp + dt * (HIGH.kind === 'gummies' ? 1.2 : .6));
  const w = Math.sin(T * .7) * 12 * k; cv.style.filter = `saturate(${1 + .45 * k}) hue-rotate(${w}deg) contrast(${1 + .06 * k})`;
  if (HIGH.t <= 0) { cv.style.filter = ''; toast('The buzz wore off', 1400); }
}

const pickR = (L) => L[Math.floor(Math.random() * L.length)];
/* ---------- MUGGERS: after dark (and now and then by day) someone rolls up on you on foot. Pay, fight, or run. ---------- */
const MUG = { m: null, cd: 45, choiceT: 0 };
{ const st = document.createElement('style'); st.textContent = `#mugUI{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:65;display:none;background:rgba(10,8,14,.92);border:2px solid #ff3b3b;border-radius:16px;padding:12px 14px;color:#fff;font:600 13px system-ui;text-align:center;max-width:92vw}#mugUI.on{display:block}#mugUI b{display:block;font:900 22px Anton,Impact,sans-serif;color:#ff3b3b;letter-spacing:1px}#mugUI .mb{display:flex;gap:8px;justify-content:center;margin-top:10px}#mugUI button{font:900 14px system-ui;border:0;border-radius:10px;padding:11px 14px;color:#111;background:#ffd60a}#mugUI button.f{background:#ff3b3b;color:#fff}#mugUI button.r{background:#22e6ff}#mugUI i{display:block;height:4px;background:#ff3b3b;border-radius:2px;margin-top:8px;transition:width .1s linear}`; document.head.appendChild(st);
  document.body.insertAdjacentHTML('beforeend', '<div id="mugUI"><b>RUN YOUR POCKETS!</b><span id="mugTxt"></span><div class="mb"><button id="mugPay">PAY</button><button class="f" id="mugFight">FIGHT</button><button class="r" id="mugRun">RUN</button></div><i id="mugBar"></i></div>'); }
const mugCash = () => Math.min(600, Math.max(20, Math.round(SAVE.cash * .2)));
function mugSpawn() {
  const night = LSKY.night > .45, a = pl.yaw + Math.PI + (Math.random() - .5) * 1.2, x = pl.x + Math.sin(a) * 22, z = pl.z + Math.cos(a) * 22;
  const q = city.collide({ x, z }, .5, 0); if (q.hit) return;
  const gun = Math.random() < (night ? .4 : .2), p = makePerson({ skin: Math.floor(Math.random() * 6), hair: 'fade', top: 'hoodie', topCol: ['#1a1a1d', '#2b2f3a', '#3a1e1e'][Math.floor(Math.random() * 3)], topCol2: '#111', pants: '#1c1c22', shoes: '#111', cap: true, capStyle: 'beanie', capCol: '#0d0d10', shades: Math.random() < .5 });
  if (gun) { const g = ck.makeGun ? ck.makeGun('pistol') : null; if (g) holdItem(p, g); } else { const k = new THREE.Group(), bl = new THREE.Mesh(new THREE.BoxGeometry(.02, .02, .22), new THREE.MeshStandardMaterial({ color: '#dfe5ec', metalness: .9, roughness: .2 })); bl.position.z = .14; k.add(bl); const hd = new THREE.Mesh(new THREE.BoxGeometry(.035, .035, .1), new THREE.MeshStandardMaterial({ color: '#111' })); k.add(hd); holdItem(p, k); }
  p.root.position.set(q.x, .25, q.z); scene.add(p.root);
  const m = { p, x: q.x, z: q.z, gun, hp: 55, state: 'stalk', t: 0, swingT: 0, down: 0, flinch: 0,
    get maxhp() { return 55; },
    gangHit(dmg) { if (m.down > 0) return; m.hp -= dmg; m.flinch = .3; if (m.state !== 'fight') { m.state = 'fight'; mugClose(); } if (m.hp <= 0) { m.down = 1; m.state = 'down'; m.p.root.rotation.x = -Math.PI / 2; dropNpcLoot(m, 'street', 40 + Math.round(Math.random() * 120)); toast('Mugger down. Pick up the stash.', 2200); feed('🥊 You fought off a mugger'); setTimeout(() => mugClear(), 6000); } } };
  MUG.m = m;
}
function mugOpen() { const m = MUG.m; MUG.choiceT = 6; $('mugTxt').textContent = `${m.gun ? 'He flashes a pistol.' : 'He pulls a knife.'} He wants $${mugCash()}.`; $('mugPay').textContent = `PAY $${mugCash()}`; $('mugUI').classList.add('on'); chatter.say(m.p, pickR(['Run your pockets!', 'Wallet. Now.', 'Don\'t make this hard, run it!'])); audio.blip(220, 140, .3, 'sawtooth', .08); }
function mugClose() { $('mugUI').classList.remove('on'); MUG.choiceT = 0; }
function mugClear() { const m = MUG.m; if (m) scene.remove(m.p.root); MUG.m = null; mugClose(); MUG.cd = 90 + Math.random() * 90; }
function mugRob(hurt) { const take = Math.min(SAVE.cash, mugCash()); SAVE.cash -= take; paintCash(); save(); if (hurt) ck.hurtMe(hurt); toast(take ? `💸 Robbed: -$${take}` : 'He found nothing on you and shoved you down', 2600); feed(`💸 You got mugged${take ? ' for $' + take : ''}`); const m = MUG.m; if (m) { m.state = 'flee'; m.t = 0; } mugClose(); }
$('mugPay').onclick = () => { if (!MUG.m) return; const take = Math.min(SAVE.cash, mugCash()); SAVE.cash -= take; paintCash(); save(); chatter.say(MUG.m.p, 'Smart.'); toast(`You handed over $${take}`, 2000); MUG.m.state = 'flee'; MUG.m.t = 0; mugClose(); };
$('mugFight').onclick = () => { if (!MUG.m) return; MUG.m.state = 'fight'; chatter.say(MUG.m.p, 'Oh, you want it?'); mugClose(); };
$('mugRun').onclick = () => { if (!MUG.m) return; MUG.m.state = 'chase'; MUG.m.t = 0; toast('RUN! Sprint away (Shift / hold the stick)', 1800); mugClose(); };
function mugTick(dt) {
  const ok = state === 'play' && !pl.car && !ck.custody() && !ck.K.dead && !homeInside() && !inShop(pl.x, pl.z) && !ck.indoors() && !(CH && CH.kind === 'race');
  if (!MUG.m) { MUG.cd -= dt; if (MUG.cd <= 0 && ok) { MUG.cd = 30; if (Math.random() < (LSKY.night > .45 ? .5 : .12) && !ck.police.officers.some((o) => Math.hypot(o.x - pl.x, o.z - pl.z) < 40)) mugSpawn(); } return; }
  const m = MUG.m, d = Math.hypot(pl.x - m.x, pl.z - m.z); m.t += dt; m.flinch = Math.max(0, m.flinch - dt);
  if (m.state === 'down') return;
  if (!ok && m.state !== 'flee') { m.state = 'flee'; m.t = 0; mugClose(); }
  if (ck.police.officers.some((o) => Math.hypot(o.x - m.x, o.z - m.z) < 25) && m.state !== 'flee') { chatter.say(m.p, 'Cops! I\'m out!'); m.state = 'flee'; m.t = 0; mugClose(); }
  let tx = pl.x, tz = pl.z, sp = 0;
  if (m.state === 'stalk') { sp = 4.5; if (d < 2.6) { m.state = 'demand'; mugOpen(); } if (m.t > 25) { m.state = 'flee'; m.t = 0; } }
  else if (m.state === 'demand') { sp = 0; MUG.choiceT -= dt; $('mugBar').style.width = Math.max(0, MUG.choiceT / 6 * 100) + '%'; if (d > 4.5) { m.state = 'chase'; m.t = 0; mugClose(); } else if (MUG.choiceT <= 0) mugRob(m.gun ? 10 : 18); }
  else if (m.state === 'chase') { sp = 7.2; if (d < 1.4) mugRob(m.gun ? 8 : 14); else if (d > 26 || m.t > 9) { chatter.say(m.p, 'Next time…'); m.state = 'flee'; m.t = 0; toast('You lost him', 1500); } }
  else if (m.state === 'fight') { sp = d > 1.3 && !(m.flinch > 0) ? 3.4 : 0; m.swingT -= dt; if (d < 1.6 && m.swingT <= 0) { m.swingT = m.gun ? 1.4 : 1.0; const dmg = m.gun ? 9 : 12; ck.hurtMe(dmg); audio.blip(160, 70, .09, 'square', .1); } if (m.gun && d > 4 && m.swingT <= 0) { m.swingT = 1.6; ck.hurtMe(7); audio.blip(900, 120, .12, 'square', .14); } }
  else if (m.state === 'flee') { const a2 = Math.atan2(m.x - pl.x, m.z - pl.z); tx = m.x + Math.sin(a2) * 10; tz = m.z + Math.cos(a2) * 10; sp = 6.5; if (m.t > 6 || d > 60) return mugClear(); }
  if (sp > 0) { const a = Math.atan2(tx - m.x, tz - m.z), q = city.collide({ x: m.x + Math.sin(a) * sp * dt, z: m.z + Math.cos(a) * sp * dt }, .4, 0); m.x = q.x; m.z = q.z; m.p.root.rotation.y = a; }
  else m.p.root.rotation.y = Math.atan2(pl.x - m.x, pl.z - m.z);
  m.p.root.position.set(m.x, city.groundAt(m.x, m.z), m.z); animPerson(m.p, sp, dt, m.state === 'demand' || m.state === 'fight');
}


function startDelivery(fromTacos) {
  clearCh(); const TS = SPOTS.taco && SPOTS.taco.stations, from = fromTacos && TS ? { x: TS.door.x, z: TS.door.z - 2 } : city.randomSidewalk(), to = (() => { let q; do q = city.randomSidewalk(); while (Math.hypot(q.x - from.x, q.z - from.z) < 180); return q; })();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), new THREE.MeshStandardMaterial({ color: '#c8935a' })); box.position.set(from.x, 0.6, from.z); scene.add(box);
  const goal = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.2, 24), new THREE.MeshBasicMaterial({ color: '#22e6ff', transparent: true, opacity: 0.6 })); goal.position.set(to.x, 0.35, to.z); goal.visible = false; scene.add(goal);
  CH = { kind: 'delivery', name: fromTacos ? "SUNSET TACO'S DELIVERY" : 'DELIVERY RUSH', from, to, have: false, t: 0, limit: fromTacos ? 95 : 75, objs: [box, goal], box, goal, pay: 300 }; showCh(); toast(fromTacos ? "Pick up the order at Sunset Taco's, then deliver it before it gets cold" : 'DELIVERY RUSH: grab the box, beat the clock');
}
function startHunt() { clearCh(); scatterCoins(30); CH = { kind: 'hunt', name: 'COIN HUNT', got: 0, need: 12, t: 0, limit: 120, objs: [], pay: 250 }; showCh(); toast('COIN HUNT: 12 Dream Coins in 2:00'); }
function startTakeover() {
  let closest, range = Infinity;
  for (const d of DISTRICTS) {
    const distance = Math.hypot(d.x - pl.x, d.z - pl.z);
    if (turfOwner(d.id) === myCrew() || distance >= range) continue;
    closest = d;
    range = distance;
  }
  if (closest) takeoverAt(closest, true);
}
let lastHere = null; const HINTED = new Set();
/* ---------- Sunset Taco's restaurant shift: customers order, you cook at the stations, serve at the counter ---------- */
const TACO_ITEMS = { tacos: { ic: '🌮', name: 'TACOS', at: 'grill', t: 1.6 }, burrito: { ic: '🌯', name: 'BURRITO', at: 'grill', t: 2.2 }, nachos: { ic: '🧀', name: 'NACHOS', at: 'salsa', t: 1.4 }, horchata: { ic: '🥛', name: 'HORCHATA', at: 'drinks', t: 1.0 } };
const STATION_NAME = { grill: 'GRILL', salsa: 'SALSA BAR', drinks: 'DRINK MACHINE' };
const TACO_GUESTS = [
  { skin: 2, hair: 'fade', hairCol: '#111', top: 'hoodie', topCol: '#3a6fd6', topCol2: '#fff', pants: '#222', shoes: '#fff', cap: true, capCol: '#111' },
  { body: 'female', skin: 4, hair: 'bun', hairCol: '#3a2214', top: 'tee', topCol: '#2ec4b6', topCol2: '#fff', pants: '#1c1c22', shoes: '#eee', cap: false },
  { skin: 0, hair: 'twists', hairCol: '#111', hl: '#ffd60a', top: 'jacket', topCol: '#d22b3a', pants: '#2b3445', shoes: '#111', cap: false },
  { body: 'female', skin: 1, hair: 'ponytail', hairCol: '#111', top: 'puffer', topCol: '#9b59ff', topCol2: '#111', pants: '#c9ccd2', shoes: '#fff', cap: false },
  { skin: 5, hair: 'locs', hairCol: '#2a1a10', hl: '#2a1a10', top: 'tee', topCol: '#ffb02e', topCol2: '#111', pants: '#3a2a20', shoes: '#eee', cap: true, capStyle: 'beanie', capCol: '#2a6f4e' },
];
// supply / sell runs for crew operations: pick up, drop off, beat the clock (sell runs bring police heat)
function startOpRun(spec) {
  if (CH) { toast('Finish what you are doing first'); return; } phToggle(false); clearCh();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, .8, 1), new THREE.MeshStandardMaterial({ color: '#5a4630' })); box.position.set(spec.from.x, .65, spec.from.z); scene.add(box);
  const goal = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, .2, 24), new THREE.MeshBasicMaterial({ color: '#ff3b5c', transparent: true, opacity: .6 })); goal.position.set(spec.to.x, .35, spec.to.z); goal.visible = false; scene.add(goal);
  CH = { kind: 'oprun', name: spec.name, spec, have: false, t: 0, limit: spec.limit, objs: [box, goal], box, goal, pay: 0 }; showCh(); toast(spec.name + ': pick up the load', 2000);
}
function startTacoShift() {
  if (!SPOTS.taco || !SPOTS.taco.stations) return;
  clearCh(); CH = { kind: 'tacoshift', name: "SUNSET TACO'S SHIFT", started: false, t: 0, done: 0, need: 5, missed: 0, order: null, carry: [], cook: null, cust: null, earned: 0, objs: [], pay: 0 };
  showCh(); toast("Head to Sunset Taco's. Your shift starts when you walk in", 2600);
}
function tacoOrder() {
  const keys = Object.keys(TACO_ITEMS), n = 1 + Math.floor(Math.random() * Math.min(3, 1 + CH.done / 2)), items = [];
  for (let k = 0; k < n; k++) items.push(keys[Math.floor(Math.random() * keys.length)]);
  const S = SPOTS.taco.stations, p = makePerson(TACO_GUESTS[Math.floor(Math.random() * TACO_GUESTS.length)]); p.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  p.root.position.set(S.door.x, .31, S.door.z); scene.add(p.root); CH.objs.push(p.root);
  CH.cust = { p, x: S.door.x, z: S.door.z, state: 'in' }; CH.order = { items, t: 0, limit: 30 + items.length * 12 };
}
const orderSay = (o) => 'Can I get ' + o.items.map((it) => TACO_ITEMS[it].name.toLowerCase()).join(', ') + '?';
function tacoStation(st) {
  const o = CH.order; if (!o) { toast('No order yet. Wait for a customer'); return; }
  if (CH.carry.length >= 4) { toast('Hands full. Serve the order first'); return; }
  const have = CH.carry.slice(), todo = o.items.filter((it) => { const i = have.indexOf(it); if (i >= 0) { have.splice(i, 1); return false; } return true; });
  const item = todo.find((it) => TACO_ITEMS[it].at === st); if (!item) { toast(`The order doesn't need anything from the ${STATION_NAME[st].toLowerCase()}`); return; }
  const S = SPOTS.taco.stations[st]; CH.cook = { item, t: 0, x: S.x, z: S.z }; beep(520);
}
/* restaurant cleanup: guests leave messes. Wipe tables with a sponge (circles), mop spills with a real mop. Same animation as the prison jobs. */
function tacoMess() {
  const R = SPOTS.taco.room, tables = R.tables || [], table = tables.length && Math.random() < .55; CH.mess = CH.mess || [];
  let it;
  if (table) { const tb = tables[Math.floor(Math.random() * tables.length)], a = Math.random() * Math.PI * 2, x = tb.x + Math.sin(a) * .2, z = tb.z + Math.cos(a) * .2;
    const m = ck.messDecal('grime', .7); m.position.set(x, tb.top + .008, z); scene.add(m);
    it = { kind: 'table', m, x, z, top: tb.top, tb: { round: tb.round, stand: 1.0 }, t: 0 }; }
  else { let x, z; for (let k = 0; k < 30; k++) { x = R.cx + (Math.random() - .5) * 9; z = R.fz + 2 + Math.random() * Math.max(2, (R.bz - R.fz) - 5); const q = city.collide({ x, z }, 1.3, .3); if (!q.hit && R.inside(x, z)) break; }   // open floor, not under the counter
    const m = ck.messDecal('spill', 1.8); m.position.set(x, .32, z); scene.add(m);
    it = { kind: 'floor', m, x, z, y: .32, t: 0 }; }
  CH.mess.push(it); CH.objs.push(it.m); toast(it.kind === 'table' ? '🧽 A guest left a messy table — wipe it down' : '🪣 Somebody spilled horchata — grab the mop', 2400);
}
function startClean(it) { if (!CH || CH.cleaning) return; CH.cleaning = { it, t: 0, need: it.kind === 'table' ? 2.8 : 2.6 }; ck.K.clean = { tool: it.kind === 'table' ? 'sponge' : 'mop', workIt: it, working: true }; }
function cleanTick(dt) {
  if (!CH || !CH.mess) return;
  for (const it of CH.mess) if (!it.got) { it.t += dt; if (it.t > 60 && !(CH.cleaning && CH.cleaning.it === it)) { it.got = true; scene.remove(it.m); CH.earned = Math.max(0, CH.earned - 10); toast('A guest complained about the mess · -$10'); } }
  const C = CH.cleaning; if (!C) return; C.t += dt; const it = C.it, k = C.t / C.need; it.m.material.opacity = 1 - k;
  if (k >= 1) { it.got = true; scene.remove(it.m); ck.wetMark(it); CH.earned += 15; beep(990); toast(it.kind === 'table' ? '✨ Table clean · +$15' : '✨ Floor mopped · +$15'); CH.cleaning = null; ck.K.clean = null; CH.mess = CH.mess.filter((q) => !q.got); }
}
function tacoServe() {
  const o = CH.order, c = CH.cust; if (!o || !c || c.state !== 'wait') { toast('No customer at the counter yet'); return; }
  const have = CH.carry.slice(), miss = o.items.filter((it) => { const i = have.indexOf(it); if (i >= 0) { have.splice(i, 1); return false; } return true; });
  if (miss.length) { toast('Still need: ' + miss.map((it) => TACO_ITEMS[it].ic + ' ' + TACO_ITEMS[it].name).join(', ')); return; }
  CH.carry = have; const tip = Math.max(0, Math.round(25 * (1 - o.t / o.limit))), got = 40 + tip; CH.earned += got; CH.done++; beep(880);
  chatter.say(c.p, tip > 15 ? 'That was fast! Gracias!' : 'Thanks!'); toast(`Order served · +$${got}${tip ? ' (tip $' + tip + ')' : ''}`); c.state = 'out'; CH.order = null; if (CH.done < CH.need) setTimeout(() => { if (CH && CH.kind === 'tacoshift') tacoMess(); }, 1200);
  if (CH.done >= CH.need) { CH.pay = CH.earned; finishCh(true, 'SHIFT COMPLETE'); }
}
/* ---------- car radio ---------- */
if (SAVE.radio === undefined) SAVE.radio = 0;
SCAPE.setStation(SAVE.radio);
function nextStation() { const n = SCAPE.stations.length, i = SCAPE.station + 1 >= n ? -1 : SCAPE.station + 1; SCAPE.setStation(i); SAVE.radio = i; save(); audio.start(); const st = SCAPE.stations[i]; toast(st ? `📻 ${st.name} · ${st.tag}` : '📻 Radio off', 1600); paintRadio(true); }
let radioSig = '';
function paintRadio(force) { const el = $('radio'); if (!el) return; const st = SCAPE.stations[SCAPE.station], sig = (pl.car ? 1 : 0) + '|' + SCAPE.station; if (sig === radioSig && !force) return; radioSig = sig;
  el.innerHTML = st ? `<b style="color:${st.col}">📻 ${st.name}</b><span>${st.tag}</span><i>▸</i>` : '<b>📻 RADIO OFF</b><i>▸</i>'; }
function takeoverAt(d, fromPhone = false) {
  if (CH && CH.kind !== 'takeover') { toast('Finish your current job first'); return; }
  const own = turfOwner(d.id);
  if (own === myCrew()) return;
  clearCh();
  const rival = RIVALS.some(r => r.name === own);
  const need = fromPhone ? 8 : !own ? 12 : rival ? 20 : 25;
  const pay = fromPhone ? 200 : !own ? 250 : rival ? 500 : 650;
  CH = { kind: 'takeover', name: 'TAKEOVER · ' + d.name.toUpperCase(), d, hold: 0, t: 0, objs: [], pay, need, own, away: 0 };
  showCh();
  beep(520);
  toast(own ? `${own.replace(/^SOLO-/, '')} holds ${d.name}. Clear the defenders and hold the ring.` : `Hold the ring to claim ${d.name}`, 2600);
}
function canContestCorner() {
  return state === 'play' && ck.state === 'play' && !visibleCar() && !carTransition &&
    !ck.K.dead && !ck.custody() && !pvpSafe() && !ck.indoors() && !inShop(pl.x, pl.z) && Math.abs(pl.y) < 1.1;
}
function takeoverCorner() {
  return CH?.kind === 'takeover' && turfOwner(CH.d.id) === CH.own && canContestCorner() &&
    inDefendedCorner(pl, CH.d, city.RW) ? CH.d.id : undefined;
}
function showCh() { $('chHud').classList.add('on'); }
function finishCh(ok, msg) {
  if (!CH) return;
  if (CH.rider) {
    const rider = CH.rider;
    rider.root.visible = true;
    setTimeout(() => scene.remove(rider.root), 4000);
    CH.rider = null;
  }
  if (ok) {
    let wages = 0;
    const life = lifeData();
    if (CH.employment && CH.employment === life.job) {
      const completed = Number(life.career[life.job]) || 0;
      wages = wage(completed);
      life.career[life.job] = completed + 1;
      life.shifts = (Number(life.shifts) || 0) + 1;
      life.wages = (Number(life.wages) || 0) + wages;
    }
    const momentum = advanceCityMomentum(SAVE.cityMomentum, { kind: CH.kind, place: CH.place, secondsLeft: CH.limit - CH.t });
    SAVE.cityMomentum = momentum.state;
    const pay = CH.pay + wages + momentum.bonus;
    SAVE.cash += pay;
    SAVE.done++;
    SAVE.stats.earned += pay;
    SAVE.stats[CH.job || CH.employment ? 'jobs' : 'challenges']++;
    save();
    toast(`${msg || CH.name + ' DONE'} +$${CH.pay + wages}${wages ? ' · includes $' + wages + ' wages' : ''}${momentum.message ? ' · ' + momentum.message : ''}`, momentum.message ? 4200 : 2700);
  } else toast(msg || 'CHALLENGE FAILED', 2400);
  clearCh();
  paintCash();
}
function updateCh(dt) {
  if (!CH) return; CH.t += dt; let line = '';
  if (CH.kind === 'race') { const l = raceTick(dt); if (l === null || !CH) return; line = l; }
  else if (CH.kind === 'oprun') { const left = CH.limit - CH.t, sp = CH.spec; if (left <= 0) { sp.fail && CH.have && sp.fail(); return finishCh(false, 'TOO SLOW!'); } const px = pl.car ? myCar.x : pl.x, pz = pl.car ? myCar.z : pl.z;
    if (!CH.have) { CH.box.rotation.y += dt; target = sp.from; if (Math.hypot(sp.from.x - px, sp.from.z - pz) < 3.2) { if (sp.take?.() === false) return finishCh(false, 'LOAD NO LONGER AVAILABLE'); CH.have = true; CH.box.visible = false; CH.goal.visible = true; beep(660); toast(sp.pickMsg || 'Loaded'); if (sp.stars) ck.crime(sp.stars, 'Moving contraband', 'op' + Math.random()); } }
    else { target = sp.to; if (Math.hypot(sp.to.x - px, sp.to.z - pz) < 3.4) { CH.pay = sp.done() || 0; return finishCh(true, sp.msg || 'DONE'); } }
    line = `${CH.have ? 'DROP IT OFF' : 'PICK UP THE LOAD'} · ${Math.ceil(left)}s · ${Math.round(Math.hypot(target.x - px, target.z - pz))}m`; }
  else if (CH.kind === 'delivery') { const left = CH.limit - CH.t; if (left <= 0) return finishCh(false, 'TOO SLOW!'); const px = pl.car ? myCar.x : pl.x, pz = pl.car ? myCar.z : pl.z;
    if (!CH.have) { CH.box.rotation.y += dt; target = CH.from; if (Math.hypot(CH.from.x - px, CH.from.z - pz) < 3) { CH.have = true; CH.box.visible = false; CH.goal.visible = true; beep(660); toast('Got it! Deliver to the blue spot'); } }
    else { target = CH.to; if (Math.hypot(CH.to.x - px, CH.to.z - pz) < 3.2) { CH.pay = 300 + Math.round(left * 4); return finishCh(true, 'DELIVERED'); } }
    line = `${CH.have ? 'DELIVER IT' : 'PICK UP THE BOX'} · ${Math.ceil(left)}s · ${Math.round(Math.hypot(target.x - px, target.z - pz))}m`; }
  else if (CH.kind === 'hunt') { const left = CH.limit - CH.t; if (left <= 0) return finishCh(CH.got >= CH.need / 2, CH.got >= CH.need / 2 ? `${CH.got} COINS` : 'TIME UP'); line = `COINS ${CH.got}/${CH.need} · ${Math.ceil(left)}s`; let n = null, nd = 1e9; for (const c of COINS) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < nd) { nd = d; n = c; } } target = n; }
  else if (CH.kind === 'taxi') { const px = pl.car ? myCar.x : pl.x, pz = pl.car ? myCar.z : pl.z;
    if (!CH.got) { target = CH.at; if ((!CH.employment || (pl.car && !myCar.open)) && Math.hypot(CH.at.x - px, CH.at.z - pz) < 4) { CH.got = true; CH.t = 0; chatter.say(CH.rider, 'Thanks! Step on it!'); beep(660); } line = `PICK UP YOUR RIDER · ${Math.round(Math.hypot(CH.at.x - px, CH.at.z - pz))}m`; }
    else { target = CH.to; const r = CH.rider; r.root.visible = !pl.car; if (!pl.car) { r.root.position.set(pl.x - Math.sin(pl.yaw) * 1.6, 0.25, pl.z - Math.cos(pl.yaw) * 1.6); r.root.rotation.y = pl.yaw; animPerson(r, 3, dt); }
      const tip = Math.max(0, Math.round(70 - CH.t)), d = Math.hypot(CH.to.x - px, CH.to.z - pz);
      if (d < 5 && (!CH.employment || (pl.car && !myCar.open))) { r.root.position.set(CH.to.x, 0.25, CH.to.z); chatter.say(r, tip > 25 ? 'Fastest ride in Dream City!' : 'Thanks!'); CH.pay = 120 + tip; return finishCh(true, tip ? `FARE + $${tip} TIP` : 'FARE PAID'); }
      line = `DROP OFF · ${Math.round(d)}m · tip $${tip}`; } }
  else if (CH.kind === 'tacoshift') { const P = SPOTS.taco, S = P.stations, inside = P.room.inside(pl.x, pl.z); cleanTick(dt);
    if (!CH.started) { target = S.door; line = `GO TO SUNSET TACO'S · ${Math.round(Math.hypot(S.door.x - pl.x, S.door.z - pl.z))}m`; if (inside) { CH.started = true; toast('Shift started! Make each order at the grill, salsa bar or drink machine, then serve it at the counter', 3600); tacoOrder(); } }
    else {
      const c = CH.cust;
      if (c) { const tgt = c.state === 'in' ? S.front : c.state === 'out' ? S.door : null;
        if (tgt) { const dx = tgt.x - c.x, dz = tgt.z - c.z, d = Math.hypot(dx, dz);
          if (d > .15) { c.x += dx / d * Math.min(d, 1.3 * dt); c.z += dz / d * Math.min(d, 1.3 * dt); c.p.root.position.set(c.x, .31, c.z); c.p.root.rotation.y = Math.atan2(dx, dz); animPerson(c.p, 1.3, dt); }
          else if (c.state === 'in') { c.state = 'wait'; c.p.root.rotation.y = 0; chatter.say(c.p, orderSay(CH.order)); }
          else { scene.remove(c.p.root); CH.cust = null; CH.nextT = 2.5; } }
        else animPerson(c.p, 0, dt); }
      if (!CH.cust && CH.nextT !== undefined) { CH.nextT -= dt; if (CH.nextT <= 0) { CH.nextT = undefined; tacoOrder(); } }
      const o = CH.order;
      if (o && c && c.state === 'wait') { o.t += dt; if (o.t > o.limit) { CH.missed++; chatter.say(c.p, "Forget it, I'm out."); c.state = 'out'; CH.order = null; CH.carry = []; toast(`Order missed (${CH.missed}/2)`); if (CH.missed >= 2) return finishCh(false, 'TOO MANY ORDERS MISSED'); } }
      if (CH.cook) { CH.cook.t += dt; const it = TACO_ITEMS[CH.cook.item];
        if (Math.hypot(pl.x - CH.cook.x, pl.z - CH.cook.z) > 2.6) { CH.cook = null; toast('Stay at the station until it is ready'); }
        else if (CH.cook.t >= it.t) { CH.carry.push(CH.cook.item); beep(760); toast(it.ic + ' ' + it.name + ' ready'); CH.cook = null; } }
      const have = CH.carry.slice(), todo = o ? o.items.filter((it) => { const i = have.indexOf(it); if (i >= 0) { have.splice(i, 1); return false; } return true; }) : [];
      target = o && c && c.state === 'wait' ? (todo.length ? S[TACO_ITEMS[todo[0]].at] : S.front) : null;
      const cooking = CH.cook ? ` · ${TACO_ITEMS[CH.cook.item].ic} ${'▮'.repeat(Math.round(CH.cook.t / TACO_ITEMS[CH.cook.item].t * 5))}${'▯'.repeat(5 - Math.round(CH.cook.t / TACO_ITEMS[CH.cook.item].t * 5))}` : '';
      line = o && c && c.state === 'wait' ? `ORDER ${CH.done + 1}/${CH.need}: ${o.items.map((it) => TACO_ITEMS[it].ic).join(' ')} · ${todo.length ? 'make ' + todo.map((it) => TACO_ITEMS[it].name).join(', ') : 'SERVE AT THE COUNTER'} · ${Math.ceil(o.limit - o.t)}s${cooking}` : `ORDER ${CH.done + 1}/${CH.need} · next customer coming in · $${CH.earned} so far`;
      { const n = (CH.mess || []).filter((q) => !q.got).length; if (n) line += ` · 🧽 ${n} mess${n > 1 ? 'es' : ''} to clean`; }
    } }
  else if (CH.kind === 'mission') { const r = MIS.tick(dt); if (!r) return; if (r.done !== undefined) { CH.pay = MIS.active ? MIS.active.pay : CH.pay; return finishCh(r.done, r.msg); } line = r.line; target = r.target; }
  else if (CH.kind === 'takeover') {
    const d = CH.d, need = CH.need;
    target = d;
    const dd = Math.hypot(d.x - pl.x, d.z - pl.z);
    const inside = dd < 3.8 && canContestCorner();
    if (dd < 10) CH.arrived = true;
    if (ck.K.dead || ck.custody()) return finishCh(false, 'TAKEOVER FAILED');
    if (turfOwner(d.id) !== CH.own) return finishCh(false, 'THE CORNER CHANGED HANDS');
    const foes = inside ? G.threats(d) : 0;
    const pct = Math.min(100, Math.round(CH.hold / need * 100)), filled = Math.round(pct / 10);
    const bar = '▮'.repeat(filled) + '▯'.repeat(10 - filled);
    d.ring.material.color.set(inside && foes === 0 && Math.sin(T * 8) > 0 ? SAVE.crewCol : TURF[d.id]?.col || '#ffffff');
    if (inside && foes === 0) {
      CH.hold += dt;
      CH.away = 0;
      if (CH.hold >= need) { claim(d.id, myCrew(), SAVE.crewCol, true); return finishCh(true, d.name.toUpperCase() + ' IS YOURS'); }
    } else if (!inside) {
      CH.hold = Math.max(0, CH.hold - dt * .5);
      CH.away = CH.arrived && dd > 40 ? CH.away + dt : 0;
      if (CH.away > 6) return finishCh(false, 'YOU LEFT ' + d.name.toUpperCase());
    }
    if (!inside) line = dd < 3.8 && pvpSafe() ? 'WAIT FOR PROTECTION TO END' : `ENTER THE RING ON FOOT · ${bar} ${pct}% · ${Math.round(dd)}m`;
    else if (foes === null) line = 'CHECKING CORNER DEFENSES…';
    else if (foes) line = `CONTESTED · ${foes} DEFENDER${foes === 1 ? '' : 'S'} LEFT · ${bar} ${pct}%`;
    else line = `TAKING OVER ${d.name.toUpperCase()} ${bar} ${pct}%`;
  }
  $('chName').textContent = CH.name; $('chLine').textContent = line;
}
let target = null;

/* ---------- turf ---------- */
function myCrew() { return SAVE.crew || 'SOLO-' + (SAVE.name || 'RIDER'); }
function turfOwner(id) { return TURF[id] && TURF[id].crew; }
function claim(id, crew, col, mine) {
  const entry = TURF[id] = { crew, col, t: Math.max(Date.now(), (TURF[id]?.t ?? 0) + 1) };
  if (mine) { SAVE.turf = TURF; save(); netSend({ t: 'turf', id, crew, col, turfAt: entry.t }); feed(`${SAVE.name || 'You'} took ${DISTRICTS.find((d) => d.id === id).name}`); }
  paintTurf();
}
function mergeTurf(entries) {
  let changed = false;
  for (const d of DISTRICTS) {
    if (!Object.hasOwn(entries, d.id)) continue;
    const incoming = entries[d.id];
    if (typeof incoming?.crew !== 'string' || !/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(incoming.col)) continue;
    const t = Number.isFinite(incoming.t) ? incoming.t : 0;
    if (TURF[d.id] && (TURF[d.id].t ?? 0) >= t) continue;
    TURF[d.id] = { crew: incoming.crew, col: incoming.col, t };
    changed = true;
  }
  if (changed) { SAVE.turf = TURF; save(); paintTurf(); }
  return changed;
}
function paintTurf() { for (const d of DISTRICTS) { const o = TURF[d.id], col = o ? o.col : '#8a8a8a';
  d.ring.material.color.set(o ? o.col : '#ffffff'); d.band.color.set(col); d.band.emissive.set(col); d.band.emissiveIntensity = o ? .9 : .2;
  d.emb.material.map = emblemTex(o ? o.crew : '', col); d.emb.material.needsUpdate = true; d.emb.visible = !!o;
  d.tag.map = tagTex(o ? o.crew : null, col); d.tag.needsUpdate = true;
  d.curb.color.set(o ? col : '#9a9a9a'); d.curb.emissive.set(col); d.curb.emissiveIntensity = o ? .45 : 0; } boardView(); }
function boardView() { const n = Object.create(null); for (const id in TURF) { const c = TURF[id].crew; n[c] = n[c] || { n: 0, col: TURF[id].col }; n[c].n++; } const rows = Object.entries(n).sort((a, b) => b[1].n - a[1].n).slice(0, 5); $('board').innerHTML = rows.length ? rows.map(([c, v]) => `<div><i style="background:${escapeCrewText(v.col)}"></i>${escapeCrewText(c.replace(/^SOLO-/, ''))}<b>${v.n}</b></div>`).join('') : '<div>No turf taken yet</div>'; }

/* ---------- multiplayer lobby (Supabase Realtime) ---------- */
const SB_URL = 'https://gfxtobocpqagikouxqmp.supabase.co', SB_KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev', LOBBY = 'dream-city-1', MAX = 20;
const meId = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random())).slice(0, 12);
let ch = null, sb = null; const OTHERS = new Map();
const passengerAt = new THREE.Vector3();
function canBoardPassenger() {
  return !!ch && invReady() && !passengerCar && !PH.open && !FIT.active && !homeInside() &&
    !furniture.seat && !visitBlocksControls() && pl.ground && pl.y < .8 && !CH;
}
function passengerDoor(car) {
  const side = -1, d = car.M.wid / 2 + .72;
  return carSide(car, side, d);
}
function nearPassengerDoor(peer, boarding = false) {
  if (!peer.c?.cabin || (!boarding && Math.abs(peer.sp) > 3.5)) return false;
  const door = passengerDoor({ ...peer.c, x: peer.tx, z: peer.tz, yaw: peer.tyaw });
  return Math.hypot(door.x - pl.x, door.z - pl.z) < (boarding ? 3.3 : 2.55) &&
    !city.blocked(pl.x, pl.z, door.x, door.z, .7);
}
function nearbyDriver() {
  if (!canBoardPassenger()) return null;
  for (const peer of OTHERS.values()) {
    if (peer.inCar && validRideId(peer.rideTrip) && !peer.rideGuest &&
        Date.now() - peer.visitPacketAt < 1500 && nearPassengerDoor(peer)) return peer;
  }
  return null;
}
function exitPassenger(force = false) {
  if (!passengerCar) return;
  const driver = OTHERS.get(rides.passenger.driver);
  if (!force && Math.abs(driver?.sp || 0) > 3.5) { toast('Wait for the driver to slow down'); return; }
  const exit = passengerDoor(passengerCar);
  if (!force && (city.collide({ ...exit }, .43, 0).hit ||
      city.blocked(passengerCar.x, passengerCar.z, exit.x, exit.z, .7))) {
    toast('Passenger door is blocked');
    return;
  }
  rides.leave();
}
const rides = createSharedRides({
  id: meId, peers: OTHERS, send: netSend, makeId: () => crypto.randomUUID(),
  localDriver: () => state === 'play' && pl.car?.cabin && !ck.K.dead && !ck.custody() ? pl.car : null,
  canBoard: canBoardPassenger, nearDriver: nearPassengerDoor, notice: toast,
  onBoard(peer) {
    passengerCar = peer.c;
    document.body.classList.add('passenger');
    cam.yaw = peer.yaw;
    inp.fire = false;
    setCockpit(fp);
    document.body.classList.remove('fp');
    toast('Riding with ' + (peer.meta?.name || 'another player'));
  },
  onExit() {
    if (!passengerCar) return;
    const exit = passengerDoor(passengerCar);
    city.collide(exit, .43, 0);
    Object.assign(pl, { ...exit, y: streetGround(exit.x, exit.z), vx: 0, vz: 0, vy: 0 });
    passengerCar = null;
    document.body.classList.remove('passenger');
    setCockpit(false);
    document.body.classList.toggle('fp', fp);
    toast('On foot');
  },
});
function posePassenger(person, car, dt) {
  car.body.localToWorld(passengerAt.copy(car.cabin.passengerSeat));
  person.root.position.set(passengerAt.x, passengerAt.y - .85, passengerAt.z);
  person.root.rotation.set(0, car.yaw, car.body.rotation.z);
  animPerson(person, 0, dt, false, false, true);
}
async function netJoin() {
  try {
    if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    sb = sb || window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 20 } } });
    lobbyUnpeek(); ch = sb.channel(LOBBY, { config: { broadcast: { self: false, ack: false }, presence: { key: meId } } });
    ch.on('presence', { event: 'sync' }, netSync);
    ch.on('broadcast', { event: 'm' }, ({ payload }) => netMsg(payload));
    ch.subscribe(async (st) => {
      if (st === 'SUBSCRIBED') {
        await ch.track(meta());
        $('net').textContent = 'LIVE LOBBY';
        netSend({ t: 'hello' });
        // The host also needs the claims a returning guest loaded from their save.
        netSend({ t: 'turfs', all: TURF });
      } else if (['CLOSED', 'CHANNEL_ERROR', 'TIMED_OUT'].includes(st)) $('net').textContent = 'OFFLINE';
      refreshCrewInvites();
      lobbyCalls.sync();
    });
  } catch (e) { $('net').textContent = 'OFFLINE'; }
}
const JOINED = Date.now();
function gangHostId() {
  if (!ch) return meId;
  try {
    let best = [JOINED, meId];
    for (const [id, entries] of Object.entries(ch.presenceState())) {
      const joined = entries[0]?.joined ?? entries[0]?.at;
      if (joined < best[0] || joined === best[0] && id < best[1]) best = [joined, id];
    }
    return best[1];
  } catch { return meId; }
}
function isHost() { return !window.__client && gangHostId() === meId; }
function meta() { return { joined: JOINED, up: SAVE.crewUp, name: SAVE.name || 'Rider', crew: myCrew(), col: SAVE.crewCol, look: SAVE.look, car: SAVE.car, carCol: SAVE.carCol[SAVE.car] || null, at: Date.now(), voiceCall: lobbyCalls.supported }; }
function netLook() { if (ch) try { Promise.resolve(ch.track(meta())).catch(() => {}); } catch (e) {} }
function netSend(m) { if (window.__tap) window.__tap(Object.assign({ from: meId }, m)); if (ch) try { Promise.resolve(ch.send({ type: 'broadcast', event: 'm', payload: Object.assign({ from: meId }, m) })).catch(() => {}); } catch (e) {} }
function netSync() {
  const st = ch.presenceState(); const all = Object.entries(st).map(([k, v]) => [k, v[0]]).sort((a, b) => a[1].at - b[1].at).slice(0, MAX); const keep = new Set();
  for (const [id, m] of all) { if (id === meId) continue; keep.add(id); let o = OTHERS.get(id); const key = JSON.stringify([m.look, m.car, m.carCol]);
    if (!o || o.key !== key) { if (o) { scene.remove(o.p.root); scene.remove(o.c.root); } o = Object.assign(o || { id, x: 0, z: 0, yaw: 0, sp: 0, inCar: false }, { key, p: makePlayer(m.look), c: makeCar(m.car, m.carCol) }); const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(`${m.name} · ${String(m.crew).replace(/^SOLO-/, '')}`, 512, 80, m.col, '#120a1c', '800 36px Poppins, sans-serif'), depthTest: false })); tag.scale.set(2.4, 0.38, 1); tag.position.y = 2.5; o.p.root.add(tag); o.nameTag = tag; const tag2 = tag.clone(); tag2.position.y = 3; o.carTag = tag2; o.c.root.add(tag2); scene.add(o.p.root); scene.add(o.c.root); o.c.root.visible = false; OTHERS.set(id, o); }
    o.meta = m; }
  for (const [id, o] of OTHERS) if (!keep.has(id)) { scene.remove(o.p.root); scene.remove(o.c.root); OTHERS.delete(id); }
  $('players').textContent = `${all.length}/${MAX} IN CITY`; crewView(); refreshCrewInvites(); lobbyCalls.sync();
}
function netMsg(m) {
  if (m?.t === 'crew-invite' || m?.t === 'crew-invite-reply') { crewInvites.receive(m); return; }
  if (m?.t === 'lobby-call') { lobbyCalls.receive(m); return; }
  if (m?.t === 'prison-visit') { prisonVisits.receive(m); return; }
  if (!m) return;
  if (m.t === 'shared-ride') { rides.receive(m); return; }
  if (m.t === 'pos') { const o = OTHERS.get(m.from); if (!o || ![m.x, m.z, m.yaw, m.sp].every(Number.isFinite)) return;
    o.rideTrip = m.car && validRideId(m.rideTrip) ? m.rideTrip : null;
    o.rideGuest = o.rideTrip && typeof m.rideGuest === 'string' ? m.rideGuest : null;
    o.rideDriver = !m.car && (OTHERS.has(m.rideDriver) || m.rideDriver === meId) ? m.rideDriver : null;
    o.passengerTrip = o.rideDriver && validRideId(m.passengerTrip) ? m.passengerTrip : null;
    rides.refreshGuest(m.from, m);
    if (m.car && Object.hasOwn(CAR_MODELS, m.carModel) && o.c.model !== m.carModel) {
      scene.remove(o.c.root);
      o.c = makeCar(m.carModel, /^#[a-f0-9]{6}$/i.test(m.carPaint) ? m.carPaint : undefined);
      o.c.root.add(o.carTag);
      scene.add(o.c.root);
      o.paintHex = null;
    }
    if (m.car && /^#[a-f0-9]{6}$/i.test(m.carPaint) && o.paintHex !== m.carPaint) {
      o.c.paint.color.set(m.carPaint);
      o.paintHex = m.carPaint;
    }
    const minY = !m.car && kicksStore.inside(m) ? KICKS_BASEMENT_Y : -.35;
    o.tx = m.x; o.tz = m.z; o.ty = Number.isFinite(m.y) ? clamp(m.y, minY, 16) : null; o.tyaw = m.yaw; o.sp = m.sp; o.inCar = m.car;
    o.corner = typeof m.corner === 'string' && m.corner.length <= 8 ? m.corner : undefined;
    o.cornerSafe = m.cornerSafe !== false;
    o.seatY = !m.car && Number.isFinite(m.seatY) && o.ty !== null && Math.abs(m.seatY - o.ty) < .95 ? m.seatY : null; o.ko = !!m.ko; o.cu = !!m.cu; o.safe = !!m.safe; o.roamSafe = !!m.roamSafe; o.hp = m.hp; o.visitAvailable = m.visitAvailable === true && o.cu; o.visitBooth = Number.isInteger(m.visitBooth) && m.visitBooth >= 0 && m.visitBooth < 4 ? m.visitBooth : null; o.visitPacketAt = Date.now(); if (o.x === 0 && o.z === 0) { o.x = m.x; o.z = m.z; } }
  else if (m.t === 'turf') {
    if (mergeTurf({ [m.id]: { crew: m.crew, col: m.col, t: m.turfAt ?? Date.now() } })) {
      feed(`${m.crew.replace(/^SOLO-/, '')} took ${DISTRICTS.find((d) => d.id === m.id).name}`);
    }
  }
  else if (m.t === 'hello') netSend({ t: 'turfs', all: TURF });
  else if (m.t === 'turfs' && m.all && typeof m.all === 'object') mergeTurf(m.all);
  else if (m.t === 'gsnap' || m.t === 'ghit' || m.t === 'gev') G.onMsg(m);
  else if (m.t === 'chat') feed(`${m.name}: ${m.text}`);
  else if (m.t === 'pvp') { G.notePvp(m.from, m.to, m.dmg); if (m.to === meId) pvpHit(m); }
  else if (m.t === 'pvpko' && m.to === meId) { feed(`💀 You knocked out ${String(m.name || 'a rider').slice(0, 20)} · +$75 street rep`); PROG.credit(75); }
  else if (m.t === 'shot') pvpTracer(m);
  else if (m.t === 'raceinv' || m.t === 'racejoin' || m.t === 'raceslot' || m.t === 'raceprog') raceMsg(m);
}
/* ---------- PvP: other riders are fair game (fists and guns). The victim's own client applies the damage.
   No friendly fire inside a crew, no hits inside your apartment, 8 s of protection after a knockout, and cops
   who see you jump a player give you a star. Players in custody can only fight other players in custody. ---------- */
const PVP = { protectT: 3, warnT: 0, assaultT: 0, fx: [] };
function pvpSafe() { return PVP.protectT > 0 || !!prisonVisits.active || (typeof homeInside === 'function' && homeInside()) || insideKicksBasement(pl); }
function sameCrew(o) { const c = myCrew(); return !c.startsWith('SOLO-') && o.meta && o.meta.crew === c; }
function pvpTargets() {
  const out = []; if (ck.K.dead) return out;
  for (const [id, o] of OTHERS) {
    if (o.tx === undefined || o.inCar || o.ko || o.safe || !o.p.root.visible || sameCrew(o) || o.cu !== ck.custody()) continue;
    if (!o.foe) o.foe = { id, pvp: true, p: o.p, get x() { return o.x; }, get z() { return o.z; }, get down() { return o.ko ? 1 : 0; },
      gangHit(dmg) { if (o.ko || o.safe) return; const damage = Math.round(Math.min(80, dmg)); G.notePvp(meId, id, damage); netSend({ t: 'pvp', to: id, dmg: damage, by: SAVE.name || 'Rider' });
        if (PVP.assaultT <= 0 && !ck.custody() && ck.police.officers.some((c) => !(c.down > 0) && Math.hypot(c.x - pl.x, c.z - pl.z) < 40 && !city.blocked(c.x, c.z, pl.x, pl.z))) { PVP.assaultT = 25; ck.crime(1, 'Assault', 'pvp'); } } };
    out.push(o.foe);
  }
  return out;
}
function pvpHit(m) {
  if (ck.K.dead || pvpSafe()) return; const o = OTHERS.get(m.from); if (o && sameCrew(o)) return;
  const was = ck.K.dead; ck.hurtMe(clamp(+m.dmg || 0, 0, 80)); const who = String(m.by || 'A rider').slice(0, 20);
  if (PVP.warnT <= 0) { PVP.warnT = 6; feed(`⚔ ${who} is attacking you!`); }
  if (!was && ck.K.dead) { netSend({ t: 'pvpko', to: m.from, name: SAVE.name || 'Rider' }); feed(`💀 ${who} knocked you out`); PVP.protectT = 10; }
}
function pvpShot(a, b, col) { if (ch) netSend({ t: 'shot', a: [a.x, a.y, a.z].map((v) => +v.toFixed(2)), b: [b.x, b.y, b.z].map((v) => +v.toFixed(2)), c: col }); }
function pvpTracer(m) {
  if (!Array.isArray(m.a) || !Array.isArray(m.b) || !m.a.concat(m.b).every(Number.isFinite)) return;
  if (Math.hypot(m.a[0] - pl.x, m.a[2] - pl.z) > 160) return;
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...m.a), new THREE.Vector3(...m.b)]), l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: /^#[0-9a-f]{3,6}$/i.test(m.c) ? m.c : '#ffd27a', transparent: true }));
  scene.add(l); PVP.fx.push({ l, t: .12 }); const d = Math.hypot(m.a[0] - pl.x, m.a[2] - pl.z); audio.blip(140, 60, .07, 'square', .12 * Math.max(.05, 1 - d / 120));
}
function pvpTick(dt) {
  PVP.protectT = Math.max(0, PVP.protectT - dt); PVP.warnT -= dt; PVP.assaultT -= dt;
  for (let i = PVP.fx.length - 1; i >= 0; i--) { const f = PVP.fx[i]; f.t -= dt; f.l.material.opacity = Math.max(0, f.t / .12); if (f.t <= 0) { scene.remove(f.l); f.l.geometry.dispose(); f.l.material.dispose(); PVP.fx.splice(i, 1); } }
}

function crewView() {
  const mates = [...OTHERS.values()].filter((o) => o.meta && o.meta.crew === myCrew());
  const el = $('crewList');
  const head = document.createElement('div');
  head.className = 'crewHead';
  head.style.borderColor = SAVE.crewCol;
  head.textContent = myCrew().replace(/^SOLO-/, 'Solo: ');
  el.replaceChildren(head);
  for (const mate of mates) {
    const row = document.createElement('div');
    row.textContent = '● ' + String(mate.meta.name || 'Rider');
    el.append(row);
  }
  if (!mates.length) el.append('No crewmates online.');
}

let netT = 0;
function netTick(dt) { netT += dt; if (netT > 0.12 && ch) { netT = 0; const s = pl.car ? myCar : pl; netSend({ t: 'pos', x: +s.x.toFixed(2), z: +s.z.toFixed(2), yaw: +(pl.car ? myCar.yaw : pl.yaw).toFixed(2), sp: +(pl.car ? myCar.speed : pl.sp || 0).toFixed(1), y: +pl.y.toFixed(2), car: !!pl.car, carModel: pl.car?.model, carPaint: pl.car ? '#' + pl.car.paint.color.getHexString() : undefined,
      rideTrip: rides.trip?.id, rideGuest: rides.trip?.guest?.id,
      rideDriver: rides.passenger?.driver, passengerTrip: rides.passenger?.trip, rideToken: rides.passenger?.token,
      corner: takeoverCorner(), cornerSafe: !canContestCorner(),
      seatY: furniture.seat ? +(furniture.seat.h - .85).toFixed(2) : undefined, ko: ck.K.dead ? 1 : 0, cu: ck.custody() ? 1 : 0, roamSafe: !canConfront() ? 1 : 0, safe: pvpSafe() ? 1 : 0, hp: Math.round(ck.K.hp), visitAvailable: inmateReady() && !prisonVisits.active, visitBooth: prisonVisits.active?.booth ?? null }); }
  for (const [peer,o] of OTHERS) { if (o.tx === undefined) continue; const k = 1 - Math.exp(-dt * 8); o.x = lerp(o.x, o.tx, k); o.z = lerp(o.z, o.tz, k); o.yaw += wrapA(o.tyaw - o.yaw) * k;
    const sameLevel = insideKicksBasement(pl) === insideKicksBasement({ x: o.tx, z: o.tz, y: o.ty });
    const visible = sameLevel && Math.hypot(o.x - pl.x, o.z - pl.z) < Q.viewDist * 1.35;
    o.p.root.visible = visible && (!o.inCar || !!o.c.open);
    if (!o.hpBar || o.hpBar.parent !== o.p.root) { o.hpBar = new THREE.Mesh(new THREE.PlaneGeometry(.8, .07), new THREE.MeshBasicMaterial({ color: '#3ddc84', depthTest: false })); o.hpBar.renderOrder = 9; o.hpBar.position.y = 2.55; o.p.root.add(o.hpBar); }
    { const hp = Number.isFinite(o.hp) ? clamp(o.hp, 0, 100) : 100; o.hpBar.visible = hp < 100 && !o.ko && !sameCrew(o); o.hpBar.scale.x = Math.max(.02, hp / 100); o.hpBar.position.x = -.4 * (1 - hp / 100); o.hpBar.material.color.set(hp > 50 ? '#3ddc84' : hp > 25 ? '#ffd60a' : '#ff4d4d'); o.hpBar.quaternion.copy(camera.quaternion).premultiply(o.p.root.quaternion.clone().invert()); }
    o.c.root.visible = visible && o.inCar;
    if (!visible) continue;
    if (o.nameTag) o.nameTag.visible = !o.rideDriver;
    if (o.inCar) {
      o.c.x = o.x; o.c.z = o.z; o.c.yaw = o.yaw; o.c.speed = o.sp;
      o.c.root.position.set(o.x, 0, o.z); o.c.root.rotation.y = o.yaw;
      o.c.spin += o.sp * dt / .38;
      for (const wheel of o.c.wheels) wheel.children[0].rotation.x = o.c.spin;
      if (o.c.open) seatRider(o.p, o.c, dt);
    } else if (prisonVisits.active?.peer === peer) { const v = prisonVisits.active; posePerson(o.p,'phone',0,visitSeat(v,v.role === 'inmate' ? 'visitor' : 'inmate'),.3); } else { o.p.root.position.set(o.x, o.seatY ?? o.ty ?? city.groundAt(o.x, o.z), o.z); o.p.root.rotation.y = o.yaw;
      const seated = o.seatY != null && !o.ko;
      animPerson(o.p, seated ? 0 : Math.abs(o.sp), dt, false, false, seated); }
  }
  for (const o of OTHERS.values()) {
    if (!o.rideDriver || !o.p.root.visible) continue;
    const car = rides.vehicleFor(o);
    if (car?.cabin) posePassenger(o.p, car, dt);
  }
}

/* ---------- UI ---------- */
function toast(t, ms = 1800) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms); }
function feed(t) { const d = document.createElement('div'); d.className = 'kf'; d.textContent = t; $('feed').prepend(d); setTimeout(() => d.remove(), 6000); while ($('feed').children.length > 4) $('feed').lastChild.remove(); }
/* ---------- STARTER PACKS (real money or Zev Coins through the shared ZEV Store; prices are checked on the server) ---------- */
const PACKS_P2W = [
  { id: 'dct_street', icon: '💵', name: 'STREET STARTER', cash: 5000, gun: 'pistol', coins: 1000, usd: '1.99' },
  { id: 'dct_hustler', icon: '💰', name: 'HUSTLER PACK', cash: 15000, gun: 'smg', coins: 2800, usd: '4.99' },
  { id: 'dct_boss', icon: '🎖️', name: 'BOSS PACK', cash: 40000, gun: 'rifle', coins: 6000, usd: '9.99' },
  { id: 'dct_kingpin', icon: '👑', name: 'KINGPIN PACK', cash: 100000, gun: 'minigun', car: 'sport', coins: 13500, usd: '19.99', tag: 'BEST VALUE' },
];
const gunName = (id) => (ck.WEAPONS.find((w) => w.id === id) || {}).name || id;
function grantPack(id, n = 1) {
  const P = PACKS_P2W.find((p) => p.id === id); if (!P) return;
  SAVE.cash += P.cash * n; paintCash();
  ck.giveGun(P.gun);
  if (P.car) {
    if (!SAVE.cars.includes(P.car)) SAVE.cars.push(P.car);
    SAVE.car = P.car; SAVE.carCol[P.car] = '#d4af37';   // Kingpin gold
    SAVE.tune[P.car] = { eng: 3, turbo: 3, tires: 3, brakes: 3, susp: 3, nitro: 1 };   // fully built at Zev Sports
  }
  save();
  if (P.car && state === 'play' && !pl.car && !carTransition) spawnMyCar(true);
  toast(`${P.icon} ${P.name}: +$${(P.cash * n).toLocaleString()} · ${gunName(P.gun)}${P.car ? ' · Kingpin ' + CAR_MODELS[P.car].name : ''}`, 4000);
  audio.blip(660, 880, .25, 'triangle', .2);
}
function initPacks() {
  if (!window.ZevStore) return;
  ZevStore.init({ game: 'dreamcity', title: 'DREAM CITY STARTER PACKS',
    items: PACKS_P2W.map((P) => ({ id: P.id, icon: P.icon, coins: P.coins, usd: P.usd, qty: 1, chips: true,
      name: P.name + (P.tag ? ' · ' + P.tag : ''),
      desc: `$${P.cash.toLocaleString()} Dream Cash + ${gunName(P.gun)}${P.car ? ' + fully upgraded gold ' + CAR_MODELS[P.car].name + ' with nitrous' : ''}. In-game items only, no cash value.` })),
    onGrant: (id, n) => grantPack(id, n) });
}
if (window.ZevStore) setTimeout(initPacks, 0);
else $('dctStoreScript')?.addEventListener('load', initPacks, { once: true });
function openPacks() { if (!window.ZevStore) { toast('Store is loading, try again in a second'); return; } ZevStore.open(); }
function paintCash() { $('cash').textContent = '$' + SAVE.cash.toLocaleString(); if (window.DC_PROG) window.DC_PROG.onCash(); }
let AC; function beep(f) { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.frequency.value = f; o.connect(g); g.connect(AC.destination); g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.start(t); o.stop(t + 0.2); } catch (e) {} }
function panel(id) { if (id === 'challenges') $('cMomentum').textContent = cityMomentumHint(SAVE.cityMomentum); if (id && typeof PH !== 'undefined' && PH.open) phToggle(false); for (const p of ['title', 'menu', 'garage', 'crew', 'challenges', 'help', 'setup', 'keys']) $(p).classList.toggle('on', p === id); document.body.classList.toggle('playing', !id); if (id) { document.exitPointerLock?.(); state = id === 'title' || id === 'setup' ? 'title' : 'menu'; } else state = 'play'; }
function custodyFurniture() {
  const action = ck.label();
  return !action || /^(HOLD: (SLEEP|DIG TUNNEL|CRAFT DIGGER)|NEED A TOOL TO DIG)/.test(action) ? furnitureTarget() : null;
}
const canPlayHoops = () => state === 'play' && !pl.car && !rides.passenger && !carTransition && !furniture.seat &&
  !PH.open && !visitBlocksControls() && !ck.custody() && !ck.K.dead && !ck.stunned() && !FIT.active;
function raceDesk() {
  if (CH?.kind === 'race' || !parkContains(pl.x, pl.z) || (pl.car && Math.abs(myCar.speed) > 3)) return null;
  return Object.values(TRACKS).find(track => Math.hypot(track.access.x - pl.x, track.access.z - pl.z) < 5);
}
function onKey(c) {
  if (graphicsPaused) return;
  if (state === 'title') return;
  if (visitBlocksControls()) { if (c === 'Escape' || c === 'KeyM') closePrisonVisit(); return; }
  if (PH.open) {
    if (['Escape', 'Tab', 'KeyO'].includes(c)) phToggle(false);
    return;
  }
  if (state === 'play' && rides.passenger) {
    if (c === 'KeyE' || c === 'KeyF') exitPassenger();
    if (c === 'KeyV') toggleView();
    return;
  }
  if (state === 'play' && (c === 'KeyE' || c === 'KeyF')) {
    if (ck.custody() && c === 'KeyE' && ck.label().startsWith('HOLD:')) return;
    if (canPlayHoops() && basketball.use(pl)) return;
    if (furniture.seat) { furniture.stand(); return; }
    if (kicksStore.moving) return;
    const shopUse = kicksStore.target();
    if (shopUse) { shopUse.use(); return; }
    const bankAction = CH?.mis?.kind === 'bank' && MIS.bankTarget();
    if (bankAction) { bankAction.use(); return; }
    if (visitorReady()) { visitDeskOpen = true; resetVisitControls(); drawVisitPanel(); return; }
    const station = nearFacilityPhone();
    if (station) { openFacilityPhone(station); return; }
    if (ck.custody() && custodyFurniture()?.use()) return;
  }
  if ((c === 'KeyE' || c === 'KeyF') && state === 'play' && cornerSales.offer() && cornerSales.sell()) return;
  if (state === 'play' && (c === 'KeyE' || c === 'KeyF')) {
    const desk = raceDesk();
    if (desk) { startRace(desk.id); return; }
  }
  if (state === 'play' && pl.car && c === 'KeyR') { nextStation(); return; }
  if (state === 'play' && !carTransition && ck.onKey(c)) return;
  if (state === 'play' && (c === 'Tab' || c === 'KeyO')) { phToggle(); return; }
  if (state === 'play' && PH.offers[0] && c === 'KeyY') { acceptOffer(PH.offers[0]); return; }
  if (state === 'play' && PH.offers[0] && c === 'KeyN') { declineOffer(PH.offers[0]); return; }
  if (c === 'Escape' || c === 'KeyM') { if (state === 'play') { panel('menu'); } else panel(null); return; }
  if (state !== 'play' || carTransition || ck.custody() || ck.K.dead || ck.stunned()) return;
  if (rides.pending && (c === 'KeyE' || c === 'KeyF')) return;
  if (c === 'KeyV') { toggleView(); return; }
  if ((c === 'KeyE' || c === 'KeyF') && nearZev()) { zevPanel(); return; }
  if (c === 'KeyN') { nitro(); return; }
  if (c === 'KeyE' || c === 'KeyF') {
    const drop = nearbyDrop(), target = homeTarget();
    if (drop) {
      if (!inventory.pickup(drop)) toast('No room for that stack');
      return;
    }
    if (target) { target.use(); return; }
    if (furnitureTarget()?.use()) return;
    const driver = nearbyDriver();
    if (driver && rides.request(driver.id)) return;
  }
  if (c === 'KeyE' || c === 'KeyF') { if (!pl.car && SELLERS.some((q) => Math.hypot(pl.x - q.x, pl.z - q.z) < 3.5)) { chatter.say(SELLERS.find((q) => Math.hypot(pl.x - q.x, pl.z - q.z) < 3.5).p, "Let's find you a ride!"); garageView(); panel('garage'); } else if (!pl.car && chatter.nearest(PEDS, pl, 2.6) && !nearTraffic() && !(myCar && Math.hypot(myCar.x - pl.x, myCar.z - pl.z) < 4.5)) { const q = chatter.nearest(PEDS, pl, 2.6); chatter.say(q.p, chatter.pick('talk')); q.tx = q.x; q.tz = q.z; } else enterExit(); }
  if (c === 'KeyT') { const t = prompt('Say something to the city:'); if (t) { const msg = t.slice(0, 80); netSend({ t: 'chat', name: SAVE.name || 'Rider', text: msg }); feed(`${SAVE.name || 'You'}: ${msg}`); } }
}

/* character creator: live 3D preview + every style option */
const stage = new PreviewStage(scene, camera); let afterCreate = null;
const previewProps = stage.g.children.filter((child) => child.isMesh);
stage.key.color.set('#f3e5d2');
const previewRim = stage.g.children.find((child) => child.isPointLight && child !== stage.key);
previewRim.color.set('#a4bad4');
previewRim.intensity = 11;
function releasePreviewActor() {
  if (!stage.p) return;
  PEOPLE.delete(stage.p.root);
  stage.g.remove(stage.p.root);
  stage.p = null;
}
function closePreview() { stage.hide(); releasePreviewActor(); }
function previewActor(look, at, onFloor = false) {
  releasePreviewActor();
  stage.show(look, {}, at);
  for (const prop of previewProps) prop.visible = !onFloor;
  if (onFloor) stage.p.root.position.y = .01;
  addStreetwear(stage.p);
  addPlayerJewelry(stage.p, look);
}
function showCharacterPreview() {
  const home = HOMES[1];
  previewActor(SAVE.look, { x: home.x - 2.2, z: home.z - 3.8 }, true);
  stage.g.position.y = .27;
}
function updatePresentationLighting(dt, indoor = false) {
  follow(camera.position.x, camera.position.z);
  LSKY.update(dt, camera.position.x, camera.position.z, { presentation: true, indoor });
  updateRoadFinish(.42);
  const night = Math.min(1, LSKY.night);
  scene.environmentIntensity = .10 + .32 * (1 - night);
  REFL.setLevel(.35 + .65 * (1 - night));
  city.lampBulb.emissiveIntensity = .3 + 2.6 * night;
  city.setLampLevel(Math.min(.8, night * 1.1));
  archNight(scene, night);
}
function openCreator(then) {
  afterCreate = then || null; document.querySelectorAll('.scr').forEach((x) => x.classList.remove('on')); $('title').classList.remove('on'); document.body.classList.remove('playing'); state = 'create'; $('creator').classList.add('on');
  $('crTitle').textContent = then ? 'CREATE YOUR CHARACTER' : 'STYLE'; $('crDone').textContent = then ? 'ENTER THE CITY' : 'SAVE';
  const refresh = () => { save(); showCharacterPreview(); };
  $('crWear').hidden = false;
  streetwearEditor($('crWear'), SAVE.look, refresh);
  styleEditor($('crRows'), SAVE.look, refresh);
  showCharacterPreview();
}
$('crDone').onclick = () => { if (BOUT) return closeBoutique(); $('creator').classList.remove('on'); closePreview(); rebuildMe(); const f = afterCreate; afterCreate = null; if (f) f(); else panel(null); };
/* garage / dealer */
function garageView() {
  const near = Math.hypot(DEALER.x - pl.x, DEALER.z - pl.z) < 60;
  const damage = Number(SAVE.carWear?.[SAVE.car]) || 0;
  const repair = Math.ceil(damage * 450);
  $('garRows').innerHTML = Object.entries(CAR_MODELS).map(([k, M]) => { const own = SAVE.cars.includes(k); return `${k === 'dirt' ? '<p style="font:16px Anton,Impact,sans-serif;color:#ff6a1a;letter-spacing:1px;margin:10px 0 2px;text-align:left">🏍️ POWERSPORTS · DIRT BIKES + ATVS</p>' : ''}<div class="car ${SAVE.car === k ? 'on' : ''}"><i style="background:${SAVE.carCol[k] || M.col}"></i><div><b>${M.name}</b><small>Top ${Math.round(M.speed * 2.237)} mph · Accel ${M.accel}</small></div>${own ? `<button data-use="${k}">${SAVE.car === k ? 'DRIVING' : 'USE'}</button>` : `<button data-buy="${k}" ${near ? '' : 'disabled'}>$${M.price}</button>`}</div>`; }).join('') +
    `<div class="srow"><span>Paint</span><div>${['#e23a5a', '#2a6fd6', '#ffb300', '#9b59ff', '#111111', '#ffffff', '#2a9d8f', '#ff78c8'].map((c) => `<button class="opt" data-paint="${c}" style="background:${c}"></button>`).join('')}</div></div>` + (near ? '' : '<p class="dim">Buy new cars at DREAM MOTORS (the gold star on the map).</p>') +
    (damage ? `<button class="opt" id="repairCar" ${near && SAVE.cash >= repair ? '' : 'disabled'}>REPAIR · $${repair}</button>` : '');
  if ($('repairCar')) $('repairCar').onclick = () => {
    if (SAVE.cash < repair || !near) return;
    SAVE.cash -= repair;
    SAVE.carWear[SAVE.car] = 0;
    for (const c of [myCar, ...PARKED]) if (c?.own && c.model === SAVE.car && c.cabin) {
      c.cabin.wear = 0;
      showDamage(c);
    }
    save();
    paintCash();
    garageView();
  };
  document.querySelectorAll('[data-use]').forEach((b) => (b.onclick = () => { SAVE.car = b.dataset.use; save(); spawnMyCar(true); netLook(); garageView(); }));
  document.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => { const k = b.dataset.buy, M = CAR_MODELS[k]; if (SAVE.cash < M.price) { toast('Not enough Dream Cash'); return; } SAVE.cash -= M.price; SAVE.cars.push(k); SAVE.car = k; save(); paintCash(); spawnMyCar(true); netLook(); toast('You bought the ' + M.name + '!'); garageView(); }));
  document.querySelectorAll('[data-paint]').forEach((b) => (b.onclick = () => { SAVE.carCol[SAVE.car] = b.dataset.paint; save(); spawnMyCar(false); netLook(); garageView(); }));
}

/* ---------- update ---------- */
function updateRoadFinish(wet) {
  const road = city.roadMaterial;
  road.roughness = .92 - .60 * wet;
  road.metalness = .12 * wet;
  road.color.setScalar(1 - .24 * wet);
  road.envMapIntensity = .8 + 1.3 * wet;
}
function saveCarWear(car) {
  if (!car.own || !car.cabin) return;
  const wear = SAVE.carWear ||= {};
  const previous = wear[car.model] || 0;
  wear[car.model] = car.cabin.wear;
  if (wear[car.model] !== previous) save();
}
let hudTimer = 0, lastWhereLine;
let locationMarkers;
function update(dt) {
  if (state !== 'play') { locationMarkers?.hide(); driveCinematic.reset(); }
  sportsPark.visible = camera.position.x + camera.far > SPORTS_PARK.x0;
  T += dt;
  coinLayer.visible = state === 'play';
  if (state === 'create') {
    lobby.hide();
    stage.update(dt);
    if (!BOUT && innerWidth <= 700) {
      const position = stage.g.position;
      camera.position.set(position.x, position.y + 1.25, position.z + 4.6);
      camera.lookAt(position.x, position.y - .75, position.z);
    }
    updatePresentationLighting(dt, true);
    return;
  }
  if (state !== 'play') {
    engine(null, 0, false);
    if (state === 'title' || (state === 'menu' && lobby.on)) {
      lobby.show();
      lobby.update(dt);
      updatePresentationLighting(dt);
    }
    return;
  }
  const hoopReady = canPlayHoops();
  if (lobby.on) lobby.hide();
  tickPrisonVisit(dt);
  SPOTS.tick(dt); OPSYS.tick(dt); NET.tick(dt); kicksStore.tick(dt);
  if (pl.car && myCar && !carTransition && OPSYS.tryChop(myCar.x, myCar.z, myCar.speed, !myCar.own)) { const car = myCar; leaveCar(true); scene.remove(car.root); for (const L of [PARKED, TRAFFIC]) { const i = L.indexOf(car); if (i >= 0) L.splice(i, 1); } spawnMyCar(true); }
  const look = inp.takeLook(), mv = inp.move();
  // Laser Tag sticks: the LOOK stick turns the view (|x|^1.3 curve); arrow keys turn on a keyboard
  const st = inp.stickTurn(), turn = st.yaw + inp.keyYaw() + ck.aimTurn();
  const disabled = ck.state !== 'play' || ck.stunned() || ck.K.dead;
  const frozen = disabled || PH.open || visitBlocksControls() || FIT.active || !!(CH && CH.cleaning) || !!occupiedHome()?.moving || kicksStore.moving;
  look.dx += turn * dt / .0032;
  look.dy += st.pitch * dt / .0032;
  pl.dcd = Math.max(0, (pl.dcd || 0) - dt);
  rides.update();
  updateHousing(dt);
  furniture.tick(!frozen && (Math.hypot(mv.x, mv.y) > .24 || inp.k.has('KeyC')));
  throttle = 0;
  if (!pl.car || cockpit || carTransition || SAVE.cinematicDrive === false) driveCinematic.reset();
  if (carTransition) {
    if (disabled || ck.custody()) leaveCar(true);
    else animateBoarding(dt);
    cam.update(pl.x, pl.y, pl.z, dt, look, { dist: 4.6, side: .45, h: 1.65 });
  } else if (pl.car) {
    const raceHold = CH && CH.kind === 'race' && CH.phase !== 'go';
    const gas = frozen || raceHold ? 0 : clamp(Math.max(0, -mv.y) + Number(!!inp.btn.gas), 0, 1);
    const brake = frozen || raceHold ? 0 : clamp(Math.max(0, mv.y) + Number(!!inp.btn.brake), 0, 1);
    throttle = gas;
    // steering feel: finer control near the centre of the stick, a touch less lock at top speed, eased in on keys
    { const raw = frozen ? 0 : -mv.x, shaped = Math.sign(raw) * Math.pow(Math.abs(raw), inp.touch ? 1.6 : 1), hi = clamp(Math.abs(myCar.speed) / (myCar.M.speed || 30), 0, 1), want = shaped * (1 - .3 * hi);
      myCar.steerIn = (myCar.steerIn || 0) + (want - (myCar.steerIn || 0)) * Math.min(1, dt * (Math.abs(want) > Math.abs(myCar.steerIn || 0) ? 6 : 10)); }
    const course = CH?.kind === 'race' && CH.R.id ? CH.R : parkContains(myCar.x, myCar.z) ?
      (myCar.z < -8 ? TRACKS.paved : myCar.z > 70 ? TRACKS.dirt : null) : null;
    const offTrack = course && course.nearest(myCar.x, myCar.z).width > course.width * .5 + 1.6;
    const grip = offTrack ? .67 : course?.id === 'dirt' ? .86 : 1;
    const speedFactor = offTrack ? .55 : course?.id === 'dirt' ? .86 : 1;
    driveCar(myCar, { gas, brake, steer: raceHold ? 0 : myCar.steerIn, hand: !frozen && inp.k.has('Space'), assist: !course, grip, speedFactor }, dt, city);
    updateCarRide(myCar, city, dt, gas, brake);
    if (myCar.bump >= 5) saveCarWear(myCar);
    if (myCar.bump > 8) {
      toast('IMPACT', 600);
      audio.blip(82, 26, .19, 'triangle', .22);
    }
    pl.x = myCar.x;
    pl.z = myCar.z;
    if (myCar.open) seatRider(me, myCar, dt);
    else me.root.visible = false;
    const bf = innerWidth < innerHeight ? 74 : 62;
    const cinematic = SAVE.cinematicDrive === false ? 0 : driveCinematic.update(dt, myCar.speed, myCar.M.speed, !frozen && !raceHold && !cockpit);
    easeCameraFov(camera, cockpit ? bf + 7 : bf + cinematic * 5, dt);
    document.body.classList.remove('ads');
    if (cockpit && myCar.cabin) {
      cockpitLook = clamp(cockpitLook - look.dx * .0032, -1.07, 1.07);
      cockpitPitch = clamp(cockpitPitch + look.dy * .0032, -.27, .39);
      if (Math.abs(look.dx) < .5) cockpitLook *= Math.exp(-dt * .8);
      if (Math.abs(look.dy) < .5) cockpitPitch *= Math.exp(-dt * .8);
      const yaw = myCar.yaw + cockpitLook;
      myCar.body.localToWorld(seatEye.copy(myCar.cabin.eye));
      camera.position.copy(seatEye);
      camera.lookAt(seatTarget.set(seatEye.x + Math.sin(yaw) * 8, seatEye.y - cockpitPitch * 8, seatEye.z + Math.cos(yaw) * 8));
      cam.yaw = yaw;
    } else {
      if (Math.abs(look.dx) < .5 && !turn) cam.yaw += wrapA(myCar.yaw - cam.yaw) * Math.min(1, dt * 2.5);
      cam.update(myCar.x, 0, myCar.z, dt, look, { dist: 9 + (SAVE.cinematicDrive === false ? Math.abs(myCar.speed) * .08 : cinematic * 2.15), side: 0, h: 2.6, level: .3 });
    }
    $('spd').textContent = Math.round(Math.abs(myCar.speed) * 2.237) + ' MPH';
  } else if (rides.passenger) {
    const driver = OTHERS.get(rides.passenger.driver);
    const car = passengerCar = driver.c;
    posePassenger(me, car, dt);
    Object.assign(pl, { x: me.root.position.x, z: me.root.position.z, y: 0, yaw: car.yaw, vx: 0, vz: 0, vy: 0, sp: 0 });
    me.root.visible = !cockpit;
    if (cockpit) {
      cockpitLook = clamp(cockpitLook - look.dx * .0032, -1, 1);
      cockpitPitch = clamp(cockpitPitch + look.dy * .0032, -.27, .39);
      const yaw = car.yaw + cockpitLook;
      car.body.localToWorld(seatEye.copy(car.cabin.passengerEye));
      camera.position.copy(seatEye);
      camera.lookAt(seatTarget.set(seatEye.x + Math.sin(yaw) * 8, seatEye.y - cockpitPitch * 8, seatEye.z + Math.cos(yaw) * 8));
      cam.yaw = yaw;
    } else {
      if (Math.abs(look.dx) < .5 && !turn) cam.yaw += wrapA(car.yaw - cam.yaw) * Math.min(1, dt * 2.5);
      cam.update(car.x, 0, car.z, dt, look, { dist: 9, side: 0, h: 2.6, level: .3 });
    }
    $('tCar').textContent = 'EXIT RIDE';
    $('spd').textContent = 'PASSENGER · ' + Math.round(Math.abs(driver.sp) * 2.237) + ' MPH';
  } else {
    // phones: the camera turns with your character. Steer left or right and it comes around behind you; pull straight back and it swings all the way round.
    // Dragging to look always wins, and it waits a moment after you let go.
    AUTOCAM.wait = Math.abs(look.dx) > .5 || Math.abs(look.dy) > .5 || turn ? 1.1 : Math.max(0, AUTOCAM.wait - dt);
    const seat = furniture.seat;
    const walking = !frozen && !seat;
    const push = Math.hypot(mv.x, mv.y), steer = Math.abs(Math.atan2(mv.x, -mv.y)), autoCam = inp.touch && SAVE.autoCam !== false && !fp && !frozen && !ck.armed() && !FIT.active && push > .25 && !AUTOCAM.wait && !(inp.st && inp.st.aim);
    if (!autoCam || steer < 2.1) AUTOCAM.from = null; else if (AUTOCAM.from === null && steer > 2.4) AUTOCAM.from = cam.yaw;   // turning around: keep walking the same way while the view swings
    const mvYaw = AUTOCAM.from ?? cam.yaw, f = { x: Math.sin(mvYaw), z: Math.cos(mvYaw) }, rx = Math.cos(mvYaw), rz = -Math.sin(mvYaw);
    const sprint = !ck.armed() && (inp.k.has('ShiftLeft') || (inp.touch && inp.mv && inp.mv.m > .9));   // phones: push the stick all the way to run
    const sp = frozen ? 0 : (sprint ? 8 : 5.5) * (sprint ? FIT.runMul() : 1 + (FIT.runMul() - 1) * .4);
    const damping = 1 - Math.exp(-dt * (pl.ground ? 15 : 5));
    pl.vx = !walking ? 0 : lerp(pl.vx || 0, (f.x * -mv.y - rx * mv.x) * sp, damping);
    pl.vz = !walking ? 0 : lerp(pl.vz || 0, (f.z * -mv.y - rz * mv.x) * sp, damping);
    const oldX = pl.x, oldZ = pl.z;
    const p = seat ? pl : city.collide({ x: pl.x + pl.vx * dt, z: pl.z + pl.vz * dt }, .40, pl.y);
    pl.x = p.x;
    pl.z = p.z;
    const moving = occupiedHome()?.moving;
    if (!moving && !seat) {
      const gnd = walkingGround();
      const jump = !frozen && inp.k.has('KeyC');
      if (jump && !pl.jumpHeld && pl.ground && !homeInside()) { pl.vy = 6; pl.ground = false; }
      pl.jumpHeld = jump;
      pl.vy -= 18 * dt;
      pl.y += pl.vy * dt;
      if (pl.y <= gnd) { pl.y = gnd; pl.vy = 0; pl.ground = true; }
      else if (pl.ground && pl.vy <= 0 && pl.y - gnd < .45 && !jump) { pl.y = gnd; pl.vy = 0; }   // walk down stairs instead of hopping
    }
    pl.sp = Math.hypot(pl.x - oldX, pl.z - oldZ) / Math.max(.001, dt);
    if (seat) pl.yaw = seat.yaw;
    else if (fp && !FIT.active) pl.yaw = cam.yaw;   // first person: the body always faces where you look
    else if (ck.armed() || pl.sp > .25) {
      const facing = ck.armed() ? cam.yaw : Math.atan2(pl.vx, pl.vz);
      pl.yaw += wrapA(facing - pl.yaw) * (1 - Math.exp(-dt * 14));
    }
    if (basketball.held && hoopReady) pl.yaw += wrapA(cam.yaw - pl.yaw) * (1 - Math.exp(-dt * 14));
    if (autoCam && pl.sp > .8) { const err = wrapA(Math.atan2(pl.vx, pl.vz) - cam.yaw);
      cam.yaw += AUTOCAM.from !== null ? clamp(err * 3.2, -3.4, 3.4) * dt : steer < 2.4 ? clamp(err * 1.5, -1.7, 1.7) * dt : 0; }
    me.root.visible = ck.state !== 'inspect' && !ck.K.dead;
    me.root.position.set(pl.x, seat ? seat.h - .85 : pl.y, pl.z);
    me.root.rotation.set(0, pl.yaw, 0);
    const armed = !seat && ck.armed() && ck.state === 'play', ads = armed && !PH.open && (inp.btn.aim || (inp.fs && inp.fs.m > .05));
    const zm = ads && ck.WEAPONS[ck.K.w].zoom;
    animPerson(me, FIT.active ? FIT.animSp() : pl.sp, dt, armed && !FIT.active, !pl.ground && !FIT.active, !!seat, cam.pitch - .13);
    FIT.pose(me);
    if (prisonVisits.active) posePerson(me,'phone',0,visitSeat(prisonVisits.active),.3);
    const baseFov = innerWidth < innerHeight ? 74 : 62, wantFov = baseFov * (ads ? (zm ? .4 : .76) : 1);
    if (Math.abs(camera.fov - wantFov) > .1) {
      camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 10);
      camera.updateProjectionMatrix();
    }
    const indoor = ck.indoors() || homeInside() || inShop(pl.x, pl.z) || kicksStore.inside(pl);
    const fpNow = fp && !prisonVisits.active && !FIT.active && ck.state !== 'inspect' && !ck.K.dead;
    const ov = ck.camOverride(dt), fpCamOn = fpNow && !ov;
    me.head.visible = !fpCamOn;
    if (fpCamOn && camera.near !== .05) { camera.near = .05; camera.updateProjectionMatrix(); } else if (!fpCamOn && camera.near === .05) { camera.near = .1; camera.updateProjectionMatrix(); }
    if (ov) { /* scripted camera */ }
    else if (fpCamOn) fpCam(dt, look);
    else cam.update(pl.x, seat ? seat.h - .85 : pl.y, pl.z, dt, look, {
      dist: (ads ? (zm ? 1.8 : 2.6) : armed ? 3.8 : 4.6) * (homeInside() ? .52 : indoor ? .72 : 1),
      side: ads ? .7 : armed ? .95 : .4,
      h: ads ? 1.55 : 1.6,
    });
    document.body.classList.toggle('ads', !!ads);
    const checkin = !seat && visitorReady(), station = !seat && nearFacilityPhone(), drop = !seat && nearbyDrop(), use = ck.custody() && !seat ? custodyFurniture() : kicksStore.target() || homeTarget() || furnitureTarget(), cornerOffer = !seat && cornerSales.offer();
    const trafficCar = nearTraffic(), carLabel = trafficCar && driverResistance.label(trafficCar);
    const driver = nearbyDriver();
    $('tCar').textContent = checkin ? 'VISIT' : station ? 'PHONE' : cornerOffer ? 'SELL' : drop ? 'PICK UP' : use ? use.name : driver ? 'RIDE' : carLabel ? 'CAR' : 'USE';
    $('spd').textContent = checkin ? 'VISITOR CHECK-IN' : station ? (inp.touch ? '' : 'E · ') + 'USE ' + station.name.toUpperCase() : cornerOffer ? (inp.touch ? '' : 'E · ') + cornerOffer
      : drop ? 'E · PICK UP ' + (inventory.catalog.get(drop.item)?.name || 'ITEM')
      : use ? (inp.touch ? '' : ck.custody() && ck.label().startsWith('HOLD:') ? 'F · ' : 'E · ') + use.name
        : driver ? 'E · RIDE WITH ' + (driver.meta?.name || 'PLAYER') : myCar && Math.hypot(myCar.x - pl.x, myCar.z - pl.z) < 4.5 ? 'E · DRIVE' : carLabel ? (inp.touch ? '' : 'E · ') + carLabel : '';
  }
  if (pl.car) $('tCar').textContent = nearZev() ? 'ZEV SPORTS' : 'EXIT';
  const desk = raceDesk();
  if (desk || (hoopReady && (basketball.canPickup(pl) || basketball.held))) {
    const verb = desk ? 'RACE' : basketball.held ? 'DROP BALL' : 'PICK UP BALL';
    $('tCar').textContent = verb;
    $('spd').textContent = (inp.touch ? '' : 'E · ') + (desk ? `START ${desk.name.toUpperCase()}` : verb);
  }
  basketball.tick(dt, pl, cam.yaw, inp.k.has('Space') || touchShot, hoopReady, inp.touch);
  if (pl.car && nearZev() && !$('zevShop').classList.contains('on')) $('spd').textContent = 'E · ZEV SPORTS UPGRADES';
  $('nosBtn').hidden = !(pl.car && myCar && myCar.tuned && myCar.tuned.nitro); $('nosBtn').classList.toggle('cd', NOS.cd > 0);
  $('tView').hidden = visibleCar() ? !visibleCar().cabin : !!carTransition;
  engine(visibleCar(), throttle, cockpit);
  // coins
  for (let i = COINS.length - 1; i >= 0; i--) { const c = COINS[i]; c.m.rotation.z += dt * 3; if (Math.hypot(c.x - pl.x, c.z - pl.z) < (pl.car ? 2.6 : 1.4)) { coinLayer.remove(c.m); COINS.splice(i, 1); SAVE.cash += 10; SAVE.coins++; paintCash(); beep(1200); if (CH && CH.kind === 'hunt') { CH.got++; if (CH.got >= CH.need) finishCh(true, 'ALL COINS'); } } }
  if (COINS.length < 10 && !(CH && CH.kind === 'hunt')) scatterCoins(30);
  // traffic: drives its lane, brakes for the player car and the player on foot
  driverResistance.tick(dt, TRAFFIC);
  refreshTraffic(dt);
  activeParking.tick(dt);
  for (const c of TRAFFIC) {
    if (driverResistance.holds(c) || activeParking.owns(c)) continue;
    const sx = Math.sin(c.yaw), cz = Math.cos(c.yaw);
    const ahead = (x, z) => { const dx = x - c.x, dz = z - c.z, fwd = dx * sx + dz * cz; return fwd > 0 && fwd < 12 && Math.abs(dx * cz - dz * sx) < 2.4; };
    let want = Math.min(c.v, SIG.stopCap(c)); if (ahead(pl.x, pl.z)) want = 0; for (const o of TRAFFIC) if (o !== c && ahead(o.x, o.z)) want = Math.min(want, 2);
    c.speed = lerp(c.speed, want, 1 - Math.exp(-dt * (want < c.speed ? 4 : 1)));
    moveStreetTraffic(city, c, dt);
    c.spin += c.speed * dt / 0.38; c.root.position.set(c.x, 0, c.z); c.root.rotation.y = c.yaw; c.wheels.forEach((w) => w.children.forEach((m) => (m.rotation.x = c.spin)));
    if (pl.car && Math.hypot(c.x - myCar.x, c.z - myCar.z) < 3.4) {
      const impact = Math.abs(myCar.speed);
      if (impact > 7) { damageCar(myCar, impact); saveCarWear(myCar); }
      myCar.speed *= -0.3; const a = Math.atan2(myCar.x - c.x, myCar.z - c.z); myCar.x += Math.sin(a) * 0.6; myCar.z += Math.cos(a) * 0.6; }
  }
  // pedestrians wander sidewalks and hop out of the way of cars
  refreshSidewalks(dt);
  const viewLimit = [32, 53, 91, 140, 180][Q.level] * Math.min(1.4, SAVE.viewMul || 1);
  const nearby = (x, z, range = viewLimit) => Math.abs(x - camera.position.x) < range && Math.abs(z - camera.position.z) < range;
  for (const c of TRAFFIC) c.root.visible = nearby(c.x, c.z, viewLimit * 1.35);
  for (const c of ck.police.cars) c.root.visible = nearby(c.x, c.z, viewLimit * 1.35);
  for (const o of ck.police.officers) o.p.root.visible = nearby(o.x, o.z);
  for (const c of PARKED) c.root.visible = nearby(c.x, c.z, viewLimit * 1.35);
  for (const root of displayCars) root.visible = nearby(root.position.x, root.position.z, viewLimit * 1.45);
  for (const q of PEDS) { if (q.down > 0) continue; const was = q.flee || 0; q.flee = Math.max(0, was - dt); if ((!q.L && !(q.flee > 0)) || (was > 0 && q.flee <= 0)) pedHome(q); if (q.fight > 0) { q.wait = 0; q.tx = pl.x; q.tz = pl.z; } else if (q.wait > 0) { q.wait -= dt; if (q.wait <= 0) pedNext(q); } const dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz); if (d < 0.8 && !(q.wait > 0) && !(q.fight > 0)) {
      if (q.shopVisit) { q.shopVisit = false; q.wait = 4.5; q.tx = q.x; q.tz = q.z; }
      else pedNext(q);
    }
    let sp = q.sp; if (pl.car && Math.hypot(myCar.x - q.x, myCar.z - q.z) < 6) { const a = Math.atan2(q.x - myCar.x, q.z - myCar.z); q.x += Math.sin(a) * 6 * dt; q.z += Math.cos(a) * 6 * dt; sp = 5; }
    if (q.fight > 0) sp = d < 1.2 || q.flinch > 0 || q.wind > 0 ? 0 : 3.2; else if (q.flee > 0) sp = 4.5; else if (q.wait > 0 || d < 0.8) sp = 0; else if (q.cross) sp = q.sp * 1.5; const p = { x: q.x + (dx / (d || 1)) * sp * dt, z: q.z + (dz / (d || 1)) * sp * dt }; city.collide(p, 0.35); q.x = p.x; q.z = p.z; if (!(q.fight > 0)) curb(q);
    const far = !nearby(q.x, q.z); q.p.root.visible = !far; if (far) continue;
    q.p.root.position.set(q.x, city.groundAt(q.x, q.z), q.z); q.p.root.rotation.y = Math.atan2(dx, dz); animPerson(q.p, sp, dt); if (q.fight > 0 || q.flinch > 0) { q.flinch = Math.max(0, (q.flinch || 0) - (q.fight > 0 ? 0 : dt)); ck.foePose(q); } }
  for (const d of DISTRICTS) if (d.emb.visible) { d.emb.position.y = 4.1 + Math.sin(T * 1.8 + d.x) * .18; d.emb.material.rotation = Math.sin(T * .9 + d.z) * .25; }
  for (const sc of SHOWCARS) { sc.car.root.rotation.y += dt * 0.35; sc.t.rotation.y += dt * 0.35; }
  for (const q of SELLERS) { const d = Math.hypot(pl.x - q.x, pl.z - q.z); if (d < 16) q.p.root.rotation.y += wrapA(Math.atan2(pl.x - q.x, pl.z - q.z) - q.p.root.rotation.y) * Math.min(1, dt * 4); animPerson(q.p, 0, dt); }
  const nearSeller = !pl.car && SELLERS.some((q) => Math.hypot(pl.x - q.x, pl.z - q.z) < 3.5); if (nearSeller && !$('spd').textContent) $('spd').textContent = 'E / CAR: TALK TO SALES';
  target = null; updateCh(dt); netTick(dt); addGyms(); cullPeople(dt); HOSP.tick(dt); FIT.update(dt); pvpTick(dt); nitroTick(dt); raceInviteTick(); highTick(dt); mugTick(dt); ck.tick(dt, true); G.tick(dt); bodyLoot.tick(dt); cornerSales.tick(dt); prisonHustles.tick(dt); PROG.tick(dt); SIG.tick(dt, pl.car ? myCar : null); phoneTick(dt);
  regenHealth(dt, ck.K, ck.state === 'play' && !HOSP.downed && !ck.stunned());
  // city sound + talking people
  { let cd = 1e9, cs = 0; for (const c of TRAFFIC) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < cd) { cd = d; cs = c.speed; } }
    const beach = 0, crowd = PEDS.filter((q) => Math.hypot(q.x - pl.x, q.z - pl.z) < 18).length, mvm = inp.move();
    if (audio.ac && audio.hum) { audio.hum.gain.value = 0; audio.crowd.gain.value = 0; }
    const radio = leasedUnit()?.radio;
    SCAPE.update(dt, { roomStation: radio?.on ? radio.station : -1,
      roomRadioVolume: radio ? .44 - Math.min(.24, Math.hypot(pl.x - radio.x, pl.z - radio.z) * .023) : 0,
      rain: LSKY.raining ? 1 : 0, ctx: audio.ac, on: audio.on, x: pl.x, z: pl.z, yaw: cam.yaw, inCar: !!pl.car, indoor: ck.indoors() || homeInside() || inShop(pl.x, pl.z) || kicksStore.inside(pl), night: LSKY.night, traffic: TRAFFIC, people: crowd, beach, chatty: chatter.voices });
    paintRadio();
    audio.update(dt, { carDist: 99, carSpeed: 0, beach, people: 0, walking: !pl.car && pl.ground && pl.sp > .1 ? Math.hypot(mvm.x, mvm.y) : 0 });
    for (const c of TRAFFIC) if (c.speed < 0.5 && !c.honked && Math.hypot(c.x - pl.x, c.z - pl.z) < 12) { c.honked = 3; audio.honk(Math.hypot(c.x - pl.x, c.z - pl.z)); } else if (c.honked) c.honked = Math.max(0, c.honked - dt); }
  chatter.update(dt, [...PEDS, ...SELLERS], pl);
  // HUD
  const indoors = ck.indoors() || homeInside() || inShop(pl.x, pl.z) || kicksStore.inside(pl) || (ck.custody() && ck.JUSTICE.cellHouse?.inside(pl.x, pl.z));
  if (indoors || ck.custody()) locationMarkers?.hide();
  else {
    locationMarkers ||= createLocationMarkers(landmarkLocations());
    locationMarkers.tick(dt, camera, Q.level);
  }
  follow(pl.x, pl.z);
  LSKY.update(dt, camera.position.x, camera.position.z, { indoor: indoors, covered: roofOver }); scene.environmentIntensity = 0.1 + 0.32 * (1 - Math.min(1, LSKY.night)); city.lampBulb.emissiveIntensity = 0.3 + 2.6 * Math.min(1, LSKY.night); city.setLampLevel(Q.level ? Math.min(.8, LSKY.night * 1.1) : 0); updateRoadFinish(LSKY.wet); archNight(scene, Math.min(1, LSKY.night));
  // (road wetness is driven by LSKY.wet above: it soaks in during rain and dries slowly after)
  const nav = navTick(dt);
  hudTimer -= dt;
  if (hudTimer <= 0) {
  hudTimer = Q.level < 2 ? .09 : .048;
  const dots = [...G.dots(), ...MIS.dots(), ...HOSP.dots(), ...(CH && CH.kind === 'race' ? CH.racers.filter((r) => !r.gone).map((r) => ({ x: r.car.x, z: r.car.z, c: r.col, r: 5 })) : []), ...[...OTHERS.values()].map((o) => ({ x: o.x, z: o.z, c: o.meta && o.meta.crew === myCrew() ? SAVE.crewCol : '#ff78c8', r: 4 })), { x: DEALER.x, z: DEALER.z, c: '#ffd60a', r: 6 }, ...DISTRICTS.map((d) => ({ x: d.x, z: d.z, c: TURF[d.id] ? TURF[d.id].col : '#999', r: 3 }))];
  if (myCar && !pl.car) dots.push({ x: myCar.x, z: myCar.z, c: '#22e6ff', r: 6, icon: '🚘' });
  for (const c of PARKED) if (c.own) dots.push({ x: c.x, z: c.z, c: '#22e6ff', r: 6, icon: '🚘' });
  dots.push(...ck.dots());
  if (pl.x > SPORTS_PARK.x0 - 170) for (const p of eastDestinations) dots.push({ ...p, r: 6, c: p.color });
  if (CH?.kind === 'race' && CH.R.id) dots.push({ ...CH.pts[CH.i], icon: '🏁', c: '#ffe371', r: 8, edge: true });
  dots[dots.findIndex((d) => d.x === DEALER.x && d.z === DEALER.z)] = { x: DEALER.x, z: DEALER.z, c: '#ffd60a', r: 7, icon: '🚗' };
  // GPS: challenge target > crime objective (court date, community service) > your own waypoint
  if (gps.dest) dots.push({ x: gps.dest.x, z: gps.dest.z, c: '#c86bff', r: 8, edge: true, ring: true, icon: '📍' });
  map.s += ((pl.car ? 0.36 - Math.min(0.12, Math.abs(myCar.speed) * 0.004) : 0.55) - map.s) * Math.min(1, dt * 2);
  { const P = ck.police, zone = P && P.stars > 0 && (P.unseen || 0) > 2.5 && P.lastKnown ? { x: P.lastKnown.x, z: P.lastKnown.z, r: 30 + 8 * P.stars } : null;
    // A circular minimap's coverage does not grow when the map rotates.
    mapCity.solids = mapFootprints.pick(pl.x, pl.z, map.cv.width / (2 * map.s) + 2);
    map.draw(pl.x, pl.z, cam.yaw, dots, { zone, route: (g, s) => {
      if (pl.x > SPORTS_PARK.x0 - 210) drawSportsMap(g, s);
      gps.drawRoute(g, s, Math.max(3, 9 * s));
    } }); }
  paintNav(nav);
  const here = DISTRICTS.find((d) => pl.x > d.L.x0 - 8 && pl.x < d.L.x1 + 8 && pl.z > d.L.z0 - 8 && pl.z < d.L.z1 + 8);
  if (here && here !== lastHere && !CH && !pl.car && turfOwner(here.id) !== myCrew() && !HINTED.has(here.id) && HINTED.size < 4) { HINTED.add(here.id); toast(`${here.name}: find the flag on the corner and press USE to take it over`, 3000); } lastHere = here;
  const inPark = parkContains(pl.x, pl.z);
  const whereLine = kicksStore.inside(pl) ? `<b>Knockoff Kicks</b><br>${pl.y < -1 ? 'Basement workshop' : 'Sales floor'}` :
    `<b>${inPark ? (CH?.R?.name || 'Sports Park') : gps.name(gps.snap(pl.x, pl.z))}</b><br>${here ? `${here.name}${TURF[here.id] ? ' · ' + TURF[here.id].crew.replace(/^SOLO-/, '') : ' · unclaimed'}` : 'Dream City'}`;
  if (whereLine !== lastWhereLine) { lastWhereLine = whereLine; $('where').innerHTML = whereLine; }
  }
  document.body.classList.toggle('driving', !!pl.car);
}

/* ---------- PHONE (same setup as Dirt Bike Crew): lock screen + apps, job offers that buzz in ---------- */
const PH = { open: false, app: 'home', facility: null, offers: [], offerT: 20 }; let CALL = null;
const facilityStations = facilityPhoneStations(ck.JUSTICE);
{
  const housing = new THREE.MeshStandardMaterial({ color: '#26323c', roughness: .8 });
  const handset = new THREE.MeshStandardMaterial({ color: '#e9b24f', roughness: .65 });
  const keypad = new THREE.MeshStandardMaterial({ color: '#b1c4ce', roughness: .9 });
  const signMat = new THREE.MeshBasicMaterial({ map: textTex('PHONE', 256, 72, '#19324e', '#ffffff', 'bold 51px sans-serif') });
  for (const station of facilityStations) {
    const p = new THREE.Group();
    p.name = station.name + ' · Pod ' + station.pod;
    p.position.set(station.x, 1.55, station.z);
    p.rotation.y = station.turn;
    for (const [w,h,d,x,y,z,mat] of [[.52,.68,.17,0,0,0,housing],[.14,.44,.16,-.13,.01,.13,handset],[.21,.26,.035,.11,-.035,.10,keypad]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      m.position.set(x,y,z); p.add(m);
    }
    const label = new THREE.Mesh(new THREE.PlaneGeometry(.95,.27), signMat);
    label.position.set(0,.55,.10); p.add(label); scene.add(p);
  }
}
const personalPhoneLocked = () => ck.custody() || ['jail', 'prison'].includes(SAVE.custody?.kind);
function nearFacilityPhone() {
  if (state !== 'play' || ck.state !== 'play' || ck.K.dead || ck.stunned() || ck.job ||
      ck.prisonState.hole || ck.prisonState.tased || pl.y > 1.45) return null;
  const kind = ck.mode;
  if (SAVE.custody?.kind !== kind ||
      !(kind === 'jail' ? ck.JUSTICE.jphase === 'dayroom' : kind === 'prison' && ck.JUSTICE.phase === 'yard')) return null;
  return facilityStations.find(s => s.kind === kind && Math.hypot(pl.x - s.faceX, pl.z - s.z) < 1.85 &&
    !city.blocked(pl.x, pl.z, s.faceX, s.z, 1.35)) || null;
}
function openFacilityPhone(station) {
  if (nearFacilityPhone() !== station) return;
  PH.facility = station;
  PH.facilityLine = '';
  phToggle(true);
}
const FACILITY_CONTACTS = [
  ['rae', 'Auntie Rae', 'I’m glad you called. Stay focused and I’ll see you when you get home.'],
  ['lee', 'Attorney Lee', 'We can talk about your case at visitation. Keep a clean record while you’re in there.'],
  ['dre', 'Cousin Dre', 'I’m checking in on everybody out here. Hold your head.'],
];
function hasCallFunds() { const fee = facilityBooks.fee(); return fee !== null && facilityBooks.balance() >= fee; }
function facilityCallReady() { return !!PH.facility && PH.facility === nearFacilityPhone(); }
function facilityPanel() {
  const fee = facilityBooks.fee(), free = facilityBooks.free;
  const disabled = hasCallFunds() && !lobbyCalls.active ? '' : ' disabled';
  const options = FACILITY_CONTACTS.map(([id,name]) => `<button class="pbtn" data-facility-contact="${id}"${disabled}>CALL ${name}</button>`).join('');
  const topup = (key,label) => `<button class="pbtn" data-books="${key}"${SAVE[key] >= BOOKS_DEPOSIT ? '' : ' disabled'}>${label}</button>`;
  return `<h4>${PH.facility.name.toUpperCase()} · POD ${PH.facility.pod}</h4>
    <div class="pcard"><b>ON YOUR BOOKS: ${money(facilityBooks.balance())}</b>
    <small>${free ? free + ' free call' + (free === 1 ? '' : 's') + ' left this stay' : 'Calls cost ' + money(fee) + ' from your books'}. Only connected calls count.</small>
    ${!hasCallFunds() ? '<small>Not enough on your books to make a call.</small>' : ''}
    <div class="prow">${topup('cash','PUT $50 CASH ON BOOKS')}${topup('bank','TRANSFER $50 FROM BANK')}</div></div>
    ${PH.facilityLine ? `<div class="pcall" role="status">${escapeCrewText(PH.facilityLine)}</div>` : ''}
    <div class="pcard"><b>CONTACTS</b><div class="prow">${options}</div></div>${lobbyCallPanel(true)}`;
}
function bindFacilityPhone(el) {
  el.querySelectorAll('[data-books]').forEach(b => { b.onclick = () => {
    if (facilityCallReady() && facilityBooks.deposit(b.dataset.books)) { paintCash(); phDraw(); }
  }; });
  el.querySelectorAll('[data-facility-contact]').forEach(b => { b.onclick = () => {
    const contact = FACILITY_CONTACTS.find(([id]) => id === b.dataset.facilityContact);
    if (!contact || !facilityCallReady() || lobbyCalls.active || !facilityBooks.charge()) return;
    PH.facilityLine = contact[1] + ': “' + contact[2] + '”';
    beep(740); phDraw();
  }; });
  attachVoiceControls(el, true);
}

const lobbyRoster = () => new Map([...OTHERS].map(([id, other]) => [id, other.meta]).filter(([, meta]) => meta));
const lobbyOnline = () => Boolean(ch) && $('net').textContent === 'LIVE LOBBY';
const crewInvites = createCrewInvites({
  self: meId, roster: lobbyRoster,
  currentCrew: () => SAVE.crew, online: lobbyOnline,
  send: (m) => netSend(m),
  joinCrew: (name, color) => {
    SAVE.crew = name;
    if (typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color)) SAVE.crewCol = color;
    $('crewName').value = name;
    save();
    netLook();
    crewView();
  },
  notify: (message) => toast(message, 3200),
  changed: refreshCrewInvites,
});
const lobbyCalls = createLobbyCalls({
  self: meId, roster: lobbyRoster, online: lobbyOnline, send: netSend,
  changed: () => { paintPhoneBadge(); if (PH.open && (PH.app === 'calls' || PH.facility)) phDraw(); },
  allowIncoming: () => !personalPhoneLocked(),
  connected: session => {
    if (!session.facility) return !personalPhoneLocked();
    if (facilityCallReady() && facilityBooks.charge()) return true;
    toast('Facility call could not connect from this phone.');
    return false;
  },
  notify: (text) => toast(text, 2800), ring: () => audio.blip(880, 1050, .3, 'sine', .16),
});
/* ---------- in-person multiplayer visitation ---------- */
const VISIT_CHECKIN = {
  x: ck.JUSTICE.prison.gx + 5.4, z: ck.JUSTICE.prison.z0 - 5.6, name: 'Prison Visitor Check-in',
};
{
  const plate = new THREE.Mesh(new THREE.BoxGeometry(2.3,.9,.14), new THREE.MeshStandardMaterial({color:'#253a50'}));
  plate.position.set(VISIT_CHECKIN.x,1.8,VISIT_CHECKIN.z+.68);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2,.68),new THREE.MeshBasicMaterial({
    map:textTex('VISITOR CHECK-IN',512,112,'#1c3b53','#ffd583','bold 46px sans-serif'),side:THREE.DoubleSide,
  }));
  sign.position.set(0,0,-.078); plate.add(sign);
  const base = new THREE.Mesh(new THREE.BoxGeometry(.15,1.45,.15), new THREE.MeshStandardMaterial({color:'#566672'}));
  base.position.set(VISIT_CHECKIN.x,.8,VISIT_CHECKIN.z+.68);
  scene.add(plate,base);
}
const inVisitCheckin = (x,z) => Math.hypot(x - VISIT_CHECKIN.x, z - VISIT_CHECKIN.z) < 3.3;
const visitCanMove = () => state === 'play' && ck.state === 'play' && !ck.K.dead && !ck.stunned() && !pl.car && !carTransition && !PH.open && !FIT.active && !HOSP.downed;
const visitorReady = () => visitCanMove() && !ck.custody() && !SAVE.custody && !ck.police.stars && !CH && Math.abs(pl.y) < 1.25 && inVisitCheckin(pl.x,pl.z);
const inmateReady = () => visitCanMove() && ck.mode === 'prison' && ck.JUSTICE.phase === 'yard' &&
  !ck.JUSTICE.lockGrace && !ck.prisonState.hole && !ck.prisonState.tased && !ck.job;
const visitingPeer = id => OTHERS.get(id);
const nearFreshPeer = id => { const o = visitingPeer(id); return o && o.meta && Date.now() - o.visitPacketAt < 5500 ? o : null; };
function visitBoothBusy(i) { return prisonVisits.active?.booth === i || [...OTHERS.values()].some(o => o.visitBooth === i && Date.now() - o.visitPacketAt < 5500); }
function visitSeat(s, role = s.role) {
  const p = ck.JUSTICE.visitationBooths[s.booth];
  return {x:p.x,z:role === 'inmate' ? p.inmateZ : p.visitorZ,yaw:role === 'inmate' ? 0 : Math.PI,seat:.84};
}
let visitDeskOpen = false, visitReturn = null, visitUiTick = 0, visitRosterKey = '';
function resetVisitControls() { inp.k.clear(); inp.fire = false; inp.btn.aim = false; document.exitPointerLock?.(); }
const prisonVisits = createPrisonVisits({
  self: meId, boothCount: ck.JUSTICE.visitationBooths.length, online: lobbyOnline, send: netSend,
  peer: id => !!visitingPeer(id)?.meta,
  visitorReady, inmateReady,
  canVisit: id => !!nearFreshPeer(id)?.visitAvailable,
  visitorAtDesk: id => {
    const o=nearFreshPeer(id);
    return !!o && !o.cu && !o.ko && !o.inCar && inVisitCheckin(o.tx,o.tz);
  },
  chooseBooth: () => ck.JUSTICE.visitationBooths.findIndex((_b,i) => !visitBoothBusy(i)),
  enter(s) {
    if (!(s.role === 'visitor' ? visitorReady() : inmateReady())) return false;
    resetVisitControls();
    visitDeskOpen = false;
    visitReturn = {x:pl.x,y:pl.y,z:pl.z,yaw:pl.yaw};
    const p = visitSeat(s);
    Object.assign(pl,{x:p.x,y:.3,z:p.z,yaw:p.yaw,vx:0,vz:0,vy:0});
    cam.yaw = p.yaw; cam.init = false;
    return true;
  },
  exit(s) {
    const mayReturn = s.role === 'visitor' ? !ck.custody() && !ck.K.dead && !HOSP.downed
      : ck.mode === 'prison' && !ck.prisonState.hole && !ck.prisonState.tased && !ck.K.dead;
    if (visitReturn && mayReturn) {
      Object.assign(pl,visitReturn,{vx:0,vz:0,vy:0});
      cam.yaw = pl.yaw; cam.init = false;
    }
    visitReturn = null;
    resetVisitControls();
  },
  activeReady(s) {
    return s.role === 'inmate' ? inmateReady() : visitCanMove() && !ck.custody() && !SAVE.custody && !ck.police.stars;
  },
  changed(message) {
    if (message) toast(message,2400);
    drawVisitPanel();
  },
});
function visitCandidates() { return [...OTHERS].filter(([id]) => nearFreshPeer(id)?.visitAvailable); }
function drawVisitPanel() {
  const box = $('visitPanel'), s = prisonVisits.active, q = prisonVisits.pending;
  box.hidden = !(s || q || visitDeskOpen);
  if (box.hidden) { box.innerHTML=''; return; }
  const input = box.querySelector('input');
  const draft = input?.value || '', focused = document.activeElement === input;
  const who = x => escapeCrewText(visitingPeer(x.peer)?.meta?.name || 'Player');
  const button = (action,label,yes=false) => `<button type="button" class="pbtn${yes?' yes':''}" data-visit-action="${action}">${label}</button>`;
  if (s) {
    box.innerHTML = `<h4>BOOTH ${s.booth+1} · ${who(s)}</h4><div id="visitLines" role="log">${s.lines.map(m=>`<div><b>${m.own?'You':who(s)}:</b> ${escapeCrewText(m.line)}</div>`).join('') || '<small>You’re together at the booth. Say hello.</small>'}</div>
      <form><label class="visually-hidden" for="visitMessage">Message</label><input id="visitMessage" maxlength="180" autocomplete="off" placeholder="Say something…"><button class="pbtn yes" type="submit">SEND</button></form>${button('leave','END VISIT')}`;
    const field = box.querySelector('input');
    field.value = draft;
    if (focused) { field.focus(); field.setSelectionRange(draft.length,draft.length); }
    $('visitLines').scrollTop = $('visitLines').scrollHeight;
    box.querySelector('form').onsubmit = e => { e.preventDefault(); const value=field.value; field.value=''; if (!prisonVisits.say(value)) field.value=value; };
  } else if (q) {
    box.innerHTML = q.phase === 'incoming'
      ? `<h4>VISIT REQUEST</h4><p>${who(q)} is at visitor check-in.</p>${button('accept','ACCEPT VISIT',true)} ${button('decline','DECLINE')}`
      : `<h4>PRISON VISITATION</h4><p>${q.phase === 'waiting' ? 'Waiting for ' + who(q) + ' to accept…' : 'Getting your booth ready…'}</p>${button('leave','CANCEL')}`;
  } else {
    const rows=visitCandidates();
    box.innerHTML=`<h4>PRISON VISITOR CHECK-IN</h4><p>Request a visit with someone in this lobby during yard time.</p><div class="visitRoster">${rows.map(([id,o])=>`<div><b>${escapeCrewText(o.meta.name || 'Player')}</b>${button('request:'+escapeCrewText(id),'REQUEST VISIT',true)}</div>`).join('') || '<small>No players are available for a visit right now.</small>'}</div>${button('leave','CLOSE')}`;
  }
  box.querySelectorAll('[data-visit-action]').forEach(b => { b.onclick = () => {
    const action = b.dataset.visitAction;
    if (action === 'accept' || action === 'decline') prisonVisits.answer(action === 'accept');
    else if (action === 'leave') closePrisonVisit();
    else if (action.startsWith('request:')) prisonVisits.request(action.slice(8));
  }; });
}
function closePrisonVisit() {
  visitDeskOpen = false;
  if (!prisonVisits.leave()) drawVisitPanel();
}
function visitBlocksControls() { return visitDeskOpen || !!prisonVisits.active; }
function tickPrisonVisit(dt) {
  if (prisonVisits.active) {
    const v = prisonVisits.active;
    if (!(v.role === 'inmate' ? inmateReady() : visitCanMove() && !ck.custody() && !SAVE.custody && !ck.police.stars)) {
      prisonVisits.tick();
      return;
    }
    const p = visitSeat(v);
    Object.assign(pl,{x:p.x,y:.3,z:p.z,yaw:p.yaw,vx:0,vz:0,vy:0});
  }
  visitUiTick -= dt;
  if (visitUiTick > 0) return;
  visitUiTick = .25;
  prisonVisits.tick();
  if (visitDeskOpen && !visitorReady()) { closePrisonVisit(); return; }
  if (visitDeskOpen && !prisonVisits.pending) {
    const list = visitCandidates().map(([id])=>id).join(',');
    if (list !== visitRosterKey) { visitRosterKey = list; drawVisitPanel(); }
  }
}
document.getElementById('visitPanel').addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.stopPropagation(); closePrisonVisit(); }
});
window.addEventListener('pagehide', () => prisonVisits.leave());

function attachVoiceControls(el, facility = false) {
  el.querySelectorAll('[data-voice-peer]').forEach(b => { b.onclick = () => {
    if (facility ? facilityCallReady() && hasCallFunds() : !personalPhoneLocked()) {
      lobbyCalls.dial(b.dataset.voicePeer, facility);
    }
  }; });
  const voiceActions = { answer: lobbyCalls.answer, hang: lobbyCalls.hangUp, mute: lobbyCalls.toggleMute, audio: lobbyCalls.playAudio };
  el.querySelectorAll('[data-voice-action]').forEach(b => { b.onclick = () => {
    if (facility ? facilityCallReady() && b.dataset.voiceAction !== 'answer' : !personalPhoneLocked()) {
      voiceActions[b.dataset.voiceAction]?.();
    }
  }; });
}
function lobbyCallPanel(facility = false) {
  const call = lobbyCalls.active;
  if (call) {
    const status = { incoming: 'Incoming voice call', mic: 'Waiting for microphone permission', ringing: 'Ringing…', connecting: 'Connecting voice…', connected: 'Voice connected' };
    const control = (action, label, variant = 'yes') => `<button class="pbtn ${variant}" data-voice-action="${action}">${label}</button>`;
    return `<div class="pcall" role="group" aria-label="Lobby voice call"><b>${escapeCrewText(call.name)}</b><small>${status[call.phase]}</small><div class="prow">${
      call.phase === 'incoming' ? control('answer', 'ANSWER') : call.phase === 'connected' ? control('mute', call.muted ? 'UNMUTE' : 'MUTE') : ''
    }${control('hang', call.phase === 'incoming' ? 'DECLINE' : 'HANG UP', 'no')}</div>${call.audioBlocked ? control('audio', 'ENABLE AUDIO') : ''}</div>`;
  }
  const players = [...lobbyRoster()];
  const message = !lobbyCalls.supported ? 'Voice calling is unavailable in this browser.' : !lobbyOnline() ? 'Join the live lobby to call other players.' : !players.length ? 'No other players online.' : '';
  const rows = message ? `<div class="pcard"><small>${message}</small></div>` : players.map(([id, player]) =>
    `<div class="pfr"><span class="pav sm">📞</span><div><b>${escapeCrewText(player.name || 'Rider')}</b><small>${player.voiceCall ? 'Online' : 'Voice unavailable'}</small></div><button class="pbtn yes" data-voice-peer="${escapeCrewText(id)}"${player.voiceCall && (!facility || hasCallFunds()) ? '' : ' disabled'}>CALL</button></div>`).join('');
  return `<h4>LOBBY PLAYERS</h4><div class="plist">${rows}</div>`;
}
function paintPhoneBadge() {
  const call = lobbyCalls.active;
  const badge = PH.offers.length + crewInvites.count() + Number(call?.phase === 'incoming');
  $('phBadge').textContent = badge;
  $('phBadge').style.display = badge ? 'block' : 'none';
  $('hPhone').classList.toggle('buzz', badge > 0 && !PH.open);
  const notice = $('lobbyCallNotice');
  notice.hidden = personalPhoneLocked() || !call || PH.open && PH.app === 'calls';
  if (!notice.hidden) notice.textContent = call.phase === 'incoming' ? '📞 Incoming call · ' + call.name : '📞 Voice call · ' + call.name;
}
function refreshCrewInvites() {
  paintPhoneBadge();
  if (PH.open && PH.app === 'crew') crewInvites.mount($('crewInvites'));
}

const PROG = window.DC_PROG = installProgress({ SAVE, save, toast: (t, ms) => toast(t, ms), paintCash: () => paintCash(), beep: (f) => beep(f) });
SAVE.stats = Object.assign({ jobs: 0, challenges: 0, earned: 0 }, SAVE.stats || {});
const SIG = installSignals({ scene, city, pl, ck, toast: (t, ms) => toast(t, ms), SAVE, paintCash: () => paintCash() });
function canDefendAgainst() {
  return state === 'play' && !visibleCar() && !carTransition && !ck.K.dead && !ck.custody() &&
    !FIT.active && !PH.open && !pvpSafe() && !ck.indoors() && !inShop(pl.x, pl.z);
}
function canConfront() { return !CH && canDefendAgainst(); }
function isStreetFoe(foe) {
  return foe && !(foe.down > 0) && (foe === MUG.m ? foe.state === 'fight' : foe.fight > 0 && PEDS.includes(foe));
}
function streetFoe() {
  let nearest = null, distance = 18;
  for (const foe of [...PEDS, MUG.m]) {
    if (!isStreetFoe(foe)) continue;
    const range = Math.hypot(foe.x - pl.x, foe.z - pl.z);
    if (range < distance) { nearest = foe; distance = range; }
  }
  return nearest;
}
function hitStreetFoe(foe, damage) {
  if (foe.gangHit) { foe.gangHit(damage); return; }
  foe.hp = (foe.hp ?? foe.maxhp ?? 30) - damage;
  foe.flinch = .25;
  if (foe.hp <= 0) { foe.hp = foe.maxhp ?? 30; foe.fight = 0; foe.wind = 0; ck.knockPed(foe); }
}
const G = installGangs({ patrolView: () => ({ x: camera.position.x, z: camera.position.z, yaw: cam.yaw, range: [34, 42, 54, 68, 83][Q.level] }), canConfront, canDefendAgainst, canContest: canContestCorner, takeoverCorner, isStreetFoe, streetFoe, hitStreetFoe, onNpcLoot: dropNpcLoot,
  net: {
    id: meId, send: netSend, host: isHost, fromHost: id => id === gangHostId(), look: netLook,
    peers: () => {
      const now = Date.now();
      return [...OTHERS.values()].filter(o => o.meta && now - o.visitPacketAt < 1800).map(o => ({
        id: o.id, x: o.tx, z: o.tz, y: o.ty, car: !!(o.inCar || o.rideDriver),
        safe: !!(o.safe || o.roamSafe), protected: !!o.safe, corner: o.corner, cornerSafe: o.cornerSafe,
        ko: !!o.ko, cu: !!o.cu, crew: o.meta.crew, up: o.meta.up,
      }));
    },
  },
  scene, city, pl, DISTRICTS, TURF, SAVE, save, toast, feed, ck, claim, paintTurf, myCrew, paintCash });
const HOSP = installHospital({ scene, city, ck, pl, SAVE, save, toast, paintCash, chatter, L: lotAt(...HOSP_BLOCK), peds: () => PEDS, me: () => me, audio, moved: () => { cam.init = false; pl.vx = pl.vz = 0; } });
const MIS = installMissions({
  bank: SPOTS.bank.room,
  canUseBank: () => invReady() && !PH.open && !furniture.seat && !FIT.active && pl.ground && pl.y < 1,
  onNpcLoot: dropNpcLoot, scene, city, pl, ck, SAVE, save, toast, paintCash, DISTRICTS, TURF, claim, myCrew, paintTurf, RIVALS, chatter, feed, carPos: () => myCar || pl });
function startMission(kind) { if (CH) { toast('Finish your current job first'); return; } if (ck.custody()) return; clearCh(); const m = MIS.start(kind); if (!m) return; CH = { kind: 'mission', name: MISSIONS[kind].icon + ' ' + MISSIONS[kind].name, t: 0, objs: [], pay: MISSIONS[kind].pay, mis: m }; showCh(); beep(440); }
const money = (n) => '$' + Math.round(n).toLocaleString();
function startTaxi() {
  clearCh(); const far = (o, m) => { let q, n = 0; do { q = city.randomSidewalk(); n++; } while (n < 60 && Math.hypot(q.x - o.x, q.z - o.z) < m); return q; };
  const at = far(pl, 60), to = far(at, 170), rider = makePerson(PED_LOOKS[Math.floor(Math.random() * PED_LOOKS.length)]); rider.root.position.set(at.x, 0.25, at.z); scene.add(rider.root);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd60a', transparent: true, opacity: 0.25, depthWrite: false })); beam.position.set(at.x, 20, at.z); scene.add(beam);
  CH = { kind: 'taxi', name: 'DREAM RIDE', job: true, at, to, rider, got: false, t: 0, objs: [beam], pay: 120 }; showCh(); toast('DREAM RIDE: pick up your rider (yellow beam)');
}
const GIGS = [
  { kind: 'taxi', title: 'Dream Ride · pickup', desc: 'Drive a rider across the city. Faster = bigger tip.', pay: '$120+', go: startTaxi },
  { kind: 'delivery', title: "Sunset Taco's · Deliver or work the counter", desc: 'Drive orders across town, or take a shift in the restaurant.', pay: '$200-$400', go: () => startDelivery(true), alt: { label: '🌮 RESTAURANT', go: () => startTacoShift() }, accLabel: '🛵 DELIVER' },
  { kind: 'race', title: 'Street race invite', desc: '8 checkpoints across the city.', pay: '$400', go: startRace },
  { kind: 'hunt', title: 'Coin Hunt', desc: '12 Dream Coins in 2:00.', pay: '$250', go: startHunt },
  { kind: 'takeover', title: 'Turf call', desc: 'Clear the defenders and hold the ring for 8 seconds.', pay: '$200', go: startTakeover },
  ...Object.entries(MISSIONS).map(([k, m]) => ({ kind: 'mis-' + k, title: m.icon + ' ' + m.name + ' · side mission', desc: m.desc, pay: '$' + m.pay.toLocaleString() + (k === 'bank' ? '' : '+'), go: () => startMission(k), mission: true })),
];
function acceptOffer(o, alt) { if (!o) return; if (CH) { toast('Finish what you are doing first'); return; } if (ck.custody()) return; PH.offers = PH.offers.filter((x) => x !== o); phNote(null); phToggle(false); (alt && o.alt ? o.alt.go : o.go)(); }
function declineOffer(o) { PH.offers = PH.offers.filter((x) => x !== o); phNote(null); phDraw(); }
const CONTACTS = [
  { id: 'mike', name: 'Big Mike · Dream Motors', av: 'M', col: '#ffd60a', line: "Your ride's pulling up now.", act: () => { spawnMyCar(true); toast(`Your ${CAR_MODELS[SAVE.car].name} pulled up`); } },
  { id: 'dee', name: 'Big Dee · Dream Arms', av: 'D', col: '#b5121b', line: 'Ammo drop for every gun you own. $80.', act: () => { if (!ck.WEAPONS.some((w) => SAVE.guns2[w.id])) { phSay('Big Dee', "You don't own a gun yet. Come see me at DREAM ARMS."); return; } if (SAVE.cash < 80) { toast('Not enough cash'); return; } SAVE.cash -= 80; save(); paintCash(); setTimeout(() => { ck.refillOwnedAmmo(); save(); toast('Ammo drop landed'); beep(990); }, 3500); } },
  { id: 'tacos', name: 'Rosa · Sunset Tacos', av: 'R', col: '#ff7a1a', line: 'Tacos on the way. $25.', act: () => { if (SAVE.cash < 25) { toast('Not enough cash'); return; } SAVE.cash -= 25; save(); paintCash(); setTimeout(() => { ck.K.hp = Math.min(100, ck.K.hp + 50); toast('Tacos delivered: +50 health'); beep(990); }, 4000); } },
  { id: 'lee', name: 'Attorney Lee', av: 'L', col: '#2a9d8f', line: 'I can make that warrant go away. $500.', act: () => { if (!SAVE.warrant) { phSay('Attorney Lee', 'No warrant on you. Keep it that way.'); return; } if (SAVE.cash < 500) { toast('Not enough cash'); return; } SAVE.cash -= 500; SAVE.warrant = null; save(); paintCash(); toast('Warrant recalled'); } },
  { id: 'reyes', name: 'Sgt. Reyes · Dream City PD', av: 'S', col: '#1b2a4a', line: 'Pay your fine by phone: $150 a star.', act: () => { const n = ck.police.stars; if (!n) { phSay('Sgt. Reyes', 'You are clean right now.'); return; } if (n >= 3) { phSay('Sgt. Reyes', 'Three stars? No phone deals. Turn yourself in.'); return; } if (SAVE.cash < 150 * n) { toast('Not enough cash'); return; } SAVE.cash -= 150 * n; save(); paintCash(); ck.police.clear(); toast('Fine paid. Wanted level cleared'); } },
];
function phSay(who, text) { CALL = { who, text }; phApp('call'); }
const nowStr = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const WX = ['☀️ 84°F · Sunny', '🌤️ 79°F · Clear', '🌅 76°F · Golden hour', '⛅ 81°F · Ocean breeze'][new Date().getDate() % 4];
function phToggle(force) {
  const next = force ?? !PH.open;
  if (next && visitBlocksControls()) return false;
  if (next && personalPhoneLocked() && !facilityCallReady()) {
    toast('No cell phones in custody. Use a facility phone.');
    return false;
  }
  const facility = PH.facility;
  PH.open = next;
  if (!next) {
    closeSafe();
    PH.facility = null;
    PH.facilityLine = '';
    if (facility && lobbyCalls.active?.facility) lobbyCalls.hangUp();
  }
  const phone = $('phone');
  phone.setAttribute('aria-label', PH.facility?.name || 'Phone');
  phone.classList.toggle('facility', !!PH.facility);
  $('phService').textContent = PH.facility ? 'FACILITY LINE' : '📶 🔋';
  $('phHome').hidden = !!PH.facility;
  if (PH.open) {
    inp.fire = false;
    inp.btn.aim = false;
    inp.k.clear();
    document.exitPointerLock?.();
    PH.app = PH.facility ? 'facility' : PH.offers.length ? 'jobs' : 'home';
  } else if (phone.contains(document.activeElement)) document.activeElement.blur();
  phone.inert = !PH.open;
  phone.classList.toggle('on', PH.open);
  phDraw();
}
function phApp(a) { if (personalPhoneLocked() || visitBlocksControls()) return; if (!PH.open) phToggle(true); const changed = PH.app !== a && (PH.app === 'kicks' || a === 'kicks'); PH.app = a; phDraw(); if (changed) $('phScr').scrollTop = 0; }
function phNote(o) { const n = $('phNote'); if (!o) { n.classList.remove('on'); return; } n.innerHTML = `📱 <b>${o.title}</b> · ${o.pay} <span class="pk">Y ✓ · N ✕</span>`; n.classList.add('on'); n.onclick = () => phApp('jobs');
  clearTimeout(n._t); if (innerWidth <= 600) n._t = setTimeout(() => n.classList.remove('on'), 6000); }   // phones: the alert slides away; the offer stays in the phone
function invReady() {
  return state === 'play' && ck.state === 'play' && !ck.custody() && !ck.K.dead && !ck.stunned() &&
    !visibleCar() && !carTransition && !occupiedHome()?.moving;
}
function inventoryStorage() {
  if (!invReady()) return null;
  const home = occupiedHome();
  const d = inventory.data();
  if (safeOpen && PH.open && PH.app === 'inventory' && leasedUnit() === safeOpen && withinReach(safeOpen.safe, 1.75)) {
    return { kind: 'safe', name: safeOpen.label.toUpperCase() + ' · STASH SAFE', box: d.safes[safeOpen.key] ||= {} };
  }
  const mu = home && myUnitHere(home);
  if (mu && Math.hypot(pl.x - mu.cabinet.x, pl.z - mu.cabinet.z) < 2.35) {
    if (!unitActive(mu)) return null;
    const key = mu.key;
    // The old branch used one shared cabinet. Move it once into the first suite the player accesses.
    if (d.home && !d.apartments[key]) {
      d.apartments[key] = d.home;
      delete d.home;
      save();
    }
    return { name: mu.label.toUpperCase() + ' CABINET', box: d.apartments[key] ||= {} };
  }
  const car = [myCar, ...PARKED].find(c => c?.own && !c.open && Math.abs(c.speed || 0) < 1 &&
    Math.abs(pl.y) < 1 && Math.hypot(pl.x - c.x, pl.z - c.z) < 4.5);
  return car ? { name: car.M.name + ' · TRUNK', box: d.trunks[car.model] ||= {} } : null;
}

const ownedCorner = (radius) => {
  let best = null, distance = radius;
  for (const d of DISTRICTS) {
    if (turfOwner(d.id) !== myCrew()) continue;
    const n = Math.hypot(d.x - pl.x, d.z - pl.z);
    if (n < distance) { best = d; distance = n; }
  }
  return best;
};
const cornerSales = createCornerSales({
  SAVE, save, scene, makePerson, animPerson, paintCash,
  player: () => pl, groundAt: (x, z) => city.groundAt(x, z),
  nearby: () => !pl.car && !carTransition && Math.abs(pl.y - city.groundAt(pl.x, pl.z)) < 1.15 ? ownedCorner(4.75) : null,
  nearest: () => ownedCorner(Infinity),
  owns: (id) => turfOwner(id) === myCrew(),
  hasCrew: () => Boolean(SAVE.crew),
  canTrade: () => !PH.open && invReady(),
  crewKey: () => SAVE.crew,
  canCrewTrade: () => navigator.onLine && !document.hidden && state === 'play' &&
    ck.state === 'play' && !ck.custody() && !ck.K.dead,
  chipStock: NET.cornerChipStock,
  sellChip: NET.sellCornerChip,
  route: (d) => { setPin(d.x, d.z, 'Corner · ' + d.name); phToggle(false); },
  notify: (text) => toast(text, 2200),
  onSale: ({ x, z, product }) => ck.witnessedCrime(2, `Caught selling ${product}`, 'corner-sale', x, z),
});

const prisonHustles = createPrisonHustles({
  scene, save, player: () => pl,
  yard: () => ck.JUSTICE.prison,
  custody: () => ck.mode === 'prison' ? SAVE.custody : null,
  allowed: () => invPrisonHustle(),
  position: (x, z) => city.collide({ x, z }, .5, .35),
  makePerson: (name, color) => {
    const p = makePerson({ skin: name === 'Yard runner' ? 4 : 2, hair: 'fade', top: 'tee', topCol: color, pants: '#d08644', shoes: '#dbdbda' });
    const nameplate = ck.tagSprite(name.toUpperCase(), '#292118', '#ffcb79', 2.2);
    nameplate.position.y = 2.25;
    p.root.name = name;
    p.root.add(nameplate);
    return p.root;
  },
  makeMarker: (name) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(.5, .24, .34), new THREE.MeshBasicMaterial({ color: '#f2bd63' }));
    const label = ck.tagSprite('YARD PARCEL', '#292118', '#ffdfb0', 1.65);
    label.position.y = .65;
    box.add(label);
    box.name = name;
    return box;
  },
  watched: (at) => ck.JUSTICE.guardsP.some(g => {
    if (g.tower || !g.p?.root.visible || g.down > 0) return false;
    const dx = at.x - g.x, dz = at.z - g.z, distance = Math.hypot(dx, dz);
    return distance < 5.5 && (distance < 2 || Math.abs(wrapA(Math.atan2(dx, dz) - g.p.root.rotation.y)) < 1.05)
      && !city.blocked(g.x, g.z, at.x, at.z, 1.45);
  }),
  credit: (cash) => PROG.credit(cash),
  notify: (text) => toast(text, 2600),
  caught: (why, repeat) => {
    if (repeat) { ck.sendToHole(20, 'yard hustle'); save(); return; }
    if (SAVE.custody) SAVE.custody.left += 20;
    save();
    toast(`${why} · confiscated · +0:20 on your sentence.`, 3200);
  },
});
function invPrisonHustle() {
  return state === 'play' && ck.state === 'play' && ck.mode === 'prison' && ck.JUSTICE.phase === 'yard'
    && !PH.open && !FIT.active && !ck.K.dead && !ck.stunned() && !ck.JUSTICE.hole && !ck.JUSTICE.tased;
}

const regenHealth = createHealthRegen();
const bodyLoot = createBodyLoot({
  THREE, scene, player: () => pl, groundAt: (x, z) => city.groundAt(x, z),
  canCollect: () => !PH.open && invReady(),
  giveCash: (cash) => PROG.credit(cash),
  giveAmmo: (wanted) => {
    const equipped = ck.WEAPONS[ck.K.w];
    const canFill = (w) => w?.gun && SAVE.guns2[w.id] && ck.AMMO[w.id].res < ck.reserveLimit(w);
    const w = canFill(equipped) ? equipped : ck.WEAPONS.find(canFill);
    if (!w) return null;
    const qty = Math.min(wanted, ck.reserveLimit(w) - ck.AMMO[w.id].res);
    ck.AMMO[w.id].res += qty;
    SAVE.ammo2 = ck.AMMO;
    save();
    return { qty, name: w.name };
  },
  notify: (cash, ammo) => {
    const parts = cash ? [`+$${cash}`] : [];
    for (const [name, qty] of ammo) parts.push(`+${qty} ${name} ammo`);
    toast(`Picked up ${parts.join(' · ')}`, 1800);
    beep(920);
  },
});
function dropNpcLoot(npc, kind, amount) {
  return bodyLoot.spawn(npc, kind === 'officer'
    ? { cash: 22 + Math.floor(Math.random() * 19), ammo: 5 + Math.floor(Math.random() * 4) }
    : { cash: amount });
}

const dropMeshes = new Map();
const dropGeometry = new THREE.BoxGeometry(.44, .26, .34);
const dropMaterials = {
  aid: new THREE.MeshStandardMaterial({ color: '#d53d49', emissive: '#913441', emissiveIntensity: .28 }),
  ammo: new THREE.MeshStandardMaterial({ color: '#b8964a', metalness: .48, roughness: .45 }),
  weapon: new THREE.MeshStandardMaterial({ color: '#364756', metalness: .58, roughness: .48 }),
  ward: new THREE.MeshStandardMaterial({ color: '#6d5586', roughness: .8 }),
};
function syncDrops() {
  const drops = inventory.data().drops;
  for (const [id, mesh] of dropMeshes) if (!drops.some(d => d.id === id)) {
    scene.remove(mesh);
    dropMeshes.delete(id);
  }
  for (const d of drops) {
    const item = inventory.catalog.get(d.item);
    if (!item || dropMeshes.has(d.id)) continue;
    const mesh = new THREE.Mesh(dropGeometry, dropMaterials[item.kind]);
    mesh.position.set(d.x, d.y + .18, d.z);
    mesh.castShadow = true;
    scene.add(mesh);
    dropMeshes.set(d.id, mesh);
  }
}

const inventory = createInventory({
  SAVE, ck, save, toast, ready: invReady, storage: inventoryStorage, paintCash,
  nearArms: () => {
    const arms = ck.PLACES.find(place => place.kind === 'arms');
    return invReady() && arms && Math.hypot(pl.x - arms.x, pl.z - arms.z) < 5;
  },
  products: [
    { id: 'corner', name: 'Weed stock', icon: '🌿', limit: CORNER_RULES.capacity,
      count: () => SAVE.cornerV1.stock,
      remove(qty) { SAVE.cornerV1.stock -= qty; return { qty }; },
      receive({ qty }) { SAVE.cornerV1.stock += qty; } },
    ...CHIPS.map(chip => ({
      id: chip.id, name: chip.name, icon: '◆', limit: Infinity, count: () => NET.N.inv[chip.id].n,
      remove(qty) {
        const batch = NET.N.inv[chip.id];
        batch.n -= qty;
        NET.paintStash();
        return { qty, quality: batch.q };
      },
      receive({ qty, quality }) {
        const batch = NET.N.inv[chip.id];
        batch.q = Math.round((batch.n * batch.q + qty * (quality ?? 70)) / (batch.n + qty));
        batch.n += qty;
        NET.paintStash();
      },
    })),
  ],
  clothes: [...CLOTHES, ...JEWELRY], wearing: item => wearing(SAVE.look, item),
  removable: slot => !!SLOT_OFF[slot],
  equipWard: item => { Object.assign(SAVE.look, item.set); rebuildMe(); },
  unequipWard: slot => {
    Object.assign(SAVE.look, SLOT_OFF[slot] || (slot === 'top' ? { top: 'jacket' } : {}));
    rebuildMe();
  },
  syncDrops,
  dropPoint: () => {
    const p = { x: pl.x + Math.sin(pl.yaw) * .85, z: pl.z + Math.cos(pl.yaw) * .85 };
    city.collide(p, .27, pl.y);
    return { ...p, y: walkingGround() };
  },
});
function nearbyDrop() {
  if (!invReady()) return null;
  return inventory.data().drops.find(d => Math.abs(pl.y - d.y) < 1.1 && Math.hypot(pl.x - d.x, pl.z - d.z) < 2.05);
}

function phDraw() {
  $('phClock').textContent = nowStr(); paintPhoneBadge();
  if (!PH.open) return;
  const el = $('phScr');
  if (PH.facility) {
    if (!facilityCallReady()) { phToggle(false); return; }
    el.innerHTML = facilityPanel(); bindFacilityPhone(el); return;
  }
  if (personalPhoneLocked()) { phToggle(false); return; }
  let h = ''; const W = ck.police.stars;
  const app = (id, ic, name, b) => `<button class="pa" data-app="${id}"><span class="pi">${ic}${b ? `<i>${b}</i>` : ''}</span>${name}</button>`;
  const cur = CH ? `<div class="pcard cur"><b>${CH.name}</b><small>${$('chLine').textContent}</small><div class="prow"><button class="pbtn no" data-quit="1">QUIT</button></div></div>` : '';
  if (PH.app === 'home') {
    h = `<div class="plock"><div class="pt">${nowStr()}</div><div class="pd">${new Date().toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}</div><div class="pw">${WX} · Dream City</div><div class="pw" style="color:#7dff6a">${money(SAVE.cash)} Dream Cash</div>${W ? `<div class="pw" style="color:#ffd60a">${'★'.repeat(W)} WANTED</div>` : SAVE.warrant ? '<div class="pw" style="color:#ff6b6b">WARRANT OUT</div>' : ''}</div>
      <div class="pgrid">${app('jobs', '💼', 'Jobs', PH.offers.length)}${app('challenges', '🏁', 'Challenges')}${app('crew', '🏴', 'Crew', crewInvites.count())}${app('kicks', '👟', 'Kicks')}${app('calls', '📞', 'Calls')}${app('map', '🗺️', 'Maps')}${app('garage', '🚗', 'Garage')}${app('inventory', '🎒', 'Inventory')}${app('supplies', '🛡️', 'Supplies')}${app('life', '🏠', 'Housing & Work')}${app('ops', '🕶️', 'Ops')}${app('corner', '🌿', 'Corner Sales')}${app('network', '🕸️', 'The Network', NET.badge)}${app('bank', '💰', 'Bank')}${app('record', '🚨', 'Record', SAVE.warrant ? '!' : '')}${app('settings', '⚙️', 'Settings')}</div>`;
  } else if (PH.app === 'room-media') {
    h = apartmentMedia.html(mediaUnit(), mediaControl?.kind);
  } else if (PH.app === 'network') {
    h = cur + NET.html();
    PH.networkOrders = NET.ordersRevision();
    PH.networkChallenge = CH;
  } else if (PH.app === 'corner') {
    h = cornerSales.view();
    PH.cornerRevision = cornerSales.revision();
  } else if (PH.app === 'kicks') {
    h = OPSYS.kicksHtml();
  } else if (PH.app === 'ops') {
    PH.opsChallenge = CH;
    h = '<h4>CREW OPERATIONS</h4>' + cur + OPSYS.html() + '<div class="pcard"><b>🕸️ The Network · Underground Chip Empire</b><small>Flip bags from the plug, cook your own at STORAGE 24, meet buyers on the street and rise from Street Runner to Dream City Overlord.</small><div class="prow"><button class="pbtn yes" data-netopen="1">OPEN THE NETWORK</button></div></div>';
  } else if (PH.app === 'jobs') {
    h = '<h4>JOBS</h4>' + cur;
    for (const o of PH.offers) h += `<div class="pcard"><b>${o.title}</b><small>${o.desc}</small><div class="ppay">${o.pay}</div><div class="pbar"><i style="width:${(o.ttl / 25) * 100}%"></i></div><div class="prow"><button class="pbtn yes" data-acc="${o.id}">${o.accLabel || 'ACCEPT'}</button>${o.alt ? `<button class="pbtn yes" data-alt="${o.id}">${o.alt.label}</button>` : ''}<button class="pbtn no" data-dec="${o.id}">DECLINE</button></div></div>`;
    if (!PH.offers.length && !CH) h += '<div class="pcard"><small>No offers right now. New gigs buzz in every minute or so, or start one yourself in CHALLENGES.</small></div>';
    h += `<div class="pfoot">Jobs done: ${SAVE.stats.jobs}</div>`;
  } else if (PH.app === 'challenges') {
    h = '<h4>CITYWIDE CHALLENGES</h4><div class="pcard"><b>CITY DOUBLE</b><small>' + cityMomentumHint(SAVE.cityMomentum) + '</small></div>' + cur;
    let misHead = false;
    for (const g of GIGS) h += (g.mission && !misHead && (misHead = true) ? '<h4 style="color:#ff4d5e">🔫 SIDE MISSIONS</h4>' : '') + `<div class="pcard"><b>${g.title.split(' · ')[0]}</b><small>${g.desc}</small><div class="ppay">${g.pay}</div><div class="prow"><button class="pbtn yes" data-gig="${g.kind}" ${CH ? 'disabled' : ''}>START</button></div></div>`;
    h += `<div class="pfoot">Challenges done: ${SAVE.stats.challenges}</div>`;
  } else if (PH.app === 'crew') {
    const mine = Object.values(TURF).filter((t) => t.crew === myCrew()).length, mates = [...OTHERS.values()].filter((o) => o.meta && o.meta.crew === myCrew());
    const color = /^#[a-f0-9]{6}$/i.test(SAVE.crewCol) ? SAVE.crewCol : '#ffd60a';
    h = `<h4>CREW</h4><div class="pcard"><b style="color:${color}">${escapeCrewText(myCrew().replace(/^SOLO-/, 'Solo: '))}</b><small>Districts held</small><div class="ppay">${mine} / ${DISTRICTS.length}</div></div><section id="crewInvites" aria-label="Crew invites"></section><div class="plist">`
      + (mates.length ? mates.map((o) => `<div class="pfr"><span class="pav sm" style="background:${color}">${escapeCrewText((o.meta.name || '?')[0])}</span><div><b>${escapeCrewText(o.meta.name || 'Rider')}</b><small>online now</small></div></div>`).join('') : '<div class="pcard"><small>No crewmates online.</small></div>')
      + '</div>' + G.html();
  } else if (PH.app === 'calls') {
    const backup = CH?.kind === 'mission' ? MIS.backupInfo() : null;
    const crewCall = backup ? `<div class="pcard"><b>🛡 CREW BACKUP</b><small>${backup.arrived ? 'Backup is already on the block.' : 'Three extra defenders. One call per Hold the Block run.'}</small><button class="pbtn yes" data-hold-backup${!backup.available || !backup.affordable ? ' disabled' : ''}>${backup.arrived ? 'ON SITE' : !backup.available ? 'GET TO THE BLOCK' : !backup.affordable ? 'NEED $300' : 'CALL · $' + backup.cost}</button></div>` : '';
    h = lobbyCallPanel() + '<h4>CITY CONTACTS</h4>' + crewCall + '<div class="plist">' + CONTACTS.map((c) => `<div class="pfr"><span class="pav sm" style="background:${c.col}">${c.av}</span><div><b>${c.name}</b><small>${c.line}</small></div><button class="pbtn yes" data-call="${c.id}">CALL</button></div>`).join('') + '</div>';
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
    h = lifeHTML();
  } else if (PH.app === 'lift' && liftHome) {
    h = '<h4>' + liftHome.name + ' · ELEVATOR</h4>' +
      Array.from({ length: liftHome.floors }, (_, floor) => '<button class="pbtn wide" data-lift="' + floor +
        '">FLOOR ' + (floor + 1) + (floor === floorAt(pl, liftHome.floors) ? ' · OPEN DOORS' : '') + '</button>').join('');
  } else if (PH.app === 'inventory') {
    h = inventory.html();
  } else if (PH.app === 'supplies') {
    const offers = ck.supplyOffers();
    const supplyCard = (o) => `<div class="pcard"><b>${o.icon} ${o.label}</b><small>${o.detail}</small><div class="prow"><button class="pbtn yes" data-supply="${o.id}" ${o.full ? 'disabled' : ''}>${o.full ? (o.id.startsWith('capacity:') ? 'MAX TIER' : 'FULL') : money(o.price)}</button></div></div>`;
    h = `<h4>DREAM ARMS SUPPLIES</h4><div class="pfoot">Dream Cash on hand ${money(SAVE.cash)}</div>`
      + offers.filter((o) => !o.id.startsWith('capacity:')).map(supplyCard).join('')
      + (offers.length === 3 ? '<div class="pfoot">Buy a weapon at Dream Arms to order its ammo.</div>' : '')
      + '<h4>CAPACITY UPGRADES</h4><div class="pfoot">Upgrades raise the limit. Purchase a refill to fill it.</div>'
      + offers.filter((o) => o.id.startsWith('capacity:')).map(supplyCard).join('');
  } else if (PH.app === 'bank') {
    const guns = ck.WEAPONS.filter((w) => SAVE.guns2[w.id]).map((w) => w.name);
    h = `<h4>BANK</h4><div class="pcard"><small>Bank balance</small><div class="ppay">${money(SAVE.bank || 0)}</div><small>Cash on you ${money(SAVE.cash)} · Deposit or withdraw at Dream City Bank or any 🏧 ATM. Banked money is safe from hospital bills.</small></div><div class="pcard"><small>Earned from jobs + challenges</small><b>${money(SAVE.stats.earned)}</b><small>Jobs ${SAVE.stats.jobs} · Challenges ${SAVE.stats.challenges} · Coins ${SAVE.coins}</small></div><div class="pcard"><small>Cars</small><b>${SAVE.cars.map((k) => CAR_MODELS[k].name).join(', ')}</b><small>Guns</small><b>${guns.join(', ') || 'None yet'}</b></div>`;
  } else if (PH.app === 'record') {
    h = `<h4>RECORD · DREAM CITY PD</h4><div class="pcard"><small>Wanted level</small><div class="ppay">${W ? '★'.repeat(W) : 'CLEAN'}</div></div>`
      + `<div class="pcard"><small>Warrant</small><b style="color:${SAVE.warrant ? '#ff6b6b' : '#7cff6b'}">${SAVE.warrant ? 'ACTIVE · ' + SAVE.warrant.why : 'None'}</b>${SAVE.court ? `<small>Court date in ${Math.max(0, Math.ceil((SAVE.court.due - Date.now()) / 1000))} s. Go to the courthouse.</small>` : ''}</div>`
      + `<div class="pcard"><small>Pending charges</small>${(SAVE.pending || []).length ? (SAVE.pending || []).map((c) => `<b>${c.why || c}</b>`).join('') : '<b>None</b>'}<small>Priors: ${SAVE.priors || 0}</small></div><div class="pfoot">Call Attorney Lee to recall a warrant, or Sgt. Reyes to pay a 1-2 star fine.</div>`;
  } else if (PH.app === 'settings') {
    h = `<h4>SETTINGS</h4><button class="pbtn wide" data-set="sound">CITY SOUND: ${audio.on ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="voices">NPC VOICES: ${chatter.voices ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="gfx">GRAPHICS: ${Q.label} · ${Math.round(Q.fps)} FPS</button><button class="pbtn wide" data-set="weather">WEATHER: ${(SAVE.weather || 'live').toUpperCase()}</button><button class="pbtn wide" data-set="view">VIEW DISTANCE: ${(VIEWS.find((v) => v[0] === (SAVE.viewMul || 1)) || VIEWS[1])[1]}</button><button class="pbtn wide" data-set="fps">FPS LIMIT: ${SAVE.fpsCap ? SAVE.fpsCap : 'OFF'}</button><button class="pbtn wide" data-set="gpsv">GPS VOICE: ${SAVE.gpsVoice !== false ? 'ON' : 'OFF'}</button><button class="pbtn wide" data-set="menu">OPEN MENU</button>`;
  }
  el.innerHTML = h;
  if (PH.app === 'crew') crewInvites.mount($('crewInvites'));
  el.querySelectorAll('[data-corner]').forEach((b) => (b.onclick = () => {
    if (!invReady() && !['recall', 'stop', 'route'].includes(b.dataset.corner)) return;
    cornerSales.action(b.dataset.corner);
    if (PH.open) phDraw();
  }));
  el.querySelectorAll('[data-life]').forEach(b=>b.onclick=()=>{lifeAction(b.dataset.life);phDraw();});
  if (PH.app === 'inventory') inventory.bind(el, phDraw);
  if (PH.app === 'room-media') for (const button of el.querySelectorAll('[data-room-media]')) button.onclick = () => {
    if (mediaControl?.kind === 'radio') audio.start();
    apartmentMedia.action(mediaUnit(), mediaControl?.kind, button.dataset.roomMedia);
    phDraw();
  };
  el.querySelectorAll('[data-supply]').forEach((b) => (b.onclick = () => {
    if (state !== 'play' || ck.state !== 'play') return;
    ck.buySupply(b.dataset.supply);
    phDraw();
  }));
  el.querySelectorAll('[data-lift]').forEach(b => b.onclick = () => sendLift(Number(b.dataset.lift)));
  el.querySelectorAll('[data-app]').forEach((b) => (b.onclick = () => phApp(b.dataset.app)));
  el.querySelectorAll('[data-acc]').forEach((b) => (b.onclick = () => acceptOffer(PH.offers.find((o) => o.id === b.dataset.acc))));
  OPSYS.bind(el, (op) => PH.app === 'kicks' && op !== 'buy' ? OPSYS.refresh(el) : phDraw()); NET.bind(el); el.querySelectorAll('[data-netopen]').forEach((b) => (b.onclick = () => phApp('network')));
  el.querySelectorAll('[data-alt]').forEach((b) => (b.onclick = () => acceptOffer(PH.offers.find((o) => o.id === b.dataset.alt), true)));
  el.querySelectorAll('[data-dec]').forEach((b) => (b.onclick = () => declineOffer(PH.offers.find((o) => o.id === b.dataset.dec))));
  el.querySelectorAll('[data-gig]').forEach((b) => (b.onclick = () => { if (ck.custody()) return; phToggle(false); GIGS.find((g) => g.kind === b.dataset.gig).go(); }));
  G.bind(el, phDraw); el.querySelectorAll('[data-quit]').forEach((b) => (b.onclick = () => { clearCh(); phDraw(); }));
  el.querySelectorAll('[data-hold-backup]').forEach(b => b.onclick = () => {
    if (CH?.kind !== 'mission') return;
    if (MIS.callBackup()) { beep(700); phSay('Crew Backup', 'Three extra defenders are on the block. Get back to the ring.'); }
    else phDraw();
  });
  el.querySelectorAll('[data-call]').forEach((b) => (b.onclick = () => { const c = CONTACTS.find((x) => x.id === b.dataset.call); if (personalPhoneLocked()) return; beep(700); phSay(c.name.split(' · ')[0], c.line); setTimeout(() => { if (!personalPhoneLocked()) c.act(); }, 600); }));
  attachVoiceControls(el);
  el.querySelectorAll('[data-car]').forEach((b) => (b.onclick = () => { SAVE.car = b.dataset.car; save(); spawnMyCar(true); netLook(); toast(`Your ${CAR_MODELS[SAVE.car].name} pulled up`); phToggle(false); }));
  el.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => { const k = b.dataset.set; if (k === 'sound') { audio.start(); audio.toggle(); } else if (k === 'voices') chatter.toggleVoices(); else if (k === 'gfx') { const L = ['auto', 'ultra', 'high', 'medium', 'low', 'potato'], n = L[(L.indexOf(SAVE.gfx || 'auto') + 1) % L.length]; SAVE.gfx = n; selectGraphics(); save(); toast('Graphics: ' + Q.label); } else if (k === 'weather') { const n = WEATHERS[(WEATHERS.indexOf(SAVE.weather || 'live') + 1) % WEATHERS.length]; SAVE.weather = n; LSKY.setMode(n); save(); toast('Weather: ' + (n === 'live' ? 'your real local weather' : n === 'dynamic' ? 'changes on its own' : n)); } else if (k === 'view') { const i = VIEWS.findIndex((v) => v[0] === (SAVE.viewMul || 1)), v = VIEWS[(i + 1) % VIEWS.length]; SAVE.viewMul = v[0]; Q.farMul = v[0]; Q.apply(Q.level); applyRenderBudget(); save(); toast('View distance: ' + v[1]); } else if (k === 'fps') { const n = CAPS[(CAPS.indexOf(SAVE.fpsCap || 0) + 1) % CAPS.length]; SAVE.fpsCap = n; save(); toast('FPS limit: ' + (n || 'off')); } else if (k === 'gpsv') { SAVE.gpsVoice = !(SAVE.gpsVoice !== false); gps.o.voice = SAVE.gpsVoice; save(); } else { phToggle(false); panel('menu'); return; } phDraw(); }));
  el.querySelectorAll('[data-mz]').forEach((b) => (b.onclick = () => { const v = +b.dataset.mz; if (v) MAPV.z = clamp(MAPV.z * (v > 0 ? 1.35 : 0.74), 0.25, 2.6); else { MAPV.follow = true; MAPV.z = 1.4; } }));
  el.querySelectorAll('[data-gps]').forEach((b) => (b.onclick = () => { const v = b.dataset.gps; if (v === 'clear') { WP = null; gps.clear(); } else { const d = DESTS()[+v]; setPin(d.x, d.z, d.name); } phDraw(); }));
  if (PH.app === 'map') { drawBigMap(); mapInput(); }
}
/* ---------- GPS + MAPS ---------- */
const gps = new GPS(scene, city, { col: '#c86bff', voice: SAVE.gpsVoice !== false });
let WP = null;   // your own pin (from the Maps app)
const MAPV = { cx: 0, cz: 0, z: 1.4, follow: true };
const sportsDestinations = [...Object.values(TRACKS).map((track) => ({ name: track.name, icon: track.icon, color: track.color, ...track.access })),
  { ...BASKETBALL, x: BASKETBALL.x - 9 }];
const eastDestinations = [...sportsDestinations, KICKS_ADDRESS];
const streetRoute = gps.route.bind(gps);
gps.route = (from, to) => {
  const fromPark = parkContains(from.x, from.z), toPark = parkContains(to.x, to.z);
  if (!fromPark && !toPark) return streetRoute(from, to);
  const { gateZ, x0, roadX } = SPORTS_PARK, gate = { x: x0 - 1, z: gateZ };
  const leg = (p) => [{ x: roadX, z: gateZ }, { x: roadX, z: p.z }, p];
  const points = fromPark && toPark ? [from, { x: roadX, z: from.z }, { x: roadX, z: to.z }, to] :
    fromPark ? [...leg(from).reverse(), ...streetRoute(gate, to).pts] : [...streetRoute(from, gate).pts, ...leg(to)];
  const route = gps.build(points);
  for (const step of route.steps) if (step.street && parkContains(step.x, step.z)) step.street = 'Sports Park access road';
  return route;
};
function drawSportsMap(g, scale) {
  g.save();
  g.fillStyle = '#a0a888';
  g.fillRect(SPORTS_PARK.x0 * scale, SPORTS_PARK.z0 * scale, (SPORTS_PARK.x1 - SPORTS_PARK.x0) * scale, (SPORTS_PARK.z1 - SPORTS_PARK.z0) * scale);
  g.fillStyle = '#60676e';
  g.fillRect(SPORTS_PARK.x0 * scale, (SPORTS_PARK.gateZ - 7.5) * scale, 103 * scale, 15 * scale);
  g.fillRect((SPORTS_PARK.roadX - 6) * scale, -43 * scale, 12 * scale, 117 * scale);
  for (const track of Object.values(TRACKS)) {
    g.strokeStyle = track.id === 'dirt' ? '#85603d' : '#434a53';
    g.lineWidth = Math.max(3, track.width * scale);
    g.beginPath();
    for (let i = 0; i < track.path.length; i += 2) {
      const { x, z } = track.path[i];
      if (i) g.lineTo(x * scale, z * scale); else g.moveTo(x * scale, z * scale);
    }
    g.closePath(); g.stroke();
  }
  g.fillStyle = '#b75c42';
  g.fillRect((BASKETBALL.x - 8) * scale, (BASKETBALL.z - 15) * scale, 16 * scale, 30 * scale);
  g.restore();
}
function landmarkLocations() {
  const landmarks = [];
  const add = (name, icon, tint, x, z, y = 5.5) => {
    landmarks.push({ name, icon, color: '#' + new THREE.Color(tint).getHexString(), x, y: y + 4.5, z });
  };
  for (const place of ck.dots()) {
    if (!place.name || !place.icon) continue;
    const venue = ck.PLACES.find((p) => p.x === place.x && p.z === place.z);
    const z = venue?.room ? venue.room.fz - .65 : venue?.kind === 'arms' ? place.z - 8.5 : place.z;
    add(place.name, place.icon, place.c, place.x, z, venue?.room?.h ?? (venue?.kind === 'atm' ? 3.9 : 5.5));
  }
  const shopIcons = { money: '💳', cafe: '☕', food: '🍴', arcade: '🎮', gym: '🏋️', barber: '✂️' };
  for (const shop of SHOP_SPOTS) add(shop.name, shopIcons[shop.kind] || '🛍️', '#df8bff', shop.cx, shop.cz - shop.d / 2 - .85);
  for (const home of HOMES) add(home.name, '🏠', '#a6b9ff', home.x, home.entryZ + .5, levelY(home.floors));
  for (const lot of parkingLots) add(lot.name, '🅿️', '#66c7ff', lot.x, lot.z, 4.5);
  add('Dream Motors', '🚗', '#ffd60a', DEALER.x, DEALER.z, 6.4);
  add('Dream City General Hospital', '✚', '#f57389', HOSP.entrance.x, HOSP.entrance.z, HOSP.roofHeight);
  if (ZEV) add('ZEV Sports', '🔧', '#f9b075', ZEV.x, ZEV.z, 5.6);
  add(VISIT_CHECKIN.name, '👥', '#ffd583', VISIT_CHECKIN.x, VISIT_CHECKIN.z, 3.6);
  add('The beach', '🌴', '#71e3cb', city.roadC(0) - 20, 0, 4.8);
  for (const p of eastDestinations) add(p.name, p.icon, p.color, p.x, p.z, p.y || 5);
  return landmarks;
}
function DESTS() {
  const P = (k) => ck.PLACES.find((p) => p.kind === k), L = [];
  if (gps.dest && !WP) L.push({ icon: '🎯', name: 'Objective', x: gps.dest.x, z: gps.dest.z });
  for (const B of BOUTIQUES) L.push({ icon: B.icon, name: B.short, x: B.P.x, z: B.P.z });
  for(const h of HOMES)L.push({icon:'🏠',name:h.name,x:h.x,z:h.entryZ});
  for (const lot of parkingLots) L.push({ icon: '🅿️', name: lot.name, x: lot.x, z: lot.z });
  L.push({ icon: '🚗', name: 'Dream Motors', x: DEALER.x, z: DEALER.z }, { icon: '🔫', name: 'Dream Arms', x: P('arms').x, z: P('arms').z }, { icon: '🚓', name: 'Dream City PD', x: P('pd').x, z: P('pd').z }, { icon: '⚖️', name: 'Courthouse', x: P('court').x, z: P('court').z });
  if (myCar && !pl.car) L.push({ icon: '🚘', name: 'Your car', x: myCar.x, z: myCar.z, car: true });
  const open = DISTRICTS.filter((d) => turfOwner(d.id) !== myCrew()).sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0]; if (open) L.push({ icon: '🏴', name: 'Nearest turf', x: open.x, z: open.z });
  if (COINS.length) { const c = COINS.slice().sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0]; L.push({ icon: '🪙', name: 'Nearest coin', x: c.x, z: c.z }); }
  L.push({icon:'👥', ...VISIT_CHECKIN});
  L.push({ icon: '🌴', name: 'The beach', x: city.roadC(0) - 20, z: 0 });
  L.push(...eastDestinations);
  return L;
}
function setPin(x, z, label) { const s = gps.snap(x, z), local = s.d < 12 || parkContains(x, z); WP = { x: local ? x : s.x, z: local ? z : s.z, label: label || (parkContains(x, z) ? 'Dream City Sports Park' : gps.name(s)) }; gps.t = 0; toast(`GPS: ${WP.label}`, 1200); beep(990); }
function navTick(dt) {
  // priority: your own pin > challenge target > crime objective > crew under attack > court date
  const raid = G.alert(), court = SAVE.court ? ck.PLACES.find((p) => p.kind === 'court') : null;
  const goal = ck.custody() ? null : WP ? WP : target ? { x: target.x, z: target.z, label: CH ? CH.name : 'Target' } : ck.K.goal ? { x: ck.K.goal.x, z: ck.K.goal.z, label: 'Objective' } : raid ? raid : court ? { x: court.x, z: court.z, label: 'Court date · Courthouse' } : null;
  if (!goal) { gps.clear(); return null; }
  const pos = pl.car ? myCar : pl;
  if (goal === WP && parkContains(goal.x, goal.z) && Math.hypot(goal.x - pos.x, goal.z - pos.z) < 10) {
    toast(`You have arrived · ${WP.label}`, 2000); WP = null; gps.clear(); return null;
  }
  // standing at a lasting goal (defending your ring, an objective): no route, no markers to look through
  if (goal !== WP && Math.hypot(goal.x - (pl.car ? myCar.x : pl.x), goal.z - (pl.car ? myCar.z : pl.z)) < 12) { gps.clear(); return null; }
  gps.set(goal, goal.label);
  const nav = gps.update(dt, pos, pl.car ? Math.abs(myCar.speed) : 5.5, T);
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
  g.save(); g.translate(W / 2 - MAPV.cx * z, H / 2 - MAPV.cz * z); drawSportsMap(g, z); gps.drawRoute(g, z, 7); g.restore();
  // street names
  g.font = `700 ${Math.round(11 + z * 3)}px Poppins, sans-serif`; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.textAlign = 'center'; g.textBaseline = 'middle';
  city.roadsX.forEach((x, i) => { const sx = X(x), sy = H * 0.5 + ((i % 2) ? 90 : -90); if (sx < -20 || sx > W + 20) return; g.save(); g.translate(sx, sy); g.rotate(-Math.PI / 2); g.strokeText(gps.names.x[i], 0, 0); g.fillText(gps.names.x[i], 0, 0); g.restore(); });
  city.roadsZ.forEach((v, j) => { const sy = Y(v), sx = W * 0.5 + ((j % 2) ? 110 : -110); if (sy < -20 || sy > H + 20) return; g.strokeText(gps.names.z[j], sx, sy); g.fillText(gps.names.z[j], sx, sy); });
  if (z > 1.2) { g.font = `800 ${Math.round(9 + z * 3)}px Poppins, sans-serif`; for (const d of DISTRICTS) { const sx = X((d.L.x0 + d.L.x1) / 2), sy = Y((d.L.z0 + d.L.z1) / 2); if (sx < 0 || sx > W || sy < 0 || sy > H) continue; g.fillStyle = 'rgba(18,10,28,.75)'; g.fillText(d.name.toUpperCase(), sx, sy); } }
  // places
  const pois = [{ x: DEALER.x, z: DEALER.z, c: '#ffd60a', icon: '🚗', name: 'Dream Motors' }, ...ck.dots().filter((d) => d.icon)];
  pois.push(...eastDestinations.map((p) => ({ ...p, c: p.color })));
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
  const locked = personalPhoneLocked();
  $('hPhone').hidden = locked;
  if (PH.open && (PH.facility ? !facilityCallReady() : locked)) phToggle(false);
  if (locked && lobbyCalls.active && !lobbyCalls.active.facility) lobbyCalls.hangUp();
  if (locked) {
    $('lobbyCallNotice').hidden = true;
    if (PH.facility) $('phClock').textContent = nowStr();
    return;
  }
  PH.offerT -= dt; for (const o of PH.offers) o.ttl -= dt;
  if (PH.offers.some((o) => o.ttl <= 0)) { PH.offers = PH.offers.filter((o) => o.ttl > 0); phNote(null); }
  if (PH.offerT <= 0) { PH.offerT = 35 + Math.random() * 25; if (!CH && !ck.custody() && PH.offers.length < 2) { const g = GIGS[Math.floor(Math.random() * GIGS.length)], o = Object.assign({}, g, { id: Math.random().toString(36).slice(2, 8), ttl: 25 }); PH.offers.push(o); phNote(o); audio.blip(880, 1320, 0.12, 'sine', 0.06); audio.blip(1320, 1760, 0.12, 'sine', 0.05, 0.15); setTimeout(() => { if (PH.offers[0] === o) $('phNote').classList.remove('on'); }, 9000); } }
  PH.drawT = (PH.drawT || 0) - dt;
  if (PH.drawT > 0) return;
  if (PH.open && PH.app === 'map') {
    PH.drawT = .15;
    drawBigMap();
    paintMapCard();
    return;
  }
  PH.drawT = PH.open ? .5 : 1;
  if (PH.open && PH.app === 'corner') {
    $('phClock').textContent = nowStr();
    if (PH.cornerRevision !== cornerSales.revision()) phDraw();
    else cornerSales.refresh($('phScr'));
  } else if (PH.open && PH.app === 'network' && PH.networkOrders !== null) {
    $('phClock').textContent = nowStr();
    if (PH.networkOrders !== NET.ordersRevision() || PH.networkChallenge !== CH) phDraw();
    else {
      NET.refreshOrders($('phScr'));
      const line = $('phScr').querySelector('.cur small');
      if (line && line.textContent !== $('chLine').textContent) line.textContent = $('chLine').textContent;
    }
  } else if (PH.open && (PH.app === 'kicks' || PH.app === 'ops')) {
    $('phClock').textContent = nowStr();
    if (PH.app === 'ops' && PH.opsChallenge !== CH) phDraw();
    else {
      OPSYS.refresh($('phScr'));
      const line = $('phScr').querySelector('.cur small'), progress = $('chLine').textContent;
      if (line && line.textContent !== progress) line.textContent = progress;
    }
  } else if (PH.open && ['inventory', 'life', 'lift', 'supplies'].includes(PH.app)) {
    $('phClock').textContent = nowStr();
  } else phDraw();
}
$('hPhone').onclick = (e) => { e.stopPropagation(); if (state === 'play') phToggle(); };
$('lobbyCallNotice').onclick = () => { if (state === 'play') phApp('calls'); };
$('phHome').onclick = () => phApp('home'); $('phClose').onclick = () => phToggle(false);
$('crewInvitesOpen').onclick = () => { panel(null); phApp('crew'); };

/* ---------- MAIN MENU LOBBY: your character, crew and car on the street by Dream Lofts ---------- */
const lobby = new MenuLobby(scene, camera, {
  at: { x: HOMES[1].x, z: HOMES[1].z + 26 },
  makeActor: makePlayer,
  effects: !safeGraphics && !matchMedia('(prefers-reduced-motion: reduce)').matches,
});
function lobbyCast() {
  const cc = SAVE.crewCol;
  const mate = (k) => Object.assign({}, PED_LOOKS[k % PED_LOOKS.length], {
    top: k % 2 ? 'hoodie' : 'jacket', topCol: k % 2 ? '#222a32' : cc, topCol2: '#9fb4c6',
    cap: true, capCol: '#202528', capStyle: 'beanie', faceCovering: k % 2 ? 'Slate' : 'None', denimWash: true,
  });
  const g = ck.WEAPONS.find((w) => SAVE.guns2 && SAVE.guns2[w.id]);
  lobby.setCast({ look: SAVE.look }, [{ look: mate(1), aim: !!g, item: g ? ck.makeGun(g.id) : null }, { look: mate(2) }, { look: mate(3) }, { look: mate(0) }], makeCar(SAVE.car, SAVE.carCol[SAVE.car]));
  const turfN = Object.values(TURF).filter((t) => t.crew === myCrew()).length, guns = ck.WEAPONS.filter((w) => SAVE.guns2 && SAVE.guns2[w.id]).length;
  $('lbCard').innerHTML = `<div class="nm">${(SAVE.name || 'NEW PLAYER').toUpperCase()}</div><div class="sb" style="color:${SAVE.crewCol}">${SAVE.crew ? 'CREW · ' + SAVE.crew : 'Riding solo'}${SAVE.warrant ? ' · <span style="color:#ff6b6b">WARRANT</span>' : ''}</div>
    <div class="st"><div><b>$${SAVE.cash.toLocaleString()}</b>Dream Cash</div><div><b>${turfN}</b>Districts</div><div><b>${SAVE.cars.length}</b>Cars</div><div><b>${guns}</b>Guns</div></div>`;
  $('lbWho').textContent = SAVE.name ? `Back in as ${SAVE.name}${SAVE.crew ? ' · ' + SAVE.crew : ''}` : 'Pick a name and a crew';
  $('lbSound').textContent = audio.on ? '🔊 SOUND' : '🔇 SOUND';
}
lobbyTicker($('lbTick'), ['🏁 Street races: line up against 5 drivers, or invite the whole lobby. Winner takes $900.', '🔧 ZEV SPORTS by Dream Motors: engine, turbo, tires, NOS, full builds.', '🚨 Dream City PD: 3 stars and they start shooting.', '🔫 DREAM ARMS has 10 guns, from a 9mm to a rocket launcher.', '🚗 Big Mike has a full lot at Dream Motors.', '⚖️ Skip your court date and you get a warrant.', '📱 Your phone buzzes with jobs. Y to accept.', '🏴 Same crew name = same crew. Take the city together.', '🌴 Dream Rides: faster drive, bigger tip.']);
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
  ['ArrowLeft', 'Look left'], ['ArrowRight', 'Look right'], ['Space', 'Handbrake'], ['KeyC', 'Jump'],
  ['KeyE', 'Use: car in/out, talk, shop, LOOK at guns'], ['KeyR', 'Reload'], ['Tab', 'Phone'], ['KeyM', 'Menu'],
  ['KeyV', 'First person / cockpit camera'], ['ShiftLeft', 'Sprint'],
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
    inp.capture = (code) => { if (code === 'Escape') { keysView(); return; } if (/^Digit[0-9]$/.test(code)) { toast('1-9 and 0 pick items on the bar'); keysView(); return; }
      const other = ACTIONS.find(([d]) => d !== def && boundKey(d) === code); if (other) { SAVE.keys[other[0]] = boundKey(def); toast(`${keyName(code)} was on "${other[1]}" — swapped`, 1800); }
      SAVE.keys[def] = code; for (const k of Object.keys(SAVE.keys)) if (SAVE.keys[k] === k) delete SAVE.keys[k]; save(); applyKeys(); keysView(); }; }));
}
function paintHelpKeys() { const el = $('helpKeys'); if (el) el.textContent = `${keyName(boundKey('KeyW'))}${keyName(boundKey('KeyA'))}${keyName(boundKey('KeyS'))}${keyName(boundKey('KeyD'))} move · ${keyName(boundKey('KeyE'))} use · ${keyName(boundKey('KeyC'))} jump · ${keyName(boundKey('KeyR'))} reload · ${keyName(boundKey('Tab'))} phone · ${keyName(boundKey('KeyV'))} cockpit · ${keyName(boundKey('KeyM'))} menu`; }
{ const b = $('mCam'), paint = () => { b.textContent = 'CAMERA TURNS WITH YOU: ' + (SAVE.autoCam === false ? 'OFF' : 'ON'); }; b.onclick = () => { SAVE.autoCam = SAVE.autoCam === false; save(); paint(); }; paint(); }
{ const b = $('mCine'), paint = () => { b.textContent = 'CINEMATIC DRIVE CAMERA: ' + (SAVE.cinematicDrive === false ? 'OFF' : 'ON'); b.setAttribute('aria-pressed', String(SAVE.cinematicDrive !== false)); }; b.onclick = () => { SAVE.cinematicDrive = SAVE.cinematicDrive === false; driveCinematic.reset(); save(); paint(); }; paint(); }
$('mGfx').onclick = () => { const L = ['auto', 'ultra', 'high', 'medium', 'low', 'potato'], n = L[(L.indexOf(SAVE.gfx || 'auto') + 1) % L.length]; SAVE.gfx = n; selectGraphics(); save(); $('mGfx').textContent = 'GRAPHICS: ' + Q.label; };
setInterval(() => { const b = $('mGfx'); if (b) b.textContent = `GRAPHICS: ${Q.label} · ${Math.round(Q.fps)} FPS`; }, 1500);
$('mKeys').onclick = () => { BACK = 'menu'; keysView(); panel('keys'); };
$('lbKeys').onclick = () => { BACK = 'title'; keysView(); panel('keys'); };
$('kReset').onclick = () => { SAVE.keys = {}; save(); applyKeys(); keysView(); toast('Keys reset'); };
$('kDone').onclick = () => { inp.capture = null; const to = BACK; BACK = 'menu'; panel(to); };
applyKeys();
$('lbStyle').onclick = () => { openCreator(() => { save(); lobbyCast(); panel('title'); }); $('crTitle').textContent = 'YOUR CHARACTER'; $('crDone').textContent = 'SAVE'; };
$('lbCrew').onclick = () => { $('inName').value = SAVE.name || ''; $('inCrew').value = SAVE.crew || ''; panel('setup'); };
$('lbHelp').onclick = () => { BACK = 'title'; panel('help'); };
$('lbPacks').onclick = () => openPacks(); $('mPacks').onclick = () => openPacks();
$('lbSound').onclick = () => { audio.start(); audio.toggle(); lobbyCast(); };
$('bSetupBack').onclick = () => { commitProfile($('inName').value, $('inCrew').value); lobbyCast(); panel('title'); };

/* ---------- boot ---------- */
let last = performance.now();
// smooth frame loop: light budget before each render, eased frame time, bloom only while there is headroom
let dtS = 1 / 60, bloomOn = true, bloomRetry = 0, POST;
let lastDraw = 0, playFrames = 0, nextCheckpoint = 0;
let fpsFrames = 0, fpsElapsed = 0;
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  dtS = 1 / 60;
  fpsElapsed = fpsFrames = 0;
  mobileFrameBudget.reset();
  if (document.hidden) recordSessionPosition();
});
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || graphicsPaused || renderer.getContext().isContextLost()) {
    last = now;
    dtS = 1 / 60;
    return;
  }
  const fpsCap = Math.min(SAVE.fpsCap || 60, state !== 'play' || limitedGraphics() ? 30 : 60);
  if (rendered && !recoveringDraw && now - lastDraw < 1000 / fpsCap - 2) return;
  lastDraw = now;
  const raw = (now - last) / 1000;
  last = now;
  if (state === 'play') {
    if (playFrames > 3 && mobileFrameBudget.sample(raw * 1000)) selectGraphics();
    if (!limitedGraphics() && fpsCap === 60) Q.tick(raw);
    else if (raw > 0) {
      fpsFrames++;
      fpsElapsed += raw;
      if (fpsElapsed >= 1.5) {
        Q.fps = fpsFrames / fpsElapsed;
        fpsElapsed = fpsFrames = 0;
      }
    }
  }
  applyRenderBudget();
  const effectsAllowed = !limitedGraphics();
  dtS += (Math.min(.05, Math.max(0, raw)) - dtS) * .35;
  const dt = Math.abs(raw - dtS) > .03 ? Math.min(.05, raw) : dtS;
  try { update(dt); } catch (e) { console.error(e); }
  if (rendered && state === 'play' && now >= nextCheckpoint) {
    nextCheckpoint = now + 2000;
    recordSessionPosition();
  }
  try {
    LIGHTS.update();
    if (state === 'play' && ++playFrames > 45 && Q.level >= 2 && effectsAllowed) {
      const night = Math.min(1, LSKY.night);
      REFL.setLevel(.35 + .65 * (1 - night));
      REFLX.live = Q.level >= 3;
      REFLX.tick(dt, camera.position, night, [pl.car ? myCar.root : null, me.root]);
    }
    if (Q.fps < 50 && bloomOn && Q.level < 3) { bloomOn = false; bloomRetry = now + 20000; }
    else if (!bloomOn && now > bloomRetry && Q.fps > 57) bloomOn = true;
    const useBloom = state === 'play' && playFrames > 45 && !safeGraphics && Q.level >= 2 && bloomOn && effectsAllowed;
    if (useBloom && POST === undefined) {
      try { POST = renderer.capabilities.isWebGL2 ? createBloom(renderer, { samples: 0 }) : null; } catch { POST = null; }
    }
    if (useBloom && POST?.enabled) {
      try { POST.render(scene, camera, Math.min(1, LSKY.night)); }
      catch (e) { console.warn('bloom off', e); POST.enabled = false; renderer.setRenderTarget(null); renderer.render(scene, camera); }
    } else renderer.render(scene, camera);
    if (!rendered && !renderer.getContext().isContextLost()) {
      rendered = true;
      window.dctFinishStartup?.(commitProfile);
      resumeAfterGraphicsRestart();
    }
    if (recoveringDraw && !renderer.getContext().isContextLost()) {
      recoveringDraw = false;
      clearTimeout(contextRetry);
      $('graphicsRecovery').hidden = true;
    }
  } catch (e) {
    console.error(e);
    if (!rendered) window.dctBootFailure?.('The graphics could not start.');
    if (recoveringDraw) {
      recoveringDraw = false;
      graphicsPaused = true;
      offerGraphicsRestart();
    }
  }
}
// bloom on MEDIUM/HIGH graphics (phones start on LOW and keep the plain renderer unless they can handle more)
const LIGHTS = createLightBudget(scene, camera, { points: softwareGraphics ? 0 : lightStartup ? 1 : 2, spots: softwareGraphics ? 0 : 1 }); window.__LB = LIGHTS;
function commitProfile(name, crew) {
  SAVE.name = name.trim().slice(0, 16) || SAVE.name;
  SAVE.crew = crew.trim().toUpperCase().slice(0, 18);
  save();
}
function begin() {
  audio.start();
  const n = $('inName').value.trim().slice(0, 16), c = $('inCrew').value.trim().toUpperCase().slice(0, 18);
  if (!n) { $('inName').focus(); toast('Pick a name'); return; }
  commitProfile(n, c);
  if (!SAVE.made) { SAVE.made = true; save(); return openCreator(enterCity); }
  enterCity();
}
/* ---------- where you appear: inside your apartment if you rent one, otherwise at a business ---------- */
function myLease() { for (const home of HOMES) for (let k = home.units.length - 1; k >= 0; k--) { const u = home.units[k]; if (unitActive(u)) return { home, floor: u.floor, unit: u }; } return null; }
function businessSpawn() {
  const job = lifeData().job, list = [SPOTS.taco, SPOTS.maybe, SPOTS.bank].filter((P) => P && P.room);
  const P = job === 'delivery' && SPOTS.taco ? SPOTS.taco : list[Math.floor(Math.random() * list.length)];
  return { x: P.room.cx + (Math.random() * 4 - 2), z: P.room.fz - 3.5, y: 0, yaw: Math.PI, name: P.label || P.name };
}
// inside = straight into your suite (joining the game); outside = in front of your building (after the hospital)
function spawnPoint(inside) {
  const ls = myLease();
  if (ls) return inside ? { x: ls.unit.spawn.x, z: ls.unit.spawn.z, y: levelY(ls.floor), yaw: 0, name: 'your apartment (' + ls.unit.label + ')' } : { x: ls.home.x, z: ls.home.entryZ + 2.5, y: 0, yaw: 0, name: ls.home.name };
  return businessSpawn();
}
let firstEntry = true;
const sessionPositionKey = 'dct_session_position_v1', graphicsResumeKey = 'dct_graphics_resume_v1';
const resumeProfile = () => JSON.stringify([SAVE.name, SAVE.crew]);
function readSession(key) {
  try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
}
function writeSession(key, value) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch { return false; }
}
function outdoorResumePoint({ x, z, yaw }) {
  if (![x, z, yaw].every(Number.isFinite) || (Math.max(Math.abs(x), Math.abs(z)) >= city.SIZE / 2 && !parkContains(x, z))) return null;
  const y = city.groundAt(x, z);
  if (y > .9 || city.collide({ x, z }, .42, y).hit || inShop(x, z) ||
      ck.INTERIORS.some(room => room.inside(x, z)) || HOMES.some(home => inResidence(home, { x, z, y }))) return null;
  return { x, y, z, yaw, name: 'your last street position' };
}
function recordSessionPosition() {
  if (firstEntry) return;
  if (SAVE.custody || ck.custody() || ck.K.dead || prisonVisits.active) {
    writeSession(sessionPositionKey, null);
    return;
  }
  if (ck.indoors() || homeInside()) { writeSession(sessionPositionKey, null); return; }
  if (!pl.car && (!pl.ground || pl.y > 1.1)) return;
  const point = outdoorResumePoint(kicksStore.inside(pl) ? { ...KICKS_ADDRESS, yaw: Math.PI } : pl);
  if (point) writeSession(sessionPositionKey, { ...point, profile: resumeProfile(), at: Date.now() });
}
function readSessionPosition() {
  const previous = readSession(sessionPositionKey);
  if (!previous || previous.profile !== resumeProfile() || !Number.isFinite(previous.at) ||
      Date.now() - previous.at > 30 * 60000 || SAVE.custody) return null;
  return outdoorResumePoint(previous);
}
function offerGraphicsRestart() {
  $('graphicsRecoveryStatus').textContent = 'Resume in low graphics to get back into Dream City.';
  $('graphicsResume').hidden = false;
  $('graphicsResume').focus();
}
function restartGraphics() {
  if (restartingGraphics) return;
  clearTimeout(contextRetry);
  recordSessionPosition();
  if (!firstEntry) {
    try { save(); } catch { /* The street checkpoint may still be available. */ }
    writeSession(graphicsResumeKey, { profile: resumeProfile(), at: Date.now() });
  }
  restartingGraphics = true;
  const retry = new URL(location.href);
  retry.searchParams.set('safe', '1');
  location.replace(retry);
}
renderer.domElement.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  graphicsPaused = true;
  recoveringDraw = false;
  inp.k.clear();
  inp.btn = {};
  inp.st = {};
  inp.mv = inp.aim = inp.fs = null;
  inp.quick = 0;
  inp.fire = false;
  inp.takeLook();
  inp.drawSticks();
  document.exitPointerLock?.();
  recordSessionPosition();
  $('graphicsRecoveryStatus').textContent = 'Reconnecting graphics to your current session…';
  $('graphicsResume').hidden = true;
  $('graphicsRecovery').hidden = false;
  clearTimeout(contextRetry);
  contextRetry = setTimeout(offerGraphicsRestart, 3500);
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  if (!canRestoreGraphics) { offerGraphicsRestart(); return; }
  recoveredGraphics = true;
  selectGraphics();
  last = performance.now();
  recoveringDraw = true;
  graphicsPaused = false;
});
function resumeAfterGraphicsRestart() {
  const resume = readSession(graphicsResumeKey);
  if (!resume) return;
  writeSession(graphicsResumeKey, null);
  if (!safeGraphics || !firstEntry || state !== 'title' || !SAVE.made || !SAVE.name ||
      resume.profile !== resumeProfile() || !Number.isFinite(resume.at) || Date.now() - resume.at > 10 * 60000) return;
  enterCity();
  const startAudio = () => {
    removeEventListener('pointerdown', startAudio);
    removeEventListener('keydown', startAudio);
    audio.start();
  };
  addEventListener('pointerdown', startAudio);
  addEventListener('keydown', startAudio);
}
$('graphicsResume').onclick = () => restartGraphics();
function enterCity() {
  panel(null);
  if (firstEntry) {
    firstEntry = false;
    selectGraphics();
  }
  const sp = readSessionPosition() || spawnPoint(true);
  Object.assign(pl, { x: sp.x, z: sp.z, y: sp.y, vx: 0, vz: 0, vy: 0, yaw: sp.yaw, ground: true }); cam.yaw = sp.yaw;
  spawnMyCar(true);
  syncDrops();
  const equipped = ck.WEAPONS.findIndex(w => w.id === inventory.data().equipped && SAVE.guns2[w.id]);
  if (equipped >= 0) ck.pickWeapon(equipped);
  paintCash(); paintTurf(); netJoin(); toast(`Welcome to Dream City, ${SAVE.name} · you're at ${sp.name}`, 2600); cam.init = false; ck.start(); PH.offerT = 8; setTimeout(() => PROG.daily(), 1400);
}
$('bStart').onclick = () => { if (SAVE.name) { $('inName').value = SAVE.name; $('inCrew').value = SAVE.crew; } panel('setup'); };
$('bGo').onclick = begin;
document.querySelectorAll('.crewCol').forEach((b) => { b.style.background = b.dataset.c; b.onclick = () => { SAVE.crewCol = b.dataset.c; save(); document.querySelectorAll('.crewCol').forEach((x) => x.classList.toggle('on', x === b)); }; if (b.dataset.c === SAVE.crewCol) b.classList.add('on'); });
$('hMenu').onclick = () => { if (visitBlocksControls() || prisonVisits.pending) closePrisonVisit(); else panel('menu'); };
$('mResume').onclick = () => panel(null);
$('mStyle').onclick = () => openCreator(); $('mGarage').onclick = () => { garageView(); panel('garage'); }; $('mCrew').onclick = () => { crewView(); $('crewName').value = SAVE.crew; panel('crew'); };
$('mCh').onclick = () => panel('challenges'); $('mHelp').onclick = () => panel('help');
{ const r = $('radio'); const go = (e) => { e.preventDefault(); e.stopPropagation(); nextStation(); }; r.addEventListener('touchstart', go, { passive: false }); r.addEventListener('click', go); }
$('mSound').onclick = () => { audio.start(); $('mSound').textContent = 'CITY SOUND: ' + (audio.toggle() ? 'ON' : 'OFF'); };
$('mVoices').onclick = () => { $('mVoices').textContent = 'NPC VOICES: ' + (chatter.toggleVoices() ? 'ON' : 'OFF'); };
$('mSound').textContent = 'CITY SOUND: ' + (audio.on ? 'ON' : 'OFF'); $('mVoices').textContent = 'NPC VOICES: ' + (chatter.voices ? 'ON' : 'OFF');
document.querySelectorAll('.back2').forEach((b) => (b.onclick = () => { const to = BACK; BACK = 'menu'; panel(to); }));
$('crewSave').onclick = () => { SAVE.crew = $('crewName').value.trim().toUpperCase().slice(0, 18); save(); netLook(); crewView(); toast(SAVE.crew ? 'Crew: ' + SAVE.crew : 'Riding solo'); };
$('cRace').onclick = () => { panel(null); startRace(); }; $('cDel').onclick = () => { panel(null); startDelivery(); }; $('cHunt').onclick = () => { panel(null); startHunt(); }; $('cTurf').onclick = () => { panel(null); startTakeover(); }; $('cQuit').onclick = () => { clearCh(); panel(null); };
$('cPaved').onclick = () => { panel(null); startRace('paved'); };
$('cDirt').onclick = () => { panel(null); startRace('dirt'); };
$('cHoops').onclick = () => { panel(null); setPin(BASKETBALL.x - 9, BASKETBALL.z, BASKETBALL.name); };
$('tCar').onclick = () => onKey(ck.custody() && (furniture.seat || custodyFurniture()) ? 'KeyF' : 'KeyE');
$('tView').onclick = () => { if (!PH.open && state === 'play') toggleView(); };
for (const id of ['tGas', 'tBrake']) { const b = $(id), up = () => b.classList.remove('press');   // the pedal goes down under your thumb
  b.addEventListener('touchstart', () => b.classList.add('press'), { passive: true }); b.addEventListener('mousedown', () => b.classList.add('press'));
  for (const t of ['touchend', 'touchcancel', 'mouseup', 'mouseleave']) b.addEventListener(t, up); addEventListener('blur', up); }
inp.hold($('tGas'), 'gas'); inp.hold($('tBrake'), 'brake');
// DASH: the Laser Tag LOG OUT teleport-dash, on foot (Space / DASH button), 6 s cooldown
function dash() { if (passengerCar || furniture.seat || pl.dcd > 0 || PH.open || visitBlocksControls() || carTransition || occupiedHome()?.moving || ck.custody() || ck.K.dead || ck.stunned()) return; pl.dcd = 6; const mv = inp.move(), f = cam.forward(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw); let dx = f.x * -mv.y + rx * -mv.x, dz = f.z * -mv.y + rz * -mv.x; const m = Math.hypot(dx, dz); if (m < 0.2) { dx = Math.sin(pl.yaw); dz = Math.cos(pl.yaw); } else { dx /= m; dz /= m; }
  for (let k = 0; k < 16; k++) { const q = { x: pl.x + dx * 0.5, z: pl.z + dz * 0.5 }; city.collide(q, 0.4, pl.y); pl.x = q.x; pl.z = q.z; } beep(1400); toast('DASH', 500); }
useLocalCitySolids(city);
window.dctBootPhase = 'first frame';
paintCash(); paintTurf();
try {
  if (!safeGraphics) lobbyCast();
  else $('lbWho').textContent = SAVE.name ? `Back in as ${SAVE.name}` : 'Pick a name and a crew';
} catch (error) {
  // A failed cosmetic menu preview must not block gameplay.
  console.warn('Dream City menu preview:', error);
}
lobbyPeek();
requestAnimationFrame(frame);
addEventListener('pagehide', () => { recordSessionPosition(); if (ch) try { ch.untrack(); } catch (e) {} });
window.DCT = { get minimapWork() { return { scanned: mapFootprints.scanned, drawn: mapCity.solids.length, total: city.solids.length }; }, prisonVisits, VISIT_CHECKIN, facilityStations, get frameBudget() { return mobileFrameBudget?.state ?? null; }, activeParking, OPSYS, FIT, MIS, HOSP, startMission, roofOver, homeInside, inShop, PEOPLE_ALL: PEOPLE, grantPack, PACKS_P2W, openPacks, get me() { return me; }, clearCh, leaveCar, SHOP_SPOTS, MUG, mugSpawn, getHigh, HIGH, REFL, REFLX, spawnMyCar, board: () => startBoard(myCar), startRace, raceJoin, raceMsg, zevPanel, applyTune, get ZEV() { return ZEV; }, tacoMess, startClean, PVP, pvpTargets, pvpHit, OTHERS, get meId() { return meId; },  LSKY, NET, startTacoShift, get CH() { return CH; }, SCAPE, audio, SPOTS, HOMES, get cockpit() { return cockpit; }, get carTransition() { return carTransition; }, get myCar() { return myCar; }, PARKED, enterExit, TRAFFIC, Q, MERGED, renderer, scene, camera, inp, gps, setPin, ck, PH, phToggle, phApp, acceptOffer, CONTACTS, startTaxi, SELLERS, audio, chatter, PEDS, onKey,  SAVE, pl, city, startRace, startDelivery, startHunt, startTakeover, enterExit, get CH() { return CH; }, get car() { return myCar; }, inp, OTHERS, TURF, claim, begin, panel, update, DISTRICTS, cam };
window.DCT.sports = { TRACKS, BASKETBALL, basketball, sportsPark, get destinations() { return sportsDestinations; } };
window.DCT.kicksStore = kicksStore;
window.__dct = { get me() { return me; }, cam, camera, pl, ck, get traffic() { return TRAFFIC; }, sky: LSKY, get SIG() { return SIG; }, get G() { return G; }, netMsg: (m) => netMsg(m), TURF, DISTRICTS, claim, myCrew };

/* ---------- the site owner: the law only comes after them for killing a cop, plus one-time cash gifts.
   Only the server can say who the owner is: zev_shoutout_mark() refuses everyone who isn't in zev_admins, and an all-zero id changes nothing. ---------- */
const OWNER_GIFTS = { 'owner-2026-12-07': 10000 };
(async () => {
  const me0 = () => { try { const s = JSON.parse(localStorage.getItem('ps_auth') || 'null'), c = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return c.email && !c.is_anonymous ? { s, id: c.sub } : null; } catch (e) { return null; } };
  const apply = () => {
    ck.forgive(); SAVE.gifts = SAVE.gifts || {}; let got = 0;
    for (const [k, amt] of Object.entries(OWNER_GIFTS)) if (!SAVE.gifts[k]) { SAVE.gifts[k] = Date.now(); got += amt; }
    if (got) PROG.credit(got);
    toast(`👑 Owner mode${got ? ` · ${money(got)} added` : ''} · cops only care if you kill one`, 4500);
  };
  let asked = '';
  const look = async () => {
    const m = me0(); if (OWNER.on && (!m || m.id !== OWNER.id)) { OWNER.on = false; asked = ''; }   // signed out or switched account
    if (!m || asked === m.id || m.s.expires_at < Date.now() / 1000 + 5) return;                     // the store renews an expired sign-in; try again later
    try {
      const r = await fetch('https://gfxtobocpqagikouxqmp.supabase.co/rest/v1/rpc/zev_shoutout_mark', { method: 'POST', headers: { apikey: 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev', Authorization: 'Bearer ' + m.s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: '00000000-0000-0000-0000-000000000000', p_status: 'waiting' }) });
      if (r.status >= 500 || r.status === 429) return; asked = m.id;
      if (r.ok) { OWNER.on = true; OWNER.id = m.id; apply(); }
    } catch (e) {}
  };
  look(); setInterval(look, 5000);
})();

/* ---------- one-time gift links: ?gift=<code>. Only the SHA-256 of each code lives here; each pays once per save ---------- */
const GIFTS = { '599925688e345be3fea81c13e6b944392b9b9ebe58ad8573eb195b67f4b846a8': 10000 };
(async () => { try {
  const q = new URLSearchParams(location.search), code = q.get('gift'); if (!code || !crypto.subtle) return;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)), hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  q.delete('gift'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  const amt = GIFTS[hex]; SAVE.gifts = SAVE.gifts || {};
  if (!amt) { toast('That gift link is not valid'); return; }
  if (SAVE.gifts[hex]) { toast('Gift already claimed on this device'); return; }
  SAVE.gifts[hex] = Date.now(); PROG.credit(amt);   // a gift is not earnings: no goal/XP credit
  toast(`🎁 Gift received: ${money(amt)} added to your cash`, 4000); beep(880);
} catch (e) {} })();
