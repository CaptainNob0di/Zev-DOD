/* Saved games: when a game is opened from a phone's home screen or a computer's desktop, it stays that one game.
   Links to the main site, the Games page or another game show a message instead. Sign-in, the coin store, terms and
   privacy still open, with a button back to the game. In a normal web browser this file does nothing. */
(function () {
  var GAMES = { 'higher-than-sense': 'Higher Than Sense', 'perci-moto': 'Dirt Bike Crew', 'perci-crutch': 'Crutch Dash', 'dream-city': 'Dream City Takeover', 'glitch-beam': 'Glitch Beam', 'perci-game': 'Dream Laser Tag', 'perci-bubble': 'Bubble Blast', 'perci-solitaire': 'Solitaire', 'perci-blackjack': 'Blackjack' };
  var HELPERS = /^\/(perci-game\/account(\.html)?|coins\/?(index\.html)?|terms\/?(index\.html)?|privacy(\.html)?)$/, SITE = 'zevsocialconnect.com';
  function mm(q) { try { return matchMedia(q).matches; } catch (e) { return false; } }
  function store(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
  var app = navigator.standalone === true || mm('(display-mode: standalone)') || mm('(display-mode: minimal-ui)') || (mm('(display-mode: fullscreen)') && mm('(pointer: coarse)'));
  var dir = location.pathname.split('/')[1] || '', helper = HELPERS.test(location.pathname), game = !helper && GAMES[dir] ? dir : '';
  var from = ''; try { var ref = new URL(document.referrer); if (ref.host === location.host) from = ref.pathname; } catch (e) {}
  // only a game that was opened by its own icon is locked: someone who saved the whole website and walked into a game from it is not
  if (game) { if (app && store('zev_app') !== game && from && from.split('/')[1] !== game) app = false; store('zev_app', app ? game : null); }
  else { game = store('zev_app') || (app && helper && from.split('/')[1]) || ''; if (!GAMES[game]) return; app = true; }
  if (!app) {   // normal web browser: every game gets a small button back to the Games page
    if (game && !document.getElementById('zevBack')) {
      var mk = function () {
        if (document.getElementById('zevBack') || !document.body) return;
        var a = document.createElement('a'); a.id = 'zevBack'; a.href = '/games/'; a.textContent = '\u2190 Games'; a.setAttribute('aria-label', 'Back to all games');
        a.style.cssText = 'position:fixed;left:calc(8px + env(safe-area-inset-left));top:calc(8px + env(safe-area-inset-top));z-index:2147483000;padding:6px 12px;border-radius:99px;background:rgba(20,18,23,.78);color:#fff;border:1px solid rgba(255,255,255,.35);font:700 13px/1.2 Poppins,system-ui,sans-serif;text-decoration:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)';
        document.body.appendChild(a);
      };
      if (document.body) mk(); else addEventListener('DOMContentLoaded', mk);
    }
    return;
  }
  var home = '/' + game + '/', name = GAMES[game], box = null, last = null;

  function outside(href) {   // true when an address is part of the website but not part of this saved game
    var u; try { u = new URL(href, location.href); } catch (e) { return false; }
    if (!/^https?:$/.test(u.protocol) || (u.host !== location.host && u.hostname.replace(/^www\./, '') !== SITE)) return false;
    return !(HELPERS.test(u.pathname) || u.pathname.indexOf(home) === 0 || u.pathname + '/' === home);
  }
  function close(e) { if (e) e.stopPropagation(); if (!box) return; box.remove(); box = null; if (onSite) location.replace(home); else if (last && last.focus) last.focus(); }
  function message() {
    if (box) return; last = document.activeElement; if (document.exitPointerLock) try { document.exitPointerLock(); } catch (e) {}
    box = document.createElement('div'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'zevAppT');
    box.innerHTML = '<style>#zevApp{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(10,6,18,.84);font:400 17px/1.5 Poppins,system-ui,sans-serif;color:#f1eefa;text-align:center;touch-action:auto}#zevApp .p{width:min(400px,100%);max-height:100%;overflow:auto;box-sizing:border-box;padding:24px 22px;border-radius:18px;background:#1f1b29;border:2px solid #ffd60a;box-shadow:0 18px 60px rgba(0,0,0,.6)}#zevApp img{width:84px;height:84px;border-radius:20px;display:block;margin:0 auto 14px}#zevApp h2{margin:0 0 8px;font:700 22px/1.25 Poppins,system-ui,sans-serif;color:#ffd60a;letter-spacing:0;text-shadow:none}#zevApp p{margin:0 0 12px;color:#f1eefa;font-size:17px}#zevApp b.w{display:block;margin:0 0 16px;font-size:20px;color:#fff;user-select:all;-webkit-user-select:all}#zevApp button{display:block;width:100%;min-height:48px;margin:10px 0 0;padding:10px 16px;border:0;border-radius:12px;font:700 17px/1.2 Poppins,system-ui,sans-serif;cursor:pointer;background:#ffd60a;color:#141217}#zevApp button.b{background:#3a3150;color:#fff}#zevApp button:focus-visible{outline:3px solid #fff;outline-offset:2px}</style>' +
      '<div class="p"><img src="' + home + 'icon-192.png?v=1" alt=""><h2 id="zevAppT">This app is just for ' + name + '</h2><p>For our other games, films, design services or any questions, open your web browser and visit</p><b class="w">' + SITE + '</b><button type="button" class="k">Keep playing</button><button type="button" class="b c">Copy web address</button></div>';
    box.id = 'zevApp'; ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click', 'keyup'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); });
    box.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') close(); if (e.key === 'Tab') { e.preventDefault(); var b = box.querySelectorAll('button'); (document.activeElement === b[0] ? b[1] : b[0]).focus(); } });
    box.querySelector('.k').addEventListener('click', close);
    box.querySelector('.c').addEventListener('click', function () { var b = this, ok = function () { b.textContent = 'Copied. Paste it in your browser.'; }, no = function () { b.textContent = 'Press and hold the address to copy it'; }; try { navigator.clipboard.writeText('https://' + SITE).then(ok, no); } catch (e) { no(); } });
    document.body.appendChild(box); box.querySelector('.k').focus();
  }
  // games whose exit button is code instead of a link ask here first
  window.ZevApp = { game: game, exit: function () { message(); return true; }, outside: outside };
  addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a || !outside(a.href)) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (/^\s*play (now|games)\s*$/i.test(a.textContent)) { location.href = home; return; } message();
  }, true);
  if (window.navigation && navigation.addEventListener) navigation.addEventListener('navigate', function (e) { if (e.cancelable && e.navigationType !== 'traverse' && !e.hashChange && !e.downloadRequest && !onSite && outside(e.destination.url)) { e.preventDefault(); message(); } });

  var onSite = !helper && dir !== game;   // somehow reached the website inside the app: say so, then go back to the game
  function ready() {
    if (onSite) { message(); return; }
    if (!helper) return;
    var b = document.createElement('a'); b.href = home; b.textContent = '\u2190 Back to ' + name; b.style.cssText = 'display:block;position:fixed;left:0;right:0;top:0;box-sizing:border-box;z-index:99999;padding:calc(12px + env(safe-area-inset-top)) 16px 12px;background:#ffd60a;color:#141217;font:700 17px/1.3 Poppins,system-ui,sans-serif;text-align:center;text-decoration:none'; document.body.insertBefore(b, document.body.firstChild); var pad = parseFloat(getComputedStyle(document.body).paddingTop) || 0; document.body.style.paddingTop = pad + b.offsetHeight + 'px'; var st = document.createElement('style'); st.textContent = '.zmb{display:none!important}'; document.head.appendChild(st);   // no website menu in here
  }
  if (document.body) ready(); else addEventListener('DOMContentLoaded', ready);
})();
