/* Perci Shorti Kids: Dirt Bike Crew (Zev DOD)
   Side-view dirt bike / mini bike / ATV game: races vs AI riders, jobs for Bike Bucks, free ride,
   garage upgrades + paint designs, pick Trex / Revi / Tunka or create a rider.
   Save lives in localStorage (moto_save_v1). Voice chat lives in voice.js. */
(() => {
'use strict';
const BUILD = '1';
const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, K = 1, VW = 900, VH = 600;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  K = Math.min(H / 450, W / 720); VW = W / K; VH = H / K;
}
addEventListener('resize', resize); resize();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { let s = (seed * 9301 + 49297) % 233280 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const fmt = (n) => Math.floor(n).toLocaleString('en-US');

/* ================= SAVE ================= */
const SAVE_KEY = 'moto_save_v1';
const PAINT0 = { body: '#ff2a3a', accent: '#14092a', design: 'stripes', rims: '#c8ccd4', num: '7' };
const LV0 = { engine: 0, tires: 0, susp: 0, nitro: 0, air: 0 };
const DEF = { money: 200, rider: 'trex', custom: null, veh: 'mini', vehs: { mini: { lv: { ...LV0 }, paint: { ...PAINT0 } } }, designs: ['solid', 'stripes'], best: {}, unlocked: 1, snd: 1 };
let S = (() => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.vehs) return Object.assign(JSON.parse(JSON.stringify(DEF)), s); } catch (e) {} return JSON.parse(JSON.stringify(DEF)); })();
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
function addMoney(n) { S.money = Math.max(0, Math.round(S.money + n)); save(); paintCash(); }
function paintCash() { for (const id of ['tCash', 'rCash', 'cCash', 'gCash']) { const el = $(id); if (el) el.innerHTML = '$' + fmt(S.money) + ' <small>BIKE BUCKS</small>'; } }

/* ================= VEHICLES ================= */
// wb = wheel x offsets, wy = wheel y offset, r = wheel radius, power = drive accel, top = top speed (px/s),
// grip = traction, air = air-lean strength, damp = spin damping in the air, I = spin inertia
const VEH = {
  mini:  { name: 'MINI BIKE',    kind: 'mini', price: 0,    desc: 'Little wheels, big attitude.',          power: 980,  top: 470, grip: 1.0,  air: 7.0, damp: 0.7, I: 1.15, r: 12, wb: [-24, 24], wy: 14, tier: 1 },
  trail: { name: 'TRAIL 125',    kind: 'dirt', price: 1200, desc: 'A real dirt bike. Faster, floatier.',    power: 1150, top: 590, grip: 1.08, air: 7.6, damp: 0.6, I: 1.3,  r: 16, wb: [-30, 32], wy: 18, tier: 1.3 },
  quad:  { name: 'QUAD 90',      kind: 'atv',  price: 1500, desc: 'Fat tires. Super stable, hard to flip.', power: 1100, top: 540, grip: 1.35, air: 4.6, damp: 1.6, I: 1.9,  r: 17, wb: [-30, 30], wy: 15, tier: 1.3 },
  moto:  { name: 'MOTO 250',     kind: 'dirt', price: 3000, desc: 'Race bike. Big power, big air.',         power: 1350, top: 700, grip: 1.14, air: 8.2, damp: 0.55, I: 1.35, r: 17, wb: [-32, 34], wy: 18, tier: 1.6 },
  beast: { name: 'BEAST ATV',    kind: 'atv',  price: 4200, desc: 'The monster quad. Climbs anything.',     power: 1420, top: 660, grip: 1.5,  air: 5.0, damp: 1.4, I: 2.0,  r: 19, wb: [-33, 33], wy: 15, tier: 1.7 },
  neon:  { name: 'NEON CYBER-X', kind: 'dirt', price: 6500, desc: 'Glowing cyborg bike. Built different.',  power: 1600, top: 820, grip: 1.2,  air: 9.4, damp: 0.5, I: 1.35, r: 17, wb: [-32, 34], wy: 18, tier: 2, neon: true },
};
const VORDER = ['mini', 'trail', 'quad', 'moto', 'beast', 'neon'];
const UPG = [['engine', 'ENGINE', 'More power + top speed'], ['tires', 'TIRES', 'More grip on hills'], ['susp', 'SUSPENSION', 'Softer landings'], ['nitro', 'NITRO', 'Boost button (longer each level)'], ['air', 'AIR CONTROL', 'Flip and lean faster']];
const UPCOST = [150, 320, 600, 1000, 1600];
const upCost = (vid, lv) => Math.round(UPCOST[lv] * VEH[vid].tier / 10) * 10;
function vehStats(vid) {
  const v = VEH[vid], lv = (S.vehs[vid] && S.vehs[vid].lv) || LV0;
  return { ...v, power: v.power * (1 + 0.12 * lv.engine), top: v.top * (1 + 0.07 * lv.engine), grip: v.grip * (1 + 0.1 * lv.tires), air: v.air * (1 + 0.12 * lv.air),
    soft: 1 + 0.25 * lv.susp, nitro: lv.nitro ? 1 + lv.nitro * 0.8 : 0 };
}
const DESIGNS = [['solid', 'SOLID', 0], ['stripes', 'STRIPES', 0], ['flames', 'FLAMES', 250], ['checker', 'CHECKER', 200], ['camo', 'CAMO', 200], ['lightning', 'LIGHTNING', 300], ['dino', 'DINO', 300], ['galaxy', 'GALAXY', 500], ['zev', 'ZEV DOD', 400]];
const PAL = ['#ff2a3a', '#ff8a1e', '#ffd60a', '#7cff6b', '#1aa88a', '#00e6ff', '#2a6ad6', '#7a3ae0', '#ff78c8', '#ffffff', '#8a8e98', '#121216'];

/* ================= RIDERS ================= */
const RIDERS = {
  trex:  { name: 'TREX',  blurb: 'Cyborg kid. Built different.', img: 'trex.png', skin: '#7a4a2c', hair: 'afro', hairCol: '#1a1210', eye: '#ff2a3a', shirt: '#121216', shirtStyle: 'tee', trim: '#ff2a3a', pants: '#1a1a20', pantsStyle: 'cargo', shoes: '#202028', armsRobot: 1, legsRobot: 0, helmet: '#141418', helmetTrim: '#ff2a3a' },
  revi:  { name: 'REVI',  blurb: "Hey there, friend. You've got this.", img: 'revi.png', skin: '#9a5c36', hair: 'braids', hairCol: '#2a1a12', eye: '#ff2a3a', shirt: '#c01e28', shirtStyle: 'tee', trim: '#ffffff', pants: '#3a3a40', pantsStyle: 'jogger', shoes: '#f4f4f4', armsRobot: 1, legsRobot: 0, helmet: '#c01e28', helmetTrim: '#ffffff' },
  tunka: { name: 'TUNKA', blurb: 'Puffer jacket, dino shorts, robot legs.', img: 'tunka.png', skin: '#8a5230', hair: 'twists', hairCol: '#2a1a12', eye: '#ff2a3a', shirt: '#b8782e', shirtStyle: 'puffer', trim: '#ff2a3a', pants: '#c8ccd2', pantsStyle: 'dino', shoes: '#3a3a44', armsRobot: 0, legsRobot: 1, helmet: '#b8782e', helmetTrim: '#ff2a3a' },
};
const CUSTOM0 = { name: 'ME', skin: '#9a5c36', hair: 'puffs', hairCol: '#1a1210', eye: '', shirt: '#2a6ad6', shirtStyle: 'jersey', trim: '#ffd60a', pants: '#121216', pantsStyle: 'jogger', shoes: '#ffffff', armsRobot: 0, legsRobot: 0, helmet: '#ffd60a', helmetTrim: '#121216' };
const rider = () => (S.rider === 'custom' && S.custom ? S.custom : RIDERS[S.rider] || RIDERS.trex);

/* ================= TRACKS, JOBS ================= */
const TRACKS = [
  { id: 'yard',   name: 'BACKYARD BASH',    theme: 'yard',   len: 14000, ai: 330, d: 0.15, seed: 7,  pay: [300, 150, 80],   blurb: 'Easy hills around the house. Learn to lean!' },
  { id: 'farm',   name: 'CORNFIELD CRUISE', theme: 'farm',   len: 17000, ai: 400, d: 0.35, seed: 21, pay: [450, 220, 110],  blurb: 'Dirt roads, hay bales and tabletop jumps.' },
  { id: 'quarry', name: 'QUARRY CANYON',    theme: 'quarry', len: 19000, ai: 460, d: 0.55, seed: 33, pay: [650, 320, 160],  blurb: 'Big climbs and bigger drops.' },
  { id: 'snow',   name: 'SNOWY HILLS',      theme: 'snow',   len: 21000, ai: 520, d: 0.7,  seed: 47, pay: [900, 450, 220],  blurb: 'Night ride through the snow and Christmas lights.' },
  { id: 'neon',   name: 'NEON NIGHT',       theme: 'neon',   len: 23000, ai: 590, d: 0.9,  seed: 59, pay: [1300, 650, 320], blurb: 'The glowing city. Only the fastest rides win.' },
];
const JOBS = [
  { id: 'pizza', name: 'PIZZA DELIVERY', theme: 'yard',   len: 8000,  time: 55, d: 0.3,  seed: 101, blurb: "Get the pizza to Grandma's before time runs out. Hard landings smash it!", pay: 'Up to $420' },
  { id: 'mail',  name: 'MAIL RUN',       theme: 'farm',   len: 11000, time: 75, d: 0.35, seed: 202, blurb: 'Ride past every mailbox to drop the mail.', pay: '$35 a mailbox' },
  { id: 'stunt', name: 'STUNT SHOW',     theme: 'quarry', len: 40000, time: 60, d: 0.5,  seed: 303, kind: 'stunt', blurb: '60 seconds of ramps. Flips and big air earn tips from the crowd.', pay: '$45 a flip' },
  { id: 'lights',name: 'LIGHT DELIVERY', theme: 'snow',   len: 10000, time: 70, d: 0.55, seed: 404, blurb: 'Haul the Christmas lights up Snowy Hills. Do not flip the box!', pay: 'Up to $600', fragile: 1 },
];
const FREE = [['yard', 'BACKYARD'], ['farm', 'CORNFIELD'], ['quarry', 'QUARRY'], ['snow', 'SNOWY HILLS'], ['neon', 'NEON CITY']];

const STEP = 16;
function buildTerrain(len, seed, d, kind) {
  const R = rng(seed), ys = [0]; let y = 0, x = 0;
  const seg = (L, f) => { const n = Math.max(1, Math.round(L / STEP)), y0 = y; for (let i = 1; i <= n; i++) ys.push(f(i / n, y0)); x += n * STEP; y = ys[ys.length - 1]; };
  const flat = (L) => seg(L, (u, y0) => y0);
  flat(700);
  while (x < len - 1200) {
    const r = R(), up = y > -900, down = y < 500;
    if (kind === 'stunt') {
      const h = 55 + R() * 75; seg(300 + h, (u, y0) => y0 - h * Math.pow(u, 1.45)); flat(90 + R() * 140); seg(340, (u, y0) => y0 + h * (1 - Math.cos(u * Math.PI)) / 2); flat(180 + R() * 160);
      continue;
    }
    if (r < 0.24) { const amp = 25 + R() * 55 * (0.5 + d), wl = 260 + R() * 320, n = 1 + (R() * 3 | 0); seg(wl * n, (u, y0) => y0 - amp * (1 - Math.cos(u * n * 2 * Math.PI)) / 2); }
    else if (r < 0.4 && up) { const h = 70 + R() * 200 * (0.4 + d), L = h * (3.4 - d) + 220; seg(L, (u, y0) => y0 - h * (1 - Math.cos(u * Math.PI)) / 2); }
    else if (r < 0.56 && down) { const h = 70 + R() * 220 * (0.4 + d), L = h * (3 - d) + 220; seg(L, (u, y0) => y0 + h * (1 - Math.cos(u * Math.PI)) / 2); }
    else if (r < 0.78) { const h = 45 + R() * 95 * (0.5 + d), top = 140 + R() * 260 * (0.4 + d); seg(210, (u, y0) => y0 - h * Math.pow(u, 1.6)); flat(top); seg(300, (u, y0) => y0 + h * (1 - Math.cos(u * Math.PI)) / 2); }
    else if (r < 0.88) { const amp = 10 + R() * 14 * (0.5 + d), n = 4 + (R() * 4 | 0); seg(n * 95, (u, y0) => y0 - amp * (1 - Math.cos(u * n * 2 * Math.PI)) / 2); }
    else { const h = 40 + R() * 60 * (0.5 + d); seg(170, (u, y0) => y0 - h * u * u); seg(STEP * 3, (u, y0) => y0 + h * u); }
    flat(80 + R() * 220);
  }
  flat(1300);
  return ys;
}
let TERR = [0];
function T(x) { const f = x / STEP, i = Math.floor(f); if (i < 0) return TERR[0]; if (i >= TERR.length - 1) return TERR[TERR.length - 1]; const t = f - i; return TERR[i] + (TERR[i + 1] - TERR[i]) * t; }
function dT(x) { return (T(x + 6) - T(x - 6)) / 12; }

/* ================= THEMES ================= */
const TH = {
  yard:   { sky: ['#4a98e8', '#9fd4ff', '#ffe8b8'], far: '#88a8d0', mid: '#4a8a3a', dirt: ['#8a5a32', '#4e321a'], top: '#5ab83a', topW: 10, sun: '#fff4c0' },
  farm:   { sky: ['#3a86dc', '#9ad0ff', '#ffdca0'], far: '#9aaac0', mid: '#6a8a2e', dirt: ['#9a6a3a', '#5e3e20'], top: '#8ab83a', topW: 10, sun: '#fff0b0' },
  quarry: { sky: ['#f08a4a', '#ffbe80', '#ffe6c0'], far: '#c06a36', mid: '#9a5226', dirt: ['#c07a40', '#70421e'], top: '#dca064', topW: 8, sun: '#fff0d0' },
  snow:   { sky: ['#0e1a44', '#344e8c', '#8aa6d8'], far: '#6a84b4', mid: '#d8e4f4', dirt: ['#5a4e62', '#2e2638'], top: '#f4f8ff', topW: 14, night: 1, moon: 1 },
  neon:   { sky: ['#07031a', '#220844', '#5e1670'], far: '#1c0c3c', mid: '#120830', dirt: ['#1a1030', '#08040f'], top: '#00e6ff', topW: 5, night: 1, glow: 1 },
};

/* ================= AUDIO ================= */
let AC = null, eng = null;
function audio() {
  if (!S.snd) return null;
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AC.state !== 'running') AC.resume().catch(() => {});
  if (!eng && AC) {
    const o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(AC.destination); o.start(); o2.start(); eng = { o, o2, f, g };
  }
  return AC;
}
function blip(freq, dur, type = 'square', vol = 0.08, slide = 0) {
  const a = audio(); if (!a) return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
const SFX = {
  coin: () => { blip(988, 0.08, 'square', 0.06); setTimeout(() => blip(1319, 0.12, 'square', 0.06), 70); },
  land: () => blip(90, 0.18, 'sine', 0.2, -40),
  crash: () => { blip(160, 0.4, 'sawtooth', 0.12, -120); blip(70, 0.5, 'sine', 0.2, -30); },
  flip: () => { blip(523, 0.1); setTimeout(() => blip(784, 0.1), 90); setTimeout(() => blip(1046, 0.16), 180); },
  go: () => blip(880, 0.4, 'square', 0.08),
  beep: () => blip(440, 0.15, 'square', 0.07),
  buy: () => { blip(660, 0.08); setTimeout(() => blip(990, 0.14), 80); },
  nitro: () => blip(200, 0.5, 'sawtooth', 0.06, 600),
};
function engineSound(on, speed, throttle) {
  if (!eng || !AC) return; const t = AC.currentTime;
  eng.g.gain.setTargetAtTime(on && S.snd ? 0.035 + throttle * 0.03 : 0, t, 0.08);
  const f = 55 + Math.abs(speed) * 0.16 + throttle * 30; eng.o.frequency.setTargetAtTime(f, t, 0.06); eng.o2.frequency.setTargetAtTime(f, t, 0.06);
  eng.f.frequency.setTargetAtTime(500 + throttle * 900 + Math.abs(speed), t, 0.1);
}

/* ================= GAME STATE ================= */
const GRAV = 1250;
let G = null;            // current ride
let state = 'title';     // title | play | pause | result
const input = { gas: 0, brake: 0, nitro: 0 };

function newRide(mode, def) {
  const len = def.len, theme = def.theme;
  TERR = buildTerrain(len, def.seed || 1, def.d || 0.3, def.kind);
  const vs = vehStats(S.veh), endX = (TERR.length - 1) * STEP;
  G = { mode, def, theme, len: endX, finish: mode === 'free' || def.kind === 'stunt' ? Infinity : endX - 700, vid: S.veh, vs, paint: S.vehs[S.veh].paint, rider: rider(),
    b: null, t: 0, timeLeft: def.time || 0, started: false, count: 3.2, done: false, earned: 0, coinsGot: 0, flips: 0, airT: 0, spin: 0, wasAir: false,
    coins: [], cps: [], cp: 0, mailboxes: [], ais: [], parts: [], pops: [], crash: 0, cargo: 100, tips: 0, bestAir: 0, nitro: vs.nitro, cam: { x: 0, y: 0 }, impact: 0 };
  G.b = spawnBike(260);
  for (let x = 700; x < endX - 900; x += 360 + hash(x) * 300) { const lift = Math.abs(dT(x)) > 0.25 ? 110 : 64; G.coins.push({ x, y: T(x) - lift, got: false }); }
  for (let x = 2200; x < endX - 900; x += 2200) G.cps.push(x);
  if (def.id === 'mail') { const n = 8; for (let i = 0; i < n; i++) { const x = 900 + (endX - 2000) * (i + 0.5) / n; G.mailboxes.push({ x, done: false }); } }
  if (mode === 'race') {
    const others = ['trex', 'revi', 'tunka'].filter((k) => !(S.rider === k)).slice(0, 2).map((k) => RIDERS[k]);
    const bot = { name: 'ROBO-RIDER', skin: '#8a909c', hair: 'buzz', hairCol: '#000', eye: '#00e6ff', shirt: '#2a2a34', shirtStyle: 'jersey', trim: '#00e6ff', pants: '#2a2a34', pantsStyle: 'cargo', shoes: '#00e6ff', armsRobot: 1, legsRobot: 1, helmet: '#00e6ff', helmetTrim: '#14092a' };
    const crew = [...others, bot];
    const vehFor = ['trail', 'quad', 'moto'], cols = [['#ffd60a', 'flames'], ['#7cff6b', 'camo'], ['#00e6ff', 'lightning']];
    crew.forEach((r, i) => G.ais.push({ rider: r, vid: vehFor[i], paint: { body: cols[i][0], accent: '#14092a', design: cols[i][1], rims: '#c8ccd4', num: String(10 + i * 11) },
      x: 200 - i * 60, v: 0, skill: [0.93, 0.99, 1.04][i] * (1 + (hash(i + def.seed) - 0.5) * 0.04), ph: hash(i * 7) * 6, fin: null, rot: 0 }));
  }
  G.cam.x = G.b.x - VW * 0.3; G.cam.y = G.b.y - VH * 0.6;
}
function spawnBike(x) {
  const v = G ? G.vs : vehStats(S.veh); const a = Math.atan(dT(x));
  return { x, y: T(x) - v.wy - v.r - 6, a, vx: 0, vy: 0, w: 0, rot: [0, 0], contact: [0, 0], air: 0, lean: 0 };
}

/* ================= PHYSICS ================= */
function step(dt) {
  const b = G.b, v = G.vs, n = 6, h = dt / n;
  const gas = input.gas && !G.crash && G.started && !G.done, brake = input.brake && !G.crash && G.started && !G.done;
  const nitroOn = input.nitro && G.nitro > 0 && gas;
  if (nitroOn) { G.nitro = Math.max(0, G.nitro - dt); if (!G.nitroFx) { SFX.nitro(); G.nitroFx = 1; } } else G.nitroFx = 0;
  let contacts = 0, impact = 0;
  for (let s = 0; s < n; s++) {
    b.vy += GRAV * h; contacts = 0;
    const ca = Math.cos(b.a), sa = Math.sin(b.a);
    for (let wi = 0; wi < 2; wi++) {
      const ox = v.wb[wi], oy = v.wy, rx = ox * ca - oy * sa, ry = ox * sa + oy * ca, px = b.x + rx, py = b.y + ry;
      const sl = dT(px), L = Math.hypot(1, sl), nx = sl / L, ny = -1 / L, tx = 1 / L, ty = sl / L;
      const dist = (T(px) - py) / L, pen = v.r - dist;
      if (pen <= -2.5) { if (s === n - 1) b.contact[wi] = 0; continue; }
      contacts++; if (s === n - 1) b.contact[wi] = 1;
      if (pen > 0) { b.x += nx * pen * 0.5; b.y += ny * pen * 0.5; }   // push out of the ground
      const vpx = b.vx - b.w * ry, vpy = b.vy + b.w * rx, vn = vpx * nx + vpy * ny;
      if (vn < 0 && pen > 0) {
        const rn = rx * ny - ry * nx, jn = -(1 + 0.05) * vn / (1 + rn * rn / (v.I * 1000));
        b.vx += nx * jn; b.vy += ny * jn; b.w += rn * jn / (v.I * 1000); impact = Math.max(impact, -vn);
      }
      const vt = vpx * tx + vpy * ty, trac = v.grip * GRAV * 0.9;
      let a = -vt * 0.25;   // rolling drag
      if (gas && (wi === 0 || v.kind === 'atv')) { const pw = v.power * (nitroOn ? 1.55 : 1) * (v.kind === 'atv' ? 0.55 : 1); a += Math.min(pw * Math.max(0, 1 - vt / (v.top * (nitroOn ? 1.3 : 1))), trac); }
      if (brake) a += vt > 25 ? -Math.min(vt * 6, trac * 0.9) : -Math.min(260, trac) * (wi === 0 ? 0.6 : 0);   // brake, then slow reverse
      const jt = a * h * 0.5, rt = rx * ty - ry * tx;
      b.vx += tx * jt; b.vy += ty * jt; b.w += rt * jt / (v.I * 1000) * 0.35;
    }
    if (contacts === 0) { b.w += (gas ? -v.air : 0) * h + (brake ? v.air : 0) * h; b.w *= 1 - v.damp * h; }
    else { b.w *= 1 - 3.2 * h; if (gas) b.w -= v.air * 0.18 * h; if (brake) b.w += v.air * 0.12 * h; }
    b.w = clamp(b.w, -9, 9);
    b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h;
  }
  b.rot[0] += (b.vx * Math.cos(b.a) + b.vy * Math.sin(b.a)) / v.r * dt; b.rot[1] = b.rot[0];
  // air, flips, landings
  const inAir = contacts === 0;
  if (inAir) { b.air += dt; G.spin += b.w * dt; }
  else {
    if (b.air > 0.25) landed(impact);
    b.air = 0; G.spin = 0;
  }
  G.impact = impact;
  // crash: head touches the ground
  const hx = b.x + (-2) * Math.cos(b.a) - (-52) * Math.sin(b.a), hy = b.y + (-2) * Math.sin(b.a) + (-52) * Math.cos(b.a);
  if (!G.crash && hy > T(hx) - 6) crash();
  if (!G.crash && b.y > 3000) crash();
}
function landed(impact) {
  const v = G.vs, turns = Math.abs(G.spin) / (Math.PI * 2), flips = Math.floor(turns + 0.18);
  const rel = Math.abs(((G.b.a - Math.atan(dT(G.b.x)) + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
  if (impact > 260) SFX.land();
  if (G.b.air > G.bestAir) G.bestAir = G.b.air;
  if (G.def.kind === 'stunt' && G.b.air > 0.5) { const tip = Math.round(G.b.air * 10); G.tips += tip; pop('+$' + tip + ' AIR', '#7cff6b'); }
  if (flips > 0 && rel < 1.1) {
    G.flips += flips; const pay = flips * (G.def.kind === 'stunt' ? 45 : 20); G.earned += pay; if (G.def.kind === 'stunt') G.tips += 0;
    toast((flips > 1 ? flips + 'X ' : '') + (G.spin < 0 ? 'BACKFLIP!' : 'FRONTFLIP!') + ' +$' + pay); SFX.flip();
  }
  const hard = impact / v.soft;
  if ((G.def.id === 'pizza' || G.def.fragile) && hard > 520) { const dmg = Math.min(40, (hard - 520) / 9); G.cargo = Math.max(0, G.cargo - dmg); if (dmg > 6) pop(G.def.id === 'pizza' ? 'CAREFUL WITH THE PIZZA!' : 'CAREFUL!', '#ffb347'); }
}
function crash() {
  G.crash = 1.4; SFX.crash(); G.b.vx *= 0.2; G.b.vy = -200; toast(['OOPS!', 'WIPEOUT!', 'BONK!', 'TRY AGAIN!'][Math.random() * 4 | 0]);
  for (let i = 0; i < 24; i++) G.parts.push({ x: G.b.x, y: G.b.y - 20, vx: (Math.random() - 0.5) * 500, vy: -Math.random() * 400, life: 0.8, c: i % 2 ? '#8a5a32' : '#ffffff' });
  if (G.def.id === 'pizza' || G.def.fragile) G.cargo = Math.max(0, G.cargo - 20);
}
function respawn() {
  const x = G.cp || 260; G.b = spawnBike(x); G.crash = 0; G.spin = 0;
}

/* ================= UPDATE ================= */
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; el.style.transform = 'translate(-50%,-50%) scale(1.1)'; requestAnimationFrame(() => (el.style.transform = 'translate(-50%,-50%) scale(1)')); toastT = 1.3; }
function pop(t, c) { G.pops.push({ x: G.b.x, y: G.b.y - 80, t, c, life: 1.1 }); }

function update(dt) {
  if (!G) return;
  if (state === 'title') { demo(dt); return; }
  if (state !== 'play') return;
  if (!G.started) { const before = Math.ceil(G.count); G.count -= dt; const now = Math.ceil(G.count); if (now !== before && now > 0) { toast(String(now)); SFX.beep(); } if (G.count <= 0) { G.started = true; toast('GO!'); SFX.go(); } }
  else if (!G.done) G.t += dt;
  if (G.crash) { G.crash -= dt; G.b.vy += GRAV * dt; G.b.y += G.b.vy * dt; G.b.x += G.b.vx * dt; G.b.a += 6 * dt; if (G.crash <= 0) respawn(); }
  else step(dt);
  const b = G.b;
  // checkpoints
  for (const c of G.cps) if (b.x > c && G.cp < c) { G.cp = c; if (G.started) pop('CHECKPOINT', '#00e6ff'); if (G.vs.nitro) G.nitro = Math.max(G.nitro, G.vs.nitro * 0.5); }
  // coins
  for (const c of G.coins) if (!c.got && Math.abs(c.x - b.x) < 40 && Math.abs(c.y - (b.y - 20)) < 50) { c.got = true; G.coinsGot++; G.earned += 5; SFX.coin(); }
  // mail
  for (const m of G.mailboxes) if (!m.done && b.x > m.x) { m.done = true; G.earned += 35; pop('MAIL! +$35', '#ffd60a'); SFX.coin(); }
  // AI riders
  for (const ai of G.ais) {
    if (!G.started) continue;
    const sl = dT(ai.x), tgt = G.def.ai * ai.skill * (1 + 0.06 * Math.sin(G.t * 0.6 + ai.ph)) * (1 - clamp(sl * 0.55, -0.25, 0.35));
    const gap = ai.x - b.x, rb = gap > 1400 ? 0.9 : gap < -1400 ? 1.1 : 1;
    ai.v = lerp(ai.v, tgt * rb, dt * 1.2); ai.x += ai.v * dt; ai.rot += ai.v / 16 * dt;
    if (ai.fin === null && ai.x >= G.finish) ai.fin = G.t;
  }
  // timers + finish
  if (G.started && !G.done) {
    if (G.def.time) { G.timeLeft = Math.max(0, G.def.time - G.t); if (G.timeLeft <= 0) finish(false); }
    if (b.x >= G.finish) finish(true);
    if (G.def.id === 'pizza' && G.cargo <= 0) finish(false);
    if (G.def.fragile && G.cargo <= 0) finish(false);
  }
  // particles, pops
  for (const p of G.parts) { p.life -= dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  G.parts = G.parts.filter((p) => p.life > 0);
  for (const p of G.pops) { p.life -= dt; p.y -= 40 * dt; }
  G.pops = G.pops.filter((p) => p.life > 0);
  if (Math.abs(b.vx) > 200 && (b.contact[0] || b.contact[1]) && Math.random() < 0.5) G.parts.push({ x: b.x + G.vs.wb[0], y: T(b.x + G.vs.wb[0]) - 2, vx: -b.vx * 0.2 + (Math.random() - 0.5) * 60, vy: -80 - Math.random() * 120, life: 0.4, c: TH[G.theme].dust || (TH[G.theme].night ? '#9aa0b8' : '#c89a6a'), dust: 1 });
  camera(dt);
  hud();
  engineSound(true, b.vx, input.gas ? 1 : 0);
}
function camera(dt) {
  const b = G.b, tx = b.x - VW * 0.3 + clamp(b.vx * 0.25, -120, 220), ty = b.y - VH * 0.6;
  G.cam.x = lerp(G.cam.x, tx, Math.min(1, dt * 4)); G.cam.y = lerp(G.cam.y, ty, Math.min(1, dt * 3));
}
function demo(dt) {   // attract mode on the title screen: the bike rides itself
  G.started = true;
  const b = G.b, ahead = Math.atan(dT(b.x + 60)), air = !(b.contact[0] || b.contact[1]);
  input.gas = 1; input.brake = 0;
  if (air) { if (b.a < ahead - 0.15) { input.gas = 0; input.brake = 1; } else if (b.a > ahead + 0.25) { input.gas = 1; } }
  else if (b.a < -0.7) input.gas = 0;
  if (G.crash) { G.crash -= dt; if (G.crash <= 0) respawn(); } else step(dt);
  if (b.x > G.len - 1500) { G.b = spawnBike(300); G.cam.x = G.b.x - VW * 0.3; }
  camera(dt); input.gas = input.brake = 0;
  engineSound(false, 0, 0);
}
function finish(ok) {
  if (G.done) return; G.done = true; input.gas = input.brake = input.nitro = 0;
  const d = G.def; let big = 'DONE!', line = '', sub = '', pay = G.earned;
  if (G.mode === 'race') {
    const place = 1 + G.ais.filter((a) => a.fin !== null && a.fin <= G.t).length, idx = TRACKS.indexOf(d);
    const prize = place <= 3 ? d.pay[place - 1] : 40; pay += prize;
    big = ['1ST!', '2ND!', '3RD!', '4TH'][place - 1]; line = place === 1 ? 'YOU WON ' + d.name + '!' : place <= 3 ? 'On the podium!' : 'Upgrade your ride in the garage and try again!';
    const b = S.best[d.id]; if (!b || place < b.place || (place === b.place && G.t < b.time)) S.best[d.id] = { place, time: G.t };
    if (place <= 3 && S.unlocked < idx + 2) { S.unlocked = Math.min(TRACKS.length, idx + 2); sub = 'NEW TRACK UNLOCKED: ' + (TRACKS[idx + 1] ? TRACKS[idx + 1].name : ''); }
    sub = (sub ? sub + ' · ' : '') + 'Time ' + tfmt(G.t) + ' · prize $' + prize + ' · coins + flips $' + G.earned;
  } else if (d.id === 'pizza') {
    if (ok) { const bonus = Math.round(120 + G.cargo * 2 + G.timeLeft * 3); pay += bonus; big = 'DELIVERED!'; line = 'Grandma says thank you! Pizza ' + Math.round(G.cargo) + '% perfect.'; }
    else { pay += 20; big = G.cargo <= 0 ? 'SMASHED!' : "TIME'S UP!"; line = G.cargo <= 0 ? 'The pizza did not survive. Smoother landings!' : 'Too slow. The pizza got cold.'; }
  } else if (d.id === 'mail') {
    const n = G.mailboxes.filter((m) => m.done).length; if (n === G.mailboxes.length) { pay += 150; line = 'Every mailbox! +$150 bonus'; } else line = n + ' of ' + G.mailboxes.length + ' mailboxes.';
    big = n === G.mailboxes.length ? 'ALL DELIVERED!' : 'MAIL DONE';
  } else if (d.kind === 'stunt') { pay += G.tips; big = 'SHOW OVER!'; line = G.flips + ' flips · best air ' + G.bestAir.toFixed(1) + 's · tips $' + G.tips; }
  else if (d.fragile) {
    if (ok) { const bonus = Math.round(160 + G.cargo * 3 + G.timeLeft * 3); pay += bonus; big = 'LIGHTS DELIVERED!'; line = 'The whole street is glowing. Box ' + Math.round(G.cargo) + '% safe.'; }
    else { pay += 20; big = G.cargo <= 0 ? 'BOX BROKE!' : "TIME'S UP!"; line = 'Take it easy on the landings.'; }
  } else { big = 'NICE RIDE!'; line = 'Free ride: ' + Math.round(G.b.x / 50) + 'm'; }
  addMoney(pay); save();
  setTimeout(() => {
    state = 'result'; showHud(false);
    $('resBig').textContent = big; $('resLine').textContent = line; $('resCash').textContent = '+$' + fmt(pay); $('resSub').textContent = sub;
    $('resNext').style.display = G.mode === 'race' && TRACKS[TRACKS.indexOf(d) + 1] && S.unlocked > TRACKS.indexOf(d) + 1 ? '' : 'none';
    show('sResult');
  }, 900);
}
const tfmt = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '.' + Math.floor((t % 1) * 10);

/* ================= HUD ================= */
function hud() {
  if (state !== 'play') return;
  const d = G.def, main = $('hMain'), sub = $('hSub');
  if (G.mode === 'race') {
    const place = 1 + G.ais.filter((a) => a.x > G.b.x).length;
    main.innerHTML = ['1ST', '2ND', '3RD', '4TH'][place - 1] + '<small>PLACE</small>';
    sub.style.display = ''; sub.innerHTML = tfmt(G.t) + '<small>' + Math.max(0, Math.round((G.finish - G.b.x) / 50)) + 'm TO GO</small>';
  } else if (d.time) {
    main.innerHTML = Math.ceil(G.timeLeft) + 's<small>TIME LEFT</small>';
    sub.style.display = ''; sub.innerHTML = d.id === 'mail' ? G.mailboxes.filter((m) => m.done).length + '/' + G.mailboxes.length + '<small>MAILBOXES</small>' : d.kind === 'stunt' ? '$' + (G.tips + G.earned) + '<small>TIPS</small>' : Math.max(0, Math.round((G.finish - G.b.x) / 50)) + 'm<small>TO GO</small>';
  } else { main.innerHTML = Math.round(G.b.x / 50) + 'm<small>FREE RIDE</small>'; sub.style.display = ''; sub.innerHTML = '$' + G.earned + '<small>EARNED</small>'; }
  const m = $('meter'); if (d.id === 'pizza' || d.fragile) { m.style.display = 'flex'; $('meterLab').textContent = d.id === 'pizza' ? 'PIZZA' : 'LIGHTS BOX'; $('meterBar').style.width = G.cargo + '%'; } else m.style.display = 'none';
  $('pNitro').classList.toggle('on', !!G.vs.nitro); $('pNitro').textContent = G.vs.nitro ? 'NITRO ' + Math.ceil(G.nitro / G.vs.nitro * 100) + '%' : '';
  if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) $('toast').style.opacity = 0; }
}

/* ================= DRAWING: VEHICLES + RIDERS ================= */
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function wheel(g, x, y, r, rot, rims, fat, neon) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = '#16141a'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.fillStyle = '#2a2830'; for (let i = 0; i < 14; i++) { g.save(); g.rotate(i / 14 * Math.PI * 2); g.fillRect(-2.2, -r - 1.5, 4.4, 4); g.restore(); }
  g.fillStyle = rims; g.beginPath(); g.arc(0, 0, r * (fat ? 0.5 : 0.62), 0, 7); g.fill();
  g.fillStyle = '#16141a'; g.beginPath(); g.arc(0, 0, r * (fat ? 0.34 : 0.48), 0, 7); g.fill();
  g.strokeStyle = rims; g.lineWidth = 1.6; for (let i = 0; i < (fat ? 5 : 8); i++) { g.beginPath(); g.moveTo(0, 0); const a = i / (fat ? 5 : 8) * Math.PI * 2; g.lineTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); g.stroke(); }
  g.fillStyle = '#6a6a72'; g.beginPath(); g.arc(0, 0, 3, 0, 7); g.fill();
  if (neon) { g.strokeStyle = '#ff2a3a'; g.lineWidth = 2; g.shadowColor = '#ff2a3a'; g.shadowBlur = 8; g.beginPath(); g.arc(0, 0, r - 2, 0, 7); g.stroke(); g.shadowBlur = 0; }
  g.restore();
}
function pattern(g, p, x, y, w, h) {
  const a = p.accent;
  g.fillStyle = a; g.strokeStyle = a;
  switch (p.design) {
    case 'stripes': for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(x + i * w / 4, y + h); g.lineTo(x + i * w / 4 + w / 8, y + h); g.lineTo(x + i * w / 4 + w / 8 + h * 0.6, y); g.lineTo(x + i * w / 4 + h * 0.6, y); g.fill(); i++; } break;
    case 'flames': for (let i = 0; i < 5; i++) { const fx = x + w * 0.95 - i * w * 0.2; g.beginPath(); g.moveTo(x + w + 4, y + h * (0.3 + 0.1 * i)); g.quadraticCurveTo(fx, y - 2, fx - w * 0.25, y + h * 0.5); g.quadraticCurveTo(fx, y + h + 2, x + w + 4, y + h * (0.7 - 0.05 * i)); g.fill(); } break;
    case 'checker': { const s = Math.max(5, h / 3); for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) if ((i + j) % 2) g.fillRect(x + i * s, y + j * s, s, s); } break;
    case 'camo': for (let i = 0; i < 9; i++) { g.globalAlpha = 0.85; g.beginPath(); g.ellipse(x + hash(i) * w, y + hash(i + 9) * h, 5 + hash(i + 3) * 8, 3 + hash(i + 5) * 5, hash(i) * 3, 0, 7); g.fill(); } g.globalAlpha = 1; break;
    case 'lightning': g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + h * 0.5); for (let i = 1; i <= 6; i++) g.lineTo(x + w * i / 6, y + h * (i % 2 ? 0.15 : 0.85)); g.stroke(); break;
    case 'dino': for (let i = 0; i < 3; i++) { const dx = x + 8 + i * w / 3, dy = y + h * 0.6; g.beginPath(); g.ellipse(dx, dy, 6, 3.5, 0, 0, 7); g.fill(); g.fillRect(dx + 3, dy - 6, 2.5, 5); g.beginPath(); g.arc(dx + 5, dy - 7, 2.5, 0, 7); g.fill(); g.fillRect(dx - 4, dy + 2, 2, 3); g.fillRect(dx + 2, dy + 2, 2, 3); g.beginPath(); g.moveTo(dx - 6, dy); g.lineTo(dx - 11, dy - 2); g.lineTo(dx - 5, dy + 2); g.fill(); } break;
    case 'galaxy': g.fillStyle = '#1a0a3a'; g.fillRect(x, y, w, h); g.fillStyle = a; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(x + w * 0.5, y + h * 0.5, w * 0.4, h * 0.25, -0.3, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#fff'; for (let i = 0; i < 12; i++) g.fillRect(x + hash(i + 40) * w, y + hash(i + 70) * h, 1.5, 1.5); break;
    case 'zev': g.font = `${Math.round(h * 0.9)}px Anton, Impact`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ZEV', x + w / 2, y + h / 2 + 1); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; break;
  }
}
function panel(g, p, path, bx, by, bw, bh) { g.save(); path(); g.fillStyle = p.body; g.fill(); g.clip(); pattern(g, p, bx, by, bw, bh); g.restore(); path(); g.strokeStyle = '#0c0814'; g.lineWidth = 2; g.stroke(); }
function drawVehicle(g, vid, p, rd, st) {
  const v = VEH[vid], k = v.kind, r = v.r, [rx, fx] = v.wb, wy = v.wy, neon = v.neon;
  const lean = st.lean || 0;
  if (k === 'atv') {   // far-side wheels peek out behind
    wheel(g, rx + 5, wy - 3, r, st.rot, '#4a4a52', 1); wheel(g, fx + 5, wy - 3, r, st.rot, '#4a4a52', 1); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(rx + 5, wy - 3, r, 0, 7); g.fill(); g.beginPath(); g.arc(fx + 5, wy - 3, r, 0, 7); g.fill();
  }
  // swingarm, fork, frame
  g.strokeStyle = '#3a3a44'; g.lineWidth = 4; g.lineCap = 'round';
  if (k !== 'atv') { g.beginPath(); g.moveTo(rx, wy); g.lineTo(-4, wy - 6); g.stroke(); g.strokeStyle = '#9aa0aa'; g.lineWidth = 4; g.beginPath(); g.moveTo(fx, wy); g.lineTo(fx - 12, wy - (k === 'mini' ? 26 : 38)); g.stroke(); }
  // engine
  g.fillStyle = '#4a4a56'; rr(g, -12, wy - 14, 20, 14, 3); g.fill(); g.strokeStyle = '#0c0814'; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = '#8a8e98'; g.lineWidth = 3; g.beginPath(); g.moveTo(-8, wy - 4); g.quadraticCurveTo(-26, wy - 2, rx - 2, wy - 18); g.stroke();   // exhaust
  wheel(g, rx, wy, r, st.rot, p.rims, k === 'atv', neon); wheel(g, fx, wy, r, st.rot, p.rims, k === 'atv', neon);
  if (k === 'atv') {
    panel(g, p, () => { g.beginPath(); g.moveTo(rx - r - 6, wy - r + 2); g.quadraticCurveTo(rx - r, wy - r - 12, rx, wy - r - 10); g.lineTo(fx, wy - r - 10); g.quadraticCurveTo(fx + r + 2, wy - r - 12, fx + r + 8, wy - r + 4); g.lineTo(fx + r - 4, wy - r + 6); g.lineTo(rx - r + 2, wy - r + 6); g.closePath(); }, rx - r - 6, wy - r - 14, fx - rx + 2 * r + 14, 22);
    g.fillStyle = '#1a1a22'; rr(g, -18, wy - r - 18, 30, 8, 4); g.fill();   // seat
    g.strokeStyle = '#2a2a34'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(rx - 10, wy - r - 12); g.lineTo(rx - 10, wy - r - 18); g.lineTo(rx + 12, wy - r - 18); g.moveTo(fx - 8, wy - r - 12); g.lineTo(fx - 8, wy - r - 17); g.lineTo(fx + 12, wy - r - 17); g.stroke();   // racks
    g.strokeStyle = '#3a3a44'; g.lineWidth = 4; g.beginPath(); g.moveTo(fx - 18, wy - r - 8); g.lineTo(fx - 12, wy - r - 26); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(fx - 18, wy - r - 27); g.lineTo(fx - 4, wy - r - 25); g.stroke();
    g.fillStyle = '#fff6c0'; g.beginPath(); g.ellipse(fx + r + 5, wy - r, 3, 4, 0, 0, 7); g.fill();
  } else {
    const big = k === 'dirt', top = big ? wy - 34 : wy - 22;
    // rear fender + seat + tank + side plate
    panel(g, p, () => { g.beginPath(); g.moveTo(rx - r - 8, top + 4); g.lineTo(-4, top - 2); g.lineTo(16, top - 6); g.quadraticCurveTo(24, top - 2, 20, top + 10); g.lineTo(4, wy - 8); g.lineTo(-14, wy - 10); g.closePath(); }, rx - r - 8, top - 8, 46 + r, 30);
    g.fillStyle = '#1a1a22'; g.beginPath(); g.moveTo(rx - r - 2, top + 1); g.quadraticCurveTo(-10, top - 6, 6, top - 4); g.lineTo(6, top + 1); g.closePath(); g.fill();   // seat
    // front fender + number plate
    g.fillStyle = p.body; g.strokeStyle = '#0c0814'; g.lineWidth = 2; g.beginPath(); g.moveTo(fx - r - 2, wy - r - 4); g.quadraticCurveTo(fx, wy - r - 12, fx + r + 8, wy - r - 2); g.lineTo(fx + r + 2, wy - r + 2); g.quadraticCurveTo(fx, wy - r - 5, fx - r, wy - r); g.closePath(); g.fill(); g.stroke();
    const nx = fx - 12, ny = big ? wy - 48 : wy - 32;
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(nx - 2, ny - 8); g.lineTo(nx + 9, ny - 6); g.lineTo(nx + 7, ny + 9); g.lineTo(nx - 4, ny + 6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#0c0814'; g.font = '10px Anton, Impact'; g.textAlign = 'center'; g.fillText(String(p.num || '7').slice(0, 2), nx + 2.5, ny + 4.5); g.textAlign = 'left';
    g.strokeStyle = '#2a2a34'; g.lineWidth = 3; g.beginPath(); g.moveTo(nx - 2, ny - 10); g.lineTo(nx + 6, ny - 16); g.stroke();   // bars
    if (neon) { g.strokeStyle = '#ff2a3a'; g.lineWidth = 2; g.shadowColor = '#ff2a3a'; g.shadowBlur = 10; g.beginPath(); g.moveTo(rx - r - 6, top + 6); g.lineTo(16, top - 3); g.moveTo(-12, wy - 12); g.lineTo(6, wy - 10); g.stroke(); g.shadowBlur = 0; }
  }
  if (rd) drawRider(g, rd, k, lean);
}
function limb(g, ax, ay, bx, by, cx, cy, w, col, robot) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#0c0814'; g.lineWidth = w + 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.stroke();
  g.strokeStyle = robot ? '#8a909c' : col; g.lineWidth = w; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.stroke();
  if (robot) { g.strokeStyle = '#ff2a3a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(lerp(ax, bx, 0.25), lerp(ay, by, 0.25)); g.lineTo(lerp(ax, bx, 0.75), lerp(ay, by, 0.75)); g.moveTo(lerp(bx, cx, 0.25), lerp(by, cy, 0.25)); g.lineTo(lerp(bx, cx, 0.75), lerp(by, cy, 0.75)); g.stroke(); g.fillStyle = '#4a4e58'; g.beginPath(); g.arc(bx, by, w * 0.55, 0, 7); g.fill(); }
}
function drawRider(g, d, kind, lean) {
  const A = kind === 'atv' ? { seat: [-6, -14], peg: [2, 2], bar: [22, -30] } : kind === 'mini' ? { seat: [-6, -10], peg: [0, 6], bar: [16, -24] } : { seat: [-8, -20], peg: [-2, 2], bar: [18, -40] };
  const [hx, hy] = A.seat, sx = hx + 9 + lean * 5, sy = hy - 24 + Math.abs(lean) * 2, headX = sx + 5 + lean * 3, headY = sy - 13;
  const knee = [hx + 15, (hy + A.peg[1]) / 2 - 4];
  // back hair (behind the head)
  // legs
  const pantsW = d.pantsStyle === 'shorts' || d.pantsStyle === 'dino' ? 1 : 0;
  limb(g, hx, hy, knee[0], knee[1], A.peg[0], A.peg[1] - 3, 7, d.pants, 0);
  if (pantsW || d.legsRobot) { g.strokeStyle = d.legsRobot ? '#8a909c' : d.skin; g.lineWidth = 5.5; g.beginPath(); g.moveTo(knee[0], knee[1] + 2); g.lineTo(A.peg[0], A.peg[1] - 4); g.stroke(); if (d.legsRobot) { g.strokeStyle = '#ff2a3a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(lerp(knee[0], A.peg[0], 0.3), lerp(knee[1], A.peg[1], 0.3)); g.lineTo(lerp(knee[0], A.peg[0], 0.8), lerp(knee[1], A.peg[1], 0.8)); g.stroke(); } }
  if (d.pantsStyle === 'dino') { g.fillStyle = '#3a4a5a'; g.beginPath(); g.arc(lerp(hx, knee[0], 0.5), lerp(hy, knee[1], 0.5), 1.6, 0, 7); g.fill(); }
  g.fillStyle = d.shoes; g.strokeStyle = '#0c0814'; g.lineWidth = 1.5; rr(g, A.peg[0] - 4, A.peg[1] - 6, 12, 6, 2.5); g.fill(); g.stroke();
  if (d.legsRobot || d.name === 'TUNKA') { g.fillStyle = '#ff3a2a'; g.fillRect(A.peg[0] - 4, A.peg[1] - 1.5, 12, 1.5); }
  // torso
  const puffer = d.shirtStyle === 'puffer';
  g.lineCap = 'round'; g.strokeStyle = '#0c0814'; g.lineWidth = (puffer ? 17 : 13) + 3; g.beginPath(); g.moveTo(hx, hy); g.lineTo(sx, sy); g.stroke();
  g.strokeStyle = d.shirt; g.lineWidth = puffer ? 17 : 13; g.beginPath(); g.moveTo(hx, hy); g.lineTo(sx, sy); g.stroke();
  if (puffer) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; for (let i = 1; i < 4; i++) { const px = lerp(hx, sx, i / 4), py = lerp(hy, sy, i / 4); g.beginPath(); g.moveTo(px - 7, py + 1); g.lineTo(px + 7, py - 1); g.stroke(); } g.strokeStyle = d.trim; g.lineWidth = 2; g.beginPath(); g.moveTo(lerp(hx, sx, 0.1) + 4, lerp(hy, sy, 0.1)); g.lineTo(sx + 4, sy + 2); g.stroke(); }
  else if (d.shirtStyle === 'jersey') { g.strokeStyle = d.trim; g.lineWidth = 3; g.beginPath(); g.moveTo(lerp(hx, sx, 0.45) - 6, lerp(hy, sy, 0.45)); g.lineTo(lerp(hx, sx, 0.45) + 6, lerp(hy, sy, 0.45) - 1); g.stroke(); }
  else if (d.shirtStyle === 'hoodie') { g.fillStyle = d.shirt; g.beginPath(); g.arc(sx - 6, sy + 2, 5, 0, 7); g.fill(); g.strokeStyle = '#0c0814'; g.lineWidth = 1.2; g.stroke(); }
  else { g.strokeStyle = d.trim; g.lineWidth = 1.6; g.beginPath(); g.moveTo(lerp(hx, sx, 0.2) + 2, lerp(hy, sy, 0.2) - 1); g.lineTo(lerp(hx, sx, 0.55) - 1, lerp(hy, sy, 0.55) + 1); g.lineTo(lerp(hx, sx, 0.8) + 3, lerp(hy, sy, 0.8)); g.stroke(); }
  // arm to the handlebar
  const elbow = [lerp(sx, A.bar[0], 0.5) - 2, lerp(sy, A.bar[1], 0.5) + 6];
  limb(g, sx, sy + 2, elbow[0], elbow[1], A.bar[0], A.bar[1], puffer ? 8 : 5.5, puffer ? d.shirt : d.skin, d.armsRobot);
  if (!puffer && !d.armsRobot) { g.strokeStyle = d.shirt; g.lineWidth = 7; g.beginPath(); g.moveTo(sx, sy + 2); g.lineTo(lerp(sx, elbow[0], 0.45), lerp(sy + 2, elbow[1], 0.45)); g.stroke(); }
  g.fillStyle = d.armsRobot ? '#6a6e78' : d.skin; g.beginPath(); g.arc(A.bar[0], A.bar[1], 3.2, 0, 7); g.fill(); g.strokeStyle = '#0c0814'; g.lineWidth = 1.2; g.stroke();
  // neck + head
  g.fillStyle = d.armsRobot || d.legsRobot ? '#5a5e68' : d.skin; g.fillRect(sx - 1, sy - 6, 6, 6);
  hairBack(g, d, headX, headY);
  g.fillStyle = d.skin; g.beginPath(); g.arc(headX, headY, 10, 0, 7); g.fill(); g.strokeStyle = '#0c0814'; g.lineWidth = 1.8; g.stroke();
  // eye (cyborg or normal), visible under the helmet
  if (d.eye) { g.fillStyle = '#8a909c'; g.beginPath(); g.arc(headX + 6, headY + 1, 4.2, 0, 7); g.fill(); g.fillStyle = d.eye; g.shadowColor = d.eye; g.shadowBlur = 8; g.beginPath(); g.arc(headX + 6.5, headY + 1, 2.2, 0, 7); g.fill(); g.shadowBlur = 0; }
  else { g.fillStyle = '#1a1010'; g.beginPath(); g.arc(headX + 6, headY + 1, 1.7, 0, 7); g.fill(); }
  // motocross helmet with peak + chin bar
  g.fillStyle = d.helmet; g.strokeStyle = '#0c0814'; g.lineWidth = 1.8;
  g.beginPath(); g.arc(headX - 0.5, headY - 0.5, 11.5, Math.PI * 0.62, Math.PI * 1.98); g.lineTo(headX + 3, headY - 3); g.lineTo(headX - 4, headY + 9); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(headX + 4, headY + 6); g.lineTo(headX + 14, headY + 7); g.lineTo(headX + 11, headY + 11); g.lineTo(headX + 1, headY + 10); g.closePath(); g.fill(); g.stroke();   // chin bar
  g.beginPath(); g.moveTo(headX + 2, headY - 10); g.lineTo(headX + 17, headY - 8); g.lineTo(headX + 13, headY - 5); g.lineTo(headX + 3, headY - 6); g.closePath(); g.fill(); g.stroke();   // peak
  g.strokeStyle = d.helmetTrim; g.lineWidth = 2.2; g.beginPath(); g.arc(headX - 0.5, headY - 0.5, 8, Math.PI * 1.05, Math.PI * 1.65); g.stroke();
  // ZEV dot on the helmet side
  g.fillStyle = d.helmetTrim; g.beginPath(); g.arc(headX - 5, headY - 2, 2, 0, 7); g.fill();
}
function hairBack(g, d, x, y) {
  g.fillStyle = d.hairCol; g.strokeStyle = d.hairCol; g.lineCap = 'round';
  switch (d.hair) {
    case 'afro': for (const [dx, dy, r] of [[-11, 4, 6], [-9, 9, 5], [-12, -2, 5]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); } break;
    case 'braids': g.lineWidth = 2.6; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 9, y + 2 + i * 2); g.quadraticCurveTo(x - 14, y + 8 + i * 2, x - 13 + i, y + 16 + i * 2); g.stroke(); } break;
    case 'twists': g.lineWidth = 3; for (const off of [-1, 3]) { g.beginPath(); g.moveTo(x - 9, y - 4 + off); g.quadraticCurveTo(x - 18, y - 2 + off, x - 20, y + 8 + off * 1.5); g.stroke(); g.beginPath(); g.arc(x - 20, y + 9 + off * 1.5, 2.2, 0, 7); g.fill(); } break;
    case 'puffs': g.beginPath(); g.arc(x - 12, y - 3, 5.5, 0, 7); g.fill(); break;
    case 'locs': g.lineWidth = 2.4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x - 8, y - 1 + i * 2); g.lineTo(x - 13 - i, y + 14 + i); g.stroke(); } break;
    case 'ponytail': g.lineWidth = 4; g.beginPath(); g.moveTo(x - 9, y - 4); g.quadraticCurveTo(x - 20, y - 2, x - 17, y + 10); g.stroke(); break;
    default: break;
  }
}
function drawAt(g, vid, p, rd, x, y, a, rot, lean) { g.save(); g.translate(x, y); g.rotate(a); drawVehicle(g, vid, p, rd, { rot, lean }); g.restore(); }

/* ================= DRAWING: WORLD ================= */
function background() {
  const th = TH[G.theme], cam = G.cam;
  const g = ctx; g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, th.sky[0]); sky.addColorStop(0.6, th.sky[1]); sky.addColorStop(1, th.sky[2]); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  if (th.night) { g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = 0.3 + hash(i) * 0.7; g.fillRect(hash(i + 3) * W, hash(i + 7) * H * 0.55, 1.5, 1.5); } g.globalAlpha = 1; }
  const sunX = W * 0.78, sunY = H * 0.18;
  if (th.moon) { g.fillStyle = '#f4f8ff'; g.beginPath(); g.arc(sunX, sunY, 26 * K + 8, 0, 7); g.fill(); }
  else if (!th.glow) { const sg = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, 140); sg.addColorStop(0, th.sun); sg.addColorStop(0.25, th.sun); sg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sg; g.fillRect(sunX - 140, sunY - 140, 280, 280); }
  if (th.glow) { const sg = g.createLinearGradient(0, H * 0.55, 0, H); sg.addColorStop(0, 'rgba(255,40,160,0)'); sg.addColorStop(1, 'rgba(255,40,160,0.35)'); g.fillStyle = sg; g.fillRect(0, H * 0.55, W, H * 0.45); }
  // far + mid parallax silhouettes
  layer(0.12, H * 0.5 - cam.y * 0.04 * K, th.far, 70, 'far');
  layer(0.3, H * 0.62 - cam.y * 0.1 * K, th.mid, 50, 'mid');
}
function layer(par, base, col, amp, which) {
  const g = ctx, th = G.theme, ox = G.cam.x * par;
  g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
  const f = (wx) => Math.sin(wx * 0.004) * amp * 0.6 + Math.sin(wx * 0.011 + 1) * amp * 0.3 + Math.sin(wx * 0.023) * amp * 0.1;
  for (let sx = 0; sx <= W + 8; sx += 8) { const wx = ox + sx / K; g.lineTo(sx, base - f(wx) * K * (th === 'neon' || th === 'yard' ? 0.3 : 1)); }
  g.lineTo(W, H); g.closePath(); g.fill();
  // landmarks on each layer
  const space = which === 'far' ? 520 : 300, L = ox, Rr = ox + W / K;
  for (let i = Math.floor(L / space) - 1; i <= Math.ceil(Rr / space); i++) {
    const r = hash(i * 13 + (which === 'far' ? 1 : 2) + th.length), wx = i * space + r * space * 0.5, sx = (wx - ox) * K, gy = base - f(wx) * K * (th === 'neon' || th === 'yard' ? 0.3 : 1);
    landmark(g, th, which, sx, gy, r, K);
  }
}
function landmark(g, th, which, x, y, r, k) {
  g.save(); g.translate(x, y); g.scale(k, k);
  const far = which === 'far';
  if (th === 'yard') {
    if (far) { g.fillStyle = '#7a90b8'; g.fillRect(-50, -70, 100, 72); g.fillStyle = '#5a6a90'; g.beginPath(); g.moveTo(-60, -70); g.lineTo(0, -110); g.lineTo(60, -70); g.fill(); g.fillStyle = '#ffe8a0'; g.fillRect(-30, -50, 16, 14); g.fillRect(14, -50, 16, 14); }
    else if (r < 0.6) { g.fillStyle = '#3a6a2a'; g.beginPath(); g.arc(0, -60, 34, 0, 7); g.arc(-20, -40, 26, 0, 7); g.arc(22, -42, 26, 0, 7); g.fill(); g.fillStyle = '#5a3a20'; g.fillRect(-5, -30, 10, 32); }
    else { g.fillStyle = '#b4845a'; for (let i = -60; i < 60; i += 14) g.fillRect(i, -44, 12, 46); }
  } else if (th === 'farm') {
    if (far && r < 0.45) { g.fillStyle = '#8a96a8'; for (let i = 0; i < 4; i++) g.fillRect(-60 + i * 26, -130, 24, 132); g.fillRect(44, -170, 30, 172); }
    else if (far) { g.fillStyle = '#9a3a2a'; g.fillRect(-40, -60, 80, 62); g.fillStyle = '#6a2418'; g.beginPath(); g.moveTo(-48, -60); g.lineTo(0, -96); g.lineTo(48, -60); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(-14, -36, 28, 38); }
    else { g.strokeStyle = '#6a8a2a'; g.lineWidth = 3; for (let i = -70; i < 70; i += 7) { g.beginPath(); g.moveTo(i, 2); g.quadraticCurveTo(i - 3, -30, i + 4, -52 - hash(i) * 14); g.stroke(); } }
  } else if (th === 'quarry') {
    if (far) { g.fillStyle = '#a85a2c'; g.beginPath(); g.moveTo(-90, 2); g.lineTo(-70, -120); g.lineTo(60, -126); g.lineTo(90, 2); g.fill(); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 4; i++) g.fillRect(-70, -100 + i * 26, 130, 4); }
    else if (r < 0.5) { g.strokeStyle = '#f0b020'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -120); g.lineTo(90, -120); g.moveTo(0, -100); g.lineTo(30, -120); g.stroke(); g.strokeStyle = '#333'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(80, -120); g.lineTo(80, -60); g.stroke(); }
    else { g.fillStyle = '#8a4a24'; g.beginPath(); g.ellipse(0, -14, 40, 22, 0, Math.PI, 0); g.fill(); }
  } else if (th === 'snow') {
    if (far) { g.fillStyle = '#4a6494'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * 36, -80 - r * 30); g.lineTo(i * 36 + 22, 2); g.lineTo(i * 36 - 22, 2); g.fill(); } }
    else { g.fillStyle = '#1e3a2a'; g.beginPath(); g.moveTo(0, -90); g.lineTo(30, 0); g.lineTo(-30, 0); g.fill(); g.fillStyle = '#f4f8ff'; g.beginPath(); g.moveTo(0, -90); g.lineTo(10, -60); g.lineTo(-10, -60); g.fill(); const cols = ['#ff4a5a', '#4aff8a', '#ffd84a', '#4ac8ff']; for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.beginPath(); g.arc(-22 + i * 6, -10 - i * 9 + (i % 2) * 4, 2.4, 0, 7); g.fill(); } }
  } else if (th === 'neon') {
    if (far) { const w = 50 + r * 50, h = 120 + r * 160; g.fillStyle = '#1c0c3c'; g.fillRect(-w / 2, -h, w, h + 2); g.fillStyle = r < 0.5 ? '#00e6ff' : '#ff3cc8'; for (let yy = -h + 10; yy < -8; yy += 14) for (let xx = -w / 2 + 6; xx < w / 2 - 6; xx += 10) if (hash(xx * yy + r) < 0.35) g.fillRect(xx, yy, 4, 6); }
    else { g.fillStyle = '#0c0420'; g.fillRect(-40, -80, 80, 82); g.strokeStyle = r < 0.5 ? '#ff3cc8' : '#00e6ff'; g.lineWidth = 3; g.shadowColor = g.strokeStyle; g.shadowBlur = 10; g.strokeRect(-30, -70, 60, 22); g.shadowBlur = 0; }
  }
  g.restore();
}
function world() {
  const g = ctx, cam = G.cam, th = TH[G.theme];
  g.setTransform(K * DPR, 0, 0, K * DPR, -cam.x * K * DPR, -cam.y * K * DPR);
  const i0 = Math.max(0, Math.floor(cam.x / STEP) - 1), i1 = Math.min(TERR.length - 1, Math.ceil((cam.x + VW) / STEP) + 1);
  // props standing on the ground (behind the dirt edge)
  for (let x = Math.floor(cam.x / 420) * 420; x < cam.x + VW + 420; x += 420) { const r = hash(x * 0.37 + 5); if (r < 0.5 || Math.abs(dT(x)) > 0.12 || x < 600) continue; prop(g, G.theme, x + r * 120, T(x + r * 120), r); }
  // checkpoint flags + finish
  for (const c of G.cps) if (c > cam.x - 50 && c < cam.x + VW + 50) { const y = T(c); g.strokeStyle = '#333'; g.lineWidth = 3; g.beginPath(); g.moveTo(c, y); g.lineTo(c, y - 90); g.stroke(); g.fillStyle = G.cp >= c ? '#7cff6b' : '#00e6ff'; g.beginPath(); g.moveTo(c, y - 90); g.lineTo(c + 34, y - 80); g.lineTo(c, y - 70); g.fill(); }
  if (isFinite(G.finish) && G.finish < cam.x + VW + 200) {
    const x = G.finish, y = T(x);
    for (const dx of [-70, 70]) { g.fillStyle = '#fff'; g.fillRect(x + dx - 4, T(x + dx) - 140, 8, 140); }
    const s = 14; for (let i = 0; i < 11; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(x - 74 + i * s, y - 150 + j * s, s, s); }
    if (G.def.id === 'pizza') { g.fillStyle = '#c86a4a'; g.fillRect(x + 140, y - 110, 150, 112); g.fillStyle = '#7a3a2a'; g.beginPath(); g.moveTo(x + 128, y - 110); g.lineTo(x + 215, y - 168); g.lineTo(x + 302, y - 110); g.fill(); g.fillStyle = '#ffe8a0'; g.fillRect(x + 160, y - 86, 26, 24); g.fillStyle = '#5a3a2a'; g.fillRect(x + 220, y - 64, 30, 64); g.fillStyle = '#fff'; g.font = '16px Anton'; g.fillText("GRANDMA'S", x + 170, y - 120); }
  }
  // the ground
  g.beginPath(); g.moveTo(i0 * STEP, TERR[i0]); for (let i = i0 + 1; i <= i1; i++) g.lineTo(i * STEP, TERR[i]);
  const bottom = cam.y + VH + 40; g.lineTo(i1 * STEP, bottom); g.lineTo(i0 * STEP, bottom); g.closePath();
  const dg = g.createLinearGradient(0, cam.y + VH * 0.4, 0, bottom); dg.addColorStop(0, th.dirt[0]); dg.addColorStop(1, th.dirt[1]); g.fillStyle = dg; g.fill();
  g.fillStyle = 'rgba(0,0,0,0.16)'; for (let i = i0 - (i0 % 3); i <= i1; i += 3) { const r = hash(i); if (r < 0.5) continue; g.beginPath(); g.ellipse(i * STEP, TERR[i] + 22 + r * 60, 6 + r * 6, 3 + r * 2, 0, 0, 7); g.fill(); }
  g.strokeStyle = th.top; g.lineWidth = th.topW; g.lineJoin = 'round'; if (th.glow) { g.shadowColor = th.top; g.shadowBlur = 14; }
  g.beginPath(); g.moveTo(i0 * STEP, TERR[i0] + th.topW / 2 - 1); for (let i = i0 + 1; i <= i1; i++) g.lineTo(i * STEP, TERR[i] + th.topW / 2 - 1); g.stroke(); g.shadowBlur = 0;
  // coins
  const tt = performance.now() / 1000;
  for (const c of G.coins) { if (c.got || c.x < cam.x - 40 || c.x > cam.x + VW + 40) continue; const s = Math.abs(Math.cos(tt * 3 + c.x)); g.fillStyle = '#ffd60a'; g.strokeStyle = '#8a6a00'; g.lineWidth = 2; g.beginPath(); g.ellipse(c.x, c.y + Math.sin(tt * 2 + c.x) * 4, 12 * s + 2, 12, 0, 0, 7); g.fill(); g.stroke(); if (s > 0.5) { g.fillStyle = '#8a6a00'; g.font = '13px Anton'; g.textAlign = 'center'; g.fillText('$', c.x, c.y + 5 + Math.sin(tt * 2 + c.x) * 4); g.textAlign = 'left'; } }
  // mailboxes
  for (const m of G.mailboxes) { if (m.x < cam.x - 60 || m.x > cam.x + VW + 60) continue; const y = T(m.x); g.fillStyle = '#5a3a20'; g.fillRect(m.x - 3, y - 50, 6, 50); g.fillStyle = m.done ? '#7cff6b' : '#2a6ad6'; rr(g, m.x - 16, y - 70, 32, 22, 8); g.fill(); g.strokeStyle = '#0c0814'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#d62a35'; g.fillRect(m.x + 12, y - (m.done ? 86 : 72), 4, 16); }
  // AI riders
  for (const ai of G.ais) { if (ai.x < cam.x - 120 || ai.x > cam.x + VW + 120) continue; const v = VEH[ai.vid], a = Math.atan(dT(ai.x)); drawAt(g, ai.vid, ai.paint, ai.rider, ai.x, T(ai.x) - v.wy - v.r + 1, a, ai.rot, 0); nameTag(g, ai.rider.name, ai.x, T(ai.x) - 100); }
  // player
  const b = G.b; drawAt(g, G.vid, G.paint, G.crash ? null : G.rider, b.x, b.y, b.a, b.rot[0], input.gas && b.air ? 1 : input.brake && b.air ? -1 : 0);
  if (G.crash) { const p = { x: b.x + 30, y: b.y - 40 }; g.save(); g.translate(p.x, p.y); g.rotate(G.crash * 6); drawRider(g, G.rider, 'dirt', 0); g.restore(); }
  if ((G.def.id === 'pizza' || G.def.fragile) && !G.crash) { g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = G.def.id === 'pizza' ? '#e8c890' : '#2a6a3a'; g.strokeStyle = '#0c0814'; g.lineWidth = 1.5; rr(g, VEH[G.vid].wb[0] - 4, -34, 24, 14, 2); g.fill(); g.stroke(); g.fillStyle = '#d62a35'; g.font = '8px Anton'; g.fillText(G.def.id === 'pizza' ? 'PIZZA' : 'LIGHTS', VEH[G.vid].wb[0] - 2, -24); g.restore(); }
  if (input.nitro && G.nitro > 0 && input.gas) { g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = '#00e6ff'; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(VEH[G.vid].wb[0] - 6, -2); g.lineTo(VEH[G.vid].wb[0] - 40 - Math.random() * 20, 2); g.lineTo(VEH[G.vid].wb[0] - 6, 6); g.fill(); g.restore(); }
  // particles + pops
  for (const p of G.parts) { g.globalAlpha = Math.min(1, p.life * 2); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.dust ? 4 : 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  for (const p of G.pops) { g.globalAlpha = Math.min(1, p.life * 2); g.font = '20px Anton, Impact'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText(p.t, p.x, p.y); g.fillStyle = p.c; g.fillText(p.t, p.x, p.y); }
  g.globalAlpha = 1; g.textAlign = 'left';
}
function nameTag(g, n, x, y) { g.font = '12px Anton, Impact'; const w = g.measureText(n).width + 12; g.fillStyle = 'rgba(20,9,42,0.85)'; rr(g, x - w / 2, y - 12, w, 16, 8); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(n, x, y + 1); g.textAlign = 'left'; }
function prop(g, th, x, y, r) {
  g.save(); g.translate(x, y);
  if (th === 'yard') { if (r < 0.7) { g.fillStyle = '#ff7b00'; g.beginPath(); g.moveTo(-8, 0); g.lineTo(0, -26); g.lineTo(8, 0); g.fill(); g.fillStyle = '#fff'; g.fillRect(-4, -14, 8, 4); } else { g.fillStyle = '#d62a35'; g.beginPath(); g.arc(0, -10, 10, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(-10, -11, 20, 2); } }
  else if (th === 'farm') { g.fillStyle = '#e0b850'; rr(g, -26, -30, 52, 30, 8); g.fill(); g.strokeStyle = '#a08030'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(-26, -15); g.lineTo(26, -15); g.stroke(); }
  else if (th === 'quarry') { g.fillStyle = '#7a4a2a'; g.beginPath(); g.ellipse(0, -12, 24, 14, 0, Math.PI, 0); g.fill(); g.fillStyle = '#ff7b00'; g.beginPath(); g.moveTo(30, 0); g.lineTo(38, -24); g.lineTo(46, 0); g.fill(); }
  else if (th === 'snow') { g.fillStyle = '#f6f9ff'; g.strokeStyle = '#8aa0c8'; g.lineWidth = 1.5; for (const [cy, rad] of [[-12, 12], [-32, 9], [-46, 7]]) { g.beginPath(); g.arc(0, cy, rad, 0, 7); g.fill(); g.stroke(); } g.fillStyle = '#ff7b00'; g.beginPath(); g.moveTo(5, -46); g.lineTo(14, -44); g.lineTo(5, -42); g.fill(); g.fillStyle = '#d62a35'; g.fillRect(-8, -40, 16, 4); }
  else if (th === 'neon') { g.strokeStyle = '#00e6ff'; g.lineWidth = 3; g.shadowColor = '#00e6ff'; g.shadowBlur = 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -110); g.lineTo(18, -110); g.stroke(); g.fillStyle = '#ff3cc8'; g.beginPath(); g.arc(18, -104, 5, 0, 7); g.fill(); g.shadowBlur = 0; }
  g.restore();
}

/* ================= LOOP ================= */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  try { update(dt); if (G) { background(); world(); } } catch (e) { console.error(e); }
}

/* ================= SCREENS ================= */
function show(id) { document.querySelectorAll('.scr').forEach((s) => s.classList.toggle('on', s.id === id)); paintCash(); }
function showHud(on) { $('hud').classList.toggle('on', on); document.body.classList.toggle('playing', on); }
function toTitle() { state = 'title'; showHud(false); $('mPause').classList.remove('on'); newRide('free', { theme: ['yard', 'farm', 'quarry', 'snow', 'neon'][Math.random() * 5 | 0], len: 20000, seed: 5, d: 0.3 }); show('sTitle'); }
let lastPlay = null;
function play(mode, def) { audio(); lastPlay = [mode, def]; newRide(mode, def); state = 'play'; show('none'); showHud(true); $('hMic').style.display = window.VOICE && window.VOICE.inRoom() ? '' : 'none'; }
document.querySelectorAll('[data-back]').forEach((b) => (b.onclick = toTitle));
$('bRide').onclick = () => { audio(); rideList('race'); show('sRide'); };
$('bGarage').onclick = () => { audio(); gIdx = Math.max(0, VORDER.indexOf(S.veh)); gTab = 'up'; garage(); show('sGarage'); };
$('bRiders').onclick = () => { audio(); riders(); show('sRiders'); };
$('bVoice').onclick = () => { audio(); window.VOICE && window.VOICE.open(); };
$('bSound').onclick = () => { S.snd = S.snd ? 0 : 1; save(); $('bSound').textContent = 'SOUND: ' + (S.snd ? 'ON' : 'OFF'); if (!S.snd && eng) eng.g.gain.value = 0; };
$('bSound').textContent = 'SOUND: ' + (S.snd ? 'ON' : 'OFF');

// ride list
let rideTab = 'race';
document.querySelectorAll('#rideTabs button').forEach((b) => (b.onclick = () => rideList(b.dataset.t)));
function rideList(t) {
  rideTab = t; document.querySelectorAll('#rideTabs button').forEach((b) => b.classList.toggle('sel', b.dataset.t === t));
  const el = $('rideList'); el.innerHTML = '';
  const card = (title, sub, pay, btn, lock, fn, extra) => { const c = document.createElement('div'); c.className = 'card' + (lock ? ' lock' : ''); c.innerHTML = `<h3>${title}</h3><div class="sub">${sub}</div>${pay ? `<div class="pay">${pay}</div>` : ''}${extra || ''}`; const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = btn; b.disabled = !!lock; b.onclick = fn; c.appendChild(b); el.appendChild(c); };
  if (t === 'race') TRACKS.forEach((tr, i) => { const lock = i >= S.unlocked, best = S.best[tr.id]; card(tr.name, tr.blurb, `1st $${tr.pay[0]} · 2nd $${tr.pay[1]} · 3rd $${tr.pay[2]}`, lock ? 'LOCKED' : 'RACE', lock, () => play('race', tr), (lock ? '<span class="pill">Finish top 3 on the track before</span>' : best ? `<span class="pill">BEST: ${['1ST', '2ND', '3RD', '4TH'][best.place - 1]} · ${tfmt(best.time)}</span>` : '')); });
  if (t === 'job') JOBS.forEach((j) => card(j.name, j.blurb, j.pay, 'START JOB', 0, () => play('job', j)));
  if (t === 'free') FREE.forEach(([th, n], i) => card(n, 'No timer. Collect coins, practice flips, explore.', '$5 a coin · $20 a flip', 'RIDE', 0, () => play('free', { theme: th, len: 30000, seed: 900 + i, d: 0.4 + i * 0.1 })));
}
$('resAgain').onclick = () => lastPlay && play(lastPlay[0], lastPlay[1]);
$('resNext').onclick = () => { const i = TRACKS.indexOf(lastPlay[1]); if (TRACKS[i + 1]) play('race', TRACKS[i + 1]); };
$('resGarage').onclick = () => { toTitle(); $('bGarage').onclick(); };
$('resMenu').onclick = toTitle;
$('hPause').onclick = () => { if (state !== 'play') return; state = 'pause'; $('mPause').classList.add('on'); engineSound(false, 0, 0); };
$('pResume').onclick = () => { $('mPause').classList.remove('on'); state = 'play'; last = performance.now(); };
$('pRestart').onclick = () => { $('mPause').classList.remove('on'); play(lastPlay[0], lastPlay[1]); };
$('pQuit').onclick = toTitle;
$('hReset').onclick = () => { if (state === 'play' && !G.crash && G.started) respawn(); };
$('hMic').onclick = () => window.VOICE && window.VOICE.toggleMute();

// riders
function riders() {
  const el = $('riderList'); el.innerHTML = '';
  const add = (key, d, img) => {
    const b = document.createElement('button'); b.className = 'rider' + (S.rider === key ? ' sel' : '');
    b.innerHTML = (img ? `<img src="${img}" alt="">` : '<canvas width="220" height="220"></canvas>') + `<b>${d.name}</b><small>${d.blurb || 'Your own rider'}</small>`;
    if (!img) { const c = b.querySelector('canvas'), g = c.getContext('2d'); g.translate(110, 150); g.scale(2.6, 2.6); g.translate(-8, 10); drawRider(g, d, 'dirt', 0); }
    b.onclick = () => { S.rider = key; save(); riders(); };
    el.appendChild(b);
  };
  for (const k of ['trex', 'revi', 'tunka']) add(k, RIDERS[k], RIDERS[k].img);
  if (S.custom) add('custom', S.custom, null);
  const c = document.createElement('button'); c.className = 'rider'; c.innerHTML = '<div style="width:110px;height:110px;border-radius:50%;border:3px dashed #ffd60a;display:flex;align-items:center;justify-content:center;font:54px Anton;color:#ffd60a">+</div><b>CREATE</b><small>' + (S.custom ? 'Edit your rider' : 'Make your own rider') + '</small>';
  c.onclick = () => openCreate(); el.appendChild(c);
}
// create a character
let C = null;
const COPT = [
  ['skin', 'SKIN', 'color', ['#f1c8a0', '#d9a47a', '#b97a4e', '#9a5c36', '#7a4a2c', '#4e2e1a']],
  ['hair', 'HAIR', 'pick', [['afro', 'AFRO'], ['braids', 'BRAIDS'], ['twists', 'TWISTS'], ['puffs', 'PUFFS'], ['locs', 'LOCS'], ['ponytail', 'PONYTAIL'], ['buzz', 'BUZZ']]],
  ['hairCol', 'HAIR COLOR', 'color', ['#1a1210', '#4a2a16', '#8a5a2a', '#e0b860', '#c0402a', '#7a3ae0', '#2a6ad6']],
  ['eye', 'EYE', 'pick', [['', 'NORMAL'], ['#ff2a3a', 'RED CYBORG'], ['#00e6ff', 'BLUE CYBORG'], ['#7cff6b', 'GREEN CYBORG']]],
  ['shirtStyle', 'TOP', 'pick', [['tee', 'TEE'], ['jersey', 'JERSEY'], ['hoodie', 'HOODIE'], ['puffer', 'PUFFER']]],
  ['shirt', 'TOP COLOR', 'color', PAL],
  ['trim', 'TRIM', 'color', PAL],
  ['pantsStyle', 'BOTTOMS', 'pick', [['jogger', 'JOGGERS'], ['cargo', 'CARGO'], ['shorts', 'SHORTS'], ['dino', 'DINO SHORTS']]],
  ['pants', 'BOTTOMS COLOR', 'color', PAL],
  ['shoes', 'SHOES', 'color', PAL],
  ['armsRobot', 'ROBOT ARMS', 'pick', [[0, 'NO'], [1, 'YES']]],
  ['legsRobot', 'ROBOT LEGS', 'pick', [[0, 'NO'], [1, 'YES']]],
  ['helmet', 'HELMET', 'color', PAL],
  ['helmetTrim', 'HELMET STRIPE', 'color', PAL],
];
function openCreate() { C = JSON.parse(JSON.stringify(S.custom || CUSTOM0)); $('cName').value = C.name === 'ME' ? '' : C.name; createPanel(); show('sCreate'); }
function createPanel() {
  const el = $('cPanel'); el.innerHTML = '';
  for (const [key, lab, type, opts] of COPT) {
    const l = document.createElement('div'); l.className = 'lab'; l.textContent = lab; el.appendChild(l);
    const row = document.createElement('div'); row.className = type === 'color' ? 'swatches' : 'opts';
    for (const o of opts) {
      const b = document.createElement('button');
      if (type === 'color') { b.className = 'sw' + (C[key] === o ? ' sel' : ''); b.style.background = o; b.setAttribute('aria-label', lab + ' ' + o); }
      else { b.className = 'design' + (C[key] === o[0] ? ' sel' : ''); b.textContent = o[1]; }
      b.onclick = () => { C[key] = type === 'color' ? o : o[0]; createPanel(); };
      row.appendChild(b);
    }
    el.appendChild(row);
  }
  drawCreate();
}
function drawCreate() { const c = $('ccv'), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(280, 300, 170, 14, 0, 0, 7); g.fill(); g.translate(280, 250); g.scale(3, 3); drawVehicle(g, S.veh, S.vehs[S.veh].paint, C, { rot: 0, lean: 0 }); }
$('bCreateBack').onclick = () => { riders(); show('sRiders'); };
$('bCreateSave').onclick = () => { const n = ($('cName').value || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 12); C.name = n || 'ME'; C.blurb = 'Your own rider'; S.custom = C; S.rider = 'custom'; save(); riders(); show('sRiders'); };
$('cName').addEventListener('input', () => { C.name = ($('cName').value || 'ME').toUpperCase(); });

// garage
let gIdx = 0, gTab = 'up';
document.querySelectorAll('#gTabs button').forEach((b) => (b.onclick = () => { gTab = b.dataset.t; garage(); }));
$('gPrev').onclick = () => { gIdx = (gIdx + VORDER.length - 1) % VORDER.length; garage(); };
$('gNext').onclick = () => { gIdx = (gIdx + 1) % VORDER.length; garage(); };
function garage() {
  const vid = VORDER[gIdx], v = VEH[vid], own = !!S.vehs[vid];
  document.querySelectorAll('#gTabs button').forEach((b) => b.classList.toggle('sel', b.dataset.t === gTab));
  const vt = $('vehTabs'); vt.innerHTML = '';
  for (const [k, n] of [['mini', 'MINI BIKES'], ['dirt', 'DIRT BIKES'], ['atv', 'ATVS']]) { const b = document.createElement('button'); b.textContent = n; b.className = v.kind === k ? 'sel' : ''; b.onclick = () => { gIdx = VORDER.findIndex((x) => VEH[x].kind === k); garage(); }; vt.appendChild(b); }
  $('gName').textContent = v.name; $('gDesc').textContent = v.desc + (S.veh === vid ? ' (RIDING)' : '');
  const br = $('gBuyRow'); br.innerHTML = '';
  if (!own) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'BUY $' + fmt(v.price); b.disabled = S.money < v.price; b.onclick = () => { if (S.money < v.price) return; S.vehs[vid] = { lv: { ...LV0 }, paint: { ...PAINT0, body: PAL[(gIdx * 3) % PAL.length] } }; addMoney(-v.price); S.veh = vid; save(); SFX.buy(); garage(); }; br.appendChild(b); }
  else if (S.veh !== vid) { const b = document.createElement('button'); b.className = 'btn cy'; b.textContent = 'RIDE THIS'; b.onclick = () => { S.veh = vid; save(); garage(); }; br.appendChild(b); }
  else { const s = document.createElement('span'); s.className = 'pill'; s.textContent = 'YOUR RIDE'; br.appendChild(s); }
  const body = $('gBody'); body.innerHTML = '';
  if (!own) { body.innerHTML = '<p class="muted">Buy this ride to upgrade and paint it. Earn Bike Bucks from races and jobs.</p>'; }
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
    for (const [id, n, cost] of DESIGNS) {
      const owned = S.designs.includes(id), b = document.createElement('button'); b.className = 'design' + (p.design === id ? ' sel' : '');
      b.textContent = n + (owned ? '' : ' $' + cost); b.onclick = () => { if (!owned) { if (S.money < cost) { b.textContent = 'NEED $' + cost; return; } S.designs.push(id); addMoney(-cost); SFX.buy(); } p.design = id; save(); garage(); };
      r.appendChild(b);
    }
    body.appendChild(r); sw('RIMS', 'rims');
    const nl = document.createElement('div'); nl.className = 'lab'; nl.textContent = 'NUMBER PLATE'; body.appendChild(nl);
    const inp = document.createElement('input'); inp.type = 'text'; inp.setAttribute('inputmode', 'numeric'); inp.maxLength = 2; inp.value = p.num; inp.oninput = () => { p.num = inp.value.replace(/\D/g, '').slice(0, 2) || '0'; save(); drawGarage(); }; body.appendChild(inp);
  }
  drawGarage(); paintCash();
}
function drawGarage() {
  const vid = VORDER[gIdx], c = $('gcv'), g = c.getContext('2d'), p = S.vehs[vid] ? S.vehs[vid].paint : { ...PAINT0, body: '#8a8e98', design: 'solid' };
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(320, 330, 200, 16, 0, 0, 7); g.fill();
  g.translate(320, 260); g.scale(3.4, 3.4); drawVehicle(g, vid, p, S.vehs[vid] ? rider() : null, { rot: 0, lean: 0 });
  if (!S.vehs[vid]) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(20,9,42,0.4)'; g.fillRect(0, 0, c.width, c.height); g.font = '40px Anton'; g.fillStyle = '#ffd60a'; g.textAlign = 'center'; g.fillText('$' + fmt(VEH[vid].price), 320, 70); g.textAlign = 'left'; }
}

/* ================= INPUT ================= */
function pedal(id, key) {
  const el = $(id), on = (e) => { e.preventDefault(); audio(); input[key] = 1; el.classList.add('down'); }, off = (e) => { e.preventDefault(); input[key] = 0; el.classList.remove('down'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off); el.addEventListener('contextmenu', (e) => e.preventDefault());
}
pedal('pGas', 'gas'); pedal('pBrake', 'brake'); pedal('pNitro', 'nitro');
const KEYS = { ArrowRight: 'gas', ArrowUp: 'gas', KeyD: 'gas', KeyW: 'gas', ArrowLeft: 'brake', ArrowDown: 'brake', KeyA: 'brake', KeyS: 'brake', ShiftLeft: 'nitro', ShiftRight: 'nitro', Space: 'nitro' };
addEventListener('keydown', (e) => { if (e.target && e.target.tagName === 'INPUT') return; const k = KEYS[e.code]; if (k && state === 'play') { input[k] = 1; e.preventDefault(); } if (e.code === 'KeyR' && state === 'play') $('hReset').onclick(); if (e.code === 'Escape' && state === 'play') $('hPause').onclick(); });
addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) input[k] = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') $('hPause').onclick(); });

window.MOTO = { riderName: () => rider().name, playing: () => state === 'play', toast: (t) => { if (state === 'play') toast(t); }, refreshMic: () => { $('hMic').style.display = window.VOICE && window.VOICE.inRoom() ? '' : 'none'; } };
paintCash(); toTitle(); requestAnimationFrame(frame);
})();
