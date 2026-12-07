import assert from 'node:assert/strict';
import test from 'node:test';
import { CHIP_DELIVERY_MS, chipSaleQuote, sendChipRunner, recallChipRunner, settleChipRunner } from '../crew-chip-delivery.js';

const chip = { id: 'red', rank: 0 };
const start = 1_000;
const make = (spec = {}) => {
  const order = { id: 'a', state: 'new', ttl: 60, prod: 'red', qty: 4, each: 25, pers: 'regular', ...spec };
  return [{ orders: [order], inv: { red: { n: 8, q: 80 } }, stats: { deals: 0, earned: 0, lost: 0 }, rep: 0, heat: 8 }, order];
};

test('dispatch gates on crew and stock, and permits one funded runner at a time', () => {
  const [net, order] = make();
  assert.equal(sendChipRunner(net, order, '', start), 'noCrew');
  assert.equal(sendChipRunner(net, { ...order }, 'CREW', start), 'unavailable');
  const second = { ...order, id: 'b', qty: 12 };
  net.orders.push(second);
  assert.equal(sendChipRunner(net, second, 'CREW', start), 'stock');
  assert.equal(sendChipRunner(net, order, 'CREW', start), 'sent');
  assert.equal(net.inv.red.n, 4);
  assert.equal(order.delivery.due, start + CHIP_DELIVERY_MS);
  assert.equal(sendChipRunner(net, order, 'CREW', start), 'unavailable');
  assert.equal(sendChipRunner(net, second, 'CREW', start), 'busy');
  assert.equal(net.inv.red.n, 4);
});

test('persisted deliveries settle once with the original quality and regular network economics', () => {
  const [net, o] = make();
  sendChipRunner(net, o, 'CREW', start);
  const loaded = JSON.parse(JSON.stringify(net));
  const [order] = loaded.orders;
  loaded.inv.red.q = 30;
  assert.equal(settleChipRunner(loaded, order, chip, order.delivery.due - 1, false), null);
  const out = settleChipRunner(loaded, order, chip, order.delivery.due, false);
  assert.deepEqual(out, { status: 'paid', cash: 94, rep: 6 });
  assert.deepEqual(chipSaleQuote(o, chip, 80), { cash: 110, rep: 6 });
  assert.equal(loaded.inv.red.n, 4);
  assert.equal(loaded.rep, 6);
  assert.equal(loaded.heat, 13);
  assert.deepEqual(loaded.stats, { deals: 1, earned: 94, lost: 0 });
  assert.equal(settleChipRunner(loaded, order, chip, start + CHIP_DELIVERY_MS * 2, false), null);
});

test('recalling returns inventory and merges quality without reopening a completed order', () => {
  const [net, o] = make({ state: 'active' });
  sendChipRunner(net, o, 'CREW', start);
  net.inv.red.q = 60;
  assert.equal(recallChipRunner(net, o), true);
  assert.deepEqual(net.inv.red, { n: 8, q: 70 });
  assert.equal(o.state, 'active');
  assert.equal(o.ttl, 60);
  assert.equal(o.delivery, undefined);
  assert.equal(recallChipRunner(net, o), false);
});

test('flaky and undercover game orders consume the reserved bags but do not pay', () => {
  for (const [spec, status] of [[{ pers: 'flaky' }, 'lost'], [{ undercover: true }, 'seized']]) {
    const [net, o] = make(spec);
    assert.equal(sendChipRunner(net, o, 'CREW', start, () => 0), 'sent');
    assert.deepEqual(settleChipRunner(net, o, chip, o.delivery.due, false), { status });
    assert.equal(net.inv.red.n, 4);
    assert.deepEqual(net.stats, { deals: 0, earned: 0, lost: 1 });
    assert.equal(net.orders.length, 0);
  }
});
