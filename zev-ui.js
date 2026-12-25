/* ZEV site menu + interface sounds, one file for every page.
   <script src="/zev-ui.js?v=1" defer></script>                  menu only (business pages: no sounds)
   <script src="/zev-ui.js?v=1" data-mode="loud" defer></script>  menu, sound button, hover/click sounds (films, Perci, coins)
   Change the links in MENU below and every page updates. Sounds share one on/off switch with the games page. */
(function () {
  if (window.ZevUI) return;
  var me = document.currentScript, loud = !!(me && me.dataset.mode === 'loud');
  var MENU = [
    ['WATCH', '#ff4d6d', [['Short Films', '/films.html', 'Every episode and read-along'], ['Perci Shorti', '/perci.html', 'Enter Building 8']]],
    ['PLAY', '#5ce8b8', [['Games', '/games/', 'Free in your browser'], ['Zev Coins', '/coins/', 'One balance for every game']]],
    ['WORK WITH US', '#ffd21f', [['Social plans', '/#services', 'From $150 a month'], ['Order a design', '/#design', 'Flyers from $25'], ['Our work', '/#samples', 'Real videos and branding'], ['Get 3 free posts', '/#contact', 'No obligation']]],
    ['MORE', '#c9a7ff', [['Home', '/'], ['How it works', '/#how'], ['Blog', '/blog.html'], ['Weekly newsletter', '/newsletter/'], ['My account', '/perci-game/account.html']]]
  ];
  var calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } } function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- sounds, made in the browser ---------- */
  var on = get('zev_ui_sound') !== '0', AC = null, out, noise;
  function wake() { if (!loud || !on) return null; if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); var l = AC.createDynamicsCompressor(); out = AC.createGain(); out.gain.value = 0.45; out.connect(l); l.connect(AC.destination); noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (AC.state === 'suspended') AC.resume(); return AC; }
  function ok() { return loud && on && AC && AC.state !== 'closed'; }
  function tone(f, f2, at, len, type, v) { if (!ok()) return; var t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.03); }
  function air(f, f2, at, len, v, q) { if (!ok()) return; var t = AC.currentTime + at, s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q || 1; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b); b.connect(g); g.connect(out); s.start(t); s.stop(t + len + 0.03); }
  var S = {
    hover: function () { if (AC && AC.state === 'running') tone(1250, 1500, 0, 0.045, 'triangle', 0.08); },
    click: function () { tone(520, 780, 0, 0.09, 'triangle', 0.22); tone(1040, 1300, 0.04, 0.08, 'sine', 0.1); },
    pick: function (r) { r = r || 131; air(300, 2600, 0, 0.24, 0.3); tone(95, 42, 0.03, 0.3, 'sine', 0.75); [1, 1.5, 2].forEach(function (m, i) { tone(r * 2 * m, r * 2 * m, 0.07 + i * 0.05, 0.45, 'triangle', 0.15); }); },
    open: function () { air(200, 3200, 0, 0.3, 0.28); tone(196, 392, 0, 0.22, 'triangle', 0.12); }, close: function () { air(2600, 220, 0, 0.24, 0.24); },
    curtain: function () { air(240, 1500, 0, 0.9, 0.5, 0.6); tone(65, 65, 0.1, 1.2, 'sine', 0.6); [262, 330, 392, 523].forEach(function (f, i) { tone(f, f, 0.45 + i * 0.09, 0.8, 'triangle', 0.13); }); },
    no: function () { tone(150, 95, 0, 0.16, 'square', 0.12); tone(130, 80, 0.17, 0.22, 'square', 0.12); },
    coin: function () { tone(988, 988, 0, 0.08, 'square', 0.1); tone(1319, 1319, 0.08, 0.42, 'square', 0.1); tone(2637, 2637, 0.08, 0.3, 'sine', 0.06); },
    knock: function () { tone(150, 60, 0, 0.13, 'sine', 1); air(900, 250, 0, 0.09, 0.8, 0.8); },
    dread: function () { tone(58, 41, 0, 2.2, 'sawtooth', 0.22); tone(61, 43, 0, 2.2, 'sawtooth', 0.2); air(120, 700, 0.2, 1.8, 0.3, 3); tone(1180, 1110, 0.7, 1.2, 'sine', 0.05); }
  };
  if (loud) {
    ['pointerdown', 'keydown', 'touchend'].forEach(function (t) { addEventListener(t, wake, { passive: true, capture: true }); });
    var HOT = 'a.btn,button,.zm a,[data-sfx]';
    document.addEventListener('pointerover', function (e) { if (e.pointerType !== 'mouse' || !e.target.closest) return; var b = e.target.closest(HOT); if (b && !(e.relatedTarget && b.contains(e.relatedTarget))) S.hover(); });
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest(HOT); if (b && !b.hasAttribute('data-quiet')) { wake(); (S[b.dataset.sfx] || S.click)(); } });
  }

  /* ---------- menu ---------- */
  var st = document.createElement('style'); st.textContent =
    '.zmb,.zsb{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:44px;min-height:44px;padding:0 14px;border-radius:999px;border:3px solid #141217;background:#ffd21f;color:#141217;font:800 15px Outfit,Poppins,system-ui,sans-serif;cursor:pointer;position:relative;width:auto!important;margin:0;box-shadow:none;transform:none!important;letter-spacing:0;text-transform:none}.zmb:hover{filter:brightness(1.07)}.zmb:focus-visible,.zsb:focus-visible,.zm a:focus-visible,.zm button:focus-visible{outline:3px solid #38e8ff;outline-offset:3px}' +
    '.zmb i{display:block;width:18px;height:12px;border-top:3px solid;border-bottom:3px solid;position:relative}.zmb i::after{content:"";position:absolute;left:0;right:0;top:1.5px;height:3px;background:currentColor}.zsb{background:transparent;color:inherit;border:2px solid currentColor;padding:0;font-size:17px;opacity:.85}' +
    '.zmb.float{position:fixed;z-index:40;top:calc(12px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));box-shadow:0 6px 20px #0007}@media (max-width:560px){.zmb span{display:none}.zmb{padding:0 11px}header .zacct,.top .zacct{font-size:0!important;gap:0!important;padding:0 11px!important}header .zacct::before,.top .zacct::before{width:18px;height:18px}}' +
    '.zm{position:fixed;inset:0;z-index:80;overflow:auto;overscroll-behavior:contain;background:#0c0814;color:#fff;font-family:Outfit,Poppins,system-ui,sans-serif;clip-path:circle(0 at var(--x) var(--y));transition:clip-path .5s cubic-bezier(.7,0,.2,1)}.zm.on{clip-path:circle(150vmax at var(--x) var(--y))}' +
    '.zm::before{content:"";position:fixed;inset:-20%;background:radial-gradient(38% 46% at 18% 22%,#6a24c4aa,transparent 70%),radial-gradient(34% 44% at 84% 78%,#e0219a77,transparent 70%),radial-gradient(30% 34% at 78% 12%,#e4232b55,transparent 70%);animation:zmd 14s ease-in-out infinite alternate;pointer-events:none}@keyframes zmd{to{transform:translate(4%,-3%) rotate(8deg)}}' +
    '.zmi{position:relative;max-width:1180px;min-height:100%;margin:0 auto;padding:calc(16px + env(safe-area-inset-top)) max(5vw,18px) calc(36px + env(safe-area-inset-bottom));box-sizing:border-box}.zmt{display:flex;align-items:center;gap:12px;margin-bottom:clamp(14px,4vh,44px)}.zmt img{height:46px;width:auto}.zmt .zsb{margin-left:auto}.zmt .zmb{min-width:48px}' +
    '.zmg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:30px}.zmg h2{font:800 13px Outfit,Poppins,sans-serif;letter-spacing:.2em;color:var(--c);margin:0 0 8px;padding:0 0 8px;border-bottom:2px solid var(--c);text-shadow:none;transform:none}.zmg a{display:block;padding:9px 0;color:#fff;text-decoration:none;transition:transform .18s,color .18s}.zmg a b{display:block;font:400 clamp(24px,2.5vw,34px)/1.08 "Luckiest Guy",Anton,Impact,sans-serif;letter-spacing:.01em}.zmg a small{color:#bfb3d0;font-size:14px}.zmg a:hover,.zmg a[aria-current]{color:var(--c);transform:translateX(8px)}.zmg section:last-child a b{font-size:21px}' +
    '.zm.on .zmg a,.zm.on .zmg h2{animation:zmu .42s calc(var(--i)*26ms + .1s) cubic-bezier(.2,1.3,.4,1) backwards}@keyframes zmu{from{opacity:0;transform:translateY(24px)}}' +
    '@media (max-width:860px){.zmg{grid-template-columns:1fr 1fr;gap:22px 20px}.zmg a{padding:7px 0}.zmg a small{font-size:12.5px;display:block;line-height:1.3}.zmg a b{font-size:23px}}@media (prefers-reduced-motion:reduce){.zm,.zm *,.zm::before{animation:none!important;transition:none!important}}'; document.head.appendChild(st);
  var pane = null, btn;
  function soundBtn() { var b = document.createElement('button'); b.type = 'button'; b.className = 'zsb'; b.setAttribute('data-quiet', ''); b.setAttribute('aria-label', 'Sound effects'); function p() { b.textContent = on ? '🔊' : '🔇'; b.setAttribute('aria-pressed', String(on)); } b.addEventListener('click', function () { on = !on; put('zev_ui_sound', on ? '1' : '0'); document.querySelectorAll('.zsb').forEach(function (x) { x.textContent = on ? '🔊' : '🔇'; x.setAttribute('aria-pressed', String(on)); }); if (on) { wake(); setTimeout(S.click, 50); } }); p(); return b; }
  function open() {
    if (pane) return; var n = 0, here = location.pathname.replace(/\.html$/, '').replace(/\/$/, ''), r = btn.getBoundingClientRect(); pane = document.createElement('div'); pane.className = 'zm'; pane.setAttribute('role', 'dialog'); pane.setAttribute('aria-modal', 'true'); pane.setAttribute('aria-label', 'Site menu');
    pane.style.setProperty('--x', r.left + r.width / 2 + 'px'); pane.style.setProperty('--y', r.top + r.height / 2 + 'px');
    pane.innerHTML = '<div class="zmi"><div class="zmt"><a href="/"><img src="/logo.png" alt="Zev DOD home"></a><button class="zmb" type="button" data-quiet aria-label="Close menu">✕</button></div><nav class="zmg" aria-label="Site">' + MENU.map(function (s) { return '<section style="--c:' + s[1] + '"><h2 style="--i:' + n++ + '">' + s[0] + '</h2>' + s[2].map(function (l) { var cur = l[1].indexOf('#') < 0 && l[1].replace(/\.html$/, '').replace(/\/$/, '') === here; return '<a style="--i:' + n++ + '" href="' + l[1] + '"' + (cur ? ' aria-current="page"' : '') + '><b>' + l[0] + '</b>' + (l[2] ? '<small>' + l[2] + '</small>' : '') + '</a>'; }).join('') + '</section>'; }).join('') + '</nav></div>';
    var x = pane.querySelector('.zmb'); if (loud) x.before(soundBtn()); else x.style.marginLeft = 'auto'; document.body.appendChild(pane); document.documentElement.style.overflow = 'hidden'; void pane.offsetWidth; pane.classList.add('on'); btn.setAttribute('aria-expanded', 'true'); S.open(); x.focus({ preventScroll: true });
    x.addEventListener('click', close); pane.addEventListener('click', function (e) { if (e.target.closest('nav a')) close(); }); pane.addEventListener('keydown', function (e) { if (e.key !== 'Tab') return; var f = pane.querySelectorAll('a,button'), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } });
  }
  function close() { if (!pane) return; var p = pane; pane = null; p.classList.remove('on'); p.removeAttribute('role'); document.documentElement.style.overflow = ''; btn.setAttribute('aria-expanded', 'false'); S.close(); btn.focus({ preventScroll: true }); setTimeout(function () { p.remove(); }, calm ? 0 : 480); }
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && pane) close(); });
  function start() {
    btn = document.createElement('button'); btn.type = 'button'; btn.className = 'zmb'; btn.setAttribute('data-quiet', ''); btn.setAttribute('aria-label', 'Open site menu'); btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false'); btn.innerHTML = '<i></i><span>MENU</span>'; btn.addEventListener('click', open);
    var h = document.querySelector('header .nav,.sh .in,body>.top,main>.top') || (me && me.dataset.bar === 'header' ? document.querySelector('header') : null);
    if (h) { if (loud && !document.getElementById('snd')) h.appendChild(soundBtn()); h.appendChild(btn); } else { btn.classList.add('float'); document.body.appendChild(btn); }
    /* anything marked data-rise slides in as you reach it */
    var up = document.querySelectorAll('[data-rise]'); if (!calm && up.length && 'IntersectionObserver' in window) { var s2 = document.createElement('style'); s2.textContent = '[data-rise]{opacity:0;transform:translateY(32px)}[data-rise].up{opacity:1;transform:none;transition:opacity .6s,transform .6s cubic-bezier(.2,1.1,.4,1)}'; document.head.appendChild(s2); var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('up'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -7% 0px' }); up.forEach(function (x) { io.observe(x); }); }
  }
  window.ZevUI = { sound: S, wake: wake, calm: calm, get on() { return on; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
