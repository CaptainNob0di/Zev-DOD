/* payments need HTTPS: if a page was opened over http, move to https */
(function(){try{if(location.protocol==='http:'&&/(^|\.)zevsocialconnect\.com$/.test(location.hostname))location.replace('https://'+location.host+location.pathname+location.search+location.hash)}catch(e){}})();
/* ZEV Store: one shop for the Perci Shorti arcade games (Bubble Blast, Solitaire, Blackjack).
   - One Zev Coin balance per player, shared with laser tag (same quiet sign-in, same Supabase wallet).
   - Pay with Zev Coins, or with money through Stripe (card, Apple Pay, Google Pay, Cash App, PayPal, Link).
   - Prices live on the server (zev_items / zev_packs); the price shown here is only for display.
   Server setup: perci-game/payments/payments.sql, then perci-game/payments/store-games.sql.

   Use in a game:
     <script src="../zev-store/zev-store.js?v=1"></script>
     ZevStore.init({ game: 'bubble', title: 'BUBBLE BLAST STORE', items: [...], onChange() {...}, onGrant(id, qty) {...} });
     ZevStore.open();  ZevStore.has('bb_sight');  ZevStore.count('bb_bomb');  ZevStore.use('bb_bomb');
   Item: { id, name, desc, icon, coins, usd, once: true }            owned forever
         { id, name, desc, icon, coins, usd, qty: 5 }                 consumable: adds qty to the stock
         members: true   (init) buying needs a signed-in Zev account; browsing doesn't
         remote: async () => ({ id: count })   (init) the server keeps the stock; this device only caches it
         hidden: true   (item) sold with ZevStore.buy(id) from the game's own screen, not listed here
         { id, ..., qty: 500000, chips: true }                        consumable handed to onGrant (e.g. table chips)
*/
(function () {
  'use strict';
  const CFG = {
    url: 'https://gfxtobocpqagikouxqmp.supabase.co',
    anonKey: 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev',
    stripeKey: 'pk_live_51Ui67CLHh0CsEFDoI3owP710hDri7HuHMS71g0n99heTxfZrfHeJVYLA3Lbb59TYXXjahNUh6krGraQmwsSaBvm700Ub0yXC82',   // publishable key only
    functionsUrl: 'https://gfxtobocpqagikouxqmp.supabase.co/functions/v1',
  };
  const PACKS = [
    { id: 'c500', coins: 500, usd: '0.99' },
    { id: 'c2800', coins: 2800, usd: '4.99', tag: '+12%' },
    { id: 'c6000', coins: 6000, usd: '9.99', tag: '+20%' },
    { id: 'c13500', coins: 13500, usd: '19.99', tag: 'BEST +35%' },
  ];
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => (n | 0).toLocaleString();
  let opt = null, state = { owned: {}, stock: {}, seen: [] }, coins = null, session = null, busy = false;
  let STRIPE = null, ELEMENTS = null, what = null, way = 'coins';

  /* ---------- saved state on this device ---------- */
  const key = () => 'zev_store_' + opt.game;
  function load() { try { const s = JSON.parse(localStorage.getItem(key()) || '{}'); state = { owned: s.owned || {}, stock: s.stock || {}, seen: s.seen || [] }; } catch (e) { state = { owned: {}, stock: {}, seen: [] }; } }
  function save() { try { localStorage.setItem(key(), JSON.stringify(state)); } catch (e) {} if (opt.onChange) opt.onChange(); }
  const item = (id) => opt.items.find((i) => i.id === id);

  /* ---------- server: quiet sign-in (shared with laser tag) + wallet calls ---------- */
  async function auth() {
    try { session = JSON.parse(localStorage.getItem('ps_auth') || 'null'); } catch (e) { session = null; }
    const now = Date.now() / 1000;
    if (session && session.expires_at > now + 60) return session;
    const url = CFG.url + '/auth/v1/' + (session ? 'token?grant_type=refresh_token' : 'signup');
    const body = session ? { refresh_token: session.refresh_token } : { data: { game: 'perci' } };
    const r = await fetch(url, { method: 'POST', headers: { apikey: CFG.anonKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    if (!r || !r.ok) { session = null; return null; }
    const j = await r.json();
    session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || now + (j.expires_in || 3600), user: j.user && j.user.id, email: (j.user && j.user.email) || (session && session.email) || '' };
    localStorage.setItem('ps_auth', JSON.stringify(session)); return session;
  }
  async function rpc(fn, args) {
    const me = await auth(); if (!me) return { error: "Couldn't sign in to the store. Check your connection." };
    const r = await fetch(CFG.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: CFG.anonKey, Authorization: 'Bearer ' + me.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }).catch(() => null);
    if (!r) return { error: "Couldn't reach the store. Check your connection." };
    const j = await r.json().catch(() => null);
    return r.ok ? (j === null ? {} : j) : { error: (j && j.message) || 'Store error' };
  }
  function grant(id, n) {
    const it = item(id); if (!it) return;
    if (it.once) state.owned[id] = true;
    else if (it.chips && opt.onGrant) opt.onGrant(id, (it.qty || 1) * (n || 1));
    else state.stock[id] = (state.stock[id] || 0) + (it.qty || 1) * (n || 1);
  }
  async function sync() {                 // the server is the source of truth for coins and owned items
    const w = await rpc('zev_wallet');
    if (!w || w.error) return false;
    coins = w.coins | 0;
    if (opt.members) state.owned = {};      // items belong to the signed-in account, not to the device
    for (const o of w.owned || []) if (item(o.item) && item(o.item).once) state.owned[o.item] = true;
    const mine = (w.pending || []).filter((p) => p.game === opt.game && item(p.item) && !state.seen.includes(p.id));
    for (const p of mine) { grant(p.item); state.seen.push(p.id); }
    state.seen = state.seen.slice(-200);
    if (opt.remote) { const s = await opt.remote(rpc).catch(() => null); if (s) state.stock = s; }
    if (mine.length) { save(); rpc('zev_claim_game', { p_game: opt.game }); }
    else save();
    paint(); return true;
  }

  /* ---------- look ---------- */
  function css() {
    if ($('zsCss')) return;
    const s = document.createElement('style'); s.id = 'zsCss';
    s.textContent = `
.zs{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:#0b0714ee;font:14px system-ui,sans-serif;color:#fff;padding:10px;box-sizing:border-box}
.zs.on{display:flex}.zs *{box-sizing:border-box}
.zs-box{width:min(440px,100%);max-height:100%;overflow:auto;background:#1c1729;border:3px solid #ffd60a;border-radius:18px;padding:14px;box-shadow:0 10px 40px #000c}
.zs h2{font:30px Anton,Impact,sans-serif;color:#ffd60a;margin:0 0 2px;text-align:center;letter-spacing:.5px}
.zs h3{font:18px Anton,Impact,sans-serif;color:#ffd60a;margin:14px 0 6px;letter-spacing:.5px}
.zs-bal{text-align:center;font:20px Anton,Impact,sans-serif;margin-bottom:8px}.zs-bal b{color:#ffd60a}
.zs-it{display:flex;gap:10px;align-items:center;background:#0006;border:1px solid #ffffff22;border-radius:12px;padding:8px;margin:6px 0}
.zs-ic{font-size:30px;width:40px;text-align:center;flex:none}.zs-tx{flex:1;min-width:0}.zs-tx b{font:17px Anton,Impact,sans-serif;letter-spacing:.4px;display:block}
.zs-tx small{opacity:.8;display:block;line-height:1.3}.zs-tx em{font-style:normal;color:#5ee04a;font-size:12px;font-weight:700}
.zs-btn{font:17px Anton,Impact,sans-serif;background:#ffd60a;color:#100814;border:0;border-radius:11px;padding:8px 12px;cursor:pointer;flex:none;letter-spacing:.4px}
.zs-btn small{display:block;font:11px system-ui;opacity:.75}.zs-btn.alt{background:#fff}.zs-btn:disabled{opacity:.4}
.zs-packs{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.zs-pack{position:relative;background:#0006;border:2px solid #ffd60a88;border-radius:12px;padding:10px 6px;color:#fff;font:22px Anton,Impact,sans-serif;cursor:pointer}
.zs-pack span{display:block;font:14px system-ui;opacity:.85}.zs-pack i{position:absolute;top:-8px;right:-4px;background:#e0243a;font:11px system-ui;font-weight:700;padding:2px 6px;border-radius:8px;font-style:normal}
.zs-note{font-size:12px;opacity:.7;text-align:center;margin:10px 0 6px;line-height:1.35}.zs-msg{min-height:18px;text-align:center;color:#ffd60a;margin:6px 0;font-weight:600}
.zs-row{display:flex;gap:8px;justify-content:center;margin-top:8px}
.zs-way{display:block;width:100%;text-align:left;background:#0006;border:2px solid #ffffff33;border-radius:12px;padding:10px;margin:6px 0;color:#fff;cursor:pointer}
.zs-way b{font:16px Anton,Impact,sans-serif;letter-spacing:.4px}.zs-way span{float:right;font:18px Anton,Impact,sans-serif;color:#ffd60a}.zs-way small{display:block;opacity:.75;margin-top:2px}
.zs-way.sel{border-color:#ffd60a;background:#ffd60a22}.zs-way.off{opacity:.45}
.zs-acb{text-align:center;font-size:13px;opacity:.9;margin:-2px 0 8px;word-break:break-all}.zs-link{background:none;border:0;color:#ffd60a;font:inherit;font-weight:700;text-decoration:underline;cursor:pointer;padding:4px 6px}
.zs-tabs{display:flex;gap:6px;margin:4px 0 10px}.zs-tabs button{flex:1;padding:9px;border-radius:10px;border:2px solid #ffffff33;background:#0006;color:#fff;font:15px Anton,Impact,sans-serif;letter-spacing:.5px;cursor:pointer}.zs-tabs button.on{border-color:#ffd60a;color:#ffd60a}
#zsAF label{display:block;font:13px Anton,Impact,sans-serif;letter-spacing:.5px;margin:6px 0;opacity:.9}#zsAF input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:11px;border-radius:10px;border:2px solid #ffffff33;background:#0008;color:#fff;font-size:16px}#zsAF .zs-btn{width:100%;margin-top:8px}#zsForgot{display:block;margin:6px auto 0}
.zs-what{text-align:center;font:20px Anton,Impact,sans-serif;margin:4px 0 8px}.zs-el{margin:8px 0}`;
    document.head.appendChild(s);
  }
  function build() {
    if ($('zsM')) return;
    const d = document.createElement('div'); d.className = 'zs'; d.id = 'zsM';
    d.innerHTML = `<div class="zs-box" id="zsShop"><h2 id="zsTitle"></h2><div class="zs-bal" id="zsBal"></div><div class="zs-acb" id="zsAcb"></div><div id="zsItems"></div>
      <h3>ZEV COIN PACKS</h3><div class="zs-packs" id="zsPacks"></div>
      <p class="zs-note">Zev Coins and chips are play money with no cash value and can't be cashed out. Your Zev Coins work in every Perci Shorti game. <a href="../terms/" style="color:#ffd60a">Terms &amp; refunds</a></p>
      <div class="zs-msg" id="zsMsg"></div><div class="zs-row"><button class="zs-btn alt" id="zsClose">CLOSE</button></div></div>
      <div class="zs-box" id="zsPay" style="display:none"><h2>CHECKOUT</h2><div class="zs-what" id="zsWhat"></div><div id="zsWays"></div><div id="zsExp" style="margin-bottom:10px"></div><div class="zs-el" id="zsEl"></div>
      <div class="zs-msg" id="zsPayMsg"></div><div class="zs-row"><button class="zs-btn" id="zsPayNow">PAY</button><button class="zs-btn alt" id="zsBack">BACK</button></div></div>
      <div class="zs-box" id="zsAcct" style="display:none"><h2>ACCOUNT</h2>
        <div id="zsAIn"><div class="zs-tabs"><button type="button" id="zsTLog" class="on">LOG IN</button><button type="button" id="zsTSign">SIGN UP</button></div>
        <form id="zsAF" autocomplete="on"><label>EMAIL<input id="zsEm" type="email" autocomplete="email" inputmode="email" required></label>
        <label>PASSWORD<input id="zsPw" type="password" autocomplete="current-password" minlength="8" required></label>
        <button class="zs-btn" id="zsAGo" type="submit">LOG IN</button></form><button type="button" class="zs-link" id="zsForgot">Forgot password?</button>
        <p class="zs-note">Sign in to keep your Zev Coins and items on every device and in every Perci game.</p></div>
        <div id="zsAOut" style="display:none"><div class="zs-what">SIGNED IN</div><div class="zs-bal" id="zsAWho"></div><div class="zs-bal" id="zsACoins"></div>
        <p class="zs-note">Your Zev Coins and items follow this account into every Perci Shorti game.</p><div class="zs-row"><button class="zs-btn alt" id="zsLogout">LOG OUT</button></div></div>
        <div class="zs-msg" id="zsAMsg"></div><div class="zs-row"><button class="zs-btn alt" id="zsABack">BACK</button></div></div>`;
    document.body.appendChild(d);
    $('zsClose').onclick = close; $('zsBack').onclick = shop; $('zsPayNow').onclick = payNow;
    $('zsTLog').onclick = () => amode('log'); $('zsTSign').onclick = () => amode('sign'); $('zsAF').onsubmit = asubmit;
    $('zsForgot').onclick = forgot; $('zsLogout').onclick = logout; $('zsABack').onclick = () => (opt.acctOnly ? close() : shop());
  }
  function paint() {
    if (!$('zsM') || !$('zsM').classList.contains('on')) return;
    $('zsTitle').textContent = opt.title || 'ZEV STORE';
    $('zsBal').innerHTML = coins === null ? 'ZEV COINS: <b>...</b>' : 'ZEV COINS: <b>' + fmt(coins) + '</b>';
    const em = who();
    $('zsAcb').innerHTML = em ? 'Signed in as <b></b> <button type="button" class="zs-link">ACCOUNT</button>' : 'Playing as guest <button type="button" class="zs-link">SIGN IN</button>';
    if (em) $('zsAcb').querySelector('b').textContent = em;
    $('zsAcb').querySelector('button').onclick = account;
    $('zsItems').innerHTML = opt.items.filter((it) => !it.hidden).map((it) => {
      const own = it.once && state.owned[it.id], n = state.stock[it.id] | 0;
      const tag = own ? 'OWNED' : !it.once && !it.chips && n ? n + ' LEFT' : '';
      return `<div class="zs-it"><div class="zs-ic">${it.icon}</div><div class="zs-tx"><b>${it.name}</b><small>${it.desc}</small>${tag ? `<em>${tag}</em>` : ''}</div>
        <button class="zs-btn" data-id="${it.id}" ${own ? 'disabled' : ''}>${fmt(it.coins)}<small>or $${it.usd}</small></button></div>`;
    }).join('');
    $('zsItems').querySelectorAll('.zs-btn').forEach((b) => (b.onclick = () => checkout({ type: 'item', id: b.dataset.id })));
    $('zsPacks').innerHTML = PACKS.map((p) => `<button class="zs-pack" data-id="${p.id}">${p.tag ? `<i>${p.tag}</i>` : ''}${fmt(p.coins)}<span>$${p.usd}</span></button>`).join('');
    $('zsPacks').querySelectorAll('.zs-pack').forEach((b) => (b.onclick = () => checkout(Object.assign({ type: 'pack' }, PACKS.find((p) => p.id === b.dataset.id)))));
  }
  const msg = (t) => { $('zsMsg').textContent = t || ''; };
  const pmsg = (t) => { $('zsPayMsg').textContent = t || ''; };
  function shop() { if (opt.one) return close(); ELEMENTS = null; opt.acctOnly = false; $('zsPay').style.display = 'none'; $('zsAcct').style.display = 'none'; $('zsShop').style.display = ''; paint(); }
  function close() { ELEMENTS = null; opt.one = ''; $('zsM').classList.remove('on'); if (opt.onClose) opt.onClose(); }

  /* ---------- checkout: pick how to pay ---------- */
  function checkout(w) {
    if (opt.members && !who()) { account(); amsg('Log in or sign up first (free), so what you buy is yours on every device.', true); return; }
    what = w; ELEMENTS = null; $('zsShop').style.display = 'none'; $('zsPay').style.display = ''; pmsg(''); $('zsEl').innerHTML = '';
    const it = w.type === 'item' ? item(w.id) : null;
    $('zsWhat').innerHTML = it ? `${it.icon} ${it.name}` : `${fmt(w.coins)} ZEV COINS`;
    const ways = [];
    if (it) ways.push({ k: 'coins', html: `<b>ZEV COINS</b><span>${fmt(it.coins)}</span><small>You have ${coins === null ? '...' : fmt(coins)}</small>`, off: coins !== null && coins < it.coins });
    ways.push({ k: 'money', html: `<b>CARD &bull; APPLE PAY &bull; GOOGLE PAY &bull; CASH APP &bull; PAYPAL</b><span>$${it ? it.usd : w.usd}</span><small>Secure checkout by Stripe</small>` });
    way = it && coins !== null && coins >= it.coins ? 'coins' : 'money';
    $('zsWays').innerHTML = ways.map((o) => `<button class="zs-way ${o.k === way ? 'sel' : ''} ${o.off ? 'off' : ''}" data-k="${o.k}">${o.html}</button>`).join('');
    $('zsWays').querySelectorAll('.zs-way').forEach((b) => (b.onclick = () => { way = b.dataset.k; $('zsWays').querySelectorAll('.zs-way').forEach((x) => x.classList.toggle('sel', x === b)); payWay(); }));
    payWay();
  }
  function loadStripe() { return new Promise((ok, no) => { if (window.Stripe) return ok(); const s = document.createElement('script'); s.src = 'https://js.stripe.com/v3/'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  async function payWay() {
    const it = what.type === 'item' ? item(what.id) : null, b = $('zsPayNow');
    $('zsEl').innerHTML = ''; if ($('zsExp')) $('zsExp').innerHTML = ''; ELEMENTS = null; pmsg('');
    if (way === 'coins') {
      b.textContent = 'PAY ' + fmt(it.coins) + ' COINS'; b.disabled = coins !== null && coins < it.coins;
      if (coins !== null && coins < it.coins) pmsg('You need ' + fmt(it.coins - coins) + ' more Zev Coins. Pay with money, or grab a coin pack.');
      return;
    }
    b.textContent = 'PAY $' + (it ? it.usd : what.usd); b.disabled = true; pmsg('Loading secure checkout...');
    const asked = what;
    try {
      await loadStripe(); if (!(await auth())) throw new Error('sign-in');
      const body = what.type === 'pack' ? { pack: what.id } : { item: what.id };
      const r = await fetch(CFG.functionsUrl + '/zev-pay', { method: 'POST', headers: { apikey: CFG.anonKey, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok || !j.clientSecret) throw new Error(j.error || 'checkout');
      if (way !== 'money' || asked !== what) return;
      STRIPE = STRIPE || window.Stripe(CFG.stripeKey);
      ELEMENTS = STRIPE.elements({ clientSecret: j.clientSecret, appearance: { theme: 'night', variables: { colorPrimary: '#ffd60a', colorBackground: '#1c1729', fontFamily: 'system-ui, sans-serif', borderRadius: '10px' } } });
      ELEMENTS.create('payment', { layout: { type: 'accordion', defaultCollapsed: false, radios: true, spacedAccordionItems: true }, wallets: { applePay: 'auto', googlePay: 'auto' } }).mount('#zsEl');
      try {
        $('zsExp').innerHTML = '';
        const ex = ELEMENTS.create('expressCheckout', { buttonHeight: 46, layout: { maxColumns: 1, maxRows: 3, overflow: 'auto' } });
        ex.on('ready', (e) => { $('zsExp').style.display = e && e.availablePaymentMethods ? '' : 'none'; });
        ex.on('confirm', () => payNow(true));
        ex.mount('#zsExp');
      } catch (e) {}
      pmsg(''); b.disabled = false;
    } catch (e) { pmsg(e && e.message && e.message !== 'checkout' && e.message !== 'sign-in' ? e.message : "Couldn't open checkout. Check your connection and try again."); }
  }
  async function payNow(fromExpress) {
    if (busy) return; const b = $('zsPayNow');
    if (way === 'coins') {
      busy = true; b.disabled = true; pmsg('Paying...');
      const r = await rpc('zev_spend', { p_item: what.id, p_char: '' });
      busy = false;
      if (!r || r.error) { pmsg(r && r.error ? r.error : 'Store error'); b.disabled = false; return; }
      coins = r.coins; grant(what.id); save(); pmsg('Paid with Zev Coins. Enjoy!');
      if (opt.remote) sync(); setTimeout(shop, 900); return;
    }
    if (!STRIPE || !ELEMENTS) return;
    busy = true; b.disabled = true; pmsg('Processing...');
    const before = JSON.stringify([coins, state.owned, state.stock]);
    const { error } = await STRIPE.confirmPayment({ elements: ELEMENTS, confirmParams: { return_url: location.origin + location.pathname + '?paid=1' }, redirect: 'if_required' });
    if (error) { busy = false; pmsg(error.message || 'Payment failed.'); b.disabled = false; return; }
    pmsg('Paid! Delivering...');
    let done = false;
    for (let i = 0; i < 15 && !done; i++) { await new Promise((r) => setTimeout(r, 1500)); await sync(); done = JSON.stringify([coins, state.owned, state.stock]) !== before; }
    busy = false;
    pmsg(done ? 'Delivered! Thanks for supporting Perci Shorti.' : 'Payment went through. It will show up in a minute.');
    if (done) setTimeout(shop, 1400);
  }

  /* ---------- account: email sign-in (same account as perci-game/account.html) ---------- */
  const BACK = 'https://zevsocialconnect.com/perci-game/account.html';
  let aMode = 'log';
  function who() { try { const s = JSON.parse(localStorage.getItem('ps_auth') || 'null'); return (s && s.email) || ''; } catch (e) { return ''; } }
  const amsg = (t, ok) => { $('zsAMsg').textContent = t || ''; $('zsAMsg').style.color = ok ? '#7dff6a' : ''; };
  async function aapi(path, body, token) {
    const r = await fetch(CFG.url + '/auth/v1/' + path, { method: path.startsWith('user') ? 'PUT' : 'POST', headers: { apikey: CFG.anonKey, Authorization: 'Bearer ' + (token || CFG.anonKey), 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    if (!r) return { ok: false, j: { msg: "Couldn't connect. Check your internet." } };
    return { ok: r.ok, j: await r.json().catch(() => ({})) };
  }
  function keep(j) {
    session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Date.now() / 1000 + (j.expires_in || 3600), user: j.user && j.user.id, email: (j.user && j.user.email) || '' };
    localStorage.setItem('ps_auth', JSON.stringify(session));
  }
  function amode(m) {
    aMode = m; $('zsTLog').className = m === 'log' ? 'on' : ''; $('zsTSign').className = m === 'sign' ? 'on' : '';
    $('zsAGo').textContent = m === 'log' ? 'LOG IN' : 'CREATE ACCOUNT'; $('zsPw').autocomplete = m === 'log' ? 'current-password' : 'new-password';
    $('zsForgot').style.display = m === 'log' ? '' : 'none'; amsg('');
  }
  function apaint() {
    const em = who(); $('zsAIn').style.display = em ? 'none' : ''; $('zsAOut').style.display = em ? '' : 'none';
    if (em) { $('zsAWho').textContent = em; $('zsACoins').innerHTML = 'ZEV COINS: <b>' + (coins === null ? '...' : fmt(coins)) + '</b>'; }
  }
  function account() { build(); $('zsM').classList.add('on'); $('zsShop').style.display = 'none'; $('zsPay').style.display = 'none'; $('zsAcct').style.display = ''; amode(aMode); apaint(); if (who()) sync().then(apaint); }
  function resume() { const id = opt.one; if (!id) return; if (item(id).once && state.owned[id]) return close(); $('zsAcct').style.display = 'none'; checkout({ type: 'item', id }); }   // signed in halfway through buying: carry on
  async function asubmit(e) {
    e.preventDefault(); const email = $('zsEm').value.trim(), pw = $('zsPw').value; if (busy) return; busy = true; $('zsAGo').disabled = true; amsg('');
    try {
      if (aMode === 'log') {
        const r = await aapi('token?grant_type=password', { email, password: pw });
        if (!r.ok) return amsg(/confirm/i.test(r.j.msg || r.j.error_description || '') ? 'Tap the confirmation link in your email first.' : 'Email or password is not right.');
        keep(r.j); state.seen = []; coins = null; await sync(); amsg('Signed in. Welcome back!', true); apaint(); paint(); resume();
      } else {
        // a guest on this device gets upgraded, so coins bought as a guest stay theirs
        const s = await auth(); const guest = s && !who();
        const r = guest ? await aapi('user?redirect_to=' + encodeURIComponent(BACK), { email, password: pw }, s.access_token)
                        : await aapi('signup?redirect_to=' + encodeURIComponent(BACK), { email, password: pw });
        if (!r.ok) return amsg((r.j && (r.j.msg || r.j.message || r.j.error_description)) || 'Something went wrong. Try again.');
        if (r.j && Array.isArray(r.j.identities) && r.j.identities.length === 0) { amode('log'); return amsg("This email already has an account. Tap LOG IN and use your password (or Forgot password)."); }
        if (r.j.access_token) { keep(r.j); await sync(); apaint(); paint(); amsg('Account created!', true); return resume(); }
        amsg("Almost done: tap the confirmation link in your email, then come back here and LOG IN. If the link opens an error page, that's OK: your account is already confirmed.", true); amode('log'); $('zsAMsg').style.color = '#7dff6a';
      }
    } finally { busy = false; $('zsAGo').disabled = false; }
  }
  async function forgot() {
    const email = $('zsEm').value.trim(); if (!email) return amsg('Type your email first.');
    await aapi('recover?redirect_to=' + encodeURIComponent(BACK), { email }); amsg('If that email has an account, a reset link is on its way.', true);
  }
  function logout() { localStorage.removeItem('ps_auth'); session = null; coins = null; state.seen = []; if (opt.remote) state.stock = {}; if (opt.members) state.owned = {}; save(); amsg('Signed out.', true); apaint(); paint(); }

  /* ---------- public ---------- */
  window.ZevStore = {
    init(o) {
      opt = o; load(); css();
      if (document.body) build(); else addEventListener('DOMContentLoaded', build);
      sync();   // pick up anything bought earlier (or on another game) quietly
      if (/[?&]paid=1/.test(location.search)) setTimeout(() => { sync(); history.replaceState(null, '', location.pathname); }, 1500);
    },
    open() { build(); $('zsM').classList.add('on'); shop(); msg(''); sync().then((ok) => { if (!ok && coins === null) msg("Couldn't reach the store right now. You can still look around."); }); },
    buy(id) {                             // straight to the checkout for one item; closes again afterwards
      const it = item(id); if (!it || busy) return; build(); $('zsM').classList.add('on'); opt.one = id; opt.acctOnly = false; msg(''); $('zsShop').style.display = 'none'; $('zsAcct').style.display = 'none';
      if (it.once && state.owned[id]) return close(); checkout({ type: 'item', id }); const w = what;
      if (who()) sync().then(() => { if (opt.one !== id || busy || what !== w) return; if (it.once && state.owned[id]) close(); else if (way === 'money' && !ELEMENTS && coins >= it.coins) checkout({ type: 'item', id }); });
    },
    account() { account(); opt.acctOnly = true; },
    get email() { return who(); },
    has: (id) => !!state.owned[id],
    count: (id) => state.stock[id] | 0,
    use(id) { if (!(state.stock[id] > 0)) return false; state.stock[id]--; save(); return true; },
    get coins() { return coins; },
    sync,
  };
})();
