/* Crutch Dash: a Perci Shorti endless runner.
   Perci broke his left leg. He runs anyway: small-town Nebraska by day, the 1987 Chicago dream (Building 8) by night.
   Tap = jump (tap again in the air = double jump). Swipe down / SLIDE = slide (in the air it slams you down first).
   Modes: Endless, 60-Second Rush, Dream Run, Cash Dash. Upgrades + jackets are bought with run cash (saved on the device).
   World is simulated in "units"; the canvas is scaled so phones in portrait still see enough of the road. */
(function () {
'use strict';
const $ = id => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
                set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => Math.floor(n).toLocaleString();

/* ---------------- saved progress ---------------- */
const SAVE = { cash: +store.get('zev_cd_cash', 0) || 0, best: JSON.parse(store.get('zev_cd_best', '{}') || '{}'),
  upg: JSON.parse(store.get('zev_cd_upg', '{}') || '{}'), jackets: JSON.parse(store.get('zev_cd_jk', '["red"]') || '["red"]'),
  jacket: store.get('zev_cd_jacket', 'red'), mode: store.get('zev_cd_mode', 'endless'), snd: store.get('zev_cd_snd', '1') === '1' };
function persist() { store.set('zev_cd_cash', String(Math.floor(SAVE.cash))); store.set('zev_cd_best', JSON.stringify(SAVE.best)); store.set('zev_cd_upg', JSON.stringify(SAVE.upg));
  store.set('zev_cd_jk', JSON.stringify(SAVE.jackets)); store.set('zev_cd_jacket', SAVE.jacket); store.set('zev_cd_mode', SAVE.mode); store.set('zev_cd_snd', SAVE.snd ? '1' : '0'); }

const MODES = {
  endless: { name: 'ENDLESS', ic: '🏃🏾', lb: 'endless', unit: 'm', desc: 'The classic. Nebraska by day, the 1987 Chicago dream every 600m. One revive per run.' },
  time:    { name: '60-SECOND RUSH', ic: '⏱️', lb: 'time', unit: 'm', desc: 'How far in 60 seconds? Starts fast. Crashing costs you 3 seconds instead of ending the run.' },
  dark:    { name: 'DREAM RUN', ic: '🌃', lb: 'dark', unit: 'm', desc: 'Chicago 1987, all night. Faster, BROKE-pilot planes everywhere, one hit and you wake up.' },
  high:    { name: 'CASH DASH', ic: '💵', lb: 'high', unit: '$', desc: 'Bills everywhere. Three hearts. Score is the cash you grab. Bonus cash goes to your bank.' }
};
const UPG = [
  { id: 'algo', name: 'THE ALGORITHM', desc: 'Cash magnet lasts longer', base: 6, per: 2, unit: 's' },
  { id: 'kicks', name: 'FRESH KICKS', desc: 'Rocket dash lasts longer', base: 3, per: 0.8, unit: 's' },
  { id: 'luck', name: 'LUCKY BILLS', desc: 'More $5 bills on the road', base: 4, per: 5, unit: '%' }
];
const UPG_COST = [150, 400, 900, 1800, 3500];
const JACKETS = [
  { id: 'red', name: 'Classic Red', c: '#d62a35', s: '#ffffff', cost: 0 },
  { id: 'dream', name: 'Dream Purple', c: '#7b2fd0', s: '#ffd60a', cost: 500 },
  { id: 'night', name: 'Midnight', c: '#1d1b26', s: '#ff3b5c', cost: 900 },
  { id: 'gpt', name: 'GPT Cyan', c: '#00a9c8', s: '#ffffff', cost: 1800 },
  { id: 'gold', name: 'Gold Drip', c: '#e0a800', s: '#1d1b26', cost: 3500 }
];
const lvl = id => SAVE.upg[id] | 0;
// ZEV Store (Zev Coins or money): pay-to-win perks shared with the other Perci games' wallet
const ZS = () => window.ZevStore;
const owns = id => !!(ZS() && ZS().has(id));
const stock = id => (ZS() ? ZS().count(id) : 0);
const powMul = () => owns('cd_power') ? 1.5 : 1;
let headOn = false;
const jacket = () => JACKETS.find(j => j.id === SAVE.jacket) || JACKETS[0];

/* ---------------- images ---------------- */
const IMG = {};
for (const [k, src] of [['head', 'perci_head.png'], ['gpt', '../perci-game/assets/chatgpt.png'], ['bp', '../perci-game/assets/brokepilot.png']]) { const i = new Image(); i.src = src; IMG[k] = i; }

/* ---------------- sound (synth, no files) ---------------- */
let AC = null, master = null, musicOn = false, nextBeat = 0, beatN = 0;
function audio() { if (AC) return AC; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = SAVE.snd ? 0.5 : 0; master.connect(AC.destination); } catch (e) {} return AC; }
function tone(f, d, type = 'square', v = 0.15, f2 = null, t0 = 0) {
  if (!AC || !SAVE.snd) return; const t = AC.currentTime + t0, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
}
function noise(d, v = 0.2, hp = 1000, t0 = 0) {
  if (!AC || !SAVE.snd) return; const t = AC.currentTime + t0, b = AC.createBuffer(1, Math.ceil(AC.sampleRate * d), AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
const SFX = {
  jump: () => tone(300, 0.12, 'square', 0.08, 620), dbl: () => tone(500, 0.14, 'square', 0.08, 1000),
  slide: () => noise(0.25, 0.12, 2500), cash: () => { tone(1320, 0.06, 'square', 0.05); tone(1760, 0.08, 'square', 0.05, null, 0.05); },
  big: () => [880, 1100, 1320, 1760].forEach((f, i) => tone(f, 0.08, 'square', 0.05, null, i * 0.05)),
  power: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.1, 'triangle', 0.1, null, i * 0.06)),
  hit: () => { tone(160, 0.35, 'sawtooth', 0.2, 50); noise(0.3, 0.25, 200); }, shield: () => { noise(0.35, 0.22, 3000); tone(900, 0.2, 'triangle', 0.1, 300); },
  smash: () => { noise(0.2, 0.2, 600); tone(200, 0.15, 'square', 0.1, 90); }, beep: () => tone(880, 0.12, 'square', 0.08),
  go: () => tone(1320, 0.3, 'square', 0.1), zone: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.09, null, i * 0.07))
};
// Chicago house loop, 122 BPM. Nebraska and the dream get different bass lines.
const BASS = { day: [55, 55, 65.4, 73.4, 55, 55, 82.4, 73.4], night: [49, 49, 58.3, 65.4, 49, 73.4, 65.4, 58.3] };
function musicTick() {
  if (!AC || !musicOn) return; const spb = 60 / 122 / 2;
  while (nextBeat < AC.currentTime + 0.15) {
    const t0 = nextBeat - AC.currentTime, n = beatN % 16;
    if (n % 2 === 0) { tone(150, 0.18, 'sine', 0.35, 45, t0); }
    if (n % 2 === 1) noise(0.05, 0.06, 7000, t0);
    if (n % 8 === 4) noise(0.12, 0.08, 1500, t0);
    if (n % 2 === 0) tone(BASS[G.night ? 'night' : 'day'][(n / 2) % 8], spb * 1.6, 'sawtooth', 0.06, null, t0);
    if (G.night && n % 4 === 2) tone(BASS.night[Math.floor(n / 4) % 8] * 8, 0.09, 'triangle', 0.03, null, t0);
    nextBeat += spb; beatN++;
  }
}
function setSnd(on) { SAVE.snd = on; persist(); if (master) master.gain.value = on ? 0.5 : 0; $('bSnd').textContent = $('bSnd2').textContent = 'SOUND: ' + (on ? 'ON' : 'OFF'); }

/* ---------------- layout ---------------- */
let W = 0, H = 0, DPR = 1, K = 1, VW = 0, GY = 0, PX = 0;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  K = Math.min(H / 820, W / 520); K = clamp(K, 0.5, 1.6);
  VW = W / K; GY = (H * (W < H ? 0.70 : 0.78)) / K; PX = Math.max(70, VW * 0.17);
  TILES = {};
}
addEventListener('resize', resize);

/* ---------------- background tiles (pre-rendered, parallax) ---------------- */
let TILES = {};
const TW = 1400;
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function tile(theme, layer) {
  const key = theme + layer; if (TILES[key]) return TILES[key];
  const top = layer === 'ground' ? GY : 0, hgt = layer === 'ground' ? (H / K - GY + 4) : GY + 2;
  const c = document.createElement('canvas'); c.width = Math.ceil(TW * K * DPR); c.height = Math.ceil(hgt * K * DPR);
  const x = c.getContext('2d'); x.setTransform(K * DPR, 0, 0, K * DPR, 0, -top * K * DPR);
  const R = seeded(theme === 'day' ? (layer === 'far' ? 7 : layer === 'mid' ? 11 : 13) : (layer === 'far' ? 17 : layer === 'mid' ? 19 : 23));
  const g = GY;
  if (theme === 'day') {
    if (layer === 'far') {
      x.fillStyle = '#9ccf73'; x.beginPath(); x.moveTo(0, g);
      for (let i = 0; i <= TW; i += 20) x.lineTo(i, g - 70 - 22 * Math.sin(i / 160) - 12 * Math.sin(i / 57)); x.lineTo(TW, g); x.fill();
      // grain elevator
      const ex = 260; x.fillStyle = '#c9c4bd'; for (let i = 0; i < 4; i++) { x.fillRect(ex + i * 34, g - 250, 30, 190); x.beginPath(); x.ellipse(ex + 15 + i * 34, g - 250, 15, 6, 0, 0, 7); x.fill(); }
      x.fillStyle = '#b5afa6'; x.fillRect(ex + 120, g - 300, 46, 240); x.fillStyle = '#8e877e'; x.fillRect(ex + 128, g - 290, 30, 10);
      x.fillStyle = '#7a1f2a'; x.fillRect(ex - 30, g - 120, 60, 60); x.beginPath(); x.moveTo(ex - 36, g - 120); x.lineTo(ex, g - 150); x.lineTo(ex + 36, g - 120); x.fill();
      // water tower
      const wx = 930; x.strokeStyle = '#8f9aa6'; x.lineWidth = 5;
      for (const d of [-34, -12, 12, 34]) { x.beginPath(); x.moveTo(wx + d * 0.6, g - 200); x.lineTo(wx + d, g - 60); x.stroke(); }
      x.fillStyle = '#d7dde3'; x.beginPath(); x.ellipse(wx, g - 225, 62, 40, 0, 0, 7); x.fill(); x.fillStyle = '#b9c2cb'; x.beginPath(); x.moveTo(wx - 40, g - 258); x.lineTo(wx, g - 285); x.lineTo(wx + 40, g - 258); x.fill();
      x.fillStyle = '#4b5a6a'; x.font = '18px Anton, Impact'; x.textAlign = 'center'; x.fillText('SMALL TOWN', wx, g - 218);
      x.fillStyle = '#ffffffcc'; for (let i = 0; i < 4; i++) { const cx = R() * TW, cy = g - 380 - R() * 200; for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(cx + j * 26, cy + (j % 2) * 8, 24 + R() * 10, 0, 7); x.fill(); } }
    } else if (layer === 'mid') {
      for (let i = 0; i < TW; i += 9) {                         // corn rows
        const h = 70 + R() * 26, sx = i + R() * 4;
        x.strokeStyle = R() < 0.5 ? '#4f8f2f' : '#5fa23a'; x.lineWidth = 4; x.beginPath(); x.moveTo(sx, g); x.lineTo(sx + 3, g - h); x.stroke();
        x.strokeStyle = '#6fb544'; x.lineWidth = 3; x.beginPath(); x.moveTo(sx + 2, g - h * 0.55); x.quadraticCurveTo(sx + 14, g - h * 0.7, sx + 20, g - h * 0.5); x.stroke();
        if (R() < 0.6) { x.fillStyle = '#e8c84a'; x.fillRect(sx + 1, g - h - 9, 4, 10); }
      }
      x.fillStyle = '#7a5532'; for (let i = 40; i < TW; i += 140) { x.fillRect(i, g - 46, 9, 46); } x.fillRect(0, g - 40, TW, 5); x.fillRect(0, g - 22, TW, 5);
      x.fillStyle = '#5b4026'; x.fillRect(700, g - 230, 10, 230); x.fillRect(672, g - 220, 66, 7); x.strokeStyle = '#222a'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(0, g - 200); x.quadraticCurveTo(350, g - 170, 705, g - 216); x.quadraticCurveTo(1050, g - 170, TW, g - 200); x.stroke();
    } else {
      x.fillStyle = '#c0915d'; x.fillRect(0, g, TW, hgt); x.fillStyle = '#6aa84f'; x.fillRect(0, g, TW, 8);
      x.fillStyle = '#a77b4b'; for (let i = 0; i < TW; i += 60) { x.fillRect(i + R() * 30, g + 26 + R() * 8, 30 + R() * 30, 5); x.fillRect(i + R() * 30, g + 70 + R() * 10, 40, 6); }
      x.fillStyle = '#d6aa75'; for (let i = 0; i < 40; i++) x.fillRect(R() * TW, g + 14 + R() * (hgt - 20), 6, 3);
    }
  } else {
    if (layer === 'far') {
      x.fillStyle = '#ffffffaa'; for (let i = 0; i < 70; i++) x.fillRect(R() * TW, R() * (g - 260), 2, 2);
      for (let i = 0; i < TW; i += 70 + R() * 50) {
        const w = 60 + R() * 70, h = 150 + R() * 230; x.fillStyle = '#2b1a46'; x.fillRect(i, g - h, w, h);
        if (R() < 0.2) { x.fillRect(i + w / 2 - 6, g - h - 60, 12, 60); }
        x.fillStyle = '#f7d35a55'; for (let wy = g - h + 12; wy < g - 30; wy += 18) for (let wx = i + 8; wx < i + w - 8; wx += 14) if (R() < 0.25) x.fillRect(wx, wy, 6, 8);
      }
    } else if (layer === 'mid') {
      for (const bx of [80, 560, 1000]) {                       // Building 8 style high-rises
        const w = 230 + R() * 60, h = 300 + R() * 90;
        x.fillStyle = '#6e2a2c'; x.fillRect(bx, g - h, w, h); x.fillStyle = '#5a2224'; for (let yy = g - h; yy < g; yy += 34) x.fillRect(bx, yy, w, 4);
        for (let wy = g - h + 16; wy < g - 40; wy += 34) for (let wx = bx + 14; wx < bx + w - 20; wx += 30) { x.fillStyle = R() < 0.35 ? '#ffd36a' : '#24161f'; x.fillRect(wx, wy, 16, 18); }
        x.fillStyle = '#d9d2c6'; x.font = '56px Anton, Impact'; x.textAlign = 'center'; x.fillText(bx === 560 ? '8' : '', bx + w / 2, g - h + 70);
      }
      x.strokeStyle = '#9a96a8aa'; x.lineWidth = 2;                // chain-link fence
      for (let i = 0; i < TW; i += 16) { x.beginPath(); x.moveTo(i, g - 70); x.lineTo(i + 35, g); x.stroke(); x.beginPath(); x.moveTo(i + 35, g - 70); x.lineTo(i, g); x.stroke(); }
      x.fillStyle = '#77738a'; for (let i = 0; i < TW; i += 200) x.fillRect(i, g - 76, 6, 76); x.fillRect(0, g - 76, TW, 4);
      x.fillStyle = '#3a3546'; for (const lx of [330, 1230]) { x.fillRect(lx, g - 250, 8, 250); x.fillRect(lx, g - 250, 50, 7); }
    } else {
      x.fillStyle = '#5d5967'; x.fillRect(0, g, TW, hgt); x.fillStyle = '#8b8698'; x.fillRect(0, g, TW, 9);
      x.strokeStyle = '#4b4756'; x.lineWidth = 3; for (let i = 0; i < TW; i += 100) { x.beginPath(); x.moveTo(i, g + 9); x.lineTo(i - 30, g + hgt); x.stroke(); }
      x.fillStyle = '#4b4756'; for (let i = 0; i < 18; i++) x.fillRect(R() * TW, g + 20 + R() * (hgt - 30), 20 + R() * 30, 2);
    }
  }
  return TILES[key] = { c, top, hgt };
}
function drawLayer(theme, layer, par, alpha) {
  const t = tile(theme, layer), off = ((G.dist * par) % TW + TW) % TW;
  ctx.globalAlpha = alpha;
  for (let x0 = -off; x0 < VW; x0 += TW) ctx.drawImage(t.c, x0, t.top, TW, t.hgt);
  ctx.globalAlpha = 1;
}
function sky(theme, alpha) {
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(0, 0, 0, GY);
  if (theme === 'day') { g.addColorStop(0, '#4fa8e8'); g.addColorStop(1, '#bfe6ff'); } else { g.addColorStop(0, '#120826'); g.addColorStop(1, '#4a1d5e'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, GY);
  if (theme === 'day') { ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(VW * 0.8, GY * 0.22, 44, 0, 7); ctx.fill(); }
  else { ctx.fillStyle = '#f4f0dc'; ctx.beginPath(); ctx.arc(VW * 0.8, GY * 0.2, 36, 0, 7); ctx.fill(); ctx.fillStyle = '#120826'; ctx.beginPath(); ctx.arc(VW * 0.8 + 14, GY * 0.2 - 8, 32, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}

/* ---------------- game state ---------------- */
const G = { state: 'title', mode: 'endless', dist: 0, speed: 0, cash: 0, bank: 0, t: 0, time: 60, hearts: 3, revives: 0,
  night: false, zone: 0, zoneT: 1, py: 0, vy: 0, air: false, dbl: false, slideT: 0, slamSlide: false, flipT: 0, inv: 0,
  shield: false, magnetT: 0, kicksT: 0, obs: [], bills: [], pows: [], parts: [], nextAt: 0, phase: 0, deadT: 0, shake: 0, firstPlane: false };
const RUN_H = 140, SLIDE_H = 62;

function startRun(mode) {
  audio(); if (AC && AC.state === 'suspended') AC.resume();
  Object.assign(G, { mode, dist: 0, cash: 0, bank: 0, t: 0, time: 60, hearts: 3, revives: 0, py: 0, vy: 0, air: false, dbl: false, slideT: 0, slamSlide: false, flipT: 0, inv: 1.2,
    shield: false, magnetT: 0, kicksT: 0, obs: [], bills: [], pows: [], parts: [], nextAt: 700, deadT: 0, shake: 0, firstPlane: false });
  G.night = mode === 'dark'; G.zone = G.night ? 1 : 0; G.zoneT = 1;
  if (owns('cd_shield')) G.shield = true;
  if (headOn && (mode === 'endless' || mode === 'dark') && ZS() && ZS().use('cd_boost')) { G.dist = 500 * 50; G.nextAt = G.dist + 700; G.mile = 1; G.kicksT = 4; if (mode === 'endless') { G.zone = 0; } setTimeout(() => banner('HEAD START<small>500m + FRESH KICKS</small>'), 2000); }
  headOn = headOn && stock('cd_boost') > 0; headBtn();
  G.speed = mode === 'time' ? 560 : mode === 'dark' ? 600 : 430;
  SAVE.mode = mode; persist(); showOv(null); hud(true); countdown(() => { G.state = 'run'; talk('gpt', mode === 'dark' ? "You're dreaming again, Perci. Run anyway." : mode === 'high' ? 'Cash Dash. Grab everything. Three hearts.' : mode === 'time' ? 'Sixty seconds. Statistically, you should not be running.' : 'Statistically, you should not be running.'); });
  if (!musicOn && AC) { musicOn = true; nextBeat = AC.currentTime + 0.05; }
}
function countdown(done) {
  G.state = 'count'; let n = 3; const el = $('cd'); el.classList.add('on'); el.textContent = n; SFX.beep();
  const iv = setInterval(() => { n--; if (n > 0) { el.textContent = n; SFX.beep(); } else { clearInterval(iv); el.textContent = 'GO!'; SFX.go(); setTimeout(() => el.classList.remove('on'), 400); done(); } }, 600);
}

/* ---------------- spawning ---------------- */
const meters = () => G.dist / 50;
function theme() { return G.night ? 'night' : 'day'; }
function addObs(type, x) {
  const n = G.night, d = { type, x, y0: 0, vx: 0, seen: false, hit: false };
  if (type === 'low') Object.assign(d, n ? [{ k: 'hydrant', w: 40, h: 56 }, { k: 'trash', w: 54, h: 68 }, { k: 'cart', w: 70, h: 58 }][Math.random() * 3 | 0] : [{ k: 'bale', w: 72, h: 56 }, { k: 'cone', w: 38, h: 52 }, { k: 'mailbox', w: 42, h: 72 }][Math.random() * 3 | 0]);
  if (type === 'tall') Object.assign(d, n ? { k: 'tires', w: 64, h: 172 } : { k: 'stack', w: 76, h: 172 });
  if (type === 'over') Object.assign(d, (n || Math.random() < 0.5) ? { k: 'plane', w: 74, h: 40, y0: 80, vx: 150 } : (Math.random() < 0.5 ? { k: 'geese', w: 96, h: 40, y0: 82, vx: 90 } : { k: 'sign', w: 110, h: 44, y0: 80 }));
  G.obs.push(d); return d;
}
function addBills(x, pattern, over) {
  const n = G.mode === 'high' ? 10 : 6, lucky = 0.04 + lvl('luck') * 0.05;
  for (let i = 0; i < n; i++) {
    let y = 34;
    if (pattern === 'arc') { const u = i / (n - 1); y = 60 + 130 * Math.sin(u * Math.PI); }
    if (pattern === 'high') y = 150;
    if (pattern === 'low') y = 22;
    G.bills.push({ x: x + i * 46 - (pattern === 'arc' ? (n - 1) * 23 - (over ? over.w / 2 : 0) : 0), y, v: Math.random() < lucky ? 5 : 1, got: false, pull: false });
  }
}
function spawn() {
  const m = meters(), sp = G.speed;
  while (G.nextAt < G.dist + VW + 300) {
    const x = G.nextAt; let gap = sp * rnd(0.85, 1.6) * (1 - Math.min(0.25, m / 5000));
    const r = Math.random(), early = m < 40 && G.mode === 'endless';
    let type = early ? 'low' : r < 0.5 ? 'low' : r < 0.72 ? 'over' : 'tall';
    if (G.mode === 'dark' && r < 0.7 && !early) type = r < 0.42 ? 'over' : 'low';
    const o = addObs(type, x);
    if (type === 'over' && o.k === 'plane' && !G.firstPlane && G.mode !== 'high') { G.firstPlane = true; o.warn = true; }
    // bills
    const cashP = G.mode === 'high' ? 1 : 0.6;
    if (Math.random() < cashP) {
      if (type === 'low') addBills(x + o.w / 2, 'arc', null);
      else if (type === 'over') addBills(x - 60, 'low');
      else addBills(x + o.w + gap * 0.4, 'low');
    }
    if (G.mode === 'high' && Math.random() < 0.7) addBills(x + gap * 0.5, Math.random() < 0.5 ? 'high' : 'low');
    // combo: something right after (needs quick follow-up)
    if (m > 150 && type === 'low' && Math.random() < 0.25) { const o2 = addObs('over', x + o.w + sp * 0.62); gap = Math.max(gap, o2.x - x + sp * 0.9); }
    // power-ups
    const anyOn = G.shield || G.magnetT > 0 || G.kicksT > 0 || G.pows.length;
    if (m > 40 && !anyOn && Math.random() < (G.mode === 'high' ? 0.12 : 0.08)) {
      const k = G.mode === 'dark' ? (Math.random() < 0.5 ? 'shield' : 'kicks') : ['shield', 'magnet', 'kicks'][Math.random() * 3 | 0];
      G.pows.push({ k, x: x + gap * 0.5, y: 110 });
    }
    G.nextAt = x + Math.max(360, gap + o.w);
  }
}

/* ---------------- input ---------------- */
function jump() {
  if (G.state !== 'run') return;
  if (!G.air) { G.vy = 1020; G.air = true; G.dbl = false; G.slideT = 0; SFX.jump(); dust(4); }
  else if (!G.dbl) { G.vy = 900; G.dbl = true; G.flipT = 0.42; SFX.dbl(); dust(6, true); }
}
function slide() {
  if (G.state !== 'run') return;
  if (G.air) { G.vy = -1700; G.slamSlide = true; }
  else { if (G.slideT <= 0) SFX.slide(); G.slideT = 0.72; }
}
let ty0 = 0, tx0 = 0, swiped = false;
cv.addEventListener('touchstart', e => { e.preventDefault(); audio(); const t = e.changedTouches[0]; ty0 = t.clientY; tx0 = t.clientX; swiped = false; jump(); }, { passive: false });
cv.addEventListener('touchmove', e => { e.preventDefault(); const t = e.changedTouches[0]; if (!swiped && t.clientY - ty0 > 34 && Math.abs(t.clientY - ty0) > Math.abs(t.clientX - tx0)) { swiped = true; slide(); } }, { passive: false });
cv.addEventListener('mousedown', () => { audio(); jump(); });
const sb = $('slideB'); sb.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); slide(); }, { passive: false }); sb.addEventListener('mousedown', e => { e.stopPropagation(); slide(); });
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); audio(); if (G.state === 'run') jump(); }
  if (['ArrowDown', 'KeyS'].includes(e.code)) { e.preventDefault(); slide(); }
  if (['KeyP', 'Escape'].includes(e.code)) { if (G.state === 'run') pause(); else if (G.state === 'paused') resume(); }
});

/* ---------------- update ---------------- */
function collide(o) {
  const ph = (G.slideT > 0 && !G.air) ? SLIDE_H : RUN_H, m = 7;
  const px0 = G.dist - 17, px1 = G.dist + 17;
  return px1 > o.x + m && px0 < o.x + o.w - m && G.py + ph > o.y0 + m && G.py < o.y0 + o.h - m;
}
function update(dt) {
  G.t += dt;
  const m0 = meters();
  // speed
  const base = G.mode === 'time' ? 560 + G.t * 9 : G.mode === 'dark' ? 600 + m0 * 0.5 : 430 + m0 * 0.42;
  G.speed = Math.min(G.mode === 'dark' ? 1150 : 1080, base) * (G.kicksT > 0 ? 1.55 : 1);
  G.dist += G.speed * dt; G.phase = (G.phase + dt * (1.6 + G.speed / 500)) % 1;
  // timers
  if (G.mode === 'time') { G.time -= dt; if (G.time <= 0) { G.time = 0; return endRun('TIME!'); } }
  G.inv = Math.max(0, G.inv - dt); G.magnetT = Math.max(0, G.magnetT - dt); G.flipT = Math.max(0, G.flipT - dt);
  if (G.kicksT > 0) { G.kicksT -= dt; if (G.kicksT <= 0) { G.kicksT = 0; G.inv = Math.max(G.inv, 1); } }
  // physics
  if (G.air) { G.vy -= 3000 * dt; G.py += G.vy * dt; if (G.py <= 0) { G.py = 0; G.vy = 0; G.air = false; dust(5); if (G.slamSlide) { G.slamSlide = false; G.slideT = 0.72; SFX.slide(); } } }
  if (G.slideT > 0) G.slideT -= dt;
  // zones (endless: dream every 600m)
  if (G.mode === 'endless') { const z = Math.floor(m0 / 600) % 2; if (z !== G.zone) { G.zone = z; G.night = z === 1; G.zoneT = 0; SFX.zone();
      banner(G.night ? 'DREAM ZONE<small>CHICAGO, 1987 · BUILDING 8</small>' : 'WAKE UP<small>SMALL TOWN, NEBRASKA</small>'); talk('gpt', G.night ? "You're dreaming again, Perci." : 'Wake up. Nebraska misses you.'); } }
  G.zoneT = Math.min(1, G.zoneT + dt / 1.2);
  spawn();
  // obstacles
  for (const o of G.obs) {
    if (o.vx) o.x -= o.vx * dt;
    if (o.warn && !o.warned && o.x - G.dist < VW * 0.8) { o.warned = true; talk('bp', 'BROKE-pilot incoming! SLIDE under it.'); hint('SWIPE DOWN or hit SLIDE'); }
    if (!o.hit && collide(o)) {
      if (G.kicksT > 0 || G.inv > 0) { if (G.kicksT > 0) { o.hit = true; o.fly = 1; SFX.smash(); burst(o.x + o.w / 2, o.y0 + o.h / 2, '#ffd60a', 10); G.shake = 0.15; } }
      else if (G.shield) { G.shield = false; o.hit = true; o.fly = 1; G.inv = 0.9; SFX.shield(); burst(o.x + o.w / 2, o.y0 + o.h / 2, '#00e6ff', 16); talk('gpt', 'Shield used. You owe me.'); }
      else { o.hit = true; return crash(o); }
    }
    if (o.fly) { o.fly += dt; }
  }
  G.obs = G.obs.filter(o => o.x + o.w > G.dist - PX - 200 && (!o.fly || o.fly < 1.8));
  // bills
  const mag = G.magnetT > 0 || G.kicksT > 0;
  for (const b of G.bills) {
    if (b.got) continue;
    const dx = b.x - G.dist, dy = b.y - (G.py + 70);
    if (mag && Math.abs(dx) < 320 && dx > -60) b.pull = true;
    if (b.pull) { const d = Math.hypot(dx, dy) || 1, s = 900 * dt; b.x -= dx / d * Math.min(d, s) - G.speed * dt * 0; b.y -= dy / d * Math.min(d, s); }
    const ph = (G.slideT > 0 && !G.air) ? SLIDE_H : RUN_H;
    if (Math.abs(b.x - G.dist) < 30 && b.y > G.py - 10 && b.y < G.py + ph + 10) {
      b.got = true; const val = b.v * (owns('cd_double') ? 2 : 1); G.cash += val; b.v > 1 ? SFX.big() : SFX.cash(); floatTx(b.x, b.y + 20, '+$' + val, '#7dff6a');
    }
  }
  G.bills = G.bills.filter(b => !b.got && b.x > G.dist - PX - 100);
  // power-ups
  for (const p of G.pows) {
    if (Math.abs(p.x - G.dist) < 40 && Math.abs(p.y - (G.py + 70)) < 90) {
      p.got = true; SFX.power();
      if (p.k === 'shield') { G.shield = true; talk('gpt', "I've got you. One time."); }
      if (p.k === 'magnet') { G.magnetT = (UPG[0].base + lvl('algo') * UPG[0].per) * powMul(); talk('gpt', 'The Algorithm is on your side. For now.'); }
      if (p.k === 'kicks') { G.kicksT = (UPG[1].base + lvl('kicks') * UPG[1].per) * powMul(); talk('perci', 'FRESH KICKS. Watch this.'); G.shake = 0.1; }
    }
  }
  G.pows = G.pows.filter(p => !p.got && p.x > G.dist - PX - 100);
  // dust while running
  if (!G.air && G.slideT <= 0 && Math.random() < dt * 10) dust(1);
  if (G.slideT > 0 && !G.air && Math.random() < dt * 30) dust(1);
  // milestones
  const mm = Math.floor(meters() / 500);
  if (mm > (G.mile | 0)) { G.mile = mm; if (G.mode !== 'high') banner(fmt(mm * 500) + 'm<small>' + ['ON CRUTCHES.', 'STILL GOING.', "DOCTOR SAID REST.", 'LEGEND.'][Math.min(3, mm - 1)] + '</small>'); }
  for (const p of G.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= (p.g || 0) * dt; p.life -= dt; }
  G.parts = G.parts.filter(p => p.life > 0);
  G.shake = Math.max(0, G.shake - dt);
}
function crash(o) {
  SFX.hit(); G.shake = 0.35; burst(G.dist, G.py + 60, '#ffffff', 14);
  if (G.mode === 'time') { G.time = Math.max(0, G.time - 3); G.inv = 1.4; floatTx(G.dist, G.py + 160, '-3s', '#ff5a6a'); talk('bp', 'F. Three seconds off.'); o.fly = 1; return; }
  if (G.mode === 'high') { G.hearts--; o.fly = 1; if (G.hearts > 0) { G.inv = 1.4; floatTx(G.dist, G.py + 160, '-1 ♥', '#ff5a6a'); talk('perci', G.hearts === 1 ? 'Last heart. Lock in.' : 'Ow. My other leg.'); return; } }
  G.state = 'dead'; G.deadT = 0; G.vy = 600; G.air = true; hud(true);
  talk('bp', ['F. See me after class.', 'Grounded. Literally.', 'That was a fail.'][Math.random() * 3 | 0]);
  setTimeout(() => { if (G.state !== 'dead') return; if ((G.mode === 'endless' && G.revives < 1) || ((G.mode === 'endless' || G.mode === 'dark') && stock('cd_revive') > 0)) offerRevive(); else endRun('WIPED OUT'); }, 900);
}

/* ---------------- revive / end ---------------- */
let revIv = null;
const today = () => new Date().toDateString();
const freeRevive = () => store.get('zev_cd_free', '') !== today();
const reviveCost = () => freeRevive() ? 0 : 150;
function offerRevive() {
  const cost = reviveCost(), can = SAVE.cash + G.cash >= cost;
  const cashOk = G.mode === 'endless' && G.revives < 1;
  $('bRevive').style.display = cashOk ? '' : 'none';
  $('bRevive').textContent = cost === 0 ? 'REVIVE: FREE TODAY' : can ? 'REVIVE: $' + cost : 'NEED $' + cost; $('bRevive').disabled = !can;
  const tk = stock('cd_revive'); $('bToken').style.display = tk > 0 ? '' : 'none'; $('bToken').textContent = 'USE REVIVE TOKEN (' + tk + ' LEFT)';
  showOv('sRevive'); let n = 5; $('revT').textContent = n;
  clearInterval(revIv); revIv = setInterval(() => { n--; $('revT').textContent = n; if (n <= 0) { clearInterval(revIv); endRun('WIPED OUT'); } }, 1000);
}
function revive(token) {
  clearInterval(revIv);
  if (token) { if (!(ZS() && ZS().use('cd_revive'))) return; }
  else { const cost = reviveCost(); if (cost === 0) store.set('zev_cd_free', today());
  if (G.cash >= cost) G.cash -= cost; else { SAVE.cash -= cost - G.cash; G.cash = 0; persist(); } }
  G.revives++; G.obs = G.obs.filter(o => o.x > G.dist + 700); G.py = 0; G.vy = 0; G.air = false; G.inv = 2; G.shield = true;
  showOv(null); talk('gpt', 'Rebooted. Shield on the house.'); countdown(() => { G.state = 'run'; });
}
function score() { return G.mode === 'high' ? G.cash : Math.floor(meters()); }
function endRun(title) {
  clearInterval(revIv); if (G.state === 'over') return; G.state = 'over'; hud(false);
  const sc = score(), md = MODES[G.mode], prev = SAVE.best[G.mode] | 0, nb = sc > prev;
  if (nb) SAVE.best[G.mode] = sc;
  SAVE.cash += G.cash; persist(); clearSnap();
  $('oTitle').textContent = nb && sc > 0 ? 'NEW BEST!' : title;
  $('oDist').textContent = md.unit === '$' ? '$' + fmt(sc) : fmt(sc) + 'm';
  $('oScore').textContent = md.name; $('oCash').textContent = '+$' + fmt(G.cash);
  $('oBest').textContent = md.unit === '$' ? '$' + fmt(SAVE.best[G.mode] | 0) : fmt(SAVE.best[G.mode] | 0) + 'm';
  offerPost(sc); showOv('sOver'); menuStats();
}
function quitRun() { clearInterval(revIv); SAVE.cash += G.cash; G.cash = 0; persist(); clearSnap(); G.state = 'title'; hud(false); showOv('sTitle'); menuStats(); }

/* ---------------- pause + the 5-minute rule ---------------- */
const AWAY_MS = 300000; let awayAt = 0;
function pause() { if (G.state !== 'run' && G.state !== 'count') return; G.state = 'paused'; $('pDist').textContent = G.mode === 'high' ? '$' + fmt(G.cash) : fmt(meters()) + 'm'; $('pCash').textContent = '$' + fmt(G.cash); showOv('sPause'); hud(true); }
function resume() { showOv(null); countdown(() => { G.state = 'run'; }); }
function snap() {
  if (!['run', 'paused', 'count'].includes(G.state)) return;
  store.set('zev_cd_run', JSON.stringify({ t: Date.now(), mode: G.mode, dist: G.dist, cash: G.cash, time: G.time, hearts: G.hearts, revives: G.revives, night: G.night, zone: G.zone, mile: G.mile | 0, shield: G.shield, tt: G.t }));
}
function clearSnap() { store.set('zev_cd_run', ''); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (['run', 'count', 'paused'].includes(G.state)) { if (G.state !== 'paused') pause(); awayAt = Date.now(); snap(); } return; }
  if (!awayAt) return; const away = Date.now() - awayAt; awayAt = 0;
  if (away >= AWAY_MS && G.state === 'paused') { quitRun(); talk('gpt', 'You were gone over 5 minutes, so that run reset. Your cash is banked.'); }
});
addEventListener('pagehide', snap);
function restoreSnap() {
  let s = null; try { s = JSON.parse(store.get('zev_cd_run', '') || 'null'); } catch (e) {}
  if (!s || !MODES[s.mode]) return false;
  if (Date.now() - s.t >= AWAY_MS) { SAVE.cash += s.cash | 0; persist(); clearSnap(); return false; }
  Object.assign(G, { mode: s.mode, dist: s.dist, cash: s.cash, time: s.time, hearts: s.hearts, revives: s.revives, night: s.night, zone: s.zone, mile: s.mile, shield: s.shield, t: s.tt,
    py: 0, vy: 0, air: false, slideT: 0, inv: 1.5, magnetT: 0, kicksT: 0, obs: [], bills: [], pows: [], parts: [], nextAt: s.dist + 600, zoneT: 1 });
  G.state = 'run'; pause(); talk('gpt', 'Welcome back. Your run is right where you left it.'); return true;
}

/* ---------------- fx ---------------- */
function dust(n, ring) { for (let i = 0; i < n; i++) G.parts.push({ x: G.dist - 14 + rnd(-6, 6), y: G.py + 4, vx: -G.speed * 0.3 + rnd(-60, 60) + (ring ? rnd(-120, 120) : 0), vy: rnd(20, 90), g: 120, life: rnd(0.3, 0.6), c: G.night ? '#8b8698' : '#d8b182', r: rnd(4, 9) }); }
function burst(x, y, c, n) { for (let i = 0; i < n; i++) G.parts.push({ x, y, vx: rnd(-300, 300), vy: rnd(-100, 400), g: 900, life: rnd(0.4, 0.9), c, r: rnd(3, 7) }); }
function floatTx(x, y, t, c) { G.parts.push({ x, y, vx: 0, vy: 90, life: 0.8, tx: t, c }); }
let talkT = null;
function talk(who, txt) { $('talkImg').src = who === 'gpt' ? IMG.gpt.src : who === 'bp' ? IMG.bp.src : '../perci-game/assets/perci_tok.png'; $('talkTx').textContent = txt; $('talk').classList.add('on'); clearTimeout(talkT); talkT = setTimeout(() => $('talk').classList.remove('on'), 2600); }
let banT = null;
function banner(html) { $('banner').innerHTML = html; $('banner').classList.add('on'); clearTimeout(banT); banT = setTimeout(() => $('banner').classList.remove('on'), 1800); }
let hintT = null;
function hint(t) { $('hint').textContent = t; $('hint').style.opacity = 1; clearTimeout(hintT); hintT = setTimeout(() => $('hint').style.opacity = 0, 2200); }

/* ---------------- drawing: Perci on crutches ---------------- */
function limb(x, y, a, L) { return [x - Math.sin(a) * L, y + Math.cos(a) * L]; }
function line(x0, y0, x1, y1, w, c) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
function crutch(sx, sy, a, L, dark) {
  const [bx, by] = limb(sx, sy, a, L), [gx, gy] = limb(sx, sy, a, L * 0.42);
  const nx = Math.cos(a) * 5, ny = Math.sin(a) * 5;
  line(sx + nx, sy + ny, bx + nx * 0.3, by, 4, dark ? '#7c8592' : '#c7ced8'); line(sx - nx, sy - ny, bx - nx * 0.3, by, 4, dark ? '#7c8592' : '#c7ced8');
  line(sx - nx * 1.6, sy - ny * 1.6, sx + nx * 1.6, sy + ny * 1.6, 7, '#2a2a33');
  line(gx - nx * 1.2, gy - ny * 1.2, gx + nx * 1.2, gy + ny * 1.2, 5, '#2a2a33');
  line(bx, by, ...limb(bx, by, a, -8), 7, '#1b1b22');
  return [gx, gy];
}
function drawPerci(x, feetY) {
  const J = jacket(), dead = G.state === 'dead' || G.state === 'over';
  const sliding = G.slideT > 0 && !G.air && !dead, t = G.phase * Math.PI * 2, run = !G.air && !sliding && !dead;
  ctx.save(); ctx.translate(x, feetY);
  // shadow
  ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(0, -feetY + GY + 2, 34 - Math.min(20, G.py / 10), 7, 0, 0, 7); ctx.fill();
  if (G.inv > 0 && G.kicksT <= 0 && !dead && Math.floor(G.t * 14) % 2) ctx.globalAlpha = 0.45;
  if (dead) { ctx.rotate(-Math.min(1.5, G.deadT * 3)); }
  if (sliding) { ctx.translate(-6, 0); ctx.rotate(-1.18); ctx.translate(0, 18); }
  if (G.flipT > 0) { ctx.translate(0, -70); ctx.rotate(-(1 - G.flipT / 0.42) * Math.PI * 2); ctx.translate(0, 70); }
  const bob = run ? -Math.abs(Math.sin(t)) * 8 : 0, lean = run ? 0.14 : G.air ? 0.05 : 0;
  const hip = [0, -64 + bob], sh = [hip[0] + Math.sin(lean) * 46, hip[1] - 46];
  const ca = run ? Math.sin(t + Math.PI) * 0.5 : G.air ? 0.65 : sliding ? -0.2 : 0.3;
  // back crutch + arm
  crutch(sh[0] - 3, sh[1] + 8, ca + 0.08, 104, true);
  // cast leg (left, broken): bent back, held off the ground
  const kc = limb(hip[0] - 4, hip[1], 0.55, 30), fc = limb(kc[0], kc[1], 1.75, 30);
  line(hip[0] - 4, hip[1], kc[0], kc[1], 15, '#2b3550');
  line(kc[0], kc[1], fc[0], fc[1], 17, '#f3f1ea'); line(kc[0], kc[1], fc[0], fc[1], 13, '#ffffff');
  ctx.fillStyle = '#6b4226'; ctx.beginPath(); ctx.arc(fc[0] - 3, fc[1] + 2, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#c9c4bb'; ctx.font = 'bold 9px Poppins'; ctx.save(); ctx.translate((kc[0] + fc[0]) / 2, (kc[1] + fc[1]) / 2); ctx.rotate(Math.atan2(fc[1] - kc[1], fc[0] - kc[0])); ctx.fillText('GPT', -8, 3); ctx.restore();
  // good leg (right)
  const la = run ? -Math.sin(t) * 0.62 : G.air ? -0.5 : sliding ? -1.25 : 0, kb = run ? Math.max(0, Math.sin(t)) * 0.9 + 0.05 : G.air ? 0.9 : 0.1;
  const k1 = limb(hip[0] + 3, hip[1], la, 31), f1 = limb(k1[0], k1[1], la + kb, 31);
  line(hip[0] + 3, hip[1], k1[0], k1[1], 15, '#2f3b5c'); line(k1[0], k1[1], f1[0], f1[1], 13, '#2f3b5c');
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(f1[0] + 7, f1[1] + 3, 14, 7, 0, 0, 7); ctx.fill(); ctx.stroke();
  line(f1[0] - 2, f1[1] + 3, f1[0] + 14, f1[1] + 3, 3, '#d62a35');
  // torso: track jacket
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean);
  ctx.fillStyle = '#2b3550'; ctx.fillRect(-15, -4, 30, 12);
  ctx.fillStyle = J.c; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(-17, -50, 34, 50, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -48, 4, 46);
  ctx.strokeStyle = '#e8b923'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(2, -48, 11, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.restore();
  // front crutch + arm
  const grip = crutch(sh[0] + 4, sh[1] + 8, ca - 0.06, 104, false);
  line(sh[0] + 2, sh[1] + 4, grip[0], grip[1], 12, J.c); line(sh[0] + 4, sh[1] + 4, grip[0] + 1, grip[1] - 2, 3, J.s);
  ctx.fillStyle = '#6b4226'; ctx.beginPath(); ctx.arc(grip[0], grip[1], 6, 0, 7); ctx.fill();
  // head
  const hd = IMG.head; if (hd.complete && hd.naturalWidth) { const hw = 64, hh = hw * hd.naturalHeight / hd.naturalWidth; ctx.drawImage(hd, sh[0] - hw / 2 + 6, sh[1] - hh + 10, hw, hh); }
  else { ctx.fillStyle = '#6b4226'; ctx.beginPath(); ctx.arc(sh[0] + 6, sh[1] - 22, 22, 0, 7); ctx.fill(); }
  ctx.restore();
  // power auras
  if (G.shield && !dead) { ctx.strokeStyle = '#00e6ff'; ctx.globalAlpha = 0.55 + 0.25 * Math.sin(G.t * 8); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, feetY - 70 + (sliding ? 40 : 0), 62, sliding ? 44 : 86, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  if (G.kicksT > 0) { for (let i = 0; i < 5; i++) line(x - 40 - i * 22, feetY - 20 - i * 24 + Math.sin(G.t * 30 + i) * 4, x - 90 - i * 30, feetY - 20 - i * 24, 4, i % 2 ? '#ffd60a' : '#ff7b00'); }
  if (G.magnetT > 0) { ctx.strokeStyle = '#ff5ac8'; ctx.globalAlpha = 0.35; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, feetY - 70, 120 + 20 * Math.sin(G.t * 6), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
}

/* ---------------- drawing: world things ---------------- */
function rr(x, y, w, h, r, fill, stroke) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); } }
function drawObs(o) {
  const sx = PX + (o.x - G.dist), by = GY - o.y0;
  ctx.save();
  if (o.fly) { ctx.translate(sx + o.w / 2, by - o.h / 2); ctx.rotate(o.fly * 9); ctx.translate(o.fly * 500, -o.fly * 400 + o.fly * o.fly * 500); ctx.translate(-(sx + o.w / 2), -(by - o.h / 2)); ctx.globalAlpha = Math.max(0, 1 - o.fly / 1.8); }
  const k = o.k;
  if (k === 'bale' || k === 'stack') {
    const n = k === 'stack' ? 3 : 1, bh = o.h / n;
    for (let i = 0; i < n; i++) { const y = by - bh * (i + 1); rr(sx, y, o.w, bh - 2, 8, '#e3b649', '#8a6514'); ctx.fillStyle = '#c99a2e'; for (let j = 6; j < o.w - 4; j += 9) ctx.fillRect(sx + j, y + 5, 3, bh - 12); ctx.fillStyle = '#7a3f12'; ctx.fillRect(sx + o.w * 0.28, y, 4, bh - 2); ctx.fillRect(sx + o.w * 0.68, y, 4, bh - 2); }
  } else if (k === 'cone') {
    ctx.fillStyle = '#ff7b00'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx + o.w / 2, by - o.h); ctx.lineTo(sx + o.w, by - 6); ctx.lineTo(sx, by - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(sx + 10, by - 30, o.w - 20, 7); rr(sx - 6, by - 8, o.w + 12, 8, 2, '#ff7b00', '#111');
  } else if (k === 'mailbox') {
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(sx + o.w / 2 - 4, by - 40, 8, 40); rr(sx, by - o.h, o.w, 34, 14, '#2f6fd6', '#111'); ctx.fillStyle = '#d62a35'; ctx.fillRect(sx + o.w - 6, by - o.h - 14, 5, 22);
  } else if (k === 'hydrant') {
    rr(sx + 6, by - o.h + 10, o.w - 12, o.h - 10, 8, '#d62a35', '#111'); rr(sx, by - o.h + 26, o.w, 12, 5, '#b51f2a', '#111'); rr(sx + 10, by - o.h, o.w - 20, 14, 6, '#e8e8e8', '#111');
  } else if (k === 'trash') {
    rr(sx + 4, by - o.h + 10, o.w - 8, o.h - 10, 5, '#8d93a1', '#111'); ctx.fillStyle = '#6f7583'; for (let j = 10; j < o.w - 8; j += 10) ctx.fillRect(sx + j, by - o.h + 16, 3, o.h - 22);
    rr(sx, by - o.h, o.w, 12, 5, '#a4aab6', '#111');
  } else if (k === 'cart') {
    ctx.strokeStyle = '#c9ced8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, by - o.h); ctx.lineTo(sx + 10, by - 14); ctx.lineTo(sx + o.w - 4, by - 14); ctx.lineTo(sx + o.w, by - o.h + 8); ctx.closePath(); ctx.stroke();
    for (let j = 8; j < o.w; j += 9) line(sx + j, by - o.h + 4, sx + j + 2, by - 16, 1.5, '#c9ced8');
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sx + 16, by - 5, 5, 0, 7); ctx.arc(sx + o.w - 12, by - 5, 5, 0, 7); ctx.fill();
  } else if (k === 'tires') {
    for (let i = 0; i < 5; i++) { const y = by - (i + 1) * (o.h / 5); rr(sx, y, o.w, o.h / 5 - 2, 14, '#1d1d24', '#000'); ctx.fillStyle = '#34343f'; ctx.fillRect(sx + 8, y + 10, o.w - 16, 4); }
  } else if (k === 'plane') {
    const bob = Math.sin(G.t * 6 + o.x) * 5, y = by - o.h + bob;
    for (let i = 1; i < 5; i++) line(sx + o.w + i * 16, y + 22, sx + o.w + i * 16 + 10, y + 22, 3, '#ffa53388');
    ctx.fillStyle = '#f4f2ee'; ctx.strokeStyle = '#ff8a00'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx, y + 20); ctx.lineTo(sx + o.w, y); ctx.lineTo(sx + o.w - 16, y + 22); ctx.lineTo(sx + o.w, y + o.h); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9c4bb'; ctx.beginPath(); ctx.moveTo(sx, y + 20); ctx.lineTo(sx + o.w - 16, y + 22); ctx.lineTo(sx + o.w, y + o.h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d62a35'; ctx.font = '20px Anton, Impact'; ctx.fillText('F', sx + o.w * 0.5, y + 19);
  } else if (k === 'geese') {
    for (let i = 0; i < 3; i++) {
      const gx = sx + i * 32, gy = by - o.h + 14 + (i % 2) * 10 + Math.sin(G.t * 8 + i) * 3, f = Math.sin(G.t * 16 + i * 2) * 9;
      ctx.fillStyle = '#f4f4f0'; ctx.beginPath(); ctx.ellipse(gx + 14, gy, 13, 7, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx + 6, gy); ctx.lineTo(gx - 6, gy - 5); ctx.stroke(); ctx.fillStyle = '#ff9d00'; ctx.fillRect(gx - 12, gy - 6, 6, 3);
      ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(gx + 10, gy); ctx.lineTo(gx + 18, gy - 10 - f); ctx.lineTo(gx + 22, gy); ctx.fill();
    }
  } else if (k === 'sign') {
    line(sx + 6, by - o.h, sx + 6, GY, 5, '#555'); line(sx + o.w - 6, by - o.h, sx + o.w - 6, GY, 5, '#555');
    rr(sx, by - o.h, o.w, o.h, 6, '#ff8a00', '#111'); ctx.fillStyle = '#111'; ctx.font = '22px Anton, Impact'; ctx.textAlign = 'center'; ctx.fillText('DETOUR', sx + o.w / 2, by - o.h / 2 + 8); ctx.textAlign = 'left';
  }
  ctx.restore();
  if (o.warn && !o.passed && o.x - G.dist > VW - PX - 20) { ctx.fillStyle = '#ff3b5c'; ctx.font = '34px Anton, Impact'; ctx.textAlign = 'right'; ctx.fillText('!', VW - 14, GY - o.y0 - 6); ctx.textAlign = 'left'; }
}
function drawBill(b) {
  const sx = PX + (b.x - G.dist), y = GY - b.y, s = Math.abs(Math.cos(G.t * 4 + b.x * 0.01)) * 0.7 + 0.3;
  ctx.save(); ctx.translate(sx, y); ctx.scale(s, 1);
  rr(-17, -9, 34, 18, 4, b.v > 1 ? '#ffd60a' : '#58c96a', '#14521f'); ctx.fillStyle = b.v > 1 ? '#7a5a00' : '#14521f'; ctx.font = '13px Anton, Impact'; ctx.textAlign = 'center'; ctx.fillText(b.v > 1 ? '$5' : '$', 0, 5);
  ctx.restore();
}
function drawPow(p) {
  const sx = PX + (p.x - G.dist), y = GY - p.y + Math.sin(G.t * 4) * 6, c = { shield: '#00e6ff', magnet: '#ff5ac8', kicks: '#ffd60a' }[p.k];
  ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(sx, y, 34 + 4 * Math.sin(G.t * 8), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#14121a'; ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(sx, y, 25, 0, 7); ctx.fill(); ctx.stroke();
  if (p.k === 'shield' && IMG.gpt.complete) { ctx.save(); ctx.beginPath(); ctx.arc(sx, y, 22, 0, 7); ctx.clip(); ctx.drawImage(IMG.gpt, sx - 22, y - 22, 44, 44); ctx.restore(); }
  if (p.k === 'magnet') { ctx.strokeStyle = '#ff5ac8'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(sx, y - 2, 11, Math.PI, 0, true); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(sx - 15, y - 4, 8, 7); ctx.fillRect(sx + 7, y - 4, 8, 7); }
  if (p.k === 'kicks') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(sx, y + 3, 15, 8, 0, 0, 7); ctx.fill(); ctx.fillRect(sx - 14, y - 9, 12, 12); line(sx - 10, y + 4, sx + 12, y + 4, 3, '#d62a35'); }
  ctx.restore();
}

/* ---------------- render ---------------- */
function render() {
  ctx.setTransform(DPR * K, 0, 0, DPR * K, 0, 0);
  let sx = 0, sy = 0; if (G.shake > 0) { sx = rnd(-8, 8) * G.shake * 3; sy = rnd(-8, 8) * G.shake * 3; ctx.translate(sx, sy); }
  const cur = theme(), prev = cur === 'day' ? 'night' : 'day', a = G.zoneT;
  if (a < 1) { sky(prev, 1); drawLayer(prev, 'far', 0.15, 1); drawLayer(prev, 'mid', 0.45, 1); drawLayer(prev, 'ground', 1, 1); }
  sky(cur, a); drawLayer(cur, 'far', 0.15, a); drawLayer(cur, 'mid', 0.45, a); drawLayer(cur, 'ground', 1, a);
  if (a < 1) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = Math.max(0, 0.8 - a * 1.6); ctx.fillRect(-20, -20, VW + 40, H / K + 40); ctx.globalAlpha = 1; }
  for (const b of G.bills) drawBill(b);
  for (const p of G.pows) drawPow(p);
  for (const o of G.obs) drawObs(o);
  if (G.state !== 'title') drawPerci(PX, GY - G.py);
  for (const p of G.parts) {
    const x = PX + (p.x - G.dist), y = GY - p.y;
    if (p.tx) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.c; ctx.font = '22px Anton, Impact'; ctx.textAlign = 'center'; ctx.fillText(p.tx, x, y); ctx.textAlign = 'left'; }
    else { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(x, y, p.r, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  if (G.night) { const v = ctx.createRadialGradient(VW / 2, GY * 0.6, GY * 0.3, VW / 2, GY * 0.6, VW); v.addColorStop(0, '#0000'); v.addColorStop(1, '#3a0d5a55'); ctx.fillStyle = v; ctx.fillRect(-20, -20, VW + 40, H / K + 40); }
}

/* ---------------- HUD ---------------- */
let hudOn = false, lastH = '';
function hud(on) { hudOn = on; $('hud').classList.toggle('on', on); $('slideB').classList.toggle('on', on && 'ontouchstart' in window); if (!on) $('powers').innerHTML = ''; }
function hudTick() {
  if (!hudOn) return;
  const md = MODES[G.mode];
  const d = G.mode === 'high' ? '♥'.repeat(Math.max(0, G.hearts)) + '♡'.repeat(Math.max(0, 3 - G.hearts)) : fmt(meters()) + 'm';
  const sub = G.mode === 'time' ? G.time.toFixed(1) + 's' : md.name;
  const best = SAVE.best[G.mode] | 0;
  const h = d + '|' + sub + '|' + G.cash + '|' + best;
  if (h !== lastH) { lastH = h; $('distH').firstChild.nodeValue = d; $('modeH').textContent = sub; $('cashH').firstChild.nodeValue = '$' + fmt(G.cash); $('bestH').textContent = 'BEST ' + (md.unit === '$' ? '$' + fmt(best) : fmt(best) + 'm'); }
  const pw = []; if (G.shield) pw.push(['🛡️ SHIELD', 1]); if (G.magnetT > 0) pw.push(['🧲 ALGORITHM', Math.min(1, G.magnetT / ((UPG[0].base + lvl('algo') * UPG[0].per) * powMul()))]); if (G.kicksT > 0) pw.push(['👟 KICKS', Math.min(1, G.kicksT / ((UPG[1].base + lvl('kicks') * UPG[1].per) * powMul()))]);
  const ph = pw.map(p => '<div>' + p[0] + '<i><b style="width:' + Math.round(p[1] * 100) + '%"></b></i></div>').join('');
  if ($('powers').innerHTML !== ph) $('powers').innerHTML = ph;
}

/* ---------------- loop ---------------- */
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!W) resize();
  if (G.state === 'run') update(dt);
  else if (G.state === 'dead') { G.deadT += dt; G.vy -= 2400 * dt; G.py = Math.max(0, G.py + G.vy * dt); for (const p of G.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= (p.g || 0) * dt; p.life -= dt; } G.parts = G.parts.filter(p => p.life > 0); G.shake = Math.max(0, G.shake - dt); }
  else if (G.state === 'title') { G.dist += 120 * dt; G.t += dt; G.phase = (G.phase + dt * 1.6) % 1; }
  render(); hudTick(); try { musicTick(); } catch (e) {}
}

/* ---------------- menus ---------------- */
let backTo = 'sTitle';
function showOv(id) { document.querySelectorAll('.ov').forEach(o => o.classList.toggle('on', o.id === id)); }
function menuStats() {
  const md = MODES[SAVE.mode] || MODES.endless, b = SAVE.best[SAVE.mode] | 0;
  $('tBest').textContent = md.unit === '$' ? '$' + fmt(b) : fmt(b) + 'm'; $('tCash').textContent = '$' + fmt(SAVE.cash); $('tMode').textContent = md.name;
}
function modesScreen() {
  $('mList').innerHTML = '';
  for (const [id, m] of Object.entries(MODES)) {
    const b = SAVE.best[id] | 0, el = document.createElement('div'); el.className = 'mode' + (id === SAVE.mode ? ' on' : '');
    el.innerHTML = '<div class="ic"></div><div class="t"><b></b><small></small></div><div class="bs"></div>';
    el.querySelector('.ic').textContent = m.ic; el.querySelector('b').textContent = m.name; el.querySelector('small').textContent = m.desc;
    el.querySelector('.bs').textContent = b ? 'BEST ' + (m.unit === '$' ? '$' + fmt(b) : fmt(b) + 'm') : 'NEW';
    el.onclick = () => startRun(id); $('mList').appendChild(el);
  }
  showOv('sModes');
}
function shopScreen(from) {
  backTo = from || 'sTitle'; $('sCash').textContent = '$' + fmt(SAVE.cash); $('uList').innerHTML = ''; $('oList').innerHTML = '';
  for (const u of UPG) {
    const L = lvl(u.id), cost = UPG_COST[L], el = document.createElement('div'); el.className = 'up';
    el.innerHTML = '<div class="t"><b></b><br><small></small><div class="pips">' + [0, 1, 2, 3, 4].map(i => '<i class="' + (i < L ? 'on' : '') + '"></i>').join('') + '</div></div>';
    el.querySelector('b').textContent = u.name; el.querySelector('small').textContent = u.desc + ' (' + (u.base + L * u.per) + u.unit + (L < 5 ? ' → ' + (u.base + (L + 1) * u.per) + u.unit : '') + ')';
    const btn = document.createElement('button'); btn.className = 'btn sm'; btn.textContent = L >= 5 ? 'MAX' : '$' + fmt(cost); btn.disabled = L >= 5 || SAVE.cash < cost;
    btn.onclick = () => { SAVE.cash -= cost; SAVE.upg[u.id] = L + 1; persist(); SFX.power(); shopScreen(backTo); };
    el.appendChild(btn); $('uList').appendChild(el);
  }
  for (const j of JACKETS) {
    const own = SAVE.jackets.includes(j.id), el = document.createElement('div'); el.className = 'up';
    el.innerHTML = '<div class="t"><span class="sw"></span><b></b></div>'; el.querySelector('.sw').style.background = j.c; el.querySelector('b').textContent = j.name;
    const btn = document.createElement('button'); btn.className = 'btn sm' + (SAVE.jacket === j.id ? '' : ' alt');
    btn.textContent = SAVE.jacket === j.id ? 'WEARING' : own ? 'WEAR' : '$' + fmt(j.cost); btn.disabled = !own && SAVE.cash < j.cost;
    btn.onclick = () => { if (!own) { SAVE.cash -= j.cost; SAVE.jackets.push(j.id); SFX.power(); } SAVE.jacket = j.id; persist(); shopScreen(backTo); };
    el.appendChild(btn); $('oList').appendChild(el);
  }
  showOv('sShop');
}

/* ---------------- leaderboard ---------------- */
const LB = { url: 'https://gfxtobocpqagikouxqmp.supabase.co', key: 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev', table: 'perci_arcade_scores', game: 'crutch' };
const BAD = /(FUCK|SHIT|BITCH|CUNT|NIGG|FAG|DICK|PUSSY|WHORE|SLUT|RAPE|NAZI|KKK|ASS)/;
const cleanName = s => { s = String(s || '').toUpperCase().replace(/[^A-Z0-9 _.-]/g, '').trim(); return s.length >= 2 && s.length <= 14 && !BAD.test(s.replace(/[^A-Z]/g, '')) ? s : ''; };
let pending = null;
function localBoard() { try { return JSON.parse(store.get('zev_cd_lb', '[]')); } catch (e) { return []; } }
function offerPost(sc) { pending = sc > 0 ? { mode: MODES[G.mode].lb, score: Math.min(100000, Math.round(sc)) } : null; $('post').style.display = pending ? '' : 'none'; $('postMsg').textContent = ''; $('bPost').disabled = false; $('nameIn').value = store.get('ps_name', ''); }
async function postScore() {
  if (!pending) return; const name = cleanName($('nameIn').value);
  if (!name) { $('postMsg').textContent = 'Pick a name: 2-14 letters or numbers, keep it clean.'; return; }
  const row = { name, game: LB.game, mode: pending.mode, score: pending.score }; pending = null; $('bPost').disabled = true; store.set('ps_name', name);
  const all = localBoard(); all.push(row); all.sort((a, b) => b.score - a.score); store.set('zev_cd_lb', JSON.stringify(all.slice(0, 200)));
  $('postMsg').textContent = 'Posting...';
  let st = 0; try { const r = await fetch(LB.url + '/rest/v1/' + LB.table, { method: 'POST', headers: { apikey: LB.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) }); st = r.status; if (r.ok) { $('postMsg').textContent = 'Posted to the public leaderboard!'; return; } } catch (e) {}
  $('postMsg').textContent = 'Saved on this device. ' + (st === 400 ? 'The public board for Crutch Dash opens soon.' : st ? 'The server said no (error ' + st + ').' : "Couldn't reach the server.");
}
let boardReq = 0;
async function openBoard(mode) {
  const req = ++boardReq; mode = mode || MODES[SAVE.mode].lb; showOv('sBoard'); $('tabs').innerHTML = '';
  for (const [id, m] of Object.entries(MODES)) { const b = document.createElement('button'); b.className = 'btn sm' + (m.lb === mode ? '' : ' alt'); b.textContent = m.name; b.onclick = () => openBoard(m.lb); $('tabs').appendChild(b); }
  const unit = Object.values(MODES).find(m => m.lb === mode).unit;
  const draw = (rows, note) => { if (req !== boardReq) return; $('rows').innerHTML = ''; rows.slice(0, 20).forEach((r, i) => { const tr = document.createElement('tr'); for (const v of [i + 1, r.name, unit === '$' ? '$' + fmt(r.score) : fmt(r.score) + 'm']) { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); } $('rows').appendChild(tr); }); $('boardNote').textContent = rows.length ? note : 'No scores yet. Be the first! ' + note; };
  draw([], 'Loading...');
  try { const r = await fetch(LB.url + '/rest/v1/' + LB.table + '?select=name,score&game=eq.' + LB.game + '&mode=eq.' + mode + '&order=score.desc,created_at.asc&limit=20', { headers: { apikey: LB.key } }); if (!r.ok) throw 0; const rows = await r.json(); if (rows.length) return draw(rows, 'Public leaderboard.'); } catch (e) {}
  draw(localBoard().filter(r => r.mode === mode), 'Scores on this device.');
}
async function share() {
  const md = MODES[G.mode], sc = score();
  const text = 'I ' + (md.unit === '$' ? 'grabbed $' + fmt(sc) : 'dashed ' + fmt(sc) + 'm') + ' on crutches in Perci Shorti: Crutch Dash (' + md.name + '). Beat me 👇';
  const url = 'https://zevsocialconnect.com/perci-crutch/';
  try { if (navigator.share) { await navigator.share({ title: 'Crutch Dash', text, url }); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(text + ' ' + url); $('bShare').textContent = 'COPIED!'; setTimeout(() => $('bShare').textContent = 'SHARE MY SCORE', 1500); } catch (e) {}
}

/* ---------------- wire up ---------------- */
$('bPlay').onclick = () => startRun(SAVE.mode in MODES ? SAVE.mode : 'endless');
$('bModes').onclick = modesScreen;
$('bShop').onclick = () => shopScreen('sTitle');
$('bStore').onclick = () => ZS() && ZS().open();
$('bAcct').onclick = () => ZS() && ZS().account();
function headBtn() { const n = stock('cd_boost'), b = $('bHead'); b.style.display = n > 0 ? '' : 'none'; b.textContent = 'HEAD START: ' + (headOn ? 'ON' : 'OFF') + ' (' + n + ' LEFT)'; b.className = 'btn' + (headOn ? '' : ' alt'); }
$('bHead').onclick = () => { headOn = !headOn; headBtn(); };
if (ZS()) ZS().init({ game: 'crutch', title: 'CRUTCH DASH STORE', onChange: () => { headBtn(); menuStats(); }, onGrant: (id, qty) => { if (id === 'cd_cash') { SAVE.cash += qty; persist(); menuStats(); } }, items: [
  { id: 'cd_shield', icon: '🛡️', name: 'GPT SHIELD START', desc: 'Every run starts with a ChatGPT shield already on. Yours forever.', coins: 1500, usd: '2.99', once: true },
  { id: 'cd_double', icon: '💵', name: 'DOUBLE CASH', desc: 'Every bill you grab is worth double, in every mode. Yours forever.', coins: 2500, usd: '4.99', once: true },
  { id: 'cd_power', icon: '⚡', name: 'POWER UP+', desc: 'The Algorithm and Fresh Kicks last 50% longer. Yours forever.', coins: 1800, usd: '3.49', once: true },
  { id: 'cd_revive', icon: '💖', name: 'REVIVE TOKENS x3', desc: 'Keep a run going after a crash, as many times as you have tokens (Endless and Dream Run).', coins: 400, usd: '0.99', qty: 3 },
  { id: 'cd_boost', icon: '🚀', name: 'HEAD START x3', desc: 'Start a run at 500m with Fresh Kicks on. Turn it on from the main menu.', coins: 500, usd: '0.99', qty: 3 },
  { id: 'cd_cash', icon: '💰', name: '10,000 RUN CASH', desc: 'Cash for upgrades and jackets right now. Stays in Crutch Dash.', coins: 600, usd: '1.49', qty: 10000, chips: true }
] });
headBtn();
$('bBoard').onclick = () => openBoard();
$('bHow').onclick = () => showOv('sHow');
$('bBack').onclick = () => { location.href = '../games/'; };
$('bSnd').onclick = $('bSnd2').onclick = () => { audio(); setSnd(!SAVE.snd); };
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { showOv(backTo === 'sOver' ? 'sOver' : 'sTitle'); backTo = 'sTitle'; menuStats(); });
$('pauseB').onclick = e => { e.stopPropagation(); pause(); };
$('bResume').onclick = resume;
$('bQuit').onclick = quitRun;
$('bRevive').onclick = () => revive(false);
$('bToken').onclick = () => revive(true);
$('bGiveUp').onclick = () => endRun('WIPED OUT');
$('bAgain').onclick = () => startRun(G.mode);
$('bShare').onclick = share;
$('bPost').onclick = postScore;
$('bOverShop').onclick = () => shopScreen('sOver');
$('bOverMenu').onclick = () => { showOv('sTitle'); menuStats(); };
setSnd(SAVE.snd); resize(); menuStats();
if (!restoreSnap()) showOv('sTitle');
window.CD = G;   // handy for testing in the console
requestAnimationFrame(loop);
})();
