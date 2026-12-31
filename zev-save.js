/* ZEV cloud saves: a signed-in member's game progress follows them to any device.
   Must be the FIRST script on a page (plain <script>, not defer), so progress loaded from the account is in place before a game reads it.
   Games keep using localStorage exactly as before. This file copies their save keys to and from the player's account.
   Rules: never replace progress that isn't already backed up; if two devices both moved on, the player picks; the other copy is kept in their history.
   New game? Add its save keys to GAMES here and its id to zev_save_check() in perci-game/payments/cloud-saves.sql. */
(function () {
  'use strict';
  if (window.ZevSave) return;
  var URL_ = 'https://gfxtobocpqagikouxqmp.supabase.co', KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev'; // publishable key (public by design)
  var GAMES = {   // name, page folder, save keys. Device settings, age checks and half-finished hands are left out on purpose.
    dreamcity: ['Dream City', 'dream-city', /^(dct_save_v1|zev_store_dreamcity)$/],
    beam: ['Glitch Beam', 'glitch-beam', /^gb_save_v1$/],
    bubble: ['Bubble Blast', 'perci-bubble', /^(ps_bub2_.+|zev_store_bubble|ps_lb_bub.*)$/],
    solitaire: ['Solitaire', 'perci-solitaire', /^(ps_solbest|zev_store_solitaire|ps_lb_sol.*)$/],
    blackjack: ['Blackjack', 'perci-blackjack', /^(zev_bj_coins|zev_bj_loan|zev_bj_mini|zev_bj_rec|zev_bj_gift_.+|zev_store_blackjack)$/],
    crutch: ['Crutch Dash', 'perci-crutch', /^(zev_cd_(cash|best|upg|jk|jacket|char|mode|lb|free|name)|zev_store_crutch)$/],
    lasertag: ['Laser Tag', 'perci-game', /^(ps_prog_v1|ps_story_.+|ps_night_run_v1|ps_night_end_v1|ps_local|ps_mini_v1|ps_name|ps_pick|ps_quests|ps_trained)$/],
    moto: ['Perci Moto', 'perci-moto', /^moto_save_v1$/],
    clash: ['Perci Clash', 'perci-clash', /^zev_clash_v1$/],
    higher: ['Higher Than Sense', 'higher-than-sense', /^hts_save_v1$/]   // bought items live on the server (ht_stock), not in here
  };
  var here = null, folder = location.pathname.split('/').filter(Boolean)[0] || '', isGame = !/account\.html$/.test(location.pathname);
  Object.keys(GAMES).forEach(function (g) { if (isGame && GAMES[g][1] === folder) here = g; });
  var ls; try { ls = window.localStorage; ls.getItem('x'); } catch (e) { return; }
  function rd(k, d) { try { var v = JSON.parse(ls.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }
  function wr(k, v) { try { ls.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function str(o) { return JSON.stringify(Object.keys(o).sort().map(function (k) { return [k, o[k]]; })); }
  function hash(o) { var s = str(o), h = 5381, j = 52711; for (var i = 0; i < s.length; i++) { h = (h * 33) ^ s.charCodeAt(i); j = (j * 31 + s.charCodeAt(i)) | 0; } return s.length + '.' + (h >>> 0).toString(36) + (j >>> 0).toString(36); }
  function take(g) { var o = {}; for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (GAMES[g][2].test(k)) { var v = ls.getItem(k); if (v) o[k] = v; } } return o; }
  function has(o) { return Object.keys(o).length > 0; }
  // games write starter values the moment they open (500 cash, an empty bag). That is not progress, so it must never compete with a real save
  function blank(g, d) {
    return Object.keys(d).every(function (k) {
      var t = d[k], v; if (/^(0|1|red|endless|null|""|\{\}|\[\]|\["red"\])$/.test(t) && !/^(ps_trained|ps_solbest|zev_bj_coins)$/.test(k) && !(k === 'zev_cd_cash' && t !== '0')) return true;
      if (/^(ps_name|ps_pick|zev_cd_name|zev_cd_char|zev_cd_mode|ps_story_mode)$/.test(k)) return true;
      try { v = JSON.parse(t); } catch (e) { return false; }
      if (/^zev_store_/.test(k)) return !Object.keys(v.owned || {}).length && !Object.keys(v.stock || {}).some(function (i) { return v.stock[i] > 0; });
      if (k === 'dct_save_v1') return !v.name && !v.crew && !v.done && !v.coins && v.cash <= 500;
      if (k === 'ps_quests') return (v.streak || 0) <= 1 && !(v.q || []).some(function (q) { return q.n || q.got; });
      return false;
    });
  }
  function clean(g, d) { var o = {}; Object.keys(d || {}).forEach(function (k) { if (GAMES[g][2].test(k) && typeof d[k] === 'string') o[k] = d[k]; }); return o; }
  function lay(g, d) {   // swap in a whole save; if the device is full, put the old one back
    var old = take(g);
    try { Object.keys(old).forEach(function (k) { ls.removeItem(k); }); Object.keys(d).forEach(function (k) { ls.setItem(k, d[k]); }); return true; }
    catch (e) { try { Object.keys(take(g)).forEach(function (k) { ls.removeItem(k); }); Object.keys(old).forEach(function (k) { ls.setItem(k, old[k]); }); } catch (x) {} return false; }
  }
  // things bought with money are added together, never dropped
  function merge(a, b) {
    Object.keys(b).forEach(function (k) {
      if (k === 'hts_save_v1' && a[k]) { try {   // keep the best climb, the fastest escape and the lower count of free samples
        var p = JSON.parse(a[k]), q = JSON.parse(b[k]); p.best = Math.max(p.best || 0, q.best || 0); if (q.fin) p.fin = p.fin ? Math.min(p.fin, q.fin) : q.fin; p.name = p.name || q.name; p.skin = Object.assign({}, q.skin, p.skin); p.custom = p.custom || q.custom; if (Array.isArray(q.stars)) p.stars = (p.stars || []).concat(q.stars.filter(function (i) { return (p.stars || []).indexOf(i) < 0; })); if (q.lv) { p.lv = p.lv || {}; Object.keys(q.lv).forEach(function (i) { var u = p.lv[i], v = q.lv[i]; p.lv[i] = u ? [Math.max(u[0], v[0]), Math.min(u[1], v[1])] : v; }); }
        p.seen = !!(p.seen || q.seen); if (q.tut) p.tut = q.tut; if (q.last && !p.last) p.last = q.last;
        if (q.save && (!p.save || (q.save.p || [])[1] > (p.save.p || [])[1])) p.save = q.save;   // two climbs in progress: carry on with the higher one
        if (q.run && (!p.run || (q.run.secs || 1e9) < (p.run.secs || 1e9) || (!p.run.secs && !q.run.secs && q.run.h > p.run.h))) p.run = q.run;
        if (q.daily) { var u1 = p.daily, v1 = q.daily; if (!u1 || v1.day > u1.day || (v1.day === u1.day && v1.secs < u1.secs)) p.daily = Object.assign({}, v1); if (u1 && u1.day === v1.day) p.daily.streak = Math.max(u1.streak || 1, v1.streak || 1); }
        if (q.gift && !p.gift) p.gift = q.gift;
        Object.keys(p.gift || {}).forEach(function (i) { if (q.gift && i in q.gift) p.gift[i] = Math.min(p.gift[i], q.gift[i]); }); a[k] = JSON.stringify(p); } catch (e) {} return; }
      if (!/^zev_store_/.test(k)) return; var x, y; try { x = JSON.parse(a[k] || '{}'); y = JSON.parse(b[k]); } catch (e) { return; }
      var o = Object.assign({}, y, x); o.owned = Object.assign({}, y.owned, x.owned); o.stock = Object.assign({}, y.stock); Object.keys(x.stock || {}).forEach(function (i) { o.stock[i] = Math.max(x.stock[i] | 0, o.stock[i] | 0); });
      o.seen = (x.seen || []).concat((y.seen || []).filter(function (i) { return (x.seen || []).indexOf(i) < 0; })).slice(-200); a[k] = JSON.stringify(o);
    }); return a;
  }
  var META = 'zs_meta';   // { game: { user, rev, hash } } = the last version this device and the account agreed on
  function meta(g) { return rd(META, {})[g] || null; }
  function agree(g, user, rev, h) { var m = rd(META, {}); m[g] = { user: user, rev: rev, hash: h }; wr(META, m); }

  /* ---------- 0. one address, one save ----------
     Browsers keep www.zevsocialconnect.com and zevsocialconnect.com apart, so a guest could have two saves without knowing.
     Guests on www move to the main address and take their progress along. Signed-in players and saved www icons stay put. */
  var SITE = 'zevsocialconnect.com', app = navigator.standalone === true; try { app = app || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches; } catch (e) {}
  if (location.hostname === 'www.' + SITE && !app && window.top === window && !ls.getItem('ps_auth') && !/access_token=/.test(location.hash)) {
    var bag = {}; Object.keys(GAMES).forEach(function (g) { var d = take(g); if (has(d)) bag[g] = d; });
    var pack = has(bag) ? encodeURIComponent(JSON.stringify(bag)).replace(/~/g, '%7E') : '';
    if (pack.length < 60000) { location.replace('https://' + SITE + location.pathname + location.search + (pack ? '#zsmove=' + pack + '~' + location.hash.slice(1) : location.hash)); return; }
  }
  if (location.hash.indexOf('#zsmove=') === 0) {
    var hs = location.hash.slice(8), cut = hs.indexOf('~'), okFrom = false, rest = cut < 0 ? '' : hs.slice(cut + 1);
    try { okFrom = new URL(document.referrer).hostname === 'www.' + SITE; } catch (e) {}
    try { history.replaceState(null, '', location.pathname + location.search + (rest ? '#' + rest : '')); } catch (e) {}
    if (okFrom) try {
      var got = JSON.parse(decodeURIComponent(hs.slice(0, cut)));
      Object.keys(got).forEach(function (g) {
        if (!GAMES[g]) return; var d = clean(g, got[g]), mineNow = take(g); if (!has(d)) return;
        if (!has(mineNow)) { lay(g, d); return; }
        var both = merge(Object.assign({}, mineNow), d); if (hash(both) !== hash(mineNow)) lay(g, both);
        wr('zs_www_' + g, d);   // the two disagreed: the main address wins, and the other copy is kept on this device
      });
    } catch (e) {}
  }

  /* ---------- 1. put waiting progress in place, before any game script runs ---------- */
  var wait = rd('zs_wait', null);
  if (wait) {
    ls.removeItem('zs_wait');
    Object.keys(wait).forEach(function (g) { if (!GAMES[g]) return; var w = wait[g]; if (!lay(g, w.data)) return; if ('meta' in w) { var m = rd(META, {}); if (w.meta) m[g] = w.meta; else delete m[g]; wr(META, m); } else agree(g, w.user, w.rev, hash(w.data)); });
  }
  var start = {}; Object.keys(GAMES).forEach(function (g) { start[g] = take(g); });

  /* ---------- account ---------- */
  var expired = false;
  function auth() { return rd('ps_auth', null); }
  function claims(s) { try { return JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return {}; } }
  function member(s) { if (!s || !s.access_token) return null; var c = claims(s); return !c.is_anonymous && (c.email || s.email) ? (c.sub || s.user) : null; }
  function session() {
    var s = auth(); if (!member(s)) return Promise.resolve(null);
    if (s.expires_at > Date.now() / 1000 + 60) return Promise.resolve(s);
    return fetch(URL_ + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) })
      .then(function (r) {
        if (!r.ok && (r.status === 400 || r.status === 401 || r.status === 403)) { var t = auth(); if (t && t.refresh_token === s.refresh_token) { expired = true; askLogin(); } }   // the sign-in ran out: say so instead of quietly not saving
        return r.ok ? r.json() : null;
      }).then(function (j) {
        if (!j) return null; expired = false; var now = auth(); if (!now || member(now) !== member(s)) return null;
        var n = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Date.now() / 1000 + (j.expires_in || 3600), user: j.user && j.user.id, email: (j.user && j.user.email) || s.email || '' };
        wr('ps_auth', n); return n;
      }).catch(function () { return null; });
  }
  function rpc(fn, args, bye) {
    return session().then(function (s) {
      if (!s) return null; var body = JSON.stringify(args || {});
      return fetch(URL_ + '/rest/v1/rpc/' + fn, { method: 'POST', keepalive: !!bye && body.length < 60000, headers: { apikey: KEY, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: body })
        .then(function (r) { if (!r.ok) return null; return r.text().then(function (t) { return t ? JSON.parse(t) : {}; }); });
    }).catch(function () { return null; });
  }
  var ua = navigator.userAgent, device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows computer' : /Mac/.test(ua) ? 'Mac' : 'computer';

  /* ---------- 2. compare this device with the account ---------- */
  var ready = false, stuck = {}, busy = {}, reloading = false, owed = false;
  // a game can set window.ZevBusy = function returning true mid-match. Nothing here reloads the page or asks questions until it is over.
  // while Higher Than Sense builds its worlds the phone is too busy to answer taps, so cards and bars wait until its loading screen is gone
  var openedAt = Date.now();
  function loading() { return here === 'higher' && !!document.getElementById('load') && Date.now() - openedAt < 90000; }
  function midGame() { try { return !!(window.ZevBusy && window.ZevBusy()); } catch (e) { return false; } }
  // Higher Than Sense can combine two saves without losing anything, so it never asks: best climb, stars, levels and outfits from both, and the higher climb in progress.
  var JOIN = { higher: 1 }, pend = {}, waiting = false;
  function join(g, user, c, tries) {
    if (busy[g] || reloading) return; busy[g] = true;
    var d = take(g), cd = clean(g, c.data), md = merge(Object.assign({}, d), cd), stash = function (x) { return rpc('zev_save_stash', { p_game: g, p_data: x, p_device: device }); };
    stash(cd).then(function (r) { return r && stash(d); }).then(function (r) { return r && rpc('zev_save_put', { p_game: g, p_data: md, p_rev: c.rev, p_device: device, p_force: false }); }).then(function (r) {   // both originals are kept as earlier saves first
      busy[g] = false; if (!r || member(auth()) !== user) return;   // offline: the next sync tries again
      if (r.conflict) { if ((tries || 0) < 3) join(g, user, r, (tries || 0) + 1); return; }
      delete stuck[g]; adopt(g, user, md, r.rev, hash(d));
    });
  }
  function adopt(g, user, data, rev, base) { pend[g] = { user: user, data: data, rev: rev, base: base }; settleIn(); }
  function settleIn() {   // hand the save to the game when it is on its menu; anything earned while waiting is added in
    waiting = false;
    Object.keys(pend).forEach(function (g) {
      var p = pend[g], now = take(g), data = p.data; if (member(auth()) !== p.user) { delete pend[g]; return; }
      if (hash(now) !== p.base) data = merge(Object.assign({}, now), data);
      if (g === here && (midGame() || loading() || !(window.ZevAdopt && window.ZevAdopt(data)))) { waiting = true; return; }
      if (g !== here && !lay(g, data)) { delete pend[g]; return; }
      delete pend[g]; agree(g, p.user, p.rev, hash(p.data)); paint();
    });
    if (waiting) setTimeout(settleIn, 1200);
  }
  function bring(g, user, c) {   // use the account's copy
    if (JOIN[g] && g === here && has(take(g))) return adopt(g, user, clean(g, c.data), c.rev, hash(take(g)));
    if (g === here && midGame()) { owed = true; return; }
    var d = clean(g, c.data);
    if (g !== here) { if (lay(g, d)) agree(g, user, c.rev, hash(d)); return; }
    var w = rd('zs_wait', {}); w[g] = { data: d, rev: c.rev, user: user };   // this game is already running: swap on reload
    if (wr('zs_wait', w)) { reloading = true; location.reload(); }
  }
  function put(g, user, force, bye, again) {
    var d = take(g); if (!has(d) || busy[g] || reloading) return Promise.resolve();
    var m = meta(g); if (m && m.user !== user) return Promise.resolve();
    busy[g] = true; var h = hash(d);
    return rpc('zev_save_put', { p_game: g, p_data: d, p_rev: m ? m.rev : 0, p_device: device, p_force: !!force }, bye).then(function (r) {
      busy[g] = false; if (!r || member(auth()) !== user) return;
      if (!r.conflict) { agree(g, user, r.rev, h); delete stuck[g]; paint(); return; }
      var now = meta(g); if (now && m && now.rev !== m.rev && !again) return put(g, user, force, bye, true);   // another tab on this device saved first
      settle(g, user, r);
    });
  }
  function settle(g, user, c) {   // the account has a different version than this device expects
    if (g === here && midGame()) { owed = true; return; }
    var d = take(g), m = meta(g), cd = clean(g, c.data), same = hash(d) === hash(cd);
    if (m && m.user !== user) m = null;
    if (same) return agree(g, user, c.rev, hash(d));
    if (blank(g, d) || (!ready && !has(start[g]))) return bring(g, user, c);          // nothing was here, or only starter values: just load it
    if (blank(g, cd)) { agree(g, user, c.rev, ''); return void put(g, user); }        // the account only had starter values: this device's progress goes up
    if (m && m.hash === hash(d)) return bring(g, user, c);                            // this copy is already backed up: load the newer one
    if (JOIN[g]) return join(g, user, c);                                             // both moved on: combine them
    stuck[g] = { user: user, c: c }; paint();                                         // or ask
  }
  function other(user) {   // someone else's progress is on this device: set it aside, and bring back this person's if it was set aside before
    var m = rd(META, {}), aside = rd('zs_aside', {}), reload = false;
    Object.keys(m).forEach(function (g) {
      if (!GAMES[g] || m[g].user === user) return;
      (aside[m[g].user] = aside[m[g].user] || {})[g] = { data: take(g), meta: m[g] };
      var back = (aside[user] || {})[g] || null; if (!wr('zs_aside', aside)) return;
      if (g === here) { var w = rd('zs_wait', {}); w[g] = { data: back ? back.data : {}, meta: back ? back.meta : null }; if (!wr('zs_wait', w)) return; reload = true; }   // it's running, so swap on reload
      else { var all = rd(META, {}); if (back) all[g] = back.meta; else delete all[g]; wr(META, all); lay(g, back ? back.data : {}); start[g] = back ? back.data : {}; }
      if (back) { delete aside[user][g]; wr('zs_aside', aside); }
    });
    return reload;
  }
  function sync() {
    var user = member(auth()); if (!user || reloading) return Promise.resolve(false);
    if (midGame()) { owed = true; return Promise.resolve(true); }
    return rpc('zev_save_list').then(function (list) {
      if (!Array.isArray(list) || member(auth()) !== user) return false;
      if (midGame()) { owed = true; return true; }
      if (other(user)) { reloading = true; location.reload(); return true; }
      var by = {}; list.forEach(function (x) { by[x.game] = x; });
      Object.keys(GAMES).forEach(function (g) {
        if (reloading) return; var c = by[g], m = meta(g), d = take(g);
        if (c && m && m.user === user && m.rev === c.rev) { if (hash(d) !== m.hash && has(d)) put(g, user); else if (!has(d)) bring(g, user, c); return; }
        if (c) return settle(g, user, c);
        if (!blank(g, d)) { if (m && m.rev) { var a = rd(META, {}); delete a[g]; wr(META, a); } put(g, user); }
      });
      ready = true; paint(); return true;
    });
  }
  function choose(g, mine) {
    var x = stuck[g]; if (!x || member(auth()) !== x.user) return; delete stuck[g]; paint();
    var d = take(g);
    if (mine) {
      var md = merge(Object.assign({}, d), clean(g, x.c.data));
      rpc('zev_save_put', { p_game: g, p_data: md, p_rev: 0, p_device: device, p_force: true }).then(function (r) {
        if (!r || !r.rev) { stuck[g] = x; paint("That didn't save. Check your connection and try again."); return; }
        if (hash(md) === hash(d)) agree(g, x.user, r.rev, hash(d)); else bring(g, x.user, { data: md, rev: r.rev });
      });
    } else rpc('zev_save_stash', { p_game: g, p_data: d, p_device: device }).then(function (r) {
      if (!r) { stuck[g] = x; paint("Couldn't save a copy of this device's progress first. Check your connection and try again."); return; }
      x.c.data = merge(clean(g, x.c.data), d); bring(g, x.user, x.c);
    });
  }

  /* ---------- 3. keep saving while they play ---------- */
  function tick(bye) {
    var user = ready && member(auth()); if (!user) return;
    (here ? [here] : Object.keys(GAMES)).forEach(function (g) { if (stuck[g]) return; var m = meta(g), d = take(g); if (has(d) && (m ? m.user === user && m.hash !== hash(d) : !blank(g, d))) put(g, user, false, bye); });
  }
  setInterval(function () { if (document.visibilityState === 'visible') tick(); }, 15000);
  setInterval(function () { if (owed && !midGame()) { owed = false; sync(); } }, 3000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') setTimeout(function () { tick(true); }, 0); else if (ready) sync(); });
  addEventListener('pagehide', function () { tick(true); });

  /* ---------- 4. the "which one?" bar ---------- */
  var host = null;
  function when(t) { try { return new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function paint(note) {
    if (!document.body) return;
    if (loading()) { setTimeout(function () { paint(note); }, 700); return; }
    var list = Object.keys(stuck), g = stuck[here] ? here : list[0];
    if (here && g !== here) g = null;   // inside a game, only ask about that game
    if (!g) { if (host) host.remove(); host = null; return; }
    if (!host) { host = document.createElement('div'); host.id = 'zev-save'; document.body.appendChild(host); host.attachShadow({ mode: 'open' }); ['keydown', 'keyup', 'touchstart', 'touchmove', 'touchend', 'pointerdown', 'mousedown', 'click'].forEach(function (t) { host.addEventListener(t, function (e) { e.stopPropagation(); }); }); }
    var x = stuck[g].c, r = host.shadowRoot;
    r.innerHTML = '<style>*{box-sizing:border-box}div.b{position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));max-width:460px;margin:0 auto;z-index:2147483000;background:#1f1a29;color:#fff;border:3px solid #ffd21f;border-radius:18px;padding:12px 14px;font:600 15px/1.35 Outfit,system-ui,sans-serif;box-shadow:0 8px 30px #000a}p{margin:0 0 10px}small{display:block;font-weight:500;opacity:.85;margin-top:2px}.r{display:flex;gap:8px}button{flex:1;min-height:52px;border-radius:12px;border:0;font:800 15px/1.2 Outfit,system-ui,sans-serif;background:#ffd21f;color:#141217;cursor:pointer;padding:6px}button+button{background:#fff}button:focus-visible{outline:3px solid #e0219a}</style><div class="b" role="alertdialog" aria-label="Choose your progress"><p><span></span><small></small></p><div class="r"><button type="button">Keep this device</button><button type="button">Use my account</button></div></div>';
    r.querySelector('span').textContent = GAMES[g][0] + ': you have progress in two places.';
    r.querySelector('small').textContent = note || ('Your account was saved ' + when(x.at) + (x.device ? ' on ' + x.device : '') + '. The one you skip is kept as an earlier save.');
    var b = r.querySelectorAll('button'); b[0].onclick = function () { choose(g, true); }; b[1].onclick = function () { choose(g, false); };
  }

  /* ---------- 4b. "log in once" card ----------
     iPhones give every home screen icon its own empty storage, signed out. Logging in there once is what links it to the player's progress. */
  function askLogin() {
    if (!here || document.getElementById('zev-login')) return;
    var who = member(auth()), inApp = window.ZevApp && window.ZevApp.game;
    if (who ? !expired : !inApp) return;
    if (loading()) { setTimeout(askLogin, 700); return; }
    if (midGame()) { setTimeout(askLogin, 5000); return; }
    if (Date.now() - (rd('zs_ask', 0) || 0) < (who ? 1 : 3) * 864e5 || document.querySelector('dialog[open]')) return;
    if (!document.body || !window.HTMLDialogElement) return;
    var d = document.createElement('dialog'), kid = here === 'moto' ? ' Kids: ask a grown-up to do this part.' : ''; d.id = 'zev-login'; d.setAttribute('aria-labelledby', 'zevLoginT');
    d.innerHTML = '<style>#zev-login{border:3px solid #ffd21f;border-radius:20px;padding:22px 20px;margin:auto;width:min(400px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;box-sizing:border-box;background:#1f1a29;color:#fff;font:500 17px/1.45 Outfit,Poppins,system-ui,sans-serif;text-align:center;touch-action:auto;letter-spacing:0;text-transform:none}#zev-login::backdrop{background:rgba(10,6,18,.86)}#zev-login img{width:76px;height:76px;border-radius:18px;display:block;margin:0 auto 12px}#zev-login h2{margin:0 0 8px;font:800 23px/1.2 Outfit,Poppins,system-ui,sans-serif;color:#ffd21f;letter-spacing:0;text-shadow:none;text-transform:none}#zev-login p{margin:0 0 12px;font-size:17px;color:#fff}#zev-login a,#zev-login button{display:block;text-align:center;box-sizing:border-box;width:100%;min-height:50px;margin:10px 0 0;padding:13px 12px;border:0;border-radius:12px;font:800 17px/1.3 Outfit,Poppins,system-ui,sans-serif;text-decoration:none;cursor:pointer;background:#ffd21f;color:#141217;letter-spacing:0;text-transform:none;box-shadow:none;text-shadow:none}#zev-login button{background:#3a3150;color:#fff}#zev-login :focus-visible{outline:3px solid #fff;outline-offset:2px}</style>' +
      '<img src="/' + GAMES[here][1] + '/icon-192.png?v=1" alt=""><h2 id="zevLoginT"></h2><p class="a"></p><p class="c"></p><a></a><button type="button">Not now</button>';
    d.querySelector('h2').textContent = who ? 'You were logged out' : 'Get your progress here';
    d.querySelector('.a').textContent = (who ? 'Your progress is still on this device, but it has stopped backing up. Log in to keep it matched everywhere.' : 'This icon starts with its own empty save. Log in once and it stays matched with the website and your other devices.') + kid;
    d.querySelector('.c').textContent = who ? '' : 'Been playing on the website without an account? Log in there too, so that progress comes along.'; if (who) d.querySelector('.c').remove();
    var a = d.querySelector('a'); a.textContent = who ? 'Log in' : 'Log in or make a free account'; a.href = '/perci-game/account.html?login=1&back=' + GAMES[here][1];
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click', 'keydown', 'keyup'].forEach(function (t) { d.addEventListener(t, function (e) { e.stopPropagation(); }); });
    d.querySelector('button').onclick = function () { d.close(); }; d.addEventListener('close', function () { wr('zs_ask', Date.now()); d.remove(); });
    document.body.appendChild(d); try { d.showModal(); } catch (e) { d.remove(); }
  }

  /* ---------- 5. account page: your saves ---------- */
  function panel(el) {
    if (!member(auth())) { el.textContent = ''; return; }
    sync().then(function () { return rpc('zev_save_versions'); }).then(function (v) {
      el.textContent = ''; var mk = function (t, x, p) { var e = document.createElement(t); if (x != null) e.textContent = x; if (p) p.appendChild(e); return e; };
      var h = mk('h3', 'SAVED PROGRESS', el); h.style.cssText = 'font-family:Anton;font-weight:400;color:var(--gold);margin:18px 0 6px';
      if (!v) { mk('small', "Couldn't load your saves. Refresh to try again.", el); return; }
      if (!v.now.length) { mk('small', 'Play any game while logged in and your progress saves here, ready on all your devices.', el); return; }
      v.now.forEach(function (n) {
        if (!GAMES[n.game]) return; var d = mk('details', null, el), s = mk('summary', GAMES[n.game][0] + ': saved ' + when(n.at) + (n.device ? ', ' + n.device : ''), d); s.style.cssText = 'padding:10px 0;font-size:14px;cursor:pointer';
        var old = v.old.filter(function (o) { return o.game === n.game; }); if (!old.length) mk('small', 'No earlier saves yet.', d);
        old.forEach(function (o) {
          var b = mk('button', 'Go back to ' + when(o.at) + (o.device ? ', ' + o.device : ''), d); b.type = 'button'; b.className = 'alt'; b.style.cssText = 'font:600 14px Poppins,sans-serif;margin-top:6px'; var sure = false;
          b.onclick = function () {
            if (!sure) { sure = true; b.textContent = 'Tap again to switch. Your current progress is kept too.'; return; }
            b.disabled = true; var user = member(auth());
            Promise.resolve(tickOne(n.game, user)).then(function () { return rpc('zev_save_restore', { p_id: o.id }); }).then(function (x) { if (!x) { b.disabled = false; b.textContent = 'That did not work. Try again.'; return; } delete stuck[n.game]; bring(n.game, user, x); panel(el); });
          };
        });
      });
    });
  }
  function tickOne(g, user) { var m = meta(g), d = take(g); return has(d) && (!m || m.hash !== hash(d)) ? rpc('zev_save_stash', { p_game: g, p_data: d, p_device: device }) : null; }
  window.ZevSave = { sync: sync, panel: panel, member: function () { return !!member(auth()); } };
  function go() { if (app && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); askLogin(); sync().then(function (ok) { if (!ok && member(auth())) setTimeout(sync, 8000); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
