/* Dream City money + food spots:
   - DREAM CITY BANK (walk-in branch with tellers and a vault): deposit, withdraw, daily interest
   - ATMs on sidewalks all over the city: deposit and withdraw
   - MAYBE CASTLE (original burger joint from the cartoon series): buy food to heal
   Money in the bank is safe: hospital bills only ever come out of the cash in your pocket. */
import { THREE, mergeStatic } from '../games/citykit/citykit.js?v=28';
import { SHOP_SPOTS } from './shops.js?v=3';

const CSS = `#ctrUI{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(6,4,14,.55);backdrop-filter:blur(3px)}
#ctrUI.on{display:flex}#ctrUI .card{width:min(360px,92vw);border-radius:20px;padding:16px;color:#fff;font:600 13px Poppins,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.5)}
#ctrUI h3{margin:0 0 2px;font:400 26px Anton,Impact,sans-serif;letter-spacing:1px}#ctrUI .sub{opacity:.75;font-size:11px;margin-bottom:10px}
#ctrUI .row{display:flex;justify-content:space-between;align-items:center;background:rgba(255,255,255,.08);border-radius:12px;padding:9px 12px;margin:6px 0}
#ctrUI .row b{font:400 22px Anton,Impact,sans-serif;letter-spacing:.5px}#ctrUI .chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
#ctrUI .chip{flex:1 0 22%;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#fff;border-radius:10px;padding:8px 0;font:800 12px Poppins,sans-serif;cursor:pointer}
#ctrUI .chip.on{background:#ffd60a;color:#111;border-color:#ffd60a}#ctrUI .acts{display:flex;gap:8px;margin-top:6px}
#ctrUI .act{flex:1;border:0;border-radius:12px;padding:12px 6px;font:900 13px Poppins,sans-serif;cursor:pointer;color:#111}#ctrUI .act:disabled{opacity:.35}
#ctrUI .menu{display:flex;flex-direction:column;gap:6px;margin:8px 0}#ctrUI .item{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.1);border-radius:12px;padding:8px 10px;border:0;color:#fff;text-align:left;cursor:pointer;font:600 12px Poppins,sans-serif}
#ctrUI .item i{font-size:24px;font-style:normal}#ctrUI .item span{flex:1}#ctrUI .item em{font-style:normal;font:400 18px Anton,Impact,sans-serif;color:#ffd23f}#ctrUI .item:disabled{opacity:.4}
#ctrUI .close{width:100%;margin-top:10px;background:rgba(255,255,255,.14);color:#fff;border:0;border-radius:12px;padding:10px;font:800 12px Poppins,sans-serif;cursor:pointer}`;

export function installPlaces({ scene, city, ck, SAVE, save, toast, paintCash, money, lotAt, textTex, pause, resume, hp, medkit, restyle }) {
  SAVE.bank = SAVE.bank || 0; const pre = new Set(scene.children);
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const ui = document.createElement('div'); ui.id = 'ctrUI'; ui.innerHTML = '<div class="card"></div>'; document.body.appendChild(ui);
  const card = ui.firstChild; let open = null, amt = 100;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const interest = () => Math.min(750, Math.floor(SAVE.bank * 0.03));
  const M = (n) => money(n);
  const sm = (c, r = 0.6, m = 0, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e || '#000', emissiveIntensity: e ? 0.9 : 0 });

  /* every walk-in city shop: a menu that fits the shop, with real effects */
  const heal = (n) => (ck.K.hp = Math.min(100, ck.K.hp + n)), armor = (n) => (ck.K.sh = Math.min(100, (ck.K.sh || 0) + n));
  const F = (ic, n, d, p, h) => ({ ic, n, d, p, ok: () => hp() < 100, why: 'You\'re full', go: () => { heal(h); return `+${h} health`; } });
  const AR = (ic, n, d, p, a) => ({ ic, n, d, p, ok: () => (ck.K.sh || 0) < 100, why: 'Armor full', go: () => { armor(a); return `+${a} armor`; } });
  const ODD = (ic, n, d, p, fn) => ({ ic, n, d, p, ok: () => true, go: fn });
  const scratch = () => { const x = Math.random(); const win = x < .02 ? 500 : x < .1 ? 100 : x < .3 ? 25 : x < .45 ? 10 : 0; if (win) { SAVE.cash += win; return `WINNER! +${M(win)}`; } return 'No luck this time'; };
  const arcade = () => { const t = Math.floor(Math.random() * 12); const cash = t >= 11 ? 40 : t >= 8 ? 8 : 0; if (cash) SAVE.cash += cash; return cash ? `High score! Prize ${M(cash)}` : `${t * 100} points. Try again`; };
  const MENUS = {
    diner: [F('🍔', 'House Burger', 'Stacked and saucy.', 8, 30), F('🍗', 'Wings Basket', 'Ten wings, extra hot.', 10, 35), F('🍱', 'Big Combo', 'Burger, fries and a drink.', 15, 60)],
    noodle: [F('🍜', 'Neon Ramen', 'Rich broth, soft egg.', 9, 35), F('🍣', 'Roll Platter', 'Eight pieces.', 12, 45), F('🍵', 'Green Tea', 'Calm and warm.', 3, 8)],
    cafe: [F('☕', 'Coffee', 'Hot and strong.', 4, 10), F('🍩', 'Glazed Donut', 'Still warm.', 3, 8), F('🥤', 'Smoothie', 'Fruit and ice.', 6, 20), F('🍦', 'Two Scoops', 'Pick any flavor.', 5, 15)],
    pizza: [F('🍕', 'Slice', 'Cheese or pepperoni.', 4, 15), F('🍕', 'Whole Pie', 'Eight slices.', 20, 100)],
    mart: [F('🍫', 'Snacks', 'Chips and candy.', 3, 10), F('⚡', 'Energy Drink', 'Tastes like lightning.', 5, 15), ODD('🎟️', 'Scratch Ticket', 'Win up to $500.', 10, scratch)],
    pharmacy: [ODD('✚', 'First Aid Kit', 'Use it from your item bar.', 40, () => medkit() ? 'First aid kit added to your bar' : 'You already carry 5 kits'), F('🩹', 'Bandages', 'Patch up on the spot.', 15, 25)],
    laundry: [ODD('🧺', 'Wash and Dry', 'Fresh clothes, fresh start.', 5, () => { heal(5); return 'Clothes fresh. +5 health'; })],
    salon: [ODD('💈', 'Fresh Cut', 'Try a new hairstyle.', 25, () => restyle('hair')), ODD('🎨', 'New Hair Color', 'Pick from the wall.', 20, () => restyle('hairCol'))],
    retail: [ODD('👟', 'New Kicks', 'A fresh pair of shoes.', 60, () => restyle('shoes')), ODD('🧢', 'Fitted Cap', 'New cap color.', 25, () => restyle('capCol'))],
    books: [ODD('📚', 'Paperback', 'A quiet minute. +5 health', 6, () => { heal(5); return 'You read a chapter. +5 health'; })],
    arcade: [ODD('🕹️', 'Play a Round', 'Beat the high score for a prize.', 5, arcade)],
    gym: [AR('🏋️', 'Training Session', 'Toughen up. +30 armor', 25, 30), AR('🛡️', 'Sports Pads', '+40 armor', 60, 40), F('🥛', 'Protein Shake', '+20 health', 6, 20)],
    hardware: [AR('🦺', 'Body Armor Vest', '+60 armor', 150, 60), AR('🧤', 'Work Gloves', '+15 armor', 20, 15)],
  };
  let menuShop = null;
  function shopMenu(S) { menuShop = S; show('shop'); }
  function close() { ui.classList.remove('on'); open = null; resume(); }
  function show(kind) { open = kind; ui.classList.add('on'); pause(); draw(); }
  function move(dir) {   // dir +1 deposit, -1 withdraw
    const pool = dir > 0 ? SAVE.cash : SAVE.bank, n = amt === 'all' ? pool : Math.min(amt, pool);
    if (n <= 0) { toast(dir > 0 ? 'No cash to deposit' : 'Nothing in the bank'); return; }
    SAVE.cash -= dir * n; SAVE.bank += dir * n; save(); paintCash(); toast(`${dir > 0 ? 'Deposited' : 'Withdrew'} ${M(n)}`); draw();
  }
  function draw() {
    if (!open) return;
    if (open === 'bank' || open === 'atm') {
      const branch = open === 'bank', can = SAVE.bankDay !== today() && interest() > 0;
      card.style.background = branch ? 'linear-gradient(160deg,#0f3d2e,#0a241c)' : 'linear-gradient(160deg,#173049,#0b1622)';
      card.innerHTML = `<h3>${branch ? '🏦 DREAM CITY BANK' : '🏧 ATM'}</h3><div class="sub">${branch ? 'Money in the bank is safe from hospital bills.' : 'Dream City Bank network · no fees'}</div>
        <div class="row"><span>Cash on you</span><b>${M(SAVE.cash)}</b></div><div class="row"><span>Bank balance</span><b>${M(SAVE.bank)}</b></div>
        <div class="chips">${[50, 100, 500, 1000, 5000, 'all'].map((v) => `<button class="chip ${amt === v ? 'on' : ''}" data-a="${v}">${v === 'all' ? 'ALL' : '$' + v.toLocaleString()}</button>`).join('')}</div>
        <div class="acts"><button class="act" data-d="1" style="background:#7cff6b" ${SAVE.cash <= 0 ? 'disabled' : ''}>DEPOSIT</button><button class="act" data-d="-1" style="background:#ffd60a" ${SAVE.bank <= 0 ? 'disabled' : ''}>WITHDRAW</button></div>
        ${branch ? `<div class="acts"><button class="act" data-int="1" style="background:#f4e2b0" ${can ? '' : 'disabled'}>${can ? 'COLLECT DAILY INTEREST +' + M(interest()) : SAVE.bankDay === today() ? 'INTEREST COLLECTED TODAY' : 'DEPOSIT MONEY TO EARN 3% A DAY'}</button></div>` : ''}
        <button class="close">CLOSE</button>`;
      card.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => { amt = b.dataset.a === 'all' ? 'all' : +b.dataset.a; draw(); }));
      card.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => move(+b.dataset.d)));
      const ib = card.querySelector('[data-int]'); if (ib) ib.onclick = () => { const n = interest(); if (!n || SAVE.bankDay === today()) return; SAVE.bank += n; SAVE.bankDay = today(); save(); toast(`Interest paid +${M(n)}`); draw(); };
    } else if (open === 'shop') {
      const S = menuShop, items = MENUS[S.kind] || MENUS.retail;
      card.style.background = 'linear-gradient(160deg,#20243a,#0d0f1c)';
      card.innerHTML = `<h3>${S.name}</h3><div class="sub">Health ${Math.ceil(hp())}/100 · Armor ${Math.ceil(ck.K.sh || 0)} · Cash ${M(SAVE.cash)}</div><div class="menu">${items.map((it, k) => `<button class="item" data-s="${k}" ${SAVE.cash < it.p || !it.ok() ? 'disabled' : ''}><i>${it.ic}</i><span><b>${it.n}</b><br><small>${!it.ok() && it.why ? it.why : it.d}</small></span><em>$${it.p}</em></button>`).join('')}</div><button class="close">CLOSE</button>`;
      card.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { const it = items[+b.dataset.s]; if (SAVE.cash < it.p || !it.ok()) return; SAVE.cash -= it.p; const msg = it.go(); save(); paintCash(); toast(`${it.n} · ${msg}`, 2200); draw(); }));
    } else if (open === 'maybe') {
      card.style.background = 'linear-gradient(160deg,#4a1d7a,#22093d)';
      const H = hp();
      const MENU = [['🍔', 'Maybe Slider', 'A little square burger. Maybe delicious.', 5, 15], ['🍟', 'Maybe Fries', 'Crispy-ish.', 4, 10], ['🥤', 'Maybe Shake', 'Might be vanilla.', 6, 20], ['🛍️', 'Sack of 10 Sliders', 'For you and nobody else. Full health.', 30, 100]];
      card.innerHTML = `<h3>🏰 MAYBE CASTLE</h3><div class="sub">Maybe Castle · Health ${Math.ceil(H)}/100 · Cash ${M(SAVE.cash)}</div><div class="menu">${MENU.map(([ic, n, d, p, h], k) => `<button class="item" data-k="${k}" ${SAVE.cash < p || H >= 100 ? 'disabled' : ''}><i>${ic}</i><span><b>${n}</b><br><small>${d} +${h} health</small></span><em>$${p}</em></button>`).join('')}</div>${H >= 100 ? '<div class="sub">You\'re full. Maybe later.</div>' : ''}<button class="close">CLOSE</button>`;
      card.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { const [, n, , p, h] = MENU[+b.dataset.k]; if (SAVE.cash < p || hp() >= 100) return; SAVE.cash -= p; ck.K.hp = Math.min(100, ck.K.hp + h); save(); paintCash(); toast(`${n} · +${h} health`); draw(); }));
    }
    card.querySelector('.close').onclick = close;
  }
  ui.addEventListener('click', (e) => { if (e.target === ui) close(); });
  addEventListener('keydown', (e) => { if (open && (e.code === 'Escape' || e.code === 'KeyE')) { e.stopPropagation(); close(); } }, true);

  /* ---- bank branch (block 3,2) with a columned front ---- */
  const BL = lotAt(3, 2);
  const bank = ck.storefront(BL.x0 + 31, BL.z0 + 4, 30, 22, 10, '#e9e2d0', 'DREAM CITY BANK', '#0f6b4a', { body: 'female', skin: 4, hair: 'bun', hairCol: '#2a1a10', top: 'suit', topCol: '#0f3d2e', pants: '#1a1a1a', shoes: '#111', cap: false, chain: false }, 'Teller Grace', 'bank', 'bank');
  Object.assign(bank, { icon: '🏦', color: '#2ecc71', label: 'BANK', onOpen: () => show('bank') });
  { const R = bank.room, col = sm('#f4efe4', 0.5); for (const dx of [-13.6, -11.2, 11.2, 13.6]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 10.2, 16), col); c.position.set(R.cx + dx, 5.1, R.fz - 1.1); c.castShadow = true; scene.add(c); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(29.5, 0.9, 1.6), col); beam.position.set(R.cx, 10.6, R.fz - 1.1); scene.add(beam);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 29.5, 3, 1), col); ped.rotation.z = Math.PI / 2; ped.scale.set(1, 1, 0.22); ped.position.set(R.cx, 11.85, R.fz - 1.1); scene.add(ped);
    for (const dx of [-13.6, -11.2, 11.2, 13.6]) city.solid(R.cx + dx - 0.5, R.fz - 1.6, R.cx + dx + 0.5, R.fz - 0.6, 8, 'prop');
    for (let k = 0; k < 4; k++) { city.palm(BL.x0 + 10 + k * 14, BL.z0 + 45); } city.bench(BL.x0 + 22, BL.z0 + 52, 0); city.bench(BL.x0 + 40, BL.z0 + 52, 0); }

  /* ---- ATMs: middle of a block face, on the sidewalk, facing the street ---- */
  const atmGroup = new THREE.Group(); scene.add(atmGroup);
  const body = sm('#2b3038', 0.45, 0.4), band = sm('#18a35e', 0.5, 0, '#0c5a32'), screen = sm('#6fe3ff', 0.2, 0, '#2ab8e8'), pad = sm('#c9ced6', 0.4, 0.5);
  const atmTex = textTex('ATM', 256, 96, '#18a35e', '#ffffff', '900 64px Anton, Impact, sans-serif'), atmSign = new THREE.MeshBasicMaterial({ map: atmTex });
  const ATM_SPOTS = [[1, 1, 1], [1, 4, 3], [2, 1, 2], [2, 5, 1], [3, 1, 3], [4, 1, 0], [5, 2, 2], [5, 4, 1], [4, 5, 3], [3, 5, 0], [6, 3, 2], [1, 6, 1], [5, 6, 0]];
  const reserved = (i, j) => [[2, 2], [4, 2], [2, 4], [6, 6], [3, 4], [4, 4], [3, 3], [3, 2], [4, 3]].some(([a, b]) => a === i && b === j);
  const ATMS = [];
  for (const [i, j, face] of ATM_SPOTS) { const L = lotAt(i, j); if (!L || reserved(i, j)) continue;
    const B = L.x1 - L.x0, off = 3.2, mid = B / 2 + 1.5;
    const [x, z, yaw] = face === 0 ? [L.x0 + mid, L.z0 + off, Math.PI] : face === 1 ? [L.x0 + mid, L.z1 - off, 0] : face === 2 ? [L.x0 + off, L.z0 + mid, -Math.PI / 2] : [L.x1 - off, L.z0 + mid, Math.PI / 2];
    const g = new THREE.Group(); g.position.set(x, 0.25, z); g.rotation.y = yaw;
    const add = (geo, mat, px, py, pz, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.x = rx; m.castShadow = true; g.add(m); };
    add(new THREE.BoxGeometry(0.95, 1.95, 0.75), body, 0, 0.975, 0); add(new THREE.BoxGeometry(1.0, 0.32, 0.8), band, 0, 2.1, 0);
    add(new THREE.BoxGeometry(0.62, 0.42, 0.04), screen, 0, 1.45, 0.38, -0.12); add(new THREE.BoxGeometry(0.5, 0.06, 0.28), pad, 0, 1.05, 0.48, 0.2);
    add(new THREE.BoxGeometry(0.4, 0.04, 0.04), sm('#111'), 0, 0.82, 0.385); add(new THREE.PlaneGeometry(0.9, 0.3), atmSign, 0, 2.1, 0.405);
    atmGroup.add(g); const fx = x + Math.sin(yaw) * 1.1, fz = z + Math.cos(yaw) * 1.1;
    city.solid(x - 0.55, z - 0.55, x + 0.55, z + 0.55, 2.2, 'prop');
    const P = { id: 'atm' + ATMS.length, name: 'ATM', kind: 'atm', x: fx, z: fz, icon: '🏧', color: '#18a35e', label: 'ATM', onOpen: () => show('atm') }; ck.PLACES.push(P); ATMS.push(P); }
  atmGroup.updateMatrixWorld(true); mergeStatic(atmGroup, 5000);

  /* ---- MAYBE CASTLE (block 4,3): crooked purple castle, gold battlements, question-mark flags ---- */
  const ML = lotAt(4, 3);
  const maybe = ck.storefront(ML.x0 + 31, ML.z0 + 4, 26, 20, 8, '#7a2fb5', 'MAYBE CASTLE', '#ffd23f', { skin: 2, hair: 'fade', hairCol: '#111', top: 'tee', topCol: '#ffd23f', topCol2: '#7a2fb5', pants: '#222', shoes: '#eee', cap: true, capCol: '#7a2fb5', chain: false }, 'Cashier Jojo', 'food', 'food');
  Object.assign(maybe, { icon: '🏰', color: '#b06cff', label: 'MAYBE CASTLE', onOpen: () => show('maybe') });
  { const R = maybe.room, gold = sm('#ffd23f', 0.5), purple = sm('#6a24a3', 0.7), W = 26, H = 8;
    for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2 + (k % 3 === 1 ? 0.4 : 0), 1.0), gold); m.position.set(R.cx - W / 2 + 1.2 + k * ((W - 2.4) / 8), H + 0.6, R.fz - 0.1); m.rotation.z = (k % 2 ? 1 : -1) * 0.05; m.castShadow = true; scene.add(m); }
    const flagTex = textTex('?', 128, 96, '#ffd23f', '#5b1e93', '900 80px Anton, Impact, sans-serif');
    for (const [sx, tilt] of [[-1, -0.07], [1, 0.05]]) {   // turrets lean a little: it's only maybe a castle
      const t = new THREE.Group(); t.position.set(R.cx + sx * (W / 2 + 0.6), 0.25, R.fz + 1); t.rotation.z = tilt; scene.add(t);
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, H + 4, 14), purple); tw.position.y = (H + 4) / 2; tw.castShadow = true; t.add(tw);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, mm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.9), gold); mm.position.set(Math.cos(a) * 1.75, H + 4.5, Math.sin(a) * 1.75); t.add(mm); }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 6), sm('#222')); pole.position.y = H + 6; t.add(pole);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide })); fl.position.set(0.82, H + 6.9, 0); t.add(fl); maybe.flags = (maybe.flags || []).concat(fl);
      city.solid(R.cx + sx * (W / 2 + 0.6) - 2.1, R.fz - 1.1, R.cx + sx * (W / 2 + 0.6) + 2.1, R.fz + 3.1, H + 4, 'prop'); }
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1), new THREE.MeshBasicMaterial({ map: textTex('MAYBE CASTLE', 512, 64, '#5b1e93', '#ffd23f', '900 46px Anton, Impact, sans-serif') })); tag.position.set(R.cx, H + 2.1, R.fz - 0.25); tag.rotation.y = Math.PI; scene.add(tag);
    for (let k = 0; k < 3; k++) city.palm(ML.x0 + 12 + k * 18, ML.z0 + 46); }

  // fold the new buildings' static pieces into a few merged meshes (keeps draw calls low)
  { const g = new THREE.Group(); for (const o of [...scene.children]) if (!pre.has(o) && o.isMesh && !o.children.length && !o.userData.dynamic && o !== atmGroup) g.add(o); scene.add(g); g.updateMatrixWorld(true); mergeStatic(g, 5000); }
  // counters in every walk-in city shop (no minimap pins: there are too many)
  for (const S of SHOP_SPOTS) ck.PLACES.push({ id: 'shop' + ck.PLACES.length, name: S.name, kind: 'shop', x: S.x, z: S.z, noDot: true, label: S.name, onOpen: () => (S.kind === 'money' ? show('atm') : shopMenu(S)) });
  let T = 0;
  return {
    get open() { return !!open; }, ATMS, bank, maybe,
    tick(dt) { T += dt; if (maybe.flags) maybe.flags.forEach((f, k) => (f.rotation.y = Math.sin(T * 2.2 + k) * 0.35)); },
  };
}
