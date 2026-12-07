import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMobileFrameBudget } from '../mobile-frame-budget.js';

test('mobile budget catches heavy stalls rather than filtering them out', () => {
  const B = createMobileFrameBudget();
  for (let i = 0; i < 150; i++) B.sample(34); // a stable 30 FPS cap is not overload
  assert.equal(B.state.tier, 0);
  assert.equal(B.sample(600), false);
  assert.equal(B.sample(800), true);
  assert.deepEqual(B.state, { tier: 1, worst: 800, freezes: 2 });
  for (let i = 0; i < 8; i++) B.sample(100);
  assert.equal(B.state.tier, 2);
  const limits = B.limits(4, .75);
  assert.equal(limits.effects, false);
  assert.ok(limits.far > 115);
  assert.ok(limits.ratio < .6);
  for (let i = 0; i < 300; i++) B.sample(16);
  assert.equal(B.state.tier, 2);
});

test('pause clears pending load without overwriting the selected graphics preset', () => {
  const B = createMobileFrameBudget({ safe: true });
  assert.equal(B.state.tier, 1);
  assert.equal(B.sample(900), false);
  B.reset();
  assert.equal(B.sample(900), false);
  assert.equal(B.state.tier, 1);
  assert.ok(B.limits(0, 1.3).far > B.limits(0, .75).far);
});
