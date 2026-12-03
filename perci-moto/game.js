/* Perci Shorti Kids: Dirt Bike Crew (Zev DOD) — open-city 3D version (website, three.js).
   A blocky city to ride anywhere: neighborhood (Perci's house + garage), downtown (pizza shop, post office,
   hardware store), MX dirt park, the hills (Grandma's house). Races and jobs start from glowing pads.
   Riders: Trex, Revi, Tunka or your own. Rides: mini bike, dirt bikes, ATVs. Save: localStorage moto_save_v1.
   Crew rooms (friends riding together + voice) live in crew.js. */
import * as THREE from './vendor/three.module.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const fmt = (n) => Math.floor(n).toLocaleString('en-US');
const wrapA = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const PI = Math.PI;

/* ================= SAVE + DATA ================= */
const SAVE_KEY = 'moto_save_v1';
const PAINT0 = { body: '#ff2a3a', accent: '#14092a', design: 'stripes', rims: '#c8ccd4', num: '7' };
const LV0 = { engine: 0, tires: 0, susp: 0, nitro: 0, air: 0 };
const DEF = { money: 200, rider: 'trex', custom: null, veh: 'mini', vehs: { mini: { lv: { ...LV0 }, paint: { ...PAINT0 } } }, designs: ['solid', 'stripes'], best: {}, unlocked: 1, snd: 1, gear: 'auto' };
const S = (() => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.vehs) return Object.assign(JSON.parse(JSON.stringify(DEF)), s); } catch (e) {} return JSON.parse(JSON.stringify(DEF)); })();
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
function addMoney(n) { S.money = Math.max(0, Math.round(S.money + n)); save(); paintCash(); }
function paintCash() { for (const id of ['tCash', 'cCash', 'gCash']) { const el = $(id); if (el) el.innerHTML = '$' + fmt(S.money) + ' <small>BIKE BUCKS</small>'; } }

// top = m/s, accel = m/s², turn = rad/s, flip = air spin strength
const VEH = {
  mini:  { name: 'MINI BIKE',    kind: 'mini', price: 0,    desc: 'Little wheels, big attitude.',          top: 20, accel: 12,  turn: 2.5, flip: 6.0, tier: 1 },
  trail: { name: 'TRAIL 125',    kind: 'dirt', price: 1200, desc: 'A real dirt bike. Faster, floatier.',    top: 25, accel: 15, turn: 2.35, flip: 6.5, tier: 1.3 },
  quad:  { name: 'QUAD 90',      kind: 'atv',  price: 1500, desc: 'Fat tires. Super stable, hard to flip.', top: 22, accel: 15, turn: 2.0, flip: 3.6, tier: 1.3 },
  moto:  { name: 'MOTO 250',     kind: 'dirt', price: 3000, desc: 'Race bike. Big power, big air.',         top: 30, accel: 18, turn: 2.3, flip: 7.0, tier: 1.6 },
  beast: { name: 'BEAST ATV',    kind: 'atv',  price: 4200, desc: 'The monster quad. Climbs anything.',     top: 27, accel: 19, turn: 2.0, flip: 4.0, tier: 1.7 },
  neon:  { name: 'NEON CYBER-X', kind: 'dirt', price: 6500, desc: 'Glowing cyborg bike. Built different.',  top: 36, accel: 22, turn: 2.4, flip: 8.0, tier: 2, neon: true },
};
const VORDER = ['mini', 'trail', 'quad', 'moto', 'beast', 'neon'];
const UPG = [['engine', 'ENGINE', 'More power + top speed'], ['tires', 'TIRES', 'Sharper turns, better climbing'], ['susp', 'SUSPENSION', 'Softer landings'], ['nitro', 'NITRO', 'Boost button (longer each level)'], ['air', 'AIR CONTROL', 'Flip faster']];
const UPCOST = [150, 320, 600, 1000, 1600];
const upCost = (vid, lv) => Math.round(UPCOST[lv] * VEH[vid].tier / 10) * 10;
function vehStats(vid) {
  const v = VEH[vid], lv = (S.vehs[vid] && S.vehs[vid].lv) || LV0;
  const pm = partMods(S.vehs[vid]);
  return { ...v, top: v.top * (1 + 0.1 * lv.engine) * pm.top, accel: v.accel * (1 + 0.12 * lv.engine) * pm.accel, turn: v.turn * (1 + 0.05 * lv.tires) * pm.turn, climb: 1 + 0.12 * lv.tires, flip: v.flip * (1 + 0.12 * lv.air), soft: (1 + 0.25 * lv.susp) * pm.soft, brake: pm.brake, nitro: lv.nitro ? 1 + lv.nitro * 0.8 : 0 };
}
/* ================= v16: PARTS, ENGINE STAGES, WEAR + REPAIRS ================= */
const PARTS = {
  intake:  { name: 'PERFORMANCE AIR FILTER', price: 150, grp: 'ENGINE', top: 1.03, accel: 1.04, desc: '+3% top speed, +4% acceleration' },
  exhaust: { name: 'RACE PIPE + SILENCER', price: 300, grp: 'ENGINE', top: 1.04, accel: 1.06, desc: '+4% top speed, +6% acceleration' },
  carb:    { name: 'BIG CARBURETOR', price: 450, grp: 'ENGINE', top: 1.05, accel: 1.08, desc: '+5% top speed, +8% acceleration' },
  cam:     { name: 'RACE CAMSHAFT', price: 600, grp: 'ENGINE', top: 1.06, accel: 1.05, desc: '+6% top speed, +5% acceleration' },
  bigbore: { name: 'BIG BORE KIT', price: 900, grp: 'ENGINE', top: 1.08, accel: 1.12, desc: '+8% top speed, +12% acceleration' },
  turbo:   { name: 'MINI TURBO', price: 1500, grp: 'ENGINE', top: 1.1, accel: 1.15, desc: '+10% top speed, +15% acceleration' },
  chain:   { name: 'RACE CHAIN + SPROCKETS', price: 250, grp: 'DRIVETRAIN', top: 0.98, accel: 1.08, desc: '+8% acceleration, -2% top speed' },
  rtires:  { name: 'RACE KNOBBY TIRES', price: 350, grp: 'HANDLING', turn: 1.12, desc: '+12% grip in turns' },
  shocks:  { name: 'PRO SHOCKS', price: 400, grp: 'HANDLING', soft: 1.3, desc: 'Softer, safer landings' },
  brakes:  { name: 'BIG BRAKES', price: 200, grp: 'HANDLING', brake: 1.25, desc: 'Stop 25% harder' },
};
const STAGES = [{ name: 'STOCK ENGINE', price: 0, top: 1, accel: 1 }, { name: 'STAGE 1 ENGINE', price: 800, top: 1.1, accel: 1.1 }, { name: 'STAGE 2 ENGINE', price: 2000, top: 1.2, accel: 1.22 }, { name: 'RACE ENGINE', price: 4000, top: 1.32, accel: 1.35 }];
function partMods(sv) {
  const m = { top: 1, accel: 1, turn: 1, soft: 1, brake: 1 }; const st = STAGES[(sv && sv.stage) | 0] || STAGES[0]; m.top *= st.top; m.accel *= st.accel;
  for (const id in (sv && sv.parts) || {}) { const p = PARTS[id]; if (!p) continue; for (const k of ['top', 'accel', 'turn', 'soft', 'brake']) if (p[k]) m[k] *= p[k]; }
  const cond = sv && sv.cond != null ? sv.cond : 100, wear = cond >= 60 ? 1 : 0.75 + 0.25 * cond / 60; m.top *= wear; m.accel *= wear;
  return m;
}
const condOf = (vid = S.veh) => { const sv = S.vehs[vid]; return sv && sv.cond != null ? sv.cond : 100; };
function wear(n) { const sv = S.vehs[S.veh]; if (!sv) return; const before = condOf(); sv.cond = Math.max(0, before - n); save(); stats = vehStats(S.veh); if (before >= 60 && sv.cond < 60) setTimeout(() => popTxt('YOUR RIDE NEEDS A REPAIR · ZEV SPORTS'), 900); }

const DESIGNS = [['solid', 'SOLID', 0], ['stripes', 'STRIPES', 0], ['flames', 'FLAMES', 250], ['checker', 'CHECKER', 200], ['camo', 'CAMO', 200], ['lightning', 'LIGHTNING', 300], ['dino', 'DINO', 300], ['galaxy', 'GALAXY', 500], ['zev', 'ZEV DOD', 400]];
const PAL = ['#ff2a3a', '#ff8a1e', '#ffd60a', '#7cff6b', '#1aa88a', '#00e6ff', '#2a6ad6', '#7a3ae0', '#ff78c8', '#ffffff', '#8a8e98', '#121216'];
const RIDERS = {
  trex:  { name: 'TREX',  blurb: 'Cyborg kid. Built different.', img: 'trex.png', skin: '#7a4a2c', hair: 'afro', hairCol: '#1a1210', eye: '#ff2a3a', shirt: '#121216', shirtStyle: 'tee', trim: '#ff2a3a', pants: '#1a1a20', pantsStyle: 'cargo', shoes: '#202028', armsRobot: 1, legsRobot: 0, helmet: '#141418', helmetTrim: '#ff2a3a' },
  revi:  { name: 'REVI',  blurb: "Hey there, friend. You've got this.", img: 'revi.png', skin: '#9a5c36', hair: 'braids', hairCol: '#2a1a12', eye: '#ff2a3a', shirt: '#c01e28', shirtStyle: 'tee', trim: '#ffffff', pants: '#3a3a40', pantsStyle: 'jogger', shoes: '#f4f4f4', armsRobot: 1, legsRobot: 0, helmet: '#c01e28', helmetTrim: '#ffffff' },
  tunka: { name: 'TUNKA', blurb: 'Puffer jacket, dino shorts, robot legs.', img: 'tunka.png', skin: '#8a5230', hair: 'twists', hairCol: '#2a1a12', eye: '#ff2a3a', shirt: '#b8782e', shirtStyle: 'puffer', trim: '#ff2a3a', pants: '#c8ccd2', pantsStyle: 'dino', shoes: '#3a3a44', armsRobot: 0, legsRobot: 1, helmet: '#b8782e', helmetTrim: '#ff2a3a' },
};
const CUSTOM0 = { name: 'ME', body: 'male', skin: '#9a5c36', hair: 'puffs', hairCol: '#1a1210', eye: '', shirt: '#2a6ad6', shirtStyle: 'jersey', trim: '#ffd60a', pants: '#121216', pantsStyle: 'jogger', shoes: '#ffffff', armsRobot: 0, legsRobot: 0, helmet: '#ffd60a', helmetTrim: '#121216' };
const rider = () => (S.rider === 'custom' && S.custom ? S.custom : RIDERS[S.rider] || RIDERS.trex);

/* ================= AUDIO ================= */
let AC = null, eng = null;
function audio() {
  if (!S.snd) return null;
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AC.state !== 'running') AC.resume().catch(() => {});
  if (!eng) { const o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(AC.destination); o.start(); o2.start(); eng = { o, o2, f, g }; }
  return AC;
}
function blip(freq, dur, type = 'square', vol = 0.08, slide = 0) { const a = audio(); if (!a) return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02); }
const SFX = {
  coin: () => { blip(988, 0.08, 'square', 0.05); setTimeout(() => blip(1319, 0.12, 'square', 0.05), 70); },
  land: () => blip(90, 0.18, 'sine', 0.2, -40), crash: () => { blip(160, 0.4, 'sawtooth', 0.1, -120); blip(70, 0.5, 'sine', 0.2, -30); },
  flip: () => { blip(523, 0.1); setTimeout(() => blip(784, 0.1), 90); setTimeout(() => blip(1046, 0.16), 180); },
  go: () => blip(880, 0.4, 'square', 0.08), beep: () => blip(440, 0.15, 'square', 0.07), ring: () => blip(1200, 0.12, 'triangle', 0.08),
  buy: () => { blip(660, 0.08); setTimeout(() => blip(990, 0.14), 80); }, nitro: () => blip(200, 0.5, 'sawtooth', 0.05, 600), hop: () => blip(300, 0.12, 'triangle', 0.08, 200),
};
function engineSound(on, speed, thr) { if (!eng || !AC) return; const t = AC.currentTime; eng.g.gain.setTargetAtTime(on && S.snd ? 0.03 + thr * 0.03 : 0, t, 0.08); const f = 55 + (window.P_RPM || 0) * 130 + thr * 30; eng.o.frequency.setTargetAtTime(f, t, 0.06); eng.o2.frequency.setTargetAtTime(f, t, 0.06); eng.f.frequency.setTargetAtTime(500 + thr * 900 + (window.P_RPM || 0) * 700, t, 0.1); }

/* ================= RENDERER ================= */
const cv = $('cv');
const mobile = /iPhone|iPad|Android/i.test(navigator.userAgent) || matchMedia('(pointer:coarse)').matches;
document.body.classList.toggle('touch', mobile);   // computers play with keyboard / controller; touch buttons only on touch screens
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !mobile || devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
let perf = { n: 0, t: 0, step: 0 };   // auto-lighten if a phone can't keep up
const scene = new THREE.Scene();
const GFX = localStorage.getItem('moto_gfx') || 'high', HI = GFX === 'high';
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.outputColorSpace = THREE.SRGBColorSpace;
if (HI) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
scene.background = new THREE.Color('#c9cfd6'); scene.fog = new THREE.Fog('#cdd0cf', 200, 700);
// golden-hour sky dome: purple up top, pink, then orange at the horizon, with a glowing sun
const SUN_DIR = new THREE.Vector3(-0.62, 0.2, -0.77).normalize(), LIGHT_DIR = new THREE.Vector3(-0.55, 0.62, -0.56).normalize();
const SKYU = { sunDir: { value: SUN_DIR }, moonDir: { value: new THREE.Vector3(0.5, 0.5, 0.5).normalize() }, cTop: { value: new THREE.Color(0.13, 0.33, 0.68) }, cMid: { value: new THREE.Color(0.42, 0.62, 0.86) }, cHor: { value: new THREE.Color(0.93, 0.84, 0.72) }, cLow: { value: new THREE.Color(0.55, 0.53, 0.5) }, night: { value: 0 }, day: { value: 1 } };
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SKYU,
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader: `uniform vec3 sunDir; uniform vec3 moonDir; uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cHor; uniform vec3 cLow; uniform float night; uniform float day; varying vec3 vD;
    float hh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    void main(){ float h = vD.y; vec3 top = cTop, mid = cMid, hor = cHor, low = cLow;
      vec3 c = h > 0.0 ? mix(hor, mix(mid, top, smoothstep(0.18, 0.75, h)), smoothstep(0.0, 0.2, h)) : mix(hor, low, smoothstep(0.0, -0.25, h));
      float s = max(dot(vD, sunDir), 0.0), up = smoothstep(-0.12, 0.05, sunDir.y); c += (vec3(1.0,0.7,0.4) * pow(s, 5.0) * 0.45 + vec3(1.0,0.85,0.6) * pow(s, 80.0) * 0.9 + vec3(1.0,0.97,0.9) * smoothstep(0.9985, 0.9992, s) * 5.0) * up;
      vec3 sp = floor(vD * 420.0); float st = step(0.9975, hh(sp)) * (0.5 + 0.5 * hh(sp + 3.1)); c += vec3(0.85, 0.9, 1.0) * st * night * smoothstep(0.02, 0.25, h);
      float mn = max(dot(vD, moonDir), 0.0); c += vec3(0.85, 0.9, 1.0) * (smoothstep(0.9993, 0.9996, mn) * 1.6 + pow(mn, 60.0) * 0.25) * night * step(0.0, moonDir.y);
      vec2 q = vD.xz / max(h, 0.06) * 1.6; float cl = sin(q.x * 1.3 + sin(q.y * 0.7) * 2.0) * sin(q.y * 1.1 + sin(q.x * 0.5) * 1.7) + 0.5 * sin(q.x * 3.1 - q.y * 2.3);
      c = mix(c, mix(vec3(0.16, 0.18, 0.26), vec3(1.0,0.97,0.93) + vec3(0.2,0.1,0.0) * pow(s, 4.0), day), smoothstep(0.55, 1.2, cl) * smoothstep(0.03, 0.15, h) * (0.35 + 0.4 * day));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat); skyDome.renderOrder = -1; scene.add(skyDome);
if (HI) { const ps = new THREE.Scene(); ps.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat)); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(ps, 0.02).texture; scene.environmentIntensity = 0.6; }
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 900);
const hemi = new THREE.HemisphereLight('#d8e6ff', '#5a4c3c', 0.95); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe6c8', 3.3); sun.position.copy(LIGHT_DIR).multiplyScalar(200); scene.add(sun); scene.add(sun.target);
if (HI) { sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -48; sc.right = sc.top = 48; sc.near = 10; sc.far = 400; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; }
function followSun(x, y, z) { if (playerLamp && model) { playerLamp.position.set(P.x + Math.cos(P.yaw) * 1.2, P.y + 1.4, P.z - Math.sin(P.yaw) * 1.2); playerLamp.target.position.set(P.x + Math.cos(P.yaw) * 14, P.y, P.z - Math.sin(P.yaw) * 14); } sun.position.set(x + LIGHT_DIR.x * 200, y + LIGHT_DIR.y * 200, z + LIGHT_DIR.z * 200); sun.target.position.set(x, y, z); }
// soft glow sprites (fake bloom) for the sun, street lights and neon
const GLOWT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t; })();
function glow(color, size, opacity = 0.9) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOWT, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.set(size, size, 1); return s; }
const sunGlow = glow('#fff0d8', 160, 0.35); scene.add(sunGlow);
/* ---------- real-time day + night: the sky follows the clock on your device (try ?hour=13.5 to preview) ---------- */
const HOME = { name: 'OMAHA', lat: 41.26, lon: -95.94 };
const LAMPS = [], POOLS = [], NIGHTU = { value: 0 }, SNOWU = { value: 0 }; let POOLMAT = null, CLOUDMAT = null, playerLamp = null, dnT = 99;
const SKYPAL = { day: ['#2154ad', '#6b9edb', '#eed6b8', '#8c8780'], dusk: ['#2a2a6a', '#b0587a', '#ff9a5a', '#5a4048'], night: ['#03050f', '#0a1230', '#18233f', '#07080e'] };
const _ca = new THREE.Color(), _cb = new THREE.Color();
// sunrise / sunset for today's date in OMAHA, NEBRASKA (41.26 N, 95.94 W), in the device's local time
function sunTimes(d) {
  const n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), lat = HOME.lat * PI / 180, lon = HOME.lon, decl = 23.44 * PI / 180 * Math.sin(2 * PI * (284 + n) / 365);
  const B = 2 * PI * (n - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), mer = -d.getTimezoneOffset() / 4;
  const noon = 12 - (lon - mer) * 4 / 60 - eot / 60, H0 = Math.acos(clamp(-Math.tan(lat) * Math.tan(decl) - 0.0145, -1, 1)) * 180 / PI / 15;
  return { rise: noon - H0, set: noon + H0, peak: (PI / 2 - lat + decl) };
}
/* ---------- live weather for Omaha (Open-Meteo, free, no key). Refreshes every 15 min; ?wx=rain|snow|storm|fog|cloudy|clear to preview ---------- */
const WX = { kind: 'clear', cloud: 0, temp: null, wind: 0, snowGround: 0, code: 0, flash: 0, nextBolt: 8 };
function wxKind(c) { return c >= 95 ? 'storm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? 'rain' : c === 45 || c === 48 ? 'fog' : c >= 2 ? 'cloudy' : 'clear'; }
async function fetchWeather() {
  const q = /[?&]wx=(\w+)/.exec(location.search);
  if (q) { Object.assign(WX, { kind: q[1], cloud: q[1] === 'clear' ? 0.1 : q[1] === 'cloudy' ? 0.85 : 1, temp: q[1] === 'snow' ? 24 : 46, wind: 12, snowGround: q[1] === 'snow' ? 0.05 : 0 }); return; }
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${HOME.lat}&longitude=${HOME.lon}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,snow_depth&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto`, { cache: 'no-store' });
    const c = (await r.json()).current; WX.code = c.weather_code; WX.kind = wxKind(c.weather_code); WX.cloud = (c.cloud_cover || 0) / 100; WX.temp = Math.round(c.temperature_2m); WX.wind = c.wind_speed_10m || 0; WX.snowGround = c.snow_depth || 0;
  } catch (e) { /* offline: keep the last weather */ }
}
fetchWeather(); setInterval(fetchWeather, 15 * 60e3);
const WXP = (() => {   // rain streaks / snowflakes that follow the camera
  const N = mobile ? 1400 : 2600, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) pos[i] = (Math.random() - 0.5) * 60; g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = 16; c.height = 64; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(200,220,255,0)'); gr.addColorStop(1, 'rgba(200,220,255,0.9)'); x.fillStyle = gr; x.fillRect(6, 0, 4, 64);
  const rainTex = new THREE.CanvasTexture(c), m = new THREE.PointsMaterial({ size: 0.5, map: GLOWT, transparent: true, depthWrite: false, opacity: 0.9, color: '#ffffff' }), pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false; scene.add(pts);
  return { pts, m, pos, N, rainTex };
})();
function updateWeatherFx(dt) {
  const k = WX.kind, wet = k === 'rain' || k === 'storm', snow = k === 'snow';
  WXP.pts.visible = wet || snow; if (!WXP.pts.visible) return;
  WXP.m.map = wet ? WXP.rainTex : GLOWT; WXP.m.size = wet ? 0.45 : 0.32; WXP.m.color.set(wet ? '#b8c8e8' : '#ffffff'); WXP.m.opacity = wet ? 0.55 : 0.9;
  const p = WXP.pos, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, fall = wet ? 26 : 2.4, drift = (WX.wind || 5) * 0.08;
  for (let i = 0; i < WXP.N; i++) {
    let x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    y -= fall * dt; x += drift * dt * (snow ? 1 + Math.sin(y + i) * 0.6 : 1); if (snow) z += Math.cos(y * 0.7 + i) * 0.4 * dt;
    if (y < cy - 12 || Math.abs(x - cx) > 30 || Math.abs(z - cz) > 30) { x = cx + (Math.random() - 0.5) * 60; z = cz + (Math.random() - 0.5) * 60; y = cy - 10 + Math.random() * 26; }
    p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
  }
  WXP.pts.geometry.attributes.position.needsUpdate = true;
  if (k === 'storm') { WX.nextBolt -= dt; if (WX.nextBolt <= 0) { WX.flash = 0.35; WX.nextBolt = 6 + Math.random() * 12; setTimeout(() => SFX.crash && blip(50, 1.2, 'sine', 0.25, -20), 600 + Math.random() * 900); } }
  if (WX.flash > 0) { WX.flash -= dt; hemi.intensity = WX.hemiBase + Math.max(0, WX.flash) * 6; } else if (WX.hemiBase != null) hemi.intensity = WX.hemiBase;
}
function clockHour() { const q = /[?&]hour=([\d.]+)/.exec(location.search); if (q) return +q[1] % 24; const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }
function dayNight() {
  const h = clockHour(), { rise, set, peak } = sunTimes(new Date());
  let alt, az;
  if (h >= rise && h <= set) { const f = (h - rise) / (set - rise); alt = Math.sin(f * PI) * peak; az = f * PI; }
  else { const n = ((h - set + 24) % 24) / (24 - (set - rise)); alt = -Math.sin(n * PI) * 0.62; az = PI + n * PI; }
  const sd = new THREE.Vector3(Math.cos(az), Math.sin(alt), -Math.sin(az) * 0.55 - 0.35).normalize(); SKYU.sunDir.value.copy(sd); SUN_DIR.copy(sd);
  const md = new THREE.Vector3(-sd.x, Math.max(0.25, -sd.y), -sd.z).normalize(); SKYU.moonDir.value.copy(md);
  const dayF = clamp((sd.y + 0.06) / 0.28, 0, 1), duskF = clamp(1 - Math.abs(sd.y) / 0.2, 0, 1), nightF = 1 - dayF;
  for (let i = 0; i < 4; i++) { _ca.set(SKYPAL.night[i]).lerp(_cb.set(SKYPAL.day[i]), dayF); _ca.lerp(_cb.set(SKYPAL.dusk[i]), duskF * 0.75); [SKYU.cTop, SKYU.cMid, SKYU.cHor, SKYU.cLow][i].value.copy(_ca); }
  const cl = Math.max(WX.cloud * 0.75, WX.kind === 'clear' ? 0 : WX.kind === 'cloudy' ? 0.55 : 0.85), grey = _cb.set(nightF > 0.5 ? '#14171f' : '#9aa0a8');
  for (const u of [SKYU.cTop, SKYU.cMid, SKYU.cHor, SKYU.cLow]) u.value.lerp(grey, cl * 0.85);
  SKYU.night.value = nightF * (1 - cl * 0.9); SKYU.day.value = dayF; NIGHTU.value = nightF; SNOWU.value = WX.kind === 'snow' || WX.snowGround > 0.01 ? 0.85 : 0;
  scene.background.copy(SKYU.cHor.value); scene.fog.color.copy(SKYU.cHor.value).lerp(_cb.set('#05070d'), nightF * 0.3); scene.fog.near = WX.kind === 'fog' ? 20 : WX.kind === 'snow' || WX.kind === 'storm' ? 60 : WX.kind === 'rain' ? 90 : 200; scene.fog.far = WX.kind === 'fog' ? 170 : WX.kind === 'snow' ? 330 : WX.kind === 'rain' || WX.kind === 'storm' ? 420 : 700;
  hemi.intensity = 0.28 + 0.67 * dayF; hemi.color.set(dayF > 0.5 ? '#d8e6ff' : '#6a7ab0'); hemi.groundColor.set(dayF > 0.5 ? '#5a4c3c' : '#1a1820');
  const lightDir = sd.y > 0 ? sd : md; LIGHT_DIR.copy(new THREE.Vector3(lightDir.x, Math.max(0.25, lightDir.y), lightDir.z).normalize());
  sun.intensity = (sd.y > 0 ? 0.6 + 2.7 * dayF : 0.45) * (1 - 0.65 * cl); hemi.intensity *= 1 - 0.15 * cl; WX.hemiBase = hemi.intensity; sun.color.set(sd.y > 0 ? (duskF > 0.5 ? '#ffb070' : '#ffe6c8') : '#9ab0ff');
  if (HI) scene.environmentIntensity = 0.12 + 0.48 * dayF;
  sunGlow.material.opacity = 0.35 * clamp(sd.y * 6 + 0.3, 0, 1) * (1 - cl);
  for (const l of LAMPS) { l.material.opacity = 0.2 + 0.75 * nightF; l.scale.setScalar(3.2 + 2.4 * nightF); }
  if (POOLMAT) POOLMAT.opacity = 0.55 * nightF;
  if (CLOUDMAT) CLOUDMAT.emissive.set(nightF > 0.5 ? '#1a1e2a' : '#8a8a90'), CLOUDMAT.color.set(nightF > 0.5 ? '#3a4058' : '#ffffff');
  renderer.toneMappingExposure = 0.92 + 0.18 * nightF;
  if (!playerLamp) { playerLamp = new THREE.SpotLight('#fff2d6', 0, 40, 0.5, 0.6, 1.2); scene.add(playerLamp, playerLamp.target); }
  playerLamp.intensity = nightF > 0.3 ? 60 * nightF : 0;
  const ck = $('clock'); if (ck) { const d = new Date(), hr = Math.floor(h), mi = /[?&]hour=/.test(location.search) ? Math.round((h % 1) * 60) : d.getMinutes(); ck.textContent = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' · ' + ((hr % 12) || 12) + ':' + String(mi).padStart(2, '0') + (hr < 12 ? ' AM' : ' PM') + (nightF > 0.5 ? ' 🌙' : ' ☀️') + (WX.temp != null ? ' · ' + WX.temp + '°F' : '') + ({ rain: ' 🌧', storm: ' ⛈', snow: ' ❄️', fog: ' 🌫', cloudy: ' ☁️' }[WX.kind] || '') + ' · ' + HOME.name; }
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 78 : 62; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const MATS = new Map();
function mat(c, emissive) { const k = c + (emissive ? '!' : ''); let m = MATS.get(k); if (!m) { m = emissive ? new THREE.MeshBasicMaterial({ color: c, toneMapped: false }) : HI ? new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.05 }) : new THREE.MeshLambertMaterial({ color: c }); MATS.set(k, m); } return m; }
const CHROME = HI ? new THREE.MeshStandardMaterial({ color: '#e8ecf4', roughness: 0.18, metalness: 1 }) : new THREE.MeshLambertMaterial({ color: '#c8ccd4' }), FRAME = HI ? new THREE.MeshStandardMaterial({ color: '#2a2a32', roughness: 0.35, metalness: 0.7 }) : new THREE.MeshLambertMaterial({ color: '#3a3a44' }), RUBBER = new THREE.MeshLambertMaterial({ color: '#141216' });
const BOX = new THREE.BoxGeometry(1, 1, 1);
function box(w, h, d, c, x = 0, y = 0, z = 0, parent, em) { const m = new THREE.Mesh(BOX, mat(c, em)); m.scale.set(w, h, d); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function instBoxes(list, material) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(BOX, material || new THREE.MeshLambertMaterial({ color: '#ffffff' }), list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((b, i) => { o.position.set(b[0], b[1], b[2]); o.rotation.set(0, b[7] || 0, 0); o.scale.set(b[3], b[4], b[5]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(b[6])); });
  m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
function textTex(lines, w = 512, h = 128, bg = '#14092a', fg = '#ffd60a', font = 'Anton, Impact, sans-serif') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const L = Array.isArray(lines) ? lines : [lines]; L.forEach((t, i) => { g.font = `${Math.floor(h * (L.length > 1 ? 0.38 : 0.62))}px ${font}`; g.fillText(t, w / 2, h * (i + 0.5) / L.length + 2); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function label(text, color = '#ffd60a', scale = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.font = '64px Anton, Impact, sans-serif'; const w = Math.min(500, g.measureText(text).width + 50);
  g.fillStyle = 'rgba(20,9,42,0.88)'; g.beginPath(); g.roundRect ? g.roundRect(256 - w / 2, 22, w, 84, 40) : g.rect(256 - w / 2, 22, w, 84); g.fill(); g.lineWidth = 6; g.strokeStyle = '#000'; g.stroke();
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(4 * scale, 1 * scale, 1); s.renderOrder = 10; return s;
}

/* ================= THE CITY ================= */
const R = [-240, -160, -80, 0, 80, 160, 240];
const PARK = { x0: 167, x1: 318, z0: -233, z1: -7 };   // MX dirt park
const inPark = (x, z) => x > PARK.x0 && x < PARK.x1 && z > PARK.z0 && z < PARK.z1;
const BOUND = { x0: -330, x1: 330, z0: -330, z1: 440 };
const RAMPS = [], SOLID = [], TREES = [], HOUSE_FRONTS = [];
let PERCI = { x: -136, z: 10 };

function hill(x, z) {
  if (z < 246) return 0;
  const t = clamp((z - 246) / 40, 0, 1), s = t * t * (3 - 2 * t);
  return Math.max(0, s * (3 + 4 * Math.sin(x * 0.035 + 0.7) * Math.cos(z * 0.045) + 2.5 * Math.sin(x * 0.09 + z * 0.05) + Math.max(0, z - 300) * 0.06));
}
function rampAt(r, x, z) {
  const dx = x - r.x, dz = z - r.z, u = dx * r.c - dz * r.s, v = dx * r.s + dz * r.c;
  if (Math.abs(v) > r.w / 2 || u < 0 || u > r.len) return -1;
  const P = r.prof; for (let i = 1; i < P.length; i++) if (u <= P[i][0]) { const a = P[i - 1], b = P[i]; return r.base + a[1] + (b[1] - a[1]) * (u - a[0]) / Math.max(0.001, b[0] - a[0]); }
  return -1;
}
function groundAt(x, z) { let h = hill(x, z); for (const r of RAMPS) { if (Math.abs(x - r.x) > r.len + r.w || Math.abs(z - r.z) > r.len + r.w) continue; const y = rampAt(r, x, z); if (y > h) h = y; } return h; }
const PROF = {
  hump:  [[0, 0], [2.5, 0.75], [3.6, 1.35], [3.9, 1.4], [6.8, 0]],
  kick:  [[0, 0], [2, 0.35], [4, 0.95], [5.5, 1.6], [5.6, 0]],
  table: [[0, 0], [3, 0.8], [5, 1.9], [6, 2.6], [6.1, 0.9], [10.5, 0.9], [12.5, 2.3], [13, 2.4], [20, 0]],
  big:   [[0, 0], [6, 1.4], [11, 3.6], [15, 5.6], [17, 7], [17.2, 0]],
  land:  [[0, 0], [2, 5.4], [6, 5.6], [24, 0]],
};
function addRamp(x, z, yaw, type, w = 5, color = '#a8743e') {
  const prof = PROF[type], len = prof[prof.length - 1][0], c = Math.cos(yaw), s = Math.sin(yaw);
  const r = { x, z, yaw, c, s, w, prof, len, base: hill(x, z), type }; RAMPS.push(r);
  // mesh: top surface + two sides + back
  const pos = [], col = [], cc = new THREE.Color(color), dark = cc.clone().multiplyScalar(0.7);
  const P = (u, v, y) => [r.x + u * c + v * s, r.base + y, r.z - u * s + v * c];
  const tri = (a, b, d, cl) => { pos.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) col.push(cl.r, cl.g, cl.b); };
  for (let i = 1; i < prof.length; i++) {
    const [u0, h0] = prof[i - 1], [u1, h1] = prof[i];
    const a = P(u0, -w / 2, h0), b = P(u1, -w / 2, h1), d = P(u1, w / 2, h1), e = P(u0, w / 2, h0);
    tri(a, d, b, cc); tri(a, e, d, cc);
    tri(P(u0, -w / 2, 0), a, b, dark); tri(P(u0, -w / 2, 0), b, P(u1, -w / 2, 0), dark);
    tri(P(u0, w / 2, 0), d, e, dark); tri(P(u0, w / 2, 0), P(u1, w / 2, 0), d, dark);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; scene.add(m);
  // stripes on street humps so kids can see them
  if (type === 'hump') for (const u of [1.5, 4.2, 7]) { const p = P(u, 0, rampAt(r, P(u, 0, 0)[0], P(u, 0, 0)[2]) - r.base + 0.03); const st = box(0.5, 0.04, w * 0.9, '#ffd60a', p[0], p[1], p[2]); st.rotation.y = yaw; scene.add(st); }
}
function solid(cx, cz, w, d, h) { SOLID.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, h }); }


const NZ = `varying vec3 vWP; varying vec3 vWN;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }`;
const WPV = '#include <worldpos_vertex>\nvec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\nvWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);\n#else\nvWN = normalize(mat3(modelMatrix) * objectNormal);\n#endif\nvWP = (modelMatrix * wq).xyz;';
function surf(m, kind) {   // procedural detail painted from world position, so it never stretches
  const F = {
    asphalt: `float n = fbm(vWP.xz * 0.9), big = fbm(vWP.xz * 0.06); float grain = h21(floor(vWP.xz * 18.0));
      diffuseColor.rgb *= 0.78 + 0.32 * n + 0.18 * (grain - 0.5) - 0.12 * smoothstep(0.55, 0.7, big);
      float crack = smoothstep(0.02, 0.0, abs(fbm(vWP.xz * 0.35) - 0.5)) * step(0.6, fbm(vWP.xz * 0.05 + 7.0)); diffuseColor.rgb *= 1.0 - crack * 0.5;`,
    concrete: `float n = fbm(vWP.xz * 1.6 + vWP.y); vec2 j = abs(fract(vWP.xz / 2.4) - 0.5); float joint = smoothstep(0.485, 0.5, max(j.x, j.y)) * step(0.5, vWN.y);
      diffuseColor.rgb *= (0.86 + 0.22 * n) * (1.0 - joint * 0.35);`,
    grass: `float n = fbm(vWP.xz * 0.18), f = fbm(vWP.xz * 2.2), dry = smoothstep(0.45, 0.75, fbm(vWP.xz * 0.04 + 3.0));
      vec3 g = mix(vec3(0.13, 0.25, 0.07), vec3(0.27, 0.38, 0.12), n); g = mix(g, vec3(0.42, 0.4, 0.22), dry * 0.55); g *= 0.7 + 0.5 * f;
      diffuseColor.rgb = mix(diffuseColor.rgb, g, 0.8 * smoothstep(0.3, 0.8, vWN.y)); float rock = smoothstep(0.62, 0.66, fbm(vWP.xz * 0.5 + 9.0)) * (1.0 - smoothstep(0.85, 0.95, vWN.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.42, 0.38) * (0.8 + 0.3 * f), rock * 0.8);`,
    dirt: `float n = fbm(vWP.xz * 0.5), f = fbm(vWP.xz * 3.0); float rut = smoothstep(0.1, 0.0, abs(fract(vWP.z * 0.5 + fbm(vWP.xz * 0.1)) - 0.5) - 0.3);
      diffuseColor.rgb *= (0.78 + 0.35 * n) * (0.88 + 0.22 * f) * (1.0 - rut * 0.12); float peb = step(0.93, h21(floor(vWP.xz * 9.0))); diffuseColor.rgb *= 1.0 - peb * 0.25;`,
  };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSnow = SNOWU; const snowy = kind === 'grass' || kind === 'dirt' ? '\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.92, 0.97) * (0.92 + 0.08 * fbm(vWP.xz * 1.3)), uSnow * smoothstep(0.55, 0.9, vWN.y) * smoothstep(0.25, 0.6, fbm(vWP.xz * 0.35 + 2.0) + 0.35));' : '';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <worldpos_vertex>', WPV);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow;\n' + NZ).replace('#include <color_fragment>', '#include <color_fragment>\n' + F[kind] + snowy);
  };
  m.customProgramCacheKey = () => 'surf-' + kind; return m;
}
function smat2(c, rough) { return HI ? new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 }) : new THREE.MeshLambertMaterial({ color: c }); }
const bmat = HI ? new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0 }) : new THREE.MeshLambertMaterial({ color: '#ffffff' });   // buildings: windows drawn in the shader from world position
bmat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <worldpos_vertex>', WPV);
  sh.uniforms.uNight = NIGHTU; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NZ + '\nuniform float uNight; float gWin; float gLit;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      gWin = 0.0; gLit = 0.0;
      float wall = fbm(vWP.xy * 0.7 + vWP.zy * 0.7); diffuseColor.rgb *= 0.88 + 0.2 * wall;
      if (abs(vWN.y) < 0.5 && vWP.y > 1.4) {
        float side = abs(vWN.x) > 0.5 ? vWP.z : vWP.x; float a = fract(vWP.y / 3.4); float b = fract(side / 2.2);
        vec2 cell = floor(vec2(side / 2.2, vWP.y / 3.4)); float r = h21(cell);
        if (a > 0.24 && a < 0.86 && b > 0.08 && b < 0.92) {
          gWin = 1.0; float sky = clamp((vWP.y - 2.0) / 60.0, 0.0, 1.0);
          vec3 glass = mix(vec3(0.16, 0.2, 0.26), vec3(0.3, 0.38, 0.48), sky) * (0.75 + 0.5 * r);
          gLit = step(0.9 - 0.38 * uNight, r); diffuseColor.rgb = mix(glass, vec3(0.95, 0.85, 0.65), gLit * 0.6);
          float blind = step(0.55, h21(cell + 3.1)) * step(0.7, a); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.72, 0.66), blind * 0.7);
        } else if (a < 0.08 || a > 0.97) diffuseColor.rgb *= 0.7;
      }
      if (vWN.y > 0.5) diffuseColor.rgb = vec3(0.42, 0.42, 0.44) * (0.8 + 0.3 * fbm(vWP.xz * 0.5));`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.0, 0.8, 0.55) * (0.35 + 1.8 * uNight) * gLit;`);
  if (HI) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.06, gWin);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.85, gWin * (1.0 - gLit));');
};
bmat.customProgramCacheKey = () => 'bld' + HI;

function prism(w, h, d) {   // house roof: triangle along x
  const g = new THREE.BufferGeometry(), x = w / 2, z = d / 2;
  const v = [-x, 0, -z, x, 0, -z, 0, h, -z, -x, 0, z, 0, h, z, x, 0, z, -x, 0, -z, 0, h, -z, 0, h, z, -x, 0, -z, 0, h, z, -x, 0, z, x, 0, -z, 0, h, z, 0, h, -z, x, 0, -z, x, 0, z, 0, h, z];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}

function buildCity() {
  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), surf(smat2('#5a7a3a', 0.95), 'grass')); ground.rotation.x = -PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);
  // roads
  const roads = [], marks = [];
  for (const z of R) for (let i = 0; i < R.length - 1; i++) { const xa = R[i], xb = R[i + 1]; if (inPark((xa + xb) / 2, z)) continue; roads.push([(xa + xb) / 2, 0.02, z, 80 + 14, 0.04, 14, '#3a3a3e']); for (let x = xa + 10; x < xb - 8; x += 8) marks.push([x, 0.05, z, 4, 0.02, 0.3, '#d8b030']); }
  for (const x of R) for (let i = 0; i < R.length - 1; i++) { const za = R[i], zb = R[i + 1]; if (inPark(x, (za + zb) / 2)) continue; roads.push([x, 0.021, (za + zb) / 2, 14, 0.04, 80 + 14, '#3a3a3e']); for (let z = za + 10; z < zb - 8; z += 8) marks.push([x, 0.05, z, 0.3, 0.02, 4, '#d8b030']); }
  const rd = instBoxes(roads, surf(smat2('#ffffff', 0.9), 'asphalt')); rd.castShadow = false; const mk = instBoxes(marks, smat2('#ffffff', 0.7)); mk.castShadow = false;
  // sidewalks + curbs
  const walks = []; for (const z of R) for (let i = 0; i < R.length - 1; i++) { const xa = R[i], xb = R[i + 1]; if (inPark((xa + xb) / 2, z)) continue; for (const o of [-8.2, 8.2]) walks.push([(xa + xb) / 2, 0.08, z + o, 80 - 14, 0.16, 2.4, '#b4b0a8']); }
  for (const x of R) for (let i = 0; i < R.length - 1; i++) { const za = R[i], zb = R[i + 1]; if (inPark(x, (za + zb) / 2)) continue; for (const o of [-8.2, 8.2]) walks.push([x + o, 0.08, (za + zb) / 2, 2.4, 0.16, 80 - 14, '#b4b0a8']); }
  instBoxes(walks, surf(smat2('#ffffff', 0.9), 'concrete')).castShadow = false;
  // dirt park
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(PARK.x1 - PARK.x0, PARK.z1 - PARK.z0), surf(smat2('#9a7048', 1), 'dirt')); dirt.receiveShadow = true; dirt.rotation.x = -PI / 2; dirt.position.set((PARK.x0 + PARK.x1) / 2, 0.01, (PARK.z0 + PARK.z1) / 2); scene.add(dirt);
  // hills terrain
  const hg = new THREE.PlaneGeometry(700, 200, 140, 40); hg.rotateX(-PI / 2); hg.translate(0, 0, 344);
  const hp = hg.attributes.position, hc = []; const cA = new THREE.Color('#5a7a3a'), cB = new THREE.Color('#6e7a40'), cC = new THREE.Color('#8a7656');
  for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), z = hp.getZ(i), y = hill(x, z); hp.setY(i, y); const c = y > 9 ? cC : y > 4 ? cB : cA; hc.push(c.r, c.g, c.b); }
  hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); hg.computeVertexNormals();
  { const hm = new THREE.Mesh(hg, surf(HI ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }) : new THREE.MeshLambertMaterial({ vertexColors: true }), 'grass')); hm.receiveShadow = true; scene.add(hm); }

  const blds = [], houses = [], roofs = [], extras = [];
  const blocks = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) blocks.push([R[i] + 40, R[j] + 40]);
  for (const [cx, cz] of blocks) {
    const r = hash(cx * 3.1 + cz * 7.7);
    if (cx === 200 && cz < 0) continue;   // MX park
    if (cx === -200 || cx === -120) {   // neighborhood
      for (const sx of [-16, 16]) for (const sz of [-18, 18]) {
        const hx = cx + sx, hz = cz + sz, face = sz < 0 ? -1 : 1, col = ['#d8c8a8', '#a8b8c4', '#c4a890', '#b8c0a4', '#e8e2d4', '#c0b4a8'][Math.floor(hash(hx + hz) * 6)];
        const perci = cx === -120 && cz === 40 && sx === -16 && sz === -18;
        houses.push([hx, 2.6, hz, 12, 5.2, 9, perci ? '#d62a35' : col]);
        roofs.push([hx, 5.2, hz, perci ? '#4a1418' : ['#5a3a30', '#3a3e48', '#4a4a4c'][Math.floor(hash(hz) * 3)]]);
        extras.push([hx, 1.1, hz + face * 4.55, 1.6, 2.2, 0.2, '#5a3a20']); extras.push([hx - 3.5, 2.6, hz + face * 4.55, 2, 1.4, 0.2, '#bfe4ff']); extras.push([hx + 3.5, 2.6, hz + face * 4.55, 2, 1.4, 0.2, '#bfe4ff']);
        solid(hx, hz, 12, 9, 6.5);
        HOUSE_FRONTS.push({ x: hx, z: hz + face * 8, perci });
        if (perci) { PERCI = { x: hx, z: hz + face * 8.5 }; extras.push([hx + 3.5, 1.4, hz + face * 4.56, 3.6, 2.8, 0.22, '#e8e8e8']); }
        for (let t = 0; t < 2; t++) TREES.push([hx + (t ? 9 : -9) + hash(hx + t) * 2, hz - face * 2, 1 + hash(hz + t)]);
      }
      continue;
    }
    if (cx === 200 || (cx === 120 && cz === 200)) {   // green park
      for (let t = 0; t < 9; t++) TREES.push([cx - 28 + hash(cx + t * 11) * 56, cz - 28 + hash(cz + t * 13) * 56, 1 + hash(t + cz)]);
      continue;
    }
    // downtown + shops
    const special = (cx === -40 && cz === -40) ? 'PIZZA' : (cx === 40 && cz === -40) ? 'POST OFFICE' : (cx === -40 && cz === 40) ? 'HARDWARE' : '';
    if (special) {
      const face = cz < 0 ? 1 : -1, sz = cz + face * 22, col = special === 'PIZZA' ? '#e85a3a' : special === 'POST OFFICE' ? '#3a6ad6' : '#e8a020';
      blds.push([cx, 4, sz, 24, 8, 16, col]); solid(cx, sz, 24, 16, 8);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({ map: textTex(special, 512, 120, '#14092a', '#ffd60a') }));
      sign.position.set(cx, 9.6, sz + face * 8.05); if (face < 0) sign.rotation.y = PI; scene.add(sign);
      blds.push([cx, 9.6, sz + face * 7.9, 14.6, 3.6, 0.2, '#000000']);
      // something behind it
      const bz = cz - face * 16; const h = 18 + r * 20; blds.push([cx, h / 2, bz, 30, h, 22, '#9a9890']); solid(cx, bz, 30, 22, h);
      continue;
    }
    const tall = cx === -40 || cx === 40, n = 2 + Math.floor(r * 2);
    for (let k = 0; k < n; k++) {
      const w = 24 + hash(k + cx) * 8, d = 24 + hash(k + cz) * 8, h = tall ? 16 + hash(k * 3 + cx + cz) * 44 : 8 + hash(k * 5 + cz) * 10;
      const bx = cx + (n === 2 ? (k ? 15 : -15) : ((k % 2) ? 15 : -15)), bz = cz + (n === 2 ? 0 : (k < 2 ? -15 : 15));
      const ww = n === 2 ? w : Math.min(w, 28), dd = n === 2 ? Math.min(d * 2, 60) : Math.min(d, 28);
      blds.push([bx, h / 2, bz, ww, h, dd, ['#b8b2a8', '#8a6a5a', '#c8c0b0', '#a05a48', '#7a7e86', '#d8d0c0', '#9a948a'][Math.floor(hash(bx * bz + k) * 7)]]);
      solid(bx, bz, ww, dd, h);
    }
  }
  // Grandma's house on the hill
  const gy = hill(0, 380); houses.push([0, gy + 2.6, 380, 12, 5.2, 9, '#f4c8e0']); roofs.push([0, gy + 5.2, 380, '#7a3a5a']); solid(0, 380, 12, 9, gy + 6.5);
  const gs = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.6), new THREE.MeshBasicMaterial({ map: textTex("GRANDMA'S", 512, 100, '#ffffff', '#d62a35') })); gs.position.set(0, gy + 6.4, 375.4); gs.rotation.y = PI; scene.add(gs);
  const ps = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.5), new THREE.MeshBasicMaterial({ map: textTex("PERCI'S", 512, 100, '#14092a', '#ffd60a') })); ps.position.set(PERCI.x, 6.1, PERCI.z + 3.9); ps.rotation.y = PI; scene.add(ps);
  instBoxes(blds, bmat); instBoxes(houses, surf(smat2('#ffffff', 0.85), 'concrete')); instBoxes(extras, smat2('#ffffff', 0.5));
  const rm = new THREE.InstancedMesh(prism(13, 3.2, 10), smat2('#ffffff', 0.85), roofs.length), o = new THREE.Object3D(), c = new THREE.Color();
  roofs.forEach((r, i) => { o.position.set(r[0], r[1], r[2]); o.updateMatrix(); rm.setMatrixAt(i, o.matrix); rm.setColorAt(i, c.set(r[3])); }); scene.add(rm);
  // trees in the hills + around the edges
  const nearLine = (x, z) => RACES.some((r) => r.path.some((p, i) => { const q = r.path[i + 1]; if (!q) return false; const dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz, t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / L2, 0, 1); return Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) < 12; }));
  for (let i = 0; i < 90; i++) { const x = -320 + hash(i * 7.3) * 640, z = 262 + hash(i * 3.1) * 170; if ((Math.abs(x) < 14 && Math.abs(z - 380) < 14) || nearLine(x, z)) continue; TREES.push([x, z, 1 + hash(i)]); }
  for (let i = 0; i < 60; i++) { const a = i / 60; TREES.push([-300 + a * 600, -300 + hash(i) * 30, 1.2]); TREES.push([-300 - hash(i + 5) * 20, -280 + a * 520, 1.2]); }
  { const TG = new THREE.CylinderGeometry(0.22, 0.38, 1, 7); TG.translate(0, 0.5, 0); const LG = new THREE.SphereGeometry(1, 16, 12);
    { const p = LG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.18 * Math.sin(x * 5.1 + y * 3.7) * Math.cos(z * 4.3 - y * 2.1); p.setXYZ(i, x * k, y * k, z * k); } LG.computeVertexNormals(); }
    const n = TREES.length, tm = new THREE.InstancedMesh(TG, smat2('#4a3a2c', 0.95), n), lm = new THREE.InstancedMesh(LG, smat2('#ffffff', 0.9), n * 3), o = new THREE.Object3D(), c = new THREE.Color();
    TREES.forEach(([x, z, sc], i) => { const y = hill(x, z), h = 3.4 * sc; o.position.set(x, y, z); o.rotation.set(0, hash(x) * 6, 0); o.scale.set(sc, h, sc); o.updateMatrix(); tm.setMatrixAt(i, o.matrix);
      for (let k = 0; k < 3; k++) { const a = hash(x * 3 + k) * 6.28, rr = k ? 1.1 * sc : 0; o.position.set(x + Math.cos(a) * rr, y + h + (k ? 0.4 : 1.4) * sc, z + Math.sin(a) * rr); o.scale.set(2.3 * sc * (k ? 0.8 : 1), 2 * sc * (k ? 0.8 : 1), 2.3 * sc * (k ? 0.8 : 1)); o.rotation.set(hash(z + k), hash(x + k) * 6, 0); o.updateMatrix(); lm.setMatrixAt(i * 3 + k, o.matrix);
        lm.setColorAt(i * 3 + k, c.setRGB(0.16 + hash(x * z + k) * 0.1, 0.3 + hash(z - k) * 0.12, 0.1 + hash(x + k) * 0.05)); } });
    tm.castShadow = lm.castShadow = true; lm.receiveShadow = true; scene.add(tm, lm); }
  { // grass tufts + wildflowers (instanced crossed cards with a painted alpha texture)
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 46; i++) { const x = 10 + Math.random() * 108, h = 50 + Math.random() * 74, lean = (Math.random() - 0.5) * 34; g.strokeStyle = `hsl(${78 + Math.random() * 30},${35 + Math.random() * 25}%,${48 + Math.random() * 25}%)`; g.lineWidth = 2 + Math.random() * 3; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + lean * 0.3, 128 - h * 0.6, x + lean, 128 - h); g.stroke(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const q1 = new THREE.PlaneGeometry(1, 1); q1.translate(0, 0.5, 0); const q2 = q1.clone(); q2.rotateY(PI / 2);
    const geo = new THREE.BufferGeometry(); const pa = [...q1.attributes.position.array, ...q2.attributes.position.array], ua = [...q1.attributes.uv.array, ...q2.attributes.uv.array], na = [];
    for (let i = 0; i < pa.length / 3; i++) na.push(0, 1, 0);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(ua, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(na, 3)); geo.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]);
    const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide });
    const N = HI ? 9000 : 2600, im = new THREE.InstancedMesh(geo, m, N), o = new THREE.Object3D(), col = new THREE.Color(); let k = 0, tries = 0;
    const near = (v) => R.some((r) => Math.abs(v - r) < 11);
    while (k < N && tries++ < N * 6) {
      const x = BOUND.x0 + Math.random() * (BOUND.x1 - BOUND.x0), z = BOUND.z0 + Math.random() * (BOUND.z1 - BOUND.z0);
      const city = Math.abs(x) <= 250 && Math.abs(z) <= 250; if (city && (near(x) || near(z))) continue; if (inPark(x, z)) continue;
      if ((x < -246 && x > -300 && STORES.some((st) => Math.abs(z - st.z) < 30)) || (x > 246 && x < 300 && REPAIRS.some((rp) => Math.abs(z - rp.z) < 30))) continue;   // no grass on parking lots
      if (SOLID.some((b) => x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1)) continue;
      const sc = 0.5 + Math.random() * 0.7; o.position.set(x, groundAt(x, z) - 0.03, z); o.rotation.set(0, Math.random() * PI, 0); o.scale.set(sc * 1.3, sc, sc * 1.3); o.updateMatrix(); im.setMatrixAt(k, o.matrix);
      im.setColorAt(k, Math.random() < 0.06 ? col.set(['#ffd84a', '#ffffff', '#e86ab0', '#a87aff'][Math.random() * 4 | 0]) : col.setHSL(0.22 + Math.random() * 0.06, 0.45, 0.55 + Math.random() * 0.15)); k++;
    }
    im.count = k; im.receiveShadow = true; scene.add(im);
  }
  // palm trees along the downtown streets + boulevard
  const palmT = [], palmF = [], o3 = new THREE.Object3D();
  const palm = (x, z, h) => { const y0 = groundAt(x, z), lean = (hash(x + z) - 0.5) * 0.5; for (let i = 0; i < 6; i++) { const t = i / 6; palmT.push([x + lean * t * t * 4, y0 + h * (i + 0.5) / 6, z, 0.55 - t * 0.15, h / 6 + 0.1, 0.55 - t * 0.15, i % 2 ? '#6e5c48' : '#62523f']); }
    const tx = x + lean * 4, ty = y0 + h; for (let k = 0; k < 8; k++) palmF.push([tx, ty, z, k * PI / 4]); };
  for (const x of [-80, 0, 80]) for (let z = -230; z <= 230; z += 26) if (!inPark(x + 10, z)) { palm(x - 9.6, z + 6, 9 + hash(z) * 3); palm(x + 9.6, z - 7, 9 + hash(z + 1) * 3); }
  instBoxes(palmT);
  const fg = new THREE.PlaneGeometry(4.4, 0.9, 8, 1); fg.rotateX(-PI / 2); { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 2.2, z = p.getZ(i); p.setXYZ(i, x, 0.3 - 0.06 * x * x, z * (1 - x / 5)); } fg.computeVertexNormals(); }
  const fm = new THREE.InstancedMesh(fg, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), palmF.length), fc = new THREE.Color();
  palmF.forEach((f, i) => { o3.position.set(f[0], f[1], f[2]); o3.rotation.set(0, f[3], 0); o3.scale.setScalar(1); o3.updateMatrix(); fm.setMatrixAt(i, o3.matrix); fm.setColorAt(i, fc.set(i % 3 ? '#3a5a26' : '#4a6a2e')); });
  fm.castShadow = true; scene.add(fm);
  // street lights with warm glows
  const poles = [];
  for (const z of R) for (let x = -230; x <= 230; x += 40) { if (inPark(x, z)) continue; const zz = z + (x % 80 ? 8.6 : -8.6); poles.push([x + 14, 3.2, zz, 0.25, 6.4, 0.25, '#2a2a34'], [x + 14, 6.4, zz - Math.sign(zz - z) * 0.8, 0.35, 0.25, 1.8, '#2a2a34']); const g2 = glow('#ffcf8a', 3.2, 0.75); g2.position.set(x + 14, 6.2, zz - Math.sign(zz - z) * 1.4); scene.add(g2); LAMPS.push(g2); POOLS.push([x + 14, zz - Math.sign(zz - z) * 3]); }
  instBoxes(poles).castShadow = false;
  { const pm = new THREE.MeshBasicMaterial({ map: GLOWT, color: '#ffc070', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), pg = new THREE.PlaneGeometry(13, 13); pg.rotateX(-PI / 2);
    const im = new THREE.InstancedMesh(pg, pm, POOLS.length), o = new THREE.Object3D(); POOLS.forEach(([x, z], i) => { o.position.set(x, 0.09, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.renderOrder = 2; scene.add(im); POOLMAT = pm; }
  // neon strips on the downtown towers
  const neon = [], cols = ['#ff3cc8', '#00e6ff', '#ffd60a', '#7cff6b'];
  for (const b of SOLID) { if (b.h < 20 || b.z1 > 240 || hash(b.x0 + b.z0) < 0.82) continue; const c = cols[Math.floor(hash(b.x0 * b.z1) * 4)], y = b.h - 0.6; neon.push([(b.x0 + b.x1) / 2, y, b.z0 - 0.05, b.x1 - b.x0, 0.35, 0.12, c], [(b.x0 + b.x1) / 2, y, b.z1 + 0.05, b.x1 - b.x0, 0.35, 0.12, c], [b.x0 - 0.05, y, (b.z0 + b.z1) / 2, 0.12, 0.35, b.z1 - b.z0, c], [b.x1 + 0.05, y, (b.z0 + b.z1) / 2, 0.12, 0.35, b.z1 - b.z0, c]); for (const [gx, gz] of [[b.x0, b.z0], [b.x1, b.z1]]) { const g3 = glow(c, 10, 0.5); g3.position.set(gx, y, gz); scene.add(g3); } }
  instBoxes(neon, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })).castShadow = false;
  // blocky clouds
  const cl = []; for (let i = 0; i < 26; i++) { const x = -400 + hash(i * 9) * 800, z = -400 + hash(i * 4) * 900, y = 90 + hash(i) * 40; cl.push([x, y, z, 30 + hash(i * 2) * 30, 8, 18 + hash(i * 3) * 14, '#ffffff']); cl.push([x + 8, y + 5, z, 16, 8, 12, '#ffffff']); }
  { const cg = new THREE.IcosahedronGeometry(1, 2), cm = new THREE.InstancedMesh(cg, CLOUDMAT = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8a8a90', fog: false }), cl.length * 3), o = new THREE.Object3D(); cl.forEach((b, i) => { for (let k = 0; k < 3; k++) { o.position.set(b[0] + (k - 1) * b[3] * 0.3, b[1] + (k === 1 ? 3 : 0), b[2]); o.scale.set(b[3] * 0.45, b[4] * (k === 1 ? 1 : 0.7), b[5] * 0.5); o.updateMatrix(); cm.setMatrixAt(i * 3 + k, o.matrix); } }); scene.add(cm); }
  // ramps: street humps (ride both ways), MX park tables, hills kickers, mega ramp
  const humps = [[-200, 0, PI], [-240, 40, -PI / 2], [-200, 160, 0], [-80, 120, PI / 2], [0, -200, -PI / 2], [20, -80, PI], [-80, -40, -PI / 2], [40, 80, 0], [40, 160, PI], [0, 200, -PI / 2], [-100, -240, 0], [160, -120, -PI / 2], [240, 120, -PI / 2], [-60, 240, PI], [-240, -120, PI / 2], [120, 0, 0], [-160, -200, PI / 2]];
  for (const [x, z, y] of humps) addRamp(x, z, y, 'hump', 9, '#7a7a86');
  const tables = [[225, -20, 0], [265, -20, 0], [300, -60, -PI / 2 + PI], [300, -170, PI / 2], [260, -220, PI], [215, -220, PI], [185, -180, -PI / 2], [185, -70, -PI / 2]];
  for (const [x, z, y] of tables) addRamp(x, z, y, 'table', 7, '#9a6a36');
  for (const [x, z, y] of [[235, -120, 0], [255, -150, PI], [245, -90, PI / 2]]) addRamp(x, z, y, 'kick', 4, '#c08a4a');
  addRamp(178, 110, 0, 'big', 7, '#e05a3a'); addRamp(204, 110, 0, 'land', 8, '#e05a3a');
  for (const [x, z, y] of [[-140, 300, -PI / 2], [-40, 350, -0.3], [60, 340, 0.5], [130, 360, -0.4], [200, 290, 0]]) addRamp(x, z, y, 'kick', 5, '#c08a4a');
}

/* ================= VEHICLES + RIDERS (blocky) ================= */
function pattern(g, p, x, y, w, h) {
  const a = p.accent; g.fillStyle = a; g.strokeStyle = a;
  switch (p.design) {
    case 'stripes': for (let i = -2; i < 8; i += 2) { g.beginPath(); g.moveTo(x + i * w / 8, y + h); g.lineTo(x + i * w / 8 + w / 12, y + h); g.lineTo(x + i * w / 8 + w / 12 + h * 0.6, y); g.lineTo(x + i * w / 8 + h * 0.6, y); g.fill(); } break;
    case 'flames': for (let i = 0; i < 5; i++) { const fx = x + w * 0.95 - i * w * 0.2; g.beginPath(); g.moveTo(x + w + 4, y + h * (0.3 + 0.1 * i)); g.quadraticCurveTo(fx, y - 2, fx - w * 0.25, y + h * 0.5); g.quadraticCurveTo(fx, y + h + 2, x + w + 4, y + h * (0.7 - 0.05 * i)); g.fill(); } break;
    case 'checker': { const s = h / 4; for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) if ((i + j) % 2) g.fillRect(x + i * s, y + j * s, s, s); } break;
    case 'camo': for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(x + hash(i) * w, y + hash(i + 9) * h, 14 + hash(i + 3) * 20, 8 + hash(i + 5) * 12, hash(i) * 3, 0, 7); g.fill(); } break;
    case 'lightning': g.lineWidth = 10; g.beginPath(); g.moveTo(x, y + h * 0.5); for (let i = 1; i <= 6; i++) g.lineTo(x + w * i / 6, y + h * (i % 2 ? 0.15 : 0.85)); g.stroke(); break;
    case 'dino': for (let i = 0; i < 3; i++) { const dx = x + 30 + i * w / 3, dy = y + h * 0.6, k = 3; g.beginPath(); g.ellipse(dx, dy, 6 * k, 3.5 * k, 0, 0, 7); g.fill(); g.fillRect(dx + 3 * k, dy - 6 * k, 2.5 * k, 5 * k); g.beginPath(); g.arc(dx + 5 * k, dy - 7 * k, 2.5 * k, 0, 7); g.fill(); g.fillRect(dx - 4 * k, dy + 2 * k, 2 * k, 3 * k); g.fillRect(dx + 2 * k, dy + 2 * k, 2 * k, 3 * k); } break;
    case 'galaxy': g.fillStyle = '#1a0a3a'; g.fillRect(x, y, w, h); g.fillStyle = a; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(x + w * 0.5, y + h * 0.5, w * 0.4, h * 0.25, -0.3, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#fff'; for (let i = 0; i < 30; i++) g.fillRect(x + hash(i + 40) * w, y + hash(i + 70) * h, 3, 3); break;
    case 'zev': g.font = `${Math.round(h * 0.8)}px Anton, Impact`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ZEV', x + w / 2, y + h / 2 + 4); break;
  }
}
const TEX = new Map();
function paintMat(p) {
  const k = [p.body, p.accent, p.design].join('|'); let m = TEX.get(k); if (m) return m;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = p.body; g.fillRect(0, 0, 256, 128); pattern(g, p, 0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.4, 1.4); t.anisotropy = 4;
  m = HI ? new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.38, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }) : new THREE.MeshLambertMaterial({ map: t }); TEX.set(k, m); return m;
}
const UP = new THREE.Vector3(0, 1, 0);
function seg(parent, a, b, t, d, c, em) { const dir = new THREE.Vector3().subVectors(b, a), len = dir.length(); const m = new THREE.Mesh(BOX, mat(c, em)); m.scale.set(t, len, d); m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(UP, dir.normalize()); parent.add(m); return m; }
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const WG = new Map();
function wheelGeo(r, w, fat) {   // knobby tire + spoked rim, built once per size
  const key = r.toFixed(2) + w.toFixed(2) + fat; if (WG.has(key)) return WG.get(key);
  const merge = (list) => { const pos = [], nor = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); } const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return out; };
  const tire = [new THREE.TorusGeometry(r * 0.8, r * 0.22 * (fat ? 1.3 : 1), 8, 24)]; if (fat) tire[0].scale(1, 1, w / (r * 0.44));
  const n = fat ? 16 : 20; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, kb = new THREE.BoxGeometry(r * 0.16, r * 0.12, w * 0.9); kb.rotateZ(a); kb.translate(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, 0); tire.push(kb); }
  const rim = [new THREE.TorusGeometry(r * 0.6, r * 0.05, 6, 24)];
  const sp = fat ? 5 : 14; for (let i = 0; i < sp; i++) { const a = i / sp * PI * 2, c = new THREE.BoxGeometry(fat ? r * 0.14 : r * 0.025, r * 0.6, fat ? w * 0.6 : r * 0.025); c.translate(0, r * 0.3, 0); c.rotateZ(a); rim.push(c); }
  if (fat) { const d = new THREE.CylinderGeometry(r * 0.6, r * 0.6, w * 0.5, 16); d.rotateX(PI / 2); rim.push(d); }
  const hub = new THREE.CylinderGeometry(r * 0.16, r * 0.16, w + 0.04, 10); hub.rotateX(PI / 2);
  const res = { tire: merge(tire), rim: merge(rim), hub }; WG.set(key, res); return res;
}
const RIMS = new Map(); function rimMat(c) { let m = RIMS.get(c); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.8 }); RIMS.set(c, m); } return m; }
// ---- smooth (realistic) riders and rides ----
const CAPS = new Map();
function capGeo(r, len) { const k = r.toFixed(3) + '|' + len.toFixed(2); let g = CAPS.get(k); if (!g) { g = new THREE.CapsuleGeometry(r, Math.max(0.001, len), 4, 10); CAPS.set(k, g); } return g; }
function limbC(parent, a, b, r, m) { const dir = new THREE.Vector3().subVectors(b, a), len = dir.length(); const mesh = new THREE.Mesh(capGeo(r, Math.max(0.001, len - 0)), m); mesh.position.copy(a).addScaledVector(dir, 0.5); mesh.quaternion.setFromUnitVectors(UP, dir.normalize()); parent.add(mesh); return mesh; }
function ball(parent, r, m, x, y, z, sx = 1, sy = 1, sz = 1) { const b = new THREE.Mesh(SPH, m); b.scale.set(r * sx, r * sy, r * sz); b.position.set(x, y, z); parent.add(b); return b; }
const SPH = new THREE.SphereGeometry(1, 20, 14);
const SM = new Map();
function smat(c, rough = 0.7, metal = 0, em) { const k = c + rough + metal + (em || ''); let m = SM.get(k); if (!m) { m = HI ? new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, emissive: em || '#000000', emissiveIntensity: em ? 1.6 : 0 }) : new THREE.MeshLambertMaterial({ color: c, emissive: em || '#000000' }); SM.set(k, m); } return m; }
const GM = new Map();
function gloss(c) { let m = GM.get(c); if (!m) { m = HI ? new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05 }) : new THREE.MeshLambertMaterial({ color: c }); GM.set(c, m); } return m; }
function coil(parent, a, b, rad, turns, m, wire = 0.014) {   // springs for shocks
  const dir = new THREE.Vector3().subVectors(b, a), u = new THREE.Vector3(0, 0, 1).cross(dir).normalize(); if (u.lengthSq() < 0.01) u.set(1, 0, 0); const v = dir.clone().normalize().cross(u).normalize(), pts = [];
  for (let i = 0; i <= turns * 12; i++) { const t = i / (turns * 12), th = t * turns * PI * 2; pts.push(a.clone().addScaledVector(dir, t).addScaledVector(u, Math.cos(th) * rad).addScaledVector(v, Math.sin(th) * rad)); }
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 12, wire, 5, false), m); parent.add(mesh); return mesh;
}
const _Z = new THREE.Vector3(0, 0, 1);
function ring(parent, at, normal, r, w, m) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, w, 5, 16), m); t.position.copy(at); t.quaternion.setFromUnitVectors(_Z, normal.clone().normalize()); parent.add(t); return t; }
function buildRider(d, kind) {
  const g = new THREE.Group();
  const A = kind === 'atv' ? { hip: V(-0.22, 1.0), peg: V(0.08, 0.66), bar: V(0.5, 1.22) } : kind === 'mini' ? { hip: V(-0.22, 0.8), peg: V(0.02, 0.4), bar: V(0.38, 1.02) } : { hip: V(-0.28, 1.04), peg: V(0.0, 0.52), bar: V(0.46, 1.3) };
  const puffer = d.shirtStyle === 'puffer', sh = V(A.hip.x + 0.2, A.hip.y + 0.5), head = V(sh.x + 0.07, sh.y + 0.3);
  const shorts = d.pantsStyle === 'shorts' || d.pantsStyle === 'dino', fem = d.body === 'female', SHW = fem ? 0.2 : 0.23;
  const skin = smat(d.skin, 0.55), cloth = smat(d.shirt, 0.85), pants = smat(d.pants, 0.9), metal = smat('#9aa0aa', 0.28, 0.85), glowM = smat(d.eye || '#ff2a3a', 0.4, 0, d.eye || '#ff2a3a');
  for (const z of [-0.13, 0.13]) {   // legs + motocross boots
    const hip = V(A.hip.x, A.hip.y, z), knee = V(A.hip.x + 0.38, (A.hip.y + A.peg.y) / 2 + 0.12, z * 1.25), foot = V(A.peg.x, A.peg.y + 0.1, z * 1.35);
    limbC(g, hip, knee, 0.1, pants); ball(g, 0.1, d.legsRobot ? metal : pants, knee.x, knee.y, knee.z);
    { const kp = ball(g, 0.085, smat(d.trim || '#ffffff', 0.45), knee.x + 0.05, knee.y + 0.01, knee.z, 0.7, 1.1, 0.95); kp.rotation.z = 0.5; }
    limbC(g, knee, foot, 0.08, d.legsRobot ? metal : shorts ? skin : pants);
    if (d.legsRobot) limbC(g, knee.clone().lerp(foot, 0.25).add(V(0.07, 0, 0)), knee.clone().lerp(foot, 0.8).add(V(0.07, 0, 0)), 0.015, glowM);
    { const shin = new THREE.Vector3().subVectors(knee, foot); for (let b2 = 0; b2 < 3; b2++) ring(g, foot.clone().lerp(knee, 0.08 + b2 * 0.12), shin, 0.088, 0.012, CHROME);
      limbC(g, foot.clone().lerp(knee, 0.02), foot.clone().lerp(knee, 0.4), 0.088, smat(d.shoes, 0.55)); }
    const boot = new THREE.Mesh(capGeo(0.075, 0.16), smat(d.shoes, 0.6)); boot.rotation.z = PI / 2; boot.position.set(foot.x + 0.07, foot.y - 0.06, foot.z); g.add(boot);
    if (d.legsRobot) { const sole = new THREE.Mesh(capGeo(0.03, 0.2), glowM); sole.rotation.z = PI / 2; sole.position.set(foot.x + 0.07, foot.y - 0.13, foot.z); g.add(sole); }
  }
  if (d.pantsStyle === 'dino') for (const z of [-0.2, 0.2]) ball(g, 0.035, smat('#3a4a5a'), A.hip.x + 0.2, A.hip.y + 0.04, z);
  // torso (jersey / tee / hoodie / puffer)
  const torso = limbC(g, A.hip.clone().add(V(0, 0.08)), sh, puffer ? 0.26 : fem ? 0.175 : 0.2, cloth); torso.scale.set(1, 1, puffer ? 1.2 : 1.15);
  if (puffer) for (let i = 1; i < 4; i++) { const p = A.hip.clone().lerp(sh, i / 4); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.03, 6, 18), smat('#8a5a24', 0.8)); ring.position.copy(p); ring.rotation.x = PI / 2; ring.scale.set(1, 1.2, 1); g.add(ring); }
  else { const mid = A.hip.clone().lerp(sh, 0.55); const stripe = new THREE.Mesh(capGeo(0.025, 0.2), smat(d.trim, 0.7)); stripe.position.set(mid.x + 0.2, mid.y, 0); g.add(stripe); }
  if (!puffer) {   // chest protector, neck brace, name on the back
    const cp = new THREE.Mesh(capGeo(0.17, 0.2), gloss(d.trim || '#ffffff')); cp.position.copy(A.hip.clone().lerp(sh, 0.6)).add(V(0.08, 0, 0)); cp.quaternion.copy(torso.quaternion); cp.scale.set(0.62, 1, 1.22); g.add(cp);
  }
  ring(g, sh.clone().add(V(0.02, 0.06)), V(0.35, 1, 0), 0.13, 0.035, smat(d.trim || '#ffffff', 0.5));
  { const bk = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ map: textTex(String(d.name || 'RIDER').slice(0, 8), 256, 128, null, '#ffffff'), transparent: true, depthWrite: false })); const mid = A.hip.clone().lerp(sh, 0.62); bk.position.set(mid.x - (puffer ? 0.28 : 0.215), mid.y + 0.05, 0); bk.rotation.y = -PI / 2; bk.rotation.x = 0; bk.rotateX(-0.6); g.add(bk); }
  if (d.shirtStyle === 'hoodie') ball(g, 0.16, cloth, sh.x - 0.16, sh.y + 0.02, 0, 1, 0.8, 1.4);
  if (fem) ball(g, 0.19, pants, A.hip.x + 0.02, A.hip.y + 0.06, 0, 0.9, 0.7, 1.3);   // hips
  for (const z of [-SHW, SHW]) {   // arms + gloves
    const s = V(sh.x - 0.02, sh.y - 0.04, z), hand = V(A.bar.x, A.bar.y, z * 1.3), el = s.clone().lerp(hand, 0.5).add(V(-0.05, -0.13, 0));
    ball(g, puffer ? 0.14 : 0.1, puffer ? cloth : d.armsRobot ? metal : cloth, s.x, s.y, s.z);
    limbC(g, s, el, puffer ? 0.12 : 0.07, d.armsRobot ? metal : puffer || d.shirtStyle !== 'tee' ? cloth : skin);
    limbC(g, el, hand, puffer ? 0.1 : 0.062, d.armsRobot ? metal : puffer || d.shirtStyle === 'jersey' || d.shirtStyle === 'hoodie' ? cloth : skin);
    if (d.armsRobot) { limbC(g, s.clone().lerp(el, 0.2).add(V(0, 0, z > 0 ? 0.06 : -0.06)), s.clone().lerp(el, 0.85).add(V(0, 0, z > 0 ? 0.06 : -0.06)), 0.014, glowM); ball(g, 0.055, glowM, el.x, el.y, el.z); }
    if (!puffer && !d.armsRobot) ball(g, 0.068, smat(d.trim || '#ffffff', 0.5), el.x, el.y, el.z);
    ball(g, 0.075, smat('#1c1c22', 0.8), hand.x, hand.y, hand.z); ball(g, 0.04, smat(d.trim || '#ffffff', 0.5), hand.x + 0.04, hand.y + 0.03, hand.z);
  }
  limbC(g, sh.clone().add(V(0.02, 0.02)), head.clone().add(V(-0.02, -0.12)), 0.07, d.armsRobot || d.legsRobot ? metal : skin);
  // hair out the back of the helmet
  const hc = smat(d.hairCol, 0.9), hb = head.x - 0.2;
  if (d.hair === 'afro') { for (const [dx, dy, dz, r] of [[-0.08, -0.06, 0, 0.2], [-0.05, -0.1, 0.17, 0.15], [-0.05, -0.1, -0.17, 0.15], [-0.14, 0.04, 0, 0.16]]) ball(g, r, hc, hb + dx, head.y + dy, dz); }
  else if (d.hair === 'braids') for (const z of [-0.12, 0, 0.12]) limbC(g, V(hb, head.y - 0.05, z), V(hb - 0.12, head.y - 0.5, z * 1.2), 0.03, hc);
  else if (d.hair === 'twists') for (const z of [-0.24, 0.24]) { limbC(g, V(hb + 0.04, head.y + 0.05, z * 0.8), V(hb - 0.12, head.y - 0.32, z * 1.3), 0.04, hc); ball(g, 0.05, hc, hb - 0.13, head.y - 0.36, z * 1.3); }
  else if (d.hair === 'puffs') ball(g, 0.15, hc, hb - 0.06, head.y + 0.12, 0);
  else if (d.hair === 'locs') for (const z of [-0.15, -0.05, 0.05, 0.15]) limbC(g, V(hb, head.y, z), V(hb - 0.1, head.y - 0.55, z * 1.2), 0.03, hc);
  else if (d.hair === 'ponytail') limbC(g, V(hb, head.y + 0.08, 0), V(hb - 0.3, head.y - 0.25, 0), 0.05, hc);
  // full-face motocross helmet: glossy shell, chin guard, peak, goggles (cyborg eye glows behind the lens)
  const shell = gloss(d.helmet), trim = gloss(d.helmetTrim);
  ball(g, 0.25, shell, head.x - 0.01, head.y + 0.03, 0, 1.08, 1, 0.94);
  const chin = new THREE.Mesh(capGeo(0.085, 0.2), shell); chin.rotation.x = PI / 2; chin.position.set(head.x + 0.19, head.y - 0.12, 0); g.add(chin);
  const peak = new THREE.Mesh(BOX, shell); peak.scale.set(0.26, 0.03, 0.3); peak.position.set(head.x + 0.2, head.y + 0.23, 0); peak.rotation.z = -0.25; g.add(peak);
  const strip = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.022, 6, 24, PI), trim); strip.rotation.y = PI / 2; strip.position.set(head.x - 0.01, head.y + 0.03, 0); g.add(strip);
  const gog = new THREE.Mesh(capGeo(0.06, 0.2), smat('#16161c', 0.5)); gog.rotation.x = PI / 2; gog.position.set(head.x + 0.2, head.y + 0.05, 0); g.add(gog);
  const lens = new THREE.Mesh(capGeo(0.045, 0.18), smat(d.eye ? '#3a1018' : '#6a8aa8', 0.05, 0.9)); lens.rotation.x = PI / 2; lens.position.set(head.x + 0.235, head.y + 0.05, 0); g.add(lens);
  if (d.eye) ball(g, 0.03, glowM, head.x + 0.262, head.y + 0.05, 0.07);
  { const st = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.022, 5, 28), smat(d.helmetTrim, 0.6)); st.rotation.x = PI / 2; st.scale.set(1.08, 0.94, 1); st.position.set(head.x - 0.01, head.y + 0.05, 0); g.add(st); }
  for (let i = 0; i < 3; i++) ball(g, 0.018, smat('#16161c', 0.5), head.x + 0.26, head.y - 0.13, -0.04 + i * 0.04);   // chin vents
  if (fem) g.scale.setScalar(0.96);
  return g;
}
function extrude(pts, depth, bevel = 0.025) {
  const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, depth - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -(depth - bevel * 2) / 2); g.computeVertexNormals(); return g;
}
function tube(parent, pts, r, m) { const c = new THREE.CatmullRomCurve3(pts); const mesh = new THREE.Mesh(new THREE.TubeGeometry(c, 16, r, 8, false), m); parent.add(mesh); return mesh; }
function buildVehicle(vid, p, rd) {
  const v = VEH[vid], k = v.kind, g = new THREE.Group(), wheels = [], pm = paintMat(p), black = smat('#16161a', 0.6), plastic = smat('#1e1e24', 0.5);
  const W = (x, z, r, w) => { const wg = new THREE.Group(); wg.position.set(x, r, z); const parts = wheelGeo(r, w, k === 'atv'); wg.add(new THREE.Mesh(parts.tire, RUBBER)); wg.add(new THREE.Mesh(parts.rim, rimMat(p.rims))); wg.add(new THREE.Mesh(parts.hub, CHROME)); if (v.neon) { const n = new THREE.Mesh(new THREE.TorusGeometry(r * 0.62, 0.015, 4, 20), mat('#ff2a3a', 1)); n.position.z = (w / 2 + 0.02) * (z >= 0 ? 1 : -1); wg.add(n); } g.add(wg); wheels.push(wg); return wg; };
  const add = (geo, m, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); g.add(mesh); return mesh; };
  if (k === 'atv') {
    const s = vid === 'beast' ? 1.12 : 1, r = 0.34 * s;
    for (const x of [-0.62 * s, 0.62 * s]) for (const z of [-0.5 * s, 0.5 * s]) W(x, z, r, 0.28 * s);
    add(extrude([[-0.75, 0.55], [0.78, 0.55], [0.95, 0.72], [0.7, 0.86], [-0.7, 0.86], [-0.92, 0.72]].map(([x, y]) => [x * s, y * s]), 0.62 * s, 0.05), pm);   // body
    for (const z of [-0.5, 0.5]) for (const fx of [-1, 1]) add(extrude([[-0.42, 0], [0.42, 0], [0.36, 0.13], [0, 0.18], [-0.36, 0.13]].map(([x, y]) => [x * s, y * s]), 0.34 * s, 0.03), pm, fx * 0.62 * s, 0.76 * s, z * s);   // fenders
    add(extrude([[-0.5, 0], [0.2, 0], [0.32, 0.1], [-0.42, 0.12]], 0.4, 0.04), smat('#1a1a1e', 0.75), -0.15 * s, 0.86 * s, 0);   // seat
    for (const x of [-0.78, 0.74]) { tube(g, [V(x * s, 0.98 * s, -0.36 * s), V(x * s, 1.0 * s, 0), V(x * s, 0.98 * s, 0.36 * s)], 0.025, FRAME); tube(g, [V((x - 0.12) * s, 0.98 * s, 0), V((x + 0.12) * s, 0.98 * s, 0)], 0.02, FRAME); }   // racks
    add(new THREE.CylinderGeometry(0.2 * s, 0.24 * s, 0.4, 14), smat('#3a3a42', 0.4, 0.6), 0, 0.42 * s, 0).rotation.x = PI / 2;   // engine
    tube(g, [V(0.35 * s, 0.8 * s), V(0.42 * s, 1.05 * s), V(0.48 * s, 1.2 * s)], 0.035, FRAME);
    tube(g, [V(0.5 * s, 1.2 * s, -0.42), V(0.48 * s, 1.24 * s, 0), V(0.5 * s, 1.2 * s, 0.42)], 0.025, CHROME);
    for (const z of [-0.42, 0.42]) { const gr = new THREE.Mesh(capGeo(0.03, 0.12), black); gr.rotation.x = PI / 2; gr.position.set(0.5 * s, 1.2 * s, z * 1.1); g.add(gr); }
    for (const z of [-0.18, 0.18]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), smat('#fff6d0', 0.2, 0, '#fff0c0'), 0.95 * s, 0.74 * s, z).rotation.z = PI / 2;   // headlights

    // --- detail pass: A-arms, coil-over shocks, bumpers, nerf bars, grab bar, exhaust, taillights ---
    const alu = smat('#b8bcc4', 0.3, 0.9), sp = smat('#ffd60a', 0.35, 0.3), red = smat('#c81e28', 0.4, 0.3);
    for (const zs of [-1, 1]) {
      tube(g, [V(0.45 * s, 0.48 * s, zs * 0.12 * s), V(0.6 * s, r, zs * 0.42 * s)], 0.022, FRAME); tube(g, [V(0.7 * s, 0.5 * s, zs * 0.12 * s), V(0.62 * s, r + 0.04, zs * 0.42 * s)], 0.022, FRAME);
      coil(g, V(0.52 * s, 0.78 * s, zs * 0.18 * s), V(0.6 * s, r + 0.06, zs * 0.38 * s), 0.045, 6, sp, 0.01); tube(g, [V(0.52 * s, 0.78 * s, zs * 0.18 * s), V(0.6 * s, r + 0.06, zs * 0.38 * s)], 0.018, alu);
      tube(g, [V(-0.35 * s, 0.5 * s, zs * 0.32 * s), V(0, 0.46 * s, zs * 0.42 * s), V(0.32 * s, 0.5 * s, zs * 0.32 * s)], 0.022, FRAME);   // nerf bars
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.1), smat('#ff2030', 0.3, 0, '#ff2030')); tl.position.set(-0.93 * s, 0.76 * s, zs * 0.2 * s); g.add(tl);
      const cal = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.04), red); cal.position.set(0.62 * s, r + 0.09, zs * 0.31 * s); g.add(cal);
    }
    tube(g, [V(1.0 * s, 0.5 * s, -0.28 * s), V(1.1 * s, 0.6 * s, -0.2 * s), V(1.12 * s, 0.62 * s, 0), V(1.1 * s, 0.6 * s, 0.2 * s), V(1.0 * s, 0.5 * s, 0.28 * s)], 0.03, FRAME);   // front bumper
    tube(g, [V(-0.85 * s, 0.9 * s, -0.28 * s), V(-0.98 * s, 0.92 * s, 0), V(-0.85 * s, 0.9 * s, 0.28 * s)], 0.025, FRAME);   // grab bar
    tube(g, [V(-0.1 * s, 0.5 * s, 0.2 * s), V(-0.5 * s, 0.62 * s, 0.26 * s), V(-0.88 * s, 0.82 * s, 0.24 * s)], 0.035, CHROME);
    const sil = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.34, 14), smat('#3a3a40', 0.3, 0.8)); sil.position.set(-0.86 * s, 0.82 * s, 0.24 * s); sil.rotation.z = PI / 2 + 0.25; g.add(sil);
    for (const z of [-0.12, 0.12]) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3 * s, 0.012, 0.3), smat('#5a5a64', 0.35, 0.8)); fin.position.set(0, (0.6 + z * 0.4) * s, 0); g.add(fin); }
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.2), new THREE.MeshBasicMaterial({ map: textTex(String(p.num || '7').slice(0, 2), 128, 128, '#f4f4f4', '#14092a') })); np.position.set(0.95 * s, 0.8 * s, 0); np.rotation.set(0, PI / 2, -0.35); g.add(np);
  } else {
    const s = k === 'mini' ? 0.76 : vid === 'moto' || vid === 'neon' ? 1.06 : 1, r = 0.36 * s, wb = 0.7 * s, S = (pts) => pts.map(([x, y]) => [x * s, y * s]);
    W(-wb, 0, r, 0.16 * s); W(wb, 0, r, 0.18 * s);
    add(extrude(S([[-0.72, 0.3], [-0.05, 0.47], [-0.02, 0.58], [-0.7, 0.42]]), 0.1, 0.015), FRAME);   // swingarm
    for (const z of [-0.09, 0.09]) { tube(g, [V(wb, r, z), V(wb - 0.13 * s, 0.75 * s, z)], 0.032 * s, CHROME); tube(g, [V(wb - 0.13 * s, 0.75 * s, z), V(wb - 0.27 * s, 1.17 * s, z)], 0.042 * s, smat(p.accent === '#14092a' ? '#2a2a34' : p.accent, 0.3, 0.6)); }   // forks
    add(new THREE.BoxGeometry(0.1, 0.06, 0.3), FRAME, wb - 0.27 * s, 1.17 * s, 0);   // triple clamp
    tube(g, [V(wb - 0.28 * s, 0.98 * s), V(0.05 * s, 0.98 * s), V(-0.35 * s, 0.9 * s)], 0.03 * s, FRAME); tube(g, [V(wb - 0.3 * s, 1.08 * s), V(0.1 * s, 0.5 * s), V(-0.12 * s, 0.45 * s)], 0.03 * s, FRAME);   // frame
    add(new THREE.BoxGeometry(0.42 * s, 0.3 * s, 0.22), smat('#3a3a42', 0.4, 0.6), 0, 0.55 * s, 0);   // crankcase
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.2 * s, 0.02, 0.24), smat('#5a5a64', 0.35, 0.8), 0.05 * s, (0.72 + i * 0.04) * s, 0);   // cylinder fins
    tube(g, [V(0.05 * s, 0.7 * s, 0.1), V(-0.2 * s, 0.6 * s, 0.17), V(-0.6 * s, 0.82 * s, 0.17), V(-0.95 * s, 0.95 * s, 0.15)], 0.035 * s, CHROME);   // exhaust
    add(new THREE.CylinderGeometry(0.07 * s, 0.06 * s, 0.38 * s, 14), smat('#3a3a40', 0.3, 0.8), -0.78 * s, 0.9 * s, 0.15).rotation.z = PI / 2 + 0.3;   // silencer
    add(extrude(S([[-0.08, 0.86], [0.42, 0.86], [0.6, 1.0], [0.5, 1.13], [0.02, 1.14], [-0.2, 1.03]]), 0.36 * s, 0.04), pm);   // tank + shrouds
    add(extrude(S([[-0.78, 0.78], [-0.22, 0.76], [-0.14, 0.98], [-0.82, 0.98]]), 0.3 * s, 0.03), pm);   // side panels
    add(extrude(S([[-0.98, 1.0], [0.08, 1.02], [0.22, 1.12], [-0.06, 1.16], [-0.9, 1.12]]), 0.25 * s, 0.035), smat('#141418', 0.75));   // seat
    add(extrude(S([[-1.28, 1.0], [-0.8, 0.94], [-0.78, 1.0], [-1.25, 1.06]]), 0.22 * s, 0.02), pm);   // rear fender
    add(extrude(S([[0.4, 0.78], [0.98, 0.72], [1.04, 0.77], [0.46, 0.84]]), 0.2 * s, 0.02), pm);   // front fender
    add(extrude(S([[0.36, 0.94], [0.58, 0.99], [0.56, 1.24], [0.34, 1.19]]), 0.26 * s, 0.02), smat('#f4f4f4', 0.4));   // number plate
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.2 * s, 0.2 * s), new THREE.MeshBasicMaterial({ map: textTex(String(p.num || '7').slice(0, 2), 128, 128, null, '#14092a'), transparent: true })); np.position.set(0.59 * s, 1.1 * s, 0); np.rotation.set(0, PI / 2, -0.25); g.add(np);
    tube(g, [V(wb - 0.25 * s, 1.24 * s, -0.36 * s), V(wb - 0.3 * s, 1.27 * s, 0), V(wb - 0.25 * s, 1.24 * s, 0.36 * s)], 0.018 * s, CHROME);   // handlebar
    for (const z of [-0.36, 0.36]) { const gr = new THREE.Mesh(capGeo(0.026 * s, 0.1 * s), black); gr.rotation.x = PI / 2; gr.position.set(wb - 0.25 * s, 1.24 * s, z * s * 1.08); g.add(gr); }
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.012, 20), CHROME); disc.rotation.x = PI / 2; disc.position.set(wb, r, 0.1 * s); g.add(disc);
    if (v.neon) { tube(g, [V(-0.9 * s, 0.84 * s, 0.19 * s), V(-0.2 * s, 0.8 * s, 0.19 * s), V(0.5 * s, 0.98 * s, 0.19 * s)], 0.012, mat('#ff2a3a', 1)); tube(g, [V(-0.9 * s, 0.84 * s, -0.19 * s), V(-0.2 * s, 0.8 * s, -0.19 * s), V(0.5 * s, 0.98 * s, -0.19 * s)], 0.012, mat('#ff2a3a', 1)); }
    // --- detail pass: chain + sprockets, rear shock, radiators, pegs, levers, caliper, fork guards ---
    const red = smat('#c81e28', 0.4, 0.3), alu = smat('#b8bcc4', 0.3, 0.9);
    const rs = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.38, r * 0.38, 0.02, 24), alu); rs.rotation.x = PI / 2; rs.position.set(-wb, r, -0.1 * s); g.add(rs);
    const fs = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.03, 12), alu); fs.rotation.x = PI / 2; fs.position.set(-0.08 * s, 0.5 * s, -0.1 * s); g.add(fs);
    for (const dy of [1, -1]) tube(g, [V(-0.08 * s, 0.5 * s + dy * 0.05 * s, -0.1 * s), V(-wb * 0.5 - 0.04 * s, (0.5 * s + r) / 2 + dy * (0.05 * s + r * 0.38) / 2 * 1.05, -0.1 * s), V(-wb, r + dy * r * 0.38, -0.1 * s)], 0.012, smat('#3a3a40', 0.4, 0.8));
    coil(g, V(-0.18 * s, 0.98 * s, 0), V(-0.42 * s, 0.56 * s, 0), 0.05 * s, 7, smat('#ffd60a', 0.35, 0.3), 0.011 * s);
    tube(g, [V(-0.18 * s, 0.98 * s, 0), V(-0.42 * s, 0.56 * s, 0)], 0.022 * s, alu);
    const res = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.16 * s, 10), alu); res.position.set(-0.24 * s, 0.98 * s, 0.07); res.rotation.z = 1.2; g.add(res);
    for (const z of [-0.17, 0.17]) { const rad = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.24 * s, 0.04), smat('#26262c', 0.5, 0.6)); rad.position.set(0.32 * s, 0.86 * s, z * s); rad.rotation.z = -0.25; g.add(rad);
      for (let i = 0; i < 5; i++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.008, 0.045), smat('#5a5a64', 0.4, 0.8)); fin.position.set(0.32 * s, (0.77 + i * 0.045) * s, z * s); fin.rotation.z = -0.25; g.add(fin); } }
    for (const z of [-0.16, 0.16]) { const peg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.12), alu); peg.position.set(0.0, 0.5 * s, z * s * 1.25); g.add(peg); }
    for (const z of [-0.3, 0.3]) tube(g, [V(wb - 0.26 * s, 1.25 * s, z * s), V(wb - 0.12 * s, 1.24 * s, z * s * 1.12)], 0.009, alu);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.1 * s, 0.05), red); cal.position.set(wb - 0.12 * s, r + 0.08 * s, 0.12 * s); g.add(cal);
    for (const z of [-0.09, 0.09]) { const fg = new THREE.Mesh(capGeo(0.05 * s, 0.22 * s), pm); fg.position.set(wb - 0.07 * s, 0.6 * s, z * 1.1); fg.rotation.z = -0.3; g.add(fg); }
    const hl = new THREE.Mesh(new THREE.CircleGeometry(0.045 * s, 16), smat('#fff6d0', 0.2, 0, '#fff0c0')); hl.position.set(0.595 * s, 1.0 * s, 0); hl.rotation.set(0, PI / 2, -0.25); g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.1), smat('#ff2030', 0.3, 0, '#ff2030')); tl.position.set(-1.24 * s, 1.02 * s, 0); g.add(tl);
  }
  let rg = null; if (rd) { rg = buildRider(rd, k === 'atv' ? 'atv' : k); g.add(rg); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const outer = new THREE.Group(); outer.add(g); outer.rotation.order = 'YZX';
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false })); shadow.rotation.x = -PI / 2; shadow.scale.set(1.3, 0.7, 1);
  return { root: outer, body: g, rider: rg, wheels, shadow, r: k === 'atv' ? 0.34 : k === 'mini' ? 0.27 : 0.36 };
}

/* ================= PLAYER ================= */
const P = { foot: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lean: 0, speed: 0, vy: 0, ground: true, airT: 0, spin: 0, pitchV: 0, crash: 0, nitro: 0, lastG: 0, wheel: 0, gear: 1, rpm: 0, shiftT: 0, boostT: 0, charge: 0, trick: null, done: [] };
let model = null, stats = vehStats(S.veh);
function makePlayerModel() {
  if (model) { scene.remove(model.root); scene.remove(model.shadow); }
  model = buildVehicle(S.veh, S.vehs[S.veh].paint, rider()); scene.add(model.root); scene.add(model.shadow);
  stats = vehStats(S.veh); P.nitro = stats.nitro;
  if (window.CREW) window.CREW.setLook({ rider: rider(), vid: S.veh, paint: S.vehs[S.veh].paint });
}
function placePlayer(x, z, yaw) { P.rev = false; if (P.foot) { if (JOB) endWork(true); if (walker) scene.remove(walker); walker = null; P.foot = false; BIKE = null; if (model && model.rider) model.rider.visible = true; } P.x = x; P.z = z; P.yaw = yaw; P.y = groundAt(x, z); P.lastG = P.y; P.speed = 0; P.vy = 0; P.pitch = 0; P.pitchV = 0; P.ground = true; P.crash = 0; P.spin = 0; P.gear = 1; P.rpm = 0; P.shiftT = P.boostT = P.charge = 0; P.trick = null; P.done = []; P.airT = 0; }
const inp = { gas: 0, brake: 0, nitro: 0, hop: 0, hopHeld: 0, trick: 0, jx: 0, jy: 0, kx: 0 };
const GR = 24;
let freeze = 0;

/* ================= GEARBOX + TRICKS ================= */
const GT = [0.32, 0.5, 0.68, 0.84, 1.0];           // top-speed share of each gear
const TRICKS = { WHIP: { pts: 15, dur: 0.55 }, TABLETOP: { pts: 20, dur: 0.6 }, '360 SPIN': { pts: 25, dur: 0.85 }, SCRUB: { pts: 10, dur: 0.45 }, 'BAR HOP': { pts: 12, dur: 0.5 } };
function toggleReverse() {   // R: only from (almost) a stop, like a real bike/ATV
  if (P.foot || P.crash > 0) return;
  if (Math.abs(P.speed) > 1.5) { popTxt(P.rev ? 'STOP FIRST, THEN DRIVE' : 'STOP FIRST TO SHIFT INTO REVERSE'); return; }
  P.rev = !P.rev; P.gear = 1; P.speed = 0; SFX.hop && SFX.hop(); popTxt(P.rev ? 'REVERSE' : 'DRIVE');
}
function shiftGear(d, auto) {
  if (!auto && P.rev) { if (d > 0) toggleReverse(); return; }
  if (!auto && d < 0 && P.gear === 1) { toggleReverse(); return; }   // manual: down from 1st at a stop = reverse
  const g = clamp(P.gear + d, 1, 5); if (g === P.gear) { if (!auto && d > 0) popTxt('TOP GEAR'); return; }
  const rpm = P.rpm; P.gear = g; P.shiftT = auto ? 0.14 : 0.1; SFX.hop && SFX.hop();
  if (!auto && d > 0) { if (rpm >= 0.8 && rpm <= 1.05) { P.boostT = 0.8; popTxt('PERFECT SHIFT!'); } else if (rpm < 0.55) popTxt('SHIFTED TOO EARLY'); }
}
function gearUpdate(dt, thr, top) {
  const sp = Math.abs(P.speed);
  if (P.shiftT > 0) P.shiftT -= dt; if (P.boostT > 0) P.boostT -= dt;
  if (sp < 3 && P.gear > 1) P.gear = 1;                                   // a stop always drops to 1st, never stuck in a high gear
  if (P.rev) { P.gear = 1; P.rpm = clamp(sp / (top * 0.25), 0, 1.1); return; }
  P.rpm = clamp(sp / (top * GT[P.gear - 1]), 0, 1.2);
  if (S.gear === 'auto' && P.shiftT <= 0 && P.ground) {
    if (P.gear < 5 && P.rpm > 0.88 && thr > 0) { shiftGear(1, true); P.rpm = clamp(sp / (top * GT[P.gear - 1]), 0, 1.2); }
    else if (P.gear > 1 && P.rpm < 0.4) { shiftGear(-1, true); P.rpm = clamp(sp / (top * GT[P.gear - 1]), 0, 1.2); }
  } else if (S.gear === 'manual' && P.gear > 1 && P.rpm < 0.12 && sp > 0.5 && thr <= 0) { shiftGear(-1, true); }   // engine drops a gear if you coast almost to a stop
}
function powerAt(thr, nitroOn) {
  const r = P.rpm, band = r < 0.3 ? 0.6 + r * 1.3 : r <= 1 ? 1 : Math.max(0.15, 1 - (r - 1) * 6);
  const gm = 1 + (5 - P.gear) * 0.16, cut = P.shiftT > 0 ? 0.1 : 1, boost = P.boostT > 0 ? 1.3 : 1;
  return Math.max(0, 1 - Math.pow(Math.min(r, 1.2), 3)) * band * gm * cut * boost * (nitroOn ? 1.8 : 1);
}
function surfGrip(x, z) {   // asphalt 1, dirt park 0.8, grass / hills 0.7
  if (inPark(x, z)) return 0.8; const city = Math.abs(x) <= 250 && Math.abs(z) <= 250; if (!city) return 0.72;
  const near = (v) => R.some((r) => Math.abs(v - r) < 9); return near(x) || near(z) ? 1 : 0.72;
}
function slopeAt(x, z, yaw) { const f = 0.75; return Math.atan2(groundAt(x + Math.cos(yaw) * f, z - Math.sin(yaw) * f) - groundAt(x - Math.cos(yaw) * f, z + Math.sin(yaw) * f), f * 2); }
function startTrick(steer, thr) {
  if (P.ground || P.trick || P.crash > 0 || freeze > 0 || P.airT < 0.1) return;
  const name = steer < -0.35 ? 'WHIP' : steer > 0.35 ? 'TABLETOP' : thr < -0.35 ? '360 SPIN' : thr > 0.35 ? 'SCRUB' : 'BAR HOP';
  P.trick = { name, t: 0, dur: TRICKS[name].dur, dir: steer < 0 ? 1 : -1 }; SFX.hop && SFX.hop();
}
function finishTrick() { const k = P.trick; if (!k) return; P.done.push(k.name); P.trick = null; popTxt(k.name + '!'); }
function trickPose() {
  const b = model.body; if (!b) return; let rx = 0, ry = 0, rz = 0, py = 0, sy = 1;
  const k = P.trick;
  if (k) {
    const p = clamp(k.t / k.dur, 0, 1), s = Math.sin(p * PI);
    if (k.name === 'WHIP') { rx = -0.9 * s * k.dir; ry = 0.8 * s * k.dir; }
    else if (k.name === 'TABLETOP') { rx = -1.45 * s * k.dir; }
    else if (k.name === '360 SPIN') { ry = p * PI * 2; }
    else if (k.name === 'SCRUB') { rz = -0.35 * s; rx = 0.3 * s; py = -0.12 * s; }
    else { rz = Math.sin(p * PI * 2) * 0.35; py = s * 0.18; }
  }
  if (P.ground && P.charge > 0) { sy = 1 - P.charge * 0.25; py = -P.charge * 0.3; }
  b.rotation.set(rx, ry, rz); b.position.y = py; b.scale.y = sy;
}
function physics(dt) {
  const st = stats;
  if (P.crash > 0) { P.crash -= dt; P.pitch += 9 * dt; P.vy -= GR * dt; P.y = Math.max(groundAt(P.x, P.z), P.y + P.vy * dt); if (P.crash <= 0) { placePlayer(P.x, P.z, P.yaw); toast('BACK ON THE BIKE!'); } return; }
  let thr = clamp(inp.gas - inp.brake - inp.jy, -1, 1), steer = clamp(inp.jx + inp.kx, -1, 1);
  if (freeze > 0) { thr = 0; steer = 0; }
  const nitroOn = inp.nitro && P.nitro > 0 && thr > 0 && freeze <= 0;
  if (nitroOn) { P.nitro = Math.max(0, P.nitro - dt); if (!P.nFx) { SFX.nitro(); P.nFx = 1; } } else P.nFx = 0;
  const top = st.top * (nitroOn ? 1.35 : 1);
  if (P.ground) {
    gearUpdate(dt, thr, top);
    // ---- realistic handling v9 ----
    const kind = VEH[S.veh].kind, sp0 = Math.abs(P.speed), grip = surfGrip(P.x, P.z), tk = st.turn / 2.35 * (S.assist ? 1.18 : 1);
    // drive: traction limited on dirt / grass (wheelspin), weight shifts back under power
    if (P.rev) {   // reverse: gas backs you up (slow), brake stops you
      if (thr > 0) P.speed -= st.accel * 0.5 * thr * dt * (1 - Math.min(1, -P.speed / 7));
      else if (thr < 0) P.speed = Math.min(0, P.speed + st.accel * 2.0 * -thr * dt);
    } else {
      if (thr > 0) P.speed += st.accel * thr * dt * powerAt(thr, nitroOn) * (0.72 + 0.28 * grip);
      else if (thr < 0) P.speed += (P.speed > 0.5 ? -st.accel * 2.0 * (0.6 + 0.4 * grip) * (st.brake || 1) : -st.accel * 0.6) * -thr * dt;
      if (thr < 0 && P.speed < 0.5) P.speed = Math.max(0, P.speed);   // braking stops you; use REVERSE to back up
    }
    P.speed = Math.max(P.speed, P.rev ? -7 : -5);
    P.speed -= (P.speed * 0.07 + Math.sign(P.speed) * P.speed * P.speed * 0.0062) * dt + Math.sign(P.speed) * (thr === 0 ? 0.9 + P.gear * 0.22 : 0) * dt;   // aero drag (v²) + rolling + engine braking
    P.speed -= GR * Math.sin(P.pitch) * dt * 0.55 / st.climb;
    P.st = lerp(P.st || 0, steer, Math.min(1, dt * (Math.abs(steer) < Math.abs(P.st || 0) ? 14 : 11)));
    const slide = inp.brake && sp0 > 9 && Math.abs(P.st) > 0.3 && thr <= 0.2;
    let yawRate;
    if (kind !== 'atv') {
      // two wheels: the input asks for a lean angle, the bike rolls into it at a limited rate, and the lean decides the turn (g·tan(lean)/v)
      const maxLean = (0.62 + 0.2 * grip + (S.assist ? 0.06 : 0)) * (kind === 'mini' ? 0.92 : 1), lowW = clamp((sp0 - 2.5) / 6, 0, 1);
      const want = P.st * maxLean * lowW, roll = (kind === 'mini' ? 4.2 : 3.6) * tk;
      P.lean += clamp(want - P.lean, -roll * dt, roll * dt);
      const leanYaw = 9.8 * 1.65 * Math.tan(P.lean) / Math.max(sp0, 3), barYaw = Math.min(sp0, 6) * Math.tan(P.st * 0.6) / 1.35;
      yawRate = lerp(barYaw, leanYaw, lowW) * tk;
      if (inp.brake && Math.abs(P.lean) > 0.5 && sp0 > 13 && !slide) { yawRate *= 0.6; P.speed -= P.speed * 0.4 * dt; if (!P.washT || performance.now() - P.washT > 1500) { P.washT = performance.now(); popTxt('FRONT TIRE SLIPPING!'); } }   // grabbing the brake at full lean washes the front
    } else {
      // four wheels: real steering geometry, grip-limited, the body rolls to the outside
      const yawGeo = sp0 * Math.tan(P.st * 0.5) / 1.25, yawMax = 9.8 * 1.25 * grip / Math.max(sp0, 2);
      yawRate = clamp(yawGeo, -yawMax, yawMax) * tk;
      if (Math.abs(yawGeo) > yawMax * 1.15 && sp0 > 10) P.speed -= P.speed * 0.25 * dt;   // understeer scrubs speed
      P.lean = lerp(P.lean, -P.st * 0.11 * clamp(sp0 / 10, 0, 1), dt * 5);
    }
    if (slide) yawRate *= 1.45;
    P.yaw -= yawRate * Math.sign(P.speed || 1) * dt; assistTurn(dt, sp0);
    if (slide) { P.speed -= P.speed * 0.35 * dt; P.slideT = (P.slideT || 0) + dt; if (P.slideT > 0.5) { P.slideT = 0; popTxt('SLIDE!'); } } else P.slideT = 0;
    if (inp.hop && freeze <= 0) { P.charge = Math.max(P.charge, 0.001); inp.hop = 0; }
    if (P.charge > 0) { if (inp.hopHeld && freeze <= 0) P.charge = Math.min(0.4, P.charge + dt); else { P.vy = 7.5 + P.charge * 9; P.ground = false; P.charge = 0; SFX.hop(); } }
  } else {
    if (P.gasLock && inp.gas <= 0) P.gasLock = false;   // let go of the gas in the air: now a fresh press means 'front flip'
    const airThr = clamp((P.gasLock ? 0 : inp.gas) - inp.brake - inp.jy, -1, 1);
    P.pitchV += (-airThr) * st.flip * dt * 2.2; P.pitchV *= 1 - 0.6 * dt;
    if (airThr === 0 && Math.abs(P.spin) > 2.0) {   // flip assist: once you're committed, letting go finishes the flip so you land wheels-down
      const k = Math.sign(P.spin) * Math.max(1, Math.round(Math.abs(P.spin) / (2 * PI))), rem = k * 2 * PI - P.spin;
      if (Math.abs(rem) > 0.04) P.pitchV += (clamp(rem * 3.2, -10, 10) - P.pitchV) * Math.min(1, dt * (S.assist ? 7 : 3)); else P.pitchV *= 0.5;
    }
    P.pitch += P.pitchV * dt; P.spin += P.pitchV * dt;
    P.yaw -= steer * 2.0 * dt; P.lean = lerp(P.lean, steer * 0.25, dt * 3);
    P.charge = 0; gearUpdate(dt, thr, top);
    if (inp.trick) { startTrick(steer, thr); inp.trick = 0; }
    if (P.trick) { P.trick.t += dt; if (P.trick.t >= P.trick.dur) finishTrick(); }
    // soft landing assist: when you are not mid-flip, the bike eases level with the ground below
    if (Math.abs(P.pitchV) < 0.8 && Math.abs(P.spin) < PI && P.airT > 0.25) P.pitch += wrapA(slopeAt(P.x, P.z, P.yaw) - P.pitch) * Math.min(1, dt * (S.assist ? 4.5 : 2.2));   // assist levels you out harder
  }
  inp.hop = 0; inp.trick = 0;
  if (!nitroOn && stats.nitro) P.nitro = Math.min(stats.nitro, P.nitro + dt * 0.12);
  // move + bump into buildings / trees / steep steps
  const ox = P.x, oz = P.z;
  P.x += Math.cos(P.yaw) * P.speed * dt; P.z -= Math.sin(P.yaw) * P.speed * dt;
  P.x = clamp(P.x, BOUND.x0, BOUND.x1); P.z = clamp(P.z, BOUND.z0, BOUND.z1);
  const hit = (x, z) => collide(x, z, P.y) || (P.ground && groundAt(x, z) > P.y + 0.75);
  if (hit(P.x, P.z)) {
    const nx = P.x, nz = P.z, along = !hit(nx, oz) ? 'x' : !hit(ox, nz) ? 'z' : null;
    if (along) { if (along === 'x') P.z = oz; else P.x = ox; const fx = Math.cos(P.yaw), fz = -Math.sin(P.yaw), glance = along === 'x' ? Math.abs(fx) : Math.abs(fz); P.speed *= 0.55 + 0.4 * glance; }
    else { P.x = ox; P.z = oz; if (Math.abs(P.speed) > 9) { toast('BONK!'); SFX.land(); wear(2); } P.speed *= -0.2; }
  }
  // vertical
  const g0 = groundAt(P.x, P.z);
  P.vy -= GR * dt; P.y += P.vy * dt;
  if (P.y <= g0 + 0.02) {
    if (!P.ground && P.airT > 0.25) landed(-P.vy, g0);
    P.ground = true; P.y = g0; P.vy = clamp((g0 - P.lastG) / Math.max(dt, 0.001), -30, 18); P.airT = 0;
  } else { if (P.ground) { P.pitchV = 0; P.spin = 0; P.gasLock = inp.gas > 0; } P.ground = false; P.airT += dt; }
  P.lastG = g0;
  if (P.ground) { const f = 0.75, gf = groundAt(P.x + Math.cos(P.yaw) * f, P.z - Math.sin(P.yaw) * f), gb = groundAt(P.x - Math.cos(P.yaw) * f, P.z + Math.sin(P.yaw) * f); P.pitch = lerp(wrapA(P.pitch), Math.atan2(gf - gb, f * 2), Math.min(1, dt * 14)); }
  P.wheel += P.speed * dt / model.r;
  window.P_RPM = P.rpm; engineSound(state === 'play', P.speed, thr > 0 ? thr : 0);
}
function collide(x, z, y) {
  for (const b of SOLID) if ((!b.bike || !P.foot) && y < b.h && x > b.x0 - 0.9 && x < b.x1 + 0.9 && z > b.z0 - 0.9 && z < b.z1 + 0.9) return true;
  for (const t of TREES) { const dx = x - t[0], dz = z - t[1]; if (dx * dx + dz * dz < 1.3 * t[2] * t[2] + 0.6 && y < hill(t[0], t[1]) + 3) return true; }
  return false;
}
function landed(impact, g0) {
  const f = 0.75, slope = Math.atan2(groundAt(P.x + Math.cos(P.yaw) * f, P.z - Math.sin(P.yaw) * f) - groundAt(P.x - Math.cos(P.yaw) * f, P.z + Math.sin(P.yaw) * f), f * 2);
  const diff = Math.abs(wrapA(P.pitch - slope)), flips = Math.floor(Math.abs(P.spin) / (PI * 2) + 0.2);
  if (diff > (S.assist ? 1.4 : 1.05)) { P.trick = null; P.done = []; crash(); return; }
  if (impact > 9) SFX.land();
  P.pitch = slope; P.pitchV = 0;
  if (flips > 0) { const pay = flips * (G.act && G.act.type === 'stunt' ? 45 : 20); bank(pay); toast((flips > 1 ? flips + 'X ' : '') + (P.spin > 0 ? 'BACKFLIP!' : 'FRONTFLIP!') + ' +$' + pay); SFX.flip(); }
  if (G.act && G.act.type === 'stunt' && P.airT > 0.6) { const tip = Math.round(P.airT * 12); G.act.tips += tip; popTxt('+$' + tip + ' AIR'); }
  const hard = impact / stats.soft;
  if (G.act && G.act.fragile && hard > 13) { const dmg = Math.min(40, (hard - 13) * 4); G.act.cargo = Math.max(0, G.act.cargo - dmg); if (dmg > 6) popTxt(G.act.type === 'pizza' ? 'CAREFUL WITH THE PIZZA!' : 'CAREFUL WITH THE BOX!'); }
  if (P.trick) { if (P.trick.t / P.trick.dur > 0.5) finishTrick(); else { P.trick = null; P.speed *= 0.65; popTxt('SKETCHY LANDING'); } }
  if (P.done.length) {
    const seen = {}; let sum = 0; for (const n of P.done) { sum += TRICKS[n].pts * (seen[n] ? 0.5 : 1); seen[n] = 1; }
    const mult = P.done.length, pay = Math.round(sum * mult * (G.act && G.act.type === 'stunt' ? 2.25 : 1));
    bank(pay); toast(P.done.join(' + ') + (mult > 1 ? ' x' + mult : '') + ' +$' + pay); SFX.flip();
    P.boostT = Math.max(P.boostT, 0.5); if (stats.nitro) P.nitro = Math.min(stats.nitro, P.nitro + 0.3 * mult);
    P.done = [];
  }
  P.spin = 0;
}
function crash() { wear(7); P.trick = null; P.crash = 1.1; P.speed = 0; P.vy = 5; SFX.crash(); toast(['OOPS!', 'WIPEOUT!', 'BONK!'][Math.random() * 3 | 0]); if (G.act && G.act.fragile) G.act.cargo = Math.max(0, G.act.cargo - 20); }

/* ================= ACTIVITIES ================= */
const RACES = [
  { id: 'hood',   name: 'NEIGHBORHOOD LOOP',   laps: 2, ai: 15, pay: [300, 150, 80],   path: [[-100, 0], [-160, 0], [-240, 0], [-240, 80], [-240, 160], [-160, 160], [-80, 160], [-80, 80], [-80, 0]], blurb: 'Two laps around the houses. Easy start.' },
  { id: 'mx',     name: 'MX PARK SCRAMBLE',    laps: 2, ai: 16.5, pay: [450, 220, 110],  path: [[185, -20], [245, -20], [300, -20], [300, -120], [300, -220], [240, -220], [185, -220], [185, -120]], blurb: 'Dirt jumps! Lean to land flat.' },
  { id: 'down',   name: 'DOWNTOWN DASH',       laps: 0, ai: 19.5, pay: [650, 320, 160],  path: [[0, -240], [0, -160], [80, -160], [80, -80], [-80, -80], [-80, 0], [-80, 80], [80, 80], [80, 160], [0, 160], [0, 240]], blurb: 'Point to point through the tall buildings.' },
  { id: 'hills',  name: 'HILL CLIMB',          laps: 0, ai: 18.5, pay: [900, 450, 220],  path: [[-200, 240], [-160, 290], [-90, 330], [-20, 360], [60, 330], [130, 375], [190, 320], [230, 262]], blurb: 'Up and over the hills past Grandma\'s.' },
  { id: 'gp',     name: 'CITY GRAND PRIX',     laps: 0, ai: 25,   pay: [1300, 650, 320], path: [[-240, -240], [-80, -240], [80, -240], [160, -240], [160, -120], [160, 0], [240, 0], [240, 120], [240, 240], [80, 240], [-80, 240], [-240, 240], [-240, 120], [-240, 0], [-240, -120], [-240, -240]], blurb: 'All the way around the city. Fastest rides only.' },
];
const JOBS = [
  { id: 'pizza',  name: 'PIZZA DELIVERY', x: -40, z: -4, blurb: 'Grab the pizza, deliver it fast. Hard landings smash it!', pay: 'Up to $400' },
  { id: 'mail',   name: 'MAIL RUN',       x: 40,  z: -4, blurb: 'Drop mail at 5 houses before time runs out.', pay: '$40 a house' },
  { id: 'stunt',  name: 'STUNT SHOW',     x: 240, z: -120, blurb: '60 seconds in the MX park. Flips and big air earn tips.', pay: '$45 a flip' },
  { id: 'lights', name: 'LIGHT DELIVERY', x: -40, z: 4,  blurb: "Take Christmas lights up to Grandma's on the hill. Don't break the box!", pay: 'Up to $600' },
];
const PADS = [];
function makePads() {
  const mk = (x, z, color, text, data) => {
    const y = groundAt(x, z), g = new THREE.Group(); g.position.set(x, y, z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.2, 28), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); ring.rotation.x = -PI / 2; ring.position.y = 0.08; g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 7, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = 3.5; g.add(beam);
    const l = label(text, color, 1.1); l.position.y = 8.2; g.add(l); scene.add(g);
    PADS.push({ x, z, g, beam, ...data });
  };
  mk(PERCI.x, PERCI.z, '#7cff6b', "PERCI'S GARAGE", { kind: 'garage', name: "PERCI'S GARAGE" });
  RACES.forEach((r, i) => mk(r.path[0][0], r.path[0][1] + (r.id === 'hood' ? 0 : 0), '#ffd60a', 'RACE: ' + r.name, { kind: 'race', def: r, idx: i, name: r.name }));
  JOBS.forEach((j) => mk(j.x, j.z, '#00e6ff', 'JOB: ' + j.name, { kind: 'job', def: j, name: j.name }));
}
// coins around the city
const COINS = []; let coinMesh = null;
function makeCoins() {
  const pts = [];
  for (const z of R) for (let x = -230; x <= 230; x += 22) if (!inPark(x, z)) pts.push([x + hash(x * z) * 6, z + (hash(x + z) - 0.5) * 6]);
  for (const x of R) for (let z = -230; z <= 230; z += 26) if (!inPark(x, z)) pts.push([x + (hash(x * 3 + z) - 0.5) * 6, z]);
  for (let i = 0; i < 40; i++) pts.push([PARK.x0 + 10 + hash(i * 5) * 130, PARK.z0 + 10 + hash(i * 9) * 200]);
  for (let i = 0; i < 40; i++) pts.push([-280 + hash(i * 6) * 560, 270 + hash(i * 2) * 150]);
  const sel = pts.filter((p, i) => hash(i * 1.7) < 0.55);
  sel.forEach(([x, z]) => COINS.push({ x, z, y: groundAt(x, z) + 1.3, got: 0 }));
  coinMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 14), new THREE.MeshLambertMaterial({ color: '#ffd60a', emissive: '#6a4a00' }), COINS.length); scene.add(coinMesh);
}
const _o = new THREE.Object3D();
function updateCoins(t) {
  for (let i = 0; i < COINS.length; i++) {
    const c = COINS[i];
    if (c.got && t > c.got) c.got = 0;
    if (!c.got && state === 'play' && !P.crash) { const dx = c.x - P.x, dz = c.z - P.z, dy = c.y - (P.y + 0.8); if (dx * dx + dz * dz < 5.5 && Math.abs(dy) < 2.2) { c.got = t + 90; bank(5); SFX.coin(); } }
    _o.position.set(c.x, c.got ? -50 : c.y + Math.sin(t * 2 + i) * 0.2, c.z); _o.rotation.set(PI / 2, 0, t * 3 + i); _o.scale.setScalar(1); _o.updateMatrix(); coinMesh.setMatrixAt(i, _o.matrix);
  }
  coinMesh.instanceMatrix.needsUpdate = true;
}
const G = { act: null, target: null, earned: 0 };
function bank(n) { if (G.act) G.act.earned = (G.act.earned || 0) + n; else addMoney(n); }

// checkpoint rings
const ringGeo = new THREE.TorusGeometry(4.6, 0.45, 8, 28);
const ringA = new THREE.MeshBasicMaterial({ color: '#ffd60a' }), ringB = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 }), ringF = new THREE.MeshBasicMaterial({ color: '#7cff6b' });
const RINGS = [new THREE.Mesh(ringGeo, ringA), new THREE.Mesh(ringGeo, ringB)]; RINGS.forEach((r) => { r.visible = false; scene.add(r); });
function showRings(a, b, finish) {
  const put = (m, p, q) => { if (!p) { m.visible = false; return; } m.visible = true; m.position.set(p[0], groundAt(p[0], p[1]) + 3.4, p[1]); m.rotation.set(0, q ? Math.atan2(-(q[1] - p[1]), q[0] - p[0]) + PI / 2 : 0, 0); };
  RINGS[0].material = finish ? ringF : ringA; put(RINGS[0], a, b); put(RINGS[1], b, null);
}
const AIS = [];
function startRace(def) {
  closeAll(); clearAct();
  const path = def.path, loop = def.laps > 0, cps = [];
  for (let l = 0; l < Math.max(1, def.laps); l++) for (let i = 1; i < path.length; i++) cps.push(path[i]);
  if (loop) cps.push(path[0]);
  const [x0, z0] = path[0], [x1, z1] = path[1], yaw = Math.atan2(-(z1 - z0), x1 - x0);
  placePlayer(x0, z0, yaw);
  const others = ['trex', 'revi', 'tunka'].filter((k) => k !== S.rider).map((k) => RIDERS[k]);
  const cols = [['#ffd60a', 'flames'], ['#7cff6b', 'camo'], ['#00e6ff', 'lightning']], vf = ['trail', 'quad', 'moto'];
  // path as a polyline the AI follows
  const poly = []; for (let l = 0; l < Math.max(1, def.laps); l++) for (let i = 0; i < path.length; i++) if (l === 0 || i > 0) poly.push(path[i]); if (loop) poly.push(path[0]);
  const segs = []; let total = 0; for (let i = 1; i < poly.length; i++) { const L = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); segs.push(L); total += L; }
  others.forEach((rd, i) => { const m = buildVehicle(vf[i], { body: cols[i][0], accent: '#14092a', design: cols[i][1], rims: '#c8ccd4', num: String(10 + i * 11) }, rd); scene.add(m.root); scene.add(m.shadow); const tag = label(rd.name, '#ffffff', 0.7); tag.position.y = 2.9; m.root.add(tag); AIS.push({ m, s: -4 - i * 4, side: (i - 1) * 2.4, v: 0, skill: [0.93, 0.99, 1.04][i], ph: hash(i * 7) * 6, fin: null, wheel: 0 }); });
  G.act = { type: 'race', def, cps, cpi: 0, t: 0, earned: 0, poly, segs, total };
  freeze = 3.2; countdown();
}
function countdown() { let n = 3; toast('3'); SFX.beep(); const iv = setInterval(() => { n--; if (n > 0) { toast(String(n)); SFX.beep(); } else { toast('GO!'); SFX.go(); clearInterval(iv); } }, 1000); }
function aiPos(a) {
  const A = G.act; let s = clamp(a.s, 0, A.total), i = 0; while (i < A.segs.length - 1 && s > A.segs[i]) { s -= A.segs[i]; i++; }
  const p = A.poly[i], q = A.poly[i + 1], t = clamp(s / A.segs[i], 0, 1), dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) || 1;
  return { x: p[0] + dx * t + (-dz / L) * a.side * 0 + (dz / L) * a.side, z: p[1] + dz * t - (dx / L) * a.side, yaw: Math.atan2(-dz, dx) };
}
function startJob(def) {
  closeAll(); clearAct();
  const fronts = HOUSE_FRONTS.filter((h) => !h.perci);
  if (def.id === 'pizza') { const d = pickPlace((p) => p.kind === 'house' && p.name !== "PERCI'S HOUSE"); const dist = Math.hypot(d.x - def.x, d.z - def.z); G.act = { type: 'pizza', def, to: d, dest: [d.x, d.z], time: 25 + dist / 8, t: 0, cargo: 100, fragile: 1, earned: 0 }; toast('PIZZA TO ' + d.name + '!'); }
  else if (def.id === 'lights') { const to = Math.random() < 0.35 ? PLACES.find((p) => p.name === "GRANDMA'S HOUSE") : pickPlace((p) => p.kind === 'house' && p.name !== "PERCI'S HOUSE"), dist = Math.hypot(to.x - def.x, to.z - def.z); G.act = { type: 'lights', def, to, dest: [to.x, to.z], time: 30 + dist / 8, t: 0, cargo: 100, fragile: 1, earned: 0 }; toast('LIGHTS TO ' + to.name + '!'); }
  else if (def.id === 'mail') { const pick = [...fronts].sort(() => Math.random() - 0.5).slice(0, 5); G.act = { type: 'mail', def, stops: pick.map((h) => [h.x, h.z]), done: 0, time: 120, t: 0, earned: 0 }; toast('MAIL RUN!'); }
  else if (def.id === 'stunt') { G.act = { type: 'stunt', def, time: 60, t: 0, tips: 0, earned: 0 }; toast('SHOW TIME!'); }
  G.target = null;
}
function clearAct() { for (const a of AIS) { scene.remove(a.m.root); scene.remove(a.m.shadow); } AIS.length = 0; G.act = null; showRings(null, null); destMark.visible = false; $('meter').style.display = 'none'; }
const destMark = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#7cff6b', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })); b.position.y = 20; destMark.add(b); const r = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.2, 28), new THREE.MeshBasicMaterial({ color: '#7cff6b', side: THREE.DoubleSide })); r.rotation.x = -PI / 2; r.position.y = 0.1; destMark.add(r); destMark.visible = false; scene.add(destMark); }
function setDest(p) { if (!p) { destMark.visible = false; return; } destMark.visible = true; destMark.position.set(p[0], groundAt(p[0], p[1]), p[1]); }

function updateAct(dt) {
  const A = G.act; if (!A) return;
  if (freeze > 0) { freeze -= dt; } else A.t += dt;
  if (A.type === 'race') {
    const cp = A.cps[A.cpi], next = A.cps[A.cpi + 1];
    showRings(cp, next, A.cpi === A.cps.length - 1);
    if (cp && Math.hypot(P.x - cp[0], P.z - cp[1]) < 7.5) { A.cpi++; SFX.ring(); if (A.cpi >= A.cps.length) return finishRace(); }
    for (const a of AIS) {
      if (freeze > 0) { a.v = 0; } else { const tgt = A.def.ai * a.skill * (1 + 0.06 * Math.sin(A.t * 0.6 + a.ph)); const me = progress(), gap = a.s - me; a.v = lerp(a.v, tgt * (gap > 60 ? 0.9 : gap < -60 ? 1.1 : 1), dt * 1.5); a.s += a.v * dt; }
      if (a.fin === null && a.s >= A.total) a.fin = A.t;
      const p = aiPos(a), y = groundAt(p.x, p.z); a.wheel += a.v * dt / a.m.r;
      a.m.root.position.set(p.x, y, p.z); a.m.root.rotation.set(0, p.yaw, Math.atan2(groundAt(p.x + Math.cos(p.yaw), p.z - Math.sin(p.yaw)) - groundAt(p.x - Math.cos(p.yaw), p.z + Math.sin(p.yaw)), 2));
      a.m.wheels.forEach((w) => (w.rotation.z = -a.wheel)); a.m.shadow.position.set(p.x, y + 0.05, p.z);
    }
  } else if (A.type === 'delivery') { return updateDelivery(A);
  } else if (A.type === 'pizza' || A.type === 'lights') {
    setDest(A.dest); G.target = A.dest;
    if (Math.hypot(P.x - A.dest[0], P.z - A.dest[1]) < 5) return finishJob(true);
    if (A.cargo <= 0 || A.t >= A.time) return finishJob(false);
  } else if (A.type === 'mail') {
    const s = A.stops[A.done]; setDest(s); G.target = s;
    if (s && Math.hypot(P.x - s[0], P.z - s[1]) < 5) { A.done++; A.earned += 40; popTxt('MAIL! +$40'); SFX.coin(); if (A.done >= A.stops.length) return finishJob(true); }
    if (A.t >= A.time) return finishJob(false);
  } else if (A.type === 'stunt') { G.target = null; if (A.t >= A.time) return finishJob(true); }
}
function progress() { const A = G.act; if (!A || A.type !== 'race') return 0; let d = 0; const pts = [A.poly[0], ...A.cps]; for (let i = 0; i < A.cpi; i++) d += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); const c = A.cps[A.cpi], prev = pts[A.cpi]; if (c) d += Math.hypot(c[0] - prev[0], c[1] - prev[1]) - Math.hypot(c[0] - P.x, c[1] - P.z); return d; }
function finishRace() {
  const A = G.act, place = 1 + AIS.filter((a) => a.fin !== null).length, d = A.def, idx = RACES.indexOf(d);
  const prize = place <= 3 ? d.pay[place - 1] : 40, total = prize + A.earned; addMoney(total);
  let sub = 'Time ' + tfmt(A.t) + ' · prize $' + prize + (A.earned ? ' · coins + flips $' + A.earned : '');
  const b = S.best[d.id]; if (!b || place < b.place || (place === b.place && A.t < b.time)) S.best[d.id] = { place, time: A.t };
  if (place <= 3 && S.unlocked < idx + 2 && RACES[idx + 1]) { S.unlocked = idx + 2; sub += ' · NEW RACE UNLOCKED: ' + RACES[idx + 1].name; refreshPads(); }
  save(); result(['1ST!', '2ND!', '3RD!', '4TH'][place - 1], place === 1 ? 'YOU WON ' + d.name + '!' : place <= 3 ? 'On the podium!' : 'Upgrade your ride in the garage and try again!', total, sub, () => startRace(d));
}
function finishJob(ok) {
  const A = G.act; let big = 'DONE!', line = '', pay = A.earned || 0;
  if (A.type === 'pizza') { if (ok) { pay += Math.round(120 + A.cargo * 2 + Math.max(0, A.time - A.t) * 3); big = 'DELIVERED!'; line = 'They loved it! Pizza ' + Math.round(A.cargo) + '% perfect.'; } else { pay += 20; big = A.cargo <= 0 ? 'SMASHED!' : "TIME'S UP!"; line = A.cargo <= 0 ? 'Smoother landings next time!' : 'The pizza got cold.'; } }
  else if (A.type === 'lights') { if (ok) { pay += Math.round(180 + A.cargo * 3 + Math.max(0, A.time - A.t) * 3); big = 'LIGHTS DELIVERED!'; line = "Grandma's house is glowing! Box " + Math.round(A.cargo) + '% safe.'; } else { pay += 20; big = A.cargo <= 0 ? 'BOX BROKE!' : "TIME'S UP!"; line = 'Take it easy on the landings.'; } }
  else if (A.type === 'mail') { if (A.done === A.stops.length) { pay += 100; line = 'Every house! +$100 bonus'; big = 'ALL DELIVERED!'; } else { line = A.done + ' of ' + A.stops.length + ' houses.'; big = 'MAIL DONE'; } }
  else if (A.type === 'stunt') { pay += A.tips; big = 'SHOW OVER!'; line = 'Tips from the crowd: $' + A.tips; }
  else if (A.type === 'delivery') { const o = A.offer; if (ok) { const bonus = Math.round((A.fragile ? A.cargo * 0.4 : 0) + Math.max(0, A.time - A.t) * 1.5); pay += bonus; big = o.to.length > 1 ? 'ROUTE COMPLETE!' : 'DELIVERED!'; line = o.to.length + ' stop' + (o.to.length > 1 ? 's' : '') + ' done' + (bonus ? ' · +$' + bonus + ' speed' + (A.fragile ? ' + care' : '') + ' bonus' : ''); } else { big = A.cargo <= 0 ? (o.melt ? 'IT ALL MELTED!' : 'SMASHED!') : "TIME'S UP!"; line = A.stop + ' of ' + o.to.length + ' stops delivered.'; } addMoney(pay); return result(big, line, pay, o.title, null); }
  addMoney(pay); const def = A.def; result(big, line, pay, '', () => startJob(def));
}
let againFn = null;
function result(big, line, pay, sub, again) {
  againFn = again; $('resAgain').style.display = again ? '' : 'none'; clearAct(); $('resBig').textContent = big; $('resLine').textContent = line; $('resCash').textContent = '+$' + fmt(pay); $('resSub').textContent = sub; $('mResult').classList.add('on'); state = 'menu'; engineSound(false, 0, 0);
}
const tfmt = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '.' + Math.floor((t % 1) * 10);
function refreshPads() { for (const p of PADS) if (p.kind === 'race') p.g.visible = p.idx < S.unlocked; }

/* ================= HUD + MAP ================= */
let toastT = 0; function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; toastT = 1.3; }
const pops = []; function popTxt(t) { toast(t); }
const mini = $('mini'), mg = mini.getContext('2d'), MAPW = 236, sx = (x) => (x - BOUND.x0) / (BOUND.x1 - BOUND.x0) * MAPW, sz = (z) => (z - BOUND.z0) / (BOUND.z1 - BOUND.z0) * MAPW;
let mapBase = null;
function drawMapBase() {
  const c = document.createElement('canvas'); c.width = c.height = MAPW; const g = c.getContext('2d');
  g.fillStyle = '#4aa03a'; g.fillRect(0, 0, MAPW, MAPW); g.fillStyle = '#8a9a4a'; g.fillRect(0, sz(250), MAPW, MAPW - sz(250));
  g.fillStyle = '#a8743e'; g.fillRect(sx(PARK.x0), sz(PARK.z0), sx(PARK.x1) - sx(PARK.x0), sz(PARK.z1) - sz(PARK.z0));
  g.fillStyle = '#d8d0e8'; for (const b of SOLID) g.fillRect(sx(b.x0), sz(b.z0), Math.max(1, sx(b.x1) - sx(b.x0)), Math.max(1, sz(b.z1) - sz(b.z0)));
  g.strokeStyle = '#2a2a34'; g.lineWidth = 4; for (const r of R) { g.beginPath(); g.moveTo(sx(-247), sz(r)); g.lineTo(sx(247), sz(r)); g.stroke(); g.beginPath(); g.moveTo(sx(r), sz(-247)); g.lineTo(sx(r), sz(247)); g.stroke(); }
  mapBase = c;
}
function drawMap() {
  // map follows the player, rotated so "up" is the way you're facing
  const g = mg, Z = 2.4; g.save(); g.clearRect(0, 0, MAPW, MAPW); g.beginPath(); g.arc(MAPW / 2, MAPW / 2, MAPW / 2, 0, 7); g.clip();
  g.fillStyle = '#3a8a2a'; g.fillRect(0, 0, MAPW, MAPW);
  g.translate(MAPW / 2, MAPW / 2); g.rotate(P.yaw - PI / 2); g.scale(Z, Z); g.translate(-sx(P.x), -sz(P.z)); g.drawImage(mapBase, 0, 0);
  const dot = (x, z, c, r) => { g.fillStyle = c; g.beginPath(); g.arc(sx(x), sz(z), r / Z, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5 / Z; g.stroke(); };
  for (const p of PADS) if (p.g.visible) dot(p.x, p.z, p.kind === 'garage' ? '#7cff6b' : p.kind === 'race' ? '#ffd60a' : '#00e6ff', 5);
  if (window.CREW) for (const f of window.CREW.others().values()) if (f.s) dot(f.s.x, f.s.z, '#ff78c8', 5);
  const tgt = curTarget(); if (tgt) dot(tgt[0], tgt[1], '#ff2a3a', 7);
  g.restore();
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(MAPW / 2, MAPW / 2 - 12); g.lineTo(MAPW / 2 + 8, MAPW / 2 + 9); g.lineTo(MAPW / 2, MAPW / 2 + 4); g.lineTo(MAPW / 2 - 8, MAPW / 2 + 9); g.closePath(); g.fill(); g.stroke();
}
function curTarget() { const A = G.act; if (A && A.type === 'race') return A.cps[A.cpi]; if (A && A.dest) return A.dest; if (A && A.stops) return A.stops[A.done]; return G.target; }
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 4), new THREE.MeshBasicMaterial({ color: '#ffd60a' })); arrow.rotation.order = 'YXZ'; scene.add(arrow);
let nearPad = null;
function hud() {
  const A = G.act, main = $('hMain'), sub = $('hSub');
  if (!A) { main.innerHTML = '$' + fmt(S.money) + '<small>BIKE BUCKS</small>'; sub.style.display = ''; sub.innerHTML = Math.round(Math.abs(P.speed) * 2.237) + '<small>MPH' + (condOf() < 90 ? ' · 🔧 ' + Math.round(condOf()) + '%' : '') + '</small>'; }
  else if (A.type === 'race') { const me = progress(), place = 1 + AIS.filter((a) => a.s > me).length; main.innerHTML = ['1ST', '2ND', '3RD', '4TH'][place - 1] + '<small>PLACE</small>'; sub.style.display = ''; sub.innerHTML = tfmt(A.t) + '<small>RING ' + Math.min(A.cpi + 1, A.cps.length) + ' / ' + A.cps.length + '</small>'; }
  else { const left = Math.max(0, A.time - A.t); main.innerHTML = Math.ceil(left) + 's<small>TIME LEFT</small>'; sub.style.display = ''; sub.innerHTML = A.type === 'mail' ? A.done + '/' + A.stops.length + '<small>HOUSES</small>' : A.type === 'stunt' ? '$' + (A.tips + (A.earned || 0)) + '<small>TIPS</small>' : Math.round(Math.hypot(P.x - A.dest[0], P.z - A.dest[1])) + 'm<small>TO GO</small>'; }
  const m = $('meter'); if (A && A.fragile) { m.style.display = 'flex'; $('meterLab').textContent = A.type === 'pizza' ? 'PIZZA' : A.type === 'delivery' ? A.offer.item : 'LIGHTS BOX'; $('meterBar').style.width = A.cargo + '%'; } else m.style.display = 'none';
  $('pNitro').classList.toggle('on', !!stats.nitro); $('pNitro').textContent = stats.nitro ? 'NITRO ' + Math.round(P.nitro / stats.nitro * 100) + '%' : '';
  $('gN').textContent = P.rev ? 'R' : P.gear; $('pRev').classList.toggle('on', !!P.rev); $('pRev').textContent = P.rev ? 'D' : 'R'; $('gMode').textContent = S.gear === 'auto' ? 'AUTO' : 'MANUAL'; $('gearbox').classList.toggle('man', S.gear === 'manual');
  const rb = $('rpmBar'); rb.style.width = Math.round(clamp(P.rpm, 0, 1) * 100) + '%'; rb.classList.toggle('red', P.rpm > 0.93);
  $('pTrick').classList.toggle('ready', !P.ground && !P.trick);
  // pads
  nearPad = null; if (!A) for (const p of PADS) if (p.g.visible && Math.hypot(P.x - p.x, P.z - p.z) < 5) nearPad = p;
  if (P.foot) nearPad = null; const door = nearDoor();
  const act = $('act'); act.classList.toggle('on', !!(nearPad || door || (JOB && JOB.prompt))); const sp = JOB ? '' : storePrompt(); act.classList.toggle('on', !!(nearPad || (JOB && JOB.prompt) || sp)); if (JOB) { if (JOB.prompt) act.textContent = JOB.prompt; } else if (sp) act.textContent = sp; else if (door) act.textContent = 'GO INTO ' + door.store.name + (mobile ? '' : '  [' + keyName(BIND.start[0]) + ']'); else if (nearPad) act.textContent = (nearPad.kind === 'garage' ? 'OPEN GARAGE' : 'START ' + nearPad.name) + (mobile ? '' : '  [' + keyName(BIND.start[0]) + ']');
  $('pExit').textContent = P.foot ? 'RIDE' : 'OFF'; document.body.classList.toggle('onfoot', !!P.foot); $('pGas').textContent = P.foot ? 'WALK' : 'GAS'; $('pBrake').textContent = P.foot ? 'BACK' : 'BRAKE'; $('pHop').textContent = P.foot ? 'JUMP' : 'HOP';
  $('hint').textContent = !A && !nearPad && !G.target && hudT < 12 ? (mobile ? 'Ride to a glowing pad to start a race or job. Tap MAP to find places.' : 'Ride to a glowing pad to start a race or job. Press ' + keyName(BIND.map[0]) + ' for the map.') : nearPad && nearPad.def ? nearPad.def.blurb : '';
  if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) $('toast').style.opacity = 0; }
}
let hudT = 0;
$('act').onclick = () => { if (JOB) return; if (storeUse()) return; const dr = nearDoor(); if (dr) { audio(); openStore(dr.store); return; } if (!nearPad) return; audio(); if (nearPad.kind === 'garage') openGarage(); else if (nearPad.kind === 'race') startRace(nearPad.def); else startJob(nearPad.def); };
function gpsList() {
  const el = $('gpsList'); el.innerHTML = '';
  const add = (name, sub, right, x, z, lock) => { const b = document.createElement('button'); if (lock) b.className = 'lock'; b.innerHTML = `<div><b>${name}</b>${sub}</div><span>${right}</span>`; b.onclick = () => { if (lock) return; G.target = [x, z]; $('mGps').classList.remove('on'); state = 'play'; toast('FOLLOW THE ARROW'); }; el.appendChild(b); };
  add("PERCI'S GARAGE", 'Upgrades + paint', 'GARAGE', PERCI.x, PERCI.z);
  RACES.forEach((r, i) => { const b = S.best[r.id]; add('RACE: ' + r.name, r.blurb, i < S.unlocked ? (b ? 'BEST ' + ['1ST', '2ND', '3RD', '4TH'][b.place - 1] : '1st $' + r.pay[0]) : 'LOCKED', r.path[0][0], r.path[0][1], i >= S.unlocked); });
  JOBS.forEach((j) => add('JOB: ' + j.name, j.blurb, j.pay, j.x, j.z));
  REPAIRS.forEach((r) => add(r.name + ' · ' + r.where, 'Repairs · install parts · engine swaps · spawn', 'REPAIR', 256, r.z));
  add('ZEV PARTS', 'Engine parts, tires, shocks, brakes', 'PARTS', 256, PARTS_STORE.z);
  STORES.forEach((st) => add(st.name, 'Walk in · job: ' + st.job, 'STORE', -256, st.z));
}

/* ================= PARTICLES ================= */
const NP = 220, pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), PART = [];
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.9, map: GLOWT, vertexColors: true, transparent: true, depthWrite: false, opacity: 0.75 })); pts.frustumCulled = false; scene.add(pts);
for (let i = 0; i < NP; i++) PART.push({ life: 0 });
let pIdx = 0; const _c = new THREE.Color();
function emit(x, y, z, vx, vy, vz, life, col) { const p = PART[pIdx = (pIdx + 1) % NP]; Object.assign(p, { x, y, z, vx, vy, vz, life, max: life }); _c.set(col); p.r = _c.r; p.g = _c.g; p.b = _c.b; }
function updateParts(dt) {
  for (let i = 0; i < NP; i++) { const p = PART[i]; if (p.life > 0) { p.life -= dt; p.vy -= 2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } const a = Math.max(0, p.life / (p.max || 1)); pPos[i * 3] = p.x || 0; pPos[i * 3 + 1] = p.life > 0 ? p.y : -99; pPos[i * 3 + 2] = p.z || 0; pCol[i * 3] = (p.r || 0) * a; pCol[i * 3 + 1] = (p.g || 0) * a; pCol[i * 3 + 2] = (p.b || 0) * a; }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}
function riderFx(dt) {
  if (state !== 'play') return; const fx = Math.cos(P.yaw), fz = -Math.sin(P.yaw), rx = P.x - fx * 0.75, rz = P.z - fz * 0.75;
  if (P.ground && Math.abs(P.speed) > 4 && Math.random() < 0.7) { const onDirt = inPark(P.x, P.z) || P.z > 246; emit(rx, P.y + 0.15, rz, -fx * 1.5 + (Math.random() - 0.5) * 2, 1 + Math.random(), -fz * 1.5 + (Math.random() - 0.5) * 2, 0.7, onDirt ? '#c8945a' : '#9a8aa8'); }
  if (inp.nitro && P.nitro > 0 && (inp.gas || inp.jy < 0)) for (let k = 0; k < 2; k++) emit(rx - fx * 0.3, P.y + 0.55, rz - fz * 0.3, -fx * 6 + (Math.random() - 0.5), (Math.random() - 0.5), -fz * 6 + (Math.random() - 0.5), 0.25, k ? '#00e6ff' : '#ffffff');
}

/* ================= CAMERA + FRIENDS + LOOP ================= */
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let camRoom = null, cullT = 9;
let state = 'title';
function updateCamera(dt) {
  if (window.__shot) return;
  if (state === 'title' || state === 'garage') { const t = performance.now() / 1000 * 0.05; camera.position.set(Math.cos(t) * 230, 95, Math.sin(t) * 230 + 40); camera.lookAt(0, 0, 40); return; }
  const fx = Math.cos(P.yaw), fz = -Math.sin(P.yaw), sp = clamp(Math.abs(P.speed) / 30, 0, 1), d = P.foot ? 4.2 : (VEH[S.veh].kind === 'mini' ? 5.4 : 6.4) + sp * 1.6, h = P.foot ? 2.3 : 2.8 + sp * 0.4;
  const fov = (innerWidth < innerHeight ? 78 : 62) + sp * 12; if (Math.abs(camera.fov - fov) > 0.3) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
  const want = new THREE.Vector3(P.x - fx * d, Math.max(P.y + h, groundAt(P.x - fx * d, P.z - fz * d) + 1.5), P.z - fz * d);
  let room = P.foot && insideOf(P.x, P.z); if (room && Math.abs(P.x - room.fx) < 2.6) room = null;   // at the doorway the camera stays outside and looks in through the glass
  if (room) {
    const m = 0.7, lim = (p, f, lo, hi) => (f > 1e-4 ? (p - (lo + m)) / f : f < -1e-4 ? (p - (hi - m)) / f : 99);
    let dd = Math.max(0.4, Math.min(3.2, lim(P.x, fx, room.x0, room.x1), lim(P.z, fz, room.z0, room.z1)));
    const hy = dd < 1.8 ? P.y + 2.9 : P.y + 2.2;   // tight spot: lift the camera and look down over the shoulder
    want.set(P.x - fx * dd, Math.min(hy, room.H - 0.4), P.z - fz * dd);
    if (camRoom !== room) camPos.copy(want);   // just walked in: jump inside instead of sliding through the wall
  }
  camRoom = room || null;
  camPos.lerp(want, 1 - Math.exp(-dt * 5)); if (room) { camPos.lerp(want, Math.min(1, dt * 8)); camPos.x = clamp(camPos.x, room.x0 + 0.5, room.x1 - 0.5); camPos.z = clamp(camPos.z, room.z0 + 0.5, room.z1 - 0.5); camPos.y = Math.min(camPos.y, room.H - 0.3); } camLook.lerp(new THREE.Vector3(P.x + fx * 3, P.y + 1.3, P.z + fz * 3), 1 - Math.exp(-dt * 8));
  camera.position.copy(camPos); camera.lookAt(camLook); camera.rotateZ(-P.lean * 0.2 * clamp(Math.abs(P.speed) / 12, 0, 1));
}
const FRIENDS = new Map();
function updateFriends(dt) {
  if (!window.CREW) return; const others = window.CREW.others();
  for (const [id, f] of FRIENDS) if (!others.has(id)) { scene.remove(f.m.root); scene.remove(f.m.shadow); FRIENDS.delete(id); }
  for (const [id, o] of others) {
    if (!o.s || !o.look) continue;
    const key = JSON.stringify(o.look); let f = FRIENDS.get(id);
    if (!f || f.key !== key) { if (f) { scene.remove(f.m.root); scene.remove(f.m.shadow); } const lk = o.look, vid = VEH[lk.vid] ? lk.vid : 'mini'; const m = buildVehicle(vid, Object.assign({}, PAINT0, lk.paint || {}), Object.assign({}, CUSTOM0, lk.rider || {})); const tag = label(o.name, '#ff78c8', 0.7); tag.position.y = 2.9; m.root.add(tag); scene.add(m.root); scene.add(m.shadow); f = { m, key, x: o.s.x, y: o.s.y, z: o.s.z, yaw: o.s.yaw, w: 0 }; FRIENDS.set(id, f); }
    const k = 1 - Math.exp(-dt * 10); f.x = lerp(f.x, o.s.x, k); f.y = lerp(f.y, o.s.y, k); f.z = lerp(f.z, o.s.z, k); f.yaw = f.yaw + wrapA(o.s.yaw - f.yaw) * k; f.w += (o.s.sp || 0) * dt / f.m.r;
    f.m.root.position.set(f.x, f.y, f.z); f.m.root.rotation.set(o.s.lean || 0, f.yaw, o.s.pitch || 0); f.m.wheels.forEach((w) => (w.rotation.z = -f.w)); f.m.shadow.position.set(f.x, groundAt(f.x, f.z) + 0.05, f.z);
  }
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  try {
    if (state === 'play') {
      hudT += dt; pollPad(); updateOffers(dt); if (!window.__shot) { if (P.foot) { walkPhysics(dt); updateWork(dt); storeTick(); } else physics(dt); } updateAct(dt);
      perf.n++; perf.t += dt; if (perf.t > 4) { const f = perf.n / perf.t; perf.n = perf.t = 0; if (f < 30 && perf.step < 2) { perf.step++; if (perf.step === 1) renderer.setPixelRatio(1); else { renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; }); } } }
      if (model.rider) model.rider.visible = !P.foot;   // nobody sits on the bike while you walk
      if (!P.foot) { model.root.position.set(P.x, P.y, P.z); model.root.rotation.set(P.lean, P.yaw, P.pitch); model.wheels.forEach((w) => (w.rotation.z = -P.wheel)); trickPose();
      model.shadow.position.set(P.x, groundAt(P.x, P.z) + 0.05, P.z); } model.shadow.visible = !renderer.shadowMap.enabled || P.y - groundAt(P.x, P.z) > 1.5;
      const tgt = curTarget(); arrow.visible = !!tgt && Math.hypot(tgt[0] - P.x, tgt[1] - P.z) > 9;
      if (arrow.visible) { arrow.position.set(P.x, P.y + 3.6 + Math.sin(t * 4) * 0.15, P.z); arrow.rotation.set(0, Math.atan2(-(tgt[1] - P.z), tgt[0] - P.x), -PI / 2); }
      if (G.target && Math.hypot(G.target[0] - P.x, G.target[1] - P.z) < 8 && !G.act) G.target = null;
      for (const p of PADS) p.beam.rotation.y = t;
      hud(); drawMap();
      if (window.CREW) window.CREW.sendPos({ x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), yaw: +P.yaw.toFixed(3), pitch: +P.pitch.toFixed(3), lean: +P.lean.toFixed(3), sp: +P.speed.toFixed(1) });
    } else arrow.visible = false;
    updateCoins(t); updateFriends(dt); if (state !== 'garage') { updateTraffic(dt); updatePeds(dt); if ((cullT += dt) > 0.4) { cullT = 0; cullInteriors(); } } updateCamera(dt);
    if ((dnT += dt) > 2) { dnT = 0; dayNight(); } updateWeatherFx(dt);
    skyDome.position.copy(camera.position); sunGlow.position.copy(camera.position).addScaledVector(SUN_DIR, 500);
    followSun(state === 'play' ? P.x : camera.position.x * 0.3, 0, state === 'play' ? P.z : camera.position.z * 0.3 + 30); riderFx(dt); updateParts(dt);
    renderer.render(scene, camera);
    if (state === 'garage') renderPreview(t);
  } catch (e) { console.error(e); }
}


/* ================= TOWN: stores with jobs, traffic, people, walking on foot =================
   West side of the city (along the x = -240 road): two gas stations, FRESH MART, BURGER BLAST, ZEV MOTORS, SUNNY SCOOPS.
   Get off your ride (C), walk in (ENTER), and work a shift for Bike Bucks. Cars drive the streets, people walk the sidewalks. */
const STORES = [
  { id: 'gas1', name: 'GAS N GO', kind: 'gas', z: -200, col: '#d62a35', sign: '#ffffff', job: 'PUMP ATTENDANT', blurb: 'Fill each car to the exact amount.' },
  { id: 'mart', name: 'FRESH MART', kind: 'grocery', z: -120, col: '#2a9e5a', sign: '#ffffff', job: 'BAG BOY / BAG GIRL', blurb: 'Bag the groceries in the right bag.' },
  { id: 'burger', name: 'BURGER BLAST', kind: 'food', z: -40, col: '#ff8a00', sign: '#14092a', job: 'GRILL COOK', blurb: 'Build the burgers on the tickets.' },
  { id: 'motors', name: 'ZEV MOTORS', kind: 'shop', z: 40, col: '#14092a', sign: '#00e6ff', job: 'BIKE DETAILER', blurb: 'Scrub the mud off customer bikes.' },
  { id: 'scoops', name: 'SUNNY SCOOPS', kind: 'scoops', z: 120, col: '#ff78c8', sign: '#ffffff', job: 'SCOOPER', blurb: 'Stack the cones just like the order.' },
  { id: 'gas2', name: 'FUEL STOP', kind: 'gas', z: 200, col: '#2a6fd6', sign: '#ffd60a', job: 'PUMP ATTENDANT', blurb: 'Fill each car to the exact amount.' },
];
const DOORS = [];
const LOT = { x0: -297, x1: -250 };
function signTex(text, bg, fg) { return textTex(text, 512, 128, bg, fg); }
function buildTown() {
  const asphalt = surf(smat2('#8a8a90', 0.9), 'asphalt'), conc = surf(smat2('#ffffff', 0.85), 'concrete');
  for (const s of STORES) {
    const z = s.z, cx = (LOT.x0 + LOT.x1) / 2, g = new THREE.Group(); scene.add(g);
    const lot = new THREE.Mesh(new THREE.BoxGeometry(LOT.x1 - LOT.x0 + 2, 0.06, 56), asphalt); lot.position.set(cx, 0.03, z); lot.receiveShadow = true; g.add(lot);
    for (let i = -3; i <= 3; i++) { const ln = new THREE.Mesh(new THREE.BoxGeometry(5, 0.02, 0.15), smat2('#e8e8e8', 0.7)); ln.position.set(-262, 0.07, z + i * 3.2); g.add(ln); }
    const bx = -285, bw = 22, bd = s.kind === 'gas' ? 22 : 34, bh = s.kind === 'shop' ? 8 : 6.5;
    const awn = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, bd), smat2(s.col, 0.6)); awn.position.set(bx + bw / 2 + 1.2, bh * 0.72, z); awn.rotation.z = -0.25; g.add(awn);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 1.0, bd + 0.4), smat2(s.col, 0.5)); trim.position.set(bx, bh + 0.5, z); g.add(trim);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(bd * 0.8, bd * 0.2), new THREE.MeshBasicMaterial({ map: signTex(s.name, s.col, s.sign) })); sg.position.set(bx + bw / 2 + 0.25, bh + 0.5, z); sg.rotation.y = PI / 2; g.add(sg);
    // tall roadside sign
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 8), smat2('#6a6e78', 0.4)); pole.position.set(-252, 4.5, z + 24); g.add(pole); solid(-252, z + 24, 0.8, 0.8, 9);
    const ps = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.4, 6), smat2(s.col, 0.5)); ps.position.set(-252, 9.5, z + 24); g.add(ps);
    for (const side of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2), new THREE.MeshBasicMaterial({ map: signTex(s.name, s.col, s.sign) })); pl.position.set(-252 + side * 0.26, 9.5, z + 24); pl.rotation.y = side * PI / 2; g.add(pl); }
    if (s.kind === 'gas') {   // canopy + pumps
      const cy = 5.4, can = new THREE.Mesh(new THREE.BoxGeometry(14, 0.9, 20), smat2('#f4f4f4', 0.5)); can.position.set(-264, cy, z); can.castShadow = true; g.add(can);
      const band = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.5, 20.2), smat2(s.col, 0.4)); band.position.set(-264, cy - 0.2, z); g.add(band);
      const under = new THREE.Mesh(new THREE.PlaneGeometry(13, 19), new THREE.MeshBasicMaterial({ color: '#fffbe8' })); under.rotation.x = PI / 2; under.position.set(-264, cy - 0.46, z); g.add(under);
      for (const dz of [-6, 6]) { const col = new THREE.Mesh(new THREE.BoxGeometry(0.6, cy, 0.6), smat2('#d8d8d8', 0.4)); col.position.set(-264, cy / 2, z + dz); g.add(col);
        const isl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 4.4), conc); isl.position.set(-264, 0.15, z + dz); g.add(isl);
        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.9, 1.3), smat2(s.col, 0.4)); pump.position.set(-264, 1.25, z + dz + 1.2); pump.castShadow = true; g.add(pump);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ color: '#7cff6b' })); scr.position.set(-263.58, 1.7, z + dz + 1.2); scr.rotation.y = PI / 2; g.add(scr);
        solid(-264, z + dz + 1.2, 1, 1.5, 2); }
      const pr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: textTex('$3.29', 256, 128, '#14092a', '#ffd60a') })); pr.position.set(-252, 7.4, z + 24); pr.rotation.y = PI / 2; pr.position.x += 0.27; g.add(pr);
    }
    if (s.kind === 'scoops') { const cone = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.2, 16), smat2('#d8a04a', 0.7)); cone.rotation.x = PI; cone.position.set(-284, bh + 2.6, z); g.add(cone); const sc = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), smat2('#ff9ac8', 0.6)); sc.position.set(-284, bh + 4.6, z); g.add(sc); }
    if (s.kind === 'food') { const bun = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 10, 0, PI * 2, 0, PI / 2), smat2('#d89a4a', 0.6)); bun.position.set(-284, bh + 2.2, z); g.add(bun); const pat = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.5, 18), smat2('#5a3020', 0.8)); pat.position.set(-284, bh + 2.0, z); g.add(pat); const b2 = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.5, 0.6, 18), smat2('#d89a4a', 0.6)); b2.position.set(-284, bh + 1.5, z); g.add(b2); }
  }
}

/* ---------- people ---------- */
const SKINS = ['#8a5a3a', '#6a3e26', '#c48a5a', '#e8b890', '#a8704a', '#4a2a1a'], HAIRS = ['#1a1010', '#3a2416', '#d8b060', '#6a3a1a', '#101010'], TOPS = ['#d62a35', '#2a6fd6', '#2a9e5a', '#ffd60a', '#b48ce6', '#ff8a00', '#f4f4f4', '#26262e', '#3fe0d8'], BOTTOMS = ['#34405e', '#26262e', '#5a4a3a', '#3d5a92', '#8a8e98'];
function buildWalker(d) {   // standing person with swinging limbs; d: { skin, hair, hairCol, top, pants, shoes, kid }
  const g = new THREE.Group(), s = d.kid ? 0.78 : 1, skin = smat(d.skin, 0.55), top = smat(d.top, 0.85), pants = smat(d.pants, 0.9), shoe = smat(d.shoes || '#f4f4f4', 0.6);
  const legs = [], arms = [];
  for (const zz of [-0.12, 0.12]) {
    const hip = new THREE.Group(); hip.position.set(0, 0.95 * s, zz * s); g.add(hip);
    const th = new THREE.Mesh(capGeo(0.085 * s, 0.75 * s), pants); th.position.y = -0.45 * s; hip.add(th);
    const ft = new THREE.Mesh(capGeo(0.07 * s, 0.14 * s), shoe); ft.rotation.z = PI / 2; ft.position.set(0.06 * s, -0.88 * s, 0); hip.add(ft); legs.push(hip);
  }
  const fem = d.body === 'female';
  const torso = new THREE.Mesh(capGeo((fem ? 0.175 : 0.2) * s, 0.38 * s), top); torso.position.y = 1.32 * s; torso.scale.z = fem ? 1.15 : 1.25; g.add(torso);
  if (fem) { const hp = new THREE.Mesh(SPH, pants); hp.scale.set(0.17 * s, 0.13 * s, 0.24 * s); hp.position.y = 1.0 * s; g.add(hp); for (const zz of [-0.06, 0.06]) { const l = new THREE.Mesh(BOX, smat('#14141a')); l.scale.set(0.01 * s, 0.012 * s, 0.05 * s); l.position.set(0.18 * s, 1.955 * s, zz * s); g.add(l); } }
  for (const zz of (fem ? [-0.235, 0.235] : [-0.27, 0.27])) {
    const sh = new THREE.Group(); sh.position.set(0, 1.55 * s, zz * s); g.add(sh);
    const ua = new THREE.Mesh(capGeo(0.065 * s, 0.52 * s), d.sleeves === false ? skin : top); ua.position.y = -0.3 * s; sh.add(ua);
    const hd = new THREE.Mesh(SPH, skin); hd.scale.setScalar(0.07 * s); hd.position.y = -0.62 * s; sh.add(hd); arms.push(sh);
  }
  const neck = new THREE.Mesh(capGeo(0.06 * s, 0.08 * s), skin); neck.position.y = 1.66 * s; g.add(neck);
  const head = new THREE.Mesh(SPH, skin); head.scale.set(0.19 * s, 0.21 * s, 0.18 * s); head.position.y = 1.88 * s; g.add(head);
  for (const zz of [-0.07, 0.07]) { const e = new THREE.Mesh(SPH, smat('#14141a', 0.4)); e.scale.setScalar(0.022 * s); e.position.set(0.17 * s, 1.92 * s, zz * s); g.add(e); }
  const hc = smat(d.hairCol || '#1a1010', 0.9);
  if (d.hair === 'afro' || d.hair === 'puffs') { const h = new THREE.Mesh(SPH, hc); h.scale.set(0.24 * s, 0.2 * s, 0.24 * s); h.position.set(-0.03 * s, 2.0 * s, 0); g.add(h); }
  else if (d.hair === 'cap') { const c = new THREE.Mesh(SPH, smat(d.top, 0.6)); c.scale.set(0.2 * s, 0.12 * s, 0.19 * s); c.position.set(0, 2.0 * s, 0); g.add(c); const b = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.03, 0.22 * s), smat(d.top, 0.6)); b.position.set(0.18 * s, 1.98 * s, 0); g.add(b); }
  else if (d.hair === 'long' || d.hair === 'locs' || d.hair === 'braids') { const h = new THREE.Mesh(SPH, hc); h.scale.set(0.21 * s, 0.22 * s, 0.2 * s); h.position.set(-0.03 * s, 1.93 * s, 0); g.add(h); const t = new THREE.Mesh(capGeo(0.12 * s, 0.4 * s), hc); t.position.set(-0.13 * s, 1.7 * s, 0); g.add(t); }
  else { const h = new THREE.Mesh(SPH, hc); h.scale.set(0.2 * s, 0.13 * s, 0.19 * s); h.position.set(-0.02 * s, 2.0 * s, 0); g.add(h); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = { legs, arms, ph: Math.random() * 6 };
  return g;
}
function animWalker(w, speed, dt) {
  const u = w.userData; u.ph += dt * (2 + speed * 2.4); const a = Math.sin(u.ph) * clamp(speed / 2.5, 0, 0.9);
  u.legs[0].rotation.z = a; u.legs[1].rotation.z = -a; u.arms[0].rotation.z = -a * 0.8; u.arms[1].rotation.z = a * 0.8;
}
const PEDS = [];
function makePeds() {
  const n = HI ? 30 : 14;
  for (let i = 0; i < n; i++) {
    const bi = (i * 7) % 6, bj = (i * 11 + 3) % 6, x0 = R[bi] + 8.2, x1 = R[bi + 1] - 8.2, z0 = R[bj] + 8.2, z1 = R[bj + 1] - 8.2;
    if (inPark((x0 + x1) / 2, (z0 + z1) / 2)) continue;
    const d = { skin: SKINS[i % SKINS.length], hair: ['short', 'afro', 'cap', 'long', 'puffs', 'braids'][i % 6], hairCol: HAIRS[(i * 3) % HAIRS.length], top: TOPS[(i * 5) % TOPS.length], pants: BOTTOMS[i % BOTTOMS.length], kid: i % 5 === 0 };
    const m = buildWalker(d); scene.add(m);
    const loop = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], k = i % 4, sp = 1.2 + (i % 4) * 0.2;
    PEDS.push({ m, loop, k, t: Math.random(), sp, dir: i % 2 ? 1 : -1, x: loop[k][0], z: loop[k][1], yaw: 0, hop: 0, say: 0 });
  }
  for (const s of STORES) for (let j = 0; j < 2; j++) {   // shoppers walking in front of stores
    const d = { skin: SKINS[(j + s.z) & 3], hair: ['short', 'long', 'cap'][j % 3], hairCol: HAIRS[j % HAIRS.length], top: TOPS[(j * 4 + 2) % TOPS.length], pants: BOTTOMS[j % BOTTOMS.length] };
    const m = buildWalker(d); scene.add(m);
    PEDS.push({ m, loop: [[-271, s.z - 14], [-271, s.z + 14]], k: j, t: Math.random(), sp: 1.1, dir: 1, x: -271, z: s.z, yaw: 0, hop: 0, say: 0 });
  }
}
function updatePeds(dt) {
  const px = P.foot ? P.x : P.x, pz = P.z, fast = !P.foot && Math.abs(P.speed) > 5;
  for (const p of PEDS) {
    const dpl = Math.hypot(p.x - px, p.z - pz); p.m.visible = dpl < 170; if (!p.m.visible) continue;
    if (p.hop > 0) { p.hop -= dt; }
    if (fast && dpl < 4.5 && p.hop <= 0) { p.hop = 0.6; const sx = p.x - px, sz = p.z - pz, L = Math.hypot(sx, sz) || 1; p.dx = sx / L * 5; p.dz = sz / L * 5; if (performance.now() - p.say > 3000) { p.say = performance.now(); popTxt(['WHOA!', 'HEY, WATCH IT!', 'NICE BIKE!', 'SLOW DOWN!'][Math.random() * 4 | 0]); } }
    if (p.hop > 0) { p.x += p.dx * dt; p.z += p.dz * dt; p.m.position.set(p.x, groundAt(p.x, p.z) + Math.sin((0.6 - p.hop) / 0.6 * PI) * 0.6, p.z); animWalker(p.m, 3, dt); continue; }
    const n = p.loop.length, a = p.loop[p.k], b = p.loop[(p.k + (p.dir > 0 ? 1 : n - 1)) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const blocked = P.foot && dpl < 1.6;
    if (!blocked) p.t += p.sp * dt / L;
    if (p.t >= 1) { p.t = 0; p.k = (p.k + (p.dir > 0 ? 1 : n - 1)) % n; continue; }
    const tx = a[0] + (b[0] - a[0]) * p.t, tz = a[1] + (b[1] - a[1]) * p.t; p.x = lerp(p.x, tx, Math.min(1, dt * 3)); p.z = lerp(p.z, tz, Math.min(1, dt * 3));
    const wy = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); p.yaw += wrapA(wy - p.yaw) * Math.min(1, dt * 6);
    p.m.position.set(p.x, groundAt(p.x, p.z), p.z); p.m.rotation.y = p.yaw; animWalker(p.m, blocked ? 0 : p.sp, dt);
  }
}

/* ---------- traffic ---------- */
function buildCar(col, type) {
  const g = new THREE.Group(), body = gloss(col), glass = HI ? new THREE.MeshPhysicalMaterial({ color: '#141c24', roughness: 0.05, metalness: 0.5, clearcoat: 1 }) : new THREE.MeshLambertMaterial({ color: '#1a2228' });
  const L = type === 'van' ? 4.8 : type === 'pickup' ? 5.2 : type === 'suv' ? 4.7 : 4.4, Wd = 1.85, h0 = 0.45;
  const prof = type === 'pickup' ? [[-L / 2, h0], [L / 2, h0], [L / 2, h0 + 0.65], [L / 2 - 0.9, h0 + 0.75], [0.3, h0 + 0.8], [-L / 2, h0 + 0.8]] : [[-L / 2, h0], [L / 2, h0], [L / 2, h0 + 0.6], [L / 2 - 1.0, h0 + 0.72], [-L / 2 + 0.2, h0 + 0.78], [-L / 2, h0 + 0.62]];
  g.add(new THREE.Mesh(extrude(prof, Wd, 0.08), body));
  const cab = type === 'pickup' ? [[-0.2, h0 + 0.75], [0.35, h0 + 0.75], [0.0, h0 + 1.45], [-1.0, h0 + 1.45], [-1.15, h0 + 0.75]] : type === 'van' || type === 'suv' ? [[-L / 2 + 0.25, h0 + 0.72], [L / 2 - 1.05, h0 + 0.72], [L / 2 - 1.55, h0 + 1.55], [-L / 2 + 0.3, h0 + 1.6]] : [[-L / 2 + 0.6, h0 + 0.75], [L / 2 - 1.1, h0 + 0.72], [L / 2 - 1.9, h0 + 1.35], [-L / 2 + 1.2, h0 + 1.38]];
  const c = new THREE.Mesh(extrude(cab, Wd - 0.2, 0.06), glass); g.add(c);
  const rf = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(cab[2][0] - cab[3][0]) + 0.1, 0.08, Wd - 0.15), body); rf.position.set((cab[2][0] + cab[3][0]) / 2, cab[2][1] + 0.03, 0); g.add(rf);
  const tire = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16); tire.rotateX(PI / 2); const rim = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 12); rim.rotateX(PI / 2);
  for (const x of [L / 2 - 0.85, -L / 2 + 0.85]) for (const z of [-Wd / 2 + 0.05, Wd / 2 - 0.05]) { const t = new THREE.Mesh(tire, RUBBER); t.position.set(x, 0.38, z); g.add(t); const r = new THREE.Mesh(rim, CHROME); r.position.set(x, 0.38, z); g.add(r); }
  for (const z of [-0.6, 0.6]) { const hl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.36), smat('#fff6d0', 0.2, 0, '#fff0c0')); hl.position.set(L / 2 + 0.01, h0 + 0.45, z); g.add(hl); const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.32), smat('#ff2030', 0.3, 0, '#c01020')); tl.position.set(-L / 2 - 0.01, h0 + 0.48, z); g.add(tl); }
  for (const x of [L / 2 + 0.03, -L / 2 - 0.03]) { const bp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, Wd), smat('#26262c', 0.6)); bp.position.set(x, h0 + 0.12, 0); g.add(bp); }
  for (const z of [-1, 1]) { const mr = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.22), body); mr.position.set(cab[1][0] - 0.1, h0 + 0.85, z * (Wd / 2 + 0.08)); g.add(mr); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const CARS = [];
const roadOK = (x0, z0, x1, z1) => !inPark((x0 + x1) / 2, (z0 + z1) / 2);
function nextNode(c) {
  const [x, z] = c.to, opts = [];
  for (const [dx, dz] of [[80, 0], [-80, 0], [0, 80], [0, -80]]) { const nx = x + dx, nz = z + dz; if (Math.abs(nx) > 240 || Math.abs(nz) > 240 || !roadOK(x, z, nx, nz)) continue; if (nx === c.from[0] && nz === c.from[1]) continue; opts.push([nx, nz]); }
  const nxt = opts.length ? opts[Math.random() * opts.length | 0] : c.from; c.from = c.to; c.to = nxt; c.t = 0;
}
function makeTraffic() {
  const n = HI ? 18 : 10, cols = ['#d62a35', '#2a6fd6', '#f4f4f4', '#26262e', '#8a8e98', '#2a9e5a', '#ffd60a', '#6a3ab0', '#c8b8a0'], types = ['sedan', 'suv', 'pickup', 'van', 'sedan'];
  for (let i = 0; i < n; i++) {
    const m = buildCar(cols[i % cols.length], types[i % types.length]); scene.add(m);
    let a, b, k = 0;
    do { a = [R[(i * 3 + k) % 7], R[(i * 5 + 1 + k * 2) % 7]]; b = [a[0] + (a[0] < 240 ? 80 : -80), a[1]]; if (!roadOK(a[0], a[1], b[0], b[1])) b = [a[0], a[1] + (a[1] < 240 ? 80 : -80)]; k++; } while ((inPark(a[0], a[1]) || !roadOK(a[0], a[1], b[0], b[1])) && k < 12);
    const c = { m, from: a, to: b, t: Math.random() * 0.8, sp: 10, top: 10 + (i % 4) * 1.5, x: a[0], z: a[1], yaw: 0 }; CARS.push(c);
  }
}
function updateTraffic(dt) {
  for (const c of CARS) {
    const dx = c.to[0] - c.from[0], dz = c.to[1] - c.from[1], L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, lx = -fz * 3.4, lz = fx * 3.4;
    // look ahead for the player, people on foot and other cars in my lane
    let block = 99;
    const chk = (ox, oz, lane) => { const rx = ox - c.x, rz = oz - c.z, fwd = rx * fx + rz * fz, lat = Math.abs(-rx * fz + rz * fx); if (fwd > 0 && fwd < 16 && lat < lane) block = Math.min(block, fwd); };
    chk(P.x, P.z, 2.6);
    for (const o of CARS) if (o !== c) chk(o.x, o.z, 1.8);
    for (const p of PEDS) if (Math.abs(p.x - c.x) < 18 && Math.abs(p.z - c.z) < 18) chk(p.x, p.z, 1.5);
    const nearEnd = (1 - c.t) * L, want = block < 7 ? 0 : block < 14 ? c.top * 0.4 : nearEnd < 12 ? 6 : c.top;
    c.sp = lerp(c.sp, want, Math.min(1, dt * (want < c.sp ? 3.5 : 1.2)));
    c.t += c.sp * dt / L; if (c.t >= 1) { nextNode(c); continue; }
    const tx = c.from[0] + dx * c.t + lx, tz = c.from[1] + dz * c.t + lz;
    c.x = lerp(c.x, tx, Math.min(1, dt * 5)); c.z = lerp(c.z, tz, Math.min(1, dt * 5));
    const wy = Math.atan2(-fz, fx); c.yaw += wrapA(wy - c.yaw) * Math.min(1, dt * 4);
    const dp = Math.hypot(c.x - P.x, c.z - P.z); c.m.visible = dp < 220;
    c.m.position.set(c.x, 0, c.z); c.m.rotation.y = c.yaw;
    // bumping into traffic
    if (!P.foot && P.crash <= 0 && dp < 2.6 && Math.abs(P.y - groundAt(P.x, P.z)) < 1.2) {
      if (Math.abs(P.speed) > 9) { crash(); toast('WATCH THE TRAFFIC!'); }
      else { const ax = P.x - c.x, az = P.z - c.z, al = Math.hypot(ax, az) || 1; P.x += ax / al * 0.6; P.z += az / al * 0.6; P.speed *= -0.3; if (performance.now() - (c.honk || 0) > 2000) { c.honk = performance.now(); popTxt('BEEP BEEP!'); SFX.beep(); } }
    }
  }
}

/* ---------- on foot ---------- */
let walker = null, BIKE = null;
function toggleFoot() {
  if (state !== 'play' || G.act || P.crash > 0) { if (G.act) popTxt('FINISH THE JOB FIRST'); return; }
  if (JOB) { endWork(false, 'SHIFT ENDED'); }
  if (P.foot && CART) cartDrop(!CART.paid);
  if (!P.foot) {
    if (!P.ground || Math.abs(P.speed) > 2.5) { popTxt('STOP FIRST'); return; }
    BIKE = { x: P.x, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch };
    const d = rider(); if (walker) scene.remove(walker);
    walker = buildWalker({ body: d.body, skin: d.skin, hair: d.hair === 'afro' || d.hair === 'puffs' ? 'afro' : d.hair === 'braids' || d.hair === 'locs' || d.hair === 'twists' || d.hair === 'ponytail' ? 'long' : 'short', hairCol: d.hairCol, top: d.shirt, pants: d.pants, shoes: d.shoes, kid: true });
    scene.add(walker); P.foot = true; if (model.rider) model.rider.visible = false; P.x += Math.sin(P.yaw) * 1.4; P.z += Math.cos(P.yaw) * 1.4; P.speed = 0; P.lean = 0; P.pitch = 0;
    engineSound(false, 0, 0); popTxt(mobile ? 'ON FOOT · TAP RIDE NEAR YOUR BIKE' : 'ON FOOT · ' + keyName(BIND.exit[0]) + ' NEAR YOUR RIDE TO HOP ON');
  } else {
    if (Math.hypot(P.x - BIKE.x, P.z - BIKE.z) > 4) { popTxt('WALK BACK TO YOUR RIDE'); G.target = [BIKE.x, BIKE.z]; return; }
    scene.remove(walker); walker = null; P.foot = false; if (model.rider) model.rider.visible = true; P.x = BIKE.x; P.z = BIKE.z; P.y = BIKE.y; P.yaw = BIKE.yaw; P.speed = 0; P.ground = true; BIKE = null; G.target = null; popTxt("LET'S RIDE!");
  }
}
function walkPhysics(dt) {
  const steer = clamp(inp.jx + inp.kx, -1, 1), fwd = clamp(inp.gas - inp.brake - inp.jy, -1, 1), run = inp.nitro || held('nitro');
  P.yaw -= steer * 2.6 * dt;
  const want = fwd * (run ? 6.5 : 3.6); P.speed = lerp(P.speed, want, Math.min(1, dt * 8));
  const ox = P.x, oz = P.z; P.x += Math.cos(P.yaw) * P.speed * dt; P.z -= Math.sin(P.yaw) * P.speed * dt;
  P.x = clamp(P.x, BOUND.x0, BOUND.x1); P.z = clamp(P.z, BOUND.z0, BOUND.z1);
  const blocked = (x, z) => collide(x, z, P.y) || groundAt(x, z) > P.y + 0.6;
  if (blocked(P.x, P.z)) { const nx = P.x, nz = P.z; if (!blocked(nx, oz)) P.z = oz; else if (!blocked(ox, nz)) P.x = ox; else { P.x = ox; P.z = oz; } }
  if (inp.hop && P.ground) { P.vy = 5.5; P.ground = false; } inp.hop = 0; inp.trick = 0;
  const g0 = groundAt(P.x, P.z); P.vy -= GR * dt; P.y += P.vy * dt; if (P.y <= g0) { P.y = g0; P.vy = 0; P.ground = true; }
  walker.position.set(P.x, P.y + (insideOf(P.x, P.z) ? 0.1 : 0), P.z); walker.rotation.y = P.yaw; animWalker(walker, Math.abs(P.speed), dt);
  model.root.position.set(BIKE.x, BIKE.y, BIKE.z); model.root.rotation.set(0, BIKE.yaw, BIKE.pitch); model.body.rotation.set(0, 0, 0); model.body.position.y = 0;
  model.shadow.position.set(BIKE.x, groundAt(BIKE.x, BIKE.z) + 0.05, BIKE.z);
}
function nearDoor() { return null; }   // stores are walk-in now (see WALK-IN STORES)


/* ================= WALK-IN STORES: hollow buildings, glass fronts, employees, shelves you can buy from, indoor jobs ================= */
const INTERIORS = [], TALKS = [], SHELF = [], REGS = [], INSIDE_LOOPS = [];
const ITEMS = {
  drink: { name: 'ENERGY DRINK', price: 5, col: '#00e6ff', fx: 'nitro' }, water: { name: 'WATER', price: 1, col: '#a8d8ff' }, chips: { name: 'CHIPS', price: 2, col: '#ffd60a' }, candy: { name: 'CANDY BAR', price: 1, col: '#8a4a20' },
  apple: { name: 'APPLES', price: 1, col: '#d62a35' }, banana: { name: 'BANANAS', price: 2, col: '#ffe14a' }, milk: { name: 'MILK', price: 3, col: '#f4f4f4' }, bread: { name: 'BREAD', price: 2, col: '#d89a4a' }, melon: { name: 'WATERMELON', price: 4, col: '#2a9e5a' }, cereal: { name: 'CEREAL', price: 3, col: '#ff8a00' },
  nitro: { name: 'NITRO CANISTER', price: 25, col: '#00e6ff', fx: 'nitro' }, lube: { name: 'CHAIN LUBE', price: 5, col: '#3a3a40' }, gloves: { name: 'RIDER GLOVES', price: 15, col: '#d62a35' }, plug: { name: 'SPARK PLUG', price: 8, col: '#c9ced6' }, grips: { name: 'HANDLEBAR GRIPS', price: 6, col: '#16161c' },
  burger: { name: 'BURGER MEAL', price: 6, col: '#d89a4a', food: 'tray' }, fries: { name: 'FRIES', price: 3, col: '#d62a35', food: 'tray' }, shake: { name: 'MILKSHAKE', price: 4, col: '#ff9ac8', food: 'cone' },
  cone: { name: 'ICE CREAM CONE', price: 3, col: '#ff9ac8', food: 'cone' }, sundae: { name: 'SUNDAE', price: 5, col: '#6a3a1a', food: 'cone' },
};
const MENU_FOOD = { food: ['burger', 'fries', 'shake'], scoops: ['cone', 'sundae', 'shake'] };
const STORE_JOBS = {
  gas: [['pump', 'PUMP ATTENDANT', 'Outside at the pumps: fill each car to the exact amount.'], ['cooler', 'STOCK THE COOLERS', 'Carry drink cases from the back to the coolers.'], ['mop', 'MOP THE FLOOR', 'Hold to mop up every spill.']],
  grocery: [['stock', 'SHELF STOCKER', 'Carry boxes from the stockroom to the empty shelf spots.'], ['mop', 'CLEAN UP SPILLS', 'Hold to mop up every spill in the aisles.'], ['truck', 'UNLOAD THE TRUCK', 'Outside: carry boxes from the truck to the door.']],
  food: [['cook', 'GRILL COOK', 'Patty from the fridge, cook it on the grill (not too long!), build it, serve it.'], ['tables', 'CLEAN THE TABLES', 'Hold to wipe every dirty table.'], ['carhop', 'CAR HOP', 'Outside: walk trays out to the right car.']],
  scoops: [['tables', 'WIPE THE TABLES', 'Hold to wipe every sticky table.'], ['mop', 'MOP THE FLOOR', 'Hold to mop up the melted ice cream.'], ['conehop', 'CONE RUNNER', 'Outside: walk cones to the right customer.']],
  shop: [['parts', 'MOVE PARTS BOXES', 'Carry parts boxes from the back to the shelves.'], ['wash', 'BIKE DETAILER', 'Outside: hold to scrub the muddy bikes.']],
  repair: [['mechanic', 'MECHANIC', 'Hold the wrench on each broken bike to fix it.'], ['tires', 'MOVE TIRES', 'Carry tires from the pile to the tire rack.'], ['mop', 'SWEEP THE SHOP', 'Hold to sweep up the oil spots.']],
};
const EMP_NAMES = ['MIA', 'JAY', 'NIA', 'LEO', 'ZOE', 'DRE', 'AVA', 'KAI', 'IVY', 'MAX', 'JADA', 'ELI'];
let empN = 0;
const glassMat = HI ? new THREE.MeshPhysicalMaterial({ color: '#cfe6f4', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: '#cfe6f4', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
const tileTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#d4d2cc'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); g.strokeStyle = '#bab8b2'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 64, 64, 64); g.strokeRect(64, 0, 64, 64); g.strokeRect(0, 64, 64, 64); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
// one walk-in building. fx = x of the front wall, dir = +1 if the front faces +x (west side stores), -1 if it faces -x (east side)
function shell(s, fx, dir, zc, W, D, H, wallCol, opt = {}) {
  const L = (u, v) => [fx - dir * u, zc + v], B = [], g = new THREE.Group(); scene.add(g);
  const bx = (u, v, y, a, b, h, col, sol) => { const [x, z] = L(u, v); B.push([x, y, z, a, h, b, col]); if (sol) solid(x, z, a, b, sol === true ? y + h / 2 : sol); };
  const t = 0.3, door = opt.door || 1.5, win = opt.win == null ? D / 2 - 1 : opt.win;
  bx(W - t / 2, 0, H / 2, t, D, H, wallCol, true);                                         // back wall
  for (const sv of [-1, 1]) bx(W / 2, sv * (D / 2 - t / 2), H / 2, W, t, H, wallCol, true); // side walls
  for (const sv of [-1, 1]) {                                                               // front wall around the doorway
    const v0 = door, v1 = D / 2, mid = (v0 + v1) / 2, len = v1 - v0;
    bx(t / 2, sv * mid, 0.45, t, len, 0.9, wallCol, H);                                     // low wall (solid all the way up so you can't walk through the glass)
    bx(t / 2, sv * mid, (3.1 + H) / 2, t, len, H - 3.1, wallCol);                           // header
    const wv0 = v0 + 0.4, wv1 = Math.min(v1 - 0.4, door + win);
    if (wv1 > wv0) { const [x, z] = L(t / 2, sv * (wv0 + wv1) / 2), gl = new THREE.Mesh(new THREE.PlaneGeometry(wv1 - wv0, 2.2), glassMat); gl.position.set(x, 2.0, z); gl.rotation.y = PI / 2; g.add(gl); bx(t / 2, sv * (v0 + wv0) / 2, 2.0, t, wv0 - v0, 2.2, wallCol); if (v1 > wv1) bx(t / 2, sv * (wv1 + v1) / 2, 2.0, t, v1 - wv1, 2.2, wallCol); }
    else bx(t / 2, sv * mid, 2.0, t, len, 2.2, wallCol);
    for (const k of [wv0, wv1]) if (wv1 > wv0) bx(t / 2 + 0.02, sv * k, 2.0, t + 0.06, 0.12, 2.3, '#3a3a42');   // window frames
  }
  bx(t / 2, 0, (3.1 + H) / 2, t, door * 2, H - 3.1, wallCol);                               // over the door
  for (const sv of [-1, 1]) bx(t / 2 + 0.04, sv * door, 1.55, t + 0.1, 0.14, 3.1, '#2a2a32'); // door frame
  { const [x, z] = L(0.4, 0); solid(x, z, 0.8, door * 2, 3); SOLID[SOLID.length - 1].bike = true; }   // walk in only: rides stay outside
  bx(W / 2, 0, H + 0.15, W, D, 0.3, '#5a5a60');                                             // roof
  for (let u = 3; u < W - 1; u += 5) for (let v = -D / 2 + 4; v < D / 2 - 2; v += 6) { const [x, z] = L(u, v), p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ color: '#fffaf0' })); p.rotation.x = PI / 2; p.position.set(x, H - 0.02, z); g.add(p); }
  const [fxm, fzm] = L(W / 2, 0), fl = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, D - 0.3), HI ? new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.35 }) : new THREE.MeshLambertMaterial({ map: tileTex }));
  fl.material.map = tileTex.clone(); fl.material.map.needsUpdate = true; fl.material.map.repeat.set(W / 1.2, D / 1.2); fl.rotation.x = -PI / 2; fl.position.set(fxm, 0.1, fzm); fl.receiveShadow = true; g.add(fl);
  const x0 = Math.min(fx, fx - dir * W), x1 = Math.max(fx, fx - dir * W);
  const I = { s, L, bx, B, g, fx, dir, zc, W, D, H, x0, x1, z0: zc - D / 2, z1: zc + D / 2, yawOut: dir > 0 ? 0 : PI, spots: [], tables: [] };
  INTERIORS.push(I); return I;
}
function finishShell(I) { const m = instBoxes(I.B, smat2('#ffffff', 0.8)); if (m) { m.castShadow = false; m.receiveShadow = true; } I.mesh = m; }
function cullInteriors() {   // detail inside stores is only drawn when you're close
  for (const I of INTERIORS) { const cx = (I.x0 + I.x1) / 2, cz = I.zc, d = Math.hypot(P.x - cx, P.z - cz), near = d < 70, mid = d < 150;
    if (I.mesh) I.mesh.visible = mid; I.g.visible = mid; for (const o of I.props || []) o.visible = near; }
}
const insideOf = (x, z) => INTERIORS.find((I) => x > I.x0 + 0.1 && x < I.x1 - 0.1 && z > I.z0 + 0.1 && z < I.z1 - 0.1);
// furniture
function shelfUnit(I, u, v, len, items, col = '#d8dce4') {   // shelf running along u, stocked on both faces
  I.bx(u, v, 0.95, len, 0.9, 1.9, col, true);
  for (let tier = 0; tier < 3; tier++) for (const side of [-1, 1]) {
    const y = 0.35 + tier * 0.6;
    for (let k = 0; k < Math.floor(len / 0.5); k++) { const it = ITEMS[items[(k + tier) % items.length]], uu = u - len / 2 + 0.25 + k * 0.5; I.bx(uu, v + side * 0.5, y + 0.14, 0.36, 0.14, 0.28, it.col); }
  }
  for (const side of [-1, 1]) items.forEach((id, k) => { const uu = u - len / 2 + (k + 0.5) * len / items.length, [x, z] = I.L(uu, v + side * 1.45); SHELF.push({ x, z, id, s: I.s, I }); });
}
function cooler(I, u, v, len, items) {   // glass door fridge against a wall
  I.bx(u, v, 1.1, 0.8, len, 2.2, '#2a2a32', true);
  for (let tier = 0; tier < 4; tier++) for (let k = 0; k < Math.floor(len / 0.32); k++) I.bx(u - 0.1, v - len / 2 + 0.2 + k * 0.32, 0.35 + tier * 0.48, 0.16, 0.16, 0.3, ITEMS[items[(k + tier) % items.length]].col);
  const [x, z] = I.L(u - I.dir * 0 - 0.42, v); const gl = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.0), glassMat); const [gx, gz] = I.L(u - 0.42, v); gl.position.set(gx, 1.15, gz); gl.rotation.y = PI / 2; I.g.add(gl);
  items.forEach((id, k) => { const [sx, sz] = I.L(u - 1.3, v - len / 2 + (k + 0.5) * len / items.length); SHELF.push({ x: sx, z: sz, id, s: I.s, I }); });
}
function counter(I, u, v, len, col = '#c89a5a', top = '#3a3a42') { I.bx(u, v, 0.5, 0.9, len, 1.0, col, true); I.bx(u, v, 1.03, 1.0, len + 0.1, 0.06, top); }
function employee(I, u, v, role, top, talkU) {
  const name = EMP_NAMES[empN++ % EMP_NAMES.length], d = { skin: SKINS[empN % SKINS.length], hair: 'cap', hairCol: HAIRS[empN % HAIRS.length], top, pants: '#26262e', shoes: '#16161c' };
  const m = buildWalker(d), [x, z] = I.L(u, v); m.position.set(x, 0.1, z); m.rotation.y = I.yawOut; scene.add(m); (I.props = I.props || []).push(m);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), new THREE.MeshBasicMaterial({ map: textTex(name, 128, 64, '#ffffff', '#14092a') })); tag.position.set(0.215, 1.45, 0.08); tag.rotation.y = PI / 2; m.add(tag);
  const [tx, tz] = I.L(talkU, v); TALKS.push({ x: tx, z: tz, s: I.s, I, name, role, m }); return m;
}
function register(I, u, v) { I.bx(u, v, 1.18, 0.4, 0.5, 0.28, '#16161c'); const [x, z] = I.L(u - 1.4, v); REGS.push({ x, z, s: I.s, I }); }
function table(I, u, v) { I.bx(u, v, 0.75, 1.2, 1.2, 0.06, '#f4f4f4', 0.8); I.bx(u, v, 0.37, 0.12, 0.12, 0.74, '#6a6e78'); for (const [du, dv] of [[0.95, 0], [-0.95, 0], [0, 0.95], [0, -0.95]]) I.bx(u + du, v + dv, 0.45, 0.42, 0.42, 0.08, '#d62a35'); const [x, z] = I.L(u, v); I.tables.push({ x, z }); }

function furnishStores() {
  for (const s of STORES) {
    const gas = s.kind === 'gas', D = gas ? 22 : 34, H = s.kind === 'shop' ? 8 : 6.5, I = shell(s, -274, 1, s.z, 22, D, H, s.kind === 'shop' ? '#2a2a32' : '#e8e2d4');
    if (gas) {
      counter(I, 4, 6.5, 5); register(I, 4, 5.5); employee(I, 5.2, 7, 'CASHIER', s.col, 2.8);
      shelfUnit(I, 10, -4.5, 7, ['chips', 'candy']); shelfUnit(I, 10, 1.5, 7, ['candy', 'chips']);
      cooler(I, 21.2, -3, 12, ['drink', 'water']);
      I.pallet = I.L(18.5, 8.5); I.drops = [-7, -4, -1, 2].map((v) => I.L(19.6, v - 3 + 3));
      I.spots = [[7, -1.5], [14, -1.5], [15, 4.5], [6, -7], [18, -8]].map(([u, v]) => I.L(u, v));
      INSIDE_LOOPS.push([I.L(7, -1.5), I.L(15, -1.5), I.L(15, 4.5), I.L(7, 4.5)]);
    } else if (s.kind === 'grocery') {
      counter(I, 4, 11.5, 6); register(I, 4, 10); employee(I, 5.2, 12.5, 'CASHIER', s.col, 2.8);
      shelfUnit(I, 12, -12, 9, ['apple', 'banana', 'melon'], '#c89a5a'); shelfUnit(I, 12, -6, 9, ['cereal', 'bread']); shelfUnit(I, 12, 0, 9, ['chips', 'candy', 'water']); shelfUnit(I, 12, 6, 9, ['bread', 'cereal']);
      cooler(I, 21.2, -6, 12, ['milk', 'water']);
      I.bx(19, 13.5, 1.2, 3, 4, 0.1, '#9aa0aa'); I.bx(16.6, 13.5, 1.2, 0.2, 4, 2.4, '#8a8e98');   // stockroom divider
      I.pallet = I.L(20, 13.5);
      I.drops = [[8.5, -10.6], [10.5, -4.6], [13.5, 1.4], [15.5, 7.4], [9.5, -7.4], [14.5, -1.4]].map(([u, v]) => I.L(u, v));
      I.spots = [[10, -9], [14, -3], [9, 3], [15, 9], [4, -6], [18, -12]].map(([u, v]) => I.L(u, v));
      employee(I, 17, -9, 'STOCKER', s.col, 16);
      INSIDE_LOOPS.push([I.L(6, -9), I.L(17, -9), I.L(17, -3), I.L(6, -3)], [I.L(6, 3), I.L(17, 3), I.L(17, 9), I.L(6, 9)]);
    } else if (s.kind === 'food' || s.kind === 'scoops') {
      const ice = s.kind === 'scoops';
      counter(I, 10, 0, 22, ice ? '#ff9ac8' : '#d62a35', '#f4f4f4'); register(I, 10, -3); register(I, 10, 3);
      employee(I, 11.3, -3, 'CASHIER', s.col, 8.4); employee(I, 11.3, 3, ice ? 'SCOOPER' : 'CASHIER', s.col, 8.4);
      for (const [u, v] of [[3.5, -12], [3.5, -7], [7, -12], [7, -7], [3.5, 8], [3.5, 13], [7, 13]]) table(I, u, v);
      if (ice) { for (let k = 0; k < 8; k++) I.bx(10, -9 + k * 1.2, 1.08, 0.7, 0.9, 0.12, ['#ff9ac8', '#6a3a1a', '#fff6d0', '#a87aff', '#7cff6b', '#ffd60a', '#ff6a3a', '#3fe0d8'][k]); const gl = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.5), glassMat); const [x, z] = I.L(9.5, -4.2); gl.position.set(x, 1.35, z); gl.rotation.y = PI / 2; I.g.add(gl); }
      else {
        I.bx(15, -6, 0.5, 1.6, 3, 1.0, '#9aa0aa', true); I.bx(15, -6, 1.02, 1.5, 2.9, 0.05, '#1a1a1e');   // grill
        I.bx(15, 0, 0.5, 1.4, 1.6, 1.0, '#c9ced6', true); I.bx(15, 0, 0.98, 1.0, 1.2, 0.04, '#d8a030');   // fryer
        I.bx(20.8, -12, 1.1, 1.2, 2.6, 2.2, '#c9ced6', true);                                              // fridge
        I.bx(15, 7, 0.5, 1.2, 4, 1.0, '#c9ced6', true);                                                     // prep table
        const cook = employee(I, 16.4, -2.5, 'COOK', s.col, 13.4);
        I.fridge = I.L(19.4, -12); I.grill = I.L(13.8, -6); I.prep = I.L(13.8, 7); I.window = I.L(11.4, 7);
      }
      I.spots = [[5, -9.5], [5, 10.5], [8.5, 0], [2.5, 0], [8, -14], [8, 15]].map(([u, v]) => I.L(u, v));
      INSIDE_LOOPS.push([I.L(2, -14), I.L(8.5, -14), I.L(8.5, 14), I.L(2, 14)]);
    } else {   // ZEV MOTORS showroom
      counter(I, 5, 10, 6, '#14092a', '#00e6ff'); register(I, 5, 9); employee(I, 6.2, 11, 'SALES', '#00e6ff', 3.8);
      for (let i = 0; i < 3; i++) { const vid = ['trail', 'moto', 'neon'][i], m = buildVehicle(vid, { body: ['#2a6fd6', '#d62a35', '#14092a'][i], accent: '#ffffff', design: 'stripes', rims: '#c9ced6', num: 7 + i }, null); const [x, z] = I.L(11, -11 + i * 6); m.root.position.set(x, 0.35, z); m.root.rotation.y = PI / 2 + 0.5; scene.add(m.root); (I.props = I.props || []).push(m.root); I.bx(11, -11 + i * 6, 0.18, 3.6, 3.6, 0.2, '#c9ced6', 0.6); }
      shelfUnit(I, 17, 8, 7, ['nitro', 'lube', 'gloves'], '#3a3a42');
      I.pallet = I.L(20, -13); I.drops = [[15.5, 6.6], [17.5, 6.6], [16, 9.4], [18.5, 9.4]].map(([u, v]) => I.L(u, v));
      I.spots = [[6, -5], [15, 2], [8, 3]].map(([u, v]) => I.L(u, v));
    }
    finishShell(I);
  }
  for (const r of REPAIRS) {
    const I = shell(r, 275, -1, r.z, 22, 32, 7.5, '#c8c0b0', { win: 3 });
    counter(I, 4, 10, 5, '#ff6a00', '#16161c'); register(I, 4, 9); employee(I, 5.2, 11, 'MECHANIC', '#ff6a00', 2.8);
    I.bx(21.3, -2, 2.2, 0.3, 12, 2.8, '#3a3a42');   // tool wall
    for (let k = 0; k < 14; k++) I.bx(21.1, -7.5 + k * 0.8, 1.6 + (k % 3) * 0.5, 0.06, 0.08, 0.5, '#c9ced6');
    I.bx(17, 12, 0.5, 4, 1.2, 1.0, '#8a6a44', true);                                                 // workbench
    I.bx(19.5, -12.5, 1.3, 1.4, 5, 2.6, '#3a3a42', true);                                            // tire rack frame
    const car = buildCar('#2a6fd6', 'sedan'); const [cx, cz] = I.L(11, -9); car.position.set(cx, 1.3, cz); car.rotation.y = 0; scene.add(car); (I.props = I.props || []).push(car);
    for (const sz of [-1.3, 1.3]) I.bx(11, -9 + sz, 0.65, 0.3, 0.3, 1.3, '#ffd60a', true);
    shelfUnit(I, 14, 8, 6, ['plug', 'grips', 'lube'], '#3a3a42');
    I.bikes = [[10, 0], [14, 2], [17, -3]].map(([u, v], i) => { const m = buildVehicle(['mini', 'trail', 'moto'][i], { body: ['#ffd60a', '#d62a35', '#2a6fd6'][i], accent: '#16161c', design: 'stripes', rims: '#c9ced6', num: i + 1 }, null); const [x, z] = I.L(u, v); m.root.position.set(x, 0.3, z); m.root.rotation.y = PI / 2; scene.add(m.root); (I.props = I.props || []).push(m.root); I.bx(u, v, 0.15, 0.6, 1.6, 0.3, '#5a5e68'); const [sx, sz] = I.L(u - 1.3, v); return { x: sx, z: sz, m }; });
    I.pile = (() => { const [x, z] = [272, r.z + 10]; for (let k = 0; k < 6; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.17, 8, 18), RUBBER); t.rotation.x = PI / 2; t.position.set(x - 0.4 * (k % 2), 0.18 + Math.floor(k / 2) * 0.34, z); scene.add(t); } return [x - 1.2, z]; })();
    I.drops = [[19.5, -14.2], [19.5, -13.2], [19.5, -12.2], [19.5, -11.2], [19.5, -10.2]].map(([u, v]) => I.L(18.2, v));
    I.spots = [[8, 4], [13, -3], [6, -12], [16, 6]].map(([u, v]) => I.L(u, v));
    finishShell(I);
  }
}
function makeInsidePeds() {
  INSIDE_LOOPS.forEach((loop, i) => {
    const d = { skin: SKINS[(i + 2) % SKINS.length], hair: ['long', 'short', 'afro', 'cap'][i % 4], hairCol: HAIRS[i % HAIRS.length], top: TOPS[(i * 3 + 1) % TOPS.length], pants: BOTTOMS[i % BOTTOMS.length], kid: i % 3 === 0 };
    const m = buildWalker(d); scene.add(m);
    PEDS.push({ m, loop, k: 0, t: Math.random(), sp: 0.9, dir: 1, x: loop[0][0], z: loop[0][1], yaw: 0, hop: 0, say: 0, inside: true });
  });
}

/* ---------- shopping: pick it up, carry it to the register, pay ---------- */
let CART = null;
function buyEffects(id) { const it = ITEMS[id]; S.bag = S.bag || {}; S.bag[id] = (S.bag[id] || 0) + 1; save(); if (it.fx === 'nitro' && stats.nitro) { P.nitro = stats.nitro; popTxt('NITRO REFILLED!'); } }
function holdFor(mesh) { if (CART && CART.mesh && CART.mesh.parent) CART.mesh.parent.remove(CART.mesh); if (!walker) return; mesh.position.set(0.42, 1.15, 0); walker.add(mesh); }
function itemMesh(id) { const it = ITEMS[id]; if (it.food) return propFor(it.food); const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.22), smat2(it.col, 0.6)); g.add(b); const l = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.1, 0.23), smat2('#ffffff', 0.6)); l.position.y = 0.04; g.add(l); return g; }
function cartDrop(back) { if (!CART) return; if (CART.mesh && CART.mesh.parent) CART.mesh.parent.remove(CART.mesh); if (back) popTxt('PUT BACK'); CART = null; }
function buyFood(id) { if (S.money < ITEMS[id].price) return popMsg('Not enough Bike Bucks.'); addMoney(-ITEMS[id].price); buyEffects(id); closeStore(); CART = { id, paid: true, mesh: itemMesh(id) }; holdFor(CART.mesh); popTxt(ITEMS[id].name + '! ' + (mobile ? 'TAP' : 'PRESS ' + keyName(BIND.start[0])) + ' TO EAT'); }
function storeUse() {   // returns true when the press was used by shopping / talking
  if (!P.foot || JOB) return false;
  if (CART) {
    if (CART.paid) { cartDrop(); popTxt(['YUM!', 'SO GOOD!', 'DELICIOUS!'][Math.random() * 3 | 0]); SFX.ring(); return true; }
    const rg = REGS.find((r) => r.s === CART.s && near(r.x, r.z, 2.2)); const it = ITEMS[CART.id];
    if (rg) { if (S.money < it.price) { popTxt('NOT ENOUGH BIKE BUCKS'); return true; } addMoney(-it.price); buyEffects(CART.id); SFX.buy(); toast('BOUGHT ' + it.name + ' -$' + it.price); cartDrop(); return true; }
    if (SHELF.some((sh) => sh.id === CART.id && near(sh.x, sh.z, 1.8))) { cartDrop(true); return true; }
    popTxt('PAY AT THE REGISTER'); return true;
  }
  const sh = SHELF.find((x) => near(x.x, x.z, 1.5)); if (sh) { CART = { id: sh.id, s: sh.s, paid: false, mesh: itemMesh(sh.id) }; holdFor(CART.mesh); SFX.hop(); return true; }
  const tk = TALKS.find((x) => near(x.x, x.z, 2.2)); if (tk) { audio(); popTxt('HI! WELCOME TO ' + tk.s.name + '!'); openStore(tk.s, tk); return true; }
  return false;
}
function storePrompt() {
  if (!P.foot || JOB) return '';
  const k = mobile ? 'TAP' : keyName(BIND.start[0]);
  if (CART) {
    if (CART.paid) return 'EAT ' + ITEMS[CART.id].name + '  [' + k + ']';
    const it = ITEMS[CART.id]; if (REGS.some((r) => r.s === CART.s && near(r.x, r.z, 2.2))) return 'PAY $' + it.price + ' FOR ' + it.name + '  [' + k + ']';
    if (SHELF.some((sh) => sh.id === CART.id && near(sh.x, sh.z, 1.8))) return 'PUT ' + it.name + ' BACK  [' + k + ']';
    return '';
  }
  const sh = SHELF.find((x) => near(x.x, x.z, 1.5)); if (sh) { const it = ITEMS[sh.id]; return 'PICK UP ' + it.name + ' · $' + it.price + '  [' + k + ']'; }
  const tk = TALKS.find((x) => near(x.x, x.z, 2.2)); if (tk) return 'TALK TO ' + tk.name + ' · ' + tk.role + '  [' + k + ']';
  return '';
}
function storeTick() {   // leaving with unpaid stuff puts it back; employees look at you
  if (CART && !CART.paid && P.foot && !insideOf(P.x, P.z)) { cartDrop(); popTxt('PAY FIRST! ITEM PUT BACK'); }
  for (const t of TALKS) { const d = Math.hypot(t.x - P.x, t.z - P.z); if (d < 9) { const want = Math.atan2(-(P.z - t.m.position.z), P.x - t.m.position.x); t.m.rotation.y += wrapA(want - t.m.rotation.y) * 0.08; } }
}

/* ---------- store menus + shifts: real, physical work (outdoor and inside the stores) ---------- */
let shop = null, JOB = null;
function openStore(s, talk) {
  state = 'menu'; engineSound(false, 0, 0); shop = { s };
  const box = $('stBox'), jobs = STORE_JOBS[s.kind] || [], food = MENU_FOOD[s.kind], k = mobile ? 'the action button' : keyName(BIND.start[0]), ex = shopExtras(s);
  box.innerHTML = `<h2 style="color:${s.col === '#14092a' ? '#00e6ff' : s.col}">${s.name}${s.where ? ' · ' + s.where : ''}</h2><p class="muted">${talk ? talk.name + ' (' + talk.role.toLowerCase() + '): ' : ''}${food ? 'What can I get you? Or grab an apron, we are hiring!' : s.kind === 'parts' ? 'Everything is behind the counter. What do you need?' : s.kind === 'repair' ? 'Bring it in! What are we working on?' : 'Need work? Pick a shift. Shelves are self-serve: carry it to the register to pay.'}</p>
    ${ex ? ex.html : ''}
    ${food ? `<div class="splist">${food.map((id) => `<button class="btn alt" data-buy="${id}"><b>${ITEMS[id].name} · $${ITEMS[id].price}</b><small>Eat it right here</small></button>`).join('')}</div>` : ''}
    <h3 style="margin:6px 0 0;font:18px Anton;letter-spacing:1px">WORK A SHIFT</h3><div class="splist">${jobs.map(([id, n, d]) => `<button class="btn gr" data-job="${id}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>
    <p class="muted" style="margin:0;font-size:11px">Use ${k} to grab, drop and hold. 75 seconds. Finish every task for a $15 bonus.</p>
    <div class="row">${s.kind === 'shop' || s.kind === 'repair' ? '<button class="btn cy" id="stGarage">UPGRADES + PAINT</button>' : ''}${s.kind === 'gas' || s.kind === 'shop' || s.kind === 'repair' ? `<button class="btn ${S.spawn === s.id ? 'gr' : 'alt'}" id="stSpawn">${S.spawn === s.id ? 'YOUR SPAWN ✓' : 'SPAWN HERE'}</button>` : ''}<button class="btn alt" id="stLeave">BYE!</button></div>`;
  $('mStore').classList.add('on');
  $('stLeave').onclick = closeStore;
  box.querySelectorAll('[data-job]').forEach((b) => (b.onclick = () => { closeStore(); startWork(s, b.dataset.job); }));
  box.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => buyFood(b.dataset.buy)));
  if (ex) ex.bind(() => openStore(s, talk));
  if ($('stGarage')) $('stGarage').onclick = () => { closeStore(); openGarage(); };
  if ($('stSpawn')) $('stSpawn').onclick = () => { S.spawn = s.id; save(); openStore(s, talk); };
}
function popMsg(t) { const el = document.createElement('p'); el.className = 'err'; el.textContent = t; $('stBox').appendChild(el); setTimeout(() => el.remove(), 2200); }
function closeStore() { shop = null; $('mStore').classList.remove('on'); state = 'play'; last = performance.now(); }
addEventListener('keydown', (e) => { if (!shop) return; if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeStore(); } });

// world helpers for jobs
function jobMarker(color) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.2, 28), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); ring.rotation.x = -PI / 2; ring.position.y = 0.09; g.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = 1.5; g.add(beam);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.7, 4), new THREE.MeshBasicMaterial({ color })); arrow.rotation.x = PI; arrow.position.y = 3.4; g.add(arrow); g.userData.arrow = arrow;
  scene.add(g); return g;
}
function propFor(kind) {
  const g = new THREE.Group();
  if (kind === 'box') { const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), smat2('#b8874e', 0.9)); g.add(b); const t = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.08), smat2('#d8c8a0', 0.6)); g.add(t); }
  else if (kind === 'tray') { const t = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.42), smat2('#d62a35', 0.5)); g.add(t); const bun = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8, 0, PI * 2, 0, PI / 2), smat2('#d89a4a', 0.6)); bun.position.set(0.1, 0.06, 0); g.add(bun); const fr = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.1), smat2('#d62a35', 0.6)); fr.position.set(-0.15, 0.1, 0.08); g.add(fr); const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.2, 10), smat2('#f4f4f4', 0.5)); cup.position.set(-0.16, 0.12, -0.1); g.add(cup); }
  else if (kind === 'cone') { const c = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 12), smat2('#d8a04a', 0.7)); c.rotation.x = PI; g.add(c); const sc = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), smat2(['#ff9ac8', '#6a3a1a', '#fff6d0', '#a87aff'][Math.random() * 4 | 0], 0.6)); sc.position.y = 0.17; g.add(sc); }
  else if (kind === 'nozzle') { const h = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.08), smat2('#16161c', 0.5)); g.add(h); const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), smat2('#c9ced6', 0.3)); sp.rotation.z = PI / 2; sp.position.set(0.16, 0.08, 0); g.add(sp); }
  else if (kind === 'sponge') { const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.14), smat2('#ffd60a', 0.9)); g.add(s); }
  else if (kind === 'rag') { const s = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.2), smat2('#3fe0d8', 0.9)); g.add(s); }
  else if (kind === 'mop') { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), smat2('#c89a5a', 0.7)); st.rotation.z = 0.7; st.position.set(0.25, -0.35, 0); g.add(st); const hd = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.3), smat2('#e8e8e8', 1)); hd.position.set(0.75, -0.95, 0); g.add(hd); }
  else if (kind === 'wrench') { const h = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.06), smat2('#c9ced6', 0.3)); g.add(h); const j = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 10, 4.5), smat2('#c9ced6', 0.3)); j.position.x = 0.2; g.add(j); }
  else if (kind === 'tire') { const t = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.14, 8, 16), RUBBER); g.add(t); }
  else if (kind === 'case') { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), smat2('#00a0c8', 0.6)); g.add(b); }
  else if (kind === 'patty') { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 14), smat2('#c86a6a', 0.8)); g.add(p); }
  else if (kind === 'burger') { const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14), smat2('#d89a4a', 0.6)); g.add(b1); const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14), smat2('#5a3020', 0.8)); pt.position.y = 0.06; g.add(pt); const top = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8, 0, PI * 2, 0, PI / 2), smat2('#d89a4a', 0.6)); top.position.y = 0.09; g.add(top); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
function holdProp(kind) { dropProp(); if (!walker) return; const p = propFor(kind); p.position.set(0.42, 1.18, 0); walker.add(p); JOB.prop = p; JOB.carry = kind; }
function dropProp() { if (JOB && JOB.prop && JOB.prop.parent) JOB.prop.parent.remove(JOB.prop); if (JOB) { JOB.prop = null; JOB.carry = null; } }
function driveCar(m, from, to, t) { const k = t * t * (3 - 2 * t); m.position.set(lerp(from[0], to[0], k), 0, lerp(from[1], to[1], k)); }
function jobAdd(n, why) { JOB.pay += n; JOB.n++; popTxt(why + ' +$' + n); SFX.ring(); }

const IN = (s) => INTERIORS.find((I) => I.s === s);
function startWork(s, id) {
  if (JOB) endWork(true); cartDrop();
  if (!P.foot) toggleFoot();
  const z = s.z, extras = [], I = IN(s), name = (STORE_JOBS[s.kind].find((j) => j[0] === id) || [id, id])[1];
  JOB = { s, id, name, I, z, t: 0, time: 75, pay: 0, n: 0, goal: 5, step: '', press: 0, extras, mk: jobMarker('#7cff6b'), prompt: '' };
  const J = JOB;
  if (id === 'pump') {
    J.pumps = [z - 6, z + 6].map((pz) => ({ pz, car: null }));
    J.newCar = (pm) => { const cols = ['#2a6fd6', '#f4f4f4', '#26262e', '#ffd60a', '#2a9e5a', '#d62a35']; const m = buildCar(cols[Math.random() * cols.length | 0], ['sedan', 'suv', 'pickup'][Math.random() * 3 | 0]); m.rotation.y = PI / 2; scene.add(m); extras.push(m); pm.car = { m, t: 0, phase: 'in', want: 8 + Math.floor(Math.random() * 30) + [0, 0.25, 0.5, 0.75][Math.random() * 4 | 0], cur: 0 }; };
    J.newCar(J.pumps[0]); J.step = 'grab'; J.cur = J.pumps[0];
  } else if (id === 'truck') {
    J.goal = 6; const truck = buildCar('#f4f4f4', 'van'); truck.position.set(-258, 0, z + 19); scene.add(truck); extras.push(truck);
    J.stack = []; for (let i = 0; i < 6; i++) { const b = propFor('box'); b.position.set(-261.4 - (i % 2) * 0.6, 0.23 + Math.floor(i / 2) * 0.46, z + 18.6 + (i % 3) * 0.2); scene.add(b); extras.push(b); J.stack.push(b); }
    J.pick = [-261.8, z + 18.8]; J.drops = [[-272.5, z]]; J.prop = null; J.carryKind = 'box'; J.step = 'pick';
  } else if (id === 'carhop' || id === 'conehop') {
    const food = id === 'carhop'; J.goal = 6; J.custs = [];
    const spots = food ? [-12, -6, 6, 12].map((dz) => [-260.5, z + dz]) : [[-259, z - 12], [-259, z + 12], [-265, z - 18], [-265, z + 18]];
    spots.forEach(([x, zz], i) => {
      let m; const col = ['#2a6fd6', '#d62a35', '#2a9e5a', '#b48ce6'][i];
      if (food) { m = buildCar(col, ['sedan', 'suv', 'van', 'pickup'][i]); m.position.set(x - 1.5, 0, zz); }
      else { m = buildWalker({ skin: SKINS[i], hair: ['afro', 'cap', 'long', 'short'][i], hairCol: HAIRS[i], top: col, pants: BOTTOMS[i], kid: i % 2 === 0 }); m.position.set(x, 0, zz); m.rotation.y = PI; }
      scene.add(m); extras.push(m);
      const tag = label(['BLUE', 'RED', 'GREEN', 'PURPLE'][i], col, 0.55); tag.position.set(x, 2.7, zz); scene.add(tag); extras.push(tag);
      J.custs.push({ x: x + (food ? 0.6 : 0.9), z: zz, name: ['BLUE', 'RED', 'GREEN', 'PURPLE'][i] });
    });
    J.step = 'pick';
  } else if (id === 'wash') {
    J.goal = 4; J.spots = [];
    for (let i = 0; i < 4; i++) {
      const m = buildVehicle(['mini', 'trail', 'moto', 'trail'][i], { body: ['#2a6fd6', '#d62a35', '#2a9e5a', '#ffd60a'][i], accent: '#ffffff', design: 'stripes', rims: '#c9ced6', num: 3 + i }, null);
      const bx = -261, bz = z - 15 + i * 10; m.root.position.set(bx, 0, bz); m.root.rotation.y = PI / 2; scene.add(m.root); extras.push(m.root);
      const mud = []; for (let k = 0; k < 9; k++) { const sp = new THREE.Mesh(SPH, smat2('#5a3a1e', 1)); sp.scale.setScalar(0.14 + Math.random() * 0.12); sp.position.set(-0.8 + Math.random() * 1.6, 0.4 + Math.random() * 0.7, (Math.random() - 0.5) * 0.45); m.body.add(sp); mud.push(sp); }
      J.spots.push({ x: bx + 1.3, z: bz, vis: mud, prog: 0 });
    }
    J.holdTime = 2.6; J.tool = 'sponge'; J.verb = 'SCRUB'; J.done = 'SPARKLING!'; J.per = 9; holdProp('sponge'); J.step = 'hold';
  } else if (id === 'cooler' || id === 'stock' || id === 'parts' || id === 'tires') {
    J.goal = id === 'tires' ? 5 : id === 'parts' ? 4 : id === 'cooler' ? 4 : 6;
    J.pick = id === 'tires' ? I.pile : I.pallet; J.drops = I.drops.slice(0, J.goal); J.carryKind = id === 'tires' ? 'tire' : id === 'cooler' ? 'case' : 'box';
    const pm = propFor(J.carryKind); pm.position.set(J.pick[0], 0.3, J.pick[1]); scene.add(pm); extras.push(pm);
    J.step = 'pick';
  } else if (id === 'mop' || id === 'tables' || id === 'mechanic') {
    J.spots = [];
    if (id === 'mop') { for (const [x, zz] of I.spots) { const sp = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ color: s.kind === 'repair' ? '#1a1a1e' : s.kind === 'scoops' ? '#ff9ac8' : '#8a6a3a', transparent: true, opacity: 0.75, depthWrite: false })); sp.rotation.x = -PI / 2; sp.position.set(x, 0.12, zz); sp.scale.set(1 + Math.random() * 0.5, 1, 1); scene.add(sp); extras.push(sp); J.spots.push({ x, z: zz, vis: [sp], prog: 0, shrink: true }); } J.tool = 'mop'; J.verb = s.kind === 'repair' ? 'SWEEP' : 'MOP'; J.done = 'CLEAN!'; J.per = 6; J.holdTime = 2.2; }
    else if (id === 'tables') { for (const t of I.tables) { const marks = []; for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.12 + Math.random() * 0.1, 12), new THREE.MeshBasicMaterial({ color: s.kind === 'scoops' ? '#ff6aa8' : '#8a5a2a' })); m.rotation.x = -PI / 2; m.position.set(t.x + (Math.random() - 0.5) * 0.8, 0.79, t.z + (Math.random() - 0.5) * 0.8); scene.add(m); extras.push(m); marks.push(m); } J.spots.push({ x: t.x + 1.4 * (s.kind ? 1 : 1) * I.dir, z: t.z, vis: marks, prog: 0 }); } J.tool = 'rag'; J.verb = 'WIPE'; J.done = 'SHINY!'; J.per = 5; J.holdTime = 1.8; }
    else { for (const b of I.bikes) J.spots.push({ x: b.x, z: b.z, vis: [], prog: 0, bike: b }); J.tool = 'wrench'; J.verb = 'FIX'; J.done = 'FIXED IT!'; J.per = 12; J.holdTime = 3.2; }
    J.goal = J.spots.length; holdProp(J.tool); J.step = 'hold';
  } else if (id === 'cook') {
    J.goal = 4; J.step = 'fridge'; J.patty = null; J.cookT = 0;
  }
  $('jobHud').classList.add('on'); toast(name + '!');
}
function endWork(quiet, why) {
  if (!JOB) return; const pay = Math.round(JOB.pay + (JOB.n >= JOB.goal ? 15 : 0));
  dropProp(); for (const m of JOB.extras) scene.remove(m); scene.remove(JOB.mk); $('jobHud').classList.remove('on');
  if (pay > 0) addMoney(pay);
  if (!quiet) toast((why || (JOB.n >= JOB.goal ? 'SHIFT COMPLETE!' : 'SHIFT OVER!')) + ' +$' + pay + (JOB.n >= JOB.goal ? ' (incl. $15 bonus)' : ''));
  JOB = null; $('act').classList.remove('on');
}
function near(x, z, r = 1.7) { return Math.hypot(P.x - x, P.z - z) < r; }

function updateWork(dt) {
  const J = JOB; if (!J || !P.foot) return;
  J.t += dt; const useHeld = held('start') || inp.useT, press = J.press; J.press = 0;
  let tx = null, tz = null; J.prompt = '';
  if (Math.hypot(P.x - (J.s.kind === 'repair' ? 280 : -270), P.z - J.z) > 75) return endWork(false, 'YOU LEFT WORK');
  if (J.t >= J.time) return endWork(false);
  const k = keyName(BIND.start[0]), HOLD = mobile ? 'HOLD THE BUTTON' : 'HOLD ' + k, TAP = mobile ? 'TAP' : 'PRESS ' + k;
  if (J.id === 'pump') {
    for (const pm of J.pumps) if (pm.car) { const c = pm.car; c.t = Math.min(1, c.t + dt / 2.5);
      if (c.phase === 'in') driveCar(c.m, [-236, pm.pz + 3.4], [-259.2, pm.pz], c.t); else if (c.phase === 'out') { driveCar(c.m, [-259.2, pm.pz], [-236, pm.pz - 3.4], c.t); if (c.t >= 1) { scene.remove(c.m); pm.car = null; } } }
    const pm = J.cur, c = pm && pm.car;
    if (!pm.car && !J.pumps.some((p) => p.car && p.car.phase !== 'out')) { J.cur = J.pumps[J.n % 2]; if (!J.cur.car) J.newCar(J.cur); J.step = 'grab'; }
    if (J.step === 'grab') { tx = -263.3; tz = pm.pz + 1.2; J.say = 'Grab the nozzle at the pump'; if (near(tx, tz)) { J.prompt = TAP + ' TO GRAB THE NOZZLE'; if (press) { holdProp('nozzle'); J.step = 'fill'; SFX.hop(); } } }
    else if (J.step === 'fill' && c) { tx = -261.4; tz = pm.pz - 1.0; J.say = c.t < 1 ? 'Wait for the car to pull in' : `Fill it: driver wants $${c.want.toFixed(2)} · now $${c.cur.toFixed(2)}`;
      if (near(tx, tz, 1.9) && c.t >= 1) { J.prompt = `${HOLD} TO PUMP · $${c.cur.toFixed(2)} / $${c.want.toFixed(2)}`;
        if (useHeld) { const left = c.want - c.cur; c.cur += (left > 3 ? 6 : left > 0.6 ? 1.6 : 0.6) * dt; J.filling = true; }
        else if (J.filling && c.cur > 0) { J.filling = false; const diff = Math.abs(c.cur - c.want); if (c.cur >= c.want - 0.6) { const pay = diff < 0.15 ? 14 : diff < 0.6 ? 10 : diff < 2 ? 6 : 3; jobAdd(pay, diff < 0.15 ? 'PERFECT FILL!' : diff < 0.6 ? 'CLOSE!' : c.cur > c.want ? 'OVERFILLED' : 'FILLED'); J.step = 'hang'; } } } }
    else if (J.step === 'hang') { tx = -263.3; tz = pm.pz + 1.2; J.say = 'Hang the nozzle back up'; if (near(tx, tz)) { J.prompt = TAP + ' TO HANG IT UP'; if (press) { dropProp(); c.phase = 'out'; c.t = 0; J.step = 'next'; SFX.hop(); if (J.n >= J.goal) return endWork(false); const nx = J.pumps[J.n % 2]; if (!nx.car) J.newCar(nx); J.cur = nx; } } }
    else J.step = 'grab';
  } else if (J.pick) {   // carry jobs: truck, coolers, shelves, parts, tires
    const left = J.goal - J.n;
    if (J.step === 'pick') { [tx, tz] = J.pick; J.say = `Grab a ${J.carryKind === 'tire' ? 'tire' : J.carryKind === 'case' ? 'drink case' : 'box'} (${left} to go)`; if (near(tx, tz, 2)) { J.prompt = TAP + ' TO PICK IT UP'; if (press) { if (J.stack && J.stack.length) scene.remove(J.stack.pop()); holdProp(J.carryKind); J.step = 'drop'; SFX.hop(); } } }
    else { const d = J.drops[Math.min(J.n, J.drops.length - 1)]; [tx, tz] = d; J.say = J.id === 'truck' ? 'Carry it to the store door' : J.id === 'tires' ? 'Put it on the tire rack' : J.id === 'cooler' ? 'Load it into the cooler' : 'Stock the empty shelf spot';
      if (near(tx, tz, 1.8)) { J.prompt = TAP + ' TO ' + (J.id === 'truck' ? 'DROP IT OFF' : 'STOCK IT'); if (press) { dropProp(); if (J.id !== 'truck') { const pm = propFor(J.carryKind); pm.position.set(tx, J.carryKind === 'tire' ? 1.0 + J.n * 0.0 : 1.2, tz); if (J.carryKind === 'tire') pm.rotation.y = PI / 2; scene.add(pm); J.extras.push(pm); } jobAdd(6, J.id === 'tires' ? 'RACKED' : 'STOCKED'); J.step = 'pick'; if (J.n >= J.goal) return endWork(false); } } }
  } else if (J.custs) {   // car hop / cone runner
    if (J.step === 'pick') { tx = -272.5; tz = J.z; J.say = 'Grab the next order at the door'; if (near(tx, tz, 2)) { J.prompt = TAP + ' TO GRAB THE ORDER'; if (press) { holdProp(J.id === 'carhop' ? 'tray' : 'cone'); J.who = J.custs[Math.random() * J.custs.length | 0]; J.pt = J.t; J.step = 'drop'; SFX.hop(); } } }
    else { const w = J.who; tx = w.x; tz = w.z; J.say = `Take it to the ${w.name} ${J.id === 'carhop' ? 'car' : 'customer'}`; if (near(tx, tz, 2)) { J.prompt = TAP + ' TO HAND IT OVER'; if (press) { dropProp(); const fast = J.t - J.pt < 9 ? 4 : 0; jobAdd(7 + fast, fast ? 'SPEEDY SERVICE!' : 'ORDER UP!'); J.step = 'pick'; if (J.n >= J.goal) return endWork(false); } } }
    if (J.step === 'drop' && press) for (const c of J.custs) if (c !== J.who && near(c.x, c.z, 2)) popTxt('WRONG ONE! THIS GOES TO ' + J.who.name);
  } else if (J.spots) {   // hold jobs: mop, wipe, scrub, fix
    const sp = J.spots.find((x) => x.prog < 1); if (!sp) return endWork(false);
    tx = sp.x; tz = sp.z; J.say = `${J.verb} them all (${J.spots.filter((x) => x.prog >= 1).length}/${J.spots.length} done)`;
    if (near(tx, tz, 1.9)) { J.prompt = `${HOLD} TO ${J.verb} · ${Math.round(sp.prog * 100)}%`;
      if (useHeld) { sp.prog = Math.min(1, sp.prog + dt / J.holdTime); if (sp.shrink) sp.vis.forEach((m) => m.scale.setScalar(Math.max(0.01, 1 - sp.prog))); else { const keep = Math.ceil(sp.vis.length * (1 - sp.prog)); sp.vis.forEach((m, i) => (m.visible = i < keep)); }
        if (J.prop) { J.prop.position.y = 1.15 + Math.sin(J.t * 24) * 0.07; J.prop.position.z = Math.sin(J.t * 12) * 0.15; }
        if (Math.random() < dt * 18) emit(tx, 0.6, tz, (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2, 0.5, J.id === 'mechanic' ? '#ffd060' : '#dff4ff');
        if (sp.prog >= 1) { sp.vis.forEach((m) => (m.visible = false)); jobAdd(J.per, J.done); } } }
  } else if (J.id === 'cook') {
    const I = J.I; J.cookT = J.patty ? J.cookT + dt : 0;
    if (J.patty) { const c = J.cookT; J.patty.material.color.set(c < 3 ? '#c86a6a' : c < 4.5 ? '#9a5a3a' : c < 7.5 ? '#5a3020' : '#1a1210'); }
    if (J.step === 'fridge') { [tx, tz] = I.fridge; J.say = 'Get a patty from the fridge'; if (near(tx, tz, 1.8)) { J.prompt = TAP + ' TO GRAB A PATTY'; if (press) { holdProp('patty'); J.step = 'grill'; SFX.hop(); } } }
    else if (J.step === 'grill') { [tx, tz] = I.grill; J.say = 'Put it on the grill'; if (near(tx, tz, 1.8)) { J.prompt = TAP + ' TO PUT IT ON'; if (press) { dropProp(); J.patty = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14), new THREE.MeshLambertMaterial({ color: '#c86a6a' })); const [gx, gz] = I.L(15, -6); J.patty.position.set(gx, 1.08, gz); scene.add(J.patty); J.extras.push(J.patty); J.cookT = 0; J.step = 'cooking'; SFX.nitro(); } } }
    else if (J.step === 'cooking') { [tx, tz] = I.grill; const c = J.cookT; J.say = c < 4.5 ? 'Sizzle… wait till it turns brown' : c < 7.5 ? 'DONE! Take it off now!' : 'Burning!!'; if (Math.random() < dt * 10) emit(J.patty.position.x, 1.2, J.patty.position.z, (Math.random() - 0.5), 1.5, (Math.random() - 0.5), 0.8, c > 7.5 ? '#2a2a2a' : '#e8e8e8');
      if (near(tx, tz, 1.8)) { J.prompt = (c < 4.5 ? 'COOKING… ' : c < 7.5 ? 'READY! ' : 'BURNT! ') + TAP + ' TO TAKE IT OFF'; if (press) { scene.remove(J.patty); if (c < 4.5) { popTxt('STILL RAW! BACK ON THE GRILL'); scene.add(J.patty); } else if (c >= 7.5) { J.patty = null; popTxt('BURNT! TOSS IT, GET A NEW ONE'); J.step = 'fridge'; } else { J.perfect = c > 5 && c < 7; J.patty = null; holdProp('patty'); J.prop.children[0].material = smat2('#5a3020', 0.8); J.step = 'prep'; SFX.hop(); } } } }
    else if (J.step === 'prep') { [tx, tz] = I.prep; J.say = 'Build the burger at the prep table'; if (near(tx, tz, 1.8)) { J.prompt = TAP + ' TO ADD BUN, CHEESE + LETTUCE'; if (press) { holdProp('burger'); J.step = 'serve'; SFX.hop(); } } }
    else if (J.step === 'serve') { [tx, tz] = I.window; J.say = 'Put it in the pickup window'; if (near(tx, tz, 1.8)) { J.prompt = TAP + ' TO SERVE IT'; if (press) { dropProp(); jobAdd(J.perfect ? 14 : 10, J.perfect ? 'PERFECT BURGER!' : 'ORDER UP!'); J.step = 'fridge'; if (J.n >= J.goal) return endWork(false); } } }
  }
  if (tx !== null) { J.mk.visible = true; J.mk.position.set(tx, groundAt(tx, tz) + (insideOf(tx, tz) ? 0.08 : 0), tz); J.mk.userData.arrow.position.y = 3.2 + Math.sin(J.t * 4) * 0.2; J.mk.userData.arrow.rotation.y = J.t * 2; } else J.mk.visible = false;
  G.target = tx !== null && !near(tx, tz, 6) ? [tx, tz] : null;
  $('jobHud').innerHTML = `<b>${J.name}</b> · ⏱ ${Math.max(0, Math.ceil(J.time - J.t))}s · 💵 $${Math.round(J.pay)} · ${J.n}/${J.goal}<br><span>${J.say || ''}</span>`;
  if (walker && J.carry) { const a = walker.userData.arms; if (a) { a[0].rotation.z = 1.15; a[1].rotation.z = 1.15; } }
}

/* ---------- repair shops (east side) + spawn points (gas stations, repair shops, ZEV MOTORS) ---------- */
const REPAIRS = [
  { id: 'fix1', name: 'ZEV SPORTS', where: 'PARK SIDE', kind: 'repair', z: 60, col: '#ff6a00', sign: '#14092a' },
  { id: 'fix2', name: 'ZEV SPORTS', where: 'HILL SIDE', kind: 'repair', z: 180, col: '#ff6a00', sign: '#14092a' },
];
const LOGO = (() => { const t = new THREE.TextureLoader().load('assets/zev-sports.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
const logoMat = new THREE.MeshBasicMaterial({ map: LOGO, transparent: true, alphaTest: 0.05 });
function paintStalls(x, z, dir) {   // three painted motorcycle stalls; the open end faces the road
  const white = smat2('#f0f0f0', 0.7);
  for (let i = -1.5; i <= 1.5; i += 1) { const ln = new THREE.Mesh(new THREE.BoxGeometry(4, 0.02, 0.12), white); ln.position.set(x, 0.075, z + i * 2.4); scene.add(ln); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 7.2), white); back.position.set(x - dir * 2, 0.075, z); scene.add(back);
  const txt = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: textTex('MOTORCYCLE', 512, 128, null, '#f0f0f0'), transparent: true, depthWrite: false })); txt.rotation.x = -PI / 2; txt.rotation.z = dir > 0 ? PI / 2 : -PI / 2; txt.position.set(x - dir * 1.2, 0.08, z + 2.4); scene.add(txt);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), smat2('#8a8e98', 0.4)); post.position.set(x - dir * 2.3, 1.1, z - 3.6); scene.add(post);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshBasicMaterial({ map: textTex(['MC', 'PARKING'], 128, 160, '#2a6fd6', '#ffffff'), side: THREE.DoubleSide })); sg.position.set(x - dir * 2.3, 2.0, z - 3.6); sg.rotation.y = dir > 0 ? PI / 2 : -PI / 2; scene.add(sg);
}
function buildRepairs() {
  const asphalt = surf(smat2('#8a8a90', 0.9), 'asphalt');
  for (const r of REPAIRS) {
    const z = r.z, g = new THREE.Group(); scene.add(g);
    const lot = new THREE.Mesh(new THREE.BoxGeometry(49, 0.06, 56), asphalt); lot.position.set(273.5, 0.03, z); lot.receiveShadow = true; g.add(lot);
    const bx = 286, bw = 22, bd = 32, bh = 7.5;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 1.0, bd + 0.4), smat2(r.col, 0.5)); trim.position.set(bx, bh + 0.5, z); g.add(trim);
    // two service bays: one rolled up (dark inside, car on a lift), one closed (ribbed door)
    for (const [dz, open] of [[-7, false], [7, false]]) {
      const bay = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.2), open ? new THREE.MeshBasicMaterial({ color: '#141418' }) : smat2('#d8dce4', 0.5)); bay.position.set(bx - bw / 2 - 0.03, 2.6, z + dz); bay.rotation.y = -PI / 2; g.add(bay);
      if (!open) for (let i = 0; i < 9; i++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 9), smat2('#9aa0aa', 0.4)); rib.position.set(bx - bw / 2 - 0.06, 0.4 + i * 0.55, z + dz); g.add(rib); }
      else { const car = buildCar(['#d62a35', '#2a6fd6'][REPAIRS.indexOf(r)], 'sedan'); car.position.set(bx - bw / 2 + 2.5, 1.1, z + dz); car.rotation.y = PI; g.add(car);
        for (const sz of [-1.1, 1.1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.6, 0.3), smat2('#ffd60a', 0.5)); post.position.set(bx - bw / 2 + 2.5, 1.3, z + dz + sz * 1.4); g.add(post); } }
    }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.17, 8, 18), RUBBER); t.rotation.x = PI / 2; t.position.set(bx - bw / 2 - 1.6, 0.18 + j * 0.34, z + 14 + i * 0.95 - 1); g.add(t); }
    solid(bx - bw / 2 - 1.6, z + 14, 1.2, 3, 1.4);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9.4, 8), smat2('#6a6e78', 0.4)); pole.position.set(252, 4.5, z - 24); g.add(pole); solid(252, z - 24, 0.8, 0.8, 9);
    for (const sd of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 6.1), logoMat); pl.position.set(252 + sd * 0.05, 11.6, z - 24); pl.rotation.y = sd * PI / 2; g.add(pl); }
    // rooftop billboard with the big logo, facing the road
    const bb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 10.6, 9.4), smat2('#1a1a20', 0.6)); bb.position.set(bx - 2, bh + 5.8, z); g.add(bb);
    for (const zz of [-3, 3]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.2, 0.3), smat2('#6a6e78', 0.4)); leg.position.set(bx - 2, bh + 0.6, z + zz); g.add(leg); }
    const big = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 10.3), logoMat); big.position.set(bx - 2.22, bh + 5.8, z); big.rotation.y = -PI / 2; g.add(big);
    const wl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.7), logoMat); wl.position.set(bx - bw / 2 - 0.36, 5.3, z); wl.rotation.y = -PI / 2; g.add(wl);
  }
}
const SPAWNS = [];
function makeSpawns() {
  for (const s of STORES) if (s.kind === 'gas' || s.kind === 'shop') SPAWNS.push({ id: s.id, name: s.name, x: -256, z: s.z - 20, yaw: 0, type: s.kind === 'gas' ? 'GAS STATION' : 'VEHICLE SHOP' });
  for (const r of REPAIRS) SPAWNS.push({ id: r.id, name: r.name + ' · ' + r.where, x: 256, z: r.z + 18, yaw: PI, type: 'REPAIR SHOP' });
  for (const p of SPAWNS) paintStalls(p.x, p.z, p.yaw === 0 ? 1 : -1);   // you spawn parked in a motorcycle stall
  if (!S.spawn || !SPAWNS.some((s) => s.id === S.spawn)) S.spawn = 'gas1';
}
const spawnById = (id) => SPAWNS.find((s) => s.id === id) || SPAWNS[0];
function goSpawn(sp, quiet) { clearAct(); if (JOB) endWork(true); placePlayer(sp.x, sp.z, sp.yaw); camPos.set(sp.x - Math.cos(sp.yaw) * 8, 4, sp.z + Math.sin(sp.yaw) * 8); if (!quiet) toast('SPAWNED AT ' + sp.name); }
function spawnView(from) {
  const box = $('stBox');
  box.innerHTML = `<h2>SPAWN POINTS</h2><p class="muted">Pick where you come into the city. Your pick is saved for next time.</p>
    <div class="splist">${SPAWNS.map((sp) => `<button class="btn ${sp.id === S.spawn ? 'gr' : 'alt'}" data-sp="${sp.id}"><b>${sp.name}</b><small>${sp.type}${sp.id === S.spawn ? ' · YOUR SPAWN' : ''}</small></button>`).join('')}</div>
    <div class="row"><button class="btn alt" id="spBack">BACK</button></div>`;
  $('mPause').classList.remove('on'); $('mStore').classList.add('on'); state = 'menu';
  box.querySelectorAll('[data-sp]').forEach((b) => (b.onclick = () => { S.spawn = b.dataset.sp; save(); $('mStore').classList.remove('on'); goSpawn(spawnById(S.spawn)); state = 'play'; last = performance.now(); }));
  $('spBack').onclick = () => { $('mStore').classList.remove('on'); if (from === 'pause') $('mPause').classList.add('on'); else { state = 'play'; last = performance.now(); } };
}
let spawned = false;


/* ================= ZEV PARTS store (east side, between the two ZEV SPORTS shops) ================= */
const PARTS_STORE = { id: 'zparts', name: 'ZEV PARTS', where: '', kind: 'parts', z: 120, col: '#ffd60a', sign: '#14092a' };
STORE_JOBS.parts = [['parts', 'MOVE PARTS BOXES', 'Carry parts boxes from the back room to the shelves.'], ['mop', 'SWEEP THE FLOOR', 'Hold to sweep up the oil spots.']];
function buildPartsStore() {
  const r = PARTS_STORE, z = r.z, g = new THREE.Group(); scene.add(g);
  const lot = new THREE.Mesh(new THREE.BoxGeometry(49, 0.06, 56), surf(smat2('#8a8a90', 0.9), 'asphalt')); lot.position.set(273.5, 0.03, z); lot.receiveShadow = true; g.add(lot);
  const bx = 286, bw = 22, bd = 28, bh = 6.5;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 1.0, bd + 0.4), smat2(r.col, 0.5)); trim.position.set(bx, bh + 0.5, z); g.add(trim);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(bd * 0.7, bd * 0.16), new THREE.MeshBasicMaterial({ map: signTex(r.name, r.col, r.sign) })); sg.position.set(bx - bw / 2 - 0.25, bh + 0.5, z); sg.rotation.y = -PI / 2; g.add(sg);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 8), smat2('#6a6e78', 0.4)); pole.position.set(252, 4.5, z - 22); g.add(pole); solid(252, z - 22, 0.8, 0.8, 9);
  const ps = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.4, 6), smat2(r.col, 0.5)); ps.position.set(252, 9.5, z - 22); g.add(ps);
  for (const side of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2), new THREE.MeshBasicMaterial({ map: signTex(r.name, r.col, r.sign) })); pl.position.set(252 + side * 0.26, 9.5, z - 22); pl.rotation.y = side * PI / 2; g.add(pl); }
  const I = shell(r, 275, -1, z, bw, bd, bh, '#2a2a32');
  counter(I, 4, 9, 5, '#ffd60a', '#16161c'); register(I, 4, 8); employee(I, 5.2, 10, 'PARTS PRO', '#ffd60a', 2.8);
  for (const [u, v] of [[11, -9], [11, -3], [11, 3]]) {   // parts shelves (boxes, pipes, tires)
    I.bx(u, v, 0.95, 7, 0.9, 1.9, '#3a3a42', true);
    for (let tier = 0; tier < 3; tier++) for (const side of [-1, 1]) for (let k = 0; k < 13; k++) I.bx(u - 3.2 + k * 0.5, v + side * 0.5, 0.42 + tier * 0.6, 0.38, 0.16, 0.3, ['#ffd60a', '#d62a35', '#2a6fd6', '#c9ced6', '#16161c'][(k + tier) % 5]);
  }
  for (let k = 0; k < 6; k++) I.bx(20.8, -10 + k * 1.2, 1.6, 0.3, 0.9, 0.9, '#16161c');   // tires on the back wall
  I.pallet = I.L(19, 10); I.drops = [[9.2, -7.6], [12.8, -4.4], [9.2, -1.6], [12.8, 1.6], [9.2, 4.4]].map(([u, v]) => I.L(u, v));
  I.spots = [[7, -6], [14, 0], [8, 6], [17, -12]].map(([u, v]) => I.L(u, v));
  INSIDE_LOOPS.push([I.L(7, -6), I.L(15, -6), I.L(15, 6), I.L(7, 6)]);
  finishShell(I);
}
// extra blocks inside the store menu: the parts catalog (ZEV PARTS) and the shop work (ZEV SPORTS)
function shopExtras(s) {
  const sv = S.vehs[S.veh]; sv.parts = sv.parts || {}; S.partsBag = S.partsBag || {};
  if (s.kind === 'parts') {
    const groups = {}; for (const [id, p] of Object.entries(PARTS)) (groups[p.grp] = groups[p.grp] || []).push([id, p]);
    const html = '<h3 class="mh">PARTS CATALOG <small>Buy here, install at ZEV SPORTS</small></h3>' + Object.entries(groups).map(([gname, list]) => `<div class="mgrp">${gname}</div><div class="splist">${list.map(([id, p]) => { const own = S.partsBag[id] | 0, on = !!sv.parts[id]; return `<button class="btn ${on ? 'gr' : 'alt'}" data-part="${id}"><b>${p.name} · $${p.price}</b><small>${p.desc}${on ? ' · INSTALLED ON YOUR ' + VEH[S.veh].name : own ? ' · IN YOUR BAG (' + own + ')' : ''}</small></button>`; }).join('')}</div>`).join('');
    return { html, bind: (re) => $('stBox').querySelectorAll('[data-part]').forEach((b) => (b.onclick = () => { const p = PARTS[b.dataset.part]; if (S.money < p.price) return popMsg('Not enough Bike Bucks.'); addMoney(-p.price); S.partsBag[b.dataset.part] = (S.partsBag[b.dataset.part] | 0) + 1; save(); SFX.buy(); re(); popMsg('Bought ' + p.name + '. Install it at ZEV SPORTS.'); })) };
  }
  if (s.kind === 'repair') {
    const cond = condOf(), cost = Math.ceil((100 - cond) * 3), bag = Object.entries(S.partsBag).filter(([id, n]) => n > 0 && PARTS[id]), stage = sv.stage | 0, nx = STAGES[stage + 1];
    const html = `<h3 class="mh">SERVICE FOR YOUR ${VEH[S.veh].name} <small>Condition ${Math.round(cond)}%</small></h3>
      <div class="condbar"><i style="width:${cond}%;background:${cond < 60 ? '#ff4d4d' : cond < 85 ? '#ffd60a' : '#7cff6b'}"></i></div>
      <div class="splist"><button class="btn ${cond >= 99.5 ? 'alt' : 'gr'}" id="rpRepair"><b>${cond >= 99.5 ? 'NO REPAIRS NEEDED' : 'REPAIR TO 100% · $' + cost}</b><small>Crashes wear your ride down. Under 60% it loses power.</small></button>
      <button class="btn alt" id="rpNitro"><b>NITRO TOP-UP · FREE</b><small>Fill your nitro tank</small></button></div>
      <div class="mgrp">INSTALL PARTS ($50 labor each)</div><div class="splist">${bag.length ? bag.map(([id, n]) => `<button class="btn ${sv.parts[id] ? 'alt' : 'cy'}" data-inst="${id}"><b>${PARTS[id].name} (${n})</b><small>${sv.parts[id] ? 'Already on this ride' : PARTS[id].desc}</small></button>`).join('') : '<p class="muted" style="margin:0">No parts in your bag. Buy some at ZEV PARTS next door.</p>'}</div>
      <div class="mgrp">ENGINE SWAP · now: ${STAGES[stage].name}</div><div class="splist">${nx ? `<button class="btn cy" id="rpStage"><b>UPGRADE TO ${nx.name} · $${nx.price}</b><small>+${Math.round((nx.top / STAGES[stage].top - 1) * 100)}% top speed, +${Math.round((nx.accel / STAGES[stage].accel - 1) * 100)}% acceleration</small></button>` : '<p class="muted" style="margin:0">Maxed out: race engine installed.</p>'}</div>
      ${Object.keys(sv.parts).length ? `<p class="muted" style="margin:0;font-size:11px">Installed: ${Object.keys(sv.parts).map((id) => PARTS[id] && PARTS[id].name).filter(Boolean).join(', ')}</p>` : ''}`;
    return { html, bind: (re) => {
      $('rpRepair').onclick = () => { if (cond >= 99.5) return; if (S.money < cost) return popMsg('Not enough Bike Bucks.'); addMoney(-cost); sv.cond = 100; save(); stats = vehStats(S.veh); SFX.buy(); re(); popMsg('Good as new!'); };
      $('rpNitro').onclick = () => { if (stats.nitro) P.nitro = stats.nitro; popMsg(stats.nitro ? 'Nitro full!' : 'Your ride has no nitro yet (garage upgrade).'); };
      $('stBox').querySelectorAll('[data-inst]').forEach((b) => (b.onclick = () => { const id = b.dataset.inst; if (sv.parts[id]) return popMsg('Already installed on this ride.'); if (S.money < 50) return popMsg('Labor is $50.'); addMoney(-50); S.partsBag[id]--; sv.parts[id] = 1; save(); stats = vehStats(S.veh); SFX.buy(); re(); popMsg(PARTS[id].name + ' installed!'); }));
      if ($('rpStage')) $('rpStage').onclick = () => { if (S.money < nx.price) return popMsg('Not enough Bike Bucks.'); addMoney(-nx.price); sv.stage = stage + 1; save(); stats = vehStats(S.veh); SFX.buy(); re(); popMsg(nx.name + ' installed. Feel that?'); };
    } };
  }
  return null;
}

/* ================= DELIVERY PLACES + JOB OFFERS (pop up at the top: accept or decline) ================= */
const STREETS = ['OAK', 'MAPLE', 'PINE', 'ELM', 'CEDAR', 'BIRCH', 'ASPEN'], PLACES = [];
function makePlaces() {
  HOUSE_FRONTS.forEach((h, i) => {
    const rz = R.reduce((a, r) => (Math.abs(h.z - r) < Math.abs(h.z - a) ? r : a), R[0]), rx = R.reduce((a, r) => (Math.abs(h.x - r) < Math.abs(h.x - a) ? r : a), R[0]);
    const onAve = Math.abs(h.z - rz) < Math.abs(h.x - rx), name = (100 + ((Math.abs(Math.round(h.x)) * 7 + Math.abs(Math.round(h.z)) * 3) % 880)) + ' ' + (onAve ? STREETS[R.indexOf(rz)] + ' AVE' : STREETS[R.indexOf(rx)] + ' ST');
    PLACES.push({ name: h.perci ? "PERCI'S HOUSE" : name, x: h.x, z: h.z, kind: 'house' });
  });
  PLACES.push({ name: "GRANDMA'S HOUSE", x: 0, z: 371, kind: 'house' }, { name: 'MX PARK GATE', x: 185, z: -14, kind: 'spot' }, { name: 'HILLTOP LOOKOUT', x: 130, z: 372, kind: 'spot' });
  for (const s of [...STORES, PARTS_STORE, ...REPAIRS]) PLACES.push({ name: s.name + (s.where ? ' · ' + s.where : ''), x: s.kind === 'repair' || s.kind === 'parts' ? 252 : -252, z: s.z, kind: 'store', s });
}
const pickPlace = (f) => { const l = PLACES.filter(f); return l[Math.random() * l.length | 0]; };
let OFFER = null, offerT = 25;
function makeOffer() {
  const store = (id) => PLACES.find((p) => p.s && p.s.id === id), houses = (p) => p.kind === 'house';
  const kinds = [
    () => ({ icon: '🍔', title: 'FOOD DELIVERY', item: 'HOT FOOD', from: store(Math.random() < 0.5 ? 'burger' : 'scoops'), stops: 1 + (Math.random() * 2 | 0), fragile: true, base: 60 }),
    () => ({ icon: '📦', title: 'PACKAGE ROUTE', item: 'PACKAGES', from: store(['mart', 'gas1', 'gas2', 'motors'][Math.random() * 4 | 0]), stops: 2 + (Math.random() * 3 | 0), fragile: false, base: 45 }),
    () => ({ icon: '🔧', title: 'PARTS RUN', item: 'PARTS BOX', from: store('zparts'), to: [store(Math.random() < 0.5 ? 'fix1' : 'fix2')], fragile: false, base: 90 }),
    () => ({ icon: '🛒', title: "GRANDMA'S GROCERIES", item: 'GROCERIES', from: store('mart'), to: [PLACES.find((p) => p.name === "GRANDMA'S HOUSE")], fragile: true, base: 110 }),
    () => ({ icon: '🍦', title: 'ICE CREAM RUN', item: 'ICE CREAM', from: store('scoops'), stops: 2 + (Math.random() * 2 | 0), fragile: true, base: 55, melt: true }),
  ];
  const o = kinds[Math.random() * kinds.length | 0]();
  if (!o.to) { const used = new Set(); o.to = []; while (o.to.length < o.stops) { const h = pickPlace(houses); if (!used.has(h.name)) { used.add(h.name); o.to.push(h); } } }
  let dist = Math.hypot(o.from.x - P.x, o.from.z - P.z), px = o.from.x, pz = o.from.z; for (const t of o.to) { dist += Math.hypot(t.x - px, t.z - pz); px = t.x; pz = t.z; }
  o.dist = dist; o.pay = Math.round(o.base * o.to.length + dist * 0.35); o.time = Math.round(30 + dist / 7 + o.to.length * 8); o.ttl = 15;
  return o;
}
function showOffer(o) {   // job offers arrive on your phone
  OFFER = o; o.ttl = o.ttl0 = 25; phoneNote('New job offer · ' + o.icon + ' $' + o.pay + (mobile ? ' · tap 📱' : ' · ' + keyName(BIND.phone[0]) + ' to view, ' + keyName(BIND.accept[0]) + ' to accept'));
  SFX.ring(); setTimeout(() => SFX.ring(), 180); phoneBadge(); if (PH.open) phoneDraw();
}
function hideOffer() { OFFER = null; offerT = 35 + Math.random() * 30; phoneBadge(); if (PH.open) phoneDraw(); }
function declineOffer() { if (!OFFER) return; hideOffer(); }
function acceptOffer() {
  const o = OFFER; if (!o) return; hideOffer();
  if (G.act || JOB) return popTxt('FINISH YOUR CURRENT JOB FIRST');
  if (P.foot) toggleFoot();
  G.act = { type: 'delivery', def: { id: 'delivery' }, offer: o, phase: 'pickup', stop: 0, dest: [o.from.x, o.from.z], time: o.time, t: 0, cargo: 100, fragile: o.fragile ? 1 : 0, earned: 0 };
  toast('PICK UP AT ' + o.from.name);
}
function updateOffers(dt) {
  if (state !== 'play') return;
  if (OFFER) { OFFER.ttl -= dt; if (OFFER.ttl <= 0 || G.act || JOB || shop) hideOffer(); return; }
  if (G.act || JOB || P.foot || CART) return;
  offerT -= dt; if (offerT <= 0) showOffer(makeOffer());
}
function updateDelivery(A) {
  const o = A.offer; if (o.melt) A.cargo = Math.max(0, A.cargo - 0.6 / 60);
  if (A.phase === 'pickup') { A.dest = [o.from.x, o.from.z]; if (Math.hypot(P.x - A.dest[0], P.z - A.dest[1]) < 6) { A.phase = 'drop'; popTxt('PICKED UP ' + o.item + '!'); SFX.coin(); } }
  else { const t = o.to[A.stop]; A.dest = [t.x, t.z]; if (Math.hypot(P.x - t.x, P.z - t.z) < 6) { const per = Math.round(o.pay / o.to.length); A.earned += per; A.stop++; popTxt('DROPPED OFF AT ' + t.name + ' +$' + per); SFX.coin(); if (A.stop >= o.to.length) return finishJob(true); } }
  setDest(A.dest); G.target = A.dest;
  if (A.cargo <= 0 || A.t >= A.time) return finishJob(false);
}

/* ================= DRIVING ASSIST (turns + jumps), on by default ================= */
if (S.assist == null) S.assist = true;
function onRoadAxis(x, z) { return Math.abs(x) <= 250 && Math.abs(z) <= 250 && (R.some((r) => Math.abs(x - r) < 7) || R.some((r) => Math.abs(z - r) < 7)); }
function assistTurn(dt, sp0) {   // keeps you in your lane on straights and slows you into sharp turns
  if (!S.assist || !P.ground || P.foot) return;
  if (Math.abs(P.st || 0) > 0.55 && sp0 > 17) P.speed -= (sp0 - 17) * 1.1 * Math.abs(P.st) * dt;
  if (Math.abs(P.st || 0) < 0.05 && sp0 > 6 && onRoadAxis(P.x, P.z)) { const snap = Math.round(P.yaw / (PI / 2)) * (PI / 2), d = wrapA(snap - P.yaw); if (Math.abs(d) < 0.12) P.yaw += d * Math.min(1, dt * 1.2); }
}


/* ================= THE PHONE (📱 / Tab): time + weather, job offers, friends + calls, map, spawn, settings ================= */
const PH = { open: false, app: 'home', unseen: 0, ringFrom: null, lastWx: '' };
function phoneToggle(force) { PH.open = force == null ? !PH.open : force; $('phone').classList.toggle('on', PH.open); if (PH.open) { if (!PH.ringFrom && PH.app === 'call') PH.app = 'home'; PH.unseen = 0; phoneDraw(); } phoneBadge(); }
function phoneBadge() { const n = (OFFER ? 1 : 0) + (PH.ringFrom ? 1 : 0); const b = $('phBadge'); b.textContent = n; b.style.display = n && !PH.open ? '' : 'none'; $('hPhone').classList.toggle('buzz', !!PH.ringFrom || (!!OFFER && !PH.open)); }
function phoneNote(t) { const el = $('phNote'); el.textContent = '📱 ' + t; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(PH.nt); PH.nt = setTimeout(() => el.classList.remove('on'), 2600); }
function phoneApp(a) { PH.app = a; phoneDraw(); }
function wxText() { return (WX.temp != null ? WX.temp + '°F ' : '') + ({ rain: 'Rain 🌧', storm: 'Storms ⛈', snow: 'Snow ❄️', fog: 'Fog 🌫', cloudy: 'Cloudy ☁️' }[WX.kind] || (NIGHTU.value > 0.5 ? 'Clear 🌙' : 'Sunny ☀️')); }
function clockText(full) { const h = clockHour(), hr = Math.floor(h), d = new Date(), mi = /[?&]hour=/.test(location.search) ? Math.round((h % 1) * 60) : d.getMinutes(); return ((hr % 12) || 12) + ':' + String(mi).padStart(2, '0') + (full ? (hr < 12 ? ' AM' : ' PM') : ''); }
function phoneDraw() {
  $('phClock').textContent = clockText(false);
  if (!PH.open) return;
  const sc = $('phScr'), C = window.CREW, st = C ? C.status() : { inLobby: false, count: 0, max: 15 }, riders = C && st.inLobby ? C.riders() : [];
  const app = (id, ic, name, badge) => `<button class="pa" data-app="${id}"><span class="pi">${ic}${badge ? `<i>${badge}</i>` : ''}</span><small>${name}</small></button>`;
  if (PH.app === 'call' && PH.ringFrom) {
    const r = riders.find((x) => x.id === PH.ringFrom) || { name: 'RIDER' };
    sc.innerHTML = `<div class="pcall"><div class="pav">${esc1(r.name[0] || '?')}</div><b>${esc1(r.name)}</b><small>Incoming call…</small><div class="prow"><button class="pbtn no" id="pcNo">DECLINE</button><button class="pbtn yes" id="pcYes">ANSWER</button></div></div>`;
    $('pcYes').onclick = () => { const res = C.answer(PH.ringFrom); if (res === 'voice') { phoneNote('Turn on voice first (parent PIN)'); C.voice(); return; } PH.ringFrom = null; phoneApp('friends'); };
    $('pcNo').onclick = () => { C.hangup(PH.ringFrom); PH.ringFrom = null; phoneApp('home'); };
  } else if (PH.app === 'home') {
    const d = new Date();
    sc.innerHTML = `<div class="plock"><div class="pt">${clockText(true)}</div><div class="pd">${d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div><div class="pw">${wxText()} · ${HOME.name}</div></div>
      ${OFFER ? `<button class="pnot" data-app="jobs"><b>${OFFER.icon} New job offer · $${OFFER.pay}</b><small>${OFFER.title} · tap to view</small></button>` : ''}
      <div class="pgrid">${app('jobs', '💼', 'Jobs', OFFER ? 1 : 0)}${app('friends', '👥', 'Friends', riders.filter((r) => r.call === 'in').length)}${app('map', '🗺️', 'Map')}${app('spawn', '📍', 'Spawn')}${app('settings', '⚙️', 'Settings')}${app('garage', '🔧', 'Garage')}</div>`;
  } else if (PH.app === 'jobs') {
    const A = G.act, cur = A ? (A.type === 'delivery' ? `${A.offer.icon} ${A.offer.title} · stop ${Math.min(A.stop + 1, A.offer.to.length)}/${A.offer.to.length} · ${Math.max(0, Math.ceil(A.time - A.t))}s left` : A.type === 'race' ? '🏁 Racing' : '💼 ' + (A.def && A.def.name || 'Job') + ' · ' + Math.max(0, Math.ceil((A.time || 0) - A.t)) + 's left') : JOB ? '🏪 ' + JOB.name + ' at ' + JOB.s.name : '';
    sc.innerHTML = `<h4>JOBS</h4>${cur ? `<div class="pcard cur"><small>NOW</small><b>${cur}</b></div>` : ''}
      ${OFFER ? `<div class="pcard"><b>${OFFER.icon} ${OFFER.title}${OFFER.to.length > 1 ? ' · ' + OFFER.to.length + ' stops' : ''}</b><small>Pick up: ${OFFER.from.name}</small><small>Drop off: ${OFFER.to.map((t) => t.name).join(' → ')}</small><small>${Math.round(OFFER.dist)} m · ${OFFER.time}s${OFFER.fragile ? ' · fragile' : ''}</small><div class="ppay">$${OFFER.pay}</div><div class="pbar"><i style="width:${Math.max(0, OFFER.ttl / OFFER.ttl0 * 100)}%"></i></div>
        <div class="prow"><button class="pbtn no" id="pjNo">DECLINE${mobile ? '' : ' (' + keyName(BIND.decline[0]) + ')'}</button><button class="pbtn yes" id="pjYes">ACCEPT${mobile ? '' : ' (' + keyName(BIND.accept[0]) + ')'}</button></div></div>`
        : `<div class="pcard"><small>No offers right now. New ones come in while you ride. Stores also hire: walk in and talk to the staff.</small></div>`}`;
    if ($('pjYes')) { $('pjYes').onclick = () => { acceptOffer(); phoneDraw(); }; $('pjNo').onclick = () => { declineOffer(); phoneDraw(); }; }
  } else if (PH.app === 'friends') {
    sc.innerHTML = `<h4>FRIENDS · ${st.inLobby ? st.count + '/' + st.max : 'OFFLINE'}</h4>
      <div class="prow"><button class="pbtn ${st.voiceOn ? 'yes' : ''}" id="pfVoice">${st.voiceOn ? 'VOICE ON' : 'TURN ON VOICE'}</button>${st.voiceOn ? `<button class="pbtn" id="pfMute">${st.muted ? 'UNMUTE MIC' : 'MUTE MIC'}</button>` : ''}</div>
      <div class="plist">${riders.length ? riders.map((r) => `<div class="pfr${r.talking ? ' talk' : ''}"><span class="pav sm">${esc1(r.name[0] || '?')}</span><div><b>${esc1(r.name)}</b><small>${r.call === 'on' ? '📞 On a call' : r.call === 'out' ? 'Calling…' : r.call === 'in' ? 'Calling you!' : r.dist + ' m away' + (r.voice ? ' · 🎙' : '')}</small></div>
        ${r.call === 'in' ? `<button class="pbtn yes" data-ans="${r.id}">ANSWER</button>` : r.call ? `<button class="pbtn no" data-end="${r.id}">HANG UP</button>` : `<button class="pbtn" data-call="${r.id}">CALL</button>`}<button class="pbtn sm" data-blk="${r.id}">${r.blocked ? 'UNMUTE' : 'MUTE'}</button></div>`).join('') : `<div class="pcard"><small>${st.inLobby ? 'Nobody else is riding right now. When friends join the city lobby they show up here.' : 'Press PLAY to join the city lobby.'}</small></div>`}</div>
      <p class="pfoot">Calls work anywhere in the city. Voice needs a parent PIN.</p>`;
    $('pfVoice').onclick = () => { C && C.voice(); setTimeout(phoneDraw, 400); };
    if ($('pfMute')) $('pfMute').onclick = () => { C.mute(); phoneDraw(); };
    sc.querySelectorAll('[data-call]').forEach((b) => (b.onclick = () => { const res = C.call(b.dataset.call); if (res === 'voice') { phoneNote('Turn on voice first (parent PIN)'); C.voice(); } phoneDraw(); }));
    sc.querySelectorAll('[data-ans]').forEach((b) => (b.onclick = () => { const res = C.answer(b.dataset.ans); if (res === 'voice') { C.voice(); } PH.ringFrom = null; phoneDraw(); }));
    sc.querySelectorAll('[data-end]').forEach((b) => (b.onclick = () => { C.hangup(b.dataset.end); phoneDraw(); }));
    sc.querySelectorAll('[data-blk]').forEach((b) => (b.onclick = () => { C.block(b.dataset.blk); phoneDraw(); }));
  } else if (PH.app === 'settings') {
    sc.innerHTML = `<h4>SETTINGS</h4><div class="plist">
      <button class="pbtn wide" id="psAssist">DRIVING ASSIST: ${S.assist ? 'ON' : 'OFF'}</button>
      <button class="pbtn wide" id="psGear">TRANSMISSION: ${S.gear === 'manual' ? 'MANUAL' : 'AUTOMATIC'}</button>
      <button class="pbtn wide" id="psSnd">SOUND: ${S.snd ? 'ON' : 'OFF'}</button>
      ${mobile ? '' : '<button class="pbtn wide" id="psKeys">CONTROLS</button>'}</div>`;
    $('psAssist').onclick = () => { S.assist = !S.assist; save(); phoneDraw(); };
    $('psGear').onclick = () => { gearMode(); phoneDraw(); };
    $('psSnd').onclick = () => { $('bSound') && $('bSound').click(); phoneDraw(); };
    if ($('psKeys')) $('psKeys').onclick = () => { phoneToggle(false); $('hPause').onclick(); openKeys('pause'); };
  }
  sc.querySelectorAll('[data-app]').forEach((b) => (b.onclick = () => { const a = b.dataset.app; if (a === 'map') { phoneToggle(false); $('hGps').onclick(); } else if (a === 'spawn') { phoneToggle(false); spawnView('play'); } else if (a === 'garage') { if (G.act || P.foot) { phoneNote(P.foot ? 'Hop on your ride first' : 'Finish your job first'); return; } phoneToggle(false); openGarage(); } else phoneApp(a); }));
}
const esc1 = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function phoneEvents() {
  if (!window.CREW || PH.hooked) return; PH.hooked = true;
  window.CREW.onEvent((type, id, name) => {
    if (type === 'ring') { PH.ringFrom = id; PH.app = 'call'; phoneToggle(true); SFX.ring(); setTimeout(() => PH.ringFrom === id && SFX.ring(), 700); }
    else if (type === 'on') { phoneNote('On a call with ' + name); if (PH.open) phoneDraw(); }
    else if (type === 'busy') phoneNote(name + ' is on another call');
    else if (type === 'noanswer') phoneNote(name + ' didn\'t answer');
    else if (type === 'ended' || type === 'declined' || type === 'missed') { if (PH.ringFrom === id) PH.ringFrom = null; phoneNote(type === 'missed' ? 'Missed call from ' + name : 'Call ended'); if (PH.app === 'call') PH.app = 'home'; if (PH.open) phoneDraw(); }
    phoneBadge();
  });
}
setInterval(() => { phoneEvents(); phoneDraw(); phoneBadge(); }, 1000);

/* ================= MENUS ================= */
function show(id) { document.querySelectorAll('.scr').forEach((s) => s.classList.toggle('on', s.id === id)); paintCash(); }
function closeAll() { for (const id of ['mPause', 'mGps', 'mResult']) $(id).classList.remove('on'); }
function setHud(on) { $('hud').classList.toggle('on', on); document.body.classList.toggle('playing', on); }
function play() { audio(); closeAll(); show('none'); setHud(true); state = 'play'; if (!spawned) { spawned = true; goSpawn(spawnById(S.spawn), true); } if (window.CREW) window.CREW.joinLobby(); last = performance.now(); camPos.set(P.x - 8, P.y + 4, P.z); }
function toTitle() { phoneToggle(false); clearAct(); closeAll(); setHud(false); state = 'title'; if (window.CREW) window.CREW.leaveLobby(); engineSound(false, 0, 0); show('sTitle'); }
let garageFrom = 'title';
function openGarage() { garageFrom = state === 'play' || state === 'menu' ? 'play' : 'title'; closeAll(); setHud(false); state = 'garage'; engineSound(false, 0, 0); gIdx = Math.max(0, VORDER.indexOf(S.veh)); gTab = 'up'; garage(); show('sGarage'); }
$('bGarageBack').onclick = () => { makePlayerModel(); if (garageFrom === 'play') play(); else { state = 'title'; show('sTitle'); } };
$('bPlay').onclick = () => { play(); if (hudT === 0) toast('WELCOME TO THE CITY!'); };
$('bGarage').onclick = () => { audio(); openGarage(); };
$('bRiders').onclick = () => { audio(); riders(); show('sRiders'); };
$('bCrew').onclick = () => { audio(); window.CREW && window.CREW.open(); };
document.querySelectorAll('[data-back]').forEach((b) => (b.onclick = () => { makePlayerModel(); show('sTitle'); }));
$('bSound').onclick = () => { S.snd = S.snd ? 0 : 1; save(); $('bSound').textContent = 'SOUND: ' + (S.snd ? 'ON' : 'OFF'); if (!S.snd && eng) eng.g.gain.value = 0; };
$('bSound').textContent = 'SOUND: ' + (S.snd ? 'ON' : 'OFF');
$('bGfx').textContent = 'GRAPHICS: ' + (HI ? 'HIGH' : 'FAST'); $('bGfx').onclick = () => { localStorage.setItem('moto_gfx', HI ? 'fast' : 'high'); location.reload(); };
$('hPause').onclick = () => { $('pTrans').textContent = 'TRANSMISSION: ' + (S.gear === 'manual' ? 'MANUAL' : 'AUTOMATIC'); $('pAssist').textContent = 'DRIVING ASSIST: ' + (S.assist ? 'ON' : 'OFF'); if (state !== 'play') return; state = 'menu'; $('mPause').classList.add('on'); engineSound(false, 0, 0); };
$('pResume').onclick = () => { closeAll(); state = 'play'; last = performance.now(); };
$('pGarage').onclick = () => { clearAct(); openGarage(); };
$('pHome').onclick = () => { clearAct(); placePlayer(PERCI.x, PERCI.z - 4, PI / 2); closeAll(); state = 'play'; };
$('pQuit').onclick = toTitle;
$('hGps').onclick = () => { if (state !== 'play') return; gpsList(); state = 'menu'; $('mGps').classList.add('on'); };
$('gpsClose').onclick = () => { closeAll(); state = 'play'; };
$('resGo').onclick = () => { closeAll(); state = 'play'; last = performance.now(); };
$('resAgain').onclick = () => { closeAll(); state = 'play'; if (againFn) againFn(); };
$('resGarage').onclick = () => openGarage();

// riders + create
function riders() {
  const el = $('riderList'); el.innerHTML = '';
  const add = (key, d, img) => {
    const b = document.createElement('button'); b.className = 'rider' + (S.rider === key ? ' sel' : '');
    b.innerHTML = (img ? `<img src="${img}" alt="">` : '<canvas width="220" height="220"></canvas>') + `<b>${d.name}</b><small>${d.blurb || 'Your own rider'}</small>`;
    b.onclick = () => { S.rider = key; save(); riders(); };
    el.appendChild(b);
    if (!img) snapshot(b.querySelector('canvas'), d);
  };
  for (const k of ['trex', 'revi', 'tunka']) add(k, RIDERS[k], RIDERS[k].img);
  if (S.custom) add('custom', S.custom, null);
  const c = document.createElement('button'); c.className = 'rider'; c.innerHTML = '<div style="width:110px;height:110px;border-radius:50%;border:3px dashed #ffd60a;display:flex;align-items:center;justify-content:center;font:54px Anton;color:#ffd60a">+</div><b>CREATE</b><small>' + (S.custom ? 'Edit your rider' : 'Make your own rider') + '</small>';
  c.onclick = () => openCreate(); el.appendChild(c);
}
let C = null;
const COPT = [
  ['body', 'BOY OR GIRL', 'pick', [['male', '♂ BOY'], ['female', '♀ GIRL']]],
  ['skin', 'SKIN', 'color', ['#f1c8a0', '#d9a47a', '#b97a4e', '#9a5c36', '#7a4a2c', '#4e2e1a']],
  ['hair', 'HAIR', 'pick', [['afro', 'AFRO'], ['braids', 'BRAIDS'], ['twists', 'TWISTS'], ['puffs', 'PUFFS'], ['locs', 'LOCS'], ['ponytail', 'PONYTAIL'], ['buzz', 'BUZZ']]],
  ['hairCol', 'HAIR COLOR', 'color', ['#1a1210', '#4a2a16', '#8a5a2a', '#e0b860', '#c0402a', '#7a3ae0', '#2a6ad6']],
  ['eye', 'EYE', 'pick', [['', 'NORMAL'], ['#ff2a3a', 'RED CYBORG'], ['#00e6ff', 'BLUE CYBORG'], ['#7cff6b', 'GREEN CYBORG']]],
  ['shirtStyle', 'TOP', 'pick', [['tee', 'TEE'], ['jersey', 'JERSEY'], ['hoodie', 'HOODIE'], ['puffer', 'PUFFER']]],
  ['shirt', 'TOP COLOR', 'color', PAL], ['trim', 'TRIM', 'color', PAL],
  ['pantsStyle', 'BOTTOMS', 'pick', [['jogger', 'JOGGERS'], ['cargo', 'CARGO'], ['shorts', 'SHORTS'], ['dino', 'DINO SHORTS']]],
  ['pants', 'BOTTOMS COLOR', 'color', PAL], ['shoes', 'SHOES', 'color', PAL],
  ['armsRobot', 'ROBOT ARMS', 'pick', [[0, 'NO'], [1, 'YES']]], ['legsRobot', 'ROBOT LEGS', 'pick', [[0, 'NO'], [1, 'YES']]],
  ['helmet', 'HELMET', 'color', PAL], ['helmetTrim', 'HELMET STRIPE', 'color', PAL],
];
function openCreate() { C = JSON.parse(JSON.stringify(S.custom || CUSTOM0)); $('cName').value = C.name === 'ME' ? '' : C.name; createPanel(); show('sCreate'); state = 'garage'; previewTarget = 'create'; }
function createPanel() {
  const el = $('cPanel'); el.innerHTML = '';
  for (const [key, lab, type, opts] of COPT) {
    const l = document.createElement('div'); l.className = 'lab'; l.textContent = lab; el.appendChild(l);
    const row = document.createElement('div'); row.className = type === 'color' ? 'swatches' : 'opts';
    for (const o of opts) { const b = document.createElement('button'); if (type === 'color') { b.className = 'sw' + (C[key] === o ? ' sel' : ''); b.style.background = o; b.setAttribute('aria-label', lab + ' ' + o); } else { b.className = 'design' + (C[key] === o[0] ? ' sel' : ''); b.textContent = o[1]; } b.onclick = () => { C[key] = type === 'color' ? o : o[0]; createPanel(); }; row.appendChild(b); }
    el.appendChild(row);
  }
  previewDirty = true;
}
$('bCreateBack').onclick = () => { state = 'title'; riders(); show('sRiders'); };
$('bCreateSave').onclick = () => { const n = ($('cName').value || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 12); C.name = n || 'ME'; C.blurb = 'Your own rider'; S.custom = C; S.rider = 'custom'; save(); state = 'title'; makePlayerModel(); riders(); show('sRiders'); };

// garage
let gIdx = 0, gTab = 'up';
document.querySelectorAll('#gTabs button').forEach((b) => (b.onclick = () => { gTab = b.dataset.t; garage(); }));
$('gPrev').onclick = () => { gIdx = (gIdx + VORDER.length - 1) % VORDER.length; garage(); };
$('gNext').onclick = () => { gIdx = (gIdx + 1) % VORDER.length; garage(); };
function garage() {
  previewTarget = 'garage'; previewDirty = true;
  const vid = VORDER[gIdx], v = VEH[vid], own = !!S.vehs[vid];
  document.querySelectorAll('#gTabs button').forEach((b) => b.classList.toggle('sel', b.dataset.t === gTab));
  const vt = $('vehTabs'); vt.innerHTML = '';
  for (const [k, n] of [['mini', 'MINI BIKES'], ['dirt', 'DIRT BIKES'], ['atv', 'ATVS']]) { const b = document.createElement('button'); b.textContent = n; b.className = v.kind === k ? 'sel' : ''; b.onclick = () => { gIdx = VORDER.findIndex((x) => VEH[x].kind === k); garage(); }; vt.appendChild(b); }
  $('gName').textContent = v.name; $('gDesc').textContent = v.desc + ' Top speed ' + Math.round(vehStats(vid).top * 2.237) + ' mph' + (S.vehs[vid] && S.vehs[vid].lv.engine < 5 ? ' (more with ENGINE upgrades)' : '') + (S.veh === vid ? ' · RIDING' : '');
  const br = $('gBuyRow'); br.innerHTML = '';
  if (!own) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'BUY $' + fmt(v.price); b.disabled = S.money < v.price; b.onclick = () => { if (S.money < v.price) return; S.vehs[vid] = { lv: { ...LV0 }, paint: { ...PAINT0, body: PAL[(gIdx * 3) % PAL.length] } }; addMoney(-v.price); S.veh = vid; save(); SFX.buy(); garage(); }; br.appendChild(b); }
  else if (S.veh !== vid) { const b = document.createElement('button'); b.className = 'btn cy'; b.textContent = 'RIDE THIS'; b.onclick = () => { S.veh = vid; save(); garage(); }; br.appendChild(b); }
  else { const s = document.createElement('span'); s.className = 'pill'; s.style.cssText = 'font:16px Anton;background:#000;color:#ffd60a;padding:4px 12px;border-radius:999px'; s.textContent = 'YOUR RIDE'; br.appendChild(s); }
  const body = $('gBody'); body.innerHTML = '';
  if (!own) { body.innerHTML = '<p class="muted">Buy this ride to upgrade and paint it. Earn Bike Bucks from races, jobs, coins and flips.</p>'; }
  else if (gTab === 'up') {
    const lv = S.vehs[vid].lv;
    for (const [k, n, d] of UPG) {
      const row = document.createElement('div'); row.className = 'up'; const l = lv[k], cost = l < 5 ? upCost(vid, l) : 0;
      row.innerHTML = `<div style="flex:1"><b>${n}</b><div class="muted" style="text-align:left">${d}</div><div class="pips">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>`;
      const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = l >= 5 ? 'MAX' : '$' + fmt(cost); b.disabled = l >= 5 || S.money < cost;
      b.onclick = () => { if (l >= 5 || S.money < cost) return; lv[k]++; addMoney(-cost); SFX.buy(); garage(); };
      row.appendChild(b); body.appendChild(row);
    }
  } else {
    const p = S.vehs[vid].paint;
    const sw = (lab, key) => { const l = document.createElement('div'); l.className = 'lab'; l.textContent = lab; body.appendChild(l); const r = document.createElement('div'); r.className = 'swatches'; for (const c of PAL) { const b = document.createElement('button'); b.className = 'sw' + (p[key] === c ? ' sel' : ''); b.style.background = c; b.setAttribute('aria-label', lab + ' ' + c); b.onclick = () => { p[key] = c; save(); garage(); }; r.appendChild(b); } body.appendChild(r); };
    sw('BODY COLOR', 'body'); sw('DESIGN COLOR', 'accent');
    const l = document.createElement('div'); l.className = 'lab'; l.textContent = 'DESIGN'; body.appendChild(l);
    const r = document.createElement('div'); r.className = 'opts';
    for (const [id, n, cost] of DESIGNS) { const owned = S.designs.includes(id), b = document.createElement('button'); b.className = 'design' + (p.design === id ? ' sel' : ''); b.textContent = n + (owned ? '' : ' $' + cost); b.onclick = () => { if (!owned) { if (S.money < cost) { b.textContent = 'NEED $' + cost; return; } S.designs.push(id); addMoney(-cost); SFX.buy(); } p.design = id; save(); garage(); }; r.appendChild(b); }
    body.appendChild(r); sw('RIMS', 'rims');
    const nl = document.createElement('div'); nl.className = 'lab'; nl.textContent = 'NUMBER PLATE'; body.appendChild(nl);
    const inp2 = document.createElement('input'); inp2.type = 'text'; inp2.setAttribute('inputmode', 'numeric'); inp2.maxLength = 2; inp2.value = p.num; inp2.onchange = () => { p.num = inp2.value.replace(/\D/g, '').slice(0, 2) || '0'; save(); previewDirty = true; }; body.appendChild(inp2);
  }
  paintCash();
}
// little 3D preview for the garage + create screens (second renderer, drawn only while open)
let pr = null, previewTarget = 'garage', previewDirty = true, previewModel = null;
function previewInit() {
  if (pr) return; const scn = new THREE.Scene(); scn.add(new THREE.HemisphereLight('#ffffff', '#3a2a60', 2.2)); const l = new THREE.DirectionalLight('#ffffff', 1.6); l.position.set(3, 6, 4); scn.add(l);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 32), new THREE.MeshLambertMaterial({ color: '#3a2a60' })); floor.rotation.x = -PI / 2; scn.add(floor);
  const cam = new THREE.PerspectiveCamera(36, 16 / 10, 0.1, 50); cam.position.set(2.7, 1.8, 3.7); cam.lookAt(0, 0.85, 0); pr = { scn, cam, r: {} };
}
function renderPreview(t) {
  previewInit(); const id = previewTarget === 'create' ? 'ccv' : 'gcv', c = $(id); if (!c.offsetParent) return;
  if (!pr.r[id]) { pr.r[id] = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true }); pr.r[id].setPixelRatio(Math.min(devicePixelRatio, 2)); }
  const rr = pr.r[id]; const w = c.clientWidth || 460, h = Math.round(w * 10 / 16); if (rr._w !== w) { rr.setSize(w, h, false); rr._w = w; }
  if (previewDirty) {
    if (previewModel) pr.scn.remove(previewModel.root);
    const vid = previewTarget === 'create' ? S.veh : VORDER[gIdx], own = !!S.vehs[vid];
    const p = own ? S.vehs[vid].paint : { ...PAINT0, body: '#8a8e98', design: 'solid' };
    previewModel = buildVehicle(vid, p, previewTarget === 'create' ? C : own ? rider() : null); pr.scn.add(previewModel.root); previewDirty = false;
  }
  previewModel.root.rotation.y = t * 0.6; rr.render(pr.scn, pr.cam);
}
function snapshot(canvas, d) {   // still portrait of a custom rider for the rider cards
  previewInit(); const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); r.setSize(220, 220, false);
  const m = buildVehicle(S.veh, S.vehs[S.veh].paint, d); pr.scn.add(m.root); m.root.rotation.y = -0.5;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(1.6, 2.4, 2.2); cam.lookAt(-0.1, 1.9, 0); r.render(pr.scn, cam); pr.scn.remove(m.root); r.dispose(); r.forceContextLoss();
}

/* ================= INPUT ================= */
function pad(id, key) {
  const el = $(id), on = (e) => { e.preventDefault(); audio(); inp[key] = 1; el.classList.add('down'); }, off = (e) => { e.preventDefault(); if (key !== 'hop') inp[key] = 0; el.classList.remove('down'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off); el.addEventListener('contextmenu', (e) => e.preventDefault());
}
pad('pGas', 'gas'); pad('pBrake', 'brake'); pad('pNitro', 'nitro'); pad('pHop', 'hop');
$('pExit').addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); toggleFoot(); });
$('hPhone').onclick = () => { audio(); phoneToggle(); };
$('pRev').addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); toggleReverse(); });
$('pTrans').onclick = () => { gearMode(); $('pTrans').textContent = 'TRANSMISSION: ' + (S.gear === 'manual' ? 'MANUAL' : 'AUTOMATIC'); }; $('phHome').onclick = () => phoneApp('home'); $('phClose').onclick = () => phoneToggle(false); $('phNote').onclick = () => { phoneToggle(true); if (OFFER) phoneApp('jobs'); };
$('act').addEventListener('pointerdown', () => { inp.useT = 1; if (JOB) JOB.press = 1; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => $('act').addEventListener(ev, () => { inp.useT = 0; }));
(() => {   // jump hold (charge), trick, gears
  const hp = $('pHop'); hp.addEventListener('pointerdown', () => { inp.hopHeld = 1; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => hp.addEventListener(ev, () => { inp.hopHeld = 0; }));
  const tp = $('pTrick'); tp.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); inp.trick = 1; tp.classList.add('down'); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => tp.addEventListener(ev, () => tp.classList.remove('down'))); tp.addEventListener('contextmenu', (e) => e.preventDefault());
  const tap = (id, fn) => { const el = $(id); el.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); fn(); el.classList.add('down'); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => el.addEventListener(ev, () => el.classList.remove('down'))); el.addEventListener('contextmenu', (e) => e.preventDefault()); };
  tap('gUp', () => shiftGear(1, false)); tap('gDn', () => shiftGear(-1, false));
  tap('gNum', () => gearMode());
})();
(() => {   // joystick
  const st = $('stick'), kn = $('knob'); let id = null;
  const move = (e) => { const r = st.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R0 = r.width / 2; let dx = (e.clientX - cx) / R0, dy = (e.clientY - cy) / R0; const L = Math.hypot(dx, dy); if (L > 1) { dx /= L; dy /= L; } inp.jx = Math.abs(dx) < 0.12 ? 0 : dx; inp.jy = Math.abs(dy) < 0.25 ? 0 : dy; kn.style.transform = `translate(${dx * R0 * 0.55}px,${dy * R0 * 0.55}px)`; };
  st.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); id = e.pointerId; st.setPointerCapture(id); move(e); });
  st.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; inp.jx = inp.jy = 0; kn.style.transform = ''; };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
})();
/* ---------- remappable keyboard (website controls): every action has 2 keys, saved in this browser ---------- */
const ACTIONS = [['gas', 'GAS'], ['brake', 'BRAKE / REVERSE'], ['left', 'STEER LEFT'], ['right', 'STEER RIGHT'], ['hop', 'JUMP (hold = bigger)'], ['trick', 'TRICK'], ['nitro', 'NITRO'],
  ['phone', 'PHONE'], ['accept', 'ACCEPT JOB OFFER'], ['decline', 'DECLINE JOB OFFER'], ['exit', 'GET OFF / ON YOUR RIDE'], ['reverse', 'REVERSE / DRIVE'], ['up', 'GEAR UP'], ['down', 'GEAR DOWN'], ['gearmode', 'AUTO / MANUAL GEARS'], ['start', 'START RACE / JOB'], ['map', 'MAP'], ['pause', 'PAUSE'], ['hide', 'HIDE KEY HELP']];
const BIND0 = { gas: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], hop: ['Space', ''], trick: ['KeyF', ''], nitro: ['ShiftLeft', 'ShiftRight'],
  phone: ['Tab', 'KeyO'], accept: ['KeyY', ''], decline: ['KeyN', ''], exit: ['KeyC', ''], reverse: ['KeyV', ''], up: ['KeyX', 'KeyE'], down: ['KeyZ', 'KeyQ'], gearmode: ['KeyG', ''], start: ['Enter', 'KeyR'], map: ['KeyM', ''], pause: ['Escape', 'KeyP'], hide: ['KeyH', ''] };
let BIND = (() => { try { const b = JSON.parse(localStorage.getItem('moto_keys_v1')); if (b) return Object.assign(JSON.parse(JSON.stringify(BIND0)), b); } catch (e) {} return JSON.parse(JSON.stringify(BIND0)); })();
const keyName = (c) => !c ? '—' : c === 'Space' ? 'SPACE' : c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : c.startsWith('Arrow') ? { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[c] : c.startsWith('Numpad') ? 'NUM ' + c.slice(6) : c.replace(/(Left|Right)$/, ' $1').toUpperCase();
const actOf = (code) => ACTIONS.map((x) => x[0]).filter((x) => BIND[x].includes(code));
const keysDown = new Set();
const held = (x) => BIND[x].some((c) => c && keysDown.has(c));
function keyLegend() {
  const k = (x) => BIND[x].filter(Boolean).map(keyName).join('/') || '—';
  $('keys').innerHTML = `<b>KEYS</b> ${k('gas')} gas · ${k('brake')} brake · ${k('left')} ${k('right')} steer · ${k('hop')} jump · ${k('trick')} trick · ${k('nitro')} nitro · ${k('up')} ${k('down')} gears · ${k('reverse')} reverse · ${k('gearmode')} auto/manual · ${k('phone')} phone · ${k('exit')} get off/on · walk into stores for jobs · ${k('start')} start · ${k('map')} map · ${k('pause')} pause · ${k('hide')} hide · <b>CONTROLLER</b> works too`;
}
let rebinding = null, keysFrom = 'title';
function keysView() {
  const box = $('kBox'), w = (x, i) => rebinding && rebinding[0] === x && rebinding[1] === i;
  box.innerHTML = '<h2>CONTROLS</h2><p class="muted">Click a key, then press the new key. BACKSPACE clears it.</p><div class="klist">' + ACTIONS.map(([x, n]) => `<div class="krow"><span>${n}</span>${[0, 1].map((i) => `<button class="kb${w(x, i) ? ' wait' : ''}" data-a="${x}" data-i="${i}">${w(x, i) ? 'PRESS A KEY…' : keyName(BIND[x][i])}</button>`).join('')}</div>`).join('') + '</div><div class="row"><button class="btn alt sm" id="kReset">RESET TO DEFAULT</button><button class="btn gr" id="kDone">DONE</button></div>';
  box.querySelectorAll('.kb').forEach((el) => (el.onclick = () => { rebinding = [el.dataset.a, +el.dataset.i]; keysView(); }));
  $('kReset').onclick = () => { BIND = JSON.parse(JSON.stringify(BIND0)); saveKeys(); keysView(); };
  $('kDone').onclick = () => { rebinding = null; $('mKeys').classList.remove('on'); if (keysFrom === 'pause') $('mPause').classList.add('on'); };
}
function saveKeys() { try { localStorage.setItem('moto_keys_v1', JSON.stringify(BIND)); } catch (e) {} keyLegend(); }
function openKeys(from) { keysFrom = from; rebinding = null; $('mPause').classList.remove('on'); $('mKeys').classList.add('on'); keysView(); }
function syncHeld() { inp.gas = held('gas') ? 1 : 0; inp.brake = held('brake') ? 1 : 0; inp.nitro = held('nitro') ? 1 : 0; inp.kx = (held('right') ? 1 : 0) - (held('left') ? 1 : 0); inp.hopHeld = held('hop') ? 1 : 0; }
function gearMode() { S.gear = S.gear === 'auto' ? 'manual' : 'auto'; save(); popTxt(S.gear === 'auto' ? 'AUTOMATIC TRANSMISSION' : 'MANUAL TRANSMISSION · ' + (mobile ? 'USE ▲ ▼' : keyName(BIND.up[0]) + ' / ' + keyName(BIND.down[0]) + ' TO SHIFT')); }
addEventListener('keydown', (e) => {
  if (rebinding) {   // capture the new key; a key can only do one thing
    e.preventDefault(); const [x, i] = rebinding;
    if (e.code === 'Backspace') BIND[x][i] = ''; else { for (const y of ACTIONS) for (let j = 0; j < 2; j++) if (BIND[y[0]][j] === e.code) BIND[y[0]][j] = ''; BIND[x][i] = e.code; }
    rebinding = null; saveKeys(); keysView(); return;
  }
  if (e.target && e.target.tagName === 'INPUT') return; keysDown.add(e.code);
  const acts = actOf(e.code); if (!acts.length) return;
  if (acts.includes('pause') && (state === 'play' || state === 'menu')) { e.preventDefault(); if (state === 'play') $('hPause').onclick(); else if ($('mPause').classList.contains('on')) $('pResume').onclick(); return; }
  if (state !== 'play') return; e.preventDefault(); syncHeld(); if (e.repeat) return;
  if (acts.includes('hop')) inp.hop = 1;
  if (acts.includes('trick')) inp.trick = 1;
  if (acts.includes('up') && S.gear === 'manual') shiftGear(1, false); if (acts.includes('down') && S.gear === 'manual') shiftGear(-1, false);
  if (acts.includes('reverse')) toggleReverse();
  if (acts.includes('gearmode')) gearMode();
  if (acts.includes('map')) $('hGps').onclick();
  if (acts.includes('hide')) document.body.classList.toggle('nokeys');
  if (acts.includes('start')) { if (JOB) JOB.press = 1; else if (storeUse()) {} else if (nearPad || nearDoor()) $('act').onclick(); }
  if (acts.includes('exit')) toggleFoot();
  if (acts.includes('phone')) phoneToggle();
  if (acts.includes('accept') && OFFER) acceptOffer(); if (acts.includes('decline') && OFFER) declineOffer();
});
addEventListener('keyup', (e) => { keysDown.delete(e.code); if (!GP.on) syncHeld(); });
addEventListener('blur', () => { keysDown.clear(); syncHeld(); });
$('pKeys').onclick = () => openKeys('pause'); $('bKeys').onclick = () => openKeys('title');
$('pSpawn').onclick = () => spawnView('pause');
$('pAssist').onclick = () => { S.assist = !S.assist; save(); $('pAssist').textContent = 'DRIVING ASSIST: ' + (S.assist ? 'ON' : 'OFF'); };
keyLegend();

/* ---------- game controller (Xbox / PlayStation pads in any modern browser) ---------- */
const GP = { prev: [], on: 0 };
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; const gp = [...pads].find((p) => p && p.connected);
  if (!gp) { if (GP.on) { GP.on = 0; inp.jx = inp.jy = 0; syncHeld(); } return; }
  GP.on = 1; const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed), v = (i) => (gp.buttons[i] ? gp.buttons[i].value : 0), was = (i) => GP.prev[i];
  const ax = gp.axes[0] || 0; inp.jx = Math.abs(ax) < 0.15 ? 0 : ax;
  inp.gas = Math.max(v(7), held('gas') ? 1 : 0); inp.brake = Math.max(v(6), held('brake') ? 1 : 0); inp.nitro = b(1) || held('nitro') ? 1 : 0; inp.hopHeld = b(0) || held('hop') ? 1 : 0;
  if (b(0) && !was(0)) inp.hop = 1; if ((b(2) && !was(2)) || (b(3) && !was(3))) { inp.trick = 1; if (JOB) JOB.press = 1; } if (P.foot) inp.useT = b(2) || b(3) ? 1 : 0;
  if (b(5) && !was(5)) shiftGear(1, false); if (b(4) && !was(4)) shiftGear(-1, false); if (b(10) && !was(10)) gearMode(); if (b(14) && !was(14)) toggleReverse();
  if (b(9) && !was(9) && state === 'play') $('hPause').onclick(); if (b(8) && !was(8) && state === 'play') $('hGps').onclick(); if (b(12) && !was(12)) { if (JOB) JOB.press = 1; else if (!storeUse() && (nearPad || nearDoor())) $('act').onclick(); } if (b(13) && !was(13)) toggleFoot();
  GP.prev = gp.buttons.map((x) => x.pressed);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') $('hPause').onclick(); });

/* ================= START ================= */
buildCity(); buildTown(); buildRepairs(); buildPartsStore(); furnishStores(); makePlaces(); makeSpawns(); makePeds(); makeInsidePeds(); makeTraffic(); makePads(); refreshPads(); makeCoins(); drawMapBase(); makePlayerModel();
placePlayer(PERCI.x, PERCI.z - 4, PI / 2);
window.MOTO = { riderName: () => rider().name, playing: () => state === 'play', toast: (t) => { if (state === 'play') toast(t); } };
window.__moto = { toggleReverse, shiftGear, phoneToggle, phoneApp, PH, physics, placePlayer, inPark, PLACES, makeOffer, showOffer, acceptOffer, get OFFER() { return OFFER; }, PARTS_STORE, vehStats, get stats() { return stats; }, SHELF, REGS, TALKS, INTERIORS, SPAWNS, goSpawn, REPAIRS, startWork, get JOB() { return JOB; }, toggleFoot, openStore, STORES, CARS, PEDS, DOORS, scene, renderer, camera, get model() { return model; }, P, G, inp, startRace, startJob, RACES, JOBS, get state() { return state; }, play, groundAt, PADS, S };
paintCash(); requestAnimationFrame(frame); requestAnimationFrame(() => (window.__motoReady = true));
