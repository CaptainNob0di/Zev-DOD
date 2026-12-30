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
  endless: { name: 'ENDLESS', ic: '🏃🏾', lb: 'endless', unit: 'm', desc: 'The full road trip: Nebraska, the 1987 Chicago dream, tornado alley, Chicago rooftops, a winter whiteout and a glitching dream. New world every 600m. One revive per run.' },
  time:    { name: '60-SECOND RUSH', ic: '⏱️', lb: 'time', unit: 'm', desc: 'How far in 60 seconds? Five worlds flash by. Crashing costs you 3 seconds instead of ending the run.' },
  dark:    { name: 'DREAM RUN', ic: '🌃', lb: 'dark', unit: 'm', desc: 'The dream, all night: Building 8, the rooftops, then the dream starts glitching. Faster, one hit and you wake up.' },
  daddy:   { name: 'DADDY TIME', ic: '🧸', lb: 'twist', unit: 'm', desc: "Perci's house, then the backyard. Jump and slide over Revi, Tunka and every toy they left out. 3 hearts of patience." },
  online:  { name: 'ONLINE RACE', ic: '🌐', lb: null, unit: 'm', desc: 'Race other players live on the same road. Up to 6 runners, one life each. Farthest wins (+$100).' },
  high:    { name: 'CASH DASH', ic: '💵', lb: 'high', unit: '$', desc: 'Bills everywhere: Nebraska, the rooftops, the whiteout, tornado alley. Three hearts. Score is the cash you grab. Bonus cash goes to your bank.' }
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
for (const [k, src] of [['k1', 'kid1.png'], ['k2', 'kid2.png'], ['head', 'perci_head.png'], ['gpt', '../perci-game/assets/chatgpt.png'], ['bp', '../perci-game/assets/brokepilot.png']]) { const i = new Image(); i.src = src; IMG[k] = i; }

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
    if (G.scene === 'glitch' && n % 2 === 0) tone([523, 659, 784, 1046][(n / 2) % 4], 0.07, 'square', 0.025, null, t0);
    if (G.night && n % 4 === 2) tone(BASS.night[Math.floor(n / 4) % 8] * 8, 0.09, 'triangle', 0.03, null, t0);
    nextBeat += spb; beatN++;
  }
}
function setSnd(on) { SAVE.snd = on; persist(); if (master) master.gain.value = on ? 0.5 : 0; $('bSnd').textContent = $('bSnd2').textContent = 'SOUND: ' + (on ? 'ON' : 'OFF'); }

/* ---------------- layout ---------------- */
let W = 0, H = 0, DPR = 1, K = 1, VW = 0, GY = 0, PX = 0;
function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(W > 900 ? 1.5 : 2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  K = Math.min(H / 820, W / 520); K = clamp(K, 0.5, 1.6);
  VW = W / K; GY = (H * (W < H ? 0.70 : 0.78)) / K; PX = Math.max(70, VW * 0.17);
  TILES = {};
}
addEventListener('resize', resize);

/* ---------------- background: pre-rendered parallax layers + live light and weather ----------------
   Nebraska at golden hour (sunset sky, farm, cornfield, dirt road) and the 1987 Chicago dream at night
   (rain, Building 8, the L tracks, neon, wet street). Layers are painted once per screen size and scrolled. */
let TILES = {};
const TW = 1600;
const LAYERS = [['far', 0.08], ['mid', 0.28], ['near', 0.6], ['ground', 1]];
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function shade(hex, amt) {   // lighten (amt > 0) or darken (amt < 0) a #rrggbb color
  const n = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(c + (amt > 0 ? (255 - c) * amt : c * amt))));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
function mk(w, h, top = 0) {
  const D = Math.min(DPR, 1.5), c = document.createElement('canvas'); c.width = Math.ceil(w * K * D); c.height = Math.ceil(h * K * D);
  const x = c.getContext('2d'); x.setTransform(K * D, 0, 0, K * D, 0, -top * K * D); return [c, x];
}
function vgrad(x, y0, y1, stops) { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
function blob(x, cx, cy, r, c0, c1) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
function cloud(x, cx, cy, s, R, night) {
  for (let j = 0; j < 7; j++) {
    const px = cx + (j - 3) * 26 * s + R() * 10, py = cy - Math.sin(j / 6 * Math.PI) * 22 * s + R() * 6, r = (24 + R() * 16) * s;
    const g = x.createLinearGradient(0, py - r, 0, py + r);
    if (night) { g.addColorStop(0, '#3a2350'); g.addColorStop(1, '#140a22'); } else { g.addColorStop(0, '#fff3e8'); g.addColorStop(0.55, '#f7c3b0'); g.addColorStop(1, '#c98597'); }
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
}
function skyArt(theme) {
  const key = 'sky' + theme; if (TILES[key]) return TILES[key];
  const w = VW + 4, h = GY + 4, [c, x] = mk(w, h), R = seeded(theme === 'day' ? 3 : 5);
  if (theme === 'house') houseSky(x, w, h);
  else if (SKY[theme]) SKY[theme](x, w, h, R);
  else if (theme === 'day') {
    x.fillStyle = vgrad(x, 0, h, [[0, '#2a4f9e'], [0.42, '#7b78c0'], [0.72, '#f09a7c'], [1, '#ffcf80']]); x.fillRect(0, 0, w, h);
    const sx = w * 0.74, sy = h - 120;
    blob(x, sx, sy, 420, 'rgba(255,230,170,0.55)', 'rgba(255,200,120,0)');
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.07; x.fillStyle = '#fff4d0';
    for (let i = 0; i < 9; i++) { const a = -Math.PI + 0.25 + i * 0.32; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a - 0.05) * 1400, sy + Math.sin(a - 0.05) * 1400); x.lineTo(sx + Math.cos(a + 0.05) * 1400, sy + Math.sin(a + 0.05) * 1400); x.fill(); }
    x.restore();
    blob(x, sx, sy, 58, '#fffbe8', '#ffd98a'); blob(x, sx, sy, 90, 'rgba(255,250,220,0.5)', 'rgba(255,240,200,0)');
    for (let i = 0; i < 7; i++) cloud(x, R() * w, h * (0.12 + R() * 0.38), 0.7 + R() * 0.9, R, false);
  } else {
    x.fillStyle = vgrad(x, 0, h, [[0, '#05030d'], [0.5, '#1c0b33'], [0.85, '#4a1747'], [1, '#86305e']]); x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { x.globalAlpha = 0.3 + R() * 0.7; x.fillStyle = '#ffffff'; x.fillRect(R() * w, R() * h * 0.55, 1.6, 1.6); } x.globalAlpha = 1;
    const mx = w * 0.8, my = h * 0.2; blob(x, mx, my, 140, 'rgba(220,200,255,0.35)', 'rgba(200,180,255,0)'); blob(x, mx, my, 34, '#f6f0ff', '#cbbfe0');
    x.fillStyle = 'rgba(150,130,170,0.35)'; for (const [a, b, r] of [[-10, -6, 7], [8, 6, 5], [-4, 12, 4]]) { x.beginPath(); x.arc(mx + a, my + b, r, 0, 7); x.fill(); }
    for (let i = 0; i < 6; i++) cloud(x, R() * w, h * (0.1 + R() * 0.45), 0.9 + R() * 1.1, R, true);
  }
  return TILES[key] = { c, w, h, th: theme };
}
function tile(theme, layer) {
  const key = theme + layer; if (TILES[key]) return TILES[key];
  const isG = layer === 'ground', top = isG ? GY : 0, hgt = isG ? (H / K - GY + 4) : GY + 2;
  const [c, x] = mk(TW, hgt, top), R = seeded({ far: 7, mid: 11, near: 13, ground: 17 }[layer] + (SEED[theme] ?? 50)), g = GY;
  const day = theme === 'day';
  if (theme === 'house') { houseTile(x, layer, g, hgt, R); return TILES[key] = { c, top, hgt, th: theme }; }
  if (TL[theme]) { TL[theme](x, layer, g, hgt, R); x.textAlign = 'left'; return TILES[key] = { c, top, hgt, th: theme }; }
  if (layer === 'far') {
    if (day) {
      for (const [col, base, amp] of [['#a58cc0', 150, 40], ['#8f7aa8', 95, 30]]) {
        x.fillStyle = col; x.beginPath(); x.moveTo(0, g); for (let i = 0; i <= TW; i += 20) x.lineTo(i, g - base - amp * Math.sin(i / 260 + base) - 12 * Math.sin(i / 73)); x.lineTo(TW, g); x.fill();
      }
      x.fillStyle = '#7d6c96'; const ex = 1050; for (let i = 0; i < 4; i++) x.fillRect(ex + i * 22, g - 230, 18, 170); x.fillRect(ex + 90, g - 280, 30, 220);
      for (let i = 0; i < TW; i += 18) { x.fillStyle = '#6f5f88'; x.beginPath(); x.arc(i + R() * 8, g - 70 - R() * 14, 14 + R() * 10, 0, 7); x.fill(); }
      x.fillStyle = vgrad(x, g - 200, g, [[0, 'rgba(255,200,150,0)'], [1, 'rgba(255,190,140,0.5)']]); x.fillRect(0, g - 200, TW, 200);
    } else {
      for (let i = 0; i < TW; i += 60 + R() * 50) {
        const w = 50 + R() * 70, h = 140 + R() * 220; x.fillStyle = '#1d1133'; x.fillRect(i, g - h, w, h);
        for (let wy = g - h + 10; wy < g - 20; wy += 14) for (let wx = i + 6; wx < i + w - 6; wx += 11) if (R() < 0.22) { x.fillStyle = R() < 0.8 ? 'rgba(255,214,110,0.55)' : 'rgba(120,210,255,0.5)'; x.fillRect(wx, wy, 5, 7); }
      }
      const sx = 1100; x.fillStyle = '#160c28'; x.fillRect(sx, g - 430, 70, 430); x.fillRect(sx + 10, g - 470, 50, 40); x.fillRect(sx + 18, g - 540, 4, 70); x.fillRect(sx + 48, g - 540, 4, 70);
      x.fillStyle = '#ff2a4a'; x.beginPath(); x.arc(sx + 20, g - 542, 3, 0, 7); x.arc(sx + 50, g - 542, 3, 0, 7); x.fill();
      for (let wy = g - 420; wy < g - 20; wy += 14) for (let wx = sx + 6; wx < sx + 64; wx += 10) if (R() < 0.3) { x.fillStyle = 'rgba(255,214,110,0.5)'; x.fillRect(wx, wy, 4, 6); }
      x.fillStyle = vgrad(x, g - 220, g, [[0, 'rgba(120,40,110,0)'], [1, 'rgba(160,50,120,0.55)']]); x.fillRect(0, g - 220, TW, 220);
    }
  } else if (layer === 'mid') {
    if (day) {
      for (let i = 0; i < TW; i += 70 + R() * 90) {   // tree line
        const h = 70 + R() * 60, r = 30 + R() * 22, tx = i;
        x.fillStyle = '#3a2a1e'; x.fillRect(tx - 4, g - h + r * 0.5, 8, h - r * 0.5);
        for (let k = 0; k < 4; k++) { const cx = tx + (R() - 0.5) * r, cy = g - h + (R() - 0.5) * r * 0.6, rr = r * (0.6 + R() * 0.4); const gr = x.createRadialGradient(cx + rr * 0.35, cy - rr * 0.3, rr * 0.1, cx, cy, rr); gr.addColorStop(0, '#8ab04a'); gr.addColorStop(0.6, '#4b7a2e'); gr.addColorStop(1, '#2c4a22'); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill(); }
      }
      // red barn + silo
      const bx = 180, bw = 230, bh = 130;
      x.fillStyle = vgrad(x, g - bh, g, [[0, '#b8322f'], [1, '#7a1c1e']]); x.fillRect(bx, g - bh, bw, bh);
      x.fillStyle = '#5a1716'; x.beginPath(); x.moveTo(bx - 14, g - bh); x.lineTo(bx + 30, g - bh - 60); x.lineTo(bx + bw / 2, g - bh - 82); x.lineTo(bx + bw - 30, g - bh - 60); x.lineTo(bx + bw + 14, g - bh); x.fill();
      x.strokeStyle = '#f4efe4'; x.lineWidth = 5; x.strokeRect(bx + bw / 2 - 36, g - 92, 72, 92); x.beginPath(); x.moveTo(bx + bw / 2 - 36, g - 92); x.lineTo(bx + bw / 2 + 36, g); x.moveTo(bx + bw / 2 + 36, g - 92); x.lineTo(bx + bw / 2 - 36, g); x.stroke();
      x.fillStyle = '#f4efe4'; x.fillRect(bx + bw / 2 - 16, g - bh - 50, 32, 26);
      const sx2 = bx + bw + 30; x.fillStyle = vgrad(x, 0, 0, [[0, '#ccc']]); const sg = x.createLinearGradient(sx2, 0, sx2 + 56, 0); sg.addColorStop(0, '#8e959c'); sg.addColorStop(0.4, '#d7dde2'); sg.addColorStop(1, '#6f767d'); x.fillStyle = sg; x.fillRect(sx2, g - 210, 56, 210);
      x.beginPath(); x.arc(sx2 + 28, g - 210, 28, Math.PI, 0); x.fill(); x.strokeStyle = 'rgba(0,0,0,0.2)'; x.lineWidth = 2; for (let y = g - 190; y < g; y += 22) { x.beginPath(); x.moveTo(sx2, y); x.lineTo(sx2 + 56, y); x.stroke(); }
      // farmhouse
      const hx = 820; x.fillStyle = vgrad(x, g - 100, g, [[0, '#f4ead8'], [1, '#c9bba2']]); x.fillRect(hx, g - 100, 170, 100);
      x.fillStyle = '#4a4552'; x.beginPath(); x.moveTo(hx - 12, g - 100); x.lineTo(hx + 85, g - 160); x.lineTo(hx + 182, g - 100); x.fill();
      for (const wx of [hx + 22, hx + 120]) { blob(x, wx + 14, g - 62, 40, 'rgba(255,210,120,0.45)', 'rgba(255,210,120,0)'); x.fillStyle = '#ffd98a'; x.fillRect(wx, g - 76, 28, 28); x.strokeStyle = '#6a5a48'; x.lineWidth = 3; x.strokeRect(wx, g - 76, 28, 28); }
      x.fillStyle = '#6a5a48'; x.fillRect(hx + 72, g - 56, 26, 56);
      // water tower
      const wx2 = 1360; x.strokeStyle = '#7e8a99'; x.lineWidth = 6; for (const d of [-36, -12, 12, 36]) { x.beginPath(); x.moveTo(wx2 + d * 0.6, g - 230); x.lineTo(wx2 + d, g); x.stroke(); }
      const tg = x.createLinearGradient(wx2 - 70, 0, wx2 + 70, 0); tg.addColorStop(0, '#a9b4c0'); tg.addColorStop(0.45, '#eef3f7'); tg.addColorStop(1, '#8a96a3'); x.fillStyle = tg; x.beginPath(); x.ellipse(wx2, g - 258, 70, 44, 0, 0, 7); x.fill();
      x.fillStyle = '#8a96a3'; x.beginPath(); x.moveTo(wx2 - 46, g - 292); x.lineTo(wx2, g - 324); x.lineTo(wx2 + 46, g - 292); x.fill();
      x.fillStyle = '#3a4a5c'; x.font = '19px Anton, Impact'; x.textAlign = 'center'; x.fillText('SMALL TOWN', wx2, g - 251);
      // power line
      x.fillStyle = '#4a3624'; for (const px of [60, 660, 1260]) { x.fillRect(px, g - 250, 9, 250); x.fillRect(px - 26, g - 240, 62, 6); }
      x.strokeStyle = 'rgba(30,20,20,0.6)'; x.lineWidth = 1.6; for (const dy of [-238, -226]) { x.beginPath(); x.moveTo(-60, g + dy + 10); for (const px of [60, 660, 1260, 1860]) x.quadraticCurveTo(px - 300, g + dy + 40, px + 4, g + dy); x.stroke(); }
      x.fillStyle = vgrad(x, g - 340, g, [[0, 'rgba(255,190,140,0.18)'], [1, 'rgba(255,190,140,0.05)']]); x.fillRect(0, g - 340, TW, 340);
    } else {
      for (const bx of [60, 640, 1180]) {   // Building 8 high-rises
        const w = 260 + R() * 50, h = 330 + R() * 80;
        const bg = x.createLinearGradient(bx, 0, bx + w, 0); bg.addColorStop(0, '#4a1c20'); bg.addColorStop(0.5, '#6a2a2c'); bg.addColorStop(1, '#3a1418'); x.fillStyle = bg; x.fillRect(bx, g - h, w, h);
        x.fillStyle = 'rgba(0,0,0,0.25)'; for (let yy = g - h; yy < g; yy += 32) x.fillRect(bx, yy, w, 3);
        for (let wy = g - h + 14; wy < g - 44; wy += 32) for (let wx = bx + 14; wx < bx + w - 22; wx += 28) {
          const r = R(); x.fillStyle = r < 0.28 ? '#ffd36a' : r < 0.36 ? '#7fc8ff' : '#1a0d16'; x.fillRect(wx, wy, 15, 17);
          if (r < 0.36) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(wx + 7, wy, 1.5, 17); }
        }
        x.fillStyle = '#2a1a22'; x.fillRect(bx + w * 0.6, g - h - 30, 40, 30); x.fillRect(bx + w * 0.6 + 6, g - h - 36, 28, 6);
        if (bx === 640) { x.fillStyle = '#e8e0d0'; x.font = '62px Anton, Impact'; x.textAlign = 'center'; x.fillText('8', bx + w / 2, g - h + 72); }
      }
      // neon billboard
      const nx = 470; x.fillStyle = '#120818'; x.fillRect(nx, g - 330, 150, 66); x.strokeStyle = '#ff3cc8'; x.lineWidth = 4; x.strokeRect(nx + 4, g - 326, 142, 58);
      x.fillStyle = '#00e6ff'; x.font = '34px Anton, Impact'; x.textAlign = 'center'; x.fillText('ZEV DOD', nx + 75, g - 284); x.fillStyle = '#3a2a3a'; x.fillRect(nx + 70, g - 264, 8, 264);
      // the L: elevated tracks
      const ty = g - 200; x.fillStyle = '#231d2c'; x.fillRect(0, ty, TW, 26); x.fillStyle = '#3a3246'; x.fillRect(0, ty, TW, 5);
      x.strokeStyle = '#2f283a'; x.lineWidth = 3; for (let i = 0; i < TW; i += 24) { x.beginPath(); x.moveTo(i, ty + 5); x.lineTo(i + 24, ty + 26); x.moveTo(i + 24, ty + 5); x.lineTo(i, ty + 26); x.stroke(); }
      x.fillStyle = '#1f1a27'; for (let i = 100; i < TW; i += 260) { x.fillRect(i, ty + 26, 16, 200 - 26); x.fillRect(i - 10, ty + 26, 36, 8); }
      x.fillStyle = vgrad(x, g - 420, g, [[0, 'rgba(90,30,110,0.1)'], [1, 'rgba(140,50,140,0.32)']]); x.fillRect(0, g - 420, TW, 420);
    }
  } else if (layer === 'near') {
    if (day) {
      for (let i = 0; i < TW; i += 7) {   // cornfield
        const h = 92 + R() * 34, sx = i + R() * 4, lean = (R() - 0.5) * 6;
        x.strokeStyle = vgrad(x, g - h, g, [[0, '#9cc85a'], [0.5, '#5e9a34'], [1, '#2f5a1e']]); x.lineWidth = 4; x.beginPath(); x.moveTo(sx, g); x.quadraticCurveTo(sx + lean, g - h * 0.5, sx + lean * 1.5, g - h); x.stroke();
        for (let k = 0; k < 3; k++) { const ly = g - h * (0.35 + k * 0.2), d = R() < 0.5 ? 1 : -1; x.strokeStyle = k === 2 ? '#a8d466' : '#6fae3e'; x.lineWidth = 3; x.beginPath(); x.moveTo(sx + lean, ly); x.quadraticCurveTo(sx + d * 16, ly - 12, sx + d * 24, ly + 4); x.stroke(); }
        if (R() < 0.55) { x.fillStyle = '#f0cf5a'; x.fillRect(sx + lean * 1.5 - 1, g - h - 10, 4, 12); }
        if (R() < 0.012) { const fy = g - h - 18; x.strokeStyle = '#4f8a2a'; x.lineWidth = 4; x.beginPath(); x.moveTo(sx, g); x.lineTo(sx, fy); x.stroke(); x.fillStyle = '#ffc928'; for (let a = 0; a < 12; a++) { x.beginPath(); x.ellipse(sx + Math.cos(a / 12 * 7) * 14, fy + Math.sin(a / 12 * 7) * 14, 8, 4, a / 12 * 7, 0, 7); x.fill(); } blob(x, sx, fy, 10, '#6a3a10', '#3a1a08'); }
      }
      x.fillStyle = vgrad(x, g - 60, g, [[0, '#8a5d36'], [1, '#5a3a20']]); for (let i = 30; i < TW; i += 150) x.fillRect(i, g - 58, 10, 58);
      x.fillStyle = '#7a5230'; x.fillRect(0, g - 50, TW, 6); x.fillRect(0, g - 28, TW, 6);
    } else {
      x.fillStyle = vgrad(x, g - 120, g, [[0, '#4a2224'], [1, '#2a1214']]); x.fillRect(0, g - 120, TW, 120);   // low brick wall
      x.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = g - 120; y < g; y += 12) for (let i = (y / 12 % 2) * 14; i < TW; i += 28) x.fillRect(i, y, 2, 12); for (let y = g - 120; y < g; y += 12) x.fillRect(0, y, TW, 2);
      for (let i = 0; i < 5; i++) { const gx = 120 + i * 300 + R() * 80, cols = ['#ff3cc8', '#00e6ff', '#ffd60a', '#7cff6b']; x.font = `${28 + R() * 16}px Anton, Impact`; x.fillStyle = cols[i % 4]; x.globalAlpha = 0.75; x.save(); x.translate(gx, g - 50); x.rotate(-0.12); x.fillText(['PERCI', 'B8', 'ZEV', '87', 'DREAM'][i], 0, 0); x.restore(); x.globalAlpha = 1; }
      for (const lx of [260, 780, 1300]) { x.fillStyle = '#2a2632'; x.fillRect(lx, g - 230, 9, 230); x.fillRect(lx, g - 230, 46, 7); x.fillStyle = '#fff1c0'; x.fillRect(lx + 34, g - 224, 14, 5); }
      x.strokeStyle = 'rgba(160,150,180,0.5)'; x.lineWidth = 1.5; for (let i = 1400; i < TW; i += 14) { x.beginPath(); x.moveTo(i, g - 160); x.lineTo(i + 30, g); x.moveTo(i + 30, g - 160); x.lineTo(i, g); x.stroke(); }
    }
  } else {
    if (day) {
      x.fillStyle = vgrad(x, g, g + hgt, [[0, '#c69560'], [1, '#8a5c34']]); x.fillRect(0, g, TW, hgt);
      x.fillStyle = vgrad(x, g, g + 16, [[0, '#7fb447'], [1, '#4f8a2e']]); x.fillRect(0, g, TW, 14);
      for (let i = 0; i < TW; i += 6) { x.strokeStyle = R() < 0.5 ? '#6fae3e' : '#4f8a2e'; x.lineWidth = 2; x.beginPath(); x.moveTo(i, g + 12); x.lineTo(i + R() * 4 - 2, g + 2 - R() * 8); x.stroke(); }
      x.fillStyle = 'rgba(90,58,30,0.5)'; for (let i = 0; i < TW; i += 70) { x.fillRect(i + R() * 30, g + 36 + R() * 6, 40 + R() * 40, 5); x.fillRect(i + R() * 30, g + 84 + R() * 8, 50, 6); }
      for (let i = 0; i < 80; i++) { x.fillStyle = R() < 0.5 ? '#e0b583' : '#7a5130'; x.beginPath(); x.ellipse(R() * TW, g + 20 + R() * (hgt - 24), 2 + R() * 3, 1.5 + R() * 2, 0, 0, 7); x.fill(); }
    } else {
      x.fillStyle = vgrad(x, g, g + hgt, [[0, '#2e2a38'], [1, '#141219']]); x.fillRect(0, g, TW, hgt);
      x.fillStyle = '#6d6875'; x.fillRect(0, g, TW, 9); x.fillStyle = '#d9b23a'; x.fillRect(0, g + 9, TW, 3);
      for (let i = 0; i < 26; i++) { const px = R() * TW, py = g + 30 + R() * (hgt - 40), w = 40 + R() * 90; x.fillStyle = 'rgba(120,110,160,0.18)'; x.beginPath(); x.ellipse(px, py, w, 6 + R() * 6, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(200,190,255,0.18)'; x.lineWidth = 1.5; x.stroke(); }
      for (let i = 0; i < 30; i++) { const px = R() * TW, c = ['rgba(255,60,200,0.16)', 'rgba(0,230,255,0.14)', 'rgba(255,214,110,0.16)'][i % 3]; x.fillStyle = vgrad(x, g + 12, g + hgt, [[0, c], [1, 'rgba(0,0,0,0)']]); x.fillRect(px, g + 12, 6 + R() * 10, hgt); }
    }
  }
  return TILES[key] = { c, top, hgt, th: theme };
}
function drawLayer(theme, layer, par, alpha) {
  const t = tile(theme, layer), off = ((G.dist * par) % TW + TW) % TW;
  ctx.globalAlpha = alpha;
  for (let x0 = -off; x0 < VW; x0 += TW) ctx.drawImage(t.c, x0, t.top, TW, t.hgt);
  ctx.globalAlpha = 1;
}
function sky(theme, alpha) { const s = skyArt(theme); ctx.globalAlpha = alpha; ctx.drawImage(s.c, -2, -2, s.w, s.h); ctx.globalAlpha = 1; }
function scenery(theme, a) { sky(theme, a); liveSky(theme, a); for (const [l, p] of LAYERS) drawLayer(theme, l, p, a); }

const GLOW = {};
function glow(col) { if (GLOW[col]) return GLOW[col]; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return GLOW[col] = c; }
function vignette(sc) {
  const key = 'vig' + sc; if (TILES[key]) return TILES[key];
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(W / 2)); c.height = Math.max(2, Math.round(H / 2)); const x = c.getContext('2d');
  const gy = GY * K / 2, v = x.createRadialGradient(c.width / 2, gy * 0.62, Math.min(c.width, gy) * 0.35, c.width / 2, gy * 0.62, Math.max(c.width, c.height) * 0.8);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, VIG[sc] || VIG.day); x.fillStyle = v; x.fillRect(0, 0, c.width, c.height);
  return TILES[key] = c;
}
/* live atmosphere: streetlight cones, rain, lightning (night); sun bloom and floating pollen (day) */
const RAIN = [], MOTES = [];
let flashT = 0, nextFlash = 9;
function atmosphere(dt, theme, a) {
  if (a <= 0.02) return;
  ctx.globalAlpha = a;
  if (ATM[theme]) ATM[theme](dt, a);
  else if (theme === 'house') {
    ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow('rgba(255,160,70,0.35)'), VW * 0.55, -GY * 0.2, VW * 0.7, GY * 1.3);
    while (MOTES.length < 36) MOTES.push({ x: Math.random() * VW, y: Math.random() * GY, s: 1 + Math.random() * 2.2, p: Math.random() * 7 });
    ctx.fillStyle = 'rgba(255,230,180,0.45)'; for (const m of MOTES) { m.x -= (14 + G.speed * 0.06) * dt; m.p += dt; m.y += Math.sin(m.p) * 6 * dt; if (m.x < -10) { m.x = VW + 10; m.y = Math.random() * GY; } ctx.beginPath(); ctx.arc(m.x, m.y, m.s, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  } else if (theme === 'night') {
    const off = ((G.dist * 0.6) % TW + TW) % TW;
    ctx.globalCompositeOperation = 'lighter';
    for (let x0 = -off; x0 < VW + TW; x0 += TW) for (const lx of [260, 780, 1300]) {
      const sx = x0 + lx + 41; if (sx < -300 || sx > VW + 300) continue;
      const gr = ctx.createLinearGradient(0, GY - 222, 0, GY + 20); gr.addColorStop(0, 'rgba(255,230,170,0.32)'); gr.addColorStop(1, 'rgba(255,230,170,0.02)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(sx - 6, GY - 220); ctx.lineTo(sx + 6, GY - 220); ctx.lineTo(sx + 110, GY + 10); ctx.lineTo(sx - 110, GY + 10); ctx.fill();
      ctx.drawImage(glow('rgba(255,220,160,0.32)'), sx - 130, GY - 8, 260, 44);
    }
    ctx.globalCompositeOperation = 'source-over';
    while (RAIN.length < 140) RAIN.push({ x: Math.random() * (VW + 200), y: Math.random() * (H / K), l: 14 + Math.random() * 18, v: 900 + Math.random() * 500 });
    const wind = 160 + G.speed * 0.35;
    ctx.strokeStyle = 'rgba(190,200,255,0.35)'; ctx.lineWidth = 1.4; ctx.beginPath();
    for (const r of RAIN) {
      r.y += r.v * dt; r.x -= wind * dt;
      if (r.y > GY + 40 + (r.l % 30) || r.x < -40) { if (r.y > GY && G.state === 'run' && G.parts.length < 260 && Math.random() < 0.5) G.parts.push({ x: G.dist + (r.x - PX), y: 2, vx: rnd(-40, 40), vy: rnd(60, 120), g: 600, life: 0.18, c: 'rgba(200,210,255,0.7)', r: 1.6 }); r.y = -20 - Math.random() * 100; r.x = Math.random() * (VW + 300); }
      ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + wind * 0.02, r.y - r.l);
    }
    ctx.stroke();
    nextFlash -= dt; if (nextFlash <= 0) { flashT = 0.35; nextFlash = 9 + Math.random() * 10; }
    if (flashT > 0) { flashT -= dt; ctx.fillStyle = `rgba(220,210,255,${Math.max(0, flashT) * (Math.random() < 0.7 ? 1.2 : 0.3)})`; ctx.fillRect(-20, -20, VW + 40, H / K + 40); }
  } else {
    const s = skyArt('day'); ctx.globalCompositeOperation = 'lighter';
    const sb = ctx.createRadialGradient(VW * 0.74, GY - 120, 10, VW * 0.74, GY - 120, VW * 0.7); sb.addColorStop(0, 'rgba(255,200,120,0.16)'); sb.addColorStop(1, 'rgba(255,160,90,0)'); ctx.fillStyle = sb; ctx.fillRect(0, 0, VW, H / K);
    while (MOTES.length < 36) MOTES.push({ x: Math.random() * VW, y: Math.random() * GY, s: 1 + Math.random() * 2.2, p: Math.random() * 7 });
    ctx.fillStyle = 'rgba(255,240,190,0.55)';
    for (const m of MOTES) { m.x -= (20 + G.speed * 0.08) * dt; m.p += dt; m.y += Math.sin(m.p) * 8 * dt; if (m.x < -10) { m.x = VW + 10; m.y = Math.random() * GY; } ctx.beginPath(); ctx.arc(m.x, m.y, m.s, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over'; void s;
  }
  ctx.globalAlpha = 1;
}
function foreground(theme, a) {   // blurred stuff right in front of the camera (moves faster than the road)
  const off = ((G.dist * 1.35) % 900 + 900) % 900, bottom = H / K;
  ctx.globalAlpha = a * 0.9;
  for (let x0 = -off; x0 < VW + 900; x0 += 900) {
    if (FG[theme]) FG[theme](x0, bottom);
    else if (theme === 'day') { ctx.fillStyle = '#1e3412'; for (let k = 0; k < 9; k++) { const gx = x0 + k * 34 + 300; ctx.beginPath(); ctx.moveTo(gx - 12, bottom + 4); ctx.quadraticCurveTo(gx - 4, bottom - 60 - (k % 3) * 14, gx + 2, bottom - 70 - (k % 3) * 16); ctx.quadraticCurveTo(gx + 6, bottom - 40, gx + 14, bottom + 4); ctx.fill(); } }
    else if (theme === 'house') { ctx.fillStyle = '#1a1210'; ctx.beginPath(); ctx.arc(x0 + 300, bottom + 10, 70, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.arc(x0 + 260, bottom - 50, 26, 0, 7); ctx.arc(x0 + 340, bottom - 50, 26, 0, 7); ctx.fill(); ctx.fillRect(x0 + 640, bottom - 70, 70, 74); }
    else { ctx.fillStyle = '#0c0a12'; ctx.fillRect(x0 + 520, bottom - 150, 16, 154); ctx.fillRect(x0 + 500, bottom - 150, 56, 10); }
  }
  ctx.globalAlpha = 1;
}


/* ================= MORE WORLDS =================
   Every mode now travels through several scenes. Each scene = sky + 4 parallax tiles (painted once, cached, freed
   when you leave) + live layers (tornado, aurora, the giant ChatGPT face) + weather + foreground.
   Scenes per mode live in PLAY; the menu cycles through them all. */
const SCENES = {
  day:     { night: false, b: 'WAKE UP', s: 'SMALL TOWN, NEBRASKA', who: 'gpt', line: 'Wake up. Nebraska misses you.' },
  night:   { night: true, b: 'DREAM ZONE', s: 'CHICAGO, 1987 · BUILDING 8', who: 'gpt', line: "You're dreaming again, Perci." },
  storm:   { night: false, b: 'TORNADO ALLEY', s: 'NEBRASKA · TAKE COVER', who: 'perci', line: 'Is that a COW?!' },
  rooftop: { night: true, b: 'ROOFTOP RUN', s: 'CHICAGO SKYLINE · LAST LIGHT', who: 'gpt', line: "Don't look down. Statistically, you will." },
  snow:    { night: true, b: 'WHITEOUT', s: 'NEBRASKA WINTER · NORTHERN LIGHTS', who: 'perci', line: 'Crutches on ice. Great idea.' },
  glitch:  { night: true, b: 'THE DREAM IS GLITCHING', s: 'SYSTEM ERROR · LOG OUT?', who: 'gpt', line: "I'm not the bad guy, Perci. Keep running." },
  house:   { night: false, b: "PERCI'S HOUSE", s: "THE BOYS' ROOM", who: 'k1', line: 'Daddy! Come play!' },
  yard:    { night: false, b: 'BACKYARD', s: 'SUNSET · EVERYBODY OUTSIDE', who: 'k2', line: 'OUTSIDE! OUTSIDE!' },
};
const PLAY = {
  endless: [['day', 'night', 'storm', 'rooftop', 'snow', 'glitch'], 600],
  time:    [['day', 'storm', 'rooftop', 'glitch', 'snow'], 220],
  dark:    [['night', 'rooftop', 'glitch'], 500],
  daddy:   [['house', 'yard'], 400],
  high:    [['day', 'rooftop', 'snow', 'storm'], 450],
};
const TITLE_SCENES = ['day', 'night', 'storm', 'rooftop', 'snow', 'glitch', 'yard'];
const SEED = { day: 0, night: 50, house: 50, storm: 91, snow: 133, rooftop: 177, glitch: 211, yard: 251 };
const VIG = { day: 'rgba(70,30,10,0.35)', night: 'rgba(40,8,60,0.55)', house: 'rgba(70,30,10,0.35)', storm: 'rgba(8,24,16,0.6)',
  snow: 'rgba(8,16,48,0.5)', rooftop: 'rgba(60,10,40,0.45)', glitch: 'rgba(50,0,70,0.6)', yard: 'rgba(80,30,10,0.32)' };
function sceneAt(m) { const [l, len] = PLAY[G.mode] || PLAY.endless; return l[Math.floor(Math.max(0, m) / len) % l.length]; }
function upNext(m) { const [l, len] = PLAY[G.mode] || PLAY.endless; return [l[(Math.floor(Math.max(0, m) / len) + 1) % l.length], len - Math.max(0, m) % len]; }
function evict(keep) { for (const k in TILES) { const t = TILES[k]; if (t && t.th && !keep.includes(t.th)) { if (t.c) t.c.width = t.c.height = 0; delete TILES[k]; } } }
function warm(th) { if (!TILES['sky' + th]) return void skyArt(th); for (const [l] of LAYERS) if (!TILES[th + l]) return void tile(th, l); }
function setScene(sc, say) {
  if (sc === G.scene) return;
  G.prevScene = G.scene || sc; G.scene = sc; G.night = SCENES[sc].night; G.zoneT = 0; evict([sc, G.prevScene]);
  if (say) { SFX.zone(); const S = SCENES[sc]; banner(S.b + '<small>' + S.s + '</small>'); talk(S.who, S.line); }
}
let titleT = 0;
function titleScenes(dt) {
  titleT += dt; const i = TITLE_SCENES.indexOf(G.scene), nx = TITLE_SCENES[(i + 1) % TITLE_SCENES.length];
  if (titleT > 5) warm(nx);
  if (titleT > 7) { titleT = 0; setScene(nx, false); }
}
SFX.thunder = () => {
  if (!AC || !SAVE.snd) return; const d = 1.8, t = AC.currentTime, b = AC.createBuffer(1, AC.sampleRate * d | 0, AC.sampleRate), ch = b.getChannelData(0);
  let l = 0; for (let i = 0; i < ch.length; i++) { l = l * 0.975 + (Math.random() * 2 - 1) * 0.025; ch[i] = l * 7; }
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(g); g.connect(master); s.start(t);
};

/* ----- skies ----- */
const SKY = {
  storm(x, w, h, R) {
    x.fillStyle = vgrad(x, 0, h, [[0, '#141a19'], [0.35, '#2c3833'], [0.7, '#5d6d58'], [0.9, '#b3a46e'], [1, '#e2c27c']]); x.fillRect(0, 0, w, h);
    for (let i = -1; i < w / 40 + 2; i++) blob(x, i * 40 + R() * 20, h * (0.18 + R() * 0.08), 50 + R() * 40, 'rgba(58,68,62,0.95)', 'rgba(30,36,34,0)');   // shelf cloud
    x.fillStyle = vgrad(x, 0, h * 0.3, [[0, 'rgba(14,18,17,1)'], [1, 'rgba(14,18,17,0)']]); x.fillRect(0, 0, w, h * 0.3);
    for (let i = 0; i < 46; i++) blob(x, R() * w, h * (0.26 + R() * 0.07), 14 + R() * 16, 'rgba(96,106,92,0.55)', 'rgba(60,70,60,0)');   // mammatus
    blob(x, w * 0.18, h * 0.92, w * 0.55, 'rgba(255,220,150,0.35)', 'rgba(255,200,120,0)');   // light breaking under the storm
  },
  snow(x, w, h, R) {
    x.fillStyle = vgrad(x, 0, h, [[0, '#03071a'], [0.45, '#0b1a36'], [0.8, '#1d3c5e'], [1, '#41678c']]); x.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) { x.globalAlpha = 0.25 + R() * 0.75; x.fillStyle = '#ffffff'; const s = R() < 0.1 ? 2.4 : 1.4; x.fillRect(R() * w, R() * h * 0.7, s, s); } x.globalAlpha = 1;
    const mx = w * 0.16, my = h * 0.14; blob(x, mx, my, 120, 'rgba(200,220,255,0.3)', 'rgba(200,220,255,0)'); blob(x, mx, my, 26, '#f4f8ff', '#c6d4ea');
  },
  rooftop(x, w, h, R) {
    x.fillStyle = vgrad(x, 0, h, [[0, '#160f3a'], [0.35, '#4a2468'], [0.65, '#c2506a'], [0.85, '#ff8a52'], [1, '#ffc46a']]); x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { x.globalAlpha = 0.2 + R() * 0.6; x.fillStyle = '#fff'; x.fillRect(R() * w, R() * h * 0.3, 1.4, 1.4); } x.globalAlpha = 1;
    const sx = w * 0.3, sy = h - 90; blob(x, sx, sy, 380, 'rgba(255,170,90,0.5)', 'rgba(255,120,80,0)'); blob(x, sx, sy, 80, '#fff0c0', '#ffb050');
    for (let i = 0; i < 10; i++) { const cy = h * (0.3 + R() * 0.4), cx = R() * w, L = 160 + R() * 260; x.fillStyle = vgrad(x, cy - 8, cy + 8, [[0, 'rgba(255,170,140,0.65)'], [1, 'rgba(120,50,90,0.55)']]); x.beginPath(); x.ellipse(cx, cy, L, 6 + R() * 6, 0, 0, 7); x.fill(); }
  },
  glitch(x, w, h, R) {
    x.fillStyle = vgrad(x, 0, h, [[0, '#04010c'], [0.45, '#180534'], [0.8, '#4a0a5c'], [1, '#ff2a8a']]); x.fillRect(0, 0, w, h);
    for (let i = 0; i < 110; i++) { x.globalAlpha = 0.3 + R() * 0.7; x.fillStyle = R() < 0.2 ? '#00e6ff' : '#ffffff'; x.fillRect(R() * w, R() * h * 0.6, 1.6, 1.6); } x.globalAlpha = 1;
    const sx = w * 0.74, sy = h - 70, r = 120; blob(x, sx, sy, 300, 'rgba(255,60,160,0.45)', 'rgba(255,60,160,0)');   // striped synthwave sun
    x.save(); x.beginPath(); x.arc(sx, sy, r, 0, 7); x.clip(); x.fillStyle = vgrad(x, sy - r, sy + r, [[0, '#ffe25a'], [0.5, '#ff6a5a'], [1, '#ff2a9a']]); x.fillRect(sx - r, sy - r, r * 2, r * 2);
    x.fillStyle = '#3a0850'; for (let i = 0; i < 8; i++) x.fillRect(sx - r, sy - r * 0.1 + i * 16, r * 2, 3 + i * 1.4); x.restore();
  },
  yard(x, w, h, R) {
    x.fillStyle = vgrad(x, 0, h, [[0, '#3a5ab0'], [0.45, '#9a7ac8'], [0.78, '#ff9a7a'], [1, '#ffd88a']]); x.fillRect(0, 0, w, h);
    const sx = w * 0.2, sy = h - 110; blob(x, sx, sy, 360, 'rgba(255,220,160,0.5)', 'rgba(255,200,120,0)'); blob(x, sx, sy, 54, '#fffbe8', '#ffd98a');
    for (let i = 0; i < 6; i++) cloud(x, R() * w, h * (0.12 + R() * 0.35), 0.6 + R() * 0.8, R, false);
  },
};

/* ----- live sky layers (drawn between the sky and the far hills) ----- */
const AUR = [];
function auroraTex(i) {
  if (AUR[i]) return AUR[i]; const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d');
  const col = ['60,255,170', '40,220,255', '220,110,255'][i], g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.75, `rgba(${col},0.9)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return AUR[i] = c;
}
function tornado(T, a) {
  const cx = VW * 0.66 + Math.sin(T * 0.11) * VW * 0.14, top = GY * 0.24, bot = GY - 110, N = 30;
  const offAt = u => Math.sin(u * 4.2 + T * 1.3) * 26 * u + Math.sin(T * 0.6) * 40 * u * u, wAt = u => 150 * Math.pow(1 - u, 1.6) + 12;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(30,36,33,0.9)'; ctx.beginPath(); ctx.ellipse(cx, top, 240, 44, 0, 0, 7); ctx.fill();   // wall cloud
  for (let i = 0; i <= N; i++) {
    const u = i / N, y = top + (bot - top) * u, w = wAt(u);
    ctx.fillStyle = `rgba(${40 + u * 60 | 0},${46 + u * 44 | 0},${42 + u * 20 | 0},${0.72 - u * 0.2})`;
    ctx.beginPath(); ctx.ellipse(cx + offAt(u), y, w, 12 + w * 0.1, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(210,215,200,0.25)'; ctx.lineWidth = 2;   // spinning streaks
  for (let s = 0; s < 12; s++) { const u = ((s / 12) + T * 0.3) % 1, y = top + (bot - top) * u, ang = (T * 5 + s * 1.7) % 6.283; ctx.beginPath(); ctx.ellipse(cx + offAt(u), y, wAt(u) * 0.85, 5, 0, ang, ang + 1.5); ctx.stroke(); }
  const bx = cx + offAt(1); ctx.drawImage(glow('rgba(120,100,70,0.75)'), bx - 170, bot - 60, 340, 110);   // debris cloud
  ctx.fillStyle = '#4a3a24'; for (let i = 0; i < 18; i++) { const an = T * 3 + i * 0.7, r = 50 + (i % 4) * 22; ctx.fillRect(bx + Math.cos(an) * r, bot - 14 - (i % 5) * 12 + Math.sin(an) * r * 0.25, 4, 3); }
  ctx.restore();
}
function gptFace(T, a) {
  const w = Math.min(VW * 0.42, 300), h = w * 0.62, cx = VW * 0.4, cy = GY * 0.3 + Math.sin(T * 0.8) * 8;
  const jit = Math.sin(T * 7) > 0.96 ? (Math.random() - 0.5) * 26 : 0;
  ctx.save(); ctx.globalAlpha = a * 0.92; ctx.translate(cx + jit, cy);
  ctx.drawImage(glow('rgba(0,230,255,0.45)'), -w, -h, w * 2, h * 2);
  ctx.lineWidth = 5; rr(-w / 2, -h / 2, w, h, 22, '#07121c', '#00e6ff');
  ctx.strokeStyle = '#00e6ff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  if (T % 4.5 < 0.16) { for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * w * 0.2 - w * 0.07, -h * 0.1); ctx.lineTo(s * w * 0.2 + w * 0.07, -h * 0.1); ctx.stroke(); } }
  else for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * w * 0.2, -h * 0.04, w * 0.075, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  ctx.fillStyle = '#00e6ff'; if (Math.floor(T * 2) % 2) ctx.fillRect(-w * 0.06, h * 0.16, w * 0.12, h * 0.07);
  ctx.fillStyle = 'rgba(0,230,255,0.07)'; for (let y = -h / 2 + 4; y < h / 2; y += 6) ctx.fillRect(-w / 2 + 4, y, w - 8, 2);
  ctx.restore();
}
function liveSky(theme, a) {
  const T = performance.now() / 1000;
  if (theme === 'snow') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = a * (0.3 - k * 0.06); const tx = auroraTex(k);
      for (let x = -10; x < VW + 10; x += 6) { const y = GY * (0.12 + k * 0.07) + Math.sin(x * 0.005 + T * 0.25 + k * 2) * 40 + Math.sin(x * 0.016 - T * 0.45 + k) * 14; ctx.drawImage(tx, x, y, 7, 110 + Math.sin(x * 0.01 + T * 0.6 + k) * 40); }
    }
    ctx.restore();
  } else if (theme === 'storm') tornado(T, a);
  else if (theme === 'glitch') gptFace(T, a);
}

/* ----- parallax tiles ----- */
const ROOF_ANT = [];
function ridge(x, g, col, base, amp, w) { x.fillStyle = col; x.beginPath(); x.moveTo(0, g); for (let i = 0; i <= TW; i += 20) x.lineTo(i, g - base - amp * Math.sin(i / TW * Math.PI * 2 * w + base) - 10 * Math.sin(i / TW * Math.PI * 2 * 23)); x.lineTo(TW, g); x.fill(); }
function corn(x, g, i, R, h, lean, cols, leaf) {
  const sx = i + R() * 4; x.strokeStyle = vgrad(x, g - h, g, cols); x.lineWidth = 4; x.beginPath(); x.moveTo(sx, g); x.quadraticCurveTo(sx + lean * 0.3, g - h * 0.5, sx + lean, g - h); x.stroke();
  for (let k = 0; k < 3; k++) { const ly = g - h * (0.35 + k * 0.2); x.strokeStyle = leaf[k === 2 ? 1 : 0]; x.lineWidth = 3; x.beginPath(); x.moveTo(sx + lean * (0.3 + k * 0.2), ly); x.quadraticCurveTo(sx - 14, ly - 6, sx - 28, ly + 8); x.stroke(); }
}
const TL = {
  storm(x, L, g, hgt, R) {
    if (L === 'far') {
      ridge(x, g, '#4a5446', 130, 30, 3); ridge(x, g, '#3a4238', 85, 22, 5);
      x.fillStyle = '#2c332b'; const ex = 300; for (let i = 0; i < 5; i++) x.fillRect(ex + i * 24, g - 250, 20, 200); x.fillRect(ex + 120, g - 300, 34, 260); x.fillRect(ex + 128, g - 330, 18, 30);   // grain elevator
      for (let i = 0; i < TW; i += 16) { x.fillStyle = '#2f382e'; x.beginPath(); x.arc(i + R() * 8, g - 62 - R() * 12, 12 + R() * 9, 0, 7); x.fill(); }
      x.fillStyle = vgrad(x, g - 220, g, [[0, 'rgba(160,170,130,0)'], [1, 'rgba(150,160,120,0.45)']]); x.fillRect(0, g - 220, TW, 220);
    } else if (L === 'mid') {
      for (let i = 0; i < TW - 60; i += 80 + R() * 90) {   // wind-bent trees
        const h = 80 + R() * 60, bend = 22 + R() * 14; x.strokeStyle = '#2a2018'; x.lineWidth = 8; x.beginPath(); x.moveTo(i + 40, g); x.quadraticCurveTo(i + 36, g - h * 0.6, i + 40 - bend, g - h); x.stroke();
        for (let k = 0; k < 5; k++) { x.fillStyle = k % 2 ? '#2d4126' : '#3c5530'; x.beginPath(); x.ellipse(i + 30 - bend - k * 9 + R() * 10, g - h + (R() - 0.5) * 30, (20 + R() * 16) * 1.3, (20 + R() * 16) * 0.8, -0.3, 0, 7); x.fill(); }
      }
      const bx = 620, bw = 220, bh = 120;   // barn losing its roof
      x.fillStyle = vgrad(x, g - bh, g, [[0, '#7a2624'], [1, '#4a1616']]); x.fillRect(bx, g - bh, bw, bh);
      x.fillStyle = '#3a1212'; x.beginPath(); x.moveTo(bx - 12, g - bh); x.lineTo(bx + 30, g - bh - 56); x.lineTo(bx + 110, g - bh - 76); x.lineTo(bx + 130, g - bh - 50); x.lineTo(bx + 150, g - bh - 66); x.lineTo(bx + bw + 12, g - bh); x.fill();
      x.strokeStyle = '#d8d2c4'; x.lineWidth = 4; x.strokeRect(bx + bw / 2 - 32, g - 84, 64, 84);
      x.fillStyle = '#5a4a3a'; for (let i = 0; i < 5; i++) { x.save(); x.translate(bx + 150 + i * 26, g - bh - 90 - i * 18); x.rotate(0.6 + i * 0.5); x.fillRect(-12, -3, 24, 6); x.restore(); }
      const px = 1220; x.fillStyle = '#4a4a44'; x.fillRect(px, g - 280, 10, 280); x.fillStyle = '#c8c0a0'; x.beginPath(); x.roundRect(px - 30, g - 300, 70, 26, 8); x.fill();   // tornado siren
      x.fillStyle = '#6a6a60'; for (const d of [-26, 26]) { x.beginPath(); x.moveTo(px + 5 + d, g - 287); x.lineTo(px + 5 + d * 1.7, g - 302); x.lineTo(px + 5 + d * 1.7, g - 272); x.fill(); }
      x.fillStyle = '#33281c'; for (const p of [120, 980, 1480]) { x.save(); x.translate(p, g); x.rotate(-0.12); x.fillRect(-4, -250, 9, 250); x.fillRect(-28, -238, 62, 6); x.restore(); }
      x.fillStyle = vgrad(x, g - 340, g, [[0, 'rgba(90,110,90,0)'], [1, 'rgba(90,110,90,0.18)']]); x.fillRect(0, g - 340, TW, 340);
    } else if (L === 'near') {
      for (let i = 0; i < TW; i += 7) corn(x, g, i, R, 88 + R() * 30, -14 - R() * 10, [[0, '#7d9a46'], [0.5, '#4a6e2c'], [1, '#22381a']], ['#557a34', '#8aa856']);
      x.fillStyle = '#4a3a28'; for (let i = 60; i < TW; i += 170) { x.save(); x.translate(i, g); x.rotate(-0.1 - R() * 0.12); x.fillRect(-5, -58, 10, 58); x.restore(); }
    } else {
      x.fillStyle = vgrad(x, g, g + hgt, [[0, '#6e5a3c'], [1, '#3a2e1e']]); x.fillRect(0, g, TW, hgt);
      x.fillStyle = vgrad(x, g, g + 14, [[0, '#55703a'], [1, '#3a5026']]); x.fillRect(0, g, TW, 12);
      for (let i = 0; i < 18; i++) { const px = R() * TW, py = g + 26 + R() * Math.max(10, hgt - 34), w = 40 + R() * 80; x.fillStyle = 'rgba(150,160,150,0.28)'; x.beginPath(); x.ellipse(px, py, w, 5 + R() * 5, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(220,230,220,0.2)'; x.lineWidth = 1.5; x.stroke(); }
      x.fillStyle = 'rgba(40,30,20,0.5)'; for (let i = 0; i < TW; i += 60) x.fillRect(i + R() * 30, g + 40 + R() * 10, 50 + R() * 40, 5);
    }
  },
  snow(x, L, g, hgt, R) {
    if (L === 'far') {
      ridge(x, g, '#8ea4c4', 160, 40, 3); ridge(x, g, '#b4c6de', 100, 28, 4);
      for (let i = 0; i < TW; i += 22 + R() * 30) { const h = 40 + R() * 50; x.fillStyle = '#1c2c40'; x.beginPath(); x.moveTo(i, g - 60 - h); x.lineTo(i + 16, g - 60); x.lineTo(i - 16, g - 60); x.fill(); x.fillStyle = 'rgba(230,240,255,0.7)'; x.beginPath(); x.moveTo(i, g - 60 - h); x.lineTo(i + 6, g - 60 - h * 0.6); x.lineTo(i - 6, g - 60 - h * 0.6); x.fill(); }
      x.fillStyle = vgrad(x, g - 200, g, [[0, 'rgba(180,200,230,0)'], [1, 'rgba(200,215,240,0.5)']]); x.fillRect(0, g - 200, TW, 200);
    } else if (L === 'mid') {
      const ex = 200; x.fillStyle = vgrad(x, g - 300, g, [[0, '#7c8696'], [1, '#4c5464']]); for (let i = 0; i < 4; i++) x.fillRect(ex + i * 46, g - 240, 42, 240); x.fillRect(ex + 184, g - 320, 60, 320); x.fillRect(ex + 194, g - 350, 40, 30);
      x.fillStyle = '#f4f8ff'; for (let i = 0; i < 4; i++) x.fillRect(ex + i * 46 - 2, g - 246, 46, 8); x.fillRect(ex + 182, g - 326, 64, 8); x.fillRect(ex + 192, g - 356, 44, 7);
      const bulbs = ['#ff4a5a', '#4aff8a', '#ffd84a', '#4ac8ff'];   // Christmas lights on the grain elevator
      for (let s = 0; s < 2; s++) for (let i = 0; i <= 18; i++) { const u = i / 18, bx = ex + 214 + (s ? 1 : -1) * u * 180, by = g - 345 + u * 330 + Math.sin(u * 9) * 6; blob(x, bx, by, 10, bulbs[i % 4] + 'aa', bulbs[i % 4] + '00'); x.fillStyle = bulbs[i % 4]; x.beginPath(); x.arc(bx, by, 3, 0, 7); x.fill(); }
      const hx = 760; x.fillStyle = vgrad(x, g - 100, g, [[0, '#5a4a5a'], [1, '#3a2e3e']]); x.fillRect(hx, g - 100, 180, 100);   // farmhouse
      x.fillStyle = '#4a3a3a'; x.fillRect(hx + 130, g - 186, 20, 50); x.fillStyle = '#eef4ff'; x.fillRect(hx + 127, g - 190, 26, 7);
      x.fillStyle = '#eef4ff'; x.beginPath(); x.moveTo(hx - 16, g - 96); x.lineTo(hx + 90, g - 166); x.lineTo(hx + 196, g - 96); x.lineTo(hx + 196, g - 88); x.lineTo(hx - 16, g - 88); x.fill();
      for (const wx of [hx + 22, hx + 124]) { blob(x, wx + 16, g - 58, 54, 'rgba(255,200,110,0.55)', 'rgba(255,200,110,0)'); x.fillStyle = '#ffd486'; x.fillRect(wx, g - 74, 32, 30); x.strokeStyle = '#2a2030'; x.lineWidth = 3; x.strokeRect(wx, g - 74, 32, 30); x.beginPath(); x.moveTo(wx + 16, g - 74); x.lineTo(wx + 16, g - 44); x.stroke(); }
      x.fillStyle = '#2a2030'; x.fillRect(hx + 76, g - 56, 28, 56); x.strokeStyle = '#2a8a3a'; x.lineWidth = 5; x.beginPath(); x.arc(hx + 90, g - 66, 8, 0, 7); x.stroke();
      for (const px of [600, 1060, 1140, 1330, 1500]) { const h = 120 + R() * 70; for (let k = 0; k < 4; k++) { const ty = g - h + k * h * 0.22, tw = 20 + k * 16; x.fillStyle = '#16301f'; x.beginPath(); x.moveTo(px, ty); x.lineTo(px + tw, ty + h * 0.3); x.lineTo(px - tw, ty + h * 0.3); x.fill(); x.fillStyle = '#e6eef8'; x.beginPath(); x.moveTo(px, ty); x.lineTo(px + tw * 0.5, ty + h * 0.14); x.lineTo(px - tw * 0.5, ty + h * 0.14); x.fill(); } x.fillStyle = '#2a1a12'; x.fillRect(px - 5, g - 14, 10, 14); }
      x.fillStyle = vgrad(x, g - 340, g, [[0, 'rgba(120,150,200,0)'], [1, 'rgba(170,190,230,0.2)']]); x.fillRect(0, g - 340, TW, 340);
    } else if (L === 'near') {
      x.fillStyle = '#e4ecf8'; x.beginPath(); x.moveTo(0, g); for (let i = 0; i <= TW; i += 40) x.lineTo(i, g - 30 - 18 * Math.sin(i / TW * Math.PI * 18) - 10 * Math.sin(i / TW * Math.PI * 44)); x.lineTo(TW, g); x.fill();
      x.fillStyle = 'rgba(120,150,200,0.35)'; x.beginPath(); x.moveTo(0, g); for (let i = 0; i <= TW; i += 40) x.lineTo(i, g - 12 - 8 * Math.sin(i / TW * Math.PI * 18 + 1)); x.lineTo(TW, g); x.fill();
      for (let i = 30; i < TW; i += 150) { x.fillStyle = '#5a4028'; x.fillRect(i, g - 70, 10, 70); x.fillStyle = '#f4f8ff'; x.beginPath(); x.ellipse(i + 5, g - 72, 9, 5, 0, 0, 7); x.fill(); }
      x.strokeStyle = '#5a4028'; x.lineWidth = 2.5; for (const dy of [58, 36]) { x.beginPath(); x.moveTo(-120, g - dy); for (let i = 30; i <= TW + 150; i += 150) x.quadraticCurveTo(i - 70, g - dy + 10, i + 5, g - dy); x.stroke(); }
    } else {
      x.fillStyle = vgrad(x, g, g + hgt, [[0, '#f2f6fc'], [0.5, '#cdd9ea'], [1, '#9fb1cc']]); x.fillRect(0, g, TW, hgt);
      x.fillStyle = 'rgba(110,140,190,0.25)'; for (const ty of [34, 46, 92, 104]) x.fillRect(0, g + ty, TW, 6);
      for (let i = 0; i < 180; i++) { x.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.9)' : 'rgba(150,175,215,0.5)'; x.fillRect(R() * TW, g + R() * hgt, 2, 2); }
      x.fillStyle = 'rgba(90,120,170,0.3)'; x.fillRect(0, g, TW, 4);
    }
  },
  rooftop(x, L, g, hgt, R) {
    if (L === 'far') {
      ROOF_ANT.length = 0;
      for (let i = 0; i < TW - 40; i += 34 + R() * 40) {
        const w = 40 + R() * 60, h = 160 + R() * 240; x.fillStyle = R() < 0.5 ? '#2a1838' : '#331c42'; x.fillRect(i, g - h, w, h);
        for (let wy = g - h + 10; wy < g - 10; wy += 12) for (let wx = i + 5; wx < i + w - 5; wx += 9) if (R() < 0.14) { x.fillStyle = 'rgba(255,200,120,0.6)'; x.fillRect(wx, wy, 4, 6); }
        if (R() < 0.3) { x.fillStyle = '#2a1838'; x.fillRect(i + w / 2 - 2, g - h - 40, 4, 40); ROOF_ANT.push([i + w / 2, g - h - 40]); }
      }
      const tx = 980; x.fillStyle = '#1a1026'; x.fillRect(tx, g - 520, 120, 520); x.fillRect(tx + 20, g - 600, 80, 80); x.fillRect(tx + 34, g - 660, 52, 60); x.fillRect(tx + 40, g - 760, 5, 100); x.fillRect(tx + 76, g - 740, 5, 80);   // the giant black tower
      ROOF_ANT.push([tx + 42, g - 760], [tx + 78, g - 740]);
      for (let wy = g - 510; wy < g - 10; wy += 12) for (let wx = tx + 6; wx < tx + 114; wx += 9) if (R() < 0.12) { x.fillStyle = 'rgba(255,210,140,0.55)'; x.fillRect(wx, wy, 4, 6); }
      x.fillStyle = vgrad(x, g - 260, g, [[0, 'rgba(255,120,90,0)'], [1, 'rgba(255,130,90,0.35)']]); x.fillRect(0, g - 260, TW, 260);
    } else if (L === 'mid') {
      for (let i = 0; i < TW - 120; i += 170 + R() * 120) {   // closer buildings with wooden water tanks
        if (i > 600 && i < 1080) continue;
        const w = 140 + R() * 80, h = 150 + R() * 130; x.fillStyle = vgrad(x, g - h, g, [[0, '#3c2448'], [1, '#24142e']]); x.fillRect(i, g - h, w, h);
        for (let wy = g - h + 16; wy < g - 10; wy += 26) for (let wx = i + 10; wx < i + w - 16; wx += 22) { const r = R(); x.fillStyle = r < 0.3 ? '#ffc878' : r < 0.36 ? '#7fc8ff' : '#1a0e22'; x.fillRect(wx, wy, 12, 15); }
        if (R() < 0.7) { const tx = i + w * 0.35, ty = g - h; x.strokeStyle = '#1a0e1e'; x.lineWidth = 4; for (const d of [-20, 0, 20]) { x.beginPath(); x.moveTo(tx + d, ty); x.lineTo(tx + d * 0.8, ty - 40); x.stroke(); }
          x.fillStyle = vgrad(x, ty - 110, ty - 40, [[0, '#6a4a3a'], [1, '#3a2620']]); x.fillRect(tx - 28, ty - 110, 56, 70); x.fillStyle = '#2a1a18'; x.beginPath(); x.moveTo(tx - 32, ty - 110); x.lineTo(tx, ty - 136); x.lineTo(tx + 32, ty - 110); x.fill();
          x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 2; for (let yy = ty - 100; yy < ty - 40; yy += 14) { x.beginPath(); x.moveTo(tx - 28, yy); x.lineTo(tx + 28, yy); x.stroke(); } }
      }
      const sx = 700; x.fillStyle = vgrad(x, g - 190, g, [[0, '#442852'], [1, '#24142e']]); x.fillRect(sx - 40, g - 190, 420, 190);   // building with the PERCI rooftop sign
      for (let wy = g - 172; wy < g - 10; wy += 26) for (let wx = sx - 28; wx < sx + 360; wx += 22) { const r = R(); x.fillStyle = r < 0.3 ? '#ffc878' : '#1a0e22'; x.fillRect(wx, wy, 12, 15); }
      x.strokeStyle = '#1a0e1e'; x.lineWidth = 5; for (const d of [20, 170, 320]) { x.beginPath(); x.moveTo(sx + d, g - 190); x.lineTo(sx + d, g - 260); x.stroke(); }
      blob(x, sx + 170, g - 300, 220, 'rgba(255,60,140,0.35)', 'rgba(255,60,140,0)');
      x.font = '92px Anton, Impact'; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = '#1a0e1e'; x.strokeText('PERCI', sx + 170, g - 262); x.fillStyle = '#ff3c8a'; x.fillText('PERCI', sx + 170, g - 262);
      x.fillStyle = '#fff2c0'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(sx + 50 + i * 9.4, g - 360, 2.4, 0, 7); x.fill(); }
      x.fillStyle = vgrad(x, g - 360, g, [[0, 'rgba(255,120,120,0)'], [1, 'rgba(120,40,90,0.3)']]); x.fillRect(0, g - 360, TW, 360);
    } else if (L === 'near') {
      x.fillStyle = vgrad(x, g - 76, g, [[0, '#4a2a30'], [1, '#2a161c']]); x.fillRect(0, g - 70, TW, 70);   // next roof over
      x.fillStyle = '#6a3a3e'; x.fillRect(0, g - 76, TW, 8); x.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = g - 68; y < g; y += 12) { x.fillRect(0, y, TW, 2); for (let i = ((y - g) / 12 % 2 ? 14 : 0); i < TW; i += 28) x.fillRect(i, y, 2, 12); }
      for (const ax of [160, 620, 1180]) { x.strokeStyle = '#1a1018'; x.lineWidth = 3; x.beginPath(); x.moveTo(ax, g - 76); x.lineTo(ax, g - 200); x.moveTo(ax - 30, g - 170); x.lineTo(ax + 30, g - 170); x.moveTo(ax - 22, g - 150); x.lineTo(ax + 22, g - 150); x.moveTo(ax - 14, g - 185); x.lineTo(ax + 14, g - 185); x.stroke(); }
      const dx = 900; x.fillStyle = '#c8c4d0'; x.beginPath(); x.ellipse(dx, g - 120, 34, 40, -0.5, 0, 7); x.fill(); x.fillStyle = '#8a8496'; x.beginPath(); x.ellipse(dx + 6, g - 116, 24, 30, -0.5, 0, 7); x.fill(); x.fillStyle = '#3a3440'; x.fillRect(dx - 3, g - 100, 6, 26);
      const A = [[0, 160], [160, 196], [620, 196], [1180, 196], [TW, 160]];   // string lights
      for (let s = 0; s < A.length - 1; s++) {
        const [x0, h0] = A[s], [x1, h1] = A[s + 1], cy = g - Math.min(h0, h1) + 60;
        x.strokeStyle = 'rgba(20,10,20,0.8)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(x0, g - h0); x.quadraticCurveTo((x0 + x1) / 2, cy, x1, g - h1); x.stroke();
        for (let k = 1; k < 12; k++) { const u = k / 12, bx = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * (x0 + x1) / 2 + u * u * x1, by = (1 - u) * (1 - u) * (g - h0) + 2 * (1 - u) * u * cy + u * u * (g - h1) + 4; blob(x, bx, by, 10, 'rgba(255,220,150,0.7)', 'rgba(255,220,150,0)'); x.fillStyle = '#fff0c0'; x.beginPath(); x.arc(bx, by, 3, 0, 7); x.fill(); }
      }
    } else {
      x.fillStyle = vgrad(x, g, g + hgt, [[0, '#3c3644'], [1, '#1c1822']]); x.fillRect(0, g, TW, hgt);
      x.fillStyle = '#8a8494'; x.fillRect(0, g, TW, 6);
      for (let i = 0; i < 1400; i++) { x.fillStyle = R() < 0.5 ? 'rgba(160,150,170,0.35)' : 'rgba(10,8,12,0.4)'; x.fillRect(R() * TW, g + 6 + R() * hgt, 2, 2); }
      for (let i = 0; i < 14; i++) { const px = R() * TW, py = g + 28 + R() * Math.max(10, hgt - 40), w = 40 + R() * 70; x.fillStyle = 'rgba(255,140,100,0.18)'; x.beginPath(); x.ellipse(px, py, w, 5 + R() * 4, 0, 0, 7); x.fill(); }
    }
  },
  glitch(x, L, g, hgt, R) {
    if (L === 'far') {
      for (const [col, ln, base, amp, w] of [['#14062a', '#ff2a9a', 220, 80, 3], ['#0c0420', '#00e6ff', 130, 50, 5]]) {
        const pts = []; for (let i = 0; i <= TW; i += 80) pts.push([i, g - base - amp * Math.abs(Math.sin(i / TW * Math.PI * w)) - ((i / 80) % 2 ? 24 : 0)]);
        x.fillStyle = col; x.beginPath(); x.moveTo(0, g); pts.forEach(p => x.lineTo(p[0], p[1])); x.lineTo(TW, g); x.fill();
        x.strokeStyle = ln; x.lineWidth = 2; x.globalAlpha = 0.85; x.beginPath(); pts.forEach((p, k) => k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke();
        x.globalAlpha = 0.25; for (const p of pts) { x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + 40, g); x.stroke(); } x.globalAlpha = 1;
      }
    } else if (L === 'mid') {
      for (const [bx, by, bw, bh, rot] of [[120, 300, 160, 120, -0.12], [520, 390, 120, 90, 0.18], [860, 280, 200, 150, 0.08], [1300, 360, 140, 110, -0.2]]) {   // chunks of Building 8 floating in the broken dream
        x.save(); x.translate(bx + bw / 2, g - by); x.rotate(rot);
        x.fillStyle = '#5a2228'; x.fillRect(-bw / 2, -bh / 2, bw, bh); x.fillStyle = 'rgba(0,0,0,0.25)'; for (let yy = -bh / 2; yy < bh / 2; yy += 26) x.fillRect(-bw / 2, yy, bw, 3);
        for (let wy = -bh / 2 + 12; wy < bh / 2 - 20; wy += 26) for (let wx = -bw / 2 + 12; wx < bw / 2 - 18; wx += 24) { x.fillStyle = R() < 0.4 ? '#ffd36a' : '#1a0d16'; x.fillRect(wx, wy, 12, 14); }
        x.fillStyle = '#3a1418'; x.beginPath(); x.moveTo(-bw / 2, bh / 2); for (let k = 0; k <= 8; k++) x.lineTo(-bw / 2 + bw * k / 8, bh / 2 + (k % 2 ? 22 : 6) + R() * 10); x.lineTo(bw / 2, bh / 2); x.fill();
        x.strokeStyle = '#00e6ff'; x.lineWidth = 2; x.globalAlpha = 0.6; x.strokeRect(-bw / 2 - 4, -bh / 2 - 4, bw + 8, bh + 8); x.globalAlpha = 1; x.restore();
        for (let k = 0; k < 10; k++) { x.fillStyle = R() < 0.5 ? '#ff3cc8' : '#00e6ff'; const s = 4 + R() * 8; x.fillRect(bx + R() * bw, g - by + bh / 2 + 20 + R() * 120, s, s); }
      }
      x.font = '110px Anton, Impact'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,60,200,0.14)'; x.fillText('LOG OUT', 700, g - 40); x.fillStyle = 'rgba(0,230,255,0.14)'; x.fillText('LOG OUT', 707, g - 45);
    } else if (L === 'near') {
      for (let i = 80; i < TW; i += 260) { const h = 150 + R() * 100; x.fillStyle = '#0c0418'; x.fillRect(i, g - h, 26, h); x.fillStyle = '#00e6ff'; x.fillRect(i + 11, g - h, 4, h); blob(x, i + 13, g - h, 34, 'rgba(0,230,255,0.6)', 'rgba(0,230,255,0)'); x.fillStyle = '#ff3cc8'; for (let k = 0; k < 6; k++) x.fillRect(i - 10 + R() * 46, g - R() * h, 6, 6); }
      for (let i = 0; i < 6; i++) { const cx = 200 + i * 250 + R() * 60, s = 26 + R() * 30, cy = g - s - R() * 20; x.strokeStyle = i % 2 ? '#ff3cc8' : '#00e6ff'; x.lineWidth = 2; x.strokeRect(cx, cy, s, s); x.strokeRect(cx + s * 0.35, cy - s * 0.35, s, s); for (const [p, q] of [[0, 0], [s, 0], [0, s], [s, s]]) { x.beginPath(); x.moveTo(cx + p, cy + q); x.lineTo(cx + p + s * 0.35, cy + q - s * 0.35); x.stroke(); } }
    } else {
      x.fillStyle = vgrad(x, g, g + hgt, [[0, '#1a0632'], [1, '#05010c']]); x.fillRect(0, g, TW, hgt);
      x.strokeStyle = '#ff2a9a'; x.lineWidth = 2; x.globalAlpha = 0.85; let y = g + 4, step = 8; while (y < g + hgt) { x.beginPath(); x.moveTo(0, y); x.lineTo(TW, y); x.stroke(); y += step; step *= 1.35; }
      x.strokeStyle = '#00e6ff'; x.globalAlpha = 0.55; for (let i = 0; i < TW; i += 80) { x.beginPath(); x.moveTo(i, g); x.lineTo(i - 40, g + hgt); x.stroke(); }
      x.globalAlpha = 1; x.fillStyle = '#00e6ff'; x.fillRect(0, g, TW, 3);
    }
  },
  yard(x, L, g, hgt, R) {
    if (L === 'far') {
      for (let i = 0; i < TW; i += 18) { x.fillStyle = '#5a6a8a'; x.beginPath(); x.arc(i + R() * 8, g - 160 - R() * 30, 20 + R() * 14, 0, 7); x.fill(); }
      for (let i = 40; i < TW - 160; i += 230) { const w = 150 + R() * 40, h = 80 + R() * 30; x.fillStyle = '#6a6488'; x.fillRect(i, g - 120 - h, w, h + 120); x.fillStyle = '#4a4466'; x.beginPath(); x.moveTo(i - 14, g - 120 - h); x.lineTo(i + w / 2, g - 170 - h); x.lineTo(i + w + 14, g - 120 - h); x.fill(); x.fillStyle = '#ffd486'; x.fillRect(i + 24, g - 100 - h, 22, 20); x.fillRect(i + w - 46, g - 100 - h, 22, 20); }
      x.fillStyle = vgrad(x, g - 260, g, [[0, 'rgba(255,190,140,0)'], [1, 'rgba(255,180,140,0.45)']]); x.fillRect(0, g - 260, TW, 260);
    } else if (L === 'mid') {
      for (let i = 0; i < TW; i += 22) { x.fillStyle = (i / 22) % 2 ? '#9a6c40' : '#b4845a'; x.fillRect(i, g - 176 + (i % 3) * 2, 20, 176); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(i + 18, g - 176, 2, 176); }   // privacy fence
      x.fillStyle = '#7a5230'; x.fillRect(0, g - 140, TW, 8); x.fillRect(0, g - 50, TW, 8);
      const sx = 160; x.strokeStyle = '#2f6fd6'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(sx, g); x.lineTo(sx + 40, g - 230); x.lineTo(sx + 80, g); x.moveTo(sx + 260, g); x.lineTo(sx + 300, g - 230); x.lineTo(sx + 340, g); x.moveTo(sx + 40, g - 230); x.lineTo(sx + 300, g - 230); x.stroke();   // swing set
      x.strokeStyle = '#555'; x.lineWidth = 2; for (const d of [100, 140, 200, 240]) { x.beginPath(); x.moveTo(sx + d, g - 230); x.lineTo(sx + d, g - 70); x.stroke(); } x.fillStyle = '#d62a35'; x.fillRect(sx + 96, g - 74, 48, 8); x.fillStyle = '#ffd60a'; x.fillRect(sx + 196, g - 74, 48, 8);
      const tx = 700; x.fillStyle = 'rgba(30,30,40,0.22)'; x.fillRect(tx, g - 200, 280, 140); x.strokeStyle = 'rgba(30,30,40,0.35)'; x.lineWidth = 1; for (let i = tx; i < tx + 280; i += 10) { x.beginPath(); x.moveTo(i, g - 200); x.lineTo(i, g - 60); x.stroke(); }   // trampoline
      x.strokeStyle = '#333'; x.lineWidth = 4; for (const d of [0, 70, 210, 280]) { x.beginPath(); x.moveTo(tx + d, g); x.lineTo(tx + d, g - 200); x.stroke(); }
      x.fillStyle = '#1a1a22'; x.beginPath(); x.ellipse(tx + 140, g - 60, 150, 22, 0, 0, 7); x.fill(); x.strokeStyle = '#2a9e5c'; x.lineWidth = 6; x.stroke();
      const gx = 1150; x.fillStyle = '#222'; x.beginPath(); x.ellipse(gx, g - 92, 34, 30, 0, 0, Math.PI); x.fill(); x.fillRect(gx - 34, g - 98, 68, 6); x.strokeStyle = '#222'; x.lineWidth = 4; x.beginPath(); x.moveTo(gx - 20, g - 70); x.lineTo(gx - 30, g); x.moveTo(gx + 20, g - 70); x.lineTo(gx + 30, g); x.stroke();   // grill
      const px = 1330; x.fillStyle = '#3fbfe0'; x.beginPath(); x.ellipse(px + 90, g - 18, 100, 20, 0, 0, 7); x.fill(); x.fillStyle = '#9ee8ff'; x.beginPath(); x.ellipse(px + 90, g - 22, 84, 12, 0, 0, 7); x.fill();   // kiddie pool
      x.fillStyle = vgrad(x, g - 300, g, [[0, 'rgba(255,180,120,0)'], [1, 'rgba(255,160,100,0.08)']]); x.fillRect(0, g - 300, TW, 300);
    } else if (L === 'near') {
      for (let i = 0; i < TW; i += 60) { const cx = i + R() * 30; x.fillStyle = R() < 0.5 ? '#2e6a2a' : '#3a7a32'; x.beginPath(); x.arc(cx, g - 26, 26 + R() * 14, 0, 7); x.fill(); if (R() < 0.6) for (let k = 0; k < 5; k++) { x.fillStyle = ['#ff5a8a', '#ffd60a', '#ffffff', '#c070ff'][(k + i) % 4]; x.beginPath(); x.arc(cx - 20 + R() * 40, g - 30 - R() * 26, 4, 0, 7); x.fill(); } }
    } else {
      x.fillStyle = vgrad(x, g, g + hgt, [[0, '#5aa040'], [1, '#2e6a24']]); x.fillRect(0, g, TW, hgt);
      for (let i = 0; i < TW; i += 160) { x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(i, g, 80, hgt); }
      for (let i = 0; i < TW; i += 5) { x.strokeStyle = R() < 0.5 ? '#6ab44a' : '#3e8030'; x.lineWidth = 2; x.beginPath(); x.moveTo(i, g + 10); x.lineTo(i + R() * 4 - 2, g - R() * 8); x.stroke(); }
      x.fillStyle = 'rgba(0,0,0,0.15)'; x.fillRect(0, g, TW, 4);
    }
  },
};

/* ----- live weather per scene ----- */
const SRAIN = [], DEB = [], SNOWF = [], BIRDS = [], PIX = [], FLIES = [];
let boltT = 0, bolt = null;
const ATM = {
  storm(dt, a) {
    ctx.fillStyle = 'rgba(40,70,50,0.12)'; ctx.fillRect(-20, -20, VW + 40, H / K + 40);
    while (SRAIN.length < 170) SRAIN.push({ x: Math.random() * (VW + 400), y: Math.random() * (H / K), l: 16 + Math.random() * 20, v: 1000 + Math.random() * 500 });
    const wind = 520 + G.speed * 0.4; ctx.strokeStyle = 'rgba(200,210,200,0.32)'; ctx.lineWidth = 1.3; ctx.beginPath();
    for (const r of SRAIN) { r.y += r.v * dt; r.x -= wind * dt; if (r.y > GY + 30 || r.x < -60) { r.y = -20 - Math.random() * 100; r.x = Math.random() * (VW + 500); } ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + wind * 0.03, r.y - r.l); }
    ctx.stroke();
    const T = performance.now() / 1000;
    while (DEB.length < 14) DEB.push({ x: VW + Math.random() * 400, y: Math.random() * GY * 0.9, s: 3 + Math.random() * 6, r: Math.random() * 6, v: 300 + Math.random() * 400, c: ['#5a4a2a', '#3a5a2a', '#8a7a5a'][Math.random() * 3 | 0] });
    for (const d of DEB) { d.x -= (d.v + G.speed * 0.5) * dt; d.y += Math.sin(T * 3 + d.r) * 40 * dt; d.r += dt * 8; if (d.x < -20) { d.x = VW + Math.random() * 300; d.y = Math.random() * GY * 0.9; } ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.r); ctx.fillStyle = d.c; ctx.fillRect(-d.s, -d.s * 0.4, d.s * 2, d.s * 0.8); ctx.restore(); }
    boltT -= dt; if (boltT <= 0) { bolt = { t: 0.3, x: VW * (0.15 + Math.random() * 0.7), seed: 1 + (Math.random() * 1e6 | 0) }; boltT = 3 + Math.random() * 5; if (G.state === 'run' && a > 0.5) SFX.thunder(); }
    if (bolt && bolt.t > 0) {
      bolt.t -= dt; const f = Math.max(0, bolt.t) / 0.3; ctx.fillStyle = `rgba(230,240,255,${f * 0.45})`; ctx.fillRect(-20, -20, VW + 40, H / K + 40);
      const R = seeded(bolt.seed); let bx = bolt.x, by = GY * 0.2; ctx.strokeStyle = `rgba(255,255,255,${f})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by); while (by < GY - 130) { bx += (R() - 0.5) * 60; by += 20 + R() * 30; ctx.lineTo(bx, by); } ctx.stroke();
    }
  },
  snow(dt, a) {
    const T = performance.now() / 1000;
    ctx.fillStyle = 'rgba(60,90,160,0.08)'; ctx.fillRect(-20, -20, VW + 40, H / K + 40);
    while (SNOWF.length < 170) SNOWF.push({ x: Math.random() * (VW + 200), y: Math.random() * (H / K), s: 1 + Math.random() * 3, v: 40 + Math.random() * 80, p: Math.random() * 7 });
    const wind = 60 + G.speed * 0.45; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath();
    for (const f of SNOWF) { f.y += f.v * dt; f.x -= wind * (0.5 + f.s / 3) * dt; f.p += dt * 2; if (f.y > H / K + 10 || f.x < -20) { f.y = -10; f.x = Math.random() * (VW + 300); } const xx = f.x + Math.sin(f.p) * 6; ctx.moveTo(xx + f.s, f.y); ctx.arc(xx, f.y, f.s, 0, 7); }
    ctx.fill();
    const gust = (Math.sin(T * 0.7) + 1) / 2; if (gust > 0.85) { ctx.strokeStyle = `rgba(255,255,255,${(gust - 0.85) * 1.6})`; ctx.lineWidth = 1.5; for (let i = 0; i < 10; i++) { const y = (i * 71 + T * 300) % GY, x0 = VW - ((T * 1600 + i * 233) % (VW + 300)); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + 140, y + 6); ctx.stroke(); } }
  },
  rooftop(dt, a) {
    const T = performance.now() / 1000;
    ctx.globalCompositeOperation = 'lighter';
    const sb = ctx.createRadialGradient(VW * 0.3, GY - 90, 10, VW * 0.3, GY - 90, VW * 0.8); sb.addColorStop(0, 'rgba(255,150,90,0.2)'); sb.addColorStop(1, 'rgba(255,100,80,0)'); ctx.fillStyle = sb; ctx.fillRect(0, 0, VW, H / K);
    if (Math.floor(T * 1.2) % 2) { const off = ((G.dist * 0.08) % TW + TW) % TW; for (let x0 = -off; x0 < VW + TW; x0 += TW) for (const [ax, ay] of ROOF_ANT) { const sx = x0 + ax; if (sx > -20 && sx < VW + 20) ctx.drawImage(glow('rgba(255,40,40,0.95)'), sx - 9, ay - 9, 18, 18); } }
    ctx.globalCompositeOperation = 'source-over';
    while (BIRDS.length < 7) BIRDS.push({ x: VW + Math.random() * 600, y: GY * (0.15 + Math.random() * 0.3), p: Math.random() * 7, v: 40 + Math.random() * 30 });
    ctx.strokeStyle = 'rgba(30,15,35,0.8)'; ctx.lineWidth = 2;
    for (const b of BIRDS) { b.x -= (b.v + G.speed * 0.05) * dt; b.p += dt * 9; if (b.x < -20) { b.x = VW + Math.random() * 600; b.y = GY * (0.15 + Math.random() * 0.3); } const f = Math.sin(b.p) * 5; ctx.beginPath(); ctx.moveTo(b.x - 8, b.y - f); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x + 8, b.y - f); ctx.stroke(); }
  },
  glitch(dt, a) {
    while (PIX.length < 30) PIX.push({ x: Math.random() * VW, y: GY + Math.random() * 40, s: 3 + Math.random() * 7, v: 30 + Math.random() * 70, c: Math.random() < 0.5 ? '#00e6ff' : '#ff3cc8' });
    ctx.globalCompositeOperation = 'lighter';
    for (const p of PIX) { p.y -= p.v * dt; p.x -= G.speed * 0.15 * dt; if (p.y < 0 || p.x < -10) { p.y = GY + Math.random() * 30; p.x = Math.random() * VW; } ctx.globalAlpha = a * Math.min(1, p.y / GY + 0.2) * 0.7; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.s, p.s); }
    ctx.globalAlpha = a; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < H / K; y += 4) ctx.fillRect(0, y, VW, 1);
  },
  yard(dt, a) {
    ctx.globalCompositeOperation = 'lighter';
    const sb = ctx.createRadialGradient(VW * 0.2, GY - 110, 10, VW * 0.2, GY - 110, VW * 0.7); sb.addColorStop(0, 'rgba(255,200,120,0.16)'); sb.addColorStop(1, 'rgba(255,160,90,0)'); ctx.fillStyle = sb; ctx.fillRect(0, 0, VW, H / K);
    while (FLIES.length < 16) FLIES.push({ x: Math.random() * VW, y: GY * (0.5 + Math.random() * 0.45), p: Math.random() * 7 });
    for (const f of FLIES) { f.p += dt; f.x -= (12 + G.speed * 0.04) * dt; f.y += Math.sin(f.p * 1.7) * 14 * dt; if (f.x < -10) { f.x = VW + 10; f.y = GY * (0.5 + Math.random() * 0.45); } ctx.globalAlpha = a * (0.3 + (Math.sin(f.p * 3) + 1) * 0.35); ctx.drawImage(glow('rgba(220,255,120,0.9)'), f.x - 8, f.y - 8, 16, 16); }
    ctx.globalAlpha = a; ctx.globalCompositeOperation = 'source-over';
  },
};
const FG = {
  storm(x0, bottom) { ctx.fillStyle = '#141e10'; for (let k = 0; k < 9; k++) { const gx = x0 + k * 34 + 300; ctx.beginPath(); ctx.moveTo(gx - 12, bottom + 4); ctx.quadraticCurveTo(gx - 10, bottom - 60 - (k % 3) * 14, gx - 22, bottom - 70 - (k % 3) * 16); ctx.quadraticCurveTo(gx + 4, bottom - 40, gx + 14, bottom + 4); ctx.fill(); } },
  snow(x0, bottom) { ctx.fillStyle = '#d6e2f2'; ctx.beginPath(); ctx.ellipse(x0 + 320, bottom + 24, 140, 64, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f6f9ff'; ctx.beginPath(); ctx.ellipse(x0 + 300, bottom + 16, 96, 42, 0, 0, 7); ctx.fill(); },
  rooftop(x0, bottom) { ctx.fillStyle = '#120a14'; ctx.fillRect(x0 + 400, bottom - 130, 14, 134); ctx.fillRect(x0 + 380, bottom - 130, 270, 10); ctx.fillRect(x0 + 636, bottom - 130, 14, 134); ctx.fillRect(x0 + 380, bottom - 80, 270, 6); },
  glitch(x0, bottom) { ctx.strokeStyle = '#00e6ff'; ctx.lineWidth = 3; ctx.strokeRect(x0 + 420, bottom - 110, 60, 60); ctx.strokeStyle = '#ff3cc8'; ctx.strokeRect(x0 + 440, bottom - 130, 60, 60); },
  yard(x0, bottom) { ctx.fillStyle = '#163a14'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(x0 + 280 + k * 30, bottom + 10 - (k % 2) * 14, 40, 0, 7); ctx.fill(); } },
};

/* ----- scene obstacles ----- */
const SC_OBS = {
  storm:   { low: [['fence', 80, 54], ['tumble', 58, 58], ['bale', 72, 56]], tall: ['barrels', 70, 172], over: [['cow', 90, 40], ['sheet', 110, 34], ['plane', 74, 40]] },
  snow:    { low: [['snowman', 52, 76], ['sled', 76, 40], ['cone', 38, 52]], tall: ['icewall', 80, 172], over: [['plane', 74, 40], ['geese', 96, 40]] },
  rooftop: { low: [['ac', 72, 60], ['vent', 46, 66], ['trash', 54, 68]], tall: ['chimney', 70, 172], over: [['plane', 74, 40], ['pigeons', 96, 40]] },
  glitch:  { low: [['cube', 58, 58], ['cursor', 26, 74], ['cube', 58, 58]], tall: ['pillar', 62, 172], over: [['error', 120, 46], ['plane', 74, 40]] },
};
const OVER_VX = { cow: 220, sheet: 280, plane: 150, geese: 90, pigeons: 110, error: 60 };

/* ---------------- PLAYABLE CREW: pick who runs ----------------
   Perci runs on crutches (canon: broken left leg). The rest of the crew run on two good legs.
   Same hitbox for everyone, so leaderboards stay fair. */
const RUNNERS = {
  perci:   { name: 'PERCI', tag: 'Broken leg. Still not slowing down.', col: '#d62a35' },
  miracle: { name: 'MIRACLE', tag: 'A+ student. Straight-A sprinter.', col: '#3fe0d8', top: '#2a9e9c', legs: '#3d5a92', shoe: '#c070ff' },
  jessica: { name: 'JESSICA', tag: 'Coder. Ships fast, runs faster.', col: '#7cff6b', top: '#26262e', legs: '#34405e', shoe: '#e8e8e8' },
  mixi:    { name: 'MIXI', tag: 'Level 99. Small but speedy.', col: '#ff78c8', top: '#b48ce6', legs: '#ff78c8', shoe: '#ffffff', small: true },
  trex:    { name: 'TREX', tag: 'Cyborg rider. On foot today.', col: '#ff2a3a', top: '#141418', legs: '#141418', shoe: '#2a2a32' },
  chatgpt: { name: 'CHATGPT', tag: 'Statistically, very fast.', col: '#00e6ff', top: '#16161c', legs: '#16161c', shoe: '#0a0a0a', suit: true },
};
const RUNNER_IDS = Object.keys(RUNNERS);
for (const id of RUNNER_IDS) if (id !== 'perci') { const i = new Image(); i.src = '../perci-game/assets/' + id + '.png'; IMG['r_' + id] = i; }
const runnerImg = (id) => (id === 'perci' ? IMG.head : IMG['r_' + id]);
SAVE.char = RUNNERS[store.get('zev_cd_char', 'perci')] ? store.get('zev_cd_char', 'perci') : 'perci';
function runnerFigure(x, feetY, id, pose) {   // two-legged runner; pose: { t, air, slide, dead, ghost }
  const rc = RUNNERS[id] || RUNNERS.perci, p = pose, t = p.t, run = !p.air && !p.slide && !p.dead, s = rc.small ? 0.86 : 1;
  const top = rc.top || '#d62a35', legs = rc.legs || '#2f3b5c', shoe = rc.shoe || '#ffffff';
  ctx.save(); ctx.translate(x, feetY); ctx.scale(s, s);
  if (p.ghost) ctx.globalAlpha *= 0.5;
  if (p.blink) ctx.globalAlpha *= 0.45;
  if (p.squash) ctx.scale(1 + p.squash * 0.5, 1 - p.squash * 0.6);
  if (p.dead) ctx.rotate(-Math.min(1.5, (p.deadT || 0) * 3));
  if (p.slide) { ctx.translate(-6, 0); ctx.rotate(-1.18); ctx.translate(0, 18); }
  if (p.flip > 0) { ctx.translate(0, -70); ctx.rotate(-(1 - p.flip / 0.42) * Math.PI * 2); ctx.translate(0, 70); }
  const bob = run ? -Math.abs(Math.sin(t)) * 7 : 0, lean = run ? 0.16 : p.air ? 0.06 : 0;
  const hip = [0, -62 + bob], sh = [hip[0] + Math.sin(lean) * 46, hip[1] - 46];
  const sw = run ? Math.sin(t) * 0.75 : p.air ? 0.5 : p.slide ? -1.2 : 0.1;
  const leg = (ang, bend, dark) => { const k = limb(hip[0], hip[1], ang, 30), f = limb(k[0], k[1], ang + bend, 30), c = dark ? shade(legs, -0.3) : legs; seg(hip[0], hip[1], k[0], k[1], 13, c); seg(k[0], k[1], f[0], f[1], 11.5, c);
    ctx.save(); ctx.translate(f[0] + 6, f[1] + 3); ctx.fillStyle = '#120a10'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 8, 0, 0, 7); ctx.fill(); ctx.fillStyle = dark ? shade(shoe, -0.3) : shoe; ctx.beginPath(); ctx.ellipse(0, -1, 13, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = rc.col; ctx.fillRect(-8, -1, 14, 2.2); ctx.restore(); };
  const arm = (ang, dark) => { const e = limb(sh[0], sh[1] + 6, ang, 24), h = limb(e[0], e[1], ang - 1.2, 22), c = dark ? shade(top, -0.35) : top; seg(sh[0], sh[1] + 6, e[0], e[1], 11, c); seg(e[0], e[1], h[0], h[1], 10, c); ctx.fillStyle = rc.suit ? '#16161c' : '#8a5a3a'; ctx.beginPath(); ctx.arc(h[0], h[1], 5.5, 0, 7); ctx.fill(); };
  leg(-sw, run ? Math.max(0, -Math.sin(t)) * 1.1 + 0.1 : p.air ? 1.0 : 0.15, true);
  arm(sw * 0.9, true);
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean);
  ctx.fillStyle = shade(legs, -0.2); ctx.beginPath(); ctx.roundRect(-15, -6, 30, 13, 5); ctx.fill();
  const jg = ctx.createLinearGradient(-18, 0, 18, 0); jg.addColorStop(0, shade(top, -0.3)); jg.addColorStop(0.5, top); jg.addColorStop(1, shade(top, -0.12));
  ctx.fillStyle = jg; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-17, -52, 34, 54, 10); ctx.fill(); ctx.stroke();
  if (rc.suit) { ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.moveTo(-7, -52); ctx.lineTo(0, -34); ctx.lineTo(7, -52); ctx.fill(); ctx.fillStyle = '#00e6ff'; ctx.beginPath(); ctx.moveTo(-2.5, -48); ctx.lineTo(2.5, -48); ctx.lineTo(3.5, -26); ctx.lineTo(0, -21); ctx.lineTo(-3.5, -26); ctx.fill(); }
  else { ctx.fillStyle = rc.col; ctx.fillRect(-17, -22, 34, 4); }
  ctx.restore();
  leg(sw, run ? Math.max(0, Math.sin(t)) * 1.1 + 0.1 : p.air ? 0.8 : 0.1, false);
  arm(-sw * 0.9, false);
  const im = runnerImg(id), r = 25, hx = sh[0] + 5, hy = sh[1] - 20;
  if (id === 'perci' && im && im.complete && im.naturalWidth) { const hw = 66, hh = hw * im.naturalHeight / im.naturalWidth; ctx.drawImage(im, sh[0] - hw / 2 + 6, sh[1] - hh + 11, hw, hh); }
  else { ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, r, 0, 7); ctx.clip(); ctx.fillStyle = rc.col; ctx.fillRect(hx - r, hy - r, r * 2, r * 2); if (im && im.complete && im.naturalWidth) ctx.drawImage(im, hx - r, hy - r, r * 2, r * 2); ctx.restore();
    ctx.strokeStyle = '#120a10'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(hx, hy, r, 0, 7); ctx.stroke(); ctx.strokeStyle = rc.col; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(hx, hy, r + 2.5, 0, 7); ctx.stroke(); }
  ctx.restore();
}
function charsView() {
  const el = $('charList'); el.innerHTML = '';
  for (const id of RUNNER_IDS) {
    const rc = RUNNERS[id], b = document.createElement('button'); b.className = 'chr' + (SAVE.char === id ? ' on' : '');
    b.innerHTML = `<span class="cimg" style="border-color:${rc.col}"><img src="${id === 'perci' ? 'perci_head.png' : '../perci-game/assets/' + id + '.png'}" alt=""></span><b>${rc.name}</b><small>${id === 'perci' ? 'On crutches. ' : ''}${rc.tag}</small>`;
    b.onclick = () => { SAVE.char = id; store.set('zev_cd_char', id); charsView(); menuStats(); };
    el.appendChild(b);
  }
}

/* ---------------- ONLINE RACE: everyone runs the same road at the same time ----------------
   One lobby (Supabase Realtime channel crutch-race-1, presence = who is here). Up to 6 per race.
   When 2+ players are READY the host (earliest ready) sends a start with a shared seed, so every
   obstacle and bill is in the same place for everyone. Opponents show as see-through ghosts.
   One life each, no revives. Farthest distance wins. */
const NET = { sb: null, ch: null, me: Math.random().toString(36).slice(2, 10), on: false, ready: false, racing: false, ids: [], others: new Map(), seed: 0, lastSend: 0, startT: 0, results: null, at: 0 };
let RNG = Math.random;
const rndR = (a, b) => a + RNG() * (b - a);
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const netName = () => (store.get('zev_cd_name', '') || ('RUNNER' + NET.me.slice(0, 3))).toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 12) || 'RUNNER';
async function netClient() {
  if (NET.sb) return NET.sb;
  if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  NET.sb = window.supabase.createClient(LB.url, LB.key, { realtime: { params: { eventsPerSecond: 15 } } }); return NET.sb;
}
const netMeta = () => ({ name: netName(), char: SAVE.char, ready: NET.ready, racing: NET.racing, at: NET.at });
async function netJoin() {
  showOv('sOnline'); NET.ready = false; NET.racing = false; netDraw('Connecting…');
  if (NET.ch) { NET.ch.track(netMeta()).catch(() => {}); netSync(); return; }
  try { await netClient(); } catch (e) { netDraw("Couldn't connect. Check your internet and try again."); return; }
  NET.at = Date.now();
  NET.ch = NET.sb.channel('crutch-race-1', { config: { broadcast: { self: false }, presence: { key: NET.me } } });
  NET.ch.on('presence', { event: 'sync' }, netSync);
  NET.ch.on('broadcast', { event: 'm' }, ({ payload }) => netMsg(payload));
  NET.ch.subscribe(async (st) => { if (st === 'SUBSCRIBED') { NET.on = true; await NET.ch.track(netMeta()); netSync(); } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') netDraw('Connection lost. Tap LEAVE and try again.'); });
}
function netLeave() { NET.ready = false; NET.racing = false; if (NET.ch) { try { NET.ch.untrack(); NET.sb.removeChannel(NET.ch); } catch (e) {} } NET.ch = null; NET.on = false; NET.others.clear(); clearTimeout(NET.autoT); }
function netPeople() { const st = NET.ch ? NET.ch.presenceState() : {}; return Object.entries(st).map(([id, a]) => Object.assign({ id }, a[a.length - 1] || {})); }
function netSync() {
  if (!NET.ch) return; const ppl = netPeople();
  for (const [id, o] of NET.others) if (!ppl.some((p) => p.id === id) && !o.out) { o.out = true; o.left = true; }   // a racer who left counts as out
  if ($('sOnline').classList.contains('on')) netDraw();
  netMaybeStart(ppl);
  if (NET.racing) netCheckEnd();
}
function netDraw(msg) {
  const ppl = NET.ch ? netPeople() : [], ready = ppl.filter((p) => p.ready && !p.racing), racing = ppl.filter((p) => p.racing);
  $('onList').innerHTML = ppl.length ? ppl.sort((a, b) => a.at - b.at).map((p) => { const rc = RUNNERS[p.char] || RUNNERS.perci; return `<li><span class="dot" style="background:${rc.col}"></span><b>${p.name || 'RUNNER'}</b> <small>${rc.name}</small> <em>${p.racing ? 'RACING' : p.ready ? 'READY ✓' : 'not ready'}</em>${p.id === NET.me ? ' <small>(you)</small>' : ''}</li>`; }).join('') : '<li>Nobody here yet.</li>';
  $('onMsg').textContent = msg || (racing.length && !NET.racing ? 'A race is on. You can join the next one.' : ready.length >= 2 ? 'Starting soon…' : NET.ready ? 'Waiting for one more runner to get ready…' : 'Tap READY. The race starts when 2 or more runners are ready (max 6).');
  $('bOnReady').textContent = NET.ready ? 'NOT READY' : 'READY';
  $('onName').value = netName(); $('onChar').textContent = RUNNERS[SAVE.char].name;
}
function netSend(m) { if (NET.ch && NET.on) NET.ch.send({ type: 'broadcast', event: 'm', payload: Object.assign({ from: NET.me }, m) }); }
function netMaybeStart(ppl) {
  clearTimeout(NET.autoT); if (NET.racing) return;
  const ready = ppl.filter((p) => p.ready && !p.racing).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  if (ready.length < 2 || ppl.some((p) => p.racing)) return;
  if (ready[0].id !== NET.me) return;   // the host starts it
  NET.autoT = setTimeout(() => { const ids = ready.slice(0, 6).map((p) => p.id), seed = (Math.random() * 2 ** 31) | 0, at = Date.now() + 3200; const m = { t: 'start', ids, seed, at }; netSend(m); netMsg(Object.assign({ from: NET.me }, m)); }, 1800);
}
function netMsg(m) {
  if (!m) return;
  if (m.t === 'start') { if (!m.ids.includes(NET.me) || NET.racing) return; NET.ids = m.ids; NET.seed = m.seed; NET.others.clear(); for (const id of m.ids) if (id !== NET.me) { const p = netPeople().find((x) => x.id === id) || {}; NET.others.set(id, { name: p.name || 'RUNNER', char: p.char || 'perci', m: 0, py: 0, air: false, slide: false, out: false, t: 0 }); } NET.racing = true; NET.ready = false; NET.results = null; if (NET.ch) NET.ch.track(netMeta()).catch(() => {}); setTimeout(() => startRun('online'), Math.max(0, m.at - Date.now() - 1800)); return; }
  const o = NET.others.get(m.from); if (!o) return;
  if (m.t === 'pos') { o.m = m.m; o.py = m.py; o.air = m.air; o.slide = m.slide; o.t = performance.now(); }
  else if (m.t === 'out') { o.m = m.m; o.out = true; netCheckEnd(); }
}
function netTick() {   // send my position ~6 times a second while racing
  if (G.mode !== 'online' || !NET.racing) return; const now = performance.now();
  if (now - NET.lastSend > 160) { NET.lastSend = now; netSend({ t: 'pos', m: +meters().toFixed(1), py: Math.round(G.py), air: G.air, slide: G.slideT > 0 }); }
}
function netCheckEnd() {
  if (!NET.racing || G.state !== 'over') return;
  if ([...NET.others.values()].every((o) => o.out)) netResults(true);
  else netResults(false);
}
function netResults(final) {
  const rows = [{ name: netName() + ' (YOU)', char: SAVE.char, m: NET.myM || 0, out: true, me: true }, ...[...NET.others.values()].map((o) => ({ name: o.name, char: o.char, m: Math.floor(o.m), out: o.out, left: o.left }))].sort((a, b) => b.m - a.m);
  const place = rows.findIndex((r) => r.me) + 1;
  $('oOnline').style.display = ''; $('oOnline').innerHTML = `<b>${final ? (place === 1 ? '🏆 YOU WON THE RACE!' : 'YOU PLACED #' + place) : 'Waiting for the others to finish…'}</b><ol>${rows.map((r) => `<li${r.me ? ' class="me"' : ''}><span class="dot" style="background:${(RUNNERS[r.char] || RUNNERS.perci).col}"></span>${r.name} <b>${fmt(r.m)}m</b>${r.out ? '' : ' <small>still running…</small>'}${r.left ? ' <small>left</small>' : ''}</li>`).join('')}</ol>`;
  if (final) { NET.racing = false; if (NET.ch) NET.ch.track(netMeta()).catch(() => {}); if (place === 1 && rows.length > 1) { SAVE.cash += 100; persist(); $('oOnline').innerHTML += '<small>Winner bonus: +$100</small>'; } }
}
function drawGhosts() {
  if (G.mode !== 'online') return;
  for (const [, o] of NET.others) {
    if (o.out && o.m * 50 < G.dist - VW) continue;
    const sx = PX + (o.m * 50 - G.dist); if (sx < -80 || sx > VW + 80) continue;
    runnerFigure(sx, GY - o.py, o.char, { t: G.t * 11 + o.m * 0.3, air: o.air, slide: o.slide, dead: o.out, ghost: true });
    ctx.save(); ctx.globalAlpha = 0.8; ctx.font = 'bold 12px Poppins'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.strokeText(o.name, sx + 6, GY - o.py - 170); ctx.fillText(o.name, sx + 6, GY - o.py - 170); ctx.restore();
  }
}
function netStandings() {
  if (G.mode !== 'online') return '';
  const me = meters(), all = [{ m: me, me: true }, ...[...NET.others.values()].map((o) => ({ m: o.m, out: o.out }))].sort((a, b) => b.m - a.m);
  return '#' + (all.findIndex((r) => r.me) + 1) + ' of ' + all.length + ' · ' + all.filter((r) => !r.out).length + ' alive';
}

function drawSceneObs(o, k, sx, by) {
  if (k === 'fence') { rr(sx + 4, by - o.h, 10, o.h, 2, '#6a4a2a', '#120a10'); rr(sx + o.w - 14, by - o.h + 10, 10, o.h - 10, 2, '#6a4a2a', '#120a10'); ctx.save(); ctx.translate(sx + o.w / 2, by - o.h * 0.7); ctx.rotate(-0.1); rr(-o.w / 2 - 4, -6, o.w + 8, 11, 2, '#9a6a3a', '#120a10'); ctx.rotate(0.2); rr(-o.w / 2, 16, o.w, 10, 2, '#9a6a3a', '#120a10'); ctx.restore(); }
  else if (k === 'tumble') { const r = o.w / 2; ctx.save(); ctx.translate(sx + r, by - o.h / 2); ctx.rotate(-G.t * 7); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2.5; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(0, 0, r * (0.5 + ((i * 37) % 10) / 20), r * 0.38, i * 0.7, 0, 7); ctx.stroke(); } ctx.strokeStyle = '#5a4220'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, 7); ctx.stroke(); ctx.restore(); }
  else if (k === 'barrels') { for (let i = 0; i < 3; i++) { const y = by - (i + 1) * (o.h / 3), dx = (i % 2) * 4; rr(sx + dx, y, o.w - 4, o.h / 3 - 3, 8, i === 1 ? '#2f5f9a' : '#a8402a', '#120a10'); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(sx + dx, y + 12, o.w - 4, 4); ctx.fillRect(sx + dx, y + o.h / 3 - 18, o.w - 4, 4); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(sx + 10 + dx, y + 4, 8, o.h / 3 - 12); } }
  else if (k === 'cow') {
    const y = by - o.h / 2 + Math.sin(G.t * 5 + o.x) * 6; ctx.save(); ctx.translate(sx + o.w / 2, y); ctx.rotate(Math.sin(G.t * 3 + o.x) * 0.35);
    for (const lx of [-24, -10, 14, 26]) line(lx, 8, lx + (lx > 0 ? 7 : -7), 24, 5, '#120a10');
    ctx.fillStyle = '#f4f2ee'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, 0, 34, 16, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#120a10'; ctx.beginPath(); ctx.ellipse(-8, -3, 9, 7, 0.4, 0, 7); ctx.ellipse(14, 4, 8, 6, -0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4f2ee'; ctx.beginPath(); ctx.ellipse(-40, -6, 12, 10, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f0a0a8'; ctx.beginPath(); ctx.ellipse(-48, -2, 6, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#120a10'; ctx.beginPath(); ctx.arc(-40, -10, 2, 0, 7); ctx.fill(); ctx.restore();
    for (let i = 1; i < 4; i++) line(sx + o.w + i * 14, y + Math.sin(G.t * 9 + i) * 4, sx + o.w + i * 14 + 10, y, 2, 'rgba(200,210,190,0.6)');
  }
  else if (k === 'sheet') { const y = by - o.h / 2 + Math.sin(G.t * 7 + o.x) * 8; ctx.save(); ctx.translate(sx + o.w / 2, y); ctx.rotate(Math.sin(G.t * 4 + o.x) * 0.3); rr(-o.w / 2, -o.h / 2, o.w, o.h, 3, '#9aa2a8', '#120a10'); ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let j = -o.w / 2 + 8; j < o.w / 2; j += 12) ctx.fillRect(j, -o.h / 2 + 3, 4, o.h - 6); ctx.restore(); }
  else if (k === 'snowman') { const cx = sx + o.w / 2; line(cx - 14, by - 46, cx - 30, by - 58, 3, '#5a3a20'); line(cx + 14, by - 46, cx + 28, by - 60, 3, '#5a3a20'); ctx.fillStyle = '#f6f9ff'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; for (const [cy, r] of [[by - 19, 19], [by - 47, 15], [by - 66, 11]]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke(); } ctx.fillStyle = '#ff7b00'; ctx.beginPath(); ctx.moveTo(cx - 2, by - 67); ctx.lineTo(cx - 17, by - 64); ctx.lineTo(cx - 2, by - 62); ctx.fill(); ctx.fillStyle = '#120a10'; ctx.beginPath(); ctx.arc(cx - 4, by - 70, 1.8, 0, 7); ctx.arc(cx + 4, by - 70, 1.8, 0, 7); ctx.arc(cx, by - 50, 1.8, 0, 7); ctx.arc(cx, by - 42, 1.8, 0, 7); ctx.fill(); ctx.fillStyle = '#d62a35'; ctx.fillRect(cx - 13, by - 58, 26, 6); ctx.fillRect(cx + 5, by - 58, 6, 15); }
  else if (k === 'sled') { line(sx + 2, by - 3, sx + o.w - 8, by - 3, 4, '#c8d0da'); ctx.strokeStyle = '#c8d0da'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(sx + o.w - 8, by - 11, 8, Math.PI / 2, -Math.PI / 2, true); ctx.stroke(); line(sx + 14, by - 3, sx + 14, by - o.h + 10, 4, '#5a3a20'); line(sx + o.w - 24, by - 3, sx + o.w - 24, by - o.h + 10, 4, '#5a3a20'); rr(sx + 4, by - o.h, o.w - 14, 12, 4, '#d62a35', '#120a10'); }
  else if (k === 'icewall') { for (let i = 0; i < 4; i++) { const y = by - (i + 1) * (o.h / 4), dx = i % 2 ? 4 : 0; rr(sx + dx, y, o.w - 4, o.h / 4 - 3, 6, '#bfe0f4', '#3a6a9a'); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(sx + 8 + dx, y + 5, o.w * 0.4, 4); } ctx.fillStyle = '#f6f9ff'; ctx.beginPath(); ctx.ellipse(sx + o.w / 2, by - o.h, o.w / 2 + 4, 9, 0, 0, 7); ctx.fill(); }
  else if (k === 'ac') { rr(sx, by - o.h, o.w, o.h, 6, '#b8bcc4', '#120a10'); ctx.fillStyle = '#2a2a32'; ctx.beginPath(); ctx.arc(sx + o.w / 2, by - o.h / 2 + 4, o.h * 0.32, 0, 7); ctx.fill(); ctx.save(); ctx.translate(sx + o.w / 2, by - o.h / 2 + 4); ctx.rotate(G.t * 14); ctx.fillStyle = '#8a8e98'; for (let i = 0; i < 3; i++) { ctx.rotate(2.094); ctx.beginPath(); ctx.ellipse(0, -8, 4, 9, 0, 0, 7); ctx.fill(); } ctx.restore(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; for (let j = sx + 6; j < sx + o.w - 4; j += 6) { ctx.beginPath(); ctx.moveTo(j, by - o.h + 4); ctx.lineTo(j, by - o.h + 10); ctx.stroke(); } }
  else if (k === 'vent') { rr(sx + 12, by - o.h + 14, o.w - 24, o.h - 14, 3, '#8a8e98', '#120a10'); ctx.fillStyle = '#9aa0aa'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(sx + o.w / 2, by - o.h + 14, o.w / 2, 14, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (k === 'chimney') { rr(sx, by - o.h, o.w, o.h, 2, '#8a3a2e', '#120a10'); ctx.fillStyle = 'rgba(0,0,0,0.28)'; for (let y = by - o.h + 12, r = 0; y < by; y += 12, r++) { ctx.fillRect(sx, y, o.w, 2); for (let j = sx + (r % 2 ? 0 : 10); j < sx + o.w; j += 20) ctx.fillRect(j, y, 2, 12); } rr(sx - 6, by - o.h - 10, o.w + 12, 14, 2, '#5a2620', '#120a10'); const ga = ctx.globalAlpha; for (let i = 0; i < 3; i++) { ctx.globalAlpha = ga * (0.35 - i * 0.1); ctx.fillStyle = '#bbb'; ctx.beginPath(); ctx.arc(sx + o.w / 2 + i * 14 + Math.sin(G.t * 2 + i) * 4, by - o.h - 24 - i * 18, 10 + i * 5, 0, 7); ctx.fill(); } ctx.globalAlpha = ga; }
  else if (k === 'cube') { const j = Math.sin(G.t * 23 + o.x) > 0.7 ? 5 : 0; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,60,200,0.8)'; ctx.strokeRect(sx - j, by - o.h, o.w, o.h); ctx.strokeStyle = 'rgba(0,230,255,0.8)'; ctx.strokeRect(sx + j, by - o.h, o.w, o.h); rr(sx, by - o.h, o.w, o.h, 4, 'rgba(10,4,24,0.9)', '#00e6ff'); ctx.fillStyle = '#00e6ff'; ctx.font = '30px Anton, Impact'; ctx.textAlign = 'center'; ctx.fillText('?', sx + o.w / 2, by - o.h / 2 + 11); ctx.textAlign = 'left'; }
  else if (k === 'cursor') { if (Math.floor(G.t * 3) % 2) ctx.drawImage(glow('rgba(0,230,255,0.75)'), sx - 24, by - o.h - 24, o.w + 48, o.h + 48); rr(sx, by - o.h, o.w, o.h, 3, '#e8fbff', '#00a8c8'); }
  else if (k === 'pillar') { rr(sx, by - o.h, o.w, o.h, 4, '#0c0418', '#ff3cc8'); ctx.save(); ctx.beginPath(); ctx.rect(sx + 3, by - o.h + 3, o.w - 6, o.h - 6); ctx.clip(); ctx.fillStyle = '#00e6ff'; ctx.font = '14px monospace'; const ga = ctx.globalAlpha; for (let c = 0; c < 4; c++) for (let r = 0; r < 12; r++) { ctx.globalAlpha = ga * (0.4 + ((r + c) % 3) * 0.2); ctx.fillText((r * 7 + c * 3) % 2 ? '1' : '0', sx + 6 + c * 14, by - o.h + ((r * 16 + G.t * 90 + c * 37) % (o.h + 16))); } ctx.restore(); }
  else if (k === 'error') { const y = by - o.h + Math.sin(G.t * 5 + o.x) * 3; rr(sx, y, o.w, o.h, 4, '#d8d8e0', '#120a10'); ctx.fillStyle = '#1a3aa8'; ctx.fillRect(sx + 2, y + 2, o.w - 4, 12); ctx.fillStyle = '#d62a35'; ctx.fillRect(sx + o.w - 14, y + 3, 10, 10); ctx.fillStyle = '#120a10'; ctx.font = '18px Anton, Impact'; ctx.textAlign = 'center'; ctx.fillText('ERROR 1987', sx + o.w / 2, y + 36); ctx.textAlign = 'left'; }
  else return false;
  return true;
}

/* ---------------- DADDY TIME: Perci's house, his two youngest boys and all their stuff ----------------
   The boys are never knocked over: run into one and he just laughs ("AGAIN!") while Perci loses a heart.
   Toys can go flying. Three hearts (patience); out of hearts = NAP TIME. */
function houseSky(x, w, h) {
  x.fillStyle = vgrad(x, 0, h, [[0, '#cdb491'], [0.6, '#bc9c76'], [1, '#9c7c5a']]); x.fillRect(0, 0, w, h);
  blob(x, w * 0.86, h * 0.45, Math.max(w, h) * 0.55, 'rgba(255,170,70,0.55)', 'rgba(255,150,60,0)');
  x.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < w; i += 46) x.fillRect(i, 0, 2, h);
}
function houseTile(x, layer, g, hgt, R) {
  if (layer === 'far') {
    // doorway, framed photos, crayon drawings, a window with the night outside, light switch
    x.fillStyle = '#efe6d8'; x.fillRect(80, g - 330, 150, 330); x.fillStyle = '#120c12'; x.fillRect(96, g - 314, 118, 314);
    x.fillStyle = 'rgba(80,60,110,0.6)'; x.beginPath(); x.ellipse(150, g - 20, 40, 10, 0, 0, 7); x.fill();
    const wx = 640; x.fillStyle = '#f2ece0'; x.fillRect(wx - 10, g - 360, 200, 170); x.fillStyle = vgrad(x, g - 350, g - 200, [[0, '#0c0a24'], [1, '#2a1a4a']]); x.fillRect(wx, g - 350, 180, 150);
    blob(x, wx + 140, g - 315, 16, '#fff8e0', '#d9cfa8'); x.fillStyle = '#ffffff'; for (let i = 0; i < 12; i++) x.fillRect(wx + R() * 180, g - 350 + R() * 120, 2, 2);
    x.fillStyle = '#f2ece0'; x.fillRect(wx + 86, g - 350, 8, 150); x.fillRect(wx, g - 280, 180, 8);
    x.fillStyle = '#3a7aa8'; x.fillRect(wx - 40, g - 380, 40, 210); x.fillRect(wx + 180, g - 380, 40, 210); x.fillStyle = '#2f6a92'; for (let i = 0; i < 4; i++) { x.fillRect(wx - 36 + i * 9, g - 380, 3, 210); x.fillRect(wx + 184 + i * 9, g - 380, 3, 210); }
    for (const [px, py, pw, ph, c] of [[360, 300, 90, 70, '#2a6a8a'], [470, 260, 60, 80, '#a83a3a'], [1040, 320, 110, 80, '#4a8a3a'], [1200, 280, 70, 90, '#c07a20']]) {
      x.fillStyle = '#3a2a1e'; x.fillRect(px - 6, g - py - 6, pw + 12, ph + 12); x.fillStyle = c; x.fillRect(px, g - py, pw, ph);
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.arc(px + pw * 0.4, g - py + ph * 0.45, Math.min(pw, ph) * 0.22, 0, 7); x.fill();
    }
    for (let i = 0; i < 5; i++) {   // crayon drawings taped to the wall
      const px = 860 + i * 70 + R() * 20, py = g - 210 - R() * 40; x.save(); x.translate(px, py); x.rotate((R() - 0.5) * 0.3);
      x.fillStyle = '#fbfbf4'; x.fillRect(-26, -20, 52, 40); x.strokeStyle = ['#d62a35', '#2f6fd6', '#2a9e5c', '#7b2fd0', '#ff7b00'][i]; x.lineWidth = 3;
      x.beginPath(); x.arc(-8, 2, 9, 0, 7); x.moveTo(6, 14); x.lineTo(12, -10); x.lineTo(18, 14); x.stroke(); x.fillStyle = '#e8d070'; x.fillRect(-4, -24, 10, 7); x.restore();
    }
    x.fillStyle = '#f4f0e8'; x.fillRect(1420, g - 190, 18, 30);
    x.fillStyle = '#e8dccb'; x.fillRect(0, g - 22, TW, 22); x.fillStyle = 'rgba(0,0,0,0.15)'; x.fillRect(0, g - 22, TW, 3);
  } else if (layer === 'mid') {
    // fridge-tall dresser, bunk bed, gray couch, toy shelf with bins, TV playing cartoons
    x.fillStyle = vgrad(x, g - 300, g, [[0, '#3a3a44'], [1, '#22222a']]); x.fillRect(40, g - 300, 120, 300); x.fillStyle = '#4a4a56'; x.fillRect(48, g - 292, 104, 4);
    x.fillStyle = '#d62a35'; x.beginPath(); x.arc(70, g - 240, 14, 0, 7); x.fill(); x.fillStyle = '#ffd6c0'; x.beginPath(); x.arc(70, g - 244, 7, 0, 7); x.fill();
    const bx = 260; x.fillStyle = '#7a5230'; x.fillRect(bx, g - 260, 12, 260); x.fillRect(bx + 260, g - 260, 12, 260); x.fillRect(bx, g - 160, 272, 14); x.fillRect(bx, g - 40, 272, 14);
    x.fillStyle = '#2f6fd6'; x.fillRect(bx + 12, g - 178, 248, 20); x.fillStyle = '#2a9e5c'; x.fillRect(bx + 12, g - 58, 248, 20);
    x.fillStyle = '#f4f0e8'; x.beginPath(); x.ellipse(bx + 50, g - 184, 28, 10, 0, 0, 7); x.ellipse(bx + 50, g - 64, 28, 10, 0, 0, 7); x.fill();
    x.strokeStyle = '#7a5230'; x.lineWidth = 6; for (let y = g - 150; y < g - 40; y += 24) { x.beginPath(); x.moveTo(bx + 230, y); x.lineTo(bx + 262, y); x.stroke(); }
    const cx = 640; x.fillStyle = vgrad(x, g - 120, g, [[0, '#6a6a78'], [1, '#44444e']]); x.beginPath(); x.roundRect(cx, g - 120, 300, 100, 16); x.fill();
    x.fillStyle = '#7a7a88'; x.beginPath(); x.roundRect(cx + 16, g - 70, 268, 44, 10); x.fill(); x.fillStyle = '#5a5a66'; x.fillRect(cx - 10, g - 96, 30, 80); x.fillRect(cx + 280, g - 96, 30, 80);
    x.fillStyle = '#ff7b00'; x.beginPath(); x.ellipse(cx + 80, g - 80, 26, 18, -0.3, 0, 7); x.fill(); x.fillStyle = '#7b2fd0'; x.beginPath(); x.ellipse(cx + 200, g - 82, 22, 16, 0.4, 0, 7); x.fill();
    const sx = 1040; x.fillStyle = '#e8e0d0'; x.fillRect(sx, g - 200, 220, 200); x.fillStyle = '#cfc5b2';
    for (let r = 0; r < 3; r++) { x.fillRect(sx, g - 200 + r * 66, 220, 6); for (let c = 0; c < 3; c++) { x.fillStyle = ['#ff5a6a', '#3fbfe0', '#ffd60a', '#7cff6b', '#c070ff', '#ff9a3a'][(r * 3 + c) % 6]; x.fillRect(sx + 10 + c * 70, g - 190 + r * 66, 60, 50); x.fillStyle = 'rgba(0,0,0,0.15)'; x.fillRect(sx + 10 + c * 70, g - 160 + r * 66, 60, 4); x.fillStyle = '#cfc5b2'; } }
    const tx = 1340; x.fillStyle = '#2a2622'; x.fillRect(tx, g - 90, 200, 90); x.fillStyle = '#111'; x.fillRect(tx + 10, g - 250, 180, 120); x.fillStyle = '#ffd36a'; x.fillRect(tx + 18, g - 242, 164, 104);
    x.fillStyle = '#ff5ac8'; x.beginPath(); x.arc(tx + 70, g - 196, 22, 0, 7); x.fill(); x.fillStyle = '#3fbfe0'; x.beginPath(); x.arc(tx + 130, g - 186, 18, 0, 7); x.fill();
    blob(x, tx + 100, g - 190, 160, 'rgba(255,220,140,0.25)', 'rgba(255,220,140,0)');
    x.fillStyle = vgrad(x, g - 300, g, [[0, 'rgba(255,170,90,0.08)'], [1, 'rgba(60,30,10,0.18)']]); x.fillRect(0, g - 300, TW, 300);
  } else if (layer === 'near') {
    // toy bins, a play tunnel, laundry piles, the strawberry pillow, a plush pile
    for (let i = 0; i < 6; i++) {
      const px = 40 + i * 270 + R() * 60, k = i % 3;
      if (k === 0) { x.fillStyle = ['#ff5a6a', '#3fbfe0', '#ffd60a'][i % 3]; x.beginPath(); x.roundRect(px, g - 64, 96, 64, 8); x.fill(); x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(px, g - 64, 96, 8); for (let j = 0; j < 4; j++) { x.fillStyle = ['#7cff6b', '#c070ff', '#ff9a3a', '#2f6fd6'][j]; x.beginPath(); x.arc(px + 16 + j * 22, g - 66, 11, Math.PI, 0); x.fill(); } }
      if (k === 1) { const cols = ['#1d3a8a', '#e04060', '#f4f0e8', '#2a9e5c', '#ffd60a']; for (let j = 0; j < 9; j++) { x.fillStyle = cols[j % 5]; x.beginPath(); x.ellipse(px + 20 + R() * 80, g - 14 - R() * 26, 22 + R() * 14, 10 + R() * 8, R() * 2, 0, 7); x.fill(); } }
      if (k === 2) { x.fillStyle = '#3ec0b4'; x.beginPath(); x.ellipse(px + 60, g - 40, 70, 40, 0, 0, 7); x.fill(); x.fillStyle = '#ff5a8a'; for (let j = 0; j < 12; j++) { x.beginPath(); x.arc(px + 10 + R() * 100, g - 60 + R() * 40, 4, 0, 7); x.fill(); } x.fillStyle = '#2a9e5c'; for (let j = 0; j < 6; j++) x.fillRect(px + 14 + R() * 90, g - 66 + R() * 40, 6, 4); }
    }
  } else {
    // dark speckled carpet + a foam alphabet mat
    x.fillStyle = vgrad(x, g, g + hgt, [[0, '#3a302c'], [1, '#1f1a18']]); x.fillRect(0, g, TW, hgt);
    for (let i = 0; i < 1600; i++) { x.fillStyle = R() < 0.5 ? 'rgba(120,100,90,0.35)' : 'rgba(10,8,8,0.4)'; x.fillRect(R() * TW, g + R() * hgt, 2, 2); }
    const mx = 500, cols = ['#ff5a6a', '#3fbfe0', '#ffd60a', '#7cff6b', '#c070ff', '#ff9a3a'];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) { x.fillStyle = cols[(r + c) % 6]; x.fillRect(mx + c * 70, g + 14 + r * 46, 68, 44); x.fillStyle = 'rgba(255,255,255,0.75)'; x.font = '26px Anton, Impact'; x.textAlign = 'center'; x.fillText('ABCDEFGHIJKLMNOP'[r * 8 + c], mx + c * 70 + 34, g + 46 + r * 46); }
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, g, TW, 5);
  }
}

/* the boys (drawn from Daddy's art: cyborg eye, glowing red lines, fresh sneakers) */
function kidEye(cx, cy, r) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 1.15, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#5a3418'; ctx.beginPath(); ctx.arc(cx + r * 0.15, cy + r * 0.1, r * 0.72, 0, 7); ctx.fill(); ctx.fillStyle = '#120a10'; ctx.beginPath(); ctx.arc(cx + r * 0.15, cy + r * 0.12, r * 0.4, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx - r * 0.1, cy - r * 0.25, r * 0.25, 0, 7); ctx.fill(); }
function cyberHalf(cx, cy, r, t) {
  ctx.fillStyle = '#8e939c'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + 2, cy - r); ctx.arc(cx, cy, r, -1.35, 1.1); ctx.lineTo(cx + 3, cy + r * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c9ced6'; ctx.fillRect(cx + r * 0.3, cy - r * 0.8, 3, r * 0.6);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow('rgba(255,40,40,0.9)'), cx + r * 0.42 - 14, cy - 2 - 14, 28, 28); ctx.restore();
  ctx.fillStyle = '#ff3030'; ctx.beginPath(); ctx.arc(cx + r * 0.42, cy - 2, r * 0.22, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe0e0'; ctx.beginPath(); ctx.arc(cx + r * 0.42, cy - 2, r * 0.08 + Math.sin(t * 6) * 0.6, 0, 7); ctx.fill();
}
function glowLine(x0, y0, x1, y1, w) { line(x0, y0, x1, y1, w + 3, 'rgba(255,40,40,0.35)'); line(x0, y0, x1, y1, w, '#ff4a3a'); }
function sneaker(x, y, s) { ctx.fillStyle = '#120a10'; ctx.beginPath(); ctx.ellipse(x, y, 13 * s, 7 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f4f0e8'; ctx.beginPath(); ctx.ellipse(x, y - 1, 11 * s, 5.5 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c81e32'; ctx.fillRect(x - 9 * s, y - 5 * s, 9 * s, 4 * s); ctx.fillStyle = '#111'; ctx.fillRect(x - 2 * s, y - 3 * s, 8 * s, 2 * s); ctx.fillStyle = '#ff5030'; ctx.fillRect(x - 11 * s, y + 3 * s, 22 * s, 2 * s); }
function nameTag(n, y, c) { if (G.state === 'title') return; ctx.font = '12px Anton, Impact'; const w = ctx.measureText(n).width + 12; ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-w / 2, y - 12, w, 16, 8); ctx.fill(); ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(n, 0, y + 1); ctx.textAlign = 'left'; }
function drawKidA(o) {   // Revi: red tee, cargo joggers, robot arms, pointing up ("you've got this")
  const cx = PX + (o.x - G.dist) + o.w / 2, by = GY, t = G.t + o.x * 0.01, runK = o.vx ? Math.sin(t * 12) : 0, bob = o.vx ? Math.abs(runK) * 3 : Math.sin(t * 3) * 1.5;
  ctx.save(); ctx.translate(cx, by - bob);
  for (const s of [-1, 1]) { const sw = runK * s * 8; line(s * 7, -60, s * 7 + sw, -10, 13, '#120a10'); line(s * 7, -60, s * 7 + sw, -10, 10, '#3a3640'); glowLine(s * 7 - 2, -54, s * 7 + sw - 2, -18, 1.6); ctx.fillStyle = '#8e939c'; ctx.beginPath(); ctx.arc(s * 7 + sw * 0.5, -34, 6, 0, 7); ctx.fill(); sneaker(s * 7 + sw + 3, -6, 0.9); }
  ctx.fillStyle = '#4a4650'; ctx.beginPath(); ctx.roundRect(-16, -70, 32, 14, 4); ctx.fill(); ctx.fillStyle = '#2a2630'; ctx.fillRect(-18, -64, 9, 10); ctx.fillStyle = '#e8e0d0'; ctx.font = 'bold 4px Poppins'; ctx.fillText('ZEV', -17, -58);
  const tg = ctx.createLinearGradient(-18, 0, 18, 0); tg.addColorStop(0, '#8a1218'); tg.addColorStop(0.5, '#c81e28'); tg.addColorStop(1, '#8a1218'); ctx.fillStyle = tg; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(-18, -104, 36, 38, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) ctx.fillRect(-8, -98 + i * 6, 16 - (i % 2) * 4, 2.5);
  const pointUp = !o.vx && Math.floor(t * 0.7) % 2 === 0;
  line(-17, -98, -26 - runK * 6, -72, 9, '#8e939c'); glowLine(-19, -94, -24 - runK * 5, -78, 1.5); ctx.fillStyle = '#5a5e66'; ctx.beginPath(); ctx.arc(-26 - runK * 6, -70, 5, 0, 7); ctx.fill();
  if (pointUp) { line(17, -98, 26, -124, 9, '#8e939c'); glowLine(19, -102, 25, -120, 1.5); ctx.fillStyle = '#5a5e66'; ctx.beginPath(); ctx.arc(26, -127, 5, 0, 7); ctx.fill(); line(26, -131, 26, -141, 3, '#c9ced6'); }
  else { line(17, -98, 26 + runK * 6, -72, 9, '#8e939c'); ctx.fillStyle = '#5a5e66'; ctx.beginPath(); ctx.arc(26 + runK * 6, -70, 5, 0, 7); ctx.fill(); }
  line(0, -104, 0, -110, 8, '#8e939c'); glowLine(-1, -104, -1, -110, 1.2);
  const hy = -126; ctx.fillStyle = '#a8653a'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, hy, 18, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1e140e'; ctx.beginPath(); ctx.arc(0, hy - 3, 18, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); ctx.strokeStyle = '#3a2618'; ctx.lineWidth = 2; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 6, hy - 20); ctx.lineTo(i * 7, hy - 8); ctx.stroke(); }
  ctx.fillStyle = '#1e140e'; ctx.beginPath(); ctx.arc(-15, hy + 4, 4, 0, 7); ctx.fill();
  kidEye(-7, hy + 1, 5); cyberHalf(0, hy, 18, t);
  ctx.strokeStyle = '#5a2a14'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(-4, hy + 8, 5, 0.3, Math.PI - 0.5); ctx.stroke();
  nameTag('REVI', hy - 26, '#c81e28');
  if (o.giggle > 0) { ctx.fillStyle = '#ffd60a'; ctx.font = '16px Anton, Impact'; ctx.textAlign = 'center'; ctx.fillText('HAHA!', 0, hy - 30 - (1.2 - o.giggle) * 20); ctx.textAlign = 'left'; }
  ctx.restore();
}
function drawKidB(o) {   // Tunka: puffer jacket, dino shorts, robot legs, glowing kicks, little arms hugging the jacket
  const cx = PX + (o.x - G.dist) + o.w / 2, by = GY, t = G.t + o.x * 0.01, wad = Math.sin(t * 8) * (o.vx ? 1 : 0.2);
  ctx.save(); ctx.translate(cx, by); ctx.rotate(wad * 0.06);
  for (const s of [-1, 1]) { line(s * 7, -36, s * 7 + wad * s * 3, -8, 11, '#120a10'); line(s * 7, -36, s * 7 + wad * s * 3, -8, 8.5, '#7a7e88'); glowLine(s * 7 - 2, -32, s * 7 + wad * s * 3 - 2, -12, 1.4); sneaker(s * 7 + wad * s * 3 + 2, -5, 0.78); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow('rgba(255,60,40,0.7)'), s * 7 - 14, -10, 28, 14); ctx.restore(); }
  ctx.fillStyle = '#b4b8c0'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-16, -46, 32, 16, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a4a5c'; for (const [dx, dy] of [[-9, -40], [3, -42], [-2, -35], [9, -36]]) { ctx.beginPath(); ctx.ellipse(-dx * 0 + dx, dy, 3.5, 2, 0, 0, 7); ctx.fill(); ctx.fillRect(dx + 2, dy - 3, 1.5, 2.5); }
  const jg = ctx.createLinearGradient(0, -78, 0, -44); jg.addColorStop(0, '#d0964a'); jg.addColorStop(1, '#94622a'); ctx.fillStyle = jg; ctx.beginPath(); ctx.roundRect(-21, -80, 42, 38, 14); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(80,40,10,0.45)'; ctx.lineWidth = 2; for (const y of [-70, -60, -52]) { ctx.beginPath(); ctx.moveTo(-19, y); ctx.lineTo(19, y); ctx.stroke(); }
  ctx.strokeStyle = '#d62a28'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-6, -78); ctx.lineTo(-2, -46); ctx.moveTo(6, -78); ctx.lineTo(2, -46); ctx.stroke();
  ctx.fillStyle = '#a8653a'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 7, -68, 5.5, 0, 7); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#2a2630'; ctx.beginPath(); ctx.roundRect(10, -76, 12, 9, 3); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.font = 'bold 4px Poppins'; ctx.fillText('ZEV', 11, -70);
  const hy = -96; ctx.fillStyle = '#a8653a'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, hy, 17, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1e140e'; ctx.beginPath(); ctx.arc(0, hy - 2, 17, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.strokeStyle = '#1e140e'; ctx.lineWidth = 3.5; for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(s * 10, hy - 12); ctx.quadraticCurveTo(s * (22 + k * 4), hy - 22 + k * 6 + Math.sin(t * 5 + k) * 2, s * (26 + k * 3), hy - 8 + k * 8); ctx.stroke(); ctx.fillStyle = '#d62a28'; ctx.beginPath(); ctx.arc(s * (26 + k * 3), hy - 8 + k * 8, 2.4, 0, 7); ctx.fill(); }
  kidEye(-6, hy + 2, 4.6); cyberHalf(0, hy, 17, t);
  ctx.fillStyle = '#7a3a24'; ctx.beginPath(); ctx.ellipse(-3, hy + 10, 3.5, 2, 0, 0, 7); ctx.fill();
  nameTag('TUNKA', hy - 30, '#b0782e');
  if (o.giggle > 0) { ctx.fillStyle = '#ffd60a'; ctx.font = '15px Anton, Impact'; ctx.textAlign = 'center'; ctx.fillText('AGAIN!', 0, hy - 30 - (1.2 - o.giggle) * 20); ctx.textAlign = 'left'; }
  ctx.restore();
}
function drawToy(o, sx, by) {
  const k = o.k, t = G.t;
  if (k === 'blocks') { const cols = ['#ff5a6a', '#3fbfe0', '#ffd60a', '#7cff6b', '#c070ff']; let i = 0; for (let r = 0; r < 2; r++) for (let c = 0; c < 2 - r; c++) { rr(sx + c * 24 + r * 12, by - 22 - r * 23, 22, 22, 3, cols[i++ % 5], '#120a10'); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '13px Anton, Impact'; ctx.textAlign = 'center'; ctx.fillText('ABC'[i % 3], sx + c * 24 + r * 12 + 11, by - 6 - r * 23); ctx.textAlign = 'left'; } }
  else if (k === 'dino') { ctx.fillStyle = '#3fae4a'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(sx + 30, by - 20, 22, 14, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(sx + 12, by - 24); ctx.quadraticCurveTo(sx + 2, by - 50, sx + 6, by - 44); ctx.lineTo(sx + 14, by - 40); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(sx + 6, by - 44, 9, 6, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#120a10'; ctx.beginPath(); ctx.arc(sx + 3, by - 46, 1.6, 0, 7); ctx.fill(); ctx.fillStyle = '#2a8a3a'; for (const lx of [18, 40]) ctx.fillRect(sx + lx, by - 10, 6, 10); ctx.fillStyle = '#ffd60a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(sx + 20 + i * 8, by - 33); ctx.lineTo(sx + 24 + i * 8, by - 40); ctx.lineTo(sx + 28 + i * 8, by - 33); ctx.fill(); } }
  else if (k === 'laundry') { const cols = ['#1d3a8a', '#e04060', '#f4f0e8', '#2a9e5c', '#7b2fd0']; for (let j = 0; j < 7; j++) { ctx.fillStyle = cols[j % 5]; ctx.beginPath(); ctx.ellipse(sx + 14 + (j * 13) % 56, by - 10 - (j % 3) * 9, 18, 9, (j % 2) * 0.6, 0, 7); ctx.fill(); } ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx + o.w / 2, by - 16, o.w / 2, 18, 0, Math.PI, 0); ctx.stroke(); }
  else if (k === 'ball') { const y = by - o.h / 2; ctx.fillStyle = '#2f7af0'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(sx + o.w / 2, y, o.w / 2, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5a9cff'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(sx + o.w / 2 + Math.cos(i * 0.7 + t) * 13, y + Math.sin(i * 1.3) * 12, 4, 0, 7); ctx.fill(); } }
  else if (k === 'truck') { rr(sx, by - 30, o.w, 18, 4, '#ffd60a', '#120a10'); rr(sx + 4, by - 44, 26, 16, 3, '#ff7b00', '#120a10'); ctx.fillStyle = '#9fdcff'; ctx.fillRect(sx + 8, by - 40, 14, 8); ctx.fillStyle = '#120a10'; for (const wx of [12, o.w - 12]) { ctx.save(); ctx.translate(sx + wx, by - 8); ctx.rotate(t * 10); ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#888'; ctx.fillRect(-1, -6, 2, 12); ctx.restore(); ctx.fillStyle = '#120a10'; } }
  else if (k === 'legos') { const cols = ['#ff3030', '#2f6fd6', '#ffd60a', '#2a9e5c']; for (let j = 0; j < 7; j++) { const lx = sx + j * 10, ly = by - 8 - (j % 2) * 8; rr(lx, ly, 14, 8, 1, cols[j % 4], '#120a10'); ctx.fillStyle = cols[j % 4]; ctx.fillRect(lx + 2, ly - 3, 3, 3); ctx.fillRect(lx + 8, ly - 3, 3, 3); } ctx.fillStyle = '#ff3b5c'; ctx.font = '12px Anton, Impact'; ctx.fillText('OUCH', sx + 14, by - 26); }
  else if (k === 'cushions') { const cols = ['#6a6a78', '#ff7b00', '#7b2fd0', '#6a6a78', '#3ec0b4']; for (let i = 0; i < 5; i++) rr(sx - (i % 2) * 4, by - (i + 1) * (o.h / 5), o.w + (i % 2) * 8, o.h / 5 - 2, 10, cols[i], '#120a10'); ctx.fillStyle = '#ffd60a'; ctx.font = '14px Anton, Impact'; ctx.textAlign = 'center'; ctx.fillText('FORT', sx + o.w / 2, by - o.h - 8); ctx.textAlign = 'left'; }
  else if (k === 'plush') { const y = by - o.h, a = t * 8; ctx.save(); ctx.translate(sx + o.w / 2, y + o.h / 2); ctx.rotate(a); ctx.fillStyle = '#b07a4a'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 4, 15, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -12, 11, 0, 7); ctx.fill(); ctx.stroke(); for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 9, -20, 5, 0, 7); ctx.fill(); ctx.stroke(); } ctx.fillStyle = '#120a10'; ctx.beginPath(); ctx.arc(-4, -13, 1.6, 0, 7); ctx.arc(4, -13, 1.6, 0, 7); ctx.fill(); ctx.fillStyle = '#e8c4a0'; ctx.beginPath(); ctx.ellipse(0, 6, 8, 6, 0, 0, 7); ctx.fill(); ctx.restore(); }
  else if (k === 'blanket') { line(sx + 6, by - o.h - 10, sx + 6, GY, 6, '#7a5230'); line(sx + o.w - 6, by - o.h - 10, sx + o.w - 6, GY, 6, '#7a5230'); ctx.fillStyle = '#3ec0b4'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sx - 4, by - o.h); ctx.quadraticCurveTo(sx + o.w / 2, by - o.h + 26, sx + o.w + 4, by - o.h); ctx.lineTo(sx + o.w + 8, by); ctx.quadraticCurveTo(sx + o.w / 2, by - 12, sx - 8, by); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff5a8a'; for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.arc(sx + 10 + (i * 37) % (o.w - 10), by - o.h + 10 + (i * 13) % (o.h - 14), 4, 0, 7); ctx.fill(); } }
}

/* ---------------- game state ---------------- */
const G = { state: 'title', mode: 'endless', dist: 0, speed: 0, cash: 0, bank: 0, t: 0, time: 60, hearts: 3, revives: 0,
  night: false, zone: 0, zoneT: 1, py: 0, vy: 0, air: false, dbl: false, slideT: 0, slamSlide: false, flipT: 0, inv: 0,
  shield: false, magnetT: 0, kicksT: 0, obs: [], bills: [], pows: [], parts: [], nextAt: 0, phase: 0, scene: 'day', prevScene: 'day', st: { dodged: 0, hits: 0, got: 0, missed: 0, pows: 0, smashed: 0, dbl: 0, slides: 0 },  deadT: 0, shake: 0, firstPlane: false };
const RUN_H = 140, SLIDE_H = 62;

function startRun(mode) {
  audio(); if (AC && AC.state === 'suspended') AC.resume();
  Object.assign(G, { mode, dist: 0, cash: 0, bank: 0, t: 0, time: 60, hearts: 3, revives: 0, py: 0, vy: 0, air: false, dbl: false, slideT: 0, slamSlide: false, flipT: 0, inv: 1.2,
    shield: false, magnetT: 0, kicksT: 0, obs: [], bills: [], pows: [], parts: [], nextAt: 700, st: { dodged: 0, hits: 0, got: 0, missed: 0, pows: 0, smashed: 0, dbl: 0, slides: 0 }, deadT: 0, shake: 0, firstPlane: false });
  RNG = mode === 'online' ? mulberry32(NET.seed) : Math.random; $('oOnline').style.display = 'none';
  if (owns('cd_shield') && mode !== 'online') G.shield = true;
  if (mode !== 'online' && headOn && (mode === 'endless' || mode === 'dark') && ZS() && ZS().use('cd_boost')) { G.dist = 500 * 50; G.nextAt = G.dist + 700; G.mile = 1; G.kicksT = 4; if (mode === 'endless') { G.zone = 0; } setTimeout(() => banner('HEAD START<small>500m + FRESH KICKS</small>'), 2000); }
  G.scene = G.prevScene = sceneAt(meters()); G.night = SCENES[G.scene].night; G.zoneT = 1; titleT = 0; evict([G.scene]);
  headOn = headOn && stock('cd_boost') > 0; headBtn();
  G.speed = mode === 'time' ? 470 : mode === 'dark' ? 500 : 380;
  if (mode === 'daddy') { G.hearts = 3; setTimeout(() => G.state === 'run' && talk('k1', 'DADDY! Come play with us!'), 2600); }
  SAVE.mode = mode; persist(); showOv(null); hud(true); countdown(() => { G.state = 'run'; talk('gpt', mode === 'dark' ? "You're dreaming again, Perci. Run anyway." : mode === 'high' ? 'Cash Dash. Grab everything. Three hearts.' : mode === 'daddy' ? "Daddy time. Statistically, stepping on a Lego hurts more than the broken leg." : mode === 'time' ? 'Sixty seconds. Statistically, you should not be running.' : 'Statistically, you should not be running.'); });
  if (!musicOn && AC) { musicOn = true; nextBeat = AC.currentTime + 0.05; }
}
function countdown(done) {
  G.state = 'count'; let n = 3; const el = $('cd'); el.classList.add('on'); el.textContent = n; SFX.beep();
  const iv = setInterval(() => { n--; if (n > 0) { el.textContent = n; SFX.beep(); } else { clearInterval(iv); el.textContent = 'GO!'; SFX.go(); setTimeout(() => el.classList.remove('on'), 400); done(); } }, 600);
}

/* ---------------- spawning ---------------- */
const meters = () => G.dist / 50;
function theme() { return G.scene || 'day'; }
function addObs(type, x) {
  const n = G.night, d = { type, x, y0: 0, vx: 0, seen: false, hit: false }, S = SC_OBS[G.mode === 'online' ? sceneAt(x / 50) : G.scene];
  if (S) { const p = type === 'tall' ? S.tall : S[type][RNG() * S[type].length | 0]; Object.assign(d, { k: p[0], w: p[1], h: p[2] }); if (type === 'over') Object.assign(d, { y0: 80, vx: OVER_VX[p[0]] || 0 }); if (p[3]) d.vx = p[3]; if (p[0] === 'tumble') d.vx = 90; G.obs.push(d); return d; }
  if (type === 'low') Object.assign(d, n ? [{ k: 'hydrant', w: 40, h: 56 }, { k: 'trash', w: 54, h: 68 }, { k: 'cart', w: 70, h: 58 }][RNG() * 3 | 0] : [{ k: 'bale', w: 72, h: 56 }, { k: 'cone', w: 38, h: 52 }, { k: 'mailbox', w: 42, h: 72 }][RNG() * 3 | 0]);
  if (type === 'tall') Object.assign(d, n ? { k: 'tires', w: 64, h: 172 } : { k: 'stack', w: 76, h: 172 });
  if (type === 'over') Object.assign(d, (n || RNG() < 0.5) ? { k: 'plane', w: 74, h: 40, y0: 80, vx: 150 } : (RNG() < 0.5 ? { k: 'geese', w: 96, h: 40, y0: 82, vx: 90 } : { k: 'sign', w: 110, h: 44, y0: 80 }));
  G.obs.push(d); return d;
}
function addBills(x, pattern, over) {
  const n = G.mode === 'high' ? 10 : 6, lucky = 0.04 + lvl('luck') * 0.05;
  for (let i = 0; i < n; i++) {
    let y = 34;
    if (pattern === 'arc') { const u = i / (n - 1); y = 60 + 130 * Math.sin(u * Math.PI); }
    if (pattern === 'high') y = 150;
    if (pattern === 'low') y = 22;
    G.bills.push({ x: x + i * 46 - (pattern === 'arc' ? (n - 1) * 23 - (over ? over.w / 2 : 0) : 0), y, v: RNG() < lucky ? 5 : 1, got: false, pull: false });
  }
}
// match speed: starts gentle, ramps up the further you get
function baseSpeed(m, t) { return Math.min(G.mode === 'dark' ? 1150 : 1080, G.mode === 'time' ? 470 + t * 9.5 : G.mode === 'dark' ? 500 + m * 0.5 : 380 + m * 0.42); }
// difficulty: 0 at the start of a match, 1 by ~1500 m. Gaps shrink, combos and tall walls show up more as you go.
const diffAt = (m) => Math.max(0, Math.min(1, m / 1500));
function spawn() {
  if (G.mode === 'daddy') return spawnDaddy();
  while (G.nextAt < G.dist + VW + 300) {
    const x = G.nextAt, m = x / 50, sp = baseSpeed(m, G.t), d = diffAt(G.mode === 'time' ? m * 1.6 : m); let gap = sp * rndR(1.2 - 0.3 * d, 2.1 - 0.5 * d);
    const r = RNG(), early = m < 60 && G.mode === 'endless';
    let type = early ? 'low' : r < 0.62 - 0.14 * d ? 'low' : r < 0.84 - 0.06 * d ? 'over' : 'tall';
    if (G.mode === 'dark' && r < 0.7 && !early) type = r < 0.42 ? 'over' : 'low';
    const o = addObs(type, x);
    if (type === 'over' && o.k === 'plane' && !G.firstPlane && G.mode !== 'high') { G.firstPlane = true; o.warn = true; }
    // bills
    const cashP = G.mode === 'high' ? 1 : 0.6;
    if (RNG() < cashP) {
      if (type === 'low') addBills(x + o.w / 2, 'arc', null);
      else if (type === 'over') addBills(x - 60, 'low');
      else addBills(x + o.w + gap * 0.4, 'low');
    }
    if (G.mode === 'high' && RNG() < 0.7) addBills(x + gap * 0.5, RNG() < 0.5 ? 'high' : 'low');
    // combo: something right after (needs quick follow-up)
    if (m > 300 && type === 'low' && RNG() < 0.28 * d) { const o2 = addObs('over', x + o.w + sp * 0.62); gap = Math.max(gap, o2.x - x + sp * 0.9); }
    // power-ups
    const anyOn = G.shield || G.magnetT > 0 || G.kicksT > 0 || G.pows.length, pr = RNG(), pk = RNG();   // always draw, so online players stay on the same road
    if (m > 40 && !anyOn && pr < (G.mode === 'high' ? 0.12 : 0.08)) {
      const k = G.mode === 'dark' ? (pk < 0.5 ? 'shield' : 'kicks') : ['shield', 'magnet', 'kicks'][pk * 3 | 0];
      G.pows.push({ k, x: x + gap * 0.5, y: 110 });
    }
    G.nextAt = x + Math.max(470 - 110 * d, gap + o.w);
  }
}

const isKid = (o) => o.k === 'kidA' || o.k === 'kidB';
const TOYS = new Set(['blocks', 'dino', 'laundry', 'ball', 'truck', 'legos', 'cushions', 'plush', 'blanket']);
const KID_LINES = { kidA: ['Watch me, Daddy!', 'Daddy! Race me!', "You've got this, Daddy!", 'I cleaned up! (I did not.)'], kidB: ['Da-da! UP!', 'Mine!', 'Uh oh. Spill.', 'AGAIN!'] };
function spawnDaddy() {
  const m = meters(), sp = G.speed;
  while (G.nextAt < G.dist + VW + 300) {
    const dd = diffAt(m), x = G.nextAt; let gap = sp * rnd(1.2 - 0.3 * dd, 2.1 - 0.5 * dd);
    const r = Math.random(), early = m < 30; let d, type;
    if (early || r < 0.42) { type = 'low'; d = [{ k: 'blocks', w: 48, h: 46 }, { k: 'dino', w: 56, h: 50 }, { k: 'laundry', w: 80, h: 36 }, { k: 'ball', w: 44, h: 44 }, { k: 'truck', w: 60, h: 44, vx: 140 }, { k: 'legos', w: 74, h: 24 }][Math.random() * 6 | 0]; }
    else if (r < 0.7) { type = 'low'; d = Math.random() < 0.55 ? { k: 'kidA', w: 40, h: 128, vx: Math.random() < 0.45 ? 80 : 0 } : { k: 'kidB', w: 40, h: 98, vx: 22 }; d.kidTalk = Math.random() < 0.6; }
    else if (r < 0.88) { type = 'over'; d = Math.random() < 0.5 ? { k: 'plush', w: 40, h: 40, y0: 82, vx: 240 } : { k: 'blanket', w: 150, h: 46, y0: 82 }; }
    else { type = 'tall'; d = { k: 'cushions', w: 74, h: 172 }; }
    const o = Object.assign({ type, x, y0: 0, vx: 0, seen: false, hit: false }, d); G.obs.push(o);
    if (Math.random() < 0.6) { if (type === 'over') addBills(x - 60, 'low'); else if (type === 'low') addBills(x + o.w / 2, 'arc', null); else addBills(x + o.w + gap * 0.4, 'low'); }
    const anyOn = G.shield || G.magnetT > 0 || G.kicksT > 0 || G.pows.length;
    if (m > 40 && !anyOn && Math.random() < 0.08 * (owns('cd_power') ? 1.4 : 1)) G.pows.push({ k: ['shield', 'magnet', 'kicks'][Math.random() * 3 | 0], x: x + gap * 0.5, y: 110 });
    G.nextAt = x + Math.max(480 - 100 * dd, gap + o.w);
  }
}

/* ---------------- input ---------------- */
function jump() {
  if (G.state !== 'run') return;
  if (!G.air) { G.vy = 1020; G.air = true; G.dbl = false; G.slideT = 0; SFX.jump(); dust(4); }
  else if (!G.dbl) { G.vy = 900; G.dbl = true; G.st.dbl++; G.flipT = 0.42; SFX.dbl(); dust(6, true); }
}
function slide() {
  if (G.state !== 'run') return;
  if (G.air) { if (!G.slamSlide) G.st.slides++; G.vy = -1700; G.slamSlide = true; }
  else { if (G.slideT <= 0) { SFX.slide(); G.st.slides++; } G.slideT = 0.72; }
}
let ty0 = 0, tx0 = 0, swiped = false;
cv.addEventListener('touchstart', e => { e.preventDefault(); audio(); const t = e.changedTouches[0]; ty0 = t.clientY; tx0 = t.clientX; swiped = false; jump(); }, { passive: false });
cv.addEventListener('touchmove', e => { e.preventDefault(); const t = e.changedTouches[0]; if (!swiped && t.clientY - ty0 > 34 && Math.abs(t.clientY - ty0) > Math.abs(t.clientX - tx0)) { swiped = true; slide(); } }, { passive: false });
cv.addEventListener('mousedown', () => { audio(); jump(); });
const jb = $('jumpB'); jb.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); audio(); jump(); }, { passive: false }); jb.addEventListener('mousedown', e => { e.stopPropagation(); jump(); });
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
  G.speed = baseSpeed(m0, G.t) * (G.kicksT > 0 ? 1.55 : 1);
  G.dist += G.speed * dt; G.phase = (G.phase + dt * (1.6 + G.speed / 500)) % 1;
  // timers
  if (G.mode === 'time') { G.time -= dt; if (G.time <= 0) { G.time = 0; return endRun('TIME!'); } }
  G.inv = Math.max(0, G.inv - dt); G.magnetT = Math.max(0, G.magnetT - dt); G.flipT = Math.max(0, G.flipT - dt);
  if (G.kicksT > 0) { G.kicksT -= dt; if (G.kicksT <= 0) { G.kicksT = 0; G.inv = Math.max(G.inv, 1); } }
  // physics
  if (G.air) { G.vy -= 3000 * dt; G.py += G.vy * dt; if (G.py <= 0) { G.py = 0; G.vy = 0; G.air = false; G.landT = 0.13; dust(5); if (G.slamSlide) { G.slamSlide = false; G.slideT = 0.72; SFX.slide(); } } }
  if (G.slideT > 0) G.slideT -= dt;
  G.landT = Math.max(0, (G.landT || 0) - dt);
  // zones (endless: dream every 600m)
  { const sc = sceneAt(m0); if (sc !== G.scene) setScene(sc, true); const [nx, left] = upNext(m0); if (left < 160) warm(nx); }
  G.zoneT = Math.min(1, G.zoneT + dt / 1.2);
  netTick();
  spawn();
  // obstacles
  for (const o of G.obs) {
    if (o.vx) o.x -= o.vx * dt;
    if (o.deco) continue;
    if (o.giggle > 0) o.giggle -= dt;
    if (o.k === 'tumble') o.y0 = Math.abs(Math.sin(G.t * 4 + o.x * 0.01)) * 34;
    if (o.k === 'ball') o.y0 = Math.abs(Math.sin(G.t * 3.2 + o.x * 0.01)) * 46;
    if (o.kidTalk && !o.talked && o.x - G.dist < VW * 0.75) { o.talked = 1; const L = KID_LINES[o.k]; talk(o.k === 'kidA' ? 'k1' : 'k2', L[Math.random() * L.length | 0]); }
    if (o.k === 'legos' && !o.said && o.x - G.dist < VW * 0.6 && Math.random() < 0.3) { o.said = 1; talk('perci', 'Who left the LEGOS out?!'); }
    if (o.warn && !o.warned && o.x - G.dist < VW * 0.8) { o.warned = true; talk('bp', 'BROKE-pilot incoming! SLIDE under it.'); hint('SWIPE DOWN or hit SLIDE'); }
    if (!o.hit && !o.passed && o.x + o.w < G.dist - 17) { o.passed = 1; G.st.dodged++; }
    if (!o.hit && collide(o)) {
      if (G.kicksT > 0 || G.inv > 0) { if (G.kicksT > 0) { o.hit = true; if (isKid(o)) { o.giggle = 1.2; floatTx(o.x + o.w / 2, o.h + 40, 'WHEE!', '#ffd60a'); } else { o.fly = 1; G.st.smashed++; SFX.smash(); burst(o.x + o.w / 2, o.y0 + o.h / 2, '#ffd60a', 10); G.shake = 0.15; } } }
      else if (G.shield) { G.shield = false; o.hit = true; if (isKid(o)) o.giggle = 1.2; else o.fly = 1; G.inv = 0.9; SFX.shield(); burst(o.x + o.w / 2, o.y0 + o.h / 2, '#00e6ff', 16); talk('gpt', 'Shield used. You owe me.'); }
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
      b.got = true; G.st.got++; const val = b.v * (owns('cd_double') ? 2 : 1); G.cash += val; b.v > 1 ? SFX.big() : SFX.cash(); floatTx(b.x, b.y + 20, '+$' + val, '#7dff6a');
    }
  }
  for (const b of G.bills) if (!b.got && b.x <= G.dist - PX - 100) G.st.missed++;
  G.bills = G.bills.filter(b => !b.got && b.x > G.dist - PX - 100);
  // power-ups
  for (const p of G.pows) {
    if (Math.abs(p.x - G.dist) < 40 && Math.abs(p.y - (G.py + 70)) < 90) {
      p.got = true; G.st.pows++; SFX.power();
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
  G.st.hits++; SFX.hit(); G.shake = 0.35; burst(G.dist, G.py + 60, '#ffffff', 14);
  if (G.mode === 'time') { G.time = Math.max(0, G.time - 3); G.inv = 1.4; floatTx(G.dist, G.py + 160, '-3s', '#ff5a6a'); talk('bp', 'F. Three seconds off.'); o.fly = 1; return; }
  if (G.mode === 'daddy') { G.hearts--; if (isKid(o)) o.giggle = 1.4; else o.fly = 1; if (G.hearts > 0) { G.inv = 1.5; floatTx(G.dist, G.py + 160, '-1 ♥', '#ff5a6a'); if (isKid(o)) talk(o.k === 'kidA' ? 'k1' : 'k2', o.k === 'kidA' ? 'HAHA! Daddy fell!' : 'AGAIN!'); else talk('perci', G.hearts === 1 ? 'Last bit of patience. Lock in.' : 'Who leaves a ' + o.k + ' in the hallway?!'); return; } }
  if (G.mode === 'high') { G.hearts--; o.fly = 1; if (G.hearts > 0) { G.inv = 1.4; floatTx(G.dist, G.py + 160, '-1 ♥', '#ff5a6a'); talk('perci', G.hearts === 1 ? 'Last heart. Lock in.' : 'Ow. My other leg.'); return; } }
  G.state = 'dead'; G.deadT = 0; G.vy = 600; G.air = true; hud(true);
  if (G.mode === 'daddy') talk('k2', 'NAP TIME, DADDY!'); else talk('bp', ['F. See me after class.', 'Grounded. Literally.', 'That was a fail.'][Math.random() * 3 | 0]);
  setTimeout(() => { if (G.state !== 'dead') return; if ((G.mode === 'endless' && G.revives < 1) || ((G.mode === 'endless' || G.mode === 'dark' || G.mode === 'daddy') && stock('cd_revive') > 0)) offerRevive(); else endRun(G.mode === 'daddy' ? 'NAP TIME' : 'WIPED OUT'); }, 900);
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
  G.revives++; if (G.mode === 'daddy' || G.mode === 'high') G.hearts = Math.max(1, G.hearts); G.obs = G.obs.filter(o => o.x > G.dist + 700); G.py = 0; G.vy = 0; G.air = false; G.inv = 2; G.shield = true;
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
  lastCard = reportCard(); renderCard($('oCard'), lastCard);
  if (G.mode === 'online') { NET.myM = sc; netSend({ t: 'out', m: sc }); $('post').style.display = 'none'; $('bAgain').textContent = 'BACK TO THE LOBBY'; netCheckEnd(); } else { $('bAgain').textContent = 'RUN IT BACK'; offerPost(sc); }
  showOv('sOver'); menuStats();
}
/* ---------------- BROKE-pilot report card ---------------- */
const LETTERS = ['F', 'D', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+'];
const letterFor = x => LETTERS[Math.max(0, Math.min(10, Math.round((isFinite(x) ? x : 0) * 10)))];
const DIST_A = { online: 3000, endless: 3000, time: 1300, dark: 2000, daddy: 1500, high: 1500 };
let lastCard = null;
function reportCard() {
  const st = G.st, min = Math.max(0.5, G.t / 60), m = Math.floor(meters()), daddy = G.mode === 'daddy';
  const seen = st.dodged + st.hits, grabs = st.got + st.missed;
  const subjects = [
    [G.mode === 'high' ? 'CASH GRABBED' : 'DISTANCE', G.mode === 'high' ? letterFor(G.cash / 600) : letterFor(m / DIST_A[G.mode])],
    [daddy ? 'TOY DODGING' : 'DODGING', seen ? letterFor((st.dodged / seen - 0.7) / 0.3) : 'C'],
    ['CASH HUSTLE', grabs ? letterFor(st.got / grabs / 0.85) : 'C'],
    ['STYLE', letterFor((st.dbl + st.slides + st.pows * 3 + st.smashed * 2) / min / 30)],
    [daddy ? 'PATIENCE' : 'STAYING UP', letterFor((G.mode === 'endless' || G.mode === 'dark' ? G.t / 240 : 1 - st.hits * 0.18) - G.revives * 0.1)],
  ];
  const gpa = subjects.reduce((a, s) => a + LETTERS.indexOf(s[1]), 0) / subjects.length / 10, overall = letterFor(gpa);
  const NOTE = { 'A+': 'Suspiciously professional. On CRUTCHES. Did you use AI?', A: "Solid run. Doctor still says rest.", 'A-': 'So close to perfect. So close.', 'B+': 'Not bad for one working leg.',
    B: 'Respectable. The couch misses you.', 'B-': 'Showed up. Dodged some. Okay.', 'C+': 'Average. Like a gas station burrito.', C: 'Mid. Extremely mid.', 'C-': 'You were there. Technically.', D: 'See me after class.', F: 'F. Even your cast got a higher grade.' };
  if (daddy) Object.assign(NOTE, { 'A+': 'Father of the year. Not one Lego stepped on.', F: 'F. Revi and Tunka graded you too. Also F.' });
  const stats = (G.mode === 'high' ? '$' + fmt(G.cash) : fmt(m) + 'm') + ' • dodged ' + st.dodged + ' • hit ' + st.hits + 'x • $' + fmt(G.cash) + ' cash';
  return { mode: MODES[G.mode].name, subjects, overall, note: NOTE[overall], gpa: (gpa * 4).toFixed(1), stats };
}
const gradeCol = v => v[0] === 'A' ? '#1aa88a' : v[0] === 'B' ? '#2a7ad0' : v[0] === 'C' ? '#e08a1a' : '#e0283a';
function renderCard(el, rc) {
  el.innerHTML = '<div class="rc"><div class="rc-head"><img src="../perci-game/assets/brokepilot_tok.png" alt=""><div><b>REPORT CARD</b><small>Graded by BROKE-pilot</small></div><div class="rc-grade" style="color:' + gradeCol(rc.overall) + '">' + rc.overall + '</div></div>'
    + '<div class="rc-rows">' + rc.subjects.map(([k, v]) => '<span>' + k + '</span><b style="color:' + gradeCol(v) + '">' + v + '</b>').join('') + '</div>'
    + '<div class="rc-note">"' + rc.note + '"</div><div class="rc-foot">CRUTCH DASH • ' + rc.mode + ' • GPA ' + rc.gpa + '<br>' + rc.stats + '</div></div>';
}
function wrapTx(g, text, x, y, w, lh) { let ln = ''; for (const wd of text.split(' ')) { const t = ln ? ln + ' ' + wd : wd; if (g.measureText(t).width > w && ln) { g.fillText(ln, x, y); ln = wd; y += lh; } else ln = t; } if (ln) g.fillText(ln, x, y); }
function cardPNG(rc) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 1350); bg.addColorStop(0, '#3a1d5c'); bg.addColorStop(1, '#141217'); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1350);
  g.font = '64px Anton, Impact'; g.fillStyle = '#ffd60a'; g.textAlign = 'center'; g.fillText('PERCI SHORTI: CRUTCH DASH', 540, 100);
  g.fillStyle = '#fffaf0'; g.fillRect(90, 150, 900, 1040); g.strokeStyle = '#6e24c8'; g.lineWidth = 10; g.strokeRect(90, 150, 900, 1040);
  g.strokeStyle = 'rgba(80,120,220,0.25)'; g.lineWidth = 2; for (let y = 330; y < 1180; y += 56) { g.beginPath(); g.moveTo(110, y); g.lineTo(970, y); g.stroke(); }
  g.textAlign = 'left'; g.fillStyle = '#1c0f33'; g.font = '72px Anton, Impact'; g.fillText('REPORT CARD', 140, 270);
  g.font = 'bold 30px Poppins, sans-serif'; g.fillStyle = '#6a5a80'; g.fillText('Graded by BROKE-pilot  •  ' + rc.mode, 140, 316);
  const oc = gradeCol(rc.overall); g.save(); g.translate(830, 300); g.rotate(-0.12); g.font = '190px Anton, Impact'; g.textAlign = 'center'; g.fillStyle = oc; g.fillText(rc.overall, 0, 60); g.strokeStyle = oc; g.lineWidth = 8; g.strokeRect(-110, -110, 220, 210); g.restore();
  rc.subjects.forEach(([k, v], i) => { const y = 470 + i * 112; g.font = '52px Anton, Impact'; g.textAlign = 'left'; g.fillStyle = '#1c0f33'; g.fillText(k, 150, y); g.textAlign = 'right'; g.fillStyle = gradeCol(v); g.fillText(v, 930, y); });
  g.textAlign = 'left'; g.font = 'italic bold 38px Poppins, sans-serif'; g.fillStyle = '#6e24c8'; wrapTx(g, '"' + rc.note + '"', 150, 1030, 780, 48);
  g.font = 'bold 28px Poppins, sans-serif'; g.fillStyle = '#1c0f33'; g.fillText('GPA ' + rc.gpa + '  •  ' + rc.stats, 150, 1150);
  g.font = 'bold 28px Poppins, sans-serif'; g.fillStyle = '#ffd60a'; g.textAlign = 'center'; g.fillText('zevsocialconnect.com/perci-crutch', 540, 1270);
  return c;
}
async function shareCard() {
  if (!lastCard) return; const rc = lastCard;
  const blob = await new Promise(res => cardPNG(rc).toBlob(res, 'image/png'));
  const file = new File([blob], 'crutch-dash-report-card.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'My Crutch Dash report card', text: 'BROKE-pilot gave me a ' + rc.overall + ' in Crutch Dash. #PerciShorti' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
}
function quitRun() { clearInterval(revIv); SAVE.cash += G.cash; G.cash = 0; persist(); clearSnap(); G.state = 'title'; hud(false); showOv('sTitle'); menuStats(); }

/* ---------------- pause + the 5-minute rule ---------------- */
const AWAY_MS = 300000; let awayAt = 0;
function pause() { if (G.state !== 'run' && G.state !== 'count') return; G.state = 'paused'; $('pDist').textContent = G.mode === 'high' ? '$' + fmt(G.cash) : fmt(meters()) + 'm'; $('pCash').textContent = '$' + fmt(G.cash); showOv('sPause'); hud(true); }
function resume() { showOv(null); countdown(() => { G.state = 'run'; }); }
function snap() {
  if (!['run', 'paused', 'count'].includes(G.state) || G.mode === 'online') return;
  store.set('zev_cd_run', JSON.stringify({ t: Date.now(), mode: G.mode, dist: G.dist, cash: G.cash, time: G.time, hearts: G.hearts, revives: G.revives, night: G.night, zone: G.zone, mile: G.mile | 0, shield: G.shield, tt: G.t, st: G.st }));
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
  Object.assign(G, { mode: s.mode, dist: s.dist, cash: s.cash, time: s.time, hearts: s.hearts, revives: s.revives, night: s.night, zone: s.zone, mile: s.mile, shield: s.shield, t: s.tt, st: s.st || { dodged: 0, hits: 0, got: 0, missed: 0, pows: 0, smashed: 0, dbl: 0, slides: 0 },
    py: 0, vy: 0, air: false, slideT: 0, inv: 1.5, magnetT: 0, kicksT: 0, obs: [], bills: [], pows: [], parts: [], nextAt: s.dist + 600, zoneT: 1 });
  G.scene = G.prevScene = sceneAt(G.dist / 50); G.night = SCENES[G.scene].night;
  G.state = 'run'; pause(); talk('gpt', 'Welcome back. Your run is right where you left it.'); return true;
}

/* ---------------- fx ---------------- */
function dust(n, ring) { for (let i = 0; i < n; i++) G.parts.push({ x: G.dist - 14 + rnd(-6, 6), y: G.py + 4, vx: -G.speed * 0.3 + rnd(-60, 60) + (ring ? rnd(-120, 120) : 0), vy: rnd(20, 90), g: 120, life: rnd(0.3, 0.6), c: G.scene === 'snow' ? '#eef4ff' : G.scene === 'glitch' ? '#00e6ff' : G.night ? '#8b8698' : '#d8b182', r: rnd(4, 9) }); }
function burst(x, y, c, n) { for (let i = 0; i < n; i++) G.parts.push({ x, y, vx: rnd(-300, 300), vy: rnd(-100, 400), g: 900, life: rnd(0.4, 0.9), c, r: rnd(3, 7) }); }
function floatTx(x, y, t, c) { G.parts.push({ x, y, vx: 0, vy: 90, life: 0.8, tx: t, c }); }
let talkT = null;
const KID_NAME = { k1: 'REVI', k2: 'TUNKA' };
function talk(who, txt) {
  if (KID_NAME[who]) txt = KID_NAME[who] + ': ' + txt; $('talkImg').src = who === 'gpt' ? IMG.gpt.src : who === 'bp' ? IMG.bp.src : who === 'k1' ? IMG.k1.src : who === 'k2' ? IMG.k2.src : '../perci-game/assets/perci_tok.png'; $('talkTx').textContent = txt; $('talk').classList.add('on'); clearTimeout(talkT); talkT = setTimeout(() => $('talk').classList.remove('on'), 2600); }
let banT = null;
function banner(html) { $('banner').innerHTML = html; $('banner').classList.add('on'); clearTimeout(banT); banT = setTimeout(() => $('banner').classList.remove('on'), 1800); }
let hintT = null;
function hint(t) { $('hint').textContent = t; $('hint').style.opacity = 1; clearTimeout(hintT); hintT = setTimeout(() => $('hint').style.opacity = 0, 2200); }

/* ---------------- drawing: Perci on crutches ---------------- */
function limb(x, y, a, L) { return [x - Math.sin(a) * L, y + Math.cos(a) * L]; }
function line(x0, y0, x1, y1, w, c) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
function seg(x0, y0, x1, y1, w, fill, edge) {   // a shaded limb: dark outline, body color, soft highlight
  line(x0, y0, x1, y1, w + 3.5, '#120a10'); line(x0, y0, x1, y1, w, fill);
  if (edge) { const nx = -(y1 - y0), ny = x1 - x0, d = Math.hypot(nx, ny) || 1; line(x0 + nx / d * w * 0.22, y0 + ny / d * w * 0.22, x1 + nx / d * w * 0.22, y1 + ny / d * w * 0.22, w * 0.28, edge); }
}
function crutch(sx, sy, a, L, dark) {
  const [bx, by] = limb(sx, sy, a, L), [gx, gy] = limb(sx, sy, a, L * 0.42);
  const nx = Math.cos(a) * 5, ny = Math.sin(a) * 5, m0 = dark ? '#6f7886' : '#b9c2ce', m1 = dark ? '#9aa3b0' : '#eef2f7';
  for (const s of [1, -1]) { line(sx + nx * s, sy + ny * s, bx + nx * 0.3 * s, by, 5.5, '#120a10'); line(sx + nx * s, sy + ny * s, bx + nx * 0.3 * s, by, 3.6, m0); line(sx + nx * s - 0.8, sy + ny * s - 0.8, bx + nx * 0.3 * s - 0.8, by - 0.8, 1.2, m1); }
  line(sx - nx * 1.9, sy - ny * 1.9, sx + nx * 1.9, sy + ny * 1.9, 9, '#120a10'); line(sx - nx * 1.7, sy - ny * 1.7, sx + nx * 1.7, sy + ny * 1.7, 6.5, '#55525e');
  line(gx - nx * 1.3, gy - ny * 1.3, gx + nx * 1.3, gy + ny * 1.3, 6, '#22222a');
  line(bx, by, ...limb(bx, by, a, -9), 8, '#120a10'); line(bx, by, ...limb(bx, by, a, -8), 6, '#2c2c34');
  return [gx, gy];
}
function figure(x, feetY, ghost) {
  const J = jacket(), dead = G.state === 'dead' || G.state === 'over';
  if (SAVE.char !== 'perci') return runnerFigure(x, feetY, SAVE.char, { t: G.phase * Math.PI * 2, air: G.air, slide: G.slideT > 0 && !G.air && !dead, dead, deadT: G.deadT, blink: !ghost && G.inv > 0 && G.kicksT <= 0 && !dead && Math.floor(G.t * 14) % 2, squash: ghost ? 0 : G.landT, flip: G.flipT });
  const sliding = G.slideT > 0 && !G.air && !dead, t = G.phase * Math.PI * 2, run = !G.air && !sliding && !dead;
  ctx.save(); ctx.translate(x, feetY);
  if (!ghost && G.inv > 0 && G.kicksT <= 0 && !dead && Math.floor(G.t * 14) % 2) ctx.globalAlpha = 0.45;
  if (G.landT > 0 && !ghost) ctx.scale(1 + G.landT * 0.5, 1 - G.landT * 0.6);
  if (dead) ctx.rotate(-Math.min(1.5, G.deadT * 3));
  if (sliding) { ctx.translate(-6, 0); ctx.rotate(-1.18); ctx.translate(0, 18); }
  if (G.flipT > 0) { ctx.translate(0, -70); ctx.rotate(-(1 - G.flipT / 0.42) * Math.PI * 2); ctx.translate(0, 70); }
  const bob = run ? -Math.abs(Math.sin(t)) * 8 : 0, lean = run ? 0.14 : G.air ? 0.05 : 0;
  const hip = [0, -64 + bob], sh = [hip[0] + Math.sin(lean) * 46, hip[1] - 46];
  const ca = run ? Math.sin(t + Math.PI) * 0.5 : G.air ? 0.65 : sliding ? -0.2 : 0.3;
  const denim = '#2f3b5c', denimL = '#4a5a84';
  // back crutch + back arm
  const bs = [sh[0] - 6, sh[1] + 18], fs = [sh[0] + 13, sh[1] + 18];   // shoulders sit at the sides of the torso, not the neck
  const elbow = (s0, g) => [(s0[0] + g[0]) / 2 + 9, (s0[1] + g[1]) / 2 + 3];
  const g0 = crutch(bs[0], bs[1] + 6, ca + 0.08, 98, true), e0 = elbow(bs, g0);
  seg(bs[0], bs[1], e0[0], e0[1], 10, shade(J.c, -0.35)); seg(e0[0], e0[1], g0[0], g0[1], 9, shade(J.c, -0.35));
  ctx.fillStyle = '#5a3620'; ctx.beginPath(); ctx.arc(g0[0], g0[1], 5.5, 0, 7); ctx.fill();
  // cast leg (left, broken): bent back, held up off the ground
  const kc = limb(hip[0] - 4, hip[1], 0.55, 30), fc = limb(kc[0], kc[1], 1.75, 30);
  seg(hip[0] - 4, hip[1], kc[0], kc[1], 14, shade(denim, -0.25));
  line(kc[0], kc[1], fc[0], fc[1], 21, '#120a10');
  const cg = ctx.createLinearGradient(kc[0], kc[1] - 10, kc[0], kc[1] + 10); cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, '#cfcac0'); line(kc[0], kc[1], fc[0], fc[1], 17.5, cg);
  ctx.save(); ctx.translate((kc[0] + fc[0]) / 2, (kc[1] + fc[1]) / 2); ctx.rotate(Math.atan2(fc[1] - kc[1], fc[0] - kc[0]));
  ctx.font = 'bold 8px Poppins'; ctx.fillStyle = '#d62a35'; ctx.fillText('GPT', -12, 2); ctx.fillStyle = '#2f6fd6'; ctx.fillText('♥', 6, 3); ctx.strokeStyle = '#7b2fd0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-10, -5); ctx.quadraticCurveTo(-4, -8, 2, -5); ctx.stroke(); ctx.restore();
  ctx.fillStyle = '#6b4226'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 1.5; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(fc[0] - 4 + i * 1.5, fc[1] - 4 + i * 4, 2.6, 0, 7); ctx.fill(); ctx.stroke(); }
  // good leg (right) + sneaker
  const la = run ? -Math.sin(t) * 0.62 : G.air ? -0.5 : sliding ? -1.25 : 0, kb = run ? Math.max(0, Math.sin(t)) * 0.9 + 0.05 : G.air ? 0.9 : 0.1;
  const k1 = limb(hip[0] + 3, hip[1], la, 31), f1 = limb(k1[0], k1[1], la + kb, 31);
  seg(hip[0] + 3, hip[1], k1[0], k1[1], 14, denim, denimL); seg(k1[0], k1[1], f1[0], f1[1], 12.5, denim, denimL);
  ctx.save(); ctx.translate(f1[0] + 6, f1[1] + 3); ctx.rotate(run ? -Math.sin(t) * 0.25 : 0);
  ctx.fillStyle = '#120a10'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 8.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, -1, 14, 6.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#d9d4cc'; ctx.fillRect(-14, 3, 28, 3); ctx.fillStyle = '#d62a35'; ctx.fillRect(-9, -1, 16, 2.4); ctx.fillStyle = '#b8b2a8'; ctx.fillRect(-2, -6, 6, 2);
  ctx.restore();
  // torso: track jacket with shading, zipper, stripes and the gold chain
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean);
  ctx.fillStyle = '#1f2a44'; ctx.beginPath(); ctx.roundRect(-16, -6, 32, 14, 5); ctx.fill();
  const jg = ctx.createLinearGradient(-18, 0, 18, 0); jg.addColorStop(0, shade(J.c, -0.3)); jg.addColorStop(0.45, J.c); jg.addColorStop(0.8, shade(J.c, 0.18)); jg.addColorStop(1, shade(J.c, -0.15));
  ctx.fillStyle = jg; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-18, -52, 36, 54, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = shade(J.c, -0.4); ctx.fillRect(-18, -6, 36, 7);
  ctx.fillStyle = '#d8d8de'; ctx.fillRect(-1.2, -50, 2.4, 46);
  ctx.fillStyle = J.s; ctx.fillRect(-16, -44, 3, 36); ctx.fillRect(13, -44, 3, 36);
  ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(2, -50, 11, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(2, -50, 11, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(2, -38.5, 3, 0, 7); ctx.fill();
  ctx.restore();
  // front crutch + front arm (sleeve stripe)
  const grip = crutch(fs[0], fs[1] + 6, ca - 0.06, 98, false), e1 = elbow(fs, grip);
  seg(fs[0], fs[1], e1[0], e1[1], 12, J.c, shade(J.c, 0.25)); seg(e1[0], e1[1], grip[0], grip[1], 11, J.c, shade(J.c, 0.25));
  line(fs[0] + 4, fs[1] - 1, e1[0] + 4, e1[1] - 2, 2.6, J.s); line(e1[0] + 4, e1[1] - 2, grip[0] + 3, grip[1] - 3, 2.6, J.s);
  ctx.fillStyle = J.c; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(fs[0], fs[1], 7.5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6b4226'; ctx.strokeStyle = '#120a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(grip[0], grip[1], 6.5, 0, 7); ctx.fill(); ctx.stroke();
  // head (the show art)
  const hd = IMG.head; if (hd.complete && hd.naturalWidth) { const hw = 66, hh = hw * hd.naturalHeight / hd.naturalWidth; ctx.drawImage(hd, sh[0] - hw / 2 + 6, sh[1] - hh + 11, hw, hh); }
  else { ctx.fillStyle = '#6b4226'; ctx.beginPath(); ctx.arc(sh[0] + 6, sh[1] - 22, 22, 0, 7); ctx.fill(); }
  ctx.restore();
}
function drawPerci(x, feetY) {
  const dead = G.state === 'dead' || G.state === 'over', sliding = G.slideT > 0 && !G.air && !dead;
  // soft contact shadow on the road
  const sw = 40 - Math.min(24, G.py / 9), sg = ctx.createRadialGradient(x, GY + 3, 2, x, GY + 3, sw);
  sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(x, GY + 3, sw, 9, 0, 0, 7); ctx.fill();
  // rocket kicks: afterimages
  if (G.kicksT > 0 && !dead) for (let i = 3; i >= 1; i--) { ctx.save(); ctx.globalAlpha = 0.16 / i; figure(x - i * 30, feetY + Math.sin(G.t * 20 + i) * 2, true); ctx.restore(); }
  figure(x, feetY, false);
  // power auras
  if (G.shield && !dead) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const cy = feetY - 70 + (sliding ? 40 : 0), rx = 64, ry = sliding ? 46 : 90, sg2 = ctx.createRadialGradient(x, cy, ry * 0.5, x, cy, ry * 1.05);
    sg2.addColorStop(0, 'rgba(0,230,255,0)'); sg2.addColorStop(0.85, 'rgba(0,230,255,0.18)'); sg2.addColorStop(1, 'rgba(0,230,255,0)'); ctx.fillStyle = sg2; ctx.beginPath(); ctx.ellipse(x, cy, rx * 1.1, ry * 1.05, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7ff6ff'; ctx.globalAlpha = 0.55 + 0.25 * Math.sin(G.t * 8); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }
  if (G.kicksT > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) line(x - 46 - i * 20, feetY - 16 - i * 22 + Math.sin(G.t * 30 + i) * 4, x - 110 - i * 30, feetY - 16 - i * 22, 3.5, i % 2 ? '#ffd60a' : '#ff7b00'); const fg = ctx.createRadialGradient(x - 10, feetY - 6, 2, x - 10, feetY - 6, 40); fg.addColorStop(0, 'rgba(255,200,60,0.8)'); fg.addColorStop(1, 'rgba(255,100,0,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x - 10, feetY - 6, 40, 0, 7); ctx.fill(); ctx.restore(); }
  if (G.magnetT > 0) { ctx.save(); ctx.strokeStyle = '#ff5ac8'; ctx.globalAlpha = 0.3; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -G.t * 60; ctx.beginPath(); ctx.arc(x, feetY - 70, 120 + 14 * Math.sin(G.t * 6), 0, 7); ctx.stroke(); ctx.restore(); }
}

/* ---------------- drawing: world things ---------------- */
function rr(x, y, w, h, r, fill, stroke) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); } }
function drawObs(o) {
  const sx = PX + (o.x - G.dist), by = GY - o.y0;
  ctx.save();
  if (o.fly) { ctx.translate(sx + o.w / 2, by - o.h / 2); ctx.rotate(o.fly * 9); ctx.translate(o.fly * 500, -o.fly * 400 + o.fly * o.fly * 500); ctx.translate(-(sx + o.w / 2), -(by - o.h / 2)); ctx.globalAlpha = Math.max(0, 1 - o.fly / 1.8); }
  if (o.k === 'kidA' || o.k === 'kidB') { ctx.restore(); return o.k === 'kidA' ? drawKidA(o) : drawKidB(o); }
  if (TOYS.has(o.k)) { drawToy(o, sx, by); ctx.restore(); return; }
  const k = o.k;
  if (drawSceneObs(o, k, sx, by)) {}
  else if (k === 'bale' || k === 'stack') {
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
  } else if (k === 'geese' || k === 'pigeons') { const pg = k === 'pigeons';
    for (let i = 0; i < 3; i++) {
      const gx = sx + i * 32, gy = by - o.h + 14 + (i % 2) * 10 + Math.sin(G.t * 8 + i) * 3, f = Math.sin(G.t * 16 + i * 2) * 9;
      ctx.fillStyle = pg ? '#8a8a9a' : '#f4f4f0'; ctx.beginPath(); ctx.ellipse(gx + 14, gy, 13, 7, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx + 6, gy); ctx.lineTo(gx - 6, gy - 5); ctx.stroke(); ctx.fillStyle = '#ff9d00'; ctx.fillRect(gx - 12, gy - 6, 6, 3);
      ctx.fillStyle = pg ? '#6a6a7a' : '#ddd'; ctx.beginPath(); ctx.moveTo(gx + 10, gy); ctx.lineTo(gx + 18, gy - 10 - f); ctx.lineTo(gx + 22, gy); ctx.fill();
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
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow(b.v > 1 ? 'rgba(255,214,10,0.5)' : 'rgba(120,255,140,0.4)'), sx - 26, y - 26, 52, 52); ctx.restore();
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
function render(dt) {
  ctx.setTransform(DPR * K, 0, 0, DPR * K, 0, 0);
  if (G.shake > 0) ctx.translate(rnd(-8, 8) * G.shake * 3, rnd(-8, 8) * G.shake * 3);
  const cur = theme(), prev = G.prevScene || cur, a = prev === cur ? 1 : G.zoneT;
  if (a < 1) scenery(prev, 1);
  scenery(cur, a);
  if (a < 1) atmosphere(dt, prev, 1 - a);
  atmosphere(dt, cur, a);
  if (a < 1) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = Math.max(0, 0.85 - a * 1.7); ctx.fillRect(-20, -20, VW + 40, H / K + 40); ctx.globalAlpha = 1; }
  for (const b of G.bills) drawBill(b);
  for (const p of G.pows) drawPow(p);
  for (const o of G.obs) { if (!o.fly && !o.deco) { const sx = PX + (o.x - G.dist), w = o.w * (o.y0 > 0 ? 0.75 : 0.66); ctx.globalAlpha = o.y0 > 0 ? 0.55 : 0.9; ctx.drawImage(glow('rgba(0,0,0,0.6)'), sx + o.w / 2 - w, GY - 8, w * 2, 20); ctx.globalAlpha = 1; } drawObs(o); }
  if (G.state !== 'title') { drawGhosts(); drawPerci(PX, GY - G.py); }
  if (G.mode === 'online' && G.state !== 'title') { const st = netStandings(); ctx.save(); ctx.font = '22px Anton, Impact'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#7cff6b'; ctx.strokeText('🌐 ' + st, VW / 2, 92); ctx.fillText('🌐 ' + st, VW / 2, 92); ctx.restore(); }
  for (const p of G.parts) {
    const x = PX + (p.x - G.dist), y = GY - p.y;
    if (p.tx) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.font = '24px Anton, Impact'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#100814'; ctx.strokeText(p.tx, x, y); ctx.fillStyle = p.c; ctx.fillText(p.tx, x, y); ctx.textAlign = 'left'; }
    else { ctx.globalAlpha = Math.min(1, p.life * 2) * 0.85; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(x, y, p.r * (1.4 - Math.min(1, p.life * 2) * 0.4), 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // speed streaks when you're flying
  if (G.state === 'run' && G.speed > 760) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = G.night ? 'rgba(200,180,255,0.16)' : 'rgba(255,245,220,0.2)'; ctx.lineWidth = 2; const n = Math.min(14, (G.speed - 700) / 30); for (let i = 0; i < n; i++) { const y = (i * 97 + G.t * 41) % GY, x = VW - ((G.t * 2600 + i * 331) % (VW + 400)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 120 + i * 9, y); ctx.stroke(); } ctx.restore(); }
  foreground(cur, a);
  // color grade + vignette
  ctx.drawImage(vignette(cur), -2, -2, VW + 4, H / K + 4);
  if (cur === 'glitch' && a > 0.5) { const T = performance.now() / 1000; if (Math.sin(T * 2.3) > 0.94 || Math.sin(T * 5.1) > 0.985) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 3; i++) { const bh = Math.round((10 + Math.random() * 50) * DPR), sy = Math.round(Math.random() * (cv.height - bh)), dx = Math.round((Math.random() - 0.5) * 40 * DPR); ctx.drawImage(cv, 0, sy, cv.width, bh, dx, sy, cv.width, bh); } ctx.restore(); } }
}

/* ---------------- HUD ---------------- */
let hudOn = false, lastH = '';
function hud(on) { hudOn = on; $('hud').classList.toggle('on', on); $('slideB').classList.toggle('on', on && 'ontouchstart' in window); $('jumpB').classList.toggle('on', on && 'ontouchstart' in window); if (!on) $('powers').innerHTML = ''; }
function hudTick() {
  if (!hudOn) return;
  const md = MODES[G.mode];
  const d = G.mode === 'high' ? '♥'.repeat(Math.max(0, G.hearts)) + '♡'.repeat(Math.max(0, 3 - G.hearts)) : fmt(meters()) + 'm';
  const sub = G.mode === 'time' ? G.time.toFixed(1) + 's' : G.mode === 'daddy' ? 'PATIENCE ' + '♥'.repeat(Math.max(0, G.hearts)) + '♡'.repeat(Math.max(0, 3 - G.hearts)) : md.name;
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
  else if (G.state === 'title') { G.dist += 120 * dt; G.t += dt; G.phase = (G.phase + dt * 1.6) % 1; G.zoneT = Math.min(1, G.zoneT + dt / 1.2); titleScenes(dt); }
  render(dt); hudTick(); try { musicTick(); } catch (e) {}
}

/* ---------------- menus ---------------- */
let backTo = 'sTitle';
function showOv(id) { document.querySelectorAll('.ov').forEach(o => o.classList.toggle('on', o.id === id)); }
function menuStats() {
  const md = MODES[SAVE.mode] || MODES.endless, b = SAVE.best[SAVE.mode] | 0;
  $('tBest').textContent = md.unit === '$' ? '$' + fmt(b) : fmt(b) + 'm'; $('tCash').textContent = '$' + fmt(SAVE.cash); $('tMode').textContent = md.name; $('tChar').textContent = RUNNERS[SAVE.char].name;
}
function modesScreen() {
  $('mList').innerHTML = '';
  for (const [id, m] of Object.entries(MODES)) {
    const b = SAVE.best[id] | 0, el = document.createElement('div'); el.className = 'mode' + (id === SAVE.mode ? ' on' : '');
    el.innerHTML = '<div class="ic"></div><div class="t"><b></b><small></small></div><div class="bs"></div>';
    el.querySelector('.ic').textContent = m.ic; el.querySelector('b').textContent = m.name; el.querySelector('small').textContent = m.desc;
    el.querySelector('.bs').textContent = b ? 'BEST ' + (m.unit === '$' ? '$' + fmt(b) : fmt(b) + 'm') : 'NEW';
    el.onclick = () => (id === 'online' ? (SAVE.mode = 'online', persist(), netJoin()) : startRun(id)); $('mList').appendChild(el);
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
  const req = ++boardReq; mode = mode || MODES[SAVE.mode].lb || 'endless'; showOv('sBoard'); $('tabs').innerHTML = '';
  for (const [id, m] of Object.entries(MODES)) { if (!m.lb) continue; const b = document.createElement('button'); b.className = 'btn sm' + (m.lb === mode ? '' : ' alt'); b.textContent = m.name; b.onclick = () => openBoard(m.lb); $('tabs').appendChild(b); }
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
$('bPlay').onclick = () => (SAVE.mode === 'online' ? netJoin() : startRun(SAVE.mode in MODES ? SAVE.mode : 'endless'));
// 3D chase mode (run3d.js) shares cash, runner, jacket and sound with this game
window.CD3 = { addCash: (n) => { SAVE.cash = Math.max(0, SAVE.cash + n); persist(); menuStats(); }, cash: () => SAVE.cash, char: () => SAVE.char, runner: () => RUNNERS[SAVE.char],
  jacket: () => JACKETS.find((j) => j.id === SAVE.jacket) || JACKETS[0], best: () => SAVE.best.chase | 0, setBest: (v) => { SAVE.best.chase = Math.max(SAVE.best.chase | 0, v | 0); persist(); }, sound: () => SAVE.snd, back: () => { menuStats(); showOv('sTitle'); } };
$('b3d').onclick = () => { if (window.CD3_OPEN) { showOv(null); window.CD3_OPEN(); } };
$('bModes').onclick = modesScreen;
$('bChar').onclick = () => { charsView(); showOv('sChars'); };
$('bOnline').onclick = () => { SAVE.mode = 'online'; persist(); menuStats(); netJoin(); };
$('bOnReady').onclick = () => { store.set('zev_cd_name', ($('onName').value || '').toUpperCase().slice(0, 12)); NET.ready = !NET.ready; if (NET.ch) NET.ch.track(netMeta()).catch(() => {}); netDraw(); };
$('bOnChar').onclick = () => { charsView(); showOv('sChars'); NET.backTo = 'sOnline'; };
$('bOnLeave').onclick = () => { netLeave(); SAVE.mode = 'endless'; persist(); menuStats(); showOv('sTitle'); };
$('onName').addEventListener('change', () => { store.set('zev_cd_name', ($('onName').value || '').toUpperCase().slice(0, 12)); if (NET.ch) NET.ch.track(netMeta()).catch(() => {}); });
$('bCharDone').onclick = () => { if (NET.backTo === 'sOnline') { NET.backTo = null; if (NET.ch) NET.ch.track(netMeta()).catch(() => {}); netJoin(); } else showOv('sTitle'); };
addEventListener('pagehide', () => netLeave());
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
$('bBack').onclick = () => { if (window.ZevApp) ZevApp.exit(); else location.href = '../games/'; };
$('bSnd').onclick = $('bSnd2').onclick = () => { audio(); setSnd(!SAVE.snd); };
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { showOv(backTo === 'sOver' ? 'sOver' : 'sTitle'); backTo = 'sTitle'; menuStats(); });
$('pauseB').onclick = e => { e.stopPropagation(); pause(); };
$('bResume').onclick = resume;
$('bQuit').onclick = quitRun;
$('bRevive').onclick = () => revive(false);
$('bToken').onclick = () => revive(true);
$('bGiveUp').onclick = () => endRun('WIPED OUT');
$('bAgain').onclick = () => (G.mode === 'online' ? netJoin() : startRun(G.mode));
$('bShare').onclick = share;
$('bCard').onclick = shareCard;
$('bPost').onclick = postScore;
$('bOverShop').onclick = () => shopScreen('sOver');
$('bOverMenu').onclick = () => { showOv('sTitle'); menuStats(); };
setSnd(SAVE.snd); resize(); menuStats();
if (!restoreSnap()) showOv('sTitle');
window.CD = G;   // handy for testing in the console
requestAnimationFrame(loop);
})();
