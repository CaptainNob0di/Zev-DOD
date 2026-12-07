// Fictional corner economy. Growing is an abstract timer; no real-world process is modeled.
export const CORNER_RULES = Object.freeze({
  buyCost: 120, buyStock: 6, growCost: 45, harvestStock: 8, growMs: 120000, capacity: 48,
});
const SELLER_POSTS = [
  { x: .95, z: .55 },
  { x: -1.25, z: .55, entrance: { x: -10.5, z: 0 } },
  { x: 0, z: -1.6, entrance: { x: 0, z: -10.5 } },
];

export function createCornerSales(ctx) {
  const { SAVE, save, scene, makePerson, animPerson, groundAt, player, nearby, nearest,
    owns, canTrade, hasCrew, route, notify, paintCash, onSale } = ctx;
  const now = ctx.now || Date.now;
  const random = ctx.random || Math.random;
  const rule = CORNER_RULES;
  const prior = SAVE.cornerV1;
  const integer = (n, cap = Number.MAX_SAFE_INTEGER) => Math.min(cap, Math.max(0, Math.floor(Number(n) || 0)));
  const stock = SAVE.cornerV1 = {
    stock: integer(prior?.stock, rule.capacity), readyAt: integer(prior?.readyAt),
    sold: integer(prior?.sold), earned: integer(prior?.earned),
  };
  let run = null;
  const chipCount = () => ctx.chipStock?.() || 0;
  const hasStock = (mode) => stock.stock > 0 || (mode === 'crew' && chipCount() > 0);
  const crewReady = () => hasCrew() && (ctx.canCrewTrade || canTrade)();
  const cornerReady = () => run && owns(run.corner.id) && (run.mode === 'crew'
    ? hasCrew() && run.crew === ctx.crewKey?.()
    : nearby()?.id === run.corner.id);
  const inView = () => distance(run.corner, player()) < 65;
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

  function model(isCrew, slot) {
    const p = makePerson({ skin: (isCrew ? 4 + slot : 2 + slot) % 6, hair: 'fade', top: isCrew ? 'hoodie' : 'jacket',
      topCol: isCrew ? (SAVE.crewCol || '#52ac73') : '#487098', pants: '#262839', shoes: '#efefef', cap: isCrew });
    p.root.name = isCrew ? 'Corner crew seller' : 'Corner customer';
    return p;
  }
  function pose(p, x, z, yaw, speed, dt) {
    p.root.position.set(x, groundAt(x, z), z);
    p.root.rotation.y = yaw;
    p.root.visible = inView();
    if (p.root.visible) animPerson(p, speed, dt);
  }
  function clearLane(lane) {
    if (lane.buyer) scene.remove(lane.buyer.root);
    if (lane.seller) scene.remove(lane.seller.root);
  }
  function stop(reason) {
    if (!run) return false;
    for (const lane of run.lanes) clearLane(lane);
    run = null;
    if (reason) notify(reason);
    return true;
  }
  function start(mode) {
    const corner = nearby();
    if (!corner || !owns(corner.id)) return say('Stand on a corner you control first.');
    if (!hasStock(mode)) return say(mode === 'crew' ? 'Stock weed or chips first.' : 'Buy or harvest stock first.');
    if (mode === 'crew' && !hasCrew()) return say('Start or join a crew before assigning a seller.');
    if (!run || run.corner.id !== corner.id || run.mode !== mode) {
      stop();
      run = { mode, corner, lanes: [], crew: ctx.crewKey?.(), nextProduct: 'weed' };
    }
    const slot = run.lanes.length;
    if (mode === 'self' && slot) return true;
    if (slot >= SELLER_POSTS.length) return say('All three seller posts are filled.');
    const lane = { slot, delay: 1.8 + slot * .65, seller: null, buyer: null, customer: null };
    if (mode === 'crew') {
      lane.seller = model(true, slot);
      const post = SELLER_POSTS[slot];
      pose(lane.seller, corner.x + post.x, corner.z + post.z, 0, 0, 0);
      scene.add(lane.seller.root);
    }
    run.lanes.push(lane);
    notify(mode === 'crew' ? `${run.lanes.length} of ${SELLER_POSTS.length} crew seller posts filled.` : 'Corner is open. Wait for a customer.');
    return true;
  }

  function recallSeller() {
    if (run?.mode !== 'crew') return false;
    if (run.lanes.length === 1) return stop('Corner closed.');
    clearLane(run.lanes.pop());
    notify('Crew seller recalled.');
    return true;
  }

  function callBuyer(lane) {
    const d = run.corner;
    const entrance = SELLER_POSTS[lane.slot].entrance ?? (random() < .5 ? { x: 10.5, z: 0 } : { x: 0, z: 10.5 });
    const x = d.x + entrance.x, z = d.z + entrance.z;
    lane.customer = { x, z, origin: { x, z }, stage: 'walk', t: 0, price: 30 + Math.floor(random() * 7) };
    if (!lane.buyer) { lane.buyer = model(false, lane.slot); scene.add(lane.buyer.root); }
    lane.buyer.root.visible = true;
    pose(lane.buyer, x, z, 0, 0, 0);
  }

  function walk(lane, to, stopDistance, dt) {
    const a = lane.customer, dx = to.x - a.x, dz = to.z - a.z, d = Math.hypot(dx, dz);
    const speed = 2.55, step = Math.min(d - stopDistance, speed * dt);
    if (d > stopDistance && step > 0) {
      a.x += dx / d * step;
      a.z += dz / d * step;
    }
    pose(lane.buyer, a.x, a.z, Math.atan2(dx, dz), d > stopDistance + .02 ? speed : 0, dt);
    return d - Math.max(0, step) <= stopDistance + .03;
  }

  function transact(lane) {
    const { customer, seller } = lane;
    if (!cornerReady() || !(seller ? crewReady() : canTrade()) || !hasStock(run.mode) ||
      customer?.stage !== 'ready') return false;
    const actor = seller ? seller.root.position : player();
    if (distance(customer, actor) > 2.1) return false;
    // Decide at handoff so all sellers and deliveries share live inventory without overselling.
    let product = 'weed', price = customer.price;
    if (seller && (!stock.stock || run.nextProduct === 'chips') && chipCount() > 0) {
      const sale = ctx.sellChip?.();
      if (sale) { product = 'chips'; price = sale.cash; }
    }
    if (product === 'weed') {
      if (!stock.stock) return false;
      stock.stock--;
      stock.sold++;
      stock.earned += price;
    }
    run.nextProduct = product === 'weed' ? 'chips' : 'weed';
    customer.stage = 'leave';
    customer.t = 0;
    SAVE.cash += price;
    save();
    paintCash();
    const spotted = onSale?.({ x: actor.x, z: actor.z, product });
    if (atCorner() || spotted) notify(`${seller ? 'Crew sale' : 'Corner sale'} · +$${price} Dream Cash${spotted ? ' · Police saw the sale!' : ''}`);
    return true;
  }

  function offer() {
    const customer = run?.lanes[0]?.customer;
    return run?.mode === 'self' && atCorner() && canTrade() && stock.stock &&
      customer?.stage === 'ready' && distance(customer, player()) <= 2.1
      ? `SELL STOCK · $${customer.price}` : '';
  }
  function tickLane(lane, dt) {
    const { customer: c, seller } = lane;
    if (!c) {
      lane.delay -= dt;
      if (hasStock(run.mode) && lane.delay <= 0) callBuyer(lane);
      return;
    }
    const to = seller ? seller.root.position : player();
    if (seller) pose(seller, to.x, to.z, Math.atan2(c.x - to.x, c.z - to.z), 0, dt);
    c.t += dt;
    if (c.stage === 'leave') {
      if (walk(lane, c.origin, .15, dt) || c.t > 10) {
        lane.buyer.root.visible = false;
        lane.customer = null;
        lane.delay = 4 + random() * 4;
      }
      return;
    }
    if (!hasStock(run.mode) || c.t > 22) { c.stage = 'leave'; c.t = 0; return; }
    const arrived = walk(lane, to, 1.45, dt);
    if (arrived && c.stage === 'walk') {
      c.stage = 'ready';
      c.t = 0;
      if (!seller) notify('Customer ready. Tap USE to sell one unit.');
    } else if (arrived && c.stage === 'ready' && c.t > 1.15 && seller) transact(lane);
  }
  function tick(dt) {
    if (!run) return;
    if (!cornerReady()) { stop('Corner closed.'); return; }
    if (!(run.mode === 'crew' ? crewReady() : canTrade())) return;
    for (const lane of run.lanes) tickLane(lane, dt);
    if (run && !hasStock(run.mode) && run.lanes.every(lane => !lane.customer)) stop('Corner sold out.');
  }

  const status = () => run?.mode === 'crew'
    ? `${run.lanes.length} / ${SELLER_POSTS.length} CREW SELLERS · ${crewReady() ? 'OPEN' : 'PAUSED'}`
    : run ? 'SELLING YOURSELF' : 'CLOSED';
  const revision = () => [status(), stock.stock, chipCount(), nearby()?.id, !!hasCrew()].join('|');
  function view() {
    const here = nearby(), close = nearest();
    const sellerCount = run?.mode === 'crew' ? run.lanes.length : 0;
    const atOwned = !!here && owns(here.id);
    const off = (disabled) => disabled ? ' disabled' : '';
    return `<h4>🌿 CORNER SALES</h4>
      <div class="pcard" id="cornerStock"><b>WEED STOCK: ${stock.stock}/${rule.capacity} · CHIPS: ${chipCount()}</b><br><small>Weed sold ${stock.sold} · Earned $${stock.earned.toLocaleString()}</small></div>
      <div class="pcard"><b>RESTOCK</b><div class="prow">
        <button class="pbtn yes" data-corner="buy"${off(stock.stock + rule.buyStock > rule.capacity)}>BUY ${rule.buyStock} · $${rule.buyCost}</button>
        <button class="pbtn" data-corner="grow"${off(!!stock.readyAt)}>START GROW · $${rule.growCost}</button>
        <button class="pbtn" data-corner="harvest"${off(!canHarvest())}>HARVEST ${rule.harvestStock}</button>
      </div><small id="cornerGrowClock" aria-live="off">${growText()}</small></div>
      <div class="pcard"><b>${status()}</b><br><small>${run ? `Active corner: ${run.corner.name}.` : atOwned ? 'You’re on a corner you control.' : 'Claim a district, then stand at its flag corner on foot.'}</small>
        <div class="prow">
          <button class="pbtn yes" data-corner="self"${off(!atOwned || !stock.stock)}>SELL MYSELF</button>
          <button class="pbtn" data-corner="crew"${off(!atOwned || !hasStock('crew') || !hasCrew() || (here?.id === run?.corner.id && sellerCount >= SELLER_POSTS.length))}>${sellerCount ? (here?.id === run.corner.id ? 'ADD CREW SELLER' : 'MOVE CREW HERE') : 'ASSIGN CREW SELLER'}</button>
          ${sellerCount > 1 ? '<button class="pbtn" data-corner="recall">RECALL A SELLER</button>' : ''}
          ${run ? '<button class="pbtn no" data-corner="stop">CLOSE CORNER</button>' : ''}
          ${close && !atOwned ? '<button class="pbtn" data-corner="route">ROUTE TO MY CORNER</button>' : ''}
        </div><small>Assign up to ${SELLER_POSTS.length} crew sellers here. Each serves a customer from your shared stock. One staffed corner sells weed and chips while you’re online, even when you leave the block. No sales while the game is closed or paused.</small></div>`;
  }

  function action(op) {
    if (op === 'buy') return buy();
    if (op === 'grow') return grow();
    if (op === 'harvest') return harvest();
    if (op === 'self' || op === 'crew') return start(op);
    if (op === 'recall') return recallSeller();
    if (op === 'stop') return stop('Corner closed.');
    if (op === 'route') { const d = run?.corner || nearest(); if (!d) return false; route(d); return true; }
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

  return { action, offer, revision, sell: () => run?.mode === 'self' && transact(run.lanes[0]), tick, view, refresh, confiscate };
}
