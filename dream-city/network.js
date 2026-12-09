/* THE NETWORK — Dream City Takeover: The Underground Empire (fictional chip black market).
   Rise from nothing: flip bags bought from the plug, buy the lab (STORAGE 24), cook batches by hand at the stations,
   meet customers on the street and hand over the product. Rank up from Street Runner to Dream City Overlord.
   Police pressure (1-5) grows with every deal and batch: undercover buyers, lab raids and confiscation. Fictional products only. */
import { THREE, makePerson, animPerson, PEOPLE } from '../games/citykit/citykit.js?v=46';
import { chipSaleQuote, sendChipRunner, recallChipRunner, settleChipRunner } from './crew-chip-delivery.js?v=1';

export const CHIPS = [
  { id: 'red', name: 'Red Rock', rar: 'Common', base: 22, rank: 0, col: '#d7263d', col2: '#ffd1d6' },
  { id: 'blue', name: 'Blue Dream', rar: 'Common', base: 26, rank: 0, col: '#2a6fd6', col2: '#cfe2ff' },
  { id: 'purple', name: 'Purple Crunch', rar: 'Uncommon', base: 40, rank: 1, col: '#8e44ad', col2: '#ead6f5' },
  { id: 'white', name: 'White Diamond', rar: 'Rare', base: 62, rank: 2, col: '#e9eef4', col2: '#7f8c9a' },
  { id: 'black', name: 'Black Label', rar: 'Rare', base: 85, rank: 3, col: '#16161a', col2: '#c9a14a' },
  { id: 'gold', name: 'Gold Dust', rar: 'Epic', base: 125, rank: 4, col: '#d4a537', col2: '#3a2a08' },
  { id: 'ghost', name: 'Ghost X', rar: 'Legendary', base: 210, rank: 5, col: '#9ff5ff', col2: '#0b2a33' },
];
export const RANKS = [
  { name: 'Street Runner', rep: 0, orders: 2, max: 5, unlock: 'Flip bags from the plug' },
  { name: 'Independent Dealer', rep: 120, orders: 2, max: 10, unlock: 'Buy the lab · Purple Crunch' },
  { name: 'Supplier', rep: 350, orders: 3, max: 20, unlock: 'White Diamond · lab level 2' },
  { name: 'Distributor', rep: 800, orders: 3, max: 30, unlock: 'Black Label · lab level 3' },
  { name: 'District Boss', rep: 1600, orders: 4, max: 40, unlock: 'Gold Dust · bulk orders' },
  { name: 'Kingpin', rep: 3200, orders: 5, max: 50, unlock: 'Ghost X' },
  { name: 'Dream City Overlord', rep: 6500, orders: 6, max: 60, unlock: 'Top prices citywide' },
];
const PERSONAS = [
  { id: 'regular', label: 'Regular', mult: 1, line: ['Same as always.', 'You good? Cool, cool.'] },
  { id: 'spender', label: 'Big spender', mult: 1.3, line: ['Money is not a problem.', 'Keep the change.'] },
  { id: 'haggler', label: 'Haggler', mult: .85, line: ['That price is crazy, but fine.', 'You owe me next time.'] },
  { id: 'nervous', label: 'Nervous', mult: 1.1, line: ['Quick, quick, people are watching.', 'Did anyone follow you?'] },
  { id: 'flaky', label: 'Flaky', mult: 1.15, line: ['Yeah yeah, I got you.', 'Trust me.'] },
];
const NAMES = ['Lil Tone', 'Mo', 'Keisha', 'Big Dre', 'Nae Nae', 'Slim', 'Rico', 'Tasha', 'Junior', 'Peaches', 'Smoke', 'Dee', 'Bam', 'Kiki', 'Chopper', 'Mookie', 'Ty', 'Rell'];
const LOOKS = [
  { skin: 2, hair: 'fade', hairCol: '#111', top: 'hoodie', topCol: '#222831', topCol2: '#eee', pants: '#1c1c22', shoes: '#fff', cap: true, capCol: '#111', chain: false },
  { body: 'female', skin: 4, hair: 'bun', hairCol: '#2a1a10', top: 'puffer', topCol: '#5c3d99', topCol2: '#111', pants: '#111', shoes: '#eee', cap: false, chain: 'gold' },
  { skin: 0, hair: 'twists', hairCol: '#111', hl: '#ff3b30', top: 'tank', topCol: '#111', topCol2: '#ff3b30', pants: '#2b3445', shoes: '#d22b3a', cap: true, capCol: '#d22b3a', chain: true },
  { skin: 5, hair: 'locs', hairCol: '#2a1a10', hl: '#2a1a10', top: 'jacket', topCol: '#3a5a40', pants: '#3a2a20', shoes: '#111', cap: true, capStyle: 'beanie', capCol: '#111', chain: false },
  { body: 'female', skin: 1, hair: 'ponytail', hairCol: '#111', top: 'hoodie', topCol: '#9b2d4b', topCol2: '#fff', pants: '#c9ccd2', shoes: '#fff', cap: false, chain: 'silver' },
  { skin: 3, hair: 'fade', hairCol: '#2a1a10', top: 'tee', topCol: '#f2f2f2', topCol2: '#111', pants: '#23395b', shoes: '#111', cap: false, chain: true },
];
const LAB = [{ batch: 10, fail: .07, q: 0 }, { batch: 20, fail: .045, q: 5, cost: 6000, rank: 2 }, { batch: 35, fail: .025, q: 10, cost: 15000, rank: 3 }];
const LAB_COST = 5000, LAB_RANK = 1;

const CSS = `#netHud{position:fixed;left:50%;top:calc(max(10px,env(safe-area-inset-top)) + 64px);transform:translateX(-50%);z-index:31;display:none;padding:8px 14px;border-radius:12px;background:rgba(5,5,10,.82);border:1px solid rgba(159,245,255,.35);color:#e9fbff;font:800 12px Poppins,sans-serif;letter-spacing:.3px;white-space:nowrap}
#netHud.on{display:block}#netHud b{color:#9ff5ff}
.netApp{background:#07070c;margin:-6px;padding:10px;border-radius:14px;color:#e8e8f0;min-height:100%}
.netApp .nh{display:flex;justify-content:space-between;align-items:center}.netApp .nt{font:400 22px Anton,Impact,sans-serif;letter-spacing:2px;color:#9ff5ff}
.netApp .nr{font:800 10px Poppins,sans-serif;background:#141420;border:1px solid #2a2a40;border-radius:999px;padding:3px 8px;color:#ffd60a}
.netApp .nbar{height:6px;border-radius:3px;background:#1b1b28;overflow:hidden;margin:4px 0 8px}.netApp .nbar i{display:block;height:100%;background:linear-gradient(90deg,#9ff5ff,#7b5cff)}
.netApp .np{display:flex;gap:3px;align-items:center;font:800 10px Poppins,sans-serif;color:#aaa}.netApp .np s{width:14px;height:8px;border-radius:2px;background:#22222e;text-decoration:none}.netApp .np s.on{background:#ff3b30}
.netApp .ntabs{display:flex;gap:4px;margin:8px 0}.netApp .ntabs button{flex:1;background:#12121c;border:1px solid #23233a;color:#9a9ab5;border-radius:8px;padding:6px 0;font:800 10px Poppins,sans-serif}.netApp .ntabs button.on{background:#1d1d33;color:#9ff5ff;border-color:#3b3b66}
.netApp .nc{background:#10101a;border:1px solid #1f1f33;border-radius:12px;padding:9px;margin:6px 0}.netApp .nc b{color:#fff}.netApp .nc small{display:block;color:#8e8ea8;font-size:10px;margin-top:2px}
.netApp .nbtn{background:#9ff5ff;color:#05202a;border:0;border-radius:9px;padding:7px 10px;font:900 11px Poppins,sans-serif;margin:6px 6px 0 0}.netApp .nbtn.alt{background:#23233a;color:#cfcfe8}.netApp .nbtn:disabled{opacity:.35}
.netApp .chip{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-2px;margin-right:5px;border:1px solid rgba(255,255,255,.4)}
.netApp .msg{background:#1a1a2c;border-radius:12px 12px 12px 3px;padding:6px 9px;margin-top:5px;font-size:11px;color:#dcdcf0;animation:netIn .35s ease}@keyframes netIn{from{opacity:0;transform:translateY(6px)}to{opacity:1}}`;

export function installNetwork(ctx) {
  const { scene, city, ck, SAVE, save, toast, money, paintCash, pl, lotAt, chatter, beep } = ctx;
  const N = (SAVE.net ||= { rep: 0, inv: {}, heat: 8, lab: 0, market: {}, orders: [], stats: { deals: 0, earned: 0, spent: 0, batches: 0, lost: 0 }, cook: 'red', log: [] });
  N.inv ||= {}; N.orders ||= []; N.log ||= []; N.stats ||= { deals: 0, earned: 0, spent: 0, batches: 0, lost: 0 };
  for (const c of CHIPS) { N.market[c.id] ??= 1; N.inv[c.id] ||= { n: 0, q: 70 }; }
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const hud = document.createElement('div'); hud.id = 'netHud'; document.body.appendChild(hud);
  const chip = (id) => CHIPS.find((c) => c.id === id);
  const rankIdx = () => { let r = 0; RANKS.forEach((R, i) => { if (N.rep >= R.rep) r = i; }); return r; };
  const pressure = () => Math.min(5, 1 + Math.floor(N.heat / 20));
  const price = (c) => Math.round(c.base * N.market[c.id]);
  const log = (t) => { N.log.unshift({ t, at: Date.now() }); N.log.length = Math.min(N.log.length, 14); };
  let tab = 'orders';

  /* ---------- the lab: STORAGE 24 on block 5,3 ---------- */
  const L = lotAt(5, 3);
  const lab = ck.storefront(L.x0 + 31, L.z0 + 4, 24, 20, 7, '#4a4f57', 'STORAGE 24', '#9aa3ad', { skin: 1, hair: 'locs', hairCol: '#111', hl: '#111', top: 'jacket', topCol: '#1c1c22', pants: '#111', shoes: '#111', cap: true, capStyle: 'beanie', capCol: '#111', chain: true }, 'The Plug: Dex', 'lab', 'lab');
  Object.assign(lab, { icon: '🕸️', color: '#9ff5ff', label: 'STORAGE 24', onOpen: () => { ctx.openApp(); tab = 'plug'; ctx.redraw(); } });
  const R = lab.room, Z = R.bz - 1.6, M = (c, r = .6, m = 0, e, ei = .8) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e || '#000', emissiveIntensity: e ? ei : 0 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; scene.add(o); return o; };
  const ST = {
    crates: { x: R.x0 + 2.4, z: Z - 1.6, name: 'SUPPLY CRATES' }, tumbler: { x: R.cx - 5, z: Z - 1.8, name: 'TUMBLER' },
    scale: { x: R.cx, z: Z - 1.8, name: 'DIGITAL SCALE' }, pack: { x: R.cx + 5, z: Z - 1.8, name: 'PACKING TABLE' }, stash: { x: R.x1 - 2.4, z: Z - 1.6, name: 'STASH' } };
  for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(1, .8, 1), M('#7a6240'), R.x0 + 1.4 + (k % 2) * 1.1, .65 + Math.floor(k / 2) * .82, Z + .2);
  add(new THREE.BoxGeometry(2.2, .9, 1.1), M('#3a3d44', .5, .5), R.cx - 5, .7, Z);   // tumbler stand
  const drum = add(new THREE.CylinderGeometry(.7, .7, 1.6, 18), M('#9aa3ad', .3, .8), R.cx - 5, 1.75, Z); drum.rotation.z = Math.PI / 2;
  add(new THREE.BoxGeometry(2.4, .08, 1.1), M('#d9d9de', .4, .3), R.cx, 1.15, Z); add(new THREE.BoxGeometry(.12, .9, .12), M('#222'), R.cx - 1, .7, Z); add(new THREE.BoxGeometry(.12, .9, .12), M('#222'), R.cx + 1, .7, Z);
  add(new THREE.BoxGeometry(.7, .1, .55), M('#202226', .3, .6), R.cx, 1.24, Z);   // the scale
  const sc = document.createElement('canvas'); sc.width = 128; sc.height = 48; const sg = sc.getContext('2d'), scTex = new THREE.CanvasTexture(sc);
  const scr = add(new THREE.PlaneGeometry(.42, .16), new THREE.MeshBasicMaterial({ map: scTex }), R.cx, 1.38, Z - .28); scr.rotation.x = -.5;
  const paintScale = (txt) => { sg.fillStyle = '#041a10'; sg.fillRect(0, 0, 128, 48); sg.fillStyle = '#5dff9a'; sg.font = '700 30px monospace'; sg.textAlign = 'center'; sg.fillText(txt, 64, 35); scTex.needsUpdate = true; }; paintScale('0.00g');
  add(new THREE.BoxGeometry(2.6, .08, 1.2), M('#6b4a2e'), R.cx + 5, 1.1, Z); for (const dx of [-1.1, 1.1]) add(new THREE.BoxGeometry(.12, .9, .12), M('#222'), R.cx + 5 + dx, .65, Z);
  add(new THREE.BoxGeometry(1, 2.6, 1.6), M('#2b2e33', .5, .5), R.x1 - 1.4, 1.55, Z + .1);   // stash rack
  for (const k of Object.keys(ST)) city.solid(ST[k].x - 1.2, ST[k].z + .8, ST[k].x + 1.2, ST[k].z + 2.4, 1.3, 'prop');
  // visible product: bags on the packing table + stash rack scale with what you hold
  const bagGeo = new THREE.BoxGeometry(.22, .3, .08), bags = [];
  for (let k = 0; k < 18; k++) { const b = add(bagGeo, M('#fff'), 0, 0, 0); b.visible = false; bags.push(b); }
  function paintStash() { const list = CHIPS.filter((c) => N.inv[c.id].n > 0); let k = 0;
    for (const c of list) { const show = Math.min(6, Math.ceil(N.inv[c.id].n / 10)); for (let j = 0; j < show && k < bags.length; j++, k++) { const b = bags[k]; b.material = bagMat(c); b.visible = true; b.position.set(R.x1 - 1.4 + ((j % 3) - 1) * .26, .7 + Math.floor(k / 6) * .8, Z - .55 + Math.floor(j / 3) * .05); } }
    for (; k < bags.length; k++) bags[k].visible = false; }
  const BM = {}; function bagMat(c) { if (BM[c.id]) return BM[c.id]; const cv = document.createElement('canvas'); cv.width = 64; cv.height = 96; const g = cv.getContext('2d');
    g.fillStyle = c.col; g.fillRect(0, 0, 64, 96); g.fillStyle = c.col2; g.fillRect(0, 34, 64, 26); g.fillStyle = c.col; g.font = '900 13px Impact, sans-serif'; g.textAlign = 'center'; g.fillText(c.name.split(' ')[0].toUpperCase(), 32, 52);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(6, 4, 8, 88); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (BM[c.id] = new THREE.MeshStandardMaterial({ map: t, roughness: .35, metalness: .25 })); }

  /* ---------- production: crates -> tumbler -> scale (timing) -> packing ---------- */
  let B = null;   // batch in progress
  const lvl = () => LAB[N.lab - 1] || LAB[0];
  function useStation(k) {
    if (!N.lab) { toast(`You don't run this spot yet. Buy the lab in THE NETWORK (${RANKS[LAB_RANK].name}, ${money(LAB_COST)})`, 2600); return; }
    const c = chip(N.cook); if (rankIdx() < c.rank) { N.cook = 'red'; }
    if (k === 'stash') { ctx.openApp(); tab = 'stash'; ctx.redraw(); return; }
    if (k === 'crates') { if (B) { toast('A batch is already going'); return; } const cc = chip(N.cook), cost = Math.round(lvl().batch * cc.base * .3);
      if (SAVE.cash < cost) { toast(`Supplies for ${cc.name} cost ${money(cost)}`); return; } SAVE.cash -= cost; N.stats.spent += cost; paintCash(); save();
      B = { step: 'tumble', prod: cc.id, t: 0 }; beep(520); toast(`Loaded supplies for ${lvl().batch} bags of ${cc.name} (-${money(cost)}). Run the tumbler`, 2400); return; }
    if (!B) { toast('Load supplies at the crates first'); return; }
    if (k === 'tumbler' && B.step === 'tumble') { B.step = 'tumbling'; B.t = 0; beep(440); return; }
    if (k === 'scale' && B.step === 'weigh') { B.step = 'weighing'; B.t = Math.random() * 3; return; }
    if (k === 'scale' && B.step === 'weighing') { const p = (Math.sin(B.t * 2.6) + 1) / 2; B.q = Math.max(40, Math.min(100, Math.round(100 - Math.abs(p - .5) * 170 + lvl().q))); B.step = 'pack'; beep(B.q > 85 ? 980 : 620); paintScale((B.q / 10).toFixed(2) + 'g'); toast(`Weighed: quality ${B.q}%${B.q > 90 ? ' · perfect' : B.q < 60 ? ' · sloppy' : ''}. Bag it at the packing table`, 2400); return; }
    if (k === 'pack' && B.step === 'pack') { B.step = 'packing'; B.t = 0; return; }
    const need = { tumble: 'TUMBLER', tumbling: 'TUMBLER', weigh: 'DIGITAL SCALE', weighing: 'DIGITAL SCALE', pack: 'PACKING TABLE', packing: 'PACKING TABLE' }[B.step]; toast(`Next: ${need}`);
  }
  function tickBatch(dt) {
    if (!B) { hud.classList.remove('on'); return; } hud.classList.add('on'); const c = chip(B.prod), near = (s) => Math.hypot(pl.x - ST[s].x, pl.z - ST[s].z) < 2.6;
    if (B.step === 'tumbling') { B.t += dt; drum.rotation.x += dt * 9; if (!near('tumbler')) { B.step = 'tumble'; toast('Stay at the tumbler'); }
      else if (B.t > 4.5) { if (Math.random() < lvl().fail) { log(`Tumbler jammed, ${c.name} batch ruined`); toast('💥 The tumbler jammed. Batch ruined', 2600); B = null; beep(160); N.stats.lost++; save(); return; } B.step = 'weigh'; beep(760); toast('Tumbled. Weigh it at the digital scale'); } }
    if (B.step === 'weighing') { B.t += dt; const p = (Math.sin(B.t * 2.6) + 1) / 2; paintScale((p * 9.99).toFixed(2) + 'g'); if (!near('scale')) B.step = 'weigh'; }
    if (B.step === 'packing') { B.t += dt; if (!near('pack')) { B.step = 'pack'; toast('Stay at the packing table'); }
      else if (B.t > 3) { const n = lvl().batch, I = N.inv[c.id]; I.q = Math.round((I.q * I.n + B.q * n) / (I.n + n)); I.n += n; N.heat = Math.min(100, N.heat + 5); N.stats.batches++; N.rep += 4; log(`Cooked ${n} bags of ${c.name} at ${B.q}%`); toast(`📦 ${n} bags of ${c.name} stashed (quality ${B.q}%)`, 2600); beep(880); B = null; save(); paintStash(); return; } }
    const bar = (f) => { const n = Math.max(0, Math.min(10, Math.round(f * 10))); return '▮'.repeat(n) + '▯'.repeat(10 - n); };
    hud.innerHTML = `<b>${c.name.toUpperCase()}</b> · ` + ({ tumble: 'Run the TUMBLER', tumbling: 'Tumbling ' + bar(B.t / 4.5), weigh: 'Weigh it at the DIGITAL SCALE', weighing: `Press USE when the needle is centred ${(() => { const p = (Math.sin(B.t * 2.6) + 1) / 2, i = Math.round(p * 10); return '▯'.repeat(i) + '◆' + '▯'.repeat(10 - i); })()}`, pack: 'Bag it at the PACKING TABLE', packing: 'Packing ' + bar(B.t / 3) })[B.step];
  }

  /* ---------- street orders ---------- */
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  function newOrder(big) {
    const r = rankIdx(), pool = CHIPS.filter((c) => c.rank <= r), c = rnd(pool), pers = rnd(PERSONAS), cap = RANKS[r].max;
    const qty = Math.max(1, Math.round((big ? .7 + Math.random() * .3 : .15 + Math.random() * .55) * cap)), meet = city.randomSidewalk();
    const undercover = pressure() >= 4 && Math.random() < .25;
    const o = { id: Math.random().toString(36).slice(2, 8), name: rnd(NAMES), pers: pers.id, look: Math.floor(Math.random() * LOOKS.length), prod: c.id, qty, each: Math.round(price(c) * pers.mult * (big ? 1.6 : 1)), meet: { x: meet.x, z: meet.z }, ttl: 150, state: 'new', undercover, big: !!big };
    N.orders.push(o); log(`${o.name} wants ${qty} ${c.name}`); beep(1046); setTimeout(() => beep(1318), 120); ctx.notify(`🕸️ ${o.name}: ${qty}× ${c.name} for ${money(o.qty * o.each)}`);
  }
  const custs = new Map();   // order id -> NPC at the meet spot
  function accept(id) { const o = N.orders.find((q) => q.id === id); if (!o || o.state !== 'new') return; if (N.orders.filter((q) => q.state === 'active').length >= 2) { toast('Finish an active deal first'); return; } o.state = 'active'; o.ttl = 260; ctx.pin(o.meet.x, o.meet.z, 'Meet ' + o.name); save(); }
  function decline(id) { N.orders = N.orders.filter((q) => q.id !== id || q.state !== 'new'); }
  const canSendCrew = () => Boolean(SAVE.crew && ctx.canDispatchCrew?.() !== false);
  const onCrewRun = () => N.orders.find(o => o.state === 'crew');
  const secondsLeft = seconds => Math.max(0, Math.ceil(seconds)) + 's';
  const crewETA = order => secondsLeft((order.delivery.due - Date.now()) / 1000);
  let courier = null;
  function clearCourier() {
    if (!courier) return;
    PEOPLE.delete(courier.p.root); scene.remove(courier.p.root); courier = null;
  }
  function dispatch(id) {
    const o = N.orders.find(q => q.id === id);
    const result = sendChipRunner(N, o, canSendCrew() ? SAVE.crew : null);
    if (result !== 'sent') {
      const messages = { noCrew: 'You need an available crew to send a runner.', busy: 'Your runner is already on a delivery.', stock: 'Not enough stock for this order.', unavailable: 'This order is no longer available.' };
      toast(messages[result]); return;
    }
    const cu = custs.get(id);
    if (cu) { PEOPLE.delete(cu.p.root); scene.remove(cu.p.root); custs.delete(id); }
    log(`Crew dispatched to ${o.name} with ${o.qty} ${chip(o.prod).name}`);
    save(); paintStash(); toast(`Crew runner dispatched to ${o.name}.`);
  }
  function recall(id, swappedCrews = false) {
    const o = N.orders.find(q => q.id === id);
    if (!o?.delivery || (!swappedCrews && o.delivery.due <= Date.now()) || !recallChipRunner(N, o)) return;
    clearCourier();
    log(`Recalled the runner for ${o.name}; stock returned`);
    save(); paintStash(); toast(swappedCrews ? 'Delivery recalled after crew change. Stock returned.' : 'Runner recalled. Stock returned.');
  }
  function courierTick(dt, order, seconds) {
    if (seconds > 5 || Math.hypot(pl.x - order.meet.x, pl.z - order.meet.z) > 38 || Math.abs(pl.y - .25) > 3) { clearCourier(); return; }
    if (!courier) {
      const at = [[5,0],[0,5],[-5,0],[0,-5]].map(([x,z]) => ({ x: order.meet.x + x, z: order.meet.z + z }))
        .find(q => !city.collide({ ...q }, .35, 0).hit && !city.blocked(q.x, q.z, order.meet.x, order.meet.z));
      if (!at) return;
      const p = makePerson({ ...LOOKS[0], topCol: SAVE.crewCol || '#9ff5ff', capCol: SAVE.crewCol || '#9ff5ff' });
      p.root.name = 'Crew Chip Runner'; scene.add(p.root); courier = { p, at };
    }
    const { p, at } = courier, k = Math.max(0, Math.min(1, 1 - seconds / 5));
    const x = at.x + (order.meet.x - at.x) * k, z = at.z + (order.meet.z - at.z) * k;
    p.root.position.set(x, city.groundAt(x, z), z);
    p.root.rotation.y = Math.atan2(order.meet.x - at.x, order.meet.z - at.z);
    animPerson(p, 1.05, dt);
  }
  function tickCrew(dt) {
    const o = onCrewRun();
    if (!o) { clearCourier(); return; }
    if (o.delivery.crew !== SAVE.crew) { recall(o.id, true); ctx.redraw(); return; }
    const now = Date.now(), seconds = (o.delivery.due - now) / 1000;
    if (seconds > 0) { courierTick(dt, o, seconds); return; }
    const c = chip(o.prod), before = rankIdx();
    const outcome = settleChipRunner(N, o, c, now, ck.immune());
    if (!outcome) return;
    clearCourier();
    if (outcome.status === 'paid') {
      SAVE.cash += outcome.cash;
      log(`Crew delivered ${o.qty} ${c.name} to ${o.name} for ${money(outcome.cash)}`);
      toast(`Crew delivery complete: +${money(outcome.cash)} · +${outcome.rep} rep`, 2600);
      paintCash(); beep(880);
    } else {
      const seized = outcome.status === 'seized';
      log(`Crew delivery to ${o.name} failed: ${o.qty} ${c.name} ${seized ? 'seized' : 'lost'}`);
      toast(seized ? 'Crew delivery was a setup. Stock seized; pressure increased.' : 'Buyer ran off with the crew delivery.', 3000);
    }
    save(); ctx.redraw();
    if (rankIdx() > before) { const RR = RANKS[rankIdx()]; toast(`⬆ RANK UP: ${RR.name.toUpperCase()} · ${RR.unlock}`, 4200); beep(1318); }
  }
  const cornerChipStock = () => CHIPS.reduce((total, c) => {
    const n = N.inv[c.id]?.n;
    return total + (Number.isSafeInteger(n) && n > 0 ? n : 0);
  }, 0);
  function sellCornerChip() {
    // Runner inventory is already reserved out of the shared stash.
    const c = CHIPS.find(({ id }) => Number.isSafeInteger(N.inv[id]?.n) && N.inv[id].n > 0);
    if (!c) return null;
    const I = N.inv[c.id];
    const each = price(c);
    const quality = Number.isFinite(I.q) ? Math.max(0, Math.min(100, I.q)) : 70;
    const result = chipSaleQuote({ qty: 1, each: Number.isFinite(each) && each > 0 ? each : c.base }, c, quality, .85);
    I.n--;
    N.stats.earned += result.cash;
    N.stats.deals++;
    N.rep += result.rep;
    N.heat = Math.min(100, N.heat + 1);
    log(`Corner crew sold 1 ${c.name} for ${money(result.cash)}`);
    paintStash();
    // Corner Sales credits cash and saves the complete transaction once.
    return result;
  }
  function hand(o) {
    const c = chip(o.prod), I = N.inv[c.id], P = PERSONAS.find((p) => p.id === o.pers), cu = custs.get(o.id);
    if (o.state !== 'active' || !N.orders.includes(o) || !cu) return;
    if (I.n < o.qty) { toast(`You need ${o.qty} bags of ${c.name} (you have ${I.n})`); return; }
    I.n -= o.qty; paintStash();
    if (o.undercover && !ck.immune()) { log(`${o.name} was undercover. Lost ${o.qty} ${c.name}`); N.stats.lost++; ck.crime(2, 'Selling to an undercover officer', 'net' + o.id); chatter.say(cu.p, "Police! Don't move!"); toast('🚨 It was a setup. Product confiscated', 3000); N.heat = Math.min(100, N.heat + 15); finish(o); return; }
    if (o.pers === 'flaky' && Math.random() < .12) { log(`${o.name} ran off with ${o.qty} ${c.name}`); N.stats.lost++; chatter.say(cu.p, 'Later!'); cu.run = 1; toast(`${o.name} snatched the bags and ran`, 2600); finish(o, true); return; }
    const { cash: pay, rep: gain } = chipSaleQuote(o, c, I.q); SAVE.cash += pay; N.stats.earned += pay; N.stats.deals++; paintCash();
    const before = rankIdx(); N.rep += gain; N.heat = Math.min(100, N.heat + 4 + o.qty * .25);
    chatter.say(cu.p, rnd(P.line)); handoff(cu, c); beep(880); toast(`💵 ${money(pay)} from ${o.name} · +${gain} rep`, 2400); log(`Sold ${o.qty} ${c.name} to ${o.name} for ${money(pay)}`);
    if (rankIdx() > before) { const RR = RANKS[rankIdx()]; toast(`⬆ RANK UP: ${RR.name.toUpperCase()} · ${RR.unlock}`, 4200); beep(1318); }
    finish(o, true);
  }
  // the handover: a bag flies to them, a stack of cash flies back
  const FLY = [];
  function handoff(cu, c) { const bag = add(bagGeo, bagMat(c), pl.x, 1.2, pl.z), cash = add(new THREE.BoxGeometry(.22, .06, .12), M('#3fae5a'), cu.x, 1.2, cu.z); FLY.push({ o: bag, a: { x: pl.x, z: pl.z }, b: cu, t: 0 }, { o: cash, a: { x: cu.x, z: cu.z }, b: pl, t: 0 }); }
  function finish(o, leave) { o.state = 'done'; N.orders = N.orders.filter((q) => q.id !== o.id); const cu = custs.get(o.id); if (cu) { cu.leave = leave ? 6 : 1.5; } save(); }

  /* ---------- in-world prompts (called from the game's USE logic) ---------- */
  function target() {
    if (Math.hypot(pl.x - R.cx, pl.z - (R.fz + R.D / 2)) < 16 && Math.abs(pl.y - .25) < 1.5) for (const k of Object.keys(ST)) if (Math.hypot(pl.x - ST[k].x, pl.z - ST[k].z) < 2.2) return { name: 'USE ' + ST[k].name, use: () => useStation(k) };
    for (const [id, cu] of custs) { const o = N.orders.find((q) => q.id === id); if (o && o.state === 'active' && !cu.leave && Math.hypot(pl.x - cu.x, pl.z - cu.z) < 2.4) return { name: 'HAND OVER', use: () => hand(o) }; }
    return null;
  }

  /* ---------- the world ticks: orders, customers, market, pressure, events ---------- */
  let orderT = 20, marketT = 240, evT = 120, saveT = 0;
  function tick(dt) {
    tickBatch(dt); tickCrew(dt);
    for (let i = FLY.length - 1; i >= 0; i--) { const f = FLY[i]; f.t += dt / .6; const k = Math.min(1, f.t); f.o.position.set(f.a.x + (f.b.x - f.a.x) * k, 1.2 + Math.sin(k * Math.PI) * .6, f.a.z + (f.b.z - f.a.z) * k); f.o.rotation.y += dt * 8; if (f.t >= 1.2) { scene.remove(f.o); FLY.splice(i, 1); } }
    orderT -= dt; const r = rankIdx(), open = N.orders.filter((q) => q.state !== 'done').length;
    if (orderT <= 0) { orderT = 45 + Math.random() * 45; if (open < RANKS[r].orders && (N.stats.deals > 0 || CHIPS.some((c) => N.inv[c.id].n > 0) || N.lab)) newOrder(Math.random() < .08 && r >= 2); }
    for (const o of [...N.orders]) { if (o.state === 'crew') continue; o.ttl -= dt; if (o.ttl <= 0) { if (o.state === 'active') { log(`${o.name} got tired of waiting`); N.rep = Math.max(0, N.rep - 5); } finish(o); } }
    // customers appear at the meet spot when you get close
    for (const o of N.orders) if (o.state === 'active' && !custs.has(o.id) && Math.hypot(pl.x - o.meet.x, pl.z - o.meet.z) < 120) { const p = makePerson(LOOKS[o.look]); p.root.traverse((m) => { if (m.isMesh) m.castShadow = false; }); p.root.position.set(o.meet.x, .31, o.meet.z); scene.add(p.root); custs.set(o.id, { p, x: o.meet.x, z: o.meet.z }); }
    for (const [id, cu] of custs) { const face = Math.atan2(pl.x - cu.x, pl.z - cu.z);
      if (cu.leave !== undefined) { cu.leave -= dt; const sp = cu.run ? 5 : 1.3; cu.x += Math.sin(cu.p.root.rotation.y) * sp * dt; cu.z += Math.cos(cu.p.root.rotation.y) * sp * dt; if (cu.leave > 5.5) cu.p.root.rotation.y = face + Math.PI; cu.p.root.position.set(cu.x, .31, cu.z); animPerson(cu.p, sp, dt); if (cu.leave <= 0) { scene.remove(cu.p.root); custs.delete(id); } }
      else { cu.p.root.rotation.y += Math.atan2(Math.sin(face - cu.p.root.rotation.y), Math.cos(face - cu.p.root.rotation.y)) * Math.min(1, dt * 3); animPerson(cu.p, 0, dt); } }
    // market drifts; booms and crashes
    marketT -= dt; if (marketT <= 0) { marketT = 240; for (const c of CHIPS) N.market[c.id] = Math.max(.6, Math.min(1.6, N.market[c.id] * (.9 + Math.random() * .2)));
      if (Math.random() < .35) { const c = rnd(CHIPS), boom = Math.random() < .5; N.market[c.id] = Math.max(.6, Math.min(1.8, N.market[c.id] * (boom ? 1.5 : .65))); log(`${boom ? 'Demand spike' : 'Market crash'}: ${c.name} ${boom ? '+50%' : '-35%'}`); ctx.notify(`🕸️ ${boom ? '📈 Demand spike' : '📉 Market crash'}: ${c.name}`); } save(); }
    // pressure cools slowly; at level 5 the police hit the lab
    N.heat = Math.max(0, N.heat - dt * .015);
    evT -= dt; if (evT <= 0) { evT = 90 + Math.random() * 120;
      if (N.heat >= 95 && N.lab && !ck.immune()) { let lost = 0; for (const c of CHIPS) { const k = Math.floor(N.inv[c.id].n * .4); N.inv[c.id].n -= k; lost += k; } const fine = Math.min(SAVE.cash, 400 + rankIdx() * 250); SAVE.cash -= fine; N.heat = 45; paintCash(); paintStash(); log(`Police raided STORAGE 24: ${lost} bags seized, ${money(fine)} fine`); ctx.notify(`🚨 Police raided STORAGE 24 · ${lost} bags seized · ${money(fine)} fine`); save(); }
      else if (N.lab && Math.random() < .12 && CHIPS.some((c) => N.inv[c.id].n > 5)) { const c = rnd(CHIPS.filter((q) => N.inv[q.id].n > 5)), k = Math.ceil(N.inv[c.id].n * .15); N.inv[c.id].n -= k; paintStash(); log(`Someone lifted ${k} ${c.name} from the stash`); ctx.notify(`🕸️ ${k} bags of ${c.name} went missing from the stash`); save(); } }
    saveT += dt; if (saveT > 10) { saveT = 0; save(); }
  }

  /* ---------- THE NETWORK app ---------- */
  function ordersRevision() {
    if (tab !== 'orders') return null;
    // Clock text changes independently so a timer refresh keeps the active buttons and scroll position.
    return JSON.stringify([N.rep, pressure(), N.lab, Boolean(SAVE.crew), canSendCrew(),
      CHIPS.map(c => N.inv[c.id].n), N.orders.map(o => [o.id, o.state])]);
  }
  function refreshOrders(root) {
    const runner = onCrewRun();
    const eta = root.querySelector('[data-ncrew-eta]');
    if (runner && eta) {
      const value = crewETA(runner);
      if (eta.textContent !== value) eta.textContent = value;
    }
    for (const label of root.querySelectorAll('[data-norder-ttl]')) {
      const order = N.orders.find(o => o.id === label.dataset.norderTtl);
      if (!order) continue;
      const value = secondsLeft(order.ttl);
      if (label.textContent !== value) label.textContent = value;
    }
  }
  function html() {
    const r = rankIdx(), RR = RANKS[r], nx = RANKS[r + 1], p = pressure(), f = nx ? (N.rep - RR.rep) / (nx.rep - RR.rep) : 1;
    let h = `<div class="netApp"><div class="nh"><span class="nt">THE NETWORK</span><span class="nr">${RR.name.toUpperCase()}</span></div>
      <div class="nbar"><i style="width:${Math.round(f * 100)}%"></i></div><div class="nh"><small style="color:#8e8ea8;font-size:10px">${N.rep} rep${nx ? ' · ' + (nx.rep - N.rep) + ' to ' + nx.name : ' · top of the city'}</small><span class="np">POLICE ${[1, 2, 3, 4, 5].map((i) => `<s class="${i <= p ? 'on' : ''}"></s>`).join('')}</span></div>
      <div class="ntabs">${['orders', 'stash', 'plug', 'market', 'empire'].map((t) => `<button class="${tab === t ? 'on' : ''}" data-nt="${t}">${t.toUpperCase()}</button>`).join('')}</div>`;
    if (tab === 'orders') { const list = N.orders.filter((o) => o.state !== 'done');
      if (!list.length) h += `<div class="nc"><small>${CHIPS.some((c) => N.inv[c.id].n > 0) || N.lab ? 'No orders right now. Your phone buzzes when someone wants something.' : 'Nobody knows you yet. Pick up a few bags from the plug at STORAGE 24 and orders will start coming in.'}</small></div>`;
      const busy = Boolean(onCrewRun()), permitted = canSendCrew();
      h += '<div class="nc"><b>Crew deliveries</b><small>Send one NPC runner at a time. A successful crew delivery pays 85% of the normal sale.</small></div>';
      for (const o of list) { const c = chip(o.prod), P = PERSONAS.find((q) => q.id === o.pers), have = N.inv[c.id].n;
        if (o.state === 'crew') {
          h += `<div class="nc"><b>${o.name} · Crew en route</b><small>${o.qty}× ${c.name} · stock reserved · ETA <span data-ncrew-eta>${crewETA(o)}</span></small><button class="nbtn alt" data-ncancel="${o.id}">RECALL RUNNER</button></div>`;
          continue;
        }
        const short = o.qty - have;
        const blocked = !SAVE.crew ? 'Join or create a crew to send a runner.' :
          !permitted ? 'Crew dispatch is unavailable right now.' : busy ? 'Your runner is on another delivery.' :
          short > 0 ? `Need ${short} more ${c.name} bag${short === 1 ? '' : 's'}.` : '';
        const send = `<button class="nbtn alt" data-ncrew="${o.id}" ${blocked ? 'disabled' : ''}>SEND CREW</button>${blocked ? `<small>${blocked}</small>` : ''}`;
        h += `<div class="nc"><b>${o.name}</b> <small style="display:inline;color:#ffd60a">${P.label}${o.big ? ' · BIG ORDER' : ''}</small><div class="msg">"${o.qty}× ${c.name}. ${rnd(P.line)}"</div><small><span class="chip" style="background:${c.col}"></span>${o.qty} bags · ${money(o.each)} each · ${money(o.qty * o.each)} · you have ${have} · <span data-norder-ttl="${o.id}">${secondsLeft(o.ttl)}</span></small>
          ${o.state === 'new' ? `<button class="nbtn" data-na="${o.id}">ACCEPT</button><button class="nbtn alt" data-nd="${o.id}">PASS</button>${send}` : `<button class="nbtn" data-np="${o.id}">ROUTE TO ${o.name.toUpperCase()}</button>${send}<small>Meet them and press USE to hand it over.</small>`}</div>`; } }
    if (tab === 'stash') { h += `<div class="nc"><b>Stash</b><small>Bags · average quality</small>${CHIPS.map((c) => `<small><span class="chip" style="background:${c.col}"></span>${c.name}: <b>${N.inv[c.id].n}</b> bags · ${N.inv[c.id].q}% ${r < c.rank ? '· 🔒 ' + RANKS[c.rank].name : ''}</small>`).join('')}</div>`;
      if (N.lab) { const pool = CHIPS.filter((c) => c.rank <= r); h += `<div class="nc"><b>Lab · STORAGE 24 · level ${N.lab}</b><small>${lvl().batch} bags per batch · jam chance ${Math.round(lvl().fail * 100)}%</small><small>Cooking next:</small>${pool.map((c) => `<button class="nbtn ${N.cook === c.id ? '' : 'alt'}" data-ncook="${c.id}">${c.name}</button>`).join('')}`;
        const nl = LAB[N.lab]; if (nl) h += `<br><button class="nbtn" data-nup="1" ${r < nl.rank || SAVE.cash < nl.cost ? 'disabled' : ''}>UPGRADE ${money(nl.cost)} · ${RANKS[nl.rank].name}</button>`; h += `<button class="nbtn alt" data-nlab="1">ROUTE TO LAB</button></div>`; }
      else h += `<div class="nc"><b>The lab: STORAGE 24</b><small>Cook your own bags by hand: supplies, tumbler, scale, packing. Needs ${RANKS[LAB_RANK].name}.</small><button class="nbtn" data-nbuy="1" ${r < LAB_RANK || SAVE.cash < LAB_COST ? 'disabled' : ''}>BUY ${money(LAB_COST)}</button><button class="nbtn alt" data-nlab="1">ROUTE</button></div>`; }
    if (tab === 'plug') { h += `<div class="nc"><b>The Plug: Dex</b><small>Wholesale bags, 60% of street price. Pick up at STORAGE 24.</small></div>`;
      for (const c of CHIPS.filter((q) => q.rank <= r)) { const w = Math.round(price(c) * .6); h += `<div class="nc"><span class="chip" style="background:${c.col}"></span><b>${c.name}</b><small>${c.rar} · street ${money(price(c))} · wholesale ${money(w)}</small><button class="nbtn" data-nbag="${c.id}:5" ${SAVE.cash < w * 5 ? 'disabled' : ''}>5 bags ${money(w * 5)}</button><button class="nbtn alt" data-nbag="${c.id}:10" ${SAVE.cash < w * 10 ? 'disabled' : ''}>BUNDLE (10) ${money(w * 10)}</button></div>`; } }
    if (tab === 'market') h += `<div class="nc"><b>Street prices</b>${CHIPS.map((c) => `<small><span class="chip" style="background:${c.col}"></span>${c.name} · ${c.rar} · <b>${money(price(c))}</b> ${N.market[c.id] > 1.15 ? '📈 hot' : N.market[c.id] < .85 ? '📉 cold' : ''}</small>`).join('')}</div>`;
    if (tab === 'empire') { h += `<div class="nc"><b>Empire</b><small>Deals ${N.stats.deals} · revenue ${money(N.stats.earned)} · spent ${money(N.stats.spent)} · batches ${N.stats.batches} · losses ${N.stats.lost}</small><small>Police pressure ${p}/5 · heat ${Math.round(N.heat)}%</small><button class="nbtn alt" data-nlow="1" ${N.heat < 10 ? 'disabled' : ''}>LAY LOW ${money(Math.round(300 + N.heat * 12))}</button></div>`;
      h += `<div class="nc"><b>Ranks</b>${RANKS.map((R2, i) => `<small>${i <= r ? '✅' : '🔒'} ${R2.name} · ${R2.rep} rep · ${R2.unlock}</small>`).join('')}</div><div class="nc"><b>Activity</b>${N.log.slice(0, 8).map((l) => `<div class="msg">${l.t}</div>`).join('') || '<small>Quiet so far.</small>'}</div>`; }
    return h + '</div>';
  }
  function bind(el) { const go = (sel, fn) => el.querySelectorAll(sel).forEach((b) => (b.onclick = () => { fn(b); ctx.redraw(); }));
    go('[data-nt]', (b) => (tab = b.dataset.nt)); go('[data-na]', (b) => accept(b.dataset.na)); go('[data-nd]', (b) => decline(b.dataset.nd));
    go('[data-ncrew]', (b) => dispatch(b.dataset.ncrew)); go('[data-ncancel]', (b) => recall(b.dataset.ncancel));
    go('[data-np]', (b) => { const o = N.orders.find((q) => q.id === b.dataset.np); if (o) ctx.pin(o.meet.x, o.meet.z, 'Meet ' + o.name); });
    go('[data-ncook]', (b) => { N.cook = b.dataset.ncook; save(); }); go('[data-nlab]', () => ctx.pin(R.cx, R.fz - 2, 'STORAGE 24'));
    go('[data-nbuy]', () => { if (N.lab || rankIdx() < LAB_RANK || SAVE.cash < LAB_COST) return; SAVE.cash -= LAB_COST; N.stats.spent += LAB_COST; N.lab = 1; paintCash(); save(); toast('🕸️ STORAGE 24 is yours. Load supplies at the crates to start a batch', 3200); });
    go('[data-nup]', () => { const nl = LAB[N.lab]; if (!nl || rankIdx() < nl.rank || SAVE.cash < nl.cost) return; SAVE.cash -= nl.cost; N.stats.spent += nl.cost; N.lab++; paintCash(); save(); toast(`Lab upgraded to level ${N.lab}`); });
    go('[data-nbag]', (b) => { const [id, q] = b.dataset.nbag.split(':'), c = chip(id), n = +q, w = Math.round(price(c) * .6) * n; if (rankIdx() < c.rank || SAVE.cash < w) return; if (Math.hypot(pl.x - R.cx, pl.z - (R.fz + R.D / 2)) > 18) { toast('Pick up from Dex at STORAGE 24'); ctx.pin(R.cx, R.fz - 2, 'STORAGE 24'); return; }
      SAVE.cash -= w; N.stats.spent += w; const I = N.inv[id]; I.q = Math.round((I.q * I.n + 72 * n) / (I.n + n)); I.n += n; N.heat = Math.min(100, N.heat + 1); paintCash(); paintStash(); save(); toast(`Picked up ${n} bags of ${c.name}`); if (orderT > 12) orderT = 12; });
    go('[data-nlow]', () => { const cst = Math.round(300 + N.heat * 12); if (SAVE.cash < cst) { toast(`Need ${money(cst)}`); return; } SAVE.cash -= cst; N.heat = Math.max(0, N.heat - 50); paintCash(); save(); toast('Laying low. Police pressure down'); }); }

  paintStash();
  return { paintStash, cornerChipStock, sellCornerChip, forceOrder: (big) => newOrder(big), get dbg() { return { orderT: +orderT.toFixed(1), marketT: +marketT.toFixed(1) }; }, tick, html, bind, target, ordersRevision, refreshOrders, get badge() { return N.orders.filter((o) => o.state === 'new').length; }, lab, N };
}
