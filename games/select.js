/* Games page: the select screen. It reads every game from the cards further down the page (title, text, tags, link),
   so to add a game, add its card and one line to LOOK. Sounds are made in the browser (no audio files). */
(function () {
  var LOOK = {   // art name, two accent colors, floating effect, signature notes, short title
    'higher-than-sense': ['higher', '#ffb03a', '#ff3d2e', 'ember', [98, 147, 196, 233]],
    'perci-moto': ['moto', '#ffd21f', '#ff6a1a', 'dust', [131, 165, 196, 262]],
    'perci-crutch': ['crutch', '#8be04e', '#e0a21a', 'leaf', [147, 185, 220, 294]],
    'dream-city': ['dream', '#ff5ed0', '#6a3dff', 'rain', [110, 165, 208, 277]],
    'glitch-beam': ['beam', '#5ff2ff', '#2f7dff', 'beam', [196, 294, 392, 494]],
    'perci-shorti': ['lasertag', '#ffd60a', '#a02bff', 'laser', [87, 131, 175, 262]],
    'perci-bubble': ['bubble', '#7fe9ff', '#ff4fb0', 'bubble', [262, 330, 392, 523]],
    'perci-solitaire': ['solitaire', '#6df0a0', '#0f9d58', 'suit', [165, 208, 247, 330]],
    'perci-blackjack': ['blackjack', '#ffd700', '#d81f3c', 'chip', [117, 147, 175, 233]]
  };
  var stage = document.getElementById('stage'), $ = function (q, r) { return (r || stage).querySelector(q); };
  var calm = matchMedia('(prefers-reduced-motion:reduce)').matches, store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var games = [].slice.call(document.querySelectorAll('.card')).filter(function (c) { return LOOK[c.id]; }).map(function (c) {
    var L = LOOK[c.id]; c.style.setProperty('--ca', L[1]); return { id: c.id, card: c, art: L[0], a: L[1], b: L[2], fx: L[3], n: L[4], title: $('h2', c).textContent, alt: $('.art img', c).alt };
  });
  if (!games.length) { document.documentElement.classList.remove('js'); return; }
  var last = store.get('zev_last_game'), cur = -1, busy = false;

  /* ---------- sound ---------- */
  var on = store.get('zev_ui_sound') !== '0', AC = null, out = null, noise = null;
  function ctx() {
    if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); var lim = AC.createDynamicsCompressor(); out = AC.createGain(); out.gain.value = 0.5; out.connect(lim); lim.connect(AC.destination); noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (AC.state === 'suspended') AC.resume(); return AC;
  }
  function ready() { return on && AC && AC.state === 'running'; }
  function tone(f, f2, t0, len, type, v) { var t = AC.currentTime + t0, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.03); }
  function air(f, f2, t0, len, v, q) { var t = AC.currentTime + t0, s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q || 1; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b); b.connect(g); g.connect(out); s.start(t); s.stop(t + len + 0.03); }
  var S = {
    hover: function () { if (ready()) tone(1250, 1500, 0, 0.045, 'triangle', 0.09); },
    pick: function (n) { if (!ready()) return; air(300, 2600, 0, 0.24, 0.3); tone(95, 42, 0.03, 0.3, 'sine', 0.75); n.forEach(function (f, i) { tone(f * 2, f * 2, 0.07 + i * 0.045, 0.5, i % 2 ? 'triangle' : 'sawtooth', i % 2 ? 0.16 : 0.06); }); },
    go: function (n) { if (!ready()) return; air(180, 6500, 0, 0.75, 0.5, 0.8); tone(70, 560, 0, 0.7, 'sawtooth', 0.13); n.forEach(function (f) { tone(f, f, 0.68, 1, 'sawtooth', 0.1); tone(f * 2, f * 2, 0.68, 1, 'triangle', 0.13); }); tone(120, 30, 0.68, 0.8, 'sine', 1); air(3000, 200, 0.68, 0.6, 0.5, 0.6); },
    no: function () { if (!ready()) return; tone(150, 95, 0, 0.16, 'square', 0.13); tone(130, 80, 0.17, 0.22, 'square', 0.13); },
    tick: function (k) { if (ready()) tone(700 + k * 45, 700 + k * 45, 0, 0.04, 'square', 0.08); }
  };
  function wake() { if (on) ctx(); }
  ['pointerdown', 'keydown', 'touchend'].forEach(function (t) { addEventListener(t, wake, { passive: true }); });
  var snd = document.getElementById('snd');
  function paintSnd() { snd.textContent = on ? '🔊' : '🔇'; snd.setAttribute('aria-pressed', String(on)); snd.title = on ? 'Sound effects on' : 'Sound effects off'; }
  snd.addEventListener('click', function () { on = !on; store.set('zev_ui_sound', on ? '1' : '0'); paintSnd(); if (on) { ctx(); setTimeout(function () { S.pick(games[cur].n); }, 60); } }); paintSnd();

  /* ---------- build ---------- */
  stage.innerHTML = '<div class="bg"></div><div class="bg"></div><canvas id="fx" aria-hidden="true"></canvas><div class="sgrid"><div class="info"><span class="sbadge"></span><h2 class="stitle"></h2><p class="sdesc"></p><div class="tags"></div><div id="scd"></div><div class="go"><a class="play" href="#"></a><button class="shuf" type="button">🎲 SURPRISE ME</button></div></div><div class="pic"><div class="tilt"><img alt="" width="1280" height="800"><div class="fl"></div></div><div class="count"></div></div></div><div id="rail" role="listbox" aria-label="Games" aria-orientation="horizontal"></div>';
  var warp = document.createElement('div'); warp.id = 'warp'; document.body.appendChild(warp);
  var bgs = stage.querySelectorAll('.bg'), bgi = 0, rail = $('#rail'), play = $('.play'), grid = $('.sgrid'), tilt = $('.tilt'), im = $('.tilt img'), cd = $('#scd');
  games.forEach(function (g, i) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'tile'; b.setAttribute('role', 'option'); b.setAttribute('aria-label', g.title); b.style.setProperty('--a', g.a); b.style.setProperty('--b', g.b);
    b.innerHTML = '<img src="t/' + g.art + '-s.webp" alt="" width="400" height="250">' + (g.id === last ? '<i>LAST PLAYED</i>' : '');
    b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && i !== cur) S.hover(); }); b.addEventListener('click', function () { if (i === cur) launch(); else select(i, true); }); rail.appendChild(b); g.tile = b;
  });
  function locked(g) { return !!g.card.querySelector('.btn.off'); }
  function select(i, loud) {
    i = (i + games.length) % games.length; if (i === cur || busy) return; cur = i; var g = games[i], lk = locked(g);
    stage.style.setProperty('--a', g.a); stage.style.setProperty('--b', g.b);
    bgs[bgi].classList.remove('on'); bgi = 1 - bgi; bgs[bgi].style.backgroundImage = 'url(t/' + g.art + '-l.webp)'; bgs[bgi].classList.add('on');
    im.src = 't/' + g.art + '-l.webp'; im.alt = g.alt; $('.sbadge').textContent = $('.badge', g.card).textContent; $('.sdesc').textContent = $('.body p', g.card).textContent; $('.info .tags').innerHTML = $('.tags', g.card).innerHTML;
    var t = $('.stitle'), k = 0; t.setAttribute('aria-label', g.title); t.innerHTML = g.title.split(' ').map(function (w) { return '<span aria-hidden="true">' + w.split('').map(function (c) { return '<span style="--i:' + (k++) + '">' + c.replace('&', '&amp;') + '</span>'; }).join('') + '</span>'; }).join(' ');
    play.textContent = lk ? 'LOCKED' : '▶ PLAY NOW'; play.classList.toggle('no', lk); play.href = $('.btn', g.card).getAttribute('href'); play.setAttribute('aria-label', (lk ? 'Locked: ' : 'Play ') + g.title); $('.count').textContent = (i + 1) + ' / ' + games.length;
    games.forEach(function (x, j) { x.tile.setAttribute('aria-selected', String(j === i)); x.tile.tabIndex = j === i ? 0 : -1; x.tile.classList.toggle('lk', locked(x)); });
    rail.scrollTo({ left: g.tile.offsetLeft - (rail.clientWidth - g.tile.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    grid.classList.remove('in'); void grid.offsetWidth; grid.classList.add('in'); seed(g.fx); clock(); if (loud) { S.pick(g.n); if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) {} }
    [i - 1, i + 1].forEach(function (j) { var n = games[(j + games.length) % games.length]; new Image().src = 't/' + n.art + '-l.webp'; });
  }
  function clock() { var g = games[cur], lk = locked(g); cd.textContent = lk ? 'UNLOCKS IN ' + ['D', 'H', 'M', 'S'].map(function (k) { return document.getElementById('cd' + k).textContent + k.toLowerCase(); }).join(' ') : ''; if (!lk && play.classList.contains('no')) { cur = -1; select(games.indexOf(g)); } }
  setInterval(clock, 1000);
  function launch(e, g) {
    if (e) e.preventDefault(); g = g || games[cur]; if (busy) return;
    if (locked(g)) { S.no(); play.classList.remove('shake'); void play.offsetWidth; play.classList.add('shake'); return; }
    var url = $('.btn', g.card).href; store.set('zev_last_game', g.id); ctxOn(); S.go(g.n); if (calm) { location.href = url; return; }
    busy = true; warp.innerHTML = '<img src="t/' + g.art + '-l.webp" alt=""><b></b>'; warp.lastChild.textContent = g.title; warp.style.background = 'radial-gradient(circle,' + g.b + ' 0,#0c0814 62%)'; warp.classList.add('on'); fx.warp = 1;
    setTimeout(function () { location.href = url; }, 930); setTimeout(reset, 6000);
  }
  function ctxOn() { if (on) ctx(); }
  function reset() { busy = false; fx.warp = 0; warp.classList.remove('on'); }
  addEventListener('pageshow', reset);   // coming back with the back button
  function plain(e) { return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey; }
  play.addEventListener('click', function (e) { if (plain(e)) launch(e); });
  games.forEach(function (g) { var b = $('.btn', g.card); b.addEventListener('click', function (e) { if (plain(e) && !locked(g)) launch(e, g); }); b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') S.hover(); }); });
  $('.shuf').addEventListener('click', function () {   // spin through the covers and land on one you can play
    if (busy) return; var open = games.map(function (g, i) { return i; }).filter(function (i) { return !locked(games[i]) && i !== cur; }), end = open[Math.floor(Math.random() * open.length)];
    if (calm) return select(end, true); busy = true; var steps = games.length + ((end - cur + games.length) % games.length), i = cur, n = 0;
    (function step() { games[i].tile.setAttribute('aria-selected', 'false'); i = (i + 1) % games.length; n++; games[i].tile.setAttribute('aria-selected', 'true'); rail.scrollLeft = games[i].tile.offsetLeft - rail.clientWidth / 2 + 70; S.tick(n); if (n < steps) setTimeout(step, 45 + Math.pow(n / steps, 3) * 210); else setTimeout(function () { busy = false; select(end, true); }, 160); })();
  });
  /* keys, swipe, controller */
  function inView() { return stage.getBoundingClientRect().bottom > innerHeight * 0.4; }
  function blocked(e) { return e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.altKey || e.ctrlKey || e.metaKey) || document.querySelector('[role=dialog]'); }
  addEventListener('keydown', function (e) {
    if (blocked(e) || !inView()) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select(cur + (e.key === 'ArrowRight' ? 1 : -1), true); if (rail.contains(document.activeElement)) games[cur].tile.focus({ preventScroll: true }); }
    else if (e.key === 'Enter' && (document.activeElement === document.body || document.activeElement === stage)) launch();
  });
  var sx = 0, sy = 0; $('.sgrid').addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  $('.sgrid').addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) { wake(); select(cur + (dx < 0 ? 1 : -1), true); } }, { passive: true });
  var held = {}; function pad() { if (!navigator.getGamepads) return; var p = [].slice.call(navigator.getGamepads()).filter(Boolean)[0]; if (!p || blocked() || !inView()) return; var b = function (i) { return p.buttons[i] && p.buttons[i].pressed; }, st = { l: b(14) || p.axes[0] < -0.6, r: b(15) || p.axes[0] > 0.6, a: b(0) || b(9) }; if (st.l && !held.l) select(cur - 1, true); if (st.r && !held.r) select(cur + 1, true); if (st.a && !held.a) launch(); held = st; }
  if (!calm && matchMedia('(hover:hover)').matches) { stage.addEventListener('pointermove', function (e) { var r = $('.pic').getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; tilt.style.transform = 'rotateY(' + (Math.max(-1, Math.min(1, x)) * 11).toFixed(1) + 'deg) rotateX(' + (Math.max(-1, Math.min(1, y)) * -8).toFixed(1) + 'deg)'; }); stage.addEventListener('pointerleave', function () { tilt.style.transform = ''; }); }

  /* ---------- floating effects, one kind per game ---------- */
  var cv = $('#fx'), c = cv.getContext('2d'), W = 0, H = 0, P = [], fx = { kind: 'ember', warp: 0 }, R = Math.random;
  function size() { var d = Math.min(1.5, devicePixelRatio || 1); W = stage.clientWidth; H = stage.clientHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }
  function make(k, y) { var p = { x: R() * W, y: y === undefined ? R() * H : y, s: 0.4 + R(), r: R() * 6.28, v: R(), q: Math.floor(R() * 4) }; if (k === 'laser' || k === 'beam') { var a = R() * 6.28; p.dx = Math.cos(a); p.dy = Math.sin(a); p.t = []; } return p; }
  function seed(k) { fx.kind = k; P = []; var n = k === 'laser' || k === 'beam' ? 7 : k === 'rain' ? 70 : W < 820 ? 24 : 42; for (var i = 0; i < n; i++) P.push(make(k)); }
  var prev = 0;
  function draw(t) {
    requestAnimationFrame(draw); pad(); var dt = Math.min(0.05, (t - prev) / 1000); prev = t; if (calm || document.hidden || !inView() || cur < 0) return; var g = games[cur], k = fx.kind; c.clearRect(0, 0, W, H);
    for (var i = 0; i < P.length; i++) { var p = P[i]; c.globalAlpha = 0.25 + p.v * 0.5; c.fillStyle = i % 2 ? g.a : g.b; c.strokeStyle = c.fillStyle;
      if (k === 'ember') { p.y -= (30 + 90 * p.v) * dt; p.x += Math.sin(t / 700 + p.r) * 22 * dt; c.beginPath(); c.arc(p.x, p.y, 1 + p.s * 1.9, 0, 7); c.fill(); if (p.y < -10) P[i] = make(k, H + 10); }
      else if (k === 'dust') { p.x -= (160 + 340 * p.v) * dt; c.globalAlpha *= 0.55; c.fillRect(p.x, p.y, 20 + p.s * 46, 1.5 + p.s); if (p.x < -90) { P[i] = make(k); P[i].x = W + 40; } }
      else if (k === 'leaf') { p.y += (26 + 50 * p.v) * dt; p.x += Math.sin(t / 800 + p.r) * 44 * dt; p.r += dt; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.beginPath(); c.ellipse(0, 0, 4 + p.s * 6, 2 + p.s * 2, 0, 0, 7); c.fill(); c.restore(); if (p.y > H + 12) P[i] = make(k, -10); }
      else if (k === 'rain') { p.y += (520 + 500 * p.v) * dt; p.x -= 90 * dt; c.lineWidth = 1.4; c.globalAlpha *= 0.7; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + 5, p.y - 26); c.stroke(); if (p.y > H + 30) P[i] = make(k, -30); }
      else if (k === 'laser' || k === 'beam') { var sp = (k === 'laser' ? 520 : 300) * dt; p.x += p.dx * sp; p.y += p.dy * sp; if (p.x < 0 || p.x > W) { p.dx *= -1; p.x = Math.max(0, Math.min(W, p.x)); } if (p.y < 0 || p.y > H) { p.dy *= -1; p.y = Math.max(0, Math.min(H, p.y)); } p.t.push([p.x, p.y]); if (p.t.length > 16) p.t.shift(); [[9, 0.16], [3, 0.8]].forEach(function (z) { c.lineWidth = z[0]; c.globalAlpha = z[1]; c.beginPath(); p.t.forEach(function (q, j) { j ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); }); }
      else if (k === 'bubble') { p.y -= (24 + 60 * p.v) * dt; p.x += Math.sin(t / 900 + p.r) * 20 * dt; var br = 5 + p.s * 14; c.lineWidth = 1.6; c.beginPath(); c.arc(p.x, p.y, br, 0, 7); c.stroke(); c.globalAlpha *= 0.25; c.fill(); if (p.y < -30) P[i] = make(k, H + 30); }
      else { p.y += (30 + 60 * p.v) * dt; p.r += dt * (0.5 + p.v); c.save(); c.translate(p.x, p.y); if (k === 'suit') { c.rotate(Math.sin(p.r) * 0.5); c.font = 14 + p.s * 20 + 'px serif'; c.fillStyle = p.q % 2 ? '#ff5a6e' : '#fff'; c.globalAlpha *= 0.6; c.fillText('♠♥♣♦'[p.q], 0, 0); } else { c.scale(Math.abs(Math.cos(p.r)) * 0.9 + 0.1, 1); c.beginPath(); c.arc(0, 0, 6 + p.s * 7, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([4, 4]); c.stroke(); } c.restore(); if (p.y > H + 30) P[i] = make(k, -20); }
    }
    c.globalAlpha = 1;
  }
  size(); addEventListener('resize', size); requestAnimationFrame(draw);
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' }); document.querySelectorAll('.card').forEach(function (x) { io.observe(x); }); }
  else document.querySelectorAll('.card').forEach(function (x) { x.classList.add('seen'); });
  var want = location.hash.slice(1), first = games.findIndex(function (g) { return g.id === want; }); if (first < 0) first = games.findIndex(function (g) { return g.id === last; }); select(Math.max(0, first));
  if (want && document.getElementById(want)) scrollTo(0, 0);
})();
