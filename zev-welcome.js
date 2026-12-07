/* ZEV welcome bonus: offers new visitors an account. Email pays 500 ZEV Coins; a Facebook, Instagram or Threads name pays 300 and a Perci shout-out.
   The Facebook button becomes real Facebook login by itself once Facebook is switched on in Supabase (Authentication > Sign In / Providers).
   The server pays the coins (perci-game/payments/welcome-bonus.sql); nothing here can add any.
   <script src="/zev-welcome.js" defer></script>            full reveal, once, for new visitors
   <script ... data-mode="bar"></script>                    small coin button only; tapping it opens the reveal
   <script ... data-mode="quiet"></script>                  no offer; only pays a bonus that is due
   Look at it any time: add ?welcome=preview, ?welcome=party or ?welcome=shout to a page address. */
(function () {
  'use strict';
  if (window.ZevWelcome) return;
  var URL_ = 'https://gfxtobocpqagikouxqmp.supabase.co', KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev'; // publishable key (public by design)
  var BACK = 'https://zevsocialconnect.com/perci-game/account.html', AGAIN_DAYS = 7;
  var me = document.currentScript, mode = (me && me.dataset.mode) || 'full';
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function auth() {
    var s; try { s = JSON.parse(get('ps_auth') || 'null'); } catch (e) { return null; }
    if (s && !s.email) try { var c = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); if (c.email && !c.is_anonymous) s.email = c.email; } catch (e) {}   // the sign-in itself knows who this is
    return s;
  }
  function save(j, old) {   // same shape the games read
    var s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || (Date.now() / 1000 + (j.expires_in || 3600)), user: j.user && j.user.id, email: (j.user && j.user.email) || (old && old.email) || '' };
    put('ps_auth', JSON.stringify(s)); return s;
  }
  function api(path, method, body, token) {
    return fetch(URL_ + path, { method: method, headers: { apikey: KEY, Authorization: 'Bearer ' + (token || KEY), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j || {} }; }); }, function () { return { ok: false, status: 0, j: {} }; });
  }
  function session() {
    var s = auth(); if (!s) return Promise.resolve(null);
    if (s.expires_at > Date.now() / 1000 + 60) return Promise.resolve(s);
    return api('/auth/v1/token?grant_type=refresh_token', 'POST', { refresh_token: s.refresh_token }).then(function (r) { return r.ok ? save(r.j, s) : null; });
  }
  function track(n) { if (window.zevTrack) window.zevTrack(n); }

  /* ---------- look ---------- */
  var CSS = `
:host{all:initial}*{box-sizing:border-box}
dialog{border:0;padding:0;margin:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:#141217;color:#fff;font:16px/1.4 Outfit,system-ui,sans-serif;overflow:hidden auto;overscroll-behavior:contain}
dialog::backdrop{background:#141217}
.wall{position:fixed;inset:0;overflow:hidden;pointer-events:none;background:radial-gradient(60% 50% at 85% 8%,#e0219a 0,transparent 70%),radial-gradient(70% 55% at 5% 70%,#5b1fa8 0,transparent 72%),radial-gradient(60% 40% at 90% 95%,#e4232b99 0,transparent 70%),#141217}
.rays{position:absolute;left:50%;top:190px;width:240vmax;height:240vmax;margin:-120vmax;background:repeating-conic-gradient(#ffd21f2e 0 7deg,transparent 7deg 18deg);-webkit-mask:radial-gradient(circle,#000 0,transparent 46%);mask:radial-gradient(circle,#000 0,transparent 46%);animation:turn 70s linear infinite}
.dots{position:absolute;inset:0;background:radial-gradient(#0007 28%,transparent 30%) 0 0/9px 9px;-webkit-mask:linear-gradient(200deg,#000,transparent 55%);mask:linear-gradient(200deg,#000,transparent 55%)}
.hero{position:relative;width:310px;max-width:100%;height:176px;margin:0 auto}.splat{position:absolute;width:520px;height:520px;left:50%;top:-112px;margin-left:-262px;z-index:-1;pointer-events:none;animation:throw .5s cubic-bezier(.15,1.4,.4,1) both}
.logo{position:absolute;left:0;top:4px;width:86%;filter:drop-shadow(0 8px 10px #000b);animation:slam .55s .12s cubic-bezier(.2,1.5,.4,1) both}
canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}
.box{position:relative;z-index:2;isolation:isolate;max-width:430px;min-height:100%;margin:0 auto;padding:calc(14px + env(safe-area-inset-top)) 20px calc(20px + env(safe-area-inset-bottom));text-align:center;display:flex;flex-direction:column;justify-content:center}
.x{position:absolute;right:12px;top:calc(10px + env(safe-area-inset-top));width:44px;height:44px;border-radius:50%;border:3px solid #141217;background:#fff;color:#141217;font:800 22px/1 Outfit,sans-serif;cursor:pointer;z-index:4}
.coin{all:unset;cursor:pointer;position:absolute;right:-6px;bottom:-6px;width:112px;height:112px;perspective:700px;filter:drop-shadow(0 12px 10px #000a);animation:slam .6s .45s cubic-bezier(.2,1.5,.4,1) both}
.spin{position:relative;display:block;width:100%;height:100%;transform-style:preserve-3d;animation:rock 3.2s ease-in-out infinite alternate}
.coin.fast .spin{animation:flip .5s linear infinite}
.spin i{position:absolute;inset:0;border-radius:50%;background:#b87900}
.spin .f{background:radial-gradient(circle at 34% 26%,#fff8c9 0,#ffe45c 22%,#ffd21f 48%,#e39a00 100%);border:6px solid #f4b400;box-shadow:inset 0 0 0 4px #fff3a6,inset 0 0 0 7px #c98500;display:grid;place-items:center;font:400 64px/1 "Luckiest Guy",Impact,sans-serif;color:#e4232b;-webkit-text-stroke:5px #141217;paint-order:stroke fill;padding-top:10px;backface-visibility:hidden;font-style:normal}
h2{margin:0;font-weight:400}
.n{display:block;font:400 118px/.86 "Luckiest Guy",Impact,sans-serif;color:#ffd21f;-webkit-text-stroke:10px #141217;paint-order:stroke fill;text-shadow:5px 6px 0 #e0219a,9px 11px 0 #5b1fa8;transform:rotate(-4deg);margin-top:14px;animation:slam .6s .6s cubic-bezier(.2,1.5,.4,1) both;font-variant-numeric:tabular-nums}
.tag{display:inline-block;position:relative;font:400 31px/1 "Luckiest Guy",Impact,sans-serif;color:#fff;background:#e4232b;border:4px solid #141217;padding:12px 18px 6px;margin-top:2px;transform:rotate(-2deg);clip-path:polygon(0 8%,3% 0,97% 4%,100% 14%,98.5% 92%,94% 100%,4% 96%,1% 86%);animation:swipe .45s .95s cubic-bezier(.2,.9,.3,1) both;overflow:hidden}
.tag::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 40%,#fff9 50%,transparent 60%);transform:translateX(-110%);animation:shine 4s 1.6s ease-in-out infinite}
.sub{margin:14px auto 12px;max-width:32ch;font-size:17px;font-weight:600;text-wrap:balance}
form{text-align:left}
[hidden]{display:none!important}
label{display:block;font-weight:800;font-size:14px;margin:0 0 9px}
input:not([type=checkbox]){display:block;width:100%;min-height:50px;margin-top:4px;padding:0 14px;border-radius:14px;border:3px solid #141217;background:#fff;color:#141217;font:600 17px Outfit,sans-serif}
.age{display:flex;gap:10px;align-items:center;font-weight:600;min-height:44px;margin:0}.age input{width:24px;height:24px;accent-color:#e0219a;flex:none}
.go{display:block;width:100%;min-height:62px;border-radius:18px;border:4px solid #141217;background:#ffd21f;color:#141217;font:400 25px/1 "Luckiest Guy",Impact,sans-serif;padding:8px 10px 2px;cursor:pointer;box-shadow:0 7px 0 #e0219a;transition:transform .1s,box-shadow .1s;text-decoration:none;text-align:center}
a.go{display:grid;place-items:center}
.go:active{transform:translateY(6px);box-shadow:0 1px 0 #e0219a}.go:disabled{opacity:.6}
.alt{background:#fff;box-shadow:0 7px 0 #5b1fa8;margin-top:18px}
.pick{display:flex;align-items:center;gap:12px;width:100%;min-height:70px;margin-top:12px;padding:8px 16px;border-radius:18px;border:4px solid #141217;color:#fff;font:700 15px/1.25 Outfit,sans-serif;text-align:left;cursor:pointer;box-shadow:0 6px 0 #0008;transition:transform .1s,box-shadow .1s}
.pick:active{transform:translateY(5px);box-shadow:0 1px 0 #0008}.pick strong{display:block;font:400 22px/1.1 "Luckiest Guy",Impact,sans-serif;padding-top:4px}.pick svg{width:36px;height:36px;flex:none}.pick[hidden]{display:none}
.pick.em{background:#ffd21f;color:#141217;box-shadow:0 6px 0 #e0219a}.pick.fb{background:#1460d2}.pick.ig{background:linear-gradient(100deg,#5b1fa8,#b5127c 55%,#c01f2c)}
.pick.th{background:#141217;border-color:#fff}.or{font:400 20px/1.1 "Luckiest Guy",Impact,sans-serif;margin:20px 0 0;text-align:center}.trio{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.trio .pick{flex-direction:column;justify-content:center;gap:5px;padding:10px 2px 8px;min-height:84px;font-size:15px}
.say{position:relative;background:#fff;color:#141217;border:4px solid #141217;border-radius:22px;padding:14px 16px;font:400 23px/1.12 "Luckiest Guy",Impact,sans-serif;text-align:center;text-wrap:balance;margin:0 0 20px}.say::after{content:"";position:absolute;left:50%;bottom:-19px;margin-left:-14px;border:14px solid transparent;border-top:18px solid #fff;border-bottom:0}
.perci{display:block;height:170px;margin:0 auto -6px;filter:drop-shadow(0 0 0 #fff) drop-shadow(0 10px 12px #000b);animation:slam .6s cubic-bezier(.2,1.5,.4,1) both}
.row{display:flex;justify-content:space-between;gap:10px;margin-top:14px}
.lnk{all:unset;cursor:pointer;color:#fff;font:700 15px Outfit,sans-serif;text-decoration:underline;text-underline-offset:3px;min-height:44px;display:inline-flex;align-items:center}
.fine{font-size:13px;color:#e6dcf0;margin:4px 0 0;text-align:center}.fine a{color:#fff}
.msg{font-weight:700;margin:0 0 10px;padding:10px 12px;border-radius:12px;background:#fff;color:#b3121a}.msg:empty{display:none}
.big{font:400 40px/1.02 "Luckiest Guy",Impact,sans-serif;margin:20px 0 6px;-webkit-text-stroke:7px #141217;paint-order:stroke fill;text-shadow:4px 5px 0 #e0219a;text-wrap:balance}
:focus-visible{outline:4px solid #fff;outline-offset:3px}
.fab{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:calc(14px + env(safe-area-inset-bottom));z-index:40;display:flex;align-items:center;gap:8px;min-height:56px;padding:4px 18px 4px 6px;border-radius:999px;border:3px solid #141217;background:#ffd21f;color:#141217;font:400 18px/1 "Luckiest Guy",Impact,sans-serif;cursor:pointer;box-shadow:4px 4px 0 #e0219a;animation:slam .6s cubic-bezier(.2,1.5,.4,1) both}
.fab b{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-weight:400;font-size:26px;padding-top:4px;color:#e4232b;background:radial-gradient(circle at 34% 26%,#fff8c9,#ffd21f 55%,#e39a00);border:3px solid #141217}
.fab span{padding-top:4px}
@media(max-height:760px){.hero{height:128px;width:230px}.splat{width:400px;height:400px;margin-left:-201px;top:-88px}.coin{width:84px;height:84px}.spin .f{font-size:46px}.n{font-size:92px;margin-top:6px}.tag{font-size:26px}.sub{margin:8px auto;font-size:16px}}
@keyframes turn{to{transform:rotate(1turn)}}@keyframes rock{from{transform:rotateY(-38deg) rotateZ(-5deg)}to{transform:rotateY(38deg) rotateZ(5deg)}}@keyframes throw{from{transform:scale(.1) rotate(-50deg);opacity:0}}@keyframes flip{to{transform:rotateY(1turn)}}
@keyframes slam{from{transform:scale(2.6) rotate(14deg);opacity:0}}@keyframes swipe{from{transform:rotate(-2deg) scaleX(0)}}@keyframes shine{0%,70%{transform:translateX(-110%)}100%{transform:translateX(110%)}}
@media(prefers-reduced-motion:reduce){*,*::after{animation:none!important;transition:none!important}}`;
  // spray paint thrown on the wall: same seed every time, so it always looks designed
  var SPLAT = (function () {
    var seed = 11, R = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, out = '', C = ['#e4232b', '#ffd21f', '#e0219a', '#8b3df0'];
    function blob(x, y, r, c, o) { var d = '', n = 26; for (var k = 0; k <= n; k++) { var a = k / n * 6.2832, q = r * (k % 2 ? .62 + R() * .2 : .9 + R() * .55); if (k === n) { d += 'Z'; break; } d += (k ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); } out += '<path d="' + d + '" fill="' + c + '" stroke="' + c + '" stroke-width="' + (r * .32).toFixed(1) + '" stroke-linejoin="round" opacity="' + o + '"/>'; }
    blob(150, 150, 92, '#e4232b', .95); blob(420, 130, 84, '#ffd21f', .95); blob(400, 300, 96, '#e0219a', .95); blob(160, 310, 88, '#8b3df0', .95); blob(282, 220, 130, '#5b1fa8', 1);
    for (var m = 0; m < 70; m++) { var a = R() * 6.283, q = 150 + R() * 150; out += '<circle cx="' + (282 + Math.cos(a) * q).toFixed(0) + '" cy="' + (220 + Math.sin(a) * q * .8).toFixed(0) + '" r="' + (1.5 + R() * R() * 13).toFixed(1) + '" fill="' + C[m % 4] + '"/>'; }
    return '<svg class="splat" viewBox="0 0 560 560" aria-hidden="true">' + out + '</svg>';
  })();
  var COIN = '<div class="hero">' + SPLAT + '<img class="logo" src="/logo.png" alt="Zev Development Operations and Graphic Design"><button class="coin" type="button" aria-label="Spin the coin"><span class="spin">' + [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(function (z) { return '<i style="transform:translateZ(' + z + 'px)"></i>'; }).join('') + '<i class="f" style="transform:translateZ(6px)">Z</i><i class="f" style="transform:rotateY(180deg) translateZ(6px)">Z</i></span></button></div>';
  var HEAD = COIN + '<h2 id="zwT"><span class="n">500</span><span class="tag">Free Zev Coins</span></h2>';
  var FINE = '<p class="fine">One bonus per person, no cash value. <a href="/terms/" target="_blank">Terms</a> <a href="/privacy.html" target="_blank">Privacy</a></p>';
  var ENV = '<svg viewBox="0 0 36 36" aria-hidden="true"><rect x="3" y="7" width="30" height="22" rx="4" fill="#fff" stroke="#141217" stroke-width="3"/><path d="M4 10l14 11L32 10" fill="none" stroke="#141217" stroke-width="3"/></svg>';
  var FB = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="#fff"/><path fill="#1460d2" d="M20 33V21h4.4l.7-5H20v-3c0-1.5.7-2.7 2.8-2.7h2.5V6c-.5-.1-2-.2-3.600-.2-3.800 0-6.300 2.200-6.300 6.200v4H11v5h4.400v12z"/></svg>';
  var IG = '<svg viewBox="0 0 36 36" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="3.2"><rect x="4" y="4" width="28" height="28" rx="9"/><circle cx="18" cy="18" r="6.6"/></g><circle cx="25.6" cy="10.4" r="2.2" fill="#fff"/></svg>';
  var AT = '<svg viewBox="0 0 36 36" aria-hidden="true"><text x="18" y="28" text-anchor="middle" font-family="Outfit,Arial" font-weight="800" font-size="34" fill="#fff">@</text></svg>';
  var PICK = HEAD + '<p class="sub">Make a free account and spend them in the Perci Shorti games.</p><p class="msg" role="alert"></p>' +
    '<button class="pick em" type="button">' + ENV + '<span><strong>500 coins</strong>Sign up with email</span></button>' +
    '<p class="or" id="zwO">Or 300 coins + a Perci shout-out</p><div class="trio" role="group" aria-labelledby="zwO"><button class="pick fb" type="button">' + FB + 'Facebook</button><button class="pick ig" type="button">' + IG + 'Instagram</button><button class="pick th" type="button">' + AT + 'Threads</button></div>' +
    '<div class="row"><a class="lnk" href="/perci-game/account.html">I have an account</a><button class="lnk" id="later" type="button">Maybe later</button></div>' + FINE;
  var SOCIAL = { instagram: ['Instagram', '@yourname'], threads: ['Threads', '@yourname'], fbname: ['Facebook', 'Your name on Facebook'] };
  function FORM(kind) {
    var ig = SOCIAL[kind], n = ig ? 300 : 500;
    return HEAD.replace('>500<', '>' + n + '<').replace('Free Zev Coins', ig ? '+ Perci shout-out' : 'Free Zev Coins') + '<form novalidate style="margin-top:18px"><p class="msg" role="alert"></p>' +
      (ig ? '<label>' + ig[0] + ' name<input id="ig" autocomplete="off" ' + (kind === 'fbname' ? '' : 'autocapitalize="none" ') + 'spellcheck="false" maxlength="' + (kind === 'fbname' ? 60 : 31) + '" placeholder="' + ig[1] + '"></label>' : '') +
      '<label>Email<input id="em" type="email" autocomplete="email" inputmode="email" required></label><label>Password, 8 characters or more<input id="pw" type="password" autocomplete="new-password" minlength="8" required></label>' +
      '<label class="age"><input id="age" type="checkbox">I\'m 13 or older</label><label class="age"><input id="nw" type="checkbox"><span>Optional, 18+: email me weekly local events and deals</span></label><label id="nzl" hidden>ZIP code, so we know your area<input id="nz" inputmode="numeric" autocomplete="postal-code" maxlength="5"></label><button class="go" type="submit" style="margin-top:8px">Claim my ' + n + ' coins</button></form>' +
      '<div class="row"><button class="lnk" id="back" type="button">Back</button><button class="lnk" id="later" type="button">Maybe later</button></div><p class="fine">' + (ig ? "We never ask for your " + ig[0] + " password. This password is just for your Zev account. " : '') + 'Coins arrive when you confirm your email.</p>' + FINE;
  }

  var root = null, dlg, box, cv, fab, parts = [], raf = 0;
  function build() {
    if (root) return;
    if (!document.querySelector('link[data-zw]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.zw = 1; l.href = 'https://fonts.googleapis.com/css2?family=Luckiest+Guy&family=Outfit:wght@400;600;700;800&display=swap'; document.head.appendChild(l); }
    var host = document.createElement('div'); host.id = 'zev-welcome'; document.body.appendChild(host); root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + CSS + '</style><dialog aria-labelledby="zwT"><div class="wall"><div class="rays"></div><div class="dots"></div></div><canvas></canvas><button class="x" type="button" aria-label="Close">&times;</button><div class="box"></div></dialog><button class="fab" type="button" hidden style="display:none"><b>Z</b><span>500 free coins</span></button>';
    dlg = root.querySelector('dialog'); box = root.querySelector('.box'); cv = root.querySelector('canvas'); fab = root.querySelector('.fab');
    // games listen for keys and touches on the page: keep typing in here from steering them
    ['keydown', 'keyup', 'keypress', 'touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel'].forEach(function (t) { host.addEventListener(t, function (e) { e.stopPropagation(); }); });
    root.querySelector('.x').onclick = function () { dlg.close(); };
    dlg.addEventListener('close', function () { cancelAnimationFrame(raf); raf = 0; parts = []; put('zev_welcome_seen', Date.now()); showFab(); });
    fab.onclick = function () { track('welcome_open'); offer(); };
  }
  function guest() { var s = auth(); return !(s && s.email); }
  function showFab() { if (!root) return; var on = guest() && mode !== 'quiet' && !playing() && !get('zev_welcome_sent'); fab.style.display = on ? '' : 'none'; if (document.querySelector('.obar')) fab.style.bottom = '84px'; fab.hidden = !on; }
  function playing() { return mode === 'game'; }   // never float a button over game controls

  /* ---------- coins flying ---------- */
  function burst(n, x, y, power) {
    if (still) return;
    for (var i = 0; i < n && parts.length < 220; i++) { var a = Math.random() * 6.283, v = (0.35 + Math.random()) * power; parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * .55, r: 6 + Math.random() * 11, t: Math.random() * 6, s: .08 + Math.random() * .16, c: Math.random() < .62 ? 'coin' : ['#e0219a', '#e4232b', '#ffffff', '#8b3df0'][i % 4] }); }
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function frame() {
    var d = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, g = cv.getContext('2d');
    if (cv.width !== (W * d | 0) || cv.height !== (H * d | 0)) { cv.width = W * d; cv.height = H * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    parts = parts.filter(function (p) { return p.y < H + 40; });
    parts.forEach(function (p) {
      p.vy += .34; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.t += p.s; var k = Math.cos(p.t);
      g.save(); g.translate(p.x, p.y);
      if (p.c === 'coin') { g.scale(Math.max(.12, Math.abs(k)), 1); g.beginPath(); g.arc(0, 0, p.r, 0, 6.3); g.fillStyle = k > 0 ? '#ffd21f' : '#e39a00'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#141217'; g.stroke(); g.fillStyle = '#e4232b'; g.font = '400 ' + (p.r * 1.3 | 0) + 'px "Luckiest Guy",Impact'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 0, p.r * .12); }
      else { g.rotate(p.t); g.fillStyle = p.c; g.fillRect(-p.r * .5, -p.r * .25 * k, p.r, p.r * .5 * k); }
      g.restore();
    });
    raf = parts.length && dlg.open ? requestAnimationFrame(frame) : 0;
    if (!raf) g.clearRect(0, 0, W, H);
  }
  function at(el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function ding() { try { var A = window.AudioContext || window.webkitAudioContext, c = ding.c || (ding.c = new A()), t = c.currentTime; [988, 1319].forEach(function (f, i) { var o = c.createOscillator(), v = c.createGain(); o.type = 'square'; o.frequency.value = f; v.gain.setValueAtTime(.05, t + i * .08); v.gain.exponentialRampToValueAtTime(.0005, t + i * .08 + .3); o.connect(v).connect(c.destination); o.start(t + i * .08); o.stop(t + i * .08 + .3); }); } catch (e) {} }
  function count() { var el = box.querySelector('.n'); if (still || !el) return; var goal = +el.textContent || 500, t0 = performance.now() + 800; el.textContent = '0'; (function f(t) { var k = Math.max(0, Math.min(1, (t - t0) / 1100)); el.textContent = Math.round(goal * (1 - Math.pow(1 - k, 3))); if (k < 1 && el.isConnected) requestAnimationFrame(f); else el.textContent = goal; })(performance.now()); }
  function show(html, big) {
    build(); box.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
    var c = box.querySelector('.coin');
    if (c) { c.onclick = function () { c.classList.add('fast'); setTimeout(function () { c.classList.remove('fast'); }, 1400); ding(); var p = at(c); burst(26, p[0], p[1], 10); }; setTimeout(function () { if (!dlg.open || !c.isConnected) return; var p = at(c); burst(big ? 120 : 46, p[0], p[1], big ? 17 : 12); }, 900); }
    if (big) [1500, 2400].forEach(function (ms) { setTimeout(function () { if (dlg.open) burst(50, innerWidth * Math.random(), innerHeight * .3, 13); }, ms); });
    count(); dlg.focus();
  }

  /* ---------- the offer ---------- */
  var q = function (sel) { return box.querySelector(sel); };
  function close() { dlg.close(); }
  var fbOn = null;
  function facebookOn() { return fbOn || (fbOn = api('/auth/v1/settings', 'GET').then(function (r) { return !!(r.ok && r.j.external && r.j.external.facebook); })); }
  function offer() {
    show(PICK); track('welcome_shown');
    q('#later').onclick = close; q('.em').onclick = function () { form(''); }; q('.ig').onclick = function () { form('instagram'); }; q('.th').onclick = function () { form('threads'); };
    q('.fb').onclick = function () { facebookOn().then(function (on) { if (on) facebook(function (t) { if (q('.msg')) q('.msg').textContent = t; }); else form('fbname'); }); };
  }
  var warned = false;
  function facebook(say) {
    var to = encodeURIComponent(BACK);
    facebookOn().then(function (on) {
      if (!on) return say("Facebook sign-in isn't switched on yet.");
      return session().then(function (s) {
        var fresh = function () { track('facebook_start'); location.href = URL_ + '/auth/v1/authorize?provider=facebook&redirect_to=' + to; };
        if (!s || s.email || warned) return fresh();
        // a guest who already plays: attach Facebook to that account so nothing is lost
        return api('/auth/v1/user/identities/authorize?provider=facebook&skip_http_redirect=true&redirect_to=' + to, 'GET', null, s.access_token).then(function (r) {
          if (r.ok && /^https:\/\//.test(r.j.url || '')) { location.href = r.j.url; return; }
          warned = true; say("Coins you've earned as a guest on this device won't move to Facebook. Use email to keep them, or tap Facebook again to carry on.");
        });
      });
    });
  }
  function form(kind) {
    var ig = SOCIAL[kind];
    show(FORM(kind));
    var f = q('form'), m = q('.msg'), b = q('.go'), label = b.textContent;
    q('#nw').onchange = function () { q('#nzl').hidden = !q('#nw').checked; if (q('#nw').checked) q('#nz').focus(); };
    q('#later').onclick = close; q('#back').onclick = function () { offer(); };
    function no(t, el) { m.textContent = t; b.disabled = false; b.textContent = label; m.scrollIntoView({ block: 'nearest' }); if (el) el.focus(); }
    f.onsubmit = function (e) {
      e.preventDefault(); m.textContent = '';
      var email = q('#em').value.trim(), pw = q('#pw').value, handle = ig ? q('#ig').value.trim().replace(/^@/, '') : '';
      if (ig && (kind === 'fbname' ? handle.length < 2 : !/^[A-Za-z0-9._]{1,30}$/.test(handle))) return no('Enter your ' + ig[0] + ' name' + (kind === 'fbname' ? '.' : ', like @yourname.'), q('#ig'));
      if (!/^\S+@\S+\.\S+$/.test(email)) return no('Enter your email address.', q('#em'));
      if (pw.length < 8) return no('Your password needs 8 characters or more.', q('#pw'));
      if (!q('#age').checked) return no('Tick the box if you are 13 or older.', q('#age'));
      if (q('#nw').checked && !/^\d{5}$/.test(q('#nz').value.trim())) return no('Enter your 5-digit ZIP code, or untick the newsletter.', q('#nz'));
      b.disabled = true; b.textContent = 'One second'; var to = '?redirect_to=' + encodeURIComponent(BACK), body = { email: email, password: pw };
      var data = {}; if (ig) { data.zev_via = kind; data.zev_handle = handle; } if (q('#nw').checked) data.zev_news = q('#nz').value.trim();
      if (Object.keys(data).length) body.data = data;
      session().then(function (s) {   // a guest who already plays keeps their coins: upgrade that account
        return s && s.access_token && !s.email ? api('/auth/v1/user' + to, 'PUT', body, s.access_token) : api('/auth/v1/signup' + to, 'POST', body);
      }).then(function (r) {
        var j = r.j, code = j.error_code || j.code || '';
        if (r.status === 0) return no("Couldn't connect. Check your internet and try again.");
        if (/exists|already/i.test(code + (j.msg || '')) || (Array.isArray(j.identities) && !j.identities.length)) return no('That email already has an account. Go back and tap "I have an account" to log in.');
        if (r.status === 429) return no('Too many sign-ups right now. Try again in a little while.');
        if (!r.ok) return no(j.msg || j.message || j.error_description || 'That did not work. Try again.');
        put('zev_welcome_sent', Date.now()); track('sign_up');
        if (j.access_token) { save(j); return check(); }
        show(COIN + '<h2 class="big" id="zwT">Check your email</h2><p class="sub" id="where"></p><p class="sub">Tap the link in it and your ' + (ig ? '300 coins drop in. Then tell Perci what to call you.' : '500 coins drop in.') + ' Look in spam if you don\'t see it.</p><button class="go" id="ok" type="button">Keep exploring</button>');
        q('#where').textContent = 'We sent a link to ' + email + '.'; q('#ok').onclick = close;
      });
    };
  }
  function party(n, social, preview) {
    show(COIN + '<h2 id="zwT"><span class="n">' + (n === 300 ? 300 : 500) + '</span><span class="tag">Coins unlocked</span></h2><p class="sub">' + (preview ? 'Preview only. No coins were added.' : "Welcome to the crew. They're in your account now.") + '</p>' +
      (social ? '<button class="go" id="so" type="button">Get my Perci shout-out</button>' : '') + '<a class="go' + (social ? ' alt' : '') + '" href="/games/">Play now</a>' + (social ? '' : '<a class="go alt" href="/coins/">Open the coin store</a>') + '<div class="row"><button class="lnk" id="nl" type="button">Weekly local events</button><button class="lnk" id="ok" type="button">Close</button></div>', true);
    q('#ok').onclick = close; q('#nl').onclick = function () { news(preview); }; if (social) q('#so').onclick = function () { shout(preview); };
  }

  /* ---------- Perci shout-out ---------- */
  function rpc(fn, args) { return session().then(function (s) { return s && s.access_token ? api('/rest/v1/rpc/' + fn, 'POST', args || {}, s.access_token) : { ok: false, status: 401, j: {} }; }); }
  function perciSays(t) { return '<p class="say" id="zwT">' + t + '</p><img class="perci" src="/perci-crutch/perci_head.png" alt="Perci">'; }
  function shout(preview) {
    (preview ? Promise.resolve({ ok: true, j: { eligible: true, account: 'Preview' } }) : rpc('zev_shoutout')).then(function (r) {
      var d = r.j || {};
      if (!r.ok || !d.eligible) { show(perciSays("Couldn't open that. Try again in a bit.") + '<button class="go" id="ok" type="button">Close</button>'); q('#ok').onclick = close; return; }
      if (d.status === 'done' || d.status === 'skipped') { show(perciSays(d.status === 'done' ? "I already shouted you out. Check my Facebook page!" : "Thanks for asking. This one's closed.") + '<button class="go" id="ok" type="button">Close</button>'); q('#ok').onclick = close; return; }
      show(perciSays("Yo! What should I call you when I shout you out?") +
        '<form novalidate><p class="msg" role="alert"></p><label>Name Perci should say<input id="sn" maxlength="60" autocomplete="nickname"></label><label>Anything he should know? (optional)<input id="st" maxlength="140" placeholder="It\'s my birthday Friday"></label>' +
        '<label class="age"><input id="sa" type="checkbox"><span>I\'m 18 or older, and Perci can post this publicly on his Facebook page</span></label><button class="go" type="submit" style="margin-top:8px">' + (d.status ? 'Save changes' : 'Shout me out') + '</button></form>' +
        '<div class="row" style="justify-content:center"><button class="lnk" id="nah" type="button">' + (d.status ? 'Cancel my shout-out' : 'No thanks') + '</button></div><p class="fine">You can change or cancel it on your account page until it\'s posted.</p>');
      q('#sn').value = d.name || (/instagram|threads/.test(d.via) && d.account ? '@' + d.account : d.account || ''); q('#st').value = d.note || ''; q('#sa').checked = !!d.status;
      q('#nah').onclick = function () { if (d.status) rpc('zev_shoutout_cancel').then(close); else close(); };
      q('form').onsubmit = function (e) {
        e.preventDefault(); var m = q('.msg'); m.textContent = '';
        if (!q('#sn').value.trim()) { m.textContent = 'Type the name Perci should say.'; return; }
        if (!q('#sa').checked) { m.textContent = 'Tick the box so Perci can post it.'; return; }
        var done = function () { show(perciSays("Bet. You're on my list. Watch my Facebook page!") + '<a class="go" href="/games/">Play now</a><div class="row" style="justify-content:center"><button class="lnk" id="ok" type="button">Close</button></div>', true); q('#ok').onclick = close; burst(90, innerWidth / 2, innerHeight * .4, 15); };
        if (preview) return done();
        q('.go').disabled = true;
        rpc('zev_shoutout_ask', { p_name: q('#sn').value, p_note: q('#st').value, p_agree: true }).then(function (x) { if (x.ok) { track('shoutout_ask'); done(); } else { q('.go').disabled = false; m.textContent = x.j.message || 'That did not work. Try again.'; } });
      };
    });
  }

  /* ---------- weekly newsletter ---------- */
  function news(preview) {
    (preview ? Promise.resolve({ ok: true, j: { on: false } }) : rpc('zev_news_get')).then(function (r) {
      var d = r.j || {};
      if (!r.ok) { show('<h2 class="big" id="zwT">Couldn\'t open that</h2><p class="sub">Log in and try again.</p><button class="go" id="ok" type="button">Close</button>'); q('#ok').onclick = close; return; }
      show('<div class="hero">' + SPLAT + '<img class="logo" style="left:7%" src="/logo.png" alt="Zev"></div><h2 class="big" id="zwT">What\'s happening near you</h2><p class="sub">One email a week with local events and Zev deals.</p>' +
        '<form novalidate><p class="msg" role="alert"></p><label>ZIP code<input id="nz" inputmode="numeric" autocomplete="postal-code" maxlength="5"></label><label class="age"><input id="ne" type="checkbox">Local events in my area</label><label class="age"><input id="np" type="checkbox">Promotions and deals</label>' +
        '<label class="age"><input id="na" type="checkbox">I\'m 18 or older</label><button class="go" type="submit" style="margin-top:8px">' + (d.on ? 'Save changes' : 'Sign me up') + '</button></form><div class="row" style="justify-content:center"><button class="lnk" id="nah" type="button">' + (d.on ? 'Unsubscribe' : 'No thanks') + '</button></div><p class="fine">Unsubscribe any time. We never sell your email.</p>');
      q('#nz').value = d.zip || ''; q('#ne').checked = !!(d.on && d.events); q('#np').checked = !!(d.on && d.promos); q('#na').checked = !!d.on;
      var said = function (h, t) { show('<h2 class="big" id="zwT">' + h + '</h2><p class="sub">' + t + '</p><button class="go" id="ok" type="button">Done</button>'); q('#ok').onclick = close; };
      q('#nah').onclick = function () { if (!d.on) return close(); rpc('zev_news_set', { p_on: false, p_zip: '', p_events: false, p_promos: false }).then(function (x) { if (x.ok) said('Unsubscribed', "You won't get the newsletter any more."); else q('.msg').textContent = 'That did not work. Try again.'; }); };
      q('form').onsubmit = function (e) {
        e.preventDefault(); var m = q('.msg'), z = q('#nz').value.trim(); m.textContent = '';
        if (!/^\d{5}$/.test(z)) { m.textContent = 'Enter your 5-digit ZIP code.'; return; }
        if (!q('#ne').checked && !q('#np').checked) { m.textContent = 'Pick events, deals or both.'; return; }
        if (!q('#na').checked) { m.textContent = 'The newsletter is for people 18 or older.'; return; }
        if (preview) return said("You're on the list", 'Preview only. Nothing was saved.');
        rpc('zev_news_set', { p_on: true, p_zip: z, p_events: q('#ne').checked, p_promos: q('#np').checked }).then(function (x) { if (x.ok) { track('newsletter_join'); said("You're on the list", "You'll hear from us when the next issue goes out."); } else m.textContent = x.j.message || 'That did not work. Try again.'; });
      };
    });
  }

  /* ---------- pay a bonus that is due ---------- */
  var asking = null;
  function check() {
    if (asking) return asking;
    var p = session().then(function (s) {
      if (!s || !s.email || !s.access_token) return;
      var k = 'zev_welcome_done_' + (s.user || s.email); if (get(k)) return;
      return api('/rest/v1/rpc/zev_welcome', 'POST', {}, s.access_token).then(function (r) {
        if (!r.ok || !r.j.status) return;
        if (r.j.status !== 'confirm') put(k, 1);
        if (r.j.status === 'granted') { if (root) fab.style.display = 'none'; party(r.j.added, r.j.via && r.j.via !== 'email'); track('welcome_bonus'); dispatchEvent(new Event('zev-coins')); }
      });
    });
    asking = p; var end = function () { asking = null; }; p.then(end, end); return p;
  }
  window.ZevWelcome = { open: offer, check: check, shout: shout, news: news, rpc: rpc, facebook: facebook, facebookOn: facebookOn };

  function start() {
    var w = new URLSearchParams(location.search).get('welcome');
    if (w === 'preview') return offer(); if (w === 'party') return party(300, true, true); if (w === 'shout') return shout(true); if (w === 'news') return news(true);
    if (!guest()) { check(); return; }
    if (mode === 'quiet' || get('zev_welcome_sent')) return;
    build();
    var last = +get('zev_welcome_seen') || 0;
    if (mode === 'bar' || Date.now() - last < AGAIN_DAYS * 864e5) return showFab();
    setTimeout(function () { if (guest() && !dlg.open && !document.querySelector('dialog[open]')) offer(); }, mode === 'game' ? 600 : 1800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
