// Timed freelance deliveries use the same fictional stock and order book as manual handoffs.
export const CHIP_DELIVERY_MS = 30000;
export const CREW_SHARE = .85;

export function chipSaleQuote(order, chip, quality, share = 1) {
  return {
    cash: Math.round(order.qty * order.each * (.7 + .5 * quality / 100) * share),
    rep: Math.round(order.qty * (1 + chip.rank) * quality / 100 * 2 + (order.big ? 25 : 0)),
  };
}

export function sendChipRunner(net, order, crew, now = Date.now(), random = Math.random) {
  if (!crew) return 'noCrew';
  if (!order || !net.orders.includes(order) || !['new', 'active'].includes(order.state) || !(order.ttl > 0)) return 'unavailable';
  if (net.orders.some(o => o.state === 'crew')) return 'busy';
  const stash = net.inv[order.prod];
  if (!stash || !Number.isSafeInteger(order.qty) || order.qty <= 0 || stash.n < order.qty) return 'stock';
  order.delivery = {
    crew, due: now + CHIP_DELIVERY_MS, q: stash.q, previous: order.state, ttl: order.ttl,
    flaky: order.pers === 'flaky' && random() < .12,
  };
  stash.n -= order.qty;
  order.state = 'crew';
  return 'sent';
}

export function recallChipRunner(net, order) {
  if (!order || order.state !== 'crew' || !order.delivery || !net.orders.includes(order)) return false;
  const stash = net.inv[order.prod], { q, previous, ttl } = order.delivery;
  if (!stash) return false;
  stash.q = Math.round((stash.q * stash.n + q * order.qty) / (stash.n + order.qty));
  stash.n += order.qty;
  order.state = previous === 'active' ? 'active' : 'new';
  order.ttl = ttl;
  delete order.delivery;
  return true;
}

export function settleChipRunner(net, order, chip, now, immune) {
  if (order?.state !== 'crew' || !order.delivery || order.delivery.due > now || !net.orders.includes(order)) return null;
  // Remove the pending payment before returning it to the caller; a single save writes both.
  net.orders = net.orders.filter(o => o !== order);
  if (order.undercover && !immune) {
    net.heat = Math.min(100, net.heat + 15);
    net.stats.lost++;
    return { status: 'seized' };
  }
  if (order.delivery.flaky) {
    net.stats.lost++;
    return { status: 'lost' };
  }
  const { cash, rep } = chipSaleQuote(order, chip, order.delivery.q, CREW_SHARE);
  net.stats.earned += cash;
  net.stats.deals++;
  net.rep += rep;
  net.heat = Math.min(100, net.heat + 4 + order.qty * .25);
  return { status: 'paid', cash, rep };
}
