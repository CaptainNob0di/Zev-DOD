/* Short Films theater. films.html hands it the shelves: ZevTheater([{ key, title, a, b, items: [{ name, sub, about, src, poster, pdf, mature }] }]).
   To add a film, add it to its list in films.html. To add a shelf, add a section with a #list-KEY box and one entry in the ZevTheater call. */
window.ZevTheater = function (shelves) {
  var U = window.ZevUI || { sound: {}, wake: function () {}, calm: true }, S = function (n, a) { var f = (window.ZevUI || U).sound[n]; if (f) f(a); }, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function get(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } } function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var seen = {}; try { seen = JSON.parse(get('zev_watch', '{}')) || {}; } catch (e) {}
  var all = [], show = document.getElementById('show'), cur = null, bi = 0, cin = null, okMature = get('ps_ep_ok') === '1', marathon = false;
  document.documentElement.classList.add('js');
  show.innerHTML = '<div class="bk"></div><div class="bk"></div><canvas id="dust" aria-hidden="true"></canvas><div class="bill"><span class="k"></span><h2></h2><p class="m"></p><p class="d"></p><div class="acts"><button class="pl" id="tPlay" type="button" data-quiet></button><a class="pl g" id="tPdf" target="_blank" rel="noopener">Read the book (PDF)</a><button class="pl g" id="tAll" type="button" data-quiet>Play everything</button></div></div>';
  var q = function (s) { return show.querySelector(s); }, bks = show.querySelectorAll('.bk');
  shelves.forEach(function (sh) {
    var box = document.getElementById('list-' + sh.key); if (!box) return; box.className = 'reel'; box.closest('section').classList.add('shelf');
    sh.items.forEach(function (it, i) {
      it.shelf = sh; it.i = i; all.push(it); var b = document.createElement('button'); b.type = 'button'; b.className = 'tk' + (it.src ? '' : ' lk'); b.setAttribute('data-quiet', ''); b.style.setProperty('--a', sh.a); b.style.setProperty('--b', sh.b);
      b.innerHTML = '<span class="f"><img alt="" loading="lazy"></span><b></b><small></small>'; b.querySelector('img').src = it.poster; b.querySelector('b').textContent = it.name; b.querySelector('small').textContent = it.sub; it.el = b; box.appendChild(b);
      b.addEventListener('click', function () { if (cur === it) return play(it); pick(it, true); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); });
    });
  });
  function mins(s) { return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }
  function at(it) { var w = seen[it.src]; return w && !w.done && w.t > 15 ? w.t : 0; }
  function marks() { all.forEach(function (it) { var w = seen[it.src], f = it.el.querySelector('.f'); f.querySelectorAll('.p,.w').forEach(function (x) { x.remove(); }); if (!it.src || !w) return; if (w.done) f.insertAdjacentHTML('beforeend', '<span class="w">✓ WATCHED</span>'); else if (w.d) f.insertAdjacentHTML('beforeend', '<span class="p" style="width:' + Math.min(100, w.t / w.d * 100) + '%"></span>'); }); }
  function pick(it, loud) {
    cur = it; show.style.setProperty('--a', it.shelf.a); show.style.setProperty('--b', it.shelf.b); bks[bi].classList.remove('on'); bi = 1 - bi; bks[bi].style.backgroundImage = 'url("' + it.poster + '")'; bks[bi].classList.add('on');
    q('.k').textContent = it.shelf.title.toUpperCase(); q('h2').textContent = it.name.replace(/^Episode (\d+): /, 'Ep. $1: '); q('.m').textContent = it.sub; q('.d').textContent = it.about;
    var p = q('#tPlay'), t = at(it); p.textContent = !it.src ? '🔒 ' + it.sub : t ? '▶ RESUME FROM ' + mins(t) : '▶ PLAY'; p.classList.toggle('no', !it.src); var pdf = q('#tPdf'); pdf.style.display = it.pdf ? '' : 'none'; if (it.pdf) pdf.href = it.pdf;
    all.forEach(function (x) { x.el.setAttribute('aria-current', String(x === it)); }); show.classList.remove('go'); void show.offsetWidth; show.classList.add('go'); if (loud) { U.wake(); S('pick', it.shelf.note); }
  }
  function next(it) { var a = marathon ? all.filter(function (x) { return x.src; }) : it.shelf.items.filter(function (x) { return x.src; }), i = a.indexOf(it); return a[i + 1] || null; }
  function play(it) {
    if (!it.src) { S('no'); var b = q('#tPlay'); b.animate && !calm && b.animate([{ transform: 'translateX(-9px)' }, { transform: 'translateX(9px)' }, { transform: 'none' }], { duration: 110, iterations: 3 }); return; }
    var fresh = !cin; if (fresh) { cin = document.createElement('div'); cin.id = 'cin'; cin.setAttribute('role', 'dialog'); cin.setAttribute('aria-modal', 'true'); cin.innerHTML = '<div class="sc"><video controls playsinline preload="auto"></video></div><div class="cu l"></div><div class="cu r"></div><div class="t"></div><button class="x" type="button" data-quiet aria-label="Close the theater">✕</button>'; document.body.appendChild(cin); document.documentElement.style.overflow = 'hidden'; wire(cin); S('curtain'); cin.querySelector('.x').focus({ preventScroll: true }); setTimeout(function () { if (cin) cin.classList.add('op'); }, 60); }
    clear(); if (cur !== it) pick(it); cin.style.setProperty('--a', it.shelf.a); cin.style.setProperty('--b', it.shelf.b); cin.setAttribute('aria-label', it.shelf.title + ': ' + it.name); cin.querySelector('.t').textContent = it.shelf.title + ' • ' + it.name; var v = cin.querySelector('video'); v.poster = it.poster; v.src = it.src; v.dataset.key = it.src; v.setAttribute('aria-label', it.name);
    var from = at(it); if (from) v.addEventListener('loadedmetadata', function () { try { v.currentTime = from; } catch (e) {} }, { once: true });
    var go = function () { var r = v.play(); if (r) r.catch(function () {}); wake2(); if (window.zevTrack) zevTrack('video_play', { video: it.name }); };
    if (it.mature && !okMature) { var m = mid('<h3>MATURE CONTENT</h3><p>Language, smoking and cartoon violence. For viewers 18 and up.</p><div><button class="pl" type="button">I UNDERSTAND, PLAY</button><button class="pl g" type="button">Not now</button></div>'), bs = m.querySelectorAll('button'); bs[0].onclick = function () { okMature = true; put('ps_ep_ok', '1'); m.remove(); go(); }; bs[1].onclick = shut; bs[0].focus({ preventScroll: true }); } else go();
  }
  function mid(h) { clear(); var m = document.createElement('div'); m.className = 'mid'; m.innerHTML = h; cin.appendChild(m); return m; }
  var cd = null; function clear() { clearInterval(cd); if (cin) cin.querySelectorAll('.mid').forEach(function (m) { m.remove(); }); }
  var idleT; function wake2() { if (!cin) return; cin.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(function () { if (cin && !cin.querySelector('video').paused) cin.classList.add('idle'); }, 2800); }
  function wire(c) {
    var v = c.querySelector('video'), last = 0; c.querySelector('.x').onclick = shut; ['pointermove', 'pointerdown', 'keydown'].forEach(function (t) { c.addEventListener(t, wake2); }); v.addEventListener('pause', wake2);
    v.addEventListener('timeupdate', function () { if (Math.abs(v.currentTime - last) < 4 || !v.duration) return; last = v.currentTime; seen[v.dataset.key] = { t: v.currentTime, d: v.duration, done: v.duration - v.currentTime < 12 }; put('zev_watch', JSON.stringify(seen)); });
    v.addEventListener('ended', function () { seen[v.dataset.key] = { t: v.duration, d: v.duration, done: true }; put('zev_watch', JSON.stringify(seen)); marks(); var n = next(cur); if (document.fullscreenElement && n) return play(n);
      if (!n) { var e = mid('<h3>THE END</h3><p>Thanks for watching.</p><div><button class="pl" type="button">Back to the lobby</button></div>'); e.querySelector('button').onclick = shut; return; }
      var s = 6, m = mid('<h3>UP NEXT</h3><p></p><div><button class="pl" type="button"></button><button class="pl g" type="button">Stop here</button></div>'), b = m.querySelectorAll('button'); m.querySelector('p').textContent = n.shelf.title + ': ' + n.name; var say = function () { b[0].textContent = '▶ PLAY (' + s + ')'; }; say(); b[0].onclick = function () { play(n); }; b[1].onclick = shut; cd = setInterval(function () { if (--s <= 0) play(n); else say(); }, 1000); });
    v.addEventListener('error', function () { if (v.getAttribute('src')) { var m = mid('<h3>COULDN\'T PLAY</h3><p>Check your connection and try again.</p><div><button class="pl" type="button">Try again</button></div>'); m.querySelector('button').onclick = function () { play(cur); }; } });
  }
  function shut() { if (!cin) return; var c = cin, v = c.querySelector('video'); if (v.currentTime > 15 && v.duration && !v.ended) { seen[v.dataset.key] = { t: v.currentTime, d: v.duration, done: v.duration - v.currentTime < 12 }; put('zev_watch', JSON.stringify(seen)); } clear(); cin = null; marathon = false; v.pause(); S('close'); c.classList.remove('op', 'idle'); c.removeAttribute('role'); document.documentElement.style.overflow = ''; setTimeout(function () { v.removeAttribute('src'); v.load(); c.remove(); }, calm ? 0 : 1250); marks(); pick(cur); q('#tPlay').focus({ preventScroll: true }); }
  q('#tPlay').onclick = function () { marathon = false; play(cur); }; q('#tAll').onclick = function () { marathon = true; play(all.filter(function (x) { return x.src; })[0]); };
  addEventListener('keydown', function (e) {
    if (cin) { if (e.key === 'Escape') shut(); else if (e.key === 'Tab') { var f = [].slice.call(cin.querySelectorAll('button,video')), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } return; }
    if (document.querySelector('[role=dialog]') || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || scrollY > innerHeight * 0.6 && !document.activeElement.classList.contains('tk')) return; e.preventDefault(); var i = all.indexOf(cur) + (e.key === 'ArrowRight' ? 1 : -1), n = all[(i + all.length) % all.length], foc = document.activeElement.classList.contains('tk'); pick(n, true); n.el.scrollIntoView({ inline: 'center', block: 'nearest' }); if (foc) n.el.focus({ preventScroll: true });
  });
  /* floating dust in the projector light */
  if (!calm) { var cv = q('#dust'), c = cv.getContext('2d'), W, H, P = [], size = function () { W = cv.width = show.clientWidth; H = cv.height = show.clientHeight; }; size(); addEventListener('resize', size); for (var i = 0; i < 46; i++) P.push([Math.random(), Math.random(), Math.random()]); var pv = 0;
    (function f(t) { requestAnimationFrame(f); var dt = Math.min(0.05, (t - pv) / 1000) || 0; pv = t; if (document.hidden || cin || scrollY > show.offsetHeight) return; c.clearRect(0, 0, W, H); var g = c.createLinearGradient(W, 0, W * 0.2, H); g.addColorStop(0, 'rgba(255,240,200,.16)'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(W, -10); c.lineTo(W * 0.25, H * 0.35); c.lineTo(W * 0.35, H); c.closePath(); c.fill(); c.fillStyle = '#ffe9b8'; P.forEach(function (p) { p[1] -= dt * (0.012 + p[2] * 0.03); p[0] += Math.sin(t / 1500 + p[2] * 20) * dt * 0.012; if (p[1] < 0) p[1] = 1; c.globalAlpha = 0.15 + 0.5 * p[2] * Math.abs(Math.sin(t / 1400 + p[2] * 30)); c.beginPath(); c.arc(p[0] * W, p[1] * H, 0.8 + p[2] * 1.8, 0, 7); c.fill(); }); c.globalAlpha = 1; })(0); }
  marks(); var rs = all.filter(function (x) { return at(x); }), eps = shelves[0].items.filter(function (x) { return x.src; }); pick(rs[rs.length - 1] || eps[eps.length - 1] || all[0]);
};
