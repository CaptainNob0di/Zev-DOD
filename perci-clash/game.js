/* Perci Clash: a base-building strategy game in the Perci Shorti world (ZEV).
   Village: build and upgrade on an isometric grid, collect Zev Coins from Side Hustles, train the crew.
   Battle: drop troops around a base (BROKE-pilot campaign bases or other players' saved bases), 3 stars, loot.
   Coins are Zev Coins: signed-in players use their account wallet (zev_wallet / clash_spend / zev_earn);
   guests play with coins kept on this device. Online raids and trophies need an account (clash_* functions). */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const URL_ = 'https://gfxtobocpqagikouxqmp.supabase.co', KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev'; // publishable key (public by design)
const SAVE = 'zev_clash_v1';
const N = 30, IN0 = 3, IN1 = 27;          // map tiles; you build inside [IN0, IN1)
const TW = 64, TH = 32;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => Date.now() / 1000;
const fmtT = (s) => { s = Math.max(0, Math.ceil(s)); if (s < 60) return s + 's'; if (s < 3600) return Math.floor(s / 60) + 'm ' + (s % 60 ? (s % 60) + 's' : ''); return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm'; };
const fmtN = (n) => Math.floor(n).toLocaleString();

/* ------------------------------------------------------------------ data */
const IMG = {}; ['perci', 'miracle', 'chatgpt', 'jessica', 'mixi', 'trex', 'brokepilot'].forEach((k) => { const i = new Image(); i.src = '../perci-game/assets/' + k + '_tok.png'; IMG[k] = i; });
// per-level arrays are index 0..4 (levels 1..5). max: how many you can own at each HQ level.
const BD = {
  hq:     { name: 'PERCI HQ', size: 4, icon: '🛋️', col: '#c81e32', h: 46, hp: [1500, 2200, 3000, 3900, 5000], cost: [0, 800, 2000, 4000, 7000], time: [0, 60, 300, 1200, 3600], max: [1, 1, 1, 1, 1], desc: 'Your couch. Level it up to unlock more buildings. Wreck it in a raid for a star.' },
  mint:   { name: 'SIDE HUSTLE', size: 3, icon: '💸', col: '#2fae5a', h: 30, hp: [400, 520, 650, 800, 980], cost: [120, 300, 700, 1400, 2500], time: [10, 60, 300, 1200, 2700], rate: [60, 100, 150, 210, 280], cap: [150, 250, 400, 600, 800], max: [1, 2, 2, 3, 4], desc: 'Makes Zev Coins every hour. Tap it to collect.' },
  camp:   { name: 'THE CRIB', size: 3, icon: '🏕️', col: '#8a6a3c', h: 18, hp: [300, 380, 460, 560, 680], cost: [100, 250, 600, 1200, 2200], time: [10, 60, 300, 1200, 2700], room: [20, 25, 30, 35, 40], max: [1, 1, 2, 2, 3], desc: 'Where your army waits. More cribs = bigger army.' },
  chat:   { name: 'GROUP CHAT', size: 3, icon: '💬', col: '#3a6fe0', h: 34, hp: [350, 450, 560, 680, 820], cost: [100, 300, 800, 1600, 3000], time: [10, 60, 300, 1200, 2700], max: [1, 1, 1, 1, 1], desc: 'Recruits the crew. Level 2 unlocks Miracle, 3 Jessica, 4 TRex.' },
  turret: { name: 'GOLD BLASTER', size: 3, icon: '🔫', col: '#d9a400', h: 34, def: 1, hp: [420, 520, 640, 780, 950], cost: [150, 400, 900, 1800, 3200], time: [10, 90, 420, 1500, 3000], range: 6.5, dps: [18, 25, 33, 42, 54], rate: 0.8, max: [1, 2, 2, 3, 4], desc: 'Steady laser fire at one target.' },
  sniper: { name: 'POP QUIZ TOWER', size: 2, icon: '📝', col: '#e0466a', h: 52, def: 1, hp: [300, 380, 470, 570, 690], cost: [250, 600, 1300, 2400, 4000], time: [30, 180, 600, 1800, 3600], range: 9.5, dps: [20, 27, 35, 45, 58], rate: 2.4, max: [0, 1, 2, 2, 3], desc: 'Long range. Slow, heavy shots.' },
  zapper: { name: 'WI-FI ZAPPER', size: 2, icon: '📶', col: '#00c2e0', h: 40, def: 1, hp: [320, 400, 490, 600, 720], cost: [300, 700, 1500, 2800, 4500], time: [30, 180, 600, 1800, 3600], range: 4.2, dps: [30, 40, 52, 66, 82], rate: 1.2, chain: 3, max: [0, 1, 1, 2, 2], desc: 'Short range. Lightning jumps between 3 troops.' },
  mortar: { name: 'FIRE DRILL', size: 3, icon: '⏰', col: '#ff6a2a', h: 26, def: 1, hp: [400, 500, 610, 740, 890], cost: [400, 900, 1800, 3200, 5000], time: [60, 300, 900, 2400, 3600], range: 10, minr: 3.5, dps: [16, 22, 29, 37, 47], rate: 3.5, splash: 1.6, max: [0, 0, 1, 1, 2], desc: 'Lobs alarm clocks that blow up groups. Can\'t hit up close.' },
  wall:   { name: 'WALL', size: 1, icon: '', col: '#9a8fb0', h: 16, wall: 1, hp: [250, 450, 750, 1150, 1650], cost: [5, 20, 60, 140, 260], time: [0, 0, 0, 0, 0], max: [20, 35, 50, 65, 80], desc: 'Slows raiders down. Upgrades are instant.' },
};
const ORDER = ['mint', 'camp', 'chat', 'turret', 'sniper', 'zapper', 'mortar', 'wall', 'hq'];
// troops. target: any | def (defenses) | res (Side Hustles) | wall
const TD = {
  perci:   { name: 'PERCI', space: 1, cost: 12, hp: 130, dps: 16, range: 0.9, speed: 1.7, target: 'any', chat: 1, col: '#ffd60a', desc: 'Gold blaster. Hits anything.' },
  mixi:    { name: 'MIXI', space: 1, cost: 9, hp: 65, dps: 12, range: 0.8, speed: 2.7, target: 'res', resx: 2, chat: 1, col: '#ff78c8', desc: 'Super fast. Goes for Side Hustles first (double damage).' },
  miracle: { name: 'MIRACLE', space: 2, cost: 22, hp: 75, dps: 19, range: 3.4, speed: 1.9, target: 'any', chat: 2, col: '#3fe0d8', desc: 'Shoots from range over walls.' },
  jessica: { name: 'JESSICA', space: 2, cost: 26, hp: 60, dps: 0, boom: 420, range: 0.6, speed: 2.2, target: 'wall', chat: 3, col: '#7cff6b', desc: 'Hacks walls open. One big hit, then she logs off.' },
  trex:    { name: 'TREX', space: 5, cost: 60, hp: 950, dps: 22, range: 1.0, speed: 1.15, target: 'def', chat: 4, col: '#ff2a3a', desc: 'Cyborg tank. Walks straight to the defenses.' },
};
const HERO = { name: 'CHATGPT', hp: 1100, dps: 40, range: 4.6, speed: 1.6, target: 'any', col: '#00e6ff', img: 'chatgpt' };

/* ------------------------------------------------------------------ save */
function fresh() {
  const c = 13;
  const b = [
    { t: 'hq', x: c, y: c, l: 1 }, { t: 'mint', x: c - 5, y: c, l: 1 }, { t: 'camp', x: c + 6, y: c + 1, l: 1 },
    { t: 'chat', x: c, y: c + 6, l: 1 }, { t: 'turret', x: c, y: c - 5, l: 1 },
  ];
  b.forEach((o, i) => (o.id = i + 1));
  return { v: 1, id: 6, b, army: { perci: 6, mixi: 4 }, coins: 600, tr: 0, name: '', camp: {}, last: now() };
}
let S;
try { S = JSON.parse(localStorage.getItem(SAVE)); } catch (e) { S = null; }
if (!S || !S.b) S = fresh();
let saveT = 0;
function save() { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} dirtyOnline = true; }
const hqL = () => (S.b.find((b) => b.t === 'hq') || { l: 1 }).l;
const count = (t) => S.b.filter((b) => b.t === t).length;
const maxOf = (t) => BD[t].max[hqL() - 1];
const busy = () => S.b.filter((b) => b.up).length;
const BUILDERS = 2;
const roomTotal = () => S.b.filter((b) => b.t === 'camp' && b.l > 0).reduce((s, b) => s + BD.camp.room[b.l - 1], 0);
const armyUsed = () => Object.keys(S.army).reduce((s, k) => s + (S.army[k] || 0) * TD[k].space, 0);
const chatL = () => Math.max(0, ...S.b.filter((b) => b.t === 'chat').map((b) => b.l));

/* ------------------------------------------------------------------ account / coins */
function auth() { try { return JSON.parse(localStorage.getItem('ps_auth')); } catch (e) { return null; } }
function claims(s) { try { return JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return {}; } }
function member(s) { if (!s || !s.access_token) return null; const c = claims(s); return !c.is_anonymous && (c.email || s.email) ? (c.sub || s.user) : null; }
async function session() {
  const s = auth(); if (!member(s)) return null;
  if (s.expires_at > now() + 60) return s;
  try {
    const r = await fetch(URL_ + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
    if (!r.ok) return null; const j = await r.json(); const cur = auth(); if (!cur || member(cur) !== member(s)) return null;
    const n = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || now() + (j.expires_in || 3600), user: j.user && j.user.id, email: (j.user && j.user.email) || s.email || '' };
    localStorage.setItem('ps_auth', JSON.stringify(n)); return n;
  } catch (e) { return null; }
}
async function rpc(fn, args) {
  const s = await session(); if (!s) return { error: 'Sign in to play online' };
  try {
    const r = await fetch(URL_ + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : {}; } catch (e) {}
    if (!r.ok) return { error: (j && (j.message || j.hint)) || 'Network error' };
    return j === null ? {} : j;
  } catch (e) { return { error: 'No connection' }; }
}
const ONLINE = () => !!member(auth());
let wallet = null;   // account coins when signed in
const coins = () => (ONLINE() ? (wallet == null ? 0 : wallet) : S.coins);
async function refreshWallet() { if (!ONLINE()) { wallet = null; hud(); return; } const r = await rpc('zev_wallet'); if (r && typeof r.coins === 'number') wallet = r.coins; hud(); }
async function spend(n, what) {
  n = Math.ceil(n); if (n <= 0) return true;
  if (coins() < n) { toast('Not enough Zev Coins', 1); return false; }
  if (!ONLINE()) { S.coins -= n; save(); hud(); return true; }
  const r = await rpc('clash_spend', { p_amount: n, p_what: what });
  if (r.error) { toast(r.error, 1); refreshWallet(); return false; }
  wallet = r.coins; hud(); return true;
}
async function earn(n) {   // returns how many actually landed
  n = Math.floor(n); if (n <= 0) return 0;
  if (!ONLINE()) { S.coins += n; save(); hud(); return n; }
  const r = await rpc('zev_earn', { p_amount: Math.min(300, n) });
  if (r.error || typeof r.coins !== 'number') { toast(r.error || 'Could not reach your wallet', 1); return 0; }
  wallet = r.coins; hud(); return r.added || 0;
}

/* ------------------------------------------------------------------ canvas + camera */
const cv = $('cv'), ctx = cv.getContext('2d');
let VW = 0, VH = 0, DPR = 1;
const cam = { x: 0, y: (N * TH) / 2, z: 1 };
function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); VW = innerWidth; VH = innerHeight; cv.width = VW * DPR; cv.height = VH * DPR; cam.z = clamp(cam.z, minZ(), 2.4); }
addEventListener('resize', resize); resize();
function minZ() { return Math.min(VW / (N * TW * 0.95), VH / (N * TH * 1.05)); }
cam.z = clamp(Math.min(VW / (N * TW * 0.62), VH / (N * TH * 0.75)), minZ(), 2.4);
const iso = (gx, gy) => ({ x: (gx - gy) * TW / 2, y: (gx + gy) * TH / 2 });
const toScr = (gx, gy, z = 0) => { const p = iso(gx, gy); return { x: (p.x - cam.x) * cam.z + VW / 2, y: (p.y - z - cam.y) * cam.z + VH / 2 }; };
function toGrid(sx, sy) { const wx = (sx - VW / 2) / cam.z + cam.x, wy = (sy - VH / 2) / cam.z + cam.y; return { x: (wx / (TW / 2) + wy / (TH / 2)) / 2, y: (wy / (TH / 2) - wx / (TW / 2)) / 2 }; }
function clampCam() { cam.x = clamp(cam.x, -N * TW / 2, N * TW / 2); cam.y = clamp(cam.y, 0, N * TH); }

/* ------------------------------------------------------------------ helpers: occupancy */
function occ(list, skip) { const g = new Int32Array(N * N); for (const b of list) { if (b === skip || b.dead) continue; const s = BD[b.t].size; for (let y = b.y; y < b.y + s; y++) for (let x = b.x; x < b.x + s; x++) if (x >= 0 && y >= 0 && x < N && y < N) g[y * N + x] = b.id || 1; } return g; }
function fits(t, x, y, skip) {
  const s = BD[t].size; if (x < IN0 || y < IN0 || x + s > IN1 || y + s > IN1) return false;
  const g = occ(S.b, skip); for (let yy = y; yy < y + s; yy++) for (let xx = x; xx < x + s; xx++) if (g[yy * N + xx]) return false; return true;
}

/* ------------------------------------------------------------------ village state / timers */
function tickVillage() {
  const t = now(); let changed = false;
  for (const b of S.b) {
    if (b.up && b.up <= t) { b.l++; delete b.up; changed = true; toast(BD[b.t].name + ' reached level ' + b.l + '!'); fx.push({ k: 'ring', gx: b.x + BD[b.t].size / 2, gy: b.y + BD[b.t].size / 2, t: 0, col: '#7dff6a' }); }
    if (b.t === 'mint' && b.l > 0) { const L = b.l - 1; const last = b.mt || t; b.acc = Math.min(BD.mint.cap[L], (b.acc || 0) + Math.max(0, t - last) * BD.mint.rate[L] / 3600); b.mt = t; }
  }
  if (changed) { save(); hud(); }
}
function bLevelShown(b) { return b.up && b.l === 0 ? 0 : b.l; }

/* ------------------------------------------------------------------ drawing */
const tokCache = {};
function tok(k, r, ring) {   // round character token
  const key = k + r + ring; if (tokCache[key]) return tokCache[key];
  const im = IMG[k]; if (!im || !im.complete || !im.naturalWidth) return null;
  const c = document.createElement('canvas'), d = Math.ceil(r * 2 + 6); c.width = c.height = d; const g = c.getContext('2d');
  g.beginPath(); g.arc(d / 2, d / 2, r + 2.5, 0, 7); g.fillStyle = ring; g.fill();
  g.save(); g.beginPath(); g.arc(d / 2, d / 2, r, 0, 7); g.clip(); g.drawImage(im, d / 2 - r, d / 2 - r, r * 2, r * 2); g.restore();
  return (tokCache[key] = c);
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; r = clamp(r * k, 0, 255) | 0; g = clamp(g * k, 0, 255) | 0; b = clamp(b * k, 0, 255) | 0; return `rgb(${r},${g},${b})`; }
function poly(pts, fill, stroke) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); } }
function drawGround(battle) {
  const corners = [toScr(0, 0), toScr(N, 0), toScr(N, N), toScr(0, N)];
  poly(corners, battle ? '#4f8a3a' : '#5a9a40');
  // build zone
  poly([toScr(IN0, IN0), toScr(IN1, IN0), toScr(IN1, IN1), toScr(IN0, IN1)], battle ? '#548f3d' : '#63a847');
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.07)';
  for (let i = IN0; i <= IN1; i++) { const a = toScr(i, IN0), b = toScr(i, IN1), c = toScr(IN0, i), d = toScr(IN1, i); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke(); }
  // a few tufts / trees on the border
  for (let i = 0; i < 40; i++) {
    const r = (i * 9301 + 49297) % 233280 / 233280, q = (i * 7919 + 1237) % 1000 / 1000;
    const side = i % 4; let gx, gy; const a = r * N, e = q * (IN0 - 0.6) + 0.3;
    if (side === 0) { gx = a; gy = e; } else if (side === 1) { gx = N - e; gy = a; } else if (side === 2) { gx = a; gy = N - e; } else { gx = e; gy = a; }
    const p = toScr(gx, gy); const z = cam.z;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 11 * z, 5 * z, 0, 0, 7); ctx.fill();
    ctx.fillStyle = i % 3 ? '#2f6e2a' : '#3b8030'; ctx.beginPath(); ctx.arc(p.x, p.y - 14 * z, 11 * z, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a9a3a'; ctx.beginPath(); ctx.arc(p.x - 3 * z, p.y - 18 * z, 6 * z, 0, 7); ctx.fill();
  }
}
function drawBox(x, y, s, h, col, alpha) {
  const z = cam.z, A = toScr(x, y), B = toScr(x + s, y), C = toScr(x + s, y + s), D = toScr(x, y + s), up = (p) => ({ x: p.x, y: p.y - h * z });
  ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.lineWidth = Math.max(1, 1.6 * z); ctx.lineJoin = 'round';
  poly([D, C, up(C), up(D)], shade(col, 0.62), '#100814');
  poly([B, C, up(C), up(B)], shade(col, 0.8), '#100814');
  poly([up(A), up(B), up(C), up(D)], col, '#100814');
  ctx.globalAlpha = 1;
  return { top: { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 - h * z } };
}
function drawBuilding(b, o) {   // o: {battle, sel, ghost, ok}
  const d = BD[b.t], s = d.size, z = cam.z;
  if (b.dead) { // rubble
    const P = toScr(b.x + s / 2, b.y + s / 2); ctx.fillStyle = 'rgba(40,30,30,.55)'; ctx.beginPath(); ctx.ellipse(P.x, P.y, s * 22 * z, s * 11 * z, 0, 0, 7); ctx.fill();
    for (let i = 0; i < s * 3; i++) { const q = toScr(b.x + 0.3 + ((i * 37) % 10) / 10 * (s - 0.6), b.y + 0.3 + ((i * 61) % 10) / 10 * (s - 0.6)); ctx.fillStyle = i % 2 ? '#5a4a48' : '#3a302e'; ctx.fillRect(q.x - 3 * z, q.y - 4 * z, 7 * z, 5 * z); }
    return;
  }
  if (d.wall) { drawWall(b, o); return; }
  const inset = 0.18, x = b.x + inset, y = b.y + inset, ss = s - inset * 2;
  // pad
  poly([toScr(b.x, b.y), toScr(b.x + s, b.y), toScr(b.x + s, b.y + s), toScr(b.x, b.y + s)], o.ghost ? (o.ok ? 'rgba(125,255,106,.35)' : 'rgba(255,59,85,.45)') : 'rgba(60,40,20,.28)');
  const lvl = b.l || 1, col = d.col, h = d.h * (0.85 + lvl * 0.06);
  const hit = b.hitT > 0 ? 1.3 : 1;
  const r = drawBox(x, y, ss, h, hit > 1 ? '#ffffff' : col, o.ghost ? 0.75 : 1);
  // roofs / details
  const T = r.top;
  if (b.t === 'hq') { drawBox(x + 0.5, y + 0.5, ss - 1, h + 18, '#7a1426', o.ghost ? 0.75 : 1); const im = tok('perci', 15 * z, '#ffd60a'); if (im) ctx.drawImage(im, T.x - im.width / 2, T.y - 34 * z - im.height / 2); }
  else if (d.def) {
    const a = b.aim == null ? -0.6 : b.aim; ctx.strokeStyle = '#100814'; ctx.lineWidth = 9 * z; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(T.x, T.y - 6 * z); ctx.lineTo(T.x + Math.cos(a) * 20 * z, T.y - 6 * z + Math.sin(a) * 10 * z); ctx.stroke();
    ctx.strokeStyle = b.t === 'zapper' ? '#9ff6ff' : b.t === 'sniper' ? '#ffb3c0' : '#ffe680'; ctx.lineWidth = 5 * z; ctx.stroke();
    ctx.fillStyle = shade(col, 1.15); ctx.beginPath(); ctx.ellipse(T.x, T.y - 4 * z, 12 * z, 7 * z, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#100814'; ctx.lineWidth = 1.5 * z; ctx.stroke();
  }
  if (d.icon) { ctx.font = `${Math.round(22 * z)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.icon, T.x + (d.def ? 18 * z : 0), T.y - (b.t === 'hq' ? 4 : 2) * z - (d.def ? 18 * z : 0)); }
  // Side Hustle coin bubble
  if (!o.battle && b.t === 'mint' && (b.acc || 0) >= 10) { const bob = Math.sin(perfT * 4 + b.id) * 3 * z; ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#100814'; ctx.lineWidth = 2 * z; ctx.beginPath(); ctx.arc(T.x, T.y - 34 * z + bob, 13 * z, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#100814'; ctx.font = `${Math.round(13 * z)}px Anton, Impact`; ctx.fillText('Z', T.x, T.y - 33 * z + bob); }
  // upgrade scaffold + timer
  if (!o.battle && b.up) { const left = b.up - now(); ctx.fillStyle = '#100814cc'; const w = 70 * z; ctx.fillRect(T.x - w / 2, T.y - 52 * z, w, 16 * z); ctx.fillStyle = '#7dff6a'; ctx.font = `${Math.round(12 * z)}px Anton, Impact`; ctx.fillText('🔨 ' + fmtT(left), T.x, T.y - 44 * z); }
  // hp bar in battle
  if (o.battle && b.hp < b.max) { const w = 46 * z, p = b.hp / b.max; ctx.fillStyle = '#100814'; ctx.fillRect(T.x - w / 2 - 1, T.y - 40 * z, w + 2, 7 * z); ctx.fillStyle = p > 0.5 ? '#7dff6a' : p > 0.25 ? '#ffd60a' : '#ff3b55'; ctx.fillRect(T.x - w / 2, T.y - 39 * z, w * p, 5 * z); }
  if (o.sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5 * z; ctx.setLineDash([6 * z, 5 * z]); poly([toScr(b.x, b.y), toScr(b.x + s, b.y), toScr(b.x + s, b.y + s), toScr(b.x, b.y + s)], null, '#fff'); ctx.setLineDash([]);
    if (d.range) { const c = toScr(b.x + s / 2, b.y + s / 2); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(c.x, c.y, d.range * TW / 2 * z * 1.414, d.range * TH / 2 * z * 1.414, 0, 0, 7); ctx.stroke(); } }
  if (!o.battle && !o.ghost && lvl) { ctx.font = `${Math.round(11 * z)}px Anton, Impact`; ctx.fillStyle = '#fff'; const p = toScr(b.x + s, b.y + s); ctx.fillText('L' + lvl, p.x, p.y - 6 * z); }
}
function drawWall(b, o) {
  const z = cam.z, h = 14 + (b.l || 1) * 3, cols = ['#9a8fb0', '#b0a070', '#c86a3a', '#7a8aa8', '#d8b0ff'];
  const col = b.hitT > 0 ? '#ffffff' : cols[(b.l || 1) - 1];
  const list = o.list || S.b, has = (dx, dy) => list.some((w) => w.t === 'wall' && !w.dead && w.x === b.x + dx && w.y === b.y + dy);
  drawBox(b.x + 0.28, b.y + 0.28, 0.44, h, col, o.ghost ? 0.7 : 1);
  if (has(1, 0)) drawBox(b.x + 0.72, b.y + 0.34, 0.56, h - 3, col);
  if (has(0, 1)) drawBox(b.x + 0.34, b.y + 0.72, 0.32, h - 3, col);
  if (o.ghost && !o.ok) { const P = toScr(b.x + 0.5, b.y + 0.5); ctx.fillStyle = 'rgba(255,59,85,.5)'; ctx.beginPath(); ctx.arc(P.x, P.y, 10 * z, 0, 7); ctx.fill(); }
}
function drawUnit(u) {
  const z = cam.z, P = toScr(u.x, u.y), hop = Math.abs(Math.sin(u.walk * 9)) * (u.moving ? 4 : 0) * z, r = (u.hero ? 15 : u.k === 'trex' ? 14 : 10) * z;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(P.x, P.y, r, r * 0.45, 0, 0, 7); ctx.fill();
  const im = tok(u.img, Math.round(r), u.hit > 0 ? '#ffffff' : u.col);
  if (im) ctx.drawImage(im, P.x - im.width / 2, P.y - r - 8 * z - hop - im.height / 2 + r);
  else { ctx.fillStyle = u.col; ctx.beginPath(); ctx.arc(P.x, P.y - r - hop, r, 0, 7); ctx.fill(); }
  if (u.hp < u.max) { const w = 26 * z; ctx.fillStyle = '#100814'; ctx.fillRect(P.x - w / 2, P.y - r * 2 - 14 * z - hop, w, 5 * z); ctx.fillStyle = '#7dff6a'; ctx.fillRect(P.x - w / 2 + 1, P.y - r * 2 - 13 * z - hop, (w - 2) * u.hp / u.max, 3 * z); }
}

/* ------------------------------------------------------------------ effects */
let fx = [];
function stepFx(dt) {
  for (const f of fx) f.t += dt;
  fx = fx.filter((f) => f.t < (f.life || 0.6));
}
function drawFx() {
  const z = cam.z;
  for (const f of fx) {
    const k = f.t / (f.life || 0.6);
    if (f.k === 'ring') { const P = toScr(f.gx, f.gy); ctx.strokeStyle = f.col; ctx.globalAlpha = 1 - k; ctx.lineWidth = 4 * z; ctx.beginPath(); ctx.ellipse(P.x, P.y, (10 + k * 80) * z, (5 + k * 40) * z, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    if (f.k === 'beam') { const A = toScr(f.ax, f.ay, f.az || 30), B = toScr(f.bx, f.by, 14); ctx.strokeStyle = f.col; ctx.globalAlpha = 1 - k; ctx.lineWidth = (f.w || 3) * z; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); ctx.globalAlpha = 1; }
    if (f.k === 'zap') { ctx.strokeStyle = '#bff8ff'; ctx.globalAlpha = 1 - k; ctx.lineWidth = 3 * z; ctx.beginPath(); f.pts.forEach((p, i) => { const S2 = toScr(p.x, p.y, i ? 14 : 40); const jx = i ? (Math.random() - 0.5) * 8 * z : 0; i ? ctx.lineTo(S2.x + jx, S2.y) : ctx.moveTo(S2.x, S2.y); }); ctx.stroke(); ctx.globalAlpha = 1; }
    if (f.k === 'lob') { const t = Math.min(1, k * 1.0); const gx = f.ax + (f.bx - f.ax) * t, gy = f.ay + (f.by - f.ay) * t, hz = 30 + Math.sin(t * Math.PI) * 120; const P = toScr(gx, gy, hz); ctx.font = `${Math.round(18 * z)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('⏰', P.x, P.y); }
    if (f.k === 'boom') { const P = toScr(f.gx, f.gy); ctx.fillStyle = `rgba(255,${160 - k * 120},40,${1 - k})`; ctx.beginPath(); ctx.ellipse(P.x, P.y, (20 + k * 50) * z * f.r, (10 + k * 25) * z * f.r, 0, 0, 7); ctx.fill(); }
    if (f.k === 'txt') { const P = toScr(f.gx, f.gy, 50 + k * 40); ctx.globalAlpha = 1 - k; ctx.font = `${Math.round(18 * z)}px Anton, Impact`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#100814'; ctx.strokeText(f.s, P.x, P.y); ctx.fillStyle = f.col || '#ffd60a'; ctx.fillText(f.s, P.x, P.y); ctx.globalAlpha = 1; }
  }
}

/* ------------------------------------------------------------------ UI basics */
let toastT = 0;
function toast(s, bad) { const t = $('toast'); t.textContent = s; t.classList.toggle('bad', !!bad); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1900); }
function hud() {
  $('coins').textContent = fmtN(coins()); $('troph').textContent = fmtN(S.tr || 0); $('builders').textContent = (BUILDERS - busy()) + '/' + BUILDERS;
  $('pname').textContent = (S.name || 'PLAYER').toUpperCase();
  $('acct').innerHTML = ONLINE() ? 'Account coins • online' : 'Guest coins • <a href="/perci-game/account.html?back=/perci-clash/">sign in</a>';
}
const sheet = $('sheet'), sb = $('sb');
function openSheet(html) { sb.innerHTML = html; sheet.classList.add('on'); }
function closeSheet() { sheet.classList.remove('on'); sel = null; }
$('sx').onclick = closeSheet;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ------------------------------------------------------------------ village interaction */
let mode = 'village';   // village | place | battle
let sel = null, placing = null, perfT = 0;
function buildingAt(gx, gy, list) { for (let i = list.length - 1; i >= 0; i--) { const b = list[i]; if (b.dead) continue; const s = BD[b.t].size; if (gx >= b.x && gx < b.x + s && gy >= b.y && gy < b.y + s) return b; } return null; }
function infoSheet(b) {
  sel = b; const d = BD[b.t], L = Math.max(1, b.l), maxL = Math.min(5, hqL() + (b.t === 'hq' ? 1 : 0)), next = L < 5 ? L : null;
  let kv = `<span>Level</span><b>${b.l === 0 ? 'Building...' : b.up ? L + ' → ' + (L + 1) : L}</b><span>Hit points</span><b>${d.hp[L - 1]}</b>`;
  if (d.dps) kv += `<span>Damage / sec</span><b>${d.dps[L - 1]}</b><span>Range</span><b>${d.range} tiles</b>`;
  if (b.t === 'mint') kv += `<span>Makes</span><b>${d.rate[L - 1]} coins / hour</b><span>Holds</span><b>${d.cap[L - 1]}</b><span>Ready</span><b>${Math.floor(b.acc || 0)}</b>`;
  if (b.t === 'camp') kv += `<span>Army room</span><b>${d.room[L - 1]}</b>`;
  let btns = '';
  if (b.t === 'mint') btns += `<button class="btn green" id="iCol">COLLECT ${Math.floor(b.acc || 0)}</button>`;
  if (b.up) btns += `<button class="btn purple" id="iFast">FINISH NOW • ${speedCost(b)} Z</button>`;
  else if (next && L < maxL) btns += `<button class="btn" id="iUp">UPGRADE • ${fmtN(d.cost[L])} Z${d.time[L] ? ' • ' + fmtT(d.time[L]) : ''}</button>`;
  else if (next) btns += `<button class="btn" disabled>${b.t === 'hq' ? 'MAX' : 'UPGRADE PERCI HQ FIRST'}</button>`;
  if (b.t !== 'hq') btns += `<button class="btn white" id="iMove">MOVE</button>`;
  if (b.t === 'chat') btns += `<button class="btn blue" id="iArmy">ARMY</button>`;
  openSheet(`<h2>${d.icon} ${d.name}</h2><div style="font-size:13px;color:#cbb8ee">${d.desc}</div><div class="kv">${kv}</div><div class="row">${btns}</div>`);
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  on('iCol', () => collect(b)); on('iUp', () => upgrade(b)); on('iFast', () => finishNow(b)); on('iArmy', () => armySheet());
  on('iMove', () => { closeSheet(); startPlace(b.t, b); });
}
const speedCost = (b) => Math.max(1, Math.ceil((b.up - now()) / 10));
async function collect(b) {
  tickVillage(); const amt = Math.floor(b.acc || 0); if (amt < 1) { toast('Nothing to collect yet'); return; }
  const got = await earn(amt);
  if (got > 0) { b.acc = Math.max(0, (b.acc || 0) - got); save(); fx.push({ k: 'txt', gx: b.x + 1.5, gy: b.y + 1.5, s: '+' + got + ' Z', t: 0, life: 1.1 }); SFX('coin'); }
  else if (ONLINE()) toast('Wallet is cooling down. Try again in a few seconds.');
  if (got < amt && got > 0 && ONLINE()) toast('+' + got + ' Z (the rest waits in the Side Hustle)');
  if (sel === b) infoSheet(b);
}
async function upgrade(b) {
  const d = BD[b.t], L = b.l; if (busy() >= BUILDERS && d.time[L]) { toast('Both builders are busy', 1); return; }
  if (!(await spend(d.cost[L], b.t + '_up'))) return;
  if (d.time[L]) b.up = now() + d.time[L]; else { b.l++; fx.push({ k: 'ring', gx: b.x + 0.5, gy: b.y + 0.5, t: 0, col: '#7dff6a' }); }
  save(); hud(); SFX('build'); infoSheet(b);
}
async function finishNow(b) { if (!b.up) return; if (!(await spend(speedCost(b), 'speed'))) return; b.up = now() - 1; tickVillage(); infoSheet(b); }
// placing new buildings or moving them
function startPlace(t, moving) {
  closeSheet(); mode = 'place';
  const c = toGrid(VW / 2, VH / 2), s = BD[t].size;
  placing = { t, x: Math.round(c.x - s / 2), y: Math.round(c.y - s / 2), moving, l: moving ? moving.l : 1, id: -1 };
  if (moving) { placing.x = moving.x; placing.y = moving.y; }
  $('place').classList.add('on'); $('bottom').style.display = 'none';
}
function endPlace() { mode = 'village'; placing = null; $('place').classList.remove('on'); $('bottom').style.display = ''; }
$('pNo').onclick = endPlace;
$('pYes').onclick = async () => {
  const p = placing; if (!p) return;
  if (!fits(p.t, p.x, p.y, p.moving)) { toast("Can't build there", 1); return; }
  if (p.moving) { p.moving.x = p.x; p.moving.y = p.y; save(); endPlace(); return; }
  const d = BD[p.t];
  if (count(p.t) >= maxOf(p.t)) { toast('Upgrade Perci HQ to build more', 1); return; }
  if (d.time[0] && busy() >= BUILDERS) { toast('Both builders are busy', 1); return; }
  if (!(await spend(d.cost[0], p.t + '_new'))) return;
  const b = { id: S.id++, t: p.t, x: p.x, y: p.y, l: d.time[0] ? 0 : 1 };
  if (d.time[0]) b.up = now() + d.time[0];
  if (p.t === 'mint') b.mt = now() + d.time[0];
  S.b.push(b); save(); hud(); SFX('build');
  if (p.t === 'wall' && count('wall') < maxOf('wall')) { placing = { ...p, x: p.x + 1 }; return; }   // keep laying walls
  endPlace();
};
function shopSheet() {
  const cards = ORDER.filter((t) => t !== 'hq').map((t) => {
    const d = BD[t], have = count(t), mx = maxOf(t), nextHq = d.max.findIndex((m) => m > have) + 1;
    const lock = have >= mx;
    return `<div class="card ${lock ? 'lock' : ''}"><span class="n">${have}/${mx}</span><div class="ic">${d.icon || '🧱'}</div><b>${d.name}</b><small>${d.desc}</small>
      <button class="btn" data-b="${t}" ${lock ? 'disabled' : ''}>${lock ? (nextHq > 0 ? 'HQ ' + nextHq : 'MAXED') : fmtN(d.cost[0]) + ' Z'}</button></div>`;
  }).join('');
  openSheet(`<h2>BUILD</h2><div style="font-size:12px;color:#cbb8ee">Drag to place, then press ✓. Perci HQ level ${hqL()} • ${BUILDERS - busy()} builder${BUILDERS - busy() === 1 ? '' : 's'} free</div><div class="grid">${cards}</div>`);
  sb.querySelectorAll('[data-b]').forEach((e) => (e.onclick = () => startPlace(e.dataset.b)));
}
function armySheet() {
  const room = roomTotal(), used = armyUsed(), cl = chatL();
  const cards = Object.keys(TD).map((k) => {
    const t = TD[k], lock = cl < t.chat;
    return `<div class="card ${lock ? 'lock' : ''}"><span class="n">x${S.army[k] || 0}</span><img src="${IMG[k].src}" alt=""><b>${t.name}</b><small>${t.desc}<br>Space ${t.space} • HP ${t.hp}</small>
      <div class="row" style="margin-top:2px"><button class="btn white" data-m="${k}" style="width:auto;flex:0 0 40px" ${!(S.army[k] > 0) ? 'disabled' : ''}>−</button><button class="btn" data-t="${k}" style="flex:1" ${lock ? 'disabled' : ''}>${lock ? 'GROUP CHAT ' + t.chat : '+1 • ' + t.cost + ' Z'}</button></div></div>`;
  }).join('');
  const hero = hqL() >= 2 ? `<div class="li"><img src="${IMG.chatgpt.src}" style="width:44px;height:44px;border-radius:50%;border:2px solid #00e6ff" alt=""><div><b>CHATGPT (HERO)</b><small>Joins every raid for free. Long-range beam. Tap him in battle for LOG OUT (big beam).</small></div></div>` : `<div class="li"><div><b>CHATGPT (HERO)</b><small>Unlocks at Perci HQ level 2.</small></div></div>`;
  openSheet(`<h2>ARMY</h2><div style="font-size:13px">Army room <b>${used}/${room}</b> • Build more Cribs for room. Troops you don't send stay home.</div><div class="list">${hero}</div><div class="grid">${cards}</div>`);
  sb.querySelectorAll('[data-t]').forEach((e) => (e.onclick = async () => {
    const k = e.dataset.t, t = TD[k]; if (armyUsed() + t.space > roomTotal()) { toast('The Crib is full', 1); return; }
    if (!(await spend(t.cost, 'troop_' + k))) return; S.army[k] = (S.army[k] || 0) + 1; save(); SFX('pick'); armySheet();
  }));
  sb.querySelectorAll('[data-m]').forEach((e) => (e.onclick = () => { const k = e.dataset.m; if (S.army[k] > 0) { S.army[k]--; save(); armySheet(); } }));
}
function moreSheet() {
  openSheet(`<h2>MENU</h2>
    <div class="row" style="justify-content:flex-start"><span>Your name</span><input class="nm" id="mName" maxlength="16" value="${esc(S.name || '')}" placeholder="Player"><button class="btn small" id="mSave" style="font-size:14px;padding:4px 10px">SAVE</button></div>
    <div class="row"><button class="btn blue" id="mLog">DEFENSE LOG</button><button class="btn" id="mTop">TOP PLAYERS</button><button class="btn white" id="mHelp">HOW TO PLAY</button></div>
    <div class="row"><a class="btn white" href="/games/" style="text-decoration:none">ALL GAMES</a>${ONLINE() ? '' : '<a class="btn purple" href="/perci-game/account.html?back=/perci-clash/" style="text-decoration:none">SIGN IN</a>'}</div>
    <p style="font-size:12px;color:#cbb8ee">${ONLINE() ? 'Signed in: buildings and troops cost your account Zev Coins, Side Hustles and raids pay into it, and your base is saved online so other players can raid it (they never take your coins, only trophies).' : 'Guest: you are playing with coins kept on this device. Sign in to use your account Zev Coins, raid other players and climb the trophy board.'}</p>`);
  $('mSave').onclick = () => { S.name = $('mName').value.replace(/[^A-Za-z0-9 _.\-]/g, '').slice(0, 16); save(); hud(); toast('Saved'); };
  $('mLog').onclick = logSheet; $('mTop').onclick = topSheet; $('mHelp').onclick = helpSheet;
}
function helpSheet() {
  openSheet(`<h2>HOW TO PLAY</h2><div style="font-size:13px;line-height:1.5">
  <p><b>Build:</b> press BUILD, drag the building where you want it, press ✓. Tap a building to upgrade or move it. Two builders work at a time.</p>
  <p><b>Coins:</b> Side Hustles make Zev Coins every hour. Tap the gold Z bubble to collect. Raids pay coins too.</p>
  <p><b>Army:</b> recruit the crew in ARMY. Each one takes room in your Cribs.</p>
  <p><b>Raid:</b> ATTACK → pick a base. Pick a troop at the bottom and tap the grass outside the base (not next to buildings) to drop them. Hold to drop more.</p>
  <p><b>Stars:</b> ★ for 50% destroyed, ★ for wrecking their HQ, ★ for 100%.</p>
  <p><b>Defend:</b> place Gold Blasters, Pop Quiz Towers, Wi-Fi Zappers, Fire Drills and walls so raiders can't reach your HQ.</p></div>`);
}
async function logSheet() {
  if (!ONLINE()) { toast('Sign in to see raids on your base'); return; }
  openSheet('<h2>DEFENSE LOG</h2><p>Loading...</p>');
  const r = await rpc('clash_me'); if (r.error) { sb.innerHTML = '<h2>DEFENSE LOG</h2><p>' + esc(r.error) + '</p>'; return; }
  if (typeof r.trophies === 'number') { S.tr = r.trophies; hud(); }
  const rows = (r.raids || []).map((x) => `<div class="li"><div><b>${esc(x.name)}</b><small>${new Date(x.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} • ${x.pct}% destroyed</small></div><span class="s">${'★'.repeat(x.stars)}${'☆'.repeat(3 - x.stars)} <small style="display:inline;color:${x.trophies > 0 ? '#ff6a6a' : '#7dff6a'}">${x.trophies > 0 ? '−' + x.trophies : '+' + -x.trophies} 🏆</small></span></div>`).join('');
  sb.innerHTML = `<h2>DEFENSE LOG</h2><div class="list">${rows || '<p>Nobody has raided you yet.</p>'}</div>`;
}
async function topSheet() {
  openSheet('<h2>TOP PLAYERS</h2><p>Loading...</p>');
  const r = await rpc('clash_top'); if (r.error) { sb.innerHTML = '<h2>TOP PLAYERS</h2><p>' + esc(r.error) + '</p>'; return; }
  sb.innerHTML = `<h2>TOP PLAYERS</h2><div class="list">${(r || []).map((x, i) => `<div class="li"><b>#${i + 1}</b><div><b>${esc(x.name)}</b><small>Perci HQ ${x.th}</small></div><span class="s">🏆 ${x.trophies}</span></div>`).join('') || '<p>No bases yet. Be the first.</p>'}</div>`;
}
$('bShop').onclick = shopSheet; $('bArmy').onclick = armySheet; $('bMore').onclick = moreSheet;

/* ------------------------------------------------------------------ campaign bases (BROKE-pilot) */
const CAMP = [
  ['BROKE-PILOT OUTPOST', 'A tent and one blaster. Easy money.'], ['THE GRADING CENTER', 'Graders everywhere.'], ['HALL MONITOR POST', 'First walls. Bring Jessica.'],
  ['POP QUIZ PALACE', 'Snipers on the corners.'], ['DETENTION HALL', 'Walls inside walls.'], ['THE WI-FI FARM', 'Zappers. Spread out.'],
  ['FIRE DRILL DEPOT', 'Do not bunch up.'], ['THE SERVER ROOM', 'Everything at once.'], ['BROKE-PILOT TOWER', 'Almost there.'], ['BROKE-PILOT PRIME', 'The final base.'],
];
function rng(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
function genBase(lv) {   // lv 1..10
  const R = rng(lv * 17 + 3), hl = Math.min(5, 1 + Math.floor(lv / 2)), bl = (k) => clamp(Math.round(hl - 1 + (R() < 0.4 ? 1 : 0) - k), 1, 5);
  const b = []; let id = 1; const c = 13;
  const add = (t, x, y, l) => { const s = BD[t].size; for (const o of b) { const so = BD[o.t].size; if (x < o.x + so && x + s > o.x && y < o.y + so && y + s > o.y) return false; } if (x < IN0 || y < IN0 || x + s > IN1 || y + s > IN1) return false; b.push({ id: id++, t, x, y, l }); return true; };
  add('hq', c, c, hl);
  const defs = [['turret', 1 + Math.floor(lv / 3)], ['sniper', lv >= 3 ? 1 + Math.floor(lv / 5) : 0], ['zapper', lv >= 5 ? 1 + Math.floor(lv / 8) : 0], ['mortar', lv >= 7 ? 1 + Math.floor(lv / 10) : 0]];
  const ring = lv >= 3 ? (lv >= 6 ? 2 : 1) : 0, R1 = 3 + (lv >= 5 ? 1 : 0);
  // inner wall ring around HQ
  if (ring) for (let i = -R1 + 2; i <= R1 + 2 + 1; i++) for (const [x, y] of [[c + i - 1, c - R1 + 1], [c + i - 1, c + R1 + 2], [c - R1 + 1, c + i - 1], [c + R1 + 2, c + i - 1]]) add('wall', x, y, clamp(hl - 1, 1, 5));
  // defenses around
  let ang = R() * 6.28;
  for (const [t, n] of defs) for (let k = 0; k < n; k++) { for (let tries = 0; tries < 30; tries++) { ang += 1.3 + R() * 0.8; const rad = (ring ? R1 + 2.5 : 3.5) + R() * 3; if (add(t, Math.round(c + 2 + Math.cos(ang) * rad - BD[t].size / 2), Math.round(c + 2 + Math.sin(ang) * rad - BD[t].size / 2), bl(0))) break; } }
  // outer stuff
  const outer = [['mint', 1 + Math.floor(lv / 3)], ['camp', 1 + Math.floor(lv / 5)], ['chat', 1]];
  for (const [t, n] of outer) for (let k = 0; k < n; k++) for (let tries = 0; tries < 40; tries++) { ang += 0.9 + R(); const rad = 7 + R() * 3.5; if (add(t, Math.round(c + 2 + Math.cos(ang) * rad - 1.5), Math.round(c + 2 + Math.sin(ang) * rad - 1.5), bl(1))) break; }
  if (ring === 2) { const R2 = R1 + 6; for (let i = -R2 + 2; i <= R2 + 3; i++) for (const [x, y] of [[c + i - 1, c - R2 + 1], [c + i - 1, c + R2 + 2], [c - R2 + 1, c + i - 1], [c + R2 + 2, c + i - 1]]) if ((i + lv) % 7) add('wall', x, y, clamp(hl - 2, 1, 5)); }
  return { b, hq: hl, loot: 60 + lv * 24, first: Math.min(300, 80 + lv * 22) };
}
function attackSheet() {
  const cs = S.camp || {};
  const rows = CAMP.map(([n, d], i) => {
    const lv = i + 1, st = cs[lv] || 0, lock = lv > 1 && !cs[lv - 1];
    return `<div class="li" style="${lock ? 'opacity:.5' : ''}"><img src="${IMG.brokepilot.src}" style="width:38px;height:38px;border-radius:50%" alt=""><div><b>${lv}. ${n}</b><small>${d} • first clear +${genBase(lv).first} Z</small></div><span class="s">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span><button class="btn" data-c="${lv}" ${lock ? 'disabled' : ''}>GO</button></div>`;
  }).join('');
  openSheet(`<h2>⚔ ATTACK</h2>
   <div class="li" style="border-color:#22e6ff"><div><b>FIND A PLAYER</b><small>${ONLINE() ? 'Raid a real player\'s base for trophies and coins.' : 'Sign in to raid other players.'}</small></div><button class="btn blue" id="aFind">${ONLINE() ? 'SEARCH' : 'SIGN IN'}</button></div>
   <div style="font-family:Anton;color:#ffd60a;margin-top:12px;font-size:18px">BROKE-PILOT CAMPAIGN</div><div class="list">${rows}</div>`);
  sb.querySelectorAll('[data-c]').forEach((e) => (e.onclick = () => { const lv = +e.dataset.c, g = genBase(lv); startBattle({ kind: 'camp', lv, name: CAMP[lv - 1][0], base: g.b, loot: g.loot, first: g.first }); }));
  $('aFind').onclick = async () => {
    if (!ONLINE()) { location.href = '/perci-game/account.html?back=/perci-clash/'; return; }
    await pushBase(true);
    $('aFind').disabled = true; $('aFind').textContent = '...';
    const r = await rpc('clash_find'); $('aFind').disabled = false; $('aFind').textContent = 'SEARCH';
    if (r.error) { toast(r.error, 1); return; }
    if (!r || !r.id || !r.data || !Array.isArray(r.data.b)) { toast('No bases to raid yet. Try again later.'); return; }
    const base = sanitizeBase(r.data.b);
    startBattle({ kind: 'pvp', id: r.id, name: r.name + ' • 🏆 ' + r.trophies, base, loot: 60 + 30 * (r.th || 1) });
  };
}
$('bAttack').onclick = () => { if (mode === 'village') attackSheet(); };
function sanitizeBase(list) {
  const out = []; let id = 1;
  for (const o of list.slice(0, 200)) { if (!o || !BD[o.t]) continue; const x = o.x | 0, y = o.y | 0, l = clamp(o.l | 0, 1, 5); if (x < IN0 || y < IN0 || x + BD[o.t].size > IN1 || y + BD[o.t].size > IN1) continue; out.push({ id: id++, t: o.t, x, y, l }); }
  return out;
}
let dirtyOnline = true, pushing = false;
async function pushBase(force) {
  if (!ONLINE() || pushing || (!dirtyOnline && !force)) return;
  pushing = true; dirtyOnline = false;
  const data = { v: 1, b: S.b.filter((b) => b.l > 0).map((b) => ({ t: b.t, x: b.x, y: b.y, l: b.l })) };
  const r = await rpc('clash_save', { p_name: S.name || 'Player', p_th: hqL(), p_data: data });
  if (r.error) dirtyOnline = true;
  pushing = false;
}
setInterval(() => pushBase(false), 20000);

/* ------------------------------------------------------------------ battle */
let B = null;
function startBattle(o) {
  closeSheet();
  const list = o.base.map((x) => { const d = BD[x.t], L = x.l - 1; return { ...x, hp: d.hp[L], max: d.hp[L], cd: 0, aim: null, hitT: 0, dead: false }; });
  const pool = {}; Object.keys(S.army).forEach((k) => { if (S.army[k] > 0) pool[k] = S.army[k]; });
  if (hqL() >= 2) pool.hero = 1;
  if (!Object.keys(pool).length) { toast('Recruit some troops first (ARMY)', 1); return; }
  B = { o, list, units: [], pool, sent: {}, time: 180, started: false, pick: Object.keys(pool)[0], over: false, stars: 0, pct: 0, hqDead: false, grid: null, gridDirty: true, dropT: 0, abil: 0 };
  B.total = list.filter((b) => !BD[b.t].wall).length;
  mode = 'battle'; $('bottom').style.display = 'none'; $('top').style.display = 'none'; $('bat').classList.add('on');
  $('bName').textContent = o.name; $('bEnd').textContent = 'END';
  cam.z = clamp(Math.min(VW / (N * TW * 0.7), VH / (N * TH * 0.8)), minZ(), 2.4); cam.x = 0; cam.y = (N * TH) / 2;
  troopBar(); SFX('horn');
}
function troopBar() {
  const keys = Object.keys(B.pool);
  $('troops').innerHTML = keys.map((k) => { const img = k === 'hero' ? IMG.chatgpt.src : IMG[k].src, n = B.pool[k]; return `<div class="tr ${k === B.pick ? 'sel' : ''} ${n ? '' : 'out'}" data-k="${k}"><span class="c">${k === 'hero' ? (n ? 'HERO' : (B.abil === 1 ? 'TAP' : '✓')) : n}</span><img src="${img}" alt=""><b>${k === 'hero' ? 'CHATGPT' : TD[k].name}</b></div>`; }).join('');
  $('troops').querySelectorAll('.tr').forEach((e) => (e.onclick = () => { const k = e.dataset.k; if (k === 'hero' && !B.pool.hero && B.abil === 1) { heroAbility(); return; } B.pick = k; troopBar(); }));
}
function canDrop(gx, gy) {
  if (gx < 0.2 || gy < 0.2 || gx > N - 0.2 || gy > N - 0.2) return false;
  for (const b of B.list) { if (b.dead) continue; const s = BD[b.t].size; if (gx > b.x - 1 && gx < b.x + s + 1 && gy > b.y - 1 && gy < b.y + s + 1) return false; }
  return true;
}
function drop(gx, gy) {
  if (!B || B.over) return;
  const k = B.pick; if (!k || !B.pool[k]) { const nk = Object.keys(B.pool).find((x) => B.pool[x] > 0); if (!nk) return; B.pick = nk; troopBar(); return; }
  if (!canDrop(gx, gy)) { B.red = 0.8; toast("Can't drop next to buildings", 1); return; }
  B.pool[k]--; B.sent[k] = (B.sent[k] || 0) + 1; B.started = true;
  const t = k === 'hero' ? HERO : TD[k];
  B.units.push({ k, hero: k === 'hero', img: k === 'hero' ? 'chatgpt' : k, col: t.col, x: gx, y: gy, hp: t.hp, max: t.hp, dps: t.dps, range: t.range, speed: t.speed, target: t.target, tgt: null, path: [], pt: 0, cd: 0, walk: 0, hit: 0, moving: false, repath: 0, boom: t.boom || 0, resx: t.resx || 1 });
  if (k === 'hero') B.abil = 1;
  SFX('drop'); fx.push({ k: 'ring', gx, gy, t: 0, col: t.col, life: 0.4 });
  if (!B.pool[k]) { const nk = Object.keys(B.pool).find((x) => B.pool[x] > 0); if (nk) B.pick = nk; }
  troopBar(); $('bHint').style.display = 'none';
}
function heroAbility() {
  const h = B.units.find((u) => u.hero && u.hp > 0); if (!h) return;
  B.abil = 2; h.logout = 4; h.hp = Math.min(h.max, h.hp + 300); troopBar();
  fx.push({ k: 'txt', gx: h.x, gy: h.y, s: 'LOG OUT!', t: 0, life: 1.2, col: '#00e6ff' }); SFX('power');
}
// path grid: 0 free, 1 building (blocked), 2 wall (passable at a cost)
function bGrid() {
  if (!B.gridDirty && B.grid) return B.grid;
  const g = new Uint8Array(N * N);
  for (const b of B.list) { if (b.dead) continue; const s = BD[b.t].size, v = BD[b.t].wall ? 2 : 1; for (let y = b.y; y < b.y + s; y++) for (let x = b.x; x < b.x + s; x++) g[y * N + x] = v; }
  B.grid = g; B.gridDirty = false; return g;
}
const rectDist = (u, b) => { const s = BD[b.t].size, dx = Math.max(b.x - u.x, 0, u.x - (b.x + s)), dy = Math.max(b.y - u.y, 0, u.y - (b.y + s)); return Math.hypot(dx, dy); };
function pickTarget(u) {
  const alive = B.list.filter((b) => !b.dead);
  let pref = alive.filter((b) => !BD[b.t].wall);
  if (u.target === 'def') { const d = pref.filter((b) => BD[b.t].def); if (d.length) pref = d; }
  if (u.target === 'res') { const d = pref.filter((b) => b.t === 'mint'); if (d.length) pref = d; }
  if (u.target === 'wall') { const w = alive.filter((b) => BD[b.t].wall); if (w.length) { // wall nearest to the line between unit and the nearest building
      const core = pref.slice().sort((a, b) => rectDist(u, a) - rectDist(u, b))[0];
      if (core) { let best = null, bd = 1e9; for (const x of w) { const d = rectDist(u, x) + 0.6 * rectDist(x, { x: core.x, y: core.y, t: core.t }); if (d < bd) { bd = d; best = x; } } return best; }
      pref = w; } }
  let best = null, bd = 1e9; for (const b of pref) { const d = rectDist(u, b); if (d < bd) { bd = d; best = b; } }
  return best;
}
function astar(u, tgt) {   // grid A*; goal = any free tile within range of target; walls cost extra
  const g = bGrid(), sx = clamp(Math.floor(u.x), 0, N - 1), sy = clamp(Math.floor(u.y), 0, N - 1);
  const goal = (x, y) => rectDist({ x: x + 0.5, y: y + 0.5 }, tgt) <= Math.max(0.75, u.range);
  const H = (x, y) => rectDist({ x: x + 0.5, y: y + 0.5 }, tgt);
  const open = [[H(sx, sy), sx, sy]], cost = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1); cost[sy * N + sx] = 0;
  let found = -1, it = 0;
  while (open.length && it++ < 2500) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, x, y] = open.splice(bi, 1)[0], ci = y * N + x;
    if (goal(x, y) && g[ci] !== 1) { found = ci; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const ni = ny * N + nx, v = g[ni];
      if (v === 1 && !goal(nx, ny)) continue; if (v === 1) continue;
      if (dx && dy && (g[y * N + nx] || g[ny * N + x])) continue;
      const nc = cost[ci] + (dx && dy ? 1.414 : 1) + (v === 2 ? 9 : 0);
      if (nc < cost[ni]) { cost[ni] = nc; from[ni] = ci; open.push([nc + H(nx, ny), nx, ny]); }
    }
  }
  if (found < 0) return [];
  const path = []; for (let c = found; c >= 0 && c !== sy * N + sx; c = from[c]) path.push({ x: c % N + 0.5, y: Math.floor(c / N) + 0.5 });
  return path.reverse();
}
function damage(b, n, by) {
  if (b.dead) return; b.hp -= n; b.hitT = 0.08;
  if (b.hp <= 0) {
    b.dead = true; B.gridDirty = true; SFX(BD[b.t].wall ? 'brick' : 'crash');
    fx.push({ k: 'boom', gx: b.x + BD[b.t].size / 2, gy: b.y + BD[b.t].size / 2, t: 0, r: BD[b.t].size / 2, life: 0.5 });
    if (b.t === 'hq') { B.hqDead = true; fx.push({ k: 'txt', gx: b.x + 2, gy: b.y + 2, s: '★ HQ DOWN!', t: 0, life: 1.4 }); }
    for (const u of B.units) if (u.tgt === b) { u.tgt = null; u.path = []; }
  }
}
function hurtUnit(u, n) { if (u.hp <= 0) return; u.hp -= n; u.hit = 0.1; if (u.hp <= 0) { SFX('poof'); fx.push({ k: 'ring', gx: u.x, gy: u.y, t: 0, col: '#ffffff', life: 0.35 }); } }
function stepBattle(dt) {
  if (!B || B.over) return;
  if (B.started) B.time -= dt;
  B.red = Math.max(0, (B.red || 0) - dt);
  for (const b of B.list) b.hitT = Math.max(0, b.hitT - dt);
  const live = B.units.filter((u) => u.hp > 0);
  // troops
  for (const u of live) {
    u.hit = Math.max(0, u.hit - dt); u.cd -= dt; u.repath -= dt;
    if (u.logout > 0) u.logout -= dt;
    if (!u.tgt || u.tgt.dead) { u.tgt = pickTarget(u); u.path = []; u.repath = 0; if (!u.tgt) { u.moving = false; continue; } }
    const tg = u.tgt, d = rectDist(u, tg), rng = u.range * (u.logout > 0 ? 1.4 : 1);
    if (d <= rng + 0.05) {
      u.moving = false;
      if (u.cd <= 0) {
        u.cd = 1;
        if (u.boom) { // Jessica: hack the wall area, then log off
          for (const b of B.list) if (!b.dead && BD[b.t].wall && rectDist({ x: tg.x + 0.5, y: tg.y + 0.5 }, b) < 1.3) damage(b, u.boom);
          if (!tg.dead && !BD[tg.t].wall) damage(tg, u.boom * 0.15);
          fx.push({ k: 'boom', gx: tg.x + 0.5, gy: tg.y + 0.5, t: 0, r: 1.2, life: 0.5 }); fx.push({ k: 'txt', gx: tg.x, gy: tg.y, s: 'SUDO HACK', t: 0, life: 0.9, col: '#7cff6b' }); u.hp = 0; continue;
        }
        let dmg = u.dps * (u.logout > 0 ? 2.5 : 1); if (u.resx > 1 && tg.t === 'mint') dmg *= u.resx;
        damage(tg, dmg, u);
        const s = BD[tg.t].size; if (u.range > 1.5 || u.hero) fx.push({ k: 'beam', ax: u.x, ay: u.y, az: 20, bx: tg.x + s / 2, by: tg.y + s / 2, t: 0, life: 0.15, col: u.col, w: u.logout > 0 ? 9 : 3 });
        else fx.push({ k: 'beam', ax: u.x, ay: u.y, az: 16, bx: tg.x + s / 2, by: tg.y + s / 2, t: 0, life: 0.08, col: '#ffffff', w: 2 });
        if (Math.random() < 0.5) SFX('pew');
      }
      continue;
    }
    // walk
    if (!u.path.length || u.repath <= 0) { u.path = astar(u, tg); u.repath = 2 + Math.random(); if (!u.path.length) { // stuck: go for the nearest wall
        const w = B.list.filter((b) => !b.dead && BD[b.t].wall).sort((a, b) => rectDist(u, a) - rectDist(u, b))[0]; if (w) { u.tgt = w; u.path = astar(u, w); } } }
    const p = u.path[0]; if (!p) { u.moving = false; continue; }
    // walls on the way get attacked
    const cell = Math.floor(p.y) * N + Math.floor(p.x);
    if (bGrid()[cell] === 2) { const w = B.list.find((b) => !b.dead && BD[b.t].wall && b.x === Math.floor(p.x) && b.y === Math.floor(p.y)); if (w && Math.hypot(p.x - u.x, p.y - u.y) < 1.2) { u.tgt = w; u.path = []; continue; } }
    const dx = p.x - u.x, dy = p.y - u.y, dd = Math.hypot(dx, dy), sp = u.speed * dt;
    if (dd <= sp) { u.x = p.x; u.y = p.y; u.path.shift(); } else { u.x += dx / dd * sp; u.y += dy / dd * sp; }
    u.moving = true; u.walk += dt;
  }
  // defenses
  for (const b of B.list) {
    const d = BD[b.t]; if (b.dead || !d.def) continue; b.cd -= dt; if (b.cd > 0) continue;
    const cx = b.x + d.size / 2, cy = b.y + d.size / 2, L = b.l - 1;
    let tgt = null, bd = 1e9;
    for (const u of live) { if (u.hp <= 0) continue; const dist = Math.hypot(u.x - cx, u.y - cy); if (dist <= d.range && dist >= (d.minr || 0) && dist < bd) { bd = dist; tgt = u; } }
    if (!tgt) continue;
    b.cd = d.rate; const dmg = d.dps[L] * d.rate;
    const P1 = iso(cx, cy), P2 = iso(tgt.x, tgt.y); b.aim = Math.atan2((P2.y - P1.y) * 2, P2.x - P1.x);
    if (b.t === 'turret') { hurtUnit(tgt, dmg); fx.push({ k: 'beam', ax: cx, ay: cy, az: 40, bx: tgt.x, by: tgt.y, t: 0, life: 0.12, col: '#ffd60a', w: 4 }); SFX('zip'); }
    if (b.t === 'sniper') { hurtUnit(tgt, dmg); fx.push({ k: 'beam', ax: cx, ay: cy, az: 60, bx: tgt.x, by: tgt.y, t: 0, life: 0.25, col: '#ff5a7a', w: 6 }); SFX('snipe'); }
    if (b.t === 'zapper') { const pts = [{ x: cx, y: cy }]; let cur = tgt; const hitL = new Set(); for (let k = 0; k < d.chain && cur; k++) { hitL.add(cur); hurtUnit(cur, dmg * (1 - k * 0.25)); pts.push({ x: cur.x, y: cur.y }); let nx = null, nd = 2.6; for (const u of live) if (!hitL.has(u) && u.hp > 0) { const q = Math.hypot(u.x - cur.x, u.y - cur.y); if (q < nd) { nd = q; nx = u; } } cur = nx; } fx.push({ k: 'zap', pts, t: 0, life: 0.2 }); SFX('zap'); }
    if (b.t === 'mortar') { const tx = tgt.x, ty = tgt.y; fx.push({ k: 'lob', ax: cx, ay: cy, bx: tx, by: ty, t: 0, life: 1.0 }); SFX('lob'); setTimeout(() => { if (!B || B.over) return; fx.push({ k: 'boom', gx: tx, gy: ty, t: 0, r: d.splash, life: 0.5 }); SFX('crash'); for (const u of B.units) if (u.hp > 0 && Math.hypot(u.x - tx, u.y - ty) < d.splash) hurtUnit(u, dmg); }, 1000); }
  }
  // score
  const destroyed = B.list.filter((b) => b.dead && !BD[b.t].wall).length; B.pct = Math.floor(destroyed / B.total * 100);
  B.stars = (B.pct >= 50 ? 1 : 0) + (B.hqDead ? 1 : 0) + (B.pct >= 100 ? 1 : 0);
  const left = Object.values(B.pool).some((n) => n > 0), alive = B.units.some((u) => u.hp > 0);
  if (B.pct >= 100 || B.time <= 0 || (B.started && !left && !alive)) endBattle();
}
$('bEnd').onclick = () => { if (!B) return; if (B.over) return; if (!B.started) { leaveBattle(); return; } endBattle(); };
async function endBattle() {
  if (!B || B.over) return; B.over = true;
  // troops used are gone, unused ones go home
  for (const k of Object.keys(B.sent)) if (k !== 'hero') S.army[k] = Math.max(0, (S.army[k] || 0) - B.sent[k]);
  save();
  const o = B.o, st = B.stars, pct = B.pct;
  let loot = Math.round(o.loot * pct / 100), bonus = 0, tro = '';
  if (o.kind === 'camp') { const prev = S.camp[o.lv] || 0; if (st > 0 && !prev) bonus = o.first; S.camp[o.lv] = Math.max(prev, st); save(); }
  SFX(st ? 'win' : 'lose');
  $('resBox').innerHTML = `<h1>${st ? 'VICTORY!' : 'DEFEAT'}</h1><div class="stars">${'<b>★</b>'.repeat(st)}${'☆'.repeat(3 - st)}</div><div style="font-family:Anton;font-size:22px">${pct}% DESTROYED</div><p id="resLoot">Collecting loot...</p><button class="btn big" id="resOk">BACK HOME</button>`;
  $('res').classList.add('on'); $('resOk').disabled = true;
  if (o.kind === 'pvp') { const r = await rpc('clash_result', { p_defender: o.id, p_stars: st, p_pct: pct }); if (!r.error) { S.tr = r.trophies; tro = `${r.delta >= 0 ? '+' : ''}${r.delta} 🏆`; save(); } else tro = esc(r.error); }
  const want = loot + bonus; const got = want > 0 ? await earn(want) : 0;
  $('resLoot').innerHTML = `${got ? '+' + got + ' Zev Coins' : want ? 'Wallet is cooling down: no coins this time' : 'No loot'}${bonus ? ' (first clear bonus!)' : ''}${got && got < want ? '<br><small>Daily coin limit reached</small>' : ''}${tro ? '<br>' + tro : ''}`;
  $('resOk').disabled = false; $('resOk').onclick = () => { $('res').classList.remove('on'); leaveBattle(); };
}
function leaveBattle() {
  B = null; mode = 'village'; $('bat').classList.remove('on'); $('bottom').style.display = ''; $('top').style.display = ''; $('bHint').style.display = ''; hud();
  cam.z = clamp(Math.min(VW / (N * TW * 0.62), VH / (N * TH * 0.75)), minZ(), 2.4);
}
function battleHud() {
  if (!B) return;
  $('bTime').textContent = Math.floor(Math.max(0, B.time) / 60) + ':' + String(Math.floor(Math.max(0, B.time) % 60)).padStart(2, '0');
  $('bPct').textContent = B.pct + '%'; $('bStars').innerHTML = '<b>' + '★'.repeat(B.stars) + '</b>' + '★'.repeat(3 - B.stars);
  $('bEnd').textContent = B.started ? 'END' : 'BACK';
}

/* ------------------------------------------------------------------ input */
const ptrs = new Map(); let drag = null, pinch = null, holdT = 0, holdPos = null;
cv.addEventListener('pointerdown', (e) => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z }; drag = null; holdPos = null; return; }
  const g = toGrid(e.clientX, e.clientY);
  drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, piece: null };
  if (mode === 'place' && placing) { const s = BD[placing.t].size; if (g.x >= placing.x - 0.5 && g.x < placing.x + s + 0.5 && g.y >= placing.y - 0.5 && g.y < placing.y + s + 0.5) drag.piece = { ox: g.x - placing.x, oy: g.y - placing.y }; }
  if (mode === 'battle') { holdPos = { x: e.clientX, y: e.clientY }; holdT = 0.35; }
});
cv.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; cam.z = clamp(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, minZ(), 2.4); return; }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 8) { drag.moved = true; holdPos = null; }
  if (drag.piece && placing) { const g = toGrid(e.clientX, e.clientY); placing.x = Math.round(g.x - drag.piece.ox); placing.y = Math.round(g.y - drag.piece.oy); return; }
  if (drag.moved) { cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; clampCam(); }
});
function up(e) {
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (!drag) return; const d = drag; drag = null; holdPos = null;
  if (d.moved || d.piece) return;
  const g = toGrid(e.clientX, e.clientY);
  if (mode === 'battle') { if (!B || B.over) return; if (!d.dropped) drop(g.x, g.y); return; }
  if (mode === 'place' && placing) { const s = BD[placing.t].size; placing.x = Math.round(g.x - s / 2); placing.y = Math.round(g.y - s / 2); return; }
  if (mode === 'village') { const b = buildingAt(g.x, g.y, S.b); if (b) { if (b.t === 'mint' && (b.acc || 0) >= 10 && sel !== b) { collect(b); return; } infoSheet(b); SFX('pick'); } else closeSheet(); }
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); drag = null; pinch = null; });
cv.addEventListener('wheel', (e) => { e.preventDefault(); cam.z = clamp(cam.z * (e.deltaY < 0 ? 1.1 : 0.9), minZ(), 2.4); }, { passive: false });
function holdStep(dt) {   // hold to keep dropping troops
  if (mode !== 'battle' || !holdPos || !drag) return;
  holdT -= dt; if (holdT > 0) return; holdT = 0.14; const g = toGrid(holdPos.x, holdPos.y); drag.dropped = true;
  drop(g.x + (Math.random() - 0.5) * 0.8, g.y + (Math.random() - 0.5) * 0.8);
}
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (mode === 'place') endPlace(); else closeSheet(); } });

/* ------------------------------------------------------------------ sound (synth) */
let AC = null;
function SFX(k) {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); const t = AC.currentTime;
    const tone = (f0, f1, dur, type = 'square', vol = 0.06, delay = 0) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + delay); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + delay + dur); g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur); o.connect(g).connect(AC.destination); o.start(t + delay); o.stop(t + delay + dur + 0.02); };
    const nz = (dur, vol = 0.12, f = 900) => { const n = AC.createBuffer(1, AC.sampleRate * dur, AC.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); fl.type = 'lowpass'; fl.frequency.value = f; g.gain.value = vol; s.buffer = n; s.connect(fl).connect(g).connect(AC.destination); s.start(); };
    ({ coin: () => { tone(988, 988, 0.08, 'square', 0.05); tone(1319, 1319, 0.2, 'square', 0.05, 0.08); }, build: () => { nz(0.15, 0.2, 1200); tone(200, 120, 0.15, 'triangle', 0.1); }, pick: () => tone(600, 900, 0.06, 'triangle', 0.05),
       drop: () => tone(500, 250, 0.08, 'triangle', 0.05), pew: () => tone(1400, 500, 0.07, 'square', 0.015), zip: () => tone(1800, 700, 0.08, 'sawtooth', 0.02), snipe: () => tone(2200, 200, 0.2, 'sawtooth', 0.03),
       zap: () => nz(0.12, 0.08, 6000), lob: () => tone(300, 700, 0.3, 'triangle', 0.03), crash: () => { nz(0.4, 0.25, 600); tone(90, 40, 0.3, 'sine', 0.15); }, brick: () => nz(0.15, 0.15, 1500), poof: () => tone(500, 150, 0.12, 'sine', 0.05),
       horn: () => { tone(220, 220, 0.25, 'sawtooth', 0.05); tone(330, 330, 0.4, 'sawtooth', 0.05, 0.22); }, win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, 'square', 0.05, i * 0.12)), lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.98, 0.25, 'triangle', 0.06, i * 0.18)),
       power: () => tone(200, 1600, 0.5, 'sawtooth', 0.05) })[k]();
  } catch (e) {}
}

/* ------------------------------------------------------------------ main loop */
let last = performance.now(), tickAcc = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000); last = ts; perfT += dt;
  tickAcc += dt; if (tickAcc > 0.5) { tickAcc = 0; if (mode !== 'battle') tickVillage(); hud(); }
  holdStep(dt); stepFx(dt);
  if (mode === 'battle') { stepBattle(dt); battleHud(); }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#1a0f2a'; ctx.fillRect(0, 0, VW, VH);
  const battle = mode === 'battle' && B;
  drawGround(battle);
  if (battle) { // red no-drop zone when you tap inside
    if (B.red > 0) { ctx.globalAlpha = Math.min(1, B.red) * 0.35; for (const b of B.list) { if (b.dead) continue; const s = BD[b.t].size; poly([toScr(b.x - 1, b.y - 1), toScr(b.x + s + 1, b.y - 1), toScr(b.x + s + 1, b.y + s + 1), toScr(b.x - 1, b.y + s + 1)], '#ff3b55'); } ctx.globalAlpha = 1; }
    const items = B.list.map((b) => ({ k: b.x + b.y + BD[b.t].size * 2 - (b.dead ? 99 : 0), f: () => drawBuilding(b, { battle: true, list: B.list }) }))
      .concat(B.units.filter((u) => u.hp > 0).map((u) => ({ k: u.x + u.y + 0.5, f: () => drawUnit(u) })));
    items.sort((a, b) => a.k - b.k).forEach((i) => i.f());
  } else {
    const list = S.b.filter((b) => !(placing && placing.moving === b));
    list.slice().sort((a, b) => a.x + a.y + BD[a.t].size * 2 - (b.x + b.y + BD[b.t].size * 2)).forEach((b) => drawBuilding(b, { sel: b === sel }));
    if (placing) { const ok = fits(placing.t, placing.x, placing.y, placing.moving); drawBuilding({ ...placing, id: -1 }, { ghost: true, ok, sel: true }); }
  }
  drawFx();
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ start */
$('bPlay').onclick = async () => { $('title').style.display = 'none'; SFX('horn'); if (!S.name) setTimeout(() => { moreSheet(); toast('Pick a name for your block'); }, 400); };
$('tNote').textContent = ONLINE() ? 'Signed in: your account Zev Coins are used here.' : 'Playing as a guest. Sign in on the Laser Tag account page to use your Zev Coins and raid other players.';
tickVillage(); hud(); refreshWallet(); pushBase(false);
if (ONLINE()) rpc('clash_me').then((r) => { if (r && typeof r.trophies === 'number') { S.tr = r.trophies; hud(); } });
window.__clash = { get S() { return S; }, get B() { return B; }, startBattle, genBase, BD, TD, drop, endBattle, cam, toScr };
requestAnimationFrame(frame);
})();
