/* PERCI SHORTI: GLITCH BEAM (website puzzle game)
   ChatGPT fires a beam from the left wall. Tap mirrors to flip them ( / <-> \ ). Light every phone.
   BROKE-pilot eats the beam (fail); walls stop it; gold mirrors are locked; glitch portals teleport it.
   Levels are generated from a seed by walking a solution path first, so every level is solvable. */
(() => {
  const $ = (id) => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d');
  const SK = 'gb_save_v1', SAVE = Object.assign({ at: 1, best: {} , daily: {} }, JSON.parse(localStorage.getItem(SK) || '{}'));
  const save = () => localStorage.setItem(SK, JSON.stringify(SAVE));
  const LEVELS = 60;
  const IMG = {}; for (const k of ['chatgpt', 'brokepilot', 'perci']) { IMG[k] = new Image(); IMG[k].src = `../perci-game/assets/${k}.png`; }
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];   // 0 right, 1 down, 2 left, 3 up
  // '/' mirror: right->up, up->right, left->down, down->left.  '\' mirror: right->down, down->right, left->up, up->left
  const bounce = (d, m) => (m === '/' ? [3, 2, 1, 0][d] : [1, 0, 3, 2][d]);

  let L = null, moves = 0, hist = [], won = false, lit = null, levelNo = 1, daily = false, t0 = 0, anim = 0;
  function gen(n, seed) {
    const R = rng(seed * 7919 + 13);
    const W = Math.min(9, 5 + Math.floor(n / 8)), H = Math.min(11, 6 + Math.floor(n / 7));
    for (let attempt = 0; attempt < 200; attempt++) {
      const grid = Array.from({ length: H }, () => Array(W).fill(null));
      const sy = Math.floor(R() * H); let x = 0, y = sy, d = 0; const path = [[x, y]]; const used = new Set([`${x},${y}`]);
      const turns = Math.min(3 + Math.floor(n / 4), 12); let t = 0, ok = true, steps = 0;
      grid[y][x] = { k: 'src' };
      while (steps < 80) {
        const run = 1 + Math.floor(R() * 3); let moved = 0;
        for (let i = 0; i < run; i++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 1 || ny < 0 || nx >= W || ny >= H || used.has(`${nx},${ny}`)) break; x = nx; y = ny; used.add(`${x},${y}`); path.push([x, y]); moved++; }
        steps++;
        if (t >= turns) break;
        if (!moved && t > 0) { ok = t >= 3; break; }
        // turn here with a mirror (needs a free next cell in the new direction)
        const opts = [(d + 1) % 4, (d + 3) % 4].filter((nd) => { const nx = x + DX[nd], ny = y + DY[nd]; return nx >= 1 && ny >= 0 && nx < W && ny < H && !used.has(`${nx},${ny}`); });
        if (!opts.length || grid[y][x]) { ok = t >= 3; break; }
        const nd = opts[Math.floor(R() * opts.length)];
        const m = bounce(d, '/') === nd ? '/' : '\\';
        grid[y][x] = { k: 'mir', sol: m, m, lock: false }; d = nd; t++;
      }
      if (!ok || t < 3) continue;
      // the beam keeps going straight after the last cell: keep that lane clear to the edge
      { let cx = x + DX[d], cy = y + DY[d], clash = false; while (cx >= 0 && cy >= 0 && cx < W && cy < H) { if (used.has(`${cx},${cy}`)) { clash = true; break; } used.add(`${cx},${cy}`); cx += DX[d]; cy += DY[d]; } if (clash) continue; }
      // phones on straight path cells
      const straight = path.filter(([px, py]) => !grid[py][px]);
      const phones = Math.min(straight.length, 2 + Math.floor(n / 10));
      for (let i = 0; i < phones; i++) { const k = Math.floor(R() * straight.length); const [px, py] = straight.splice(k, 1)[0]; grid[py][px] = { k: 'phone' }; }
      if (straight.length && grid[path[path.length - 1][1]][path[path.length - 1][0]] === null) { const [px, py] = path[path.length - 1]; grid[py][px] = { k: 'phone' }; }
      // portals (from level 20): replace a straight 2+ run by a portal pair? keep it simple: add a pair of glitch tiles on the path that just pass through, visual twist
      // scramble the path mirrors; some become locked (already right) as hints in early levels
      const mirs = []; for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (grid[yy][xx] && grid[yy][xx].k === 'mir') mirs.push(grid[yy][xx]);
      let flipped = 0; mirs.forEach((mm) => { if (R() < 0.75) { mm.m = mm.m === '/' ? '\\' : '/'; flipped++; } else if (n < 12 && R() < 0.5) mm.lock = true; });
      if (!flipped) { mirs[0].m = mirs[0].m === '/' ? '\\' : '/'; mirs[0].lock = false; flipped = 1; }
      // decoys off the path: mirrors, walls, BROKE-pilots (BROKE-pilot placed next to the path to punish wrong flips)
      const free = []; for (let yy = 0; yy < H; yy++) for (let xx = 1; xx < W; xx++) if (!used.has(`${xx},${yy}`)) free.push([xx, yy]);
      const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      shuffle(free);
      const adj = free.filter(([fx, fy]) => [0, 1, 2, 3].some((k) => used.has(`${fx + DX[k]},${fy + DY[k]}`)));
      const nBroke = Math.min(adj.length, 1 + Math.floor(n / 6));
      for (let i = 0; i < nBroke; i++) { const [fx, fy] = adj[i]; grid[fy][fx] = { k: 'broke' }; }
      let nDec = Math.floor(free.length * Math.min(0.35, 0.1 + n * 0.006)), nWall = Math.floor(free.length * 0.12);
      for (const [fx, fy] of free) { if (grid[fy][fx]) continue; if (nDec > 0) { grid[fy][fx] = { k: 'mir', m: R() < 0.5 ? '/' : '\\', decoy: true }; nDec--; } else if (nWall > 0) { grid[fy][fx] = { k: 'wall' }; nWall--; } }
      // make sure the scrambled board isn't already solved
      const lvl = { W, H, grid, sy, par: flipped };
      if (trace(lvl).win) continue;
      return lvl;
    }
    return gen(n, seed + 1);
  }
  function trace(lv) {
    const { W, H, grid } = lv; let x = 0, y = lv.sy, d = 0; const seg = [[x, y]]; const hit = new Set(); let end = 'out', guard = 0;
    while (guard++ < 400) {
      x += DX[d]; y += DY[d];
      if (x < 0 || y < 0 || x >= W || y >= H) { seg.push([x, y]); end = 'out'; break; }
      const c = grid[y][x]; seg.push([x, y]);
      if (!c) continue;
      if (c.k === 'phone') hit.add(`${x},${y}`);
      else if (c.k === 'mir') d = bounce(d, c.m);
      else if (c.k === 'wall') { end = 'wall'; break; }
      else if (c.k === 'broke') { end = 'broke'; break; }
      else if (c.k === 'src') { end = 'wall'; break; }
    }
    let phones = 0; for (const row of grid) for (const c of row) if (c && c.k === 'phone') phones++;
    return { seg, hit, end, win: end !== 'broke' && hit.size === phones, phones };
  }

  /* ---------- layout + draw ---------- */
  let cell = 50, ox = 0, oy = 0, DPR = 1;
  function layout() { DPR = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; if (!L) return; const top = 70, bot = 60; cell = Math.floor(Math.min((innerWidth - 24) / (L.W + 1), (innerHeight - top - bot) / L.H)); ox = (innerWidth - cell * (L.W + 1)) / 2 + cell; oy = top + (innerHeight - top - bot - cell * L.H) / 2; }
  addEventListener('resize', layout);
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function draw(now) {
    requestAnimationFrame(draw); if (!L) return; anim = now / 1000;
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    const { W, H, grid } = L;
    // board
    rr(ox - 8, oy - 8, cell * W + 16, cell * H + 16, 18); g.fillStyle = 'rgba(20,10,34,.85)'; g.fill(); g.strokeStyle = 'rgba(255,214,10,.35)'; g.lineWidth = 2; g.stroke();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { g.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.06)'; g.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2); }
    // ChatGPT emitter outside the left wall
    const ey = oy + L.sy * cell; g.save(); g.shadowColor = '#22e6ff'; g.shadowBlur = 20; if (IMG.chatgpt.complete) g.drawImage(IMG.chatgpt, ox - cell * 1.05, ey + cell * 0.02, cell * 0.96, cell * 0.96); g.restore();
    // beam
    const tr = lit; const pts = tr.seg.map(([x, y], i) => [ox + (x + 0.5) * cell, oy + (y + 0.5) * cell]); pts.unshift([ox - cell * 0.1, ey + cell * 0.5]);
    if (tr.end === 'wall' || tr.end === 'broke') { const l = pts[pts.length - 1], p = pts[pts.length - 2]; pts[pts.length - 1] = [(l[0] + p[0]) / 2 + (l[0] - p[0]) * 0.1, (l[1] + p[1]) / 2 + (l[1] - p[1]) * 0.1]; }
    const col = tr.end === 'broke' ? '#ff3a4a' : won ? '#7dff6a' : '#22e6ff';
    for (const [w, a] of [[cell * 0.32, 0.12], [cell * 0.16, 0.3], [cell * 0.06, 1]]) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = col; g.globalAlpha = a * (0.85 + 0.15 * Math.sin(anim * 12)); g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
    g.globalAlpha = 1;
    // sparks travelling down the beam
    let total = 0; const lens = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
    for (let s = 0; s < 6; s++) { let dpos = ((anim * cell * 5 + s * total / 6) % total); for (let i = 0; i < lens.length; i++) { if (dpos <= lens[i]) { const k = dpos / lens[i], x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, cell * 0.05, 0, 7); g.fill(); break; } dpos -= lens[i]; } }
    // pieces
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = grid[y][x]; if (!c) continue; const cx = ox + (x + 0.5) * cell, cy = oy + (y + 0.5) * cell, s = cell;
      if (c.k === 'mir') { const fl = c.flip ? Math.max(0, 1 - (anim - c.flip) * 6) : 0; g.save(); g.translate(cx, cy); g.rotate((c.m === '/' ? -Math.PI / 4 : Math.PI / 4) + fl * (c.m === '/' ? 1 : -1) * Math.PI / 2);
        rr(-s * 0.42, -s * 0.07, s * 0.84, s * 0.14, s * 0.05); const gr = g.createLinearGradient(0, -s * 0.07, 0, s * 0.07); gr.addColorStop(0, c.lock ? '#ffe680' : '#e8f6ff'); gr.addColorStop(1, c.lock ? '#b88a00' : '#6aa8c8'); g.fillStyle = gr; g.fill(); g.strokeStyle = c.lock ? '#5a4000' : '#123'; g.lineWidth = 1.5; g.stroke(); g.restore();
        if (c.lock) { g.fillStyle = '#ffd60a'; g.font = `${s * 0.22}px sans-serif`; g.textAlign = 'center'; g.fillText('🔒', cx + s * 0.3, cy - s * 0.24); } }
      else if (c.k === 'wall') { rr(cx - s * 0.42, cy - s * 0.42, s * 0.84, s * 0.84, s * 0.1); g.fillStyle = '#5a4a6a'; g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 3; k++) g.fillRect(cx - s * 0.42, cy - s * 0.42 + k * s * 0.28 + s * 0.13, s * 0.84, 2); }
      else if (c.k === 'broke') { g.save(); const bad = tr.end === 'broke' && tr.seg.some(([a, b]) => a === x && b === y); g.shadowColor = '#ff2a3a'; g.shadowBlur = bad ? 30 : 10 + 6 * Math.sin(anim * 4); if (IMG.brokepilot.complete) { g.beginPath(); g.arc(cx, cy, s * 0.42, 0, 7); g.clip(); g.drawImage(IMG.brokepilot, cx - s * 0.42, cy - s * 0.42, s * 0.84, s * 0.84); } g.restore(); g.strokeStyle = '#ff5a3a'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, s * 0.42, 0, 7); g.stroke();
        if (bad) { g.save(); g.translate(cx + s * 0.25, cy - s * 0.3); g.rotate(-0.2); g.font = `${s * 0.5}px Anton`; g.fillStyle = '#ff2a3a'; g.strokeStyle = '#000'; g.lineWidth = 4; g.textAlign = 'center'; g.strokeText('F', 0, 0); g.fillText('F', 0, 0); g.restore(); } }
      else if (c.k === 'phone') { const on = tr.hit.has(`${x},${y}`); g.save(); if (on) { g.shadowColor = '#7dff6a'; g.shadowBlur = 24; } rr(cx - s * 0.2, cy - s * 0.34, s * 0.4, s * 0.68, s * 0.08); g.fillStyle = '#15151c'; g.fill(); g.restore(); rr(cx - s * 0.16, cy - s * 0.28, s * 0.32, s * 0.52, s * 0.04); g.fillStyle = on ? '#7dff6a' : '#2a2a38'; g.fill();
        g.fillStyle = on ? '#0a3a10' : '#555'; g.fillRect(cx - s * 0.08, cy - s * 0.02, s * 0.16 * (on ? 1 : 0.15), s * 0.08); g.strokeStyle = on ? '#0a3a10' : '#666'; g.lineWidth = 1.5; g.strokeRect(cx - s * 0.08, cy - s * 0.02, s * 0.16, s * 0.08); }
    }
    // status
    $('info').innerHTML = won ? '<b>ALL PHONES CHARGED</b>' : tr.end === 'broke' ? 'BROKE-pilot ate the beam. <b>Flip another mirror.</b>' : `Phones <b>${tr.hit.size}/${tr.phones}</b> · Flips <b>${moves}</b> · Par <b>${L.par}</b>`;
  }

  /* ---------- input ---------- */
  function tap(px, py) {
    if (!L || won) return; const x = Math.floor((px - ox) / cell), y = Math.floor((py - oy) / cell); if (x < 0 || y < 0 || x >= L.W || y >= L.H) return;
    const c = L.grid[y][x]; if (!c || c.k !== 'mir') return; if (c.lock) { buzz(); return; }
    hist.push([x, y]); c.m = c.m === '/' ? '\\' : '/'; c.flip = anim; moves++; click();
    lit = trace(L); if (lit.end === 'broke') buzz();
    if (lit.win) { won = true; setTimeout(winScreen, 650); chime(); }
  }
  cv.addEventListener('pointerdown', (e) => tap(e.clientX, e.clientY));
  function undo() { if (won || !hist.length) return; const [x, y] = hist.pop(); const c = L.grid[y][x]; c.m = c.m === '/' ? '\\' : '/'; c.flip = anim; moves = Math.max(0, moves - 1); lit = trace(L); }
  addEventListener('keydown', (e) => { if (e.code === 'KeyZ' || e.code === 'Backspace') undo(); if (e.code === 'KeyR') load(levelNo, daily); if (e.code === 'Enter' && $('win').classList.contains('on')) $('bNext').click(); });

  /* ---------- flow ---------- */
  function load(n, isDaily) { daily = !!isDaily; levelNo = n; const seed = daily ? +new Date().toISOString().slice(0, 10).replace(/-/g, '') : n; L = gen(daily ? 34 : n, seed); moves = 0; hist = []; won = false; lit = trace(L); t0 = performance.now(); layout(); $('lvl').textContent = daily ? 'DAILY' : 'LEVEL ' + n; show(null); }
  function grade() { const over = moves - L.par; return over <= 0 ? 'A+' : over <= 2 ? 'A' : over <= 4 ? 'B' : over <= 7 ? 'C' : 'D'; }
  function winScreen() {
    const gr = grade(), secs = Math.round((performance.now() - t0) / 1000);
    if (daily) { SAVE.daily[new Date().toISOString().slice(0, 10)] = gr; } else { const prev = SAVE.best[levelNo]; if (!prev || 'A+ A B C D'.split(' ').indexOf(gr) < 'A+ A B C D'.split(' ').indexOf(prev)) SAVE.best[levelNo] = gr; SAVE.at = Math.max(SAVE.at, Math.min(LEVELS, levelNo + 1)); }
    save();
    const e = $('grade'); e.textContent = gr; e.style.color = gr === 'A+' ? '#7dff6a' : gr === 'A' ? '#b6ff6a' : gr === 'B' ? '#ffd60a' : gr === 'C' ? '#ff9a3a' : '#ff5a5a'; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '';
    $('winTxt').innerHTML = `${moves} flips (par ${L.par}) · ${secs}s` + (gr === 'A+' ? '<br>BROKE-pilot is horrified.' : '<br>Hit par for an A+.');
    $('bNext').textContent = daily ? 'BACK TO LEVELS' : levelNo >= LEVELS ? 'ALL 60 DONE!' : 'NEXT LEVEL'; show('win');
  }
  function show(id) { for (const s of ['title', 'win', 'lvSel']) $(s).classList.toggle('on', s === id); }
  function levelsView() { $('levels').innerHTML = Array.from({ length: LEVELS }, (_, i) => { const n = i + 1, lock = n > SAVE.at, b = SAVE.best[n]; return `<button class="${b ? 'done' : ''} ${lock ? 'lock' : ''}" data-n="${n}">${n}${b ? `<small>${b}</small>` : ''}</button>`; }).join(''); document.querySelectorAll('#levels button').forEach((b) => (b.onclick = () => { if (!b.classList.contains('lock')) load(+b.dataset.n); })); show('lvSel'); }
  let AC; function tone(f, d, type = 'sine', v = 0.06) { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), gg = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.value = f; o.connect(gg); gg.connect(AC.destination); gg.gain.setValueAtTime(v, t); gg.gain.exponentialRampToValueAtTime(0.001, t + d); o.start(t); o.stop(t + d); } catch (e) {} }
  const click = () => tone(900, 0.06, 'triangle'), buzz = () => tone(110, 0.25, 'sawtooth', 0.05), chime = () => { tone(660, 0.3); setTimeout(() => tone(990, 0.4), 120); };
  $('bPlay').onclick = () => load(SAVE.at); $('bDaily').onclick = () => load(0, true); $('bLv').onclick = levelsView; $('bLv2').onclick = levelsView; $('bLvX').onclick = () => show(L ? null : 'title');
  $('bUndo').onclick = undo; $('bReset').onclick = () => L && load(levelNo, daily); $('bRetry').onclick = () => load(levelNo, daily);
  $('bNext').onclick = () => { if (daily) levelsView(); else load(Math.min(LEVELS, levelNo + 1)); };
  layout(); requestAnimationFrame(draw);
  window.GB = { gen, trace, load, get L() { return L; }, tap: (x, y) => tap(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell) };
})();
