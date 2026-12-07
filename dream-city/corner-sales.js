// Fictional corner economy. Growing is an abstract timer; no real-world process is modeled.
export const CORNER_RULES = Object.freeze({
  buyCost: 120, buyStock: 6, growCost: 45, harvestStock: 8, growMs: 120000, capacity: 48,
});

export function createCornerSales(ctx) {
  const { SAVE, save, scene, makePerson, animPerson, groundAt, player, nearby, nearest,
    owns, canTrade, hasCrew, route, notify, paintCash, tag, onSale } = ctx;
  const now = ctx.now || Date.now;
  const random = ctx.random || Math.random;
  const rule = CORNER_RULES;
  const prior = SAVE.cornerV1;
  const integer = (n, cap = Number.MAX_SAFE_INTEGER) => Math.min(cap, Math.max(0, Math.floor(Number(n) || 0)));
  const stock = SAVE.cornerV1 = {
    stock: integer(prior?.stock, rule.capacity), readyAt: integer(prior?.readyAt),
    sold: integer(prior?.sold), earned: integer(prior?.earned),
  };
  let run = null, buyer = null, seller = null, customer = null;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const growText = () => !stock.readyAt ? 'No grow in progress' : now() >= stock.readyAt
    ? 'Ready to harvest' : `Grow ready in ${Math.ceil((stock.readyAt - now()) / 1000)}s`;
  const canHarvest = () => stock.readyAt > 0 && now() >= stock.readyAt &&
    stock.stock + rule.harvestStock <= rule.capacity;
  const atCorner = () => run && owns(run.corner.id) && nearby()?.id === run.corner.id;
  const say = (text) => { notify(text); return false; };

  function pay(cost, update) {
    if (SAVE.cash < cost) return say('Not enough Dream Cash.');
    SAVE.cash -= cost;
    update();
    save();
    paintCash();
    return true;
  }
  function buy() {
    if (stock.stock + rule.buyStock > rule.capacity) return say('Your corner stash is too full for another pack.');
    if (!pay(rule.buyCost, () => { stock.stock += rule.buyStock; })) return false;
    notify(`Bought ${rule.buyStock} units of stock.`);
    return true;
  }
  function grow() {
    if (stock.readyAt) return say('Finish your current grow first.');
    if (!pay(rule.growCost, () => { stock.readyAt = now() + rule.growMs; })) return false;
    notify('Grow started. Come back in two minutes to harvest.');
    return true;
  }
  function harvest() {
    if (!stock.readyAt || now() < stock.readyAt) return say('Nothing is ready to harvest.');
    if (!canHarvest()) return say('Sell some stock to make room for the harvest.');
    stock.readyAt = 0;
    stock.stock += rule.harvestStock;
    save();
    notify(`Harvested ${rule.harvestStock} units of stock.`);
    return true;
  }

  function model(role) {
    const isCrew = role === 'Corner crew seller';
    const p = makePerson({ skin: isCrew ? 4 : 2, hair: 'fade', top: isCrew ? 'hoodie' : 'jacket',
      topCol: isCrew ? (SAVE.crewCol || '#52ac73') : '#487098', pants: '#262839', shoes: '#efefef', cap: isCrew });
    p.root.name = role;
    const label = tag?.(isCrew ? 'CREW SELLER' : 'CUSTOMER');
    if (label) { label.position.y = 2.35; p.root.add(label); }
    return p;
  }
  function pose(p, x, z, yaw, speed, dt) {
    p.root.position.set(x, groundAt(x, z), z);
    p.root.rotation.y = yaw;
    animPerson(p, speed, dt);
  }
  function clearCustomer() {
    if (buyer) scene.remove(buyer.root);
    customer = null;
  }
  function stop(reason) {
    if (!run) return false;
    run = null;
    clearCustomer();
    if (seller) scene.remove(seller.root);
    if (reason) notify(reason);
    return true;
  }
  function start(mode) {
    const corner = nearby();
    if (!corner || !owns(corner.id)) return say('Stand on a corner you control first.');
    if (!stock.stock) return say('Buy or harvest stock first.');
    if (mode === 'crew' && !hasCrew()) return say('Start or join a crew before assigning a seller.');
    stop();
    run = { mode, corner, delay: 1.8 };
    if (mode === 'crew') {
      seller ||= model('Corner crew seller');
      pose(seller, corner.x + .95, corner.z + .55, 0, 0, 0);
      scene.add(seller.root);
    }
    notify(mode === 'crew' ? 'Crew seller is open. Stay nearby to keep the corner active.' : 'Corner is open. Wait for a customer.');
    return true;
  }

  function callBuyer() {
    const d = run.corner, side = random() < .5;
    const x = d.x + (side ? 10.5 : 0), z = d.z + (side ? 0 : 10.5);
    customer = { x, z, origin: { x, z }, stage: 'walk', t: 0, price: 30 + Math.floor(random() * 7) };
    buyer ||= model('Corner customer');
    pose(buyer, x, z, 0, 0, 0);
    scene.add(buyer.root);
  }

  function walk(to, stopDistance, dt) {
    const a = customer, dx = to.x - a.x, dz = to.z - a.z, d = Math.hypot(dx, dz);
    const speed = 2.55, step = Math.min(d - stopDistance, speed * dt);
    if (d > stopDistance && step > 0) {
      a.x += dx / d * step;
      a.z += dz / d * step;
    }
    pose(buyer, a.x, a.z, Math.atan2(dx, dz), d > stopDistance + .02 ? speed : 0, dt);
    return d - Math.max(0, step) <= stopDistance + .03;
  }

  function transact() {
    if (!atCorner() || !canTrade() || !stock.stock || customer?.stage !== 'ready') return false;
    const actor = run.mode === 'crew' ? seller.root.position : player();
    if (distance(customer, actor) > 2.1) return false;
    const price = customer.price;
    customer.stage = 'leave';
    customer.t = 0;
    stock.stock--;
    stock.sold++;
    stock.earned += price;
    SAVE.cash += price;
    save();
    paintCash();
    const spotted = onSale?.({ x: actor.x, z: actor.z });
    notify(`${run.mode === 'crew' ? 'Crew sale' : 'Corner sale'} · +$${price} Dream Cash${spotted ? ' · Police saw the sale!' : ''}`);
    return true;
  }

  function offer() {
    return run?.mode === 'self' && atCorner() && canTrade() && stock.stock &&
      customer?.stage === 'ready' && distance(customer, player()) <= 2.1
      ? `SELL STOCK · $${customer.price}` : '';
  }
  function tick(dt) {
    if (!run) return;
    if (!atCorner() || (run.mode === 'crew' && !hasCrew())) { stop('Corner closed.'); return; }
    if (!canTrade()) return;
    if (!customer) {
      if (!stock.stock) { stop('Corner sold out.'); return; }
      run.delay -= dt;
      if (run.delay <= 0) callBuyer();
      return;
    }
    const c = customer, to = run.mode === 'crew' ? seller.root.position : player();
    c.t += dt;
    if (c.stage === 'leave') {
      if (walk(c.origin, .15, dt) || c.t > 10) {
        clearCustomer();
        run.delay = 4 + random() * 4;
      }
      return;
    }
    if (c.t > 22) { c.stage = 'leave'; c.t = 0; return; }
    const arrived = walk(to, 1.45, dt);
    if (arrived && c.stage === 'walk') {
      c.stage = 'ready';
      c.t = 0;
      if (run.mode === 'self') notify('Customer ready. Tap USE to sell one unit.');
    } else if (arrived && c.stage === 'ready' && c.t > 1.15 && run.mode === 'crew') transact();
  }

  function view() {
    const here = nearby(), close = nearest();
    const chip = run ? (run.mode === 'crew' ? 'CREW SELLER OPEN' : 'SELLING YOURSELF') : 'CLOSED';
    const atOwned = !!here && owns(here.id);
    const off = (disabled) => disabled ? ' disabled' : '';
    return `<h4>🌿 CORNER SALES</h4>
      <div class="pcard"><b>WEED STOCK: ${stock.stock}/${rule.capacity}</b><br><small>Sold ${stock.sold} · Earned $${stock.earned.toLocaleString()}</small></div>
      <div class="pcard"><b>RESTOCK</b><div class="prow">
        <button class="pbtn yes" data-corner="buy"${off(stock.stock + rule.buyStock > rule.capacity)}>BUY ${rule.buyStock} · $${rule.buyCost}</button>
        <button class="pbtn" data-corner="grow"${off(!!stock.readyAt)}>START GROW · $${rule.growCost}</button>
        <button class="pbtn" data-corner="harvest"${off(!canHarvest())}>HARVEST ${rule.harvestStock}</button>
      </div><small id="cornerGrowClock" aria-live="off">${growText()}</small></div>
      <div class="pcard"><b>${chip}</b><br><small>${atOwned ? 'You’re on a corner you control.' : 'Claim a district, then stand at its flag corner on foot.'}</small>
        <div class="prow">
          <button class="pbtn yes" data-corner="self"${off(!atOwned || !stock.stock)}>SELL MYSELF</button>
          <button class="pbtn" data-corner="crew"${off(!atOwned || !stock.stock || !hasCrew())}>ASSIGN CREW SELLER</button>
          ${run ? '<button class="pbtn no" data-corner="stop">CLOSE CORNER</button>' : ''}
          ${close && !atOwned ? '<button class="pbtn" data-corner="route">ROUTE TO MY CORNER</button>' : ''}
        </div><small>Customers walk up one at a time. Crew sales stop when you leave. Police can spot sales and seize carried stock if you’re arrested or searched. A grow in progress is unaffected.</small></div>`;
  }

  function action(op) {
    if (op === 'buy') return buy();
    if (op === 'grow') return grow();
    if (op === 'harvest') return harvest();
    if (op === 'self' || op === 'crew') return start(op);
    if (op === 'stop') return stop('Corner closed.');
    if (op === 'route') { const d = nearest(); if (!d) return false; route(d); return true; }
    return false;
  }

  function refresh(root) {
    const label = root.querySelector('#cornerGrowClock');
    if (label) label.textContent = growText();
    const harvestButton = root.querySelector('[data-corner="harvest"]');
    if (harvestButton) harvestButton.disabled = !canHarvest();
  }

  function confiscate() {
    const units = stock.stock;
    stock.stock = 0;
    stop();
    return units; // The caller saves this together with the charge or search penalty.
  }

  return { action, offer, sell: () => run?.mode === 'self' && transact(), tick, view, refresh, confiscate };
}
