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
  const c = document.createElement('canvas'); c.width = Math.ceil(w * K * DPR); c.height = Math.ceil(h * K * DPR);
  const x = c.getContext('2d'); x.setTransform(K * DPR, 0, 0, K * DPR, 0, -top * K * DPR); return [c, x];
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
  if (theme === 'day') {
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
  return TILES[key] = { c, w, h };
}
function tile(theme, layer) {
  const key = theme + layer; if (TILES[key]) return TILES[key];
  const isG = layer === 'ground', top = isG ? GY : 0, hgt = isG ? (H / K - GY + 4) : GY + 2;
  const [c, x] = mk(TW, hgt, top), R = seeded({ far: 7, mid: 11, near: 13, ground: 17 }[layer] + (theme === 'day' ? 0 : 50)), g = GY;
  const day = theme === 'day';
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
  return TILES[key] = { c, top, hgt };
}
function drawLayer(theme, layer, par, alpha) {
  const t = tile(theme, layer), off = ((G.dist * par) % TW + TW) % TW;
  ctx.globalAlpha = alpha;
  for (let x0 = -off; x0 < VW; x0 += TW) ctx.drawImage(t.c, x0, t.top, TW, t.hgt);
  ctx.globalAlpha = 1;
}
function sky(theme, alpha) { const s = skyArt(theme); ctx.globalAlpha = alpha; ctx.drawImage(s.c, -2, -2, s.w, s.h); ctx.globalAlpha = 1; }
function scenery(theme, a) { sky(theme, a); for (const [l, p] of LAYERS) drawLayer(theme, l, p, a); }

const GLOW = {};
function glow(col) { if (GLOW[col]) return GLOW[col]; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return GLOW[col] = c; }
function vignette(night) {
  const key = 'vig' + night; if (TILES[key]) return TILES[key];
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(W / 2)); c.height = Math.max(2, Math.round(H / 2)); const x = c.getContext('2d');
  const gy = GY * K / 2, v = x.createRadialGradient(c.width / 2, gy * 0.62, Math.min(c.width, gy) * 0.35, c.width / 2, gy * 0.62, Math.max(c.width, c.height) * 0.8);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, night ? 'rgba(40,8,60,0.55)' : 'rgba(70,30,10,0.35)'); x.fillStyle = v; x.fillRect(0, 0, c.width, c.height);
  return TILES[key] = c;
}
/* live atmosphere: streetlight cones, rain, lightning (night); sun bloom and floating pollen (day) */
const RAIN = [], MOTES = [];
let flashT = 0, nextFlash = 9;
function atmosphere(dt, theme, a) {
  if (a <= 0.02) return;
  ctx.globalAlpha = a;
  if (theme === 'night') {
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
    if (theme === 'day') { ctx.fillStyle = '#1e3412'; for (let k = 0; k < 9; k++) { const gx = x0 + k * 34 + 300; ctx.beginPath(); ctx.moveTo(gx - 12, bottom + 4); ctx.quadraticCurveTo(gx - 4, bottom - 60 - (k % 3) * 14, gx + 2, bottom - 70 - (k % 3) * 16); ctx.quadraticCurveTo(gx + 6, bottom - 40, gx + 14, bottom + 4); ctx.fill(); } }
    else { ctx.fillStyle = '#0c0a12'; ctx.fillRect(x0 + 520, bottom - 150, 16, 154); ctx.fillRect(x0 + 500, bottom - 150, 56, 10); }
  }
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
  if (G.air) { G.vy -= 3000 * dt; G.py += G.vy * dt; if (G.py <= 0) { G.py = 0; G.vy = 0; G.air = false; G.landT = 0.13; dust(5); if (G.slamSlide) { G.slamSlide = false; G.slideT = 0.72; SFX.slide(); } } }
  if (G.slideT > 0) G.slideT -= dt;
  G.landT = Math.max(0, (G.landT || 0) - dt);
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
  const g0 = crutch(sh[0] - 3, sh[1] + 8, ca + 0.08, 104, true);
  seg(sh[0] - 2, sh[1] + 4, g0[0], g0[1], 10, shade(J.c, -0.35));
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
  const grip = crutch(sh[0] + 4, sh[1] + 8, ca - 0.06, 104, false);
  seg(sh[0] + 2, sh[1] + 4, grip[0], grip[1], 12, J.c, shade(J.c, 0.25)); line(sh[0] + 5, sh[1] + 3, grip[0] + 2, grip[1] - 3, 2.6, J.s);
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
  const cur = theme(), prev = cur === 'day' ? 'night' : 'day', a = G.zoneT;
  if (a < 1) scenery(prev, 1);
  scenery(cur, a);
  if (a < 1) atmosphere(dt, prev, 1 - a);
  atmosphere(dt, cur, a);
  if (a < 1) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = Math.max(0, 0.85 - a * 1.7); ctx.fillRect(-20, -20, VW + 40, H / K + 40); ctx.globalAlpha = 1; }
  for (const b of G.bills) drawBill(b);
  for (const p of G.pows) drawPow(p);
  for (const o of G.obs) { if (!o.fly) { const sx = PX + (o.x - G.dist), w = o.w * (o.y0 > 0 ? 0.75 : 0.66); ctx.globalAlpha = o.y0 > 0 ? 0.55 : 0.9; ctx.drawImage(glow('rgba(0,0,0,0.6)'), sx + o.w / 2 - w, GY - 8, w * 2, 20); ctx.globalAlpha = 1; } drawObs(o); }
  if (G.state !== 'title') drawPerci(PX, GY - G.py);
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
  ctx.drawImage(vignette(!!G.night), -2, -2, VW + 4, H / K + 4);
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
  render(dt); hudTick(); try { musicTick(); } catch (e) {}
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
