import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKicksBusiness, KICKS_RULES as R } from '../kicks-business.js';

function setup(op = { d: '1-1', stock: 8.5, sup: 6, heat: 0, earned: 890 }) {
  let t = 100000, open = true, crew = 'TEST';
  const SAVE = { cash: 4000, ops: { list: { kicks: op } } };
  const reset = () => createKicksBusiness({ SAVE, getOperation: () => SAVE.ops.list.kicks, isOpen: () => open,
    crew: () => crew, save() {}, now: () => t });
  return { SAVE, op, business: reset(), reset, time: (dt) => { t += dt; }, territory: (owned) => { open = owned; },
    crew: (name) => { crew = name; } };
}

test('legacy balances migrate without passive manufacturing, and orders charge and deliver exactly once', () => {
  const { SAVE, op, business: b, time, reset } = setup();
  assert.equal(b.status().stock, 8);
  assert.equal(op.stock, 8.5);
  assert.equal(op.earned, 890);
  time(180000);
  assert.equal(b.advance(), false);
  assert.equal(op.sup, 6);
  assert.equal(b.order().ok, true);
  assert.equal(b.order().ok, false);
  assert.equal(SAVE.cash, 4000 - R.deliveryCost);
  assert.equal(b.receive().ok, false);
  time(R.deliveryMs);
  assert.equal(reset().receive().ok, true);
  assert.equal(op.sup, 6 + R.deliveryKits);
  assert.equal(b.receive().ok, false);
  assert.equal(op.stock, 8.5);
});

test('a hand-made order consumes materials once and requires all three stations after a reload', () => {
  const { op, business: b, reset } = setup();
  assert.equal(b.beginStage(1).ok, false);
  assert.equal(b.beginStage(0).pairs, 5);
  assert.equal(b.beginStage(0).pairs, 5);
  assert.equal(op.sup, 1);
  assert.equal(b.finishStage(1).ok, false);
  assert.equal(b.finishStage(0).ok, true);
  const reopened = reset();
  assert.equal(reopened.status().manual.stage, 1);
  assert.equal(reopened.beginStage(1).ok, true);
  assert.equal(reopened.finishStage(1).ok, true);
  assert.equal(reopened.beginStage(2).ok, true);
  assert.equal(reopened.finishStage(2).ok, true);
  assert.equal(reopened.finishStage(2).ok, false);
  assert.equal(op.stock, 13.5);
  assert.equal(reopened.status().produced, 5);
});

test('player or crew can sell the same stock, with a receipt, earnings and crew wages', () => {
  const { SAVE, op, business: b, crew } = setup();
  assert.equal(b.checkout(1, true).ok, false);
  assert.equal(b.checkout(1).amount, R.retailPerPair);
  assert.equal(b.setCashier().ok, true);
  assert.equal(b.checkout(2, true).amount, 2 * R.retailPerPair - R.cashierPerSale);
  assert.equal(SAVE.cash, 4000 + 3 * R.retailPerPair - R.cashierPerSale);
  assert.equal(op.earned, 890 + 3 * R.retailPerPair - R.cashierPerSale);
  assert.equal(op.stock, 5.5);
  crew('NEW CREW');
  assert.equal(b.checkout(1, true).ok, false);
  assert.equal(b.status().sold, 3);
});

test('makers require shop earnings and money and resume a funded batch without paying or making it twice', () => {
  const { SAVE, op, business: b, territory, time, reset } = setup();
  assert.equal(b.hire().ok, false);
  assert.equal(b.checkout(1).ok, true);
  assert.equal(b.hire().ok, true);
  assert.equal(b.advance(), true);
  assert.equal(SAVE.cash, 4000 + R.retailPerPair - R.teamHire - 5 * R.teamPerPair);
  assert.equal(op.sup, 1);
  time(R.teamBatchMs / 2);
  territory(false);
  b.advance();
  time(90000);
  b.advance();
  assert.equal(b.checkout(1).ok, false);
  assert.equal(op.stock, 7.5);
  territory(true);
  const resumed = reset();
  resumed.advance();
  time(R.teamBatchMs / 2);
  resumed.advance();
  assert.equal(op.stock, 12.5);
  assert.equal(op.sup, 0);
  assert.equal(resumed.status().wages, 6 * R.teamPerPair);
  assert.equal(reset().advance(), false);
  time(R.teamBatchMs);
  resumed.advance();
  assert.equal(op.stock, 13.5);
});

test('cash, supply and stock limits prevent a team and a manual batch from overbooking the shelves', () => {
  const { SAVE, op, business: b, time } = setup({ d: '2-1', stock: 196.7, sup: 91, heat: 0, earned: 4000 });
  assert.equal(b.order().ok, false);
  assert.equal(b.beginStage(0).pairs, 3);
  assert.equal(b.hire().ok, true);
  assert.equal(b.advance(), false);
  for (let i = 0; i < 3; i++) b.finishStage(i);
  assert.equal(op.stock, 199.7);
  b.checkout(5);
  SAVE.cash = 3;
  assert.equal(b.advance(), false);
  SAVE.cash = R.teamPerPair;
  assert.equal(b.advance(), true);
  time(R.teamBatchMs);
  assert.equal(b.advance(), true);
  assert.equal(SAVE.cash, 0);
  assert.equal(op.stock, 195.7);
});
