/* Crew operations: illegal businesses your crew runs out of districts it owns.
   CHOP SHOP     steal a car, stop it at your garage: stripped for cash on the spot
   KNOCKOFF KICKS order materials, make sneakers in the basement, and sell at the register or on a wholesale run
   DICE DEN      earns cash by itself, more for every district your crew holds
   SMUGGLING     run crates in from out of town, sell them on hot delivery runs
   Production and sales raise HEAT; at 100 the police shake the spot down and take part of the stock (lay low to cool it).
   Lose the district and the operation shuts until you take it back. Production continues up to 2 h while you're away. */
import { THREE } from '../games/citykit/citykit.js?v=46';
import { createKicksBusiness, KICKS_RULES } from './kicks-business.js?v=2';
import { KICKS_ADDRESS } from './kicks-store.js?v=2';

export const OPS = {
  chop: { name: 'Chop Shop', icon: '🔧', cost: 2500, slot: 12, col: '#ff8a3d', blurb: 'Steal a car and stop it at your garage. It gets stripped for cash.' },
  kicks: { name: 'Knockoff Kicks', icon: '👟', cost: 4000, col: '#22e6ff', blurb: 'Order materials, make shoes in the basement, and sell them at your own checkout counter.', max: KICKS_RULES.stockLimit, per: 12, run: 18 },
  den: { name: 'Back-Room Dice Den', icon: '🎲', cost: 3000, slot: 38, col: '#ff3b5c', blurb: 'Runs itself. Earns more for every district your crew holds.', max: 2500 },
  smug: { name: 'Smuggling Warehouse', icon: '📦', cost: 6000, slot: 50, col: '#9b5de5', blurb: 'Bring crates in from out of town, then sell them on risky runs.', max: 12, per: 250, run: 420 },
};
const KEYS = Object.keys(OPS);
const COOL_MS = 60000, COOL_HEAT = 60;

export function chopCoolState(shop, now = Date.now()) {
  const c = shop?.cooling;
  if (!c || !Number.isFinite(c.startedAt) || !Number.isFinite(c.until) ||
      !Number.isFinite(c.startHeat) || c.until - c.startedAt !== COOL_MS) return null;
  const elapsed = Math.min(COOL_MS, Math.max(0, now - c.startedAt));
  return { remaining: COOL_MS - elapsed, heat: Math.max(0, c.startHeat - COOL_HEAT * elapsed / COOL_MS) };
}

export function startChopCooling(shop, now = Date.now()) {
  if (!shop || !(shop.heat > 0) || chopCoolState(shop, now)?.remaining) return false;
  shop.cooling = { startedAt: now, until: now + COOL_MS, startHeat: shop.heat };
  return true;
}

export function applyChopCooling(shop, now = Date.now()) {
  if (!shop?.cooling) return 'open';
  const c = chopCoolState(shop, now);
  if (c) shop.heat = c.heat;
  if (c?.remaining) return 'closed';
  delete shop.cooling;
  return c ? 'reopened' : 'open';
}

export function installOps(ctx) {
  const { scene, city, ck, SAVE, save, toast, money, paintCash, DISTRICTS } = ctx;
  const S = (SAVE.ops ||= { list: {}, last: Date.now() });
  const props = {}, places = {};
  const dOf = (o) => DISTRICTS.find((d) => d.id === o.d);
  const live = (o) => o && ctx.isMine(o.d);
  const spot = (d, k) => ({ x: d.L.x0 + 3.6, z: d.L.z0 + OPS[k].slot });
  const pickup = (d, k) => {
    if (k === 'kicks') return KICKS_ADDRESS;
    const p = spot(d, k);
    return { x: p.x - 2.6, z: p.z };
  };
  const kicksOpen = () => !!live(S.list.kicks);
  const kicks = createKicksBusiness({ SAVE, getOperation: () => S.list.kicks, isOpen: live, crew: ctx.crew, save });

  /* ---------- the spot in the world: a prop on the district's sidewalk + a USE point ---------- */
  const M = (c, r = .7, m = 0, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e || '#000', emissiveIntensity: e ? .8 : 0 });
  function build(k) {
    if (k === 'kicks') return;
    unbuild(k); const o = S.list[k], d = dOf(o); if (!d) return; const p = spot(d, k), g = new THREE.Group(); g.position.set(p.x, .25, p.z); scene.add(g);
    const box = (w, h, dd, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
    if (k === 'chop') { box(2.6, 4, 6, M('#2c2f36', .6, .3), 0, 2, 0); for (let i = 0; i < 9; i++) box(.06, .32, 4.6, M(i % 2 ? '#8d939b' : '#6c727a', .4, .6), -1.33, .5 + i * .38, 0); box(.1, .5, 3.4, M('#ff8a3d', .4, 0, '#ff8a3d'), -1.36, 4.1, 0); }
    if (k === 'den') { box(2.4, 3.4, 3.6, M('#2a1f24'), 0, 1.7, 0); box(.1, 2.2, 1.1, M('#5a1a22', .5), -1.25, 1.1, 0); const bulb = box(.25, .25, .25, M('#ff3b30', .4, 0, '#ff2010'), -1.4, 2.5, 0); bulb.material.emissiveIntensity = 1.4; }
    if (k === 'smug') { const c = box(2.4, 2.6, 6, M('#3d6b8f', .55, .4), 0, 1.3, 0); for (let i = 0; i < 12; i++) box(2.45, 2.5, .06, M('#335a78', .6, .4), 0, 1.3, -2.8 + i * .5); box(.1, 2.4, 2.3, M('#2a4a63', .5, .5), -1.25, 1.25, 0); void c; }
    city.solid(p.x - 1.4, p.z - 3.1, p.x + 1.4, p.z + 3.1, 3, 'prop'); props[k] = g;
    const P = { id: 'op_' + k, name: OPS[k].name, kind: 'op', x: p.x - 2.6, z: p.z, icon: OPS[k].icon, color: OPS[k].col, label: OPS[k].name.toUpperCase(), onOpen: () => collect(k) };
    ck.PLACES.push(P); places[k] = P;
  }
  function unbuild(k) { if (props[k]) { scene.remove(props[k]); props[k] = null; } if (places[k]) { const i = ck.PLACES.indexOf(places[k]); if (i >= 0) ck.PLACES.splice(i, 1); places[k] = null; } }

  /* ---------- production ---------- */
  function produce(o, k, dt, offline) {
    const T = OPS[k];
    if (k === 'den') { const owned = DISTRICTS.filter((d) => ctx.isMine(d.id)).length; o.stock = Math.min(T.max, o.stock + dt / 60 * (10 + 5 * owned)); o.heat += dt * .012; }
    if (offline) o.heat = Math.min(95, o.heat);
  }
  {
    const now = Date.now(), away = Math.min(7200, (now - (S.last || now)) / 1000);
    const chopRestored = applyChopCooling(S.list.chop, now);
    if (away > 30) for (const k of KEYS) { const o = S.list[k]; if (live(o) && (k !== 'chop' || chopRestored === 'open')) produce(o, k, away, true); }
    S.last = now;
    if (chopRestored === 'reopened') save();
    if (kicks.advance()) paintCash();
  }

  function collect(k) {
    const o = S.list[k]; if (!o) return;
    if (!live(o)) { toast(`Shut down: take ${dOf(o)?.name || 'the district'} back first`); return; }
    if (k === 'chop') {
      const cool = chopCoolState(o);
      toast(cool?.remaining ? `Chop Shop cooling down · reopens in ${Math.ceil(cool.remaining/1000)}s` : 'Chop Shop: stop a stolen car right here to strip it');
      return;
    }
    const val = k === 'den' ? Math.floor(o.stock) : Math.floor(o.stock) * OPS[k].per;
    if (val <= 0) { toast(k === 'kicks' ? 'Make pairs in the basement or order supplies from the Kicks app.' : k === 'smug' ? 'No crates. Do a supply run from the Ops app' : 'Nothing to collect yet'); return; }
    o.stock -= k === 'den' ? val : Math.floor(o.stock); SAVE.cash += val; o.earned = (o.earned || 0) + val; save(); paintCash(); ctx.beep(880);
    toast(`${OPS[k].icon} ${OPS[k].name}: collected ${money(val)}${k !== 'den' ? ' (wholesale)' : ''}`, 2200);
  }
  function buy(k) {
    const T = OPS[k]; if (S.list[k]) return;
    const d = ctx.nearestMine(); if (!d) { toast('Your crew needs a district first. Take one over from its corner'); return; }
    if (SAVE.cash < T.cost) { toast(`Need ${money(T.cost)}`); return; }
    SAVE.cash -= T.cost; S.list[k] = { d: d.id, stock: 0, sup: 0, heat: 0, earned: 0 }; if (k === 'smug') S.list[k].stock = 2;
    save(); paintCash(); build(k); toast(k === 'kicks' ? 'Knockoff Kicks is yours. Order kits in the Kicks app, then take the freight lift downstairs.' : `${T.icon} ${T.name} open in ${d.name}`, 2600); ctx.beep(700);
  }
  function coolChop() {
    const o = S.list.chop;
    if (!live(o)) { toast('You need to control the Chop Shop district.'); return; }
    if (applyChopCooling(o) === 'closed' || !startChopCooling(o)) return;
    save(); toast('Chop Shop closed for 60s. Only shop heat goes down.', 2700);
  }
  function layLow(k) {
    const o = S.list[k]; if (!live(o)) { toast('Operation is shut down'); return; }
    if (k === 'chop' && applyChopCooling(o) === 'closed') { toast('The Chop Shop is already cooling down'); return; }
    if (!(o.heat > 5)) return;
    const c = Math.round(250 + o.heat * 5); if (SAVE.cash < c) { toast(`Need ${money(c)} to lay low`); return; }
    SAVE.cash -= c; o.heat = Math.max(0, o.heat - 60); save(); paintCash(); toast(`${OPS[k].name} is laying low · up to 60 heat removed`);
  }
  function supplyRun(k) {
    if (k !== 'smug') return;
    const o = S.list[k]; if (!live(o)) { toast('Operation is shut down'); return; } const d = dOf(o), p = spot(d, k);
    let from; do from = city.randomSidewalk(); while (Math.hypot(from.x - p.x, from.z - p.z) < 220);
    ctx.startRun({ name: `${OPS[k].icon} SUPPLY RUN`, from, to: pickup(d, k), limit: 150, stars: 1, pickMsg: 'Crates loaded. Somebody saw you',
      done: () => { o.stock = Math.min(OPS.smug.max, o.stock + 3); o.heat += 12; save(); return 0; }, msg: '+3 CRATES' });
  }
  function sellRun(k) {
    const o = S.list[k]; if (!live(o)) { toast('Operation is shut down'); return; }
    const offered = Math.floor(o.stock); if (!offered) { toast('Nothing to sell yet'); return; }
    const from = pickup(dOf(o), k); let to, loaded = 0;
    do to = city.randomSidewalk(); while (Math.hypot(to.x - from.x, to.z - from.z) < 240);
    ctx.startRun({ name: `${OPS[k].icon} SELL RUN`, from, to, limit: 140, stars: k === 'smug' ? 2 : 1, pickMsg: 'Product loaded. Watch for cops',
      take: () => { loaded = live(o) ? Math.min(offered, Math.floor(o.stock)) : 0; if (!loaded) return false; o.stock -= loaded; save(); },
      done: () => { const pay = loaded * OPS[k].run; o.earned = (o.earned || 0) + pay; o.heat += 10; save(); return pay; }, fail: () => { toast('The product is gone'); }, msg: 'SOLD' });
  }
  // stopping a stolen car at your chop shop strips it
  function tryChop(px, pz, speed, stolen) {
    const o = S.list.chop; if (!live(o) || !stolen || Math.abs(speed) > 2) return false; const p = spot(dOf(o), 'chop');
    if (Math.hypot(px - (p.x - 3), pz - p.z) > 6 || applyChopCooling(o) === 'closed') return false;
    const pay = 350 + Math.floor(Math.random() * 7) * 50; o.heat += 12; o.earned = (o.earned || 0) + pay; SAVE.cash += pay; save(); paintCash(); ctx.beep(880); toast(`🔧 Car stripped for parts · +${money(pay)}`, 2400); return true;
  }

  let acc = 0;
  function tick(dt) {
    acc += dt; if (acc < 1) return; const step = acc; acc = 0; S.last = Date.now();
    if (kicks.advance()) paintCash();
    for (const k of KEYS) { const o = S.list[k]; if (!o) continue;
      const on = live(o), cooling = k === 'chop' ? applyChopCooling(o) : 'open';
      if (on && k !== 'kicks' && !props[k]) build(k);
      if (cooling === 'reopened') { save(); if (on) toast('Chop Shop reopened', 2200); }
      if (!on || cooling === 'closed') continue; produce(o, k, step, false);
      if (o.heat >= 100 && ck.immune()) o.heat = 100;
      else if (o.heat >= 100) { const lost = k === 'den' ? Math.floor(o.stock * .4) : Math.floor(o.stock * .4); o.stock -= lost; if (k === 'kicks') o.sup = Math.floor(o.sup * .6); o.heat = 35; save(); toast(`🚨 Police shook down your ${OPS[k].name}${lost ? ` · lost ${k === 'den' ? money(lost) : lost + (k === 'kicks' ? ' pairs' : ' crates')}` : ''}`, 3200); }
    }
  }

  function kicksCard(o) {
    const data = kicks.status(), R = KICKS_RULES;
    const total = Math.round(Math.min(100, o.heat));
    const button = (op, title) => `<button class="pbtn" data-op="${op}:kicks">${title}</button>`;
    return `<section class="pcard kicksCard" data-kicks-ops aria-label="Shop management">
      <b>Shop controls</b><small data-kicks-field="state"></small>
      <div class="kicksActions">${button('route', 'ROUTE TO SHOP')}${button('order', `ORDER ${R.deliveryKits} KITS · $${R.deliveryCost}`)}
      ${button('cashier', 'ASSIGN CREW CASHIER')}${button('team', data.team ? 'PAUSE WORKSHOP TEAM' : `HIRE MAKERS · $${R.teamHire.toLocaleString()}`)}
      ${button('sell', 'WHOLESALE RUN')}${button('low', `LAY LOW $${Math.round(250 + o.heat * 5)}`)}</div>
      <div class="kicksStatus"><b>Shop status</b>
      <small data-kicks-field="stock"></small><small data-kicks-field="delivery"></small>
      <small data-kicks-field="manual"></small><small data-kicks-field="staff"></small>
      <small data-kicks-field="earnings"></small>
      <div class="pbar"><i data-kicks-heat style="width:${total}%"></i></div><small data-kicks-field="heat"></small></div>
      <small data-kicks-field="hint"></small></section>`;
  }
  function refreshKicks(el) {
    const card = el.querySelector?.('[data-kicks-ops]'), o = S.list.kicks;
    if (!card || !o) return;
    const on = kicksOpen(), data = kicks.status(), R = KICKS_RULES;
    const fields = {
      state: on ? `${dOf(o)?.name || 'Crew'} license · open` : `Closed · take ${dOf(o)?.name || 'your district'} back`,
      stock: `${data.stock}/${R.stockLimit} pairs on shelves · ${data.supplies}/${R.supplyLimit} kits in the basement`,
      delivery: data.pending ? data.deliveryMs ? `Supply delivery in ${Math.ceil(data.deliveryMs / 1000)}s` : 'Shipment ready · collect it at the receiving desk' : 'No incoming shipment',
      manual: data.manual ? `${data.manual.pairs}-pair batch · ${data.manual.title.toLowerCase()} next` : 'Make a batch at the basement cutting table',
      staff: `${data.cashier ? 'Crew cashier on duty' : 'You run checkout'} · ${data.team ? (data.active ? (data.teamMs ? `Team batch in ${Math.ceil(data.teamMs / 1000)}s` : 'Makers waiting for kits, space or wages') : 'Makers off shift') : `Hire makers after ${money(R.teamUnlock)} in shop earnings`}`,
      earnings: `${money(o.earned || 0)} earned · ${data.sold} pairs sold at the register · ${money(data.wages)} payroll`,
      hint: on ? 'Use the freight lift to reach the cutting, stitching, and sole press stations.' : 'Recover the licensed district to reopen the doors.',
      heat: `${Math.round(Math.min(100, o.heat))}% heat`,
    };
    for (const el of card.querySelectorAll('[data-kicks-field]')) {
      const text = fields[el.dataset.kicksField]; if (el.textContent !== text) el.textContent = text;
    }
    const bar = card.querySelector('[data-kicks-heat]');
    bar.style.width = `${Math.min(100, o.heat)}%`;
    bar.style.background = o.heat > 70 ? '#ff3b30' : o.heat > 40 ? '#ffb02e' : '#7dff6a';
    for (const [op, disabled, title] of [
      ['order', !on || !data.canOrder], ['sell', !on || !data.stock],
      ['cashier', !on, data.cashier ? 'RECALL CREW CASHIER' : `ASSIGN CREW CASHIER · $${R.cashierPerSale}/SALE`],
      ['team', !on || (!data.team && !data.canHire), data.team ? (data.active ? 'PAUSE WORKSHOP TEAM' : 'RESUME WORKSHOP TEAM') : `HIRE MAKERS · ${money(R.teamHire)}`],
      ['low', !on || o.heat <= 5, `LAY LOW ${money(Math.round(250 + o.heat * 5))}`],
    ]) {
      const b = card.querySelector(`[data-op="${op}:kicks"]`);
      if (title && b.textContent !== title) b.textContent = title;
      b.disabled = disabled;
    }
  }
  function refresh(el) {
    refreshKicks(el);
    const owned = DISTRICTS.some((d) => ctx.isMine(d.id));
    for (const card of el.querySelectorAll('[data-standard-op]')) {
      const k = card.dataset.standardOp, o = S.list[k], T = OPS[k];
      const open = live(o), d = dOf(o), cool = k === 'chop' ? chopCoolState(o) : null;
      const heat = cool?.heat ?? o.heat, closed = cool?.remaining > 0;
      const text = (key, value) => { const el = card.querySelector(`[data-op-field="${key}"]`); if (el.textContent !== value) el.textContent = value; };
      text('state', `${open ? d?.name || T.name : `⛔ SHUT DOWN · ${d?.name || 'district'} was taken`} · earned ${money(o.earned || 0)}`);
      text('stock', k === 'den' ? `Cash waiting: ${money(Math.floor(o.stock))}` : k === 'smug' ? `${Math.floor(o.stock)} / ${T.max} crates` : 'Bring stolen cars here');
      text('heat', `Heat ${Math.round(Math.min(100, heat))}%`);
      const bar = card.querySelector('[data-op-heat]');
      bar.style.width = `${Math.min(100, heat)}%`;
      bar.style.background = heat > 70 ? '#ff3b30' : heat > 40 ? '#ffb02e' : '#7dff6a';
      const low = card.querySelector(`[data-op="low:${k}"]`), lowText = `LAY LOW $${Math.round(250 + heat * 5)}`;
      if (low.textContent !== lowText) low.textContent = lowText;
      low.disabled = !open || !(heat > 5) || closed;
      if (k === 'chop') {
        const hint = card.querySelector('[data-chop-cooling]');
        hint.hidden = !closed;
        hint.textContent = closed ? `Closed to cool · ${Math.ceil(cool.remaining / 1000)}s remaining. Wanted stars unchanged.` : '';
        card.querySelector('[data-op="cool:chop"]').disabled = !open || !(heat > 0) || closed;
      } else if (k === 'smug') {
        card.querySelector('[data-op="sup:smug"]').disabled = !open;
        card.querySelector('[data-op="sell:smug"]').disabled = !open || o.stock < 1;
      }
    }
    for (const button of el.querySelectorAll('[data-op^="buy:"]')) button.disabled = !owned || SAVE.cash < OPS[button.dataset.op.split(':')[1]].cost;
  }
  function kicksHtml() {
    const T = OPS.kicks, o = S.list.kicks;
    const owned = DISTRICTS.some(d => ctx.isMine(d.id));
    const intro = '<h4>👟 KNOCKOFF KICKS</h4><p class="kicksAddress">East Sports Park access road · basement workshop</p>';
    if (o) return intro + kicksCard(o);
    return intro + `<section class="pcard kicksCard"><b>Open your storefront</b><small>${T.blurb}</small>
      <small>Your crew needs to own a district to open this shop.</small><div class="ppay">${money(T.cost)}</div>
      <button class="pbtn yes kicksBuy" data-op="buy:kicks" ${!owned || SAVE.cash < T.cost ? 'disabled' : ''}>BUY SHOP</button></section>`;
  }
  function html() {
    const owned = DISTRICTS.filter((d) => ctx.isMine(d.id)).length;
    let h = owned ? '' : '<div class="pcard"><small>Operations run out of districts your crew owns. Take a district over from its corner first.</small></div>';
    for (const k of KEYS) { const T = OPS[k], o = S.list[k];
      if (k === 'kicks') {
        h += '<div class="pcard"><b>👟 Knockoff Kicks</b><small>Manage the storefront in its own phone app.</small><button class="pbtn kicksBuy" data-app="kicks">OPEN KICKS</button></div>';
        continue;
      }
      if (!o) { h += `<div class="pcard"><b>${T.icon} ${T.name}</b><small>${T.blurb}</small><div class="ppay">${money(T.cost)}</div><div class="prow"><button class="pbtn yes" data-op="buy:${k}" ${!owned || SAVE.cash < T.cost ? 'disabled' : ''}>BUY</button></div></div>`; continue; }
      const on = live(o), d = dOf(o), cool = k === 'chop' ? chopCoolState(o) : null, closed = cool?.remaining > 0;
      const shopHeat = cool?.heat ?? o.heat, heat = Math.min(100, Math.round(shopHeat));
      const coolButton = k === 'chop' ? `<button class="pbtn" data-op="cool:chop" ${on && shopHeat > 0 && !closed ? '' : 'disabled'}>CLOSE TO COOL (60s)</button>` : '';
      const coolHint = k === 'chop' ? `<small data-chop-cooling ${closed ? '' : 'hidden'}>${closed ? `Closed to cool · ${Math.ceil(cool.remaining/1000)}s remaining. Wanted stars unchanged.` : ''}</small>` : '';
      const stock = k === 'den' ? `Cash waiting: ${money(Math.floor(o.stock))}` : k === 'smug' ? `${Math.floor(o.stock)} / ${T.max} crates` : 'Bring stolen cars here';
      h += `<div class="pcard" data-standard-op="${k}"><b>${T.icon} ${T.name}</b><small data-op-field="state">${on ? d?.name || T.name : '⛔ SHUT DOWN · ' + (d ? d.name : '') + ' was taken'} · earned ${money(o.earned || 0)}</small><small data-op-field="stock">${stock}</small>
        <div class="pbar"><i data-op-heat style="width:${heat}%;background:${heat > 70 ? '#ff3b30' : heat > 40 ? '#ffb02e' : '#7dff6a'}"></i></div><small data-op-field="heat">Heat ${heat}%</small>${coolHint}
        <div class="prow">${k === 'smug' ? `<button class="pbtn yes" data-op="sup:${k}" ${on ? '' : 'disabled'}>SUPPLY RUN</button><button class="pbtn yes" data-op="sell:${k}" ${on && o.stock >= 1 ? '' : 'disabled'}>SELL RUN</button>` : ''}<button class="pbtn" data-op="route:${k}">ROUTE</button>${coolButton}<button class="pbtn no" data-op="low:${k}" ${on && shopHeat > 5 && !closed ? '' : 'disabled'}>LAY LOW $${Math.round(250 + shopHeat * 5)}</button></div></div>`; }
    return h;
  }
  function bind(el, after) {
    refreshKicks(el);
    el.querySelectorAll('[data-op]').forEach((b) => (b.onclick = () => { const [op, k] = b.dataset.op.split(':');
      if (op === 'buy') buy(k); else if (op === 'low') layLow(k); else if (op === 'cool' && k === 'chop') coolChop(); else if (op === 'sup') supplyRun(k); else if (op === 'sell') sellRun(k); else if (op === 'route') { const o = S.list[k]; ctx.route(pickup(dOf(o), k), OPS[k].name); }
      else if (k === 'kicks') {
        const act = op === 'order' ? kicks.order : op === 'cashier' ? kicks.setCashier : op === 'team' ? (kicks.status().team ? kicks.toggleTeam : kicks.hire) : null;
        if (act) { const r = act(); toast(r.message, 2600); if (r.ok) { paintCash(); ctx.beep(720); } }
      }
      after?.(op, k);
    }));
  }

  for (const k of KEYS) if (live(S.list[k])) build(k);
  return { tick, html, kicksHtml, bind, refresh, tryChop, collect, kicks, kicksOpen, get list() { return S.list; } };
}
