/* PERCI SHORTI: GLITCH BEAM (website puzzle game)
   ChatGPT fires a beam from the left wall. Tap mirrors to flip them ( / <-> \ ). Light every phone.
   BROKE-pilot eats the beam (fail); walls stop it; gold mirrors are locked.
   From level 12 SPLITTERS fork the beam in two, from level 22 GLITCH PORTALS teleport it.
   Levels are generated from a seed by walking a solution path first (then checked by tracing the solution), so every level is solvable.
   Modes: Campaign (120 levels), Daily, Time Attack, Survival, Glitch Storm, Zen, Online Race. */
(() => {
  const $ = (id) => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d');
  const SK = 'gb_save_v1', SAVE = Object.assign({ at: 1, best: {}, daily: {}, hi: {} }, JSON.parse(localStorage.getItem(SK) || '{}'));
  SAVE.hi = SAVE.hi || {};
  const save = () => localStorage.setItem(SK, JSON.stringify(SAVE));
  const LEVELS = 120;
  const IMG = {}; for (const k of ['chatgpt', 'brokepilot', 'perci']) { IMG[k] = new Image(); IMG[k].src = `../perci-game/assets/${k}.png`; }
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];   // 0 right, 1 down, 2 left, 3 up
  // '/' mirror: right->up, up->right, left->down, down->left.  '\' mirror: right->down, down->right, left->up, up->left
  const bounce = (d, m) => (m === '/' ? [3, 2, 1, 0][d] : [1, 0, 3, 2][d]);

  let L = null, moves = 0, hist = [], won = false, lit = null, levelNo = 1, daily = false, t0 = 0, anim = 0;
  let mode = 'campaign';   // campaign | daily | time | survival | storm | zen | race
  const MODES = {
    time: { name: 'TIME ATTACK', desc: '3 minutes. Solve as many boards as you can. Boards get harder as you go.' },
    survival: { name: 'SURVIVAL', desc: 'Every board has its own countdown. Solve it before the clock hits zero. Each solve adds time, but less every round.' },
    storm: { name: 'GLITCH STORM', desc: 'The glitch fights back: every few seconds a random mirror flips itself. Solve the board before the storm wrecks it.' },
    zen: { name: 'ZEN', desc: 'No clock, no par, no grades. Endless boards. Just bounce the beam.' },
  };
  const RUN = { score: 0, left: 0, round: 0, storm: 0, seed: 0, over: false, last: 0 };

  function gen(n, seed) {
    const R = rng(seed * 7919 + 13);
    const W = Math.min(10, 5 + Math.floor(n / 9)), H = Math.min(12, 6 + Math.floor(n / 8));
    const wantSplit = n >= 12 ? 1 + Math.floor((n - 12) / 30) : 0, wantPortal = n >= 22 ? 1 : 0;
    for (let attempt = 0; attempt < 300; attempt++) {
      const grid = Array.from({ length: H }, () => Array(W).fill(null));
      const sy = Math.floor(R() * H); let x = 0, y = sy, d = 0; const path = [[x, y]]; const used = new Set([`${x},${y}`]);
      const turns = Math.min(3 + Math.floor(n / 4), 15); let t = 0, ok = true, steps = 0, splits = 0, portals = 0;
      const extraPhones = [];
      grid[y][x] = { k: 'src' };
      const free = (cx, cy) => cx >= 1 && cy >= 0 && cx < W && cy < H && !used.has(`${cx},${cy}`);
      while (steps < 90) {
        const run = 1 + Math.floor(R() * 3); let moved = 0;
        for (let i = 0; i < run; i++) { const nx = x + DX[d], ny = y + DY[d]; if (!free(nx, ny)) break; x = nx; y = ny; used.add(`${x},${y}`); path.push([x, y]); moved++; }
        steps++;
        if (t >= turns) break;
        if (!moved && t > 0) { ok = t >= 3; break; }
        // a glitch portal: the beam drops in here and comes out somewhere else, same direction
        if (portals < wantPortal && t >= 1 && moved && !grid[y][x] && R() < 0.4) {
          const cands = []; for (let yy = 0; yy < H; yy++) for (let xx = 1; xx < W; xx++) if (free(xx, yy) && free(xx + DX[d], yy + DY[d]) && Math.abs(xx - x) + Math.abs(yy - y) > 3) cands.push([xx, yy]);
          if (cands.length) { const [bx, by] = cands[Math.floor(R() * cands.length)]; grid[y][x] = { k: 'portal' }; grid[by][bx] = { k: 'portal' }; used.add(`${bx},${by}`); x = bx; y = by; portals++; continue; }
        }
        // turn here with a mirror (or a splitter) — needs a free next cell in the new direction
        const opts = [(d + 1) % 4, (d + 3) % 4].filter((nd) => free(x + DX[nd], y + DY[nd]));
        if (!opts.length || grid[y][x]) { ok = t >= 3; break; }
        const nd = opts[Math.floor(R() * opts.length)];
        if (splits < wantSplit && t >= 1 && R() < 0.45) {
          // splitter: the other half of the beam must run clean to the edge; it gets a phone of its own
          const od = (nd + 2) % 4, ray = []; let cx = x + DX[od], cy = y + DY[od], clean = true;
          while (cx >= 0 && cy >= 0 && cx < W && cy < H) { if (used.has(`${cx},${cy}`) || cx === 0) { clean = false; break; } ray.push([cx, cy]); cx += DX[od]; cy += DY[od]; }
          if (clean && ray.length >= 2) { for (const [rx, ry] of ray) used.add(`${rx},${ry}`); const [px, py] = ray[Math.min(ray.length - 1, 1 + Math.floor(R() * (ray.length - 1)))]; extraPhones.push([px, py]); grid[y][x] = { k: 'split' }; d = nd; t++; splits++; continue; }
        }
        const m = bounce(d, '/') === nd ? '/' : '\\';
        grid[y][x] = { k: 'mir', sol: m, m, lock: false }; d = nd; t++;
      }
      if (!ok || t < 3 || splits < wantSplit || portals < wantPortal) continue;
      // the beam keeps going straight after the last cell: keep that lane clear to the edge
      { let cx = x + DX[d], cy = y + DY[d], clash = false; while (cx >= 0 && cy >= 0 && cx < W && cy < H) { if (used.has(`${cx},${cy}`)) { clash = true; break; } used.add(`${cx},${cy}`); cx += DX[d]; cy += DY[d]; } if (clash) continue; }
      // phones on straight path cells (+ one on every splitter branch)
      const straight = path.filter(([px, py]) => !grid[py][px]);
      const phones = Math.min(straight.length, 2 + Math.floor(n / 12));
      for (let i = 0; i < phones; i++) { const k = Math.floor(R() * straight.length); const [px, py] = straight.splice(k, 1)[0]; grid[py][px] = { k: 'phone' }; }
      if (grid[path[path.length - 1][1]][path[path.length - 1][0]] === null) { const [px, py] = path[path.length - 1]; grid[py][px] = { k: 'phone' }; }
      for (const [px, py] of extraPhones) grid[py][px] = { k: 'phone' };
      // scramble the path mirrors; some become locked (already right) as hints in early levels
      const mirs = []; for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (grid[yy][xx] && grid[yy][xx].k === 'mir') mirs.push(grid[yy][xx]);
      if (!mirs.length) continue;
      let flipped = 0; mirs.forEach((mm) => { if (R() < 0.75) { mm.m = mm.m === '/' ? '\\' : '/'; flipped++; } else if (n < 12 && R() < 0.5) mm.lock = true; });
      if (!flipped) { mirs[0].m = mirs[0].m === '/' ? '\\' : '/'; mirs[0].lock = false; flipped = 1; }
      // decoys off the path: mirrors, walls, BROKE-pilots (next to the path to punish wrong flips)
      const freeCells = []; for (let yy = 0; yy < H; yy++) for (let xx = 1; xx < W; xx++) if (!used.has(`${xx},${yy}`) && !grid[yy][xx]) freeCells.push([xx, yy]);
      const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      shuffle(freeCells);
      const adj = freeCells.filter(([fx, fy]) => [0, 1, 2, 3].some((k) => used.has(`${fx + DX[k]},${fy + DY[k]}`)));
      const nBroke = Math.min(adj.length, 1 + Math.floor(n / 7));
      for (let i = 0; i < nBroke; i++) { const [fx, fy] = adj[i]; grid[fy][fx] = { k: 'broke' }; }
      let nDec = Math.floor(freeCells.length * Math.min(0.38, 0.1 + n * 0.005)), nWall = Math.floor(freeCells.length * 0.12);
      for (const [fx, fy] of freeCells) { if (grid[fy][fx]) continue; if (nDec > 0) { grid[fy][fx] = { k: 'mir', m: R() < 0.5 ? '/' : '\\', decoy: true }; nDec--; } else if (nWall > 0) { grid[fy][fx] = { k: 'wall' }; nWall--; } }
      for (const row of grid) for (const c of row) if (c && c.k === 'mir') c.orig = c.m;
      const lvl = { W, H, grid, sy, par: flipped };
      // the scrambled board must not already be solved, and the intended solution must really work
      if (trace(lvl).win) continue;
      const solved = { W, H, sy, grid: grid.map((row) => row.map((c) => (c && c.k === 'mir' && c.sol ? Object.assign({}, c, { m: c.sol }) : c))) };
      if (!trace(solved).win) continue;
      return lvl;
    }
    return gen(n, seed + 1);
  }
  // follows every beam (splitters fork, portals teleport); returns the drawn segments and what got lit
  function trace(lv) {
    const { W, H, grid } = lv; const beams = [], hit = new Set(), seen = new Set(), brokeAt = new Set(), q = [{ x: 0, y: lv.sy, d: 0, seg: [[0, lv.sy]], from: 'src' }];
    const portalsList = []; for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (grid[yy][xx] && grid[yy][xx].k === 'portal') portalsList.push([xx, yy]);
    while (q.length && beams.length < 32) {
      const b = q.shift(); let { x, y, d } = b; const seg = b.seg; let end = 'out', guard = 0;
      while (guard++ < 400) {
        x += DX[d]; y += DY[d];
        if (x < 0 || y < 0 || x >= W || y >= H) { seg.push([x, y]); end = 'out'; break; }
        const key = x + ',' + y + ',' + d; seg.push([x, y]); if (seen.has(key)) { end = 'loop'; break; } seen.add(key);
        const c = grid[y][x]; if (!c) continue;
        if (c.k === 'phone') hit.add(`${x},${y}`);
        else if (c.k === 'mir') d = bounce(d, c.m);
        else if (c.k === 'wall' || c.k === 'src') { end = 'wall'; break; }
        else if (c.k === 'broke') { end = 'broke'; brokeAt.add(`${x},${y}`); break; }
        else if (c.k === 'split') { end = 'split'; for (const nd of [(d + 1) % 4, (d + 3) % 4]) q.push({ x, y, d: nd, seg: [[x, y]], from: 'split' }); break; }
        else if (c.k === 'portal') { const o = portalsList.find(([px, py]) => px !== x || py !== y); end = 'portal'; if (o) q.push({ x: o[0], y: o[1], d, seg: [[o[0], o[1]]], from: 'portal' }); break; }
      }
      beams.push({ seg, end, from: b.from });
    }
    let phones = 0; for (const row of grid) for (const c of row) if (c && c.k === 'phone') phones++;
    const broke = brokeAt.size > 0;
    return { beams, seg: beams[0].seg, hit, brokeAt, end: broke ? 'broke' : beams[0].end, win: !broke && hit.size === phones, phones };
  }

  /* ---------- effects: particles, shake, glitch slices, beam reveal ---------- */
  const FX = { parts: [], shake: 0, glitch: 0, reveal: 1, flash: 0, wave: null, stars: [] };
  for (let i = 0; i < 90; i++) FX.stars.push({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8 });
  function burst(x, y, col, n = 14, sp = 1) { if (FX.parts.length > (LOW ? 120 : 300)) return; if (LOW) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (40 + Math.random() * 160) * sp; FX.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.5, t: 0, col, r: 1.5 + Math.random() * 2.5 }); } }
  const cellXY = (x, y) => [ox + (x + 0.5) * cell, oy + (y + 0.5) * cell];

  /* ---------- layout + draw ---------- */
  const TOUCH = matchMedia('(pointer:coarse)').matches;
  let cell = 50, ox = 0, oy = 0, DPR = 1, lastT = 0, LOW = TOUCH, slowT = 0, fastT = 0;
  function layout() { DPR = Math.min(TOUCH ? 1.5 : 2, devicePixelRatio || 1); cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; if (!L) return; const top = 70, bot = 64; cell = Math.floor(Math.min((innerWidth - 24) / (L.W + 1), (innerHeight - top - bot) / L.H)); ox = (innerWidth - cell * (L.W + 1)) / 2 + cell; oy = top + (innerHeight - top - bot - cell * L.H) / 2; }
  addEventListener('resize', layout);
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function background(dt) {
    // deep space grid with drifting stars and a slow horizon pulse
    const Wd = innerWidth, Ht = innerHeight;
    const bg = g.createRadialGradient(Wd / 2, -Ht * 0.1, 0, Wd / 2, Ht * 0.3, Ht * 1.1); bg.addColorStop(0, '#3a1a6a'); bg.addColorStop(0.55, '#170b2a'); bg.addColorStop(1, '#07040e'); g.fillStyle = bg; g.fillRect(0, 0, Wd, Ht);
    for (const s of LOW ? FX.stars.slice(0, 40) : FX.stars) { s.y += dt * 0.012 * s.z; if (s.y > 1) { s.y = 0; s.x = Math.random(); } g.globalAlpha = 0.3 + 0.7 * s.z * (0.6 + 0.4 * Math.sin(anim * 3 + s.x * 40)); g.fillStyle = s.z > 0.8 ? '#bff4ff' : '#ffffff'; g.fillRect(s.x * Wd, s.y * Ht, s.z * 2, s.z * 2); }
    g.globalAlpha = 1;
    // perspective floor grid at the bottom
    g.save(); g.strokeStyle = 'rgba(155,89,255,.22)'; g.lineWidth = 1; const hz = Ht * 0.62;
    for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(Wd / 2 + i * 14, hz); g.lineTo(Wd / 2 + i * Wd * 0.18, Ht); g.stroke(); }
    for (let k = 0; k < 10; k++) { const p = ((k + (anim * 0.6) % 1) / 10), yy = hz + (Ht - hz) * p * p; g.globalAlpha = p; g.beginPath(); g.moveTo(0, yy); g.lineTo(Wd, yy); g.stroke(); }
    g.restore();
  }
  function beamPath(seg, fromSrc) {
    const pts = seg.map(([x, y]) => cellXY(x, y)); if (fromSrc) pts.unshift([ox - cell * 0.1, oy + L.sy * cell + cell * 0.5]);
    return pts;
  }
  function polyLen(pts) { let t = 0; for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return t; }
  function strokeUpTo(pts, len, jitter) {
    g.beginPath(); let acc = 0; g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + l >= len) { const k = (len - acc) / l; g.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); return; }
      if (jitter) { const steps = Math.max(1, Math.round(l / (cell * 0.35))); for (let s2 = 1; s2 <= steps; s2++) { const k = s2 / steps, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, j = s2 === steps ? 0 : (Math.random() - 0.5) * jitter; g.lineTo(a[0] + (b[0] - a[0]) * k + nx * j, a[1] + (b[1] - a[1]) * k + ny * j); } }
      else g.lineTo(b[0], b[1]); acc += l; }
  }
  function draw(now) {
    requestAnimationFrame(draw); const raw = (now - (lastT || now)) / 1000, dt = Math.min(0.05, raw); lastT = now; anim = now / 1000;
    if (raw > 0.034) { slowT += raw; fastT = 0; if (slowT > 1.5) LOW = true; } else { fastT += raw; slowT = Math.max(0, slowT - raw * 0.5); if (fastT > 6 && !TOUCH) LOW = false; }
    try { drawFrame(dt); } catch (e) { console.warn('draw', e); }
  }
  function drawFrame(dt) {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    background(dt);
    if (!L) return;
    tickMode(dt);
    const shx = FX.shake > 0 ? (Math.random() - 0.5) * FX.shake * 16 : 0, shy = FX.shake > 0 ? (Math.random() - 0.5) * FX.shake * 16 : 0; FX.shake = Math.max(0, FX.shake - dt * 2.5);
    g.setTransform(DPR, 0, 0, DPR, shx * DPR, shy * DPR);
    const { W, H, grid } = L, tr = lit;
    // board: glass panel with a glowing rim
    g.save(); g.shadowColor = won ? '#7dff6a' : tr.end === 'broke' ? '#ff2a3a' : '#9b59ff'; g.shadowBlur = LOW ? 0 : 30; rr(ox - 10, oy - 10, cell * W + 20, cell * H + 20, 20); g.fillStyle = 'rgba(16,8,30,.88)'; g.fill(); g.restore();
    rr(ox - 10, oy - 10, cell * W + 20, cell * H + 20, 20); g.strokeStyle = won ? 'rgba(125,255,106,.7)' : 'rgba(255,214,10,.45)'; g.lineWidth = 2; g.stroke();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { g.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.055)'; g.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2); }
    // scanline sweeping the board
    { const sy2 = oy + ((anim * 0.35) % 1) * cell * H; const sg = g.createLinearGradient(0, sy2 - 30, 0, sy2 + 2); sg.addColorStop(0, 'rgba(34,230,255,0)'); sg.addColorStop(1, 'rgba(34,230,255,.10)'); g.fillStyle = sg; g.fillRect(ox, sy2 - 30, cell * W, 32); }
    // ChatGPT emitter outside the left wall, with a charging ring
    const ey = oy + L.sy * cell; g.save(); g.shadowColor = '#22e6ff'; g.shadowBlur = 22 + 10 * Math.sin(anim * 6); if (IMG.chatgpt.complete) g.drawImage(IMG.chatgpt, ox - cell * 1.05, ey + cell * 0.02, cell * 0.96, cell * 0.96); g.restore();
    g.save(); g.strokeStyle = 'rgba(34,230,255,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(ox - cell * 0.1, ey + cell * 0.5, cell * (0.18 + 0.06 * Math.sin(anim * 9)), 0, 6.283); g.stroke(); g.restore();
    // BEAMS: reveal from the emitter, layered additive glow, chromatic split, electric jitter, travelling pulses
    FX.reveal = Math.min(1, FX.reveal + dt * 3.2);
    const col = tr.end === 'broke' ? '#ff3a4a' : won ? '#7dff6a' : '#22e6ff', core = tr.end === 'broke' ? '#ffd0d4' : won ? '#eaffdf' : '#e8fdff';
    const paths = tr.beams.map((b, i) => beamPath(b.seg, i === 0));
    const total = Math.max(...paths.map(polyLen), 1), shown = FX.reveal * (total + cell * 2);
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.lineCap = 'round';
    paths.forEach((pts, i) => {
      const start = i === 0 ? 0 : cell * 0.6 * i, len = Math.max(0, shown - start); if (pts.length < 2 || len <= 0) return;
      const fl = 0.85 + 0.15 * Math.sin(anim * 14 + i);
      for (const [w, a, c, dxo] of (LOW ? [[cell * 0.34, 0.14, col, 0], [cell * 0.1, 0.55, '#ff2a6a', -2], [cell * 0.1, 0.55, '#2a7aff', 2], [cell * 0.05, 1, core, 0]] : [[cell * 0.5, 0.07, col, 0], [cell * 0.28, 0.16, col, 0], [cell * 0.1, 0.5, '#ff2a6a', -2], [cell * 0.1, 0.5, '#2a7aff', 2], [cell * 0.07, 0.9, col, 0], [cell * 0.025, 1, core, 0]])) {
        g.save(); g.translate(dxo * (FX.glitch > 0 ? 3 : 0.6), 0); strokeUpTo(pts, len, !LOW && w < cell * 0.08 && w > cell * 0.03 ? cell * 0.06 : 0); g.strokeStyle = c; g.globalAlpha = a * fl; g.lineWidth = w; g.stroke(); g.restore();
      }
      // electric arcs crackling along the beam
      if (!LOW && Math.random() < 0.5) { g.globalAlpha = 0.7; strokeUpTo(pts, len, cell * 0.22); g.strokeStyle = core; g.lineWidth = 1; g.stroke(); }
      // pulses
      const pl = Math.min(len, polyLen(pts));
      for (let s2 = 0; s2 < 5; s2++) { const dpos = (anim * cell * 6 + s2 * pl / 5) % pl; let acc = 0; for (let k = 1; k < pts.length; k++) { const a2 = pts[k - 1], b2 = pts[k], l = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]); if (acc + l >= dpos) { const kk = (dpos - acc) / l, px = a2[0] + (b2[0] - a2[0]) * kk, py = a2[1] + (b2[1] - a2[1]) * kk; g.fillStyle = '#ffffff'; g.globalAlpha = 0.35; g.beginPath(); g.arc(px, py, cell * 0.16, 0, 6.283); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(px, py, cell * 0.06, 0, 6.283); g.fill(); break; } acc += l; } }
      // impact flare where the beam ends on something
      if (FX.reveal >= 1 && (tr.beams[i].end === 'wall' || tr.beams[i].end === 'broke')) { const e = pts[pts.length - 1], p = pts[pts.length - 2], ix = (e[0] + p[0]) / 2 + (e[0] - p[0]) * 0.1, iy = (e[1] + p[1]) / 2 + (e[1] - p[1]) * 0.1, rad = cell * (0.35 + 0.1 * Math.sin(anim * 20));
        const rg = g.createRadialGradient(ix, iy, 0, ix, iy, rad); rg.addColorStop(0, '#fff'); rg.addColorStop(0.3, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.9; g.fillStyle = rg; g.fillRect(ix - rad, iy - rad, rad * 2, rad * 2); if (Math.random() < 0.3) burst(ix, iy, col, 1, 0.5); }
    });
    g.restore();
    // pieces
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = grid[y][x]; if (!c) continue; const [cx, cy] = cellXY(x, y), s = cell;
      if (c.k === 'mir') { const fl = c.flip ? Math.max(0, 1 - (anim - c.flip) * 6) : 0; g.save(); g.translate(cx, cy); g.rotate((c.m === '/' ? -Math.PI / 4 : Math.PI / 4) + fl * (c.m === '/' ? 1 : -1) * Math.PI / 2);
        if (!LOW) { g.shadowColor = c.lock ? '#ffd60a' : '#9fe8ff'; g.shadowBlur = 10; } rr(-s * 0.42, -s * 0.075, s * 0.84, s * 0.15, s * 0.05); const gr = g.createLinearGradient(0, -s * 0.075, 0, s * 0.075); gr.addColorStop(0, c.lock ? '#fff0a0' : '#ffffff'); gr.addColorStop(0.5, c.lock ? '#e0b020' : '#a9dcf5'); gr.addColorStop(1, c.lock ? '#8a6400' : '#3a7aa8'); g.fillStyle = gr; g.fill(); g.shadowBlur = 0; g.strokeStyle = c.lock ? '#5a4000' : '#0d2a40'; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(-s * 0.36 + ((anim * 0.6 + x * 0.3) % 1) * s * 0.6, -s * 0.05, s * 0.06, s * 0.03); g.restore();
        if (c.lock) { g.fillStyle = '#ffd60a'; g.font = `${s * 0.22}px sans-serif`; g.textAlign = 'center'; g.fillText('🔒', cx + s * 0.3, cy - s * 0.24); }
        if (mode === 'storm' && c.storm && anim - c.storm < 0.6) { g.save(); g.globalAlpha = 1 - (anim - c.storm) / 0.6; g.strokeStyle = '#ff3af0'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, s * (0.3 + (anim - c.storm)), 0, 6.283); g.stroke(); g.restore(); } }
      else if (c.k === 'wall') { const gr = g.createLinearGradient(cx, cy - s * 0.42, cx, cy + s * 0.42); gr.addColorStop(0, '#6e5a86'); gr.addColorStop(1, '#3a2c4c'); rr(cx - s * 0.42, cy - s * 0.42, s * 0.84, s * 0.84, s * 0.1); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.stroke(); g.fillStyle = 'rgba(0,0,0,.28)'; for (let k = 0; k < 3; k++) g.fillRect(cx - s * 0.42, cy - s * 0.42 + k * s * 0.28 + s * 0.13, s * 0.84, 2); }
      else if (c.k === 'split') { g.save(); g.translate(cx, cy); g.rotate(anim * 0.8); const sz = s * 0.3; g.shadowColor = '#ffffff'; g.shadowBlur = 18; g.beginPath(); g.moveTo(0, -sz); g.lineTo(sz, 0); g.lineTo(0, sz); g.lineTo(-sz, 0); g.closePath();
        const gr = g.createLinearGradient(-sz, -sz, sz, sz); gr.addColorStop(0, '#ff3a6a'); gr.addColorStop(0.33, '#ffd60a'); gr.addColorStop(0.66, '#22e6ff'); gr.addColorStop(1, '#9b59ff'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.restore(); }
      else if (c.k === 'portal') { g.save(); g.translate(cx, cy); for (let k = 0; k < 4; k++) { g.rotate(anim * (k % 2 ? -2 : 2.6) * 0.3); g.strokeStyle = ['#ff3af0', '#9b59ff', '#22e6ff', '#ffffff'][k]; g.globalAlpha = 0.85 - k * 0.15; g.lineWidth = 3 - k * 0.5; g.beginPath(); g.arc(0, 0, s * (0.38 - k * 0.07), k, k + 4.6); g.stroke(); }
        const rg = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.25); rg.addColorStop(0, 'rgba(255,58,240,.9)'); rg.addColorStop(1, 'rgba(155,89,255,0)'); g.globalAlpha = 1; g.fillStyle = rg; g.beginPath(); g.arc(0, 0, s * 0.25, 0, 6.283); g.fill(); g.restore(); }
      else if (c.k === 'broke') { g.save(); const bad = tr.brokeAt.has(`${x},${y}`); g.shadowColor = '#ff2a3a'; g.shadowBlur = bad ? 34 : 10 + 6 * Math.sin(anim * 4); if (IMG.brokepilot.complete) { g.beginPath(); g.arc(cx, cy, s * 0.42, 0, 7); g.clip(); g.drawImage(IMG.brokepilot, cx - s * 0.45 + (bad ? (Math.random() - 0.5) * 4 : 0), cy - s * 0.45, s * 0.9, s * 0.9); } else { g.fillStyle = '#c33'; g.beginPath(); g.arc(cx, cy, s * 0.4, 0, 7); g.fill(); } g.restore();
        if (bad) { g.save(); g.translate(cx + s * 0.25, cy - s * 0.3); g.rotate(-0.2); g.font = `${s * 0.5}px Anton`; g.fillStyle = '#ff2a3a'; g.strokeStyle = '#000'; g.lineWidth = 4; g.textAlign = 'center'; g.strokeText('F', 0, 0); g.fillText('F', 0, 0); g.restore(); } }
      else if (c.k === 'phone') { const on = tr.hit.has(`${x},${y}`); if (on && !c.on) { c.on = anim; burst(cx, cy, '#7dff6a', 18, 0.8); } if (!on) c.on = 0; const k2 = on ? Math.min(1, (anim - c.on) * 2.5) : 0;
        g.save(); if (on) { g.shadowColor = '#7dff6a'; g.shadowBlur = 26; } rr(cx - s * 0.2, cy - s * 0.34, s * 0.4, s * 0.68, s * 0.08); g.fillStyle = '#15151c'; g.fill(); g.restore();
        rr(cx - s * 0.16, cy - s * 0.28, s * 0.32, s * 0.52, s * 0.04); g.fillStyle = on ? '#7dff6a' : '#2a2a35'; g.fill();
        g.fillStyle = on ? '#0a3a10' : '#555'; g.fillRect(cx - s * 0.08, cy - s * 0.02, s * 0.16 * (on ? k2 : 0.15), s * 0.08); g.strokeStyle = on ? '#0a3a10' : '#666'; g.lineWidth = 1.5; g.strokeRect(cx - s * 0.08, cy - s * 0.02, s * 0.16, s * 0.08);
        if (on) { g.fillStyle = '#0a3a10'; g.font = `${s * 0.16}px sans-serif`; g.textAlign = 'center'; g.fillText('⚡', cx, cy - s * 0.08); } }
    }
    // particles
    g.save(); g.globalCompositeOperation = 'lighter';
    FX.parts = FX.parts.filter((p) => (p.t += dt) < p.life); for (const p of FX.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; g.globalAlpha = 1 - p.t / p.life; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); }
    g.restore();
    // win shockwave
    if (FX.wave) { const k = (anim - FX.wave.t) / 0.9; if (k > 1) FX.wave = null; else { g.save(); g.strokeStyle = '#7dff6a'; g.globalAlpha = 1 - k; g.lineWidth = 6 * (1 - k) + 1; g.beginPath(); g.arc(FX.wave.x, FX.wave.y, k * Math.max(innerWidth, innerHeight), 0, 6.283); g.stroke(); g.restore(); } }
    // glitch: RGB-split slices of the frame
    if (FX.glitch > 0) { FX.glitch -= dt; g.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 7; i++) { const hh = (3 + Math.random() * 18) * DPR, yy = Math.random() * cv.height, off = (Math.random() - 0.5) * 60 * DPR; g.fillStyle = ['rgba(255,40,110,.28)', 'rgba(40,140,255,.28)', 'rgba(255,255,255,.18)'][i % 3]; g.fillRect(off, yy, cv.width, hh); } g.fillStyle = 'rgba(255,0,80,.06)'; g.fillRect(0, 0, cv.width, cv.height); }
    if (FX.flash > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(255,255,255,${FX.flash})`; g.fillRect(0, 0, cv.width, cv.height); FX.flash = Math.max(0, FX.flash - dt * 2.5); }
    // status
    const head = modeHead();
    $('info').innerHTML = (head ? head + ' · ' : '') + (won ? '<b>ALL PHONES CHARGED</b>' : tr.end === 'broke' ? 'BROKE-pilot ate the beam. <b>Flip another mirror.</b>' : `Phones <b>${tr.hit.size}/${tr.phones}</b> · Flips <b>${moves}</b>${mode === 'zen' ? '' : ` · Par <b>${L.par}</b>`}`);
  }

  /* ---------- modes ---------- */
  const fmtS = (s) => Math.max(0, Math.ceil(s)) + 's';
  function modeHead() {
    if (mode === 'time') return `⏱ <b>${fmtS(RUN.left)}</b> · Solved <b>${RUN.score}</b>`;
    if (mode === 'survival') return `⏳ <b style="color:${RUN.left < 8 ? '#ff4d5e' : '#ffd60a'}">${fmtS(RUN.left)}</b> · Round <b>${RUN.round}</b>`;
    if (mode === 'storm') return `⚡ Storm in <b>${fmtS(RUN.storm)}</b> · Cleared <b>${RUN.score}</b>`;
    if (mode === 'zen') return `☯ Boards <b>${RUN.score}</b>`;
    return '';
  }
  function tickMode(dt) {
    if (RUN.over || !['time', 'survival', 'storm'].includes(mode) || document.querySelector('.scr.on')) return;
    if (mode === 'time' || mode === 'survival') { RUN.left -= dt; if (RUN.left <= 0) return endRun(); if (RUN.left < 5 && Math.floor(RUN.left * 2) !== Math.floor((RUN.left + dt) * 2)) tone(880, 0.05, 'square', 0.03); }
    if (mode === 'storm' && !won) { RUN.storm -= dt; if (RUN.storm <= 0) { RUN.storm = Math.max(3.2, 7 - RUN.score * 0.35); stormFlip(); } }
  }
  function stormFlip() {
    const list = []; L.grid.forEach((row, y) => row.forEach((c, x) => { if (c && c.k === 'mir' && !c.lock) list.push([x, y, c]); }));
    if (!list.length) return; const [x, y, c] = list[Math.floor(Math.random() * list.length)];
    c.m = c.m === '/' ? '\\' : '/'; c.flip = anim; c.storm = anim; FX.glitch = 0.25; FX.shake = 0.4; const [cx, cy] = cellXY(x, y); burst(cx, cy, '#ff3af0', 20); tone(140, 0.2, 'sawtooth', 0.05);
    relit();
  }
  function startMode(m) {
    mode = m; RUN.over = false; RUN.score = 0; RUN.round = 1; RUN.seed = Math.floor(Math.random() * 1e6);
    RUN.left = m === 'time' ? 180 : m === 'survival' ? 45 : 0; RUN.storm = 6;
    nextBoard();
  }
  function nextBoard() {
    const diff = mode === 'zen' ? 6 + Math.floor(Math.random() * 40) : mode === 'time' ? 4 + RUN.score * 3 : mode === 'survival' ? 6 + RUN.round * 3 : 10 + RUN.score * 3;
    L = gen(Math.min(110, diff), RUN.seed + RUN.round * 31 + RUN.score * 7); moves = 0; hist = []; won = false; lit = trace(L); FX.reveal = 0; t0 = performance.now(); layout();
    $('lvl').textContent = MODES[mode].name; show(null); document.body.classList.remove('racing');
  }
  function modeSolved() {
    RUN.score++; RUN.round++;
    if (mode === 'survival') RUN.left += Math.max(8, 30 - RUN.round * 1.5);
    if (mode === 'time') RUN.left += 0;
    toastR(mode === 'survival' ? `+${Math.round(Math.max(8, 30 - RUN.round * 1.5))}s` : mode === 'zen' ? 'Nice.' : `SOLVED ${RUN.score}`);
    setTimeout(() => { if (!RUN.over) nextBoard(); }, 750);
  }
  function endRun() {
    RUN.over = true; const prev = SAVE.hi[mode] || 0, best = RUN.score > prev; if (best) { SAVE.hi[mode] = RUN.score; save(); }
    FX.glitch = 0.5; FX.shake = 0.8; buzz();
    const e = $('grade'); e.textContent = RUN.score; e.style.color = best ? '#7dff6a' : '#ffd60a'; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '';
    $('winTxt').innerHTML = `${MODES[mode].name} OVER · ${RUN.score} board${RUN.score === 1 ? '' : 's'}${best ? '<br><b style="color:#7dff6a">NEW BEST!</b>' : `<br>Best: ${prev}`}`;
    $('winHead').textContent = 'Boards solved:'; $('bNext').textContent = 'PLAY AGAIN'; $('bRetry').textContent = 'MODES'; $('bRetry').style.display = ''; show('win');
  }
  function relit() { const before = lit; lit = trace(L); if (lit.end === 'broke' && before.end !== 'broke') { buzz(); FX.shake = 0.6; FX.glitch = 0.3; for (const k of lit.brokeAt) { const [bx, by] = k.split(',').map(Number); const [cx, cy] = cellXY(bx, by); burst(cx, cy, '#ff2a3a', 26, 1.2); } } checkWin(); }
  function checkWin() {
    if (!lit.win || won) return; won = true; chime(); FX.flash = 0.35; const [cx, cy] = cellXY(L.W / 2 - 0.5, L.H / 2 - 0.5); FX.wave = { x: cx, y: cy, t: anim };
    for (const k of lit.hit) { const [px, py] = k.split(',').map(Number); const [x2, y2] = cellXY(px, py); burst(x2, y2, '#7dff6a', 30, 1.4); burst(x2, y2, '#ffd60a', 12, 1); }
    if (race) { RACE.doneAt = Date.now(); }
    if (['time', 'survival', 'storm', 'zen'].includes(mode)) modeSolved(); else setTimeout(winScreen, 900);
  }

  /* ---------- input ---------- */
  function tap(px, py) {
    if (!L || won || RUN.over && mode !== 'campaign' && mode !== 'daily' && mode !== 'race') return; const x = Math.floor((px - ox) / cell), y = Math.floor((py - oy) / cell); if (x < 0 || y < 0 || x >= L.W || y >= L.H) return;
    const c = L.grid[y][x]; if (!c || c.k !== 'mir') return; const [cx, cy] = cellXY(x, y); if (c.lock) { buzz(); burst(cx, cy, '#ffd60a', 6, 0.5); return; }
    hist.push([x, y]); c.m = c.m === '/' ? '\\' : '/'; c.flip = anim; moves++; click(); burst(cx, cy, '#bff4ff', 8, 0.6); FX.reveal = Math.min(FX.reveal, 0.55);
    relit();
    raceSend();
  }
  cv.addEventListener('pointerdown', (e) => tap(e.clientX, e.clientY));
  function undo() { if (won || !hist.length) return; const [x, y] = hist.pop(); const c = L.grid[y][x]; c.m = c.m === '/' ? '\\' : '/'; c.flip = anim; moves = Math.max(0, moves - 1); lit = trace(L); }
  addEventListener('keydown', (e) => { if (e.code === 'KeyZ' || e.code === 'Backspace') undo(); if (e.code === 'KeyR') restart(); if (e.code === 'Enter' && $('win').classList.contains('on')) $('bNext').click(); });
  function restart() { if (['time', 'survival', 'storm', 'zen'].includes(mode)) { if (!RUN.over) { L.grid.forEach((row) => row.forEach((c) => { if (c && c.k === 'mir' && c.orig) c.m = c.orig; })); } return; } load(levelNo, daily); }

  /* ---------- flow ---------- */
  function load(n, isDaily, raceRound) { race = raceRound || 0; daily = !!isDaily; mode = race ? 'race' : daily ? 'daily' : 'campaign'; levelNo = n; const seed = race ? race % 100000 + 777 : daily ? +new Date().toISOString().slice(0, 10).replace(/-/g, '') : n; L = gen(race ? 14 + (race % 4) * 6 : daily ? 40 : n, seed); moves = 0; hist = []; won = false; lit = trace(L); FX.reveal = 0; t0 = performance.now(); layout(); $('lvl').textContent = race ? 'ONLINE RACE' : daily ? 'DAILY' : 'LEVEL ' + n; show(null); document.body.classList.toggle('racing', !!race); raceSend();
    if (!race && !daily) { const intro = n === 12 ? '✦ NEW: SPLITTERS fork the beam in two' : n === 22 ? '✦ NEW: GLITCH PORTALS teleport the beam' : ''; if (intro) setTimeout(() => toastR(intro), 400); } }
  function grade() { const over = moves - L.par; return over <= 0 ? 'A+' : over <= 2 ? 'A' : over <= 4 ? 'B' : over <= 7 ? 'C' : 'D'; }
  function winScreen() {
    if (race) return raceWin();
    $('bRetry').style.display = ''; $('bRetry').textContent = 'REPLAY'; $('winHead').textContent = "BROKE-pilot's grade:";
    const gr = grade(), secs = Math.round((performance.now() - t0) / 1000);
    if (daily) { SAVE.daily[new Date().toISOString().slice(0, 10)] = gr; } else { const prev = SAVE.best[levelNo]; if (!prev || 'A+ A B C D'.split(' ').indexOf(gr) < 'A+ A B C D'.split(' ').indexOf(prev)) SAVE.best[levelNo] = gr; SAVE.at = Math.max(SAVE.at, Math.min(LEVELS, levelNo + 1)); }
    save();
    const e = $('grade'); e.textContent = gr; e.style.color = gr === 'A+' ? '#7dff6a' : gr === 'A' ? '#b6ff6a' : gr === 'B' ? '#ffd60a' : gr === 'C' ? '#ff9a3a' : '#ff5a5a'; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '';
    $('winTxt').innerHTML = `${moves} flips (par ${L.par}) · ${secs}s` + (gr === 'A+' ? '<br>BROKE-pilot is horrified.' : '<br>Hit par for an A+.');
    $('bNext').textContent = daily ? 'BACK TO LEVELS' : levelNo >= LEVELS ? `ALL ${LEVELS} DONE!` : 'NEXT LEVEL'; show('win');
  }
  function show(id) { for (const s2 of ['title', 'win', 'lvSel', 'modes']) $(s2).classList.toggle('on', s2 === id); }
  function levelsView() { $('levels').innerHTML = Array.from({ length: LEVELS }, (_, i) => { const n = i + 1, lock = n > SAVE.at, b = SAVE.best[n]; return `<button class="${b ? 'done' : ''} ${lock ? 'lock' : ''} ${n === 12 || n === 22 ? 'new' : ''}" data-n="${n}">${n}${b ? `<small>${b}</small>` : ''}</button>`; }).join(''); document.querySelectorAll('#levels button').forEach((b) => (b.onclick = () => { if (!b.classList.contains('lock')) load(+b.dataset.n); })); show('lvSel'); }
  function modesView() { $('modeList').innerHTML = Object.entries(MODES).map(([k, m]) => `<button class="mode" data-m="${k}"><b>${m.name}</b><span>${m.desc}</span>${SAVE.hi[k] ? `<em>BEST ${SAVE.hi[k]}</em>` : ''}</button>`).join(''); document.querySelectorAll('#modeList .mode').forEach((b) => (b.onclick = () => startMode(b.dataset.m))); show('modes'); }
  let AC; function tone(f, d, type = 'sine', v = 0.06) { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), gg = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.value = f; o.connect(gg); gg.connect(AC.destination); gg.gain.setValueAtTime(v, t); gg.gain.exponentialRampToValueAtTime(0.001, t + d); o.start(t); o.stop(t + d); } catch (e) {} }
  const click = () => { tone(900, 0.06, 'triangle'); tone(1800, 0.04, 'sine', 0.02); }, buzz = () => { tone(110, 0.3, 'sawtooth', 0.05); tone(73, 0.35, 'square', 0.03); }, chime = () => { tone(523, 0.3); setTimeout(() => tone(659, 0.3), 90); setTimeout(() => tone(784, 0.35), 180); setTimeout(() => tone(1047, 0.5), 280); };
  $('bPlay').onclick = () => load(SAVE.at); $('bDaily').onclick = () => load(0, true); $('bLv').onclick = levelsView; $('bLv2').onclick = levelsView; $('bLvX').onclick = () => show(L ? null : 'title');
  $('bModes').onclick = modesView; $('bModesX').onclick = () => show(L ? null : 'title');
  $('bUndo').onclick = undo; $('bReset').onclick = () => L && restart(); $('bRetry').onclick = () => { if (RUN.over && MODES[mode]) modesView(); else load(levelNo, daily); };
  $('bNext').onclick = () => { if (RUN.over && MODES[mode]) { startMode(mode); return; } if (daily) levelsView(); else load(Math.min(LEVELS, levelNo + 1)); };
  layout(); requestAnimationFrame(draw);

  /* ---------- online race: everyone online solves the same board each round ----------
     Rounds are 2 minutes, seeded by the clock, so every player gets the same puzzle with no host.
     Supabase Realtime presence (channel gb-race-1) lists racers; broadcast shares live progress and finish times. */
  const SB_URL = 'https://gfxtobocpqagikouxqmp.supabase.co', SB_KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev', ROUND = 120000;
  const RACE = { on: false, ch: null, me: (crypto.randomUUID ? crypto.randomUUID() : String(Math.random())).slice(0, 12), peers: new Map(), doneAt: 0, wins: 0 };
  let race = 0;
  const roundNow = () => Math.floor(Date.now() / ROUND), roundLeft = () => ROUND - (Date.now() % ROUND);
  function rsend(m) { if (RACE.ch) try { Promise.resolve(RACE.ch.send({ type: 'broadcast', event: 'm', payload: Object.assign({ from: RACE.me }, m) })).catch(() => {}); } catch (e) {} }
  function raceSend() { if (!race || !RACE.on) return; rsend({ t: 'pr', r: race, name: SAVE.name || 'Player', lit: lit ? lit.hit.size : 0, ph: lit ? lit.phones : 0, fl: moves, done: won ? RACE.doneAt - race * ROUND : 0 }); }
  async function raceJoin() {
    let n = (SAVE.name || '').trim(); if (!n) { n = (prompt('Your name for the online race:') || '').trim().slice(0, 14) || 'Player' + Math.floor(Math.random() * 900 + 100); SAVE.name = n; save(); }
    $('bRace').textContent = 'CONNECTING…';
    try {
      if (!window.supabase) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
      const sb = window.supabase.createClient(SB_URL, SB_KEY);
      const ch = sb.channel('gb-race-1', { config: { broadcast: { self: false }, presence: { key: RACE.me } } }); RACE.ch = ch;
      ch.on('presence', { event: 'sync' }, () => { const st = ch.presenceState(); const ids = new Set(Object.keys(st)); for (const [id, v] of Object.entries(st)) if (id !== RACE.me) { const q = RACE.peers.get(id) || { lit: 0, ph: 0, fl: 0, done: 0, r: 0 }; q.name = v[0].name; RACE.peers.set(id, q); } for (const id of [...RACE.peers.keys()]) if (!ids.has(id)) RACE.peers.delete(id); board(); });
      ch.on('broadcast', { event: 'm' }, ({ payload: m }) => { if (m.t === 'pr') { const q = RACE.peers.get(m.from) || {}; Object.assign(q, { name: m.name, r: m.r, lit: m.lit, ph: m.ph, fl: m.fl, done: m.done }); RACE.peers.set(m.from, q); board(); if (m.done && m.r === race) toastR(`${m.name} finished in ${(m.done / 1000).toFixed(1)}s`); } else if (m.t === 'hi') raceSend(); });
      await new Promise((ok, no) => { const to = setTimeout(() => no(), 12000); ch.subscribe(async (st) => { if (st === 'SUBSCRIBED') { clearTimeout(to); await ch.track({ name: SAVE.name }); ok(); } }); });
      RACE.on = true; rsend({ t: 'hi' });
    } catch (e) { $('bRace').textContent = 'ONLINE RACE'; alert('Could not reach the race lobby. Check your connection and try again.'); return; }
    $('bRace').textContent = 'ONLINE RACE';
    load(1, false, roundNow());
  }
  function standings() {
    const rows = [{ name: (SAVE.name || 'You') + ' (you)', lit: lit ? lit.hit.size : 0, ph: lit ? lit.phones : 0, fl: moves, done: won ? RACE.doneAt - race * ROUND : 0, me: true }];
    for (const q of RACE.peers.values()) if (q.r === race) rows.push(q); else if (q.name) rows.push({ name: q.name, lit: 0, ph: lit ? lit.phones : 0, fl: 0, done: 0, wait: true });
    return rows.sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.lit - a.lit));
  }
  function board() { if (!race) return; $('race').innerHTML = `<div class="rt">ROUND ENDS ${fmt(roundLeft())}</div>` + standings().slice(0, 8).map((r, i) => `<div class="rr ${r.me ? 'me' : ''}"><span>${r.done ? ['🥇', '🥈', '🥉'][i] || '✓' : i + 1}</span><b>${esc(r.name)}</b><i><u style="width:${r.ph ? (r.lit / r.ph) * 100 : 0}%"></u></i><em>${r.done ? (r.done / 1000).toFixed(1) + 's' : r.wait ? '…' : r.lit + '/' + r.ph}</em></div>`).join(''); }
  const fmt = (ms) => { const s2 = Math.ceil(ms / 1000); return Math.floor(s2 / 60) + ':' + String(s2 % 60).padStart(2, '0'); };
  const esc = (t) => String(t).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  function toastR(t) { const e = $('rtoast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 2200); }
  function raceWin() {
    const st = standings(), place = st.findIndex((r) => r.me) + 1, secs = ((RACE.doneAt - race * ROUND) / 1000).toFixed(1);
    if (place === 1) { RACE.wins++; SAVE.raceWins = (SAVE.raceWins || 0) + 1; save(); }
    const e = $('grade'); e.textContent = place === 1 ? '1ST' : place === 2 ? '2ND' : place === 3 ? '3RD' : place + 'TH'; e.style.color = place === 1 ? '#7dff6a' : place <= 3 ? '#ffd60a' : '#ff9a3a';
    $('winTxt').innerHTML = `Solved in ${secs}s · ${moves} flips<br>Next round in <b id="nextIn">${fmt(roundLeft())}</b>. Stay here and it starts by itself.`;
    $('winHead').textContent = 'You placed:'; $('bNext').textContent = 'LEAVE RACE'; $('bRetry').style.display = 'none'; show('win');
  }
  setInterval(() => {
    if (!race) return; board(); const ni = $('nextIn'); if (ni) ni.textContent = fmt(roundLeft());
    if (roundNow() !== race) { const was = won; load(1, false, roundNow()); toastR(was ? 'NEW ROUND!' : 'Time! NEW ROUND'); }
  }, 500);
  $('bRace').onclick = raceJoin;
  const nextOld = $('bNext').onclick; $('bNext').onclick = () => { if (race) { race = 0; document.body.classList.remove('racing'); show('title'); return; } nextOld(); };
  window.GB = { RACE, get race() { return race; }, get mode() { return mode; }, RUN, startMode, gen, trace, load, get L() { return L; }, tap: (x, y) => tap(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell) };
})();
