import test from 'node:test';
import assert from 'node:assert/strict';
import { PATROL_LIMIT_PER_CREW, patrolThreat, patrolRoute, nextPatrolCorner } from '../rival-patrol.js';
const visible = () => true;
const player = { id: 'p', crew: 'BLUE', x: 5, z: 0 };
const squad = () => ({ x: 0, z: 0, crew: 'NEON VIPERS' });

test('warns once, escalates to the player who lingered, then backs off', () => {
  const m = squad();
  assert.equal(patrolThreat(m, [player], .1, visible).warn, player);
  assert.equal(patrolThreat(m, [player], 2.5, visible).target, null);
  assert.equal(patrolThreat(m, [player], .2, visible).target, player);
  assert.deepEqual(patrolThreat(m, [{ ...player, x: 14 }], .2, visible), {});
  assert.equal(m.patrolHot, false);
});
test('allies, cars, safe areas, mission protection and other patrol reservations prevent a challenge', () => {
  for (const disallow of [{ car: true }, { safe: true }, { ko: true }, { cu: true }, { y: 3 }, { crew: 'NEON VIPERS' }])
    assert.deepEqual(patrolThreat(squad(), [{ ...player, ...disallow }], .1, visible), {});
  assert.deepEqual(patrolThreat(squad(), [player], .1, () => false), {});
  assert.deepEqual(patrolThreat(squad(), [player], .1, visible, () => false), {});
});
test('leaving the warning radius early defuses the challenge', () => {
  const m = squad();
  patrolThreat(m, [player], .1, visible);
  assert.deepEqual(patrolThreat(m, [{ ...player, x: 9 }], 2.8, visible), {});
  assert.equal(m.patrolTarget, null);
  assert.equal(m.patrolHot, false);
});
test('a new player gets their own warning when the first player leaves', () => {
  const m = squad();
  patrolThreat(m, [player], .1, visible);
  assert.equal(patrolThreat(m, [player], 2.7, visible).target, player);
  const next = { ...player, id: 'second' };
  const result = patrolThreat(m, [next], .1, visible);
  assert.equal(result.warn, next);
  assert.equal(result.target, null);
});
test('street routes stay on the outer blocks and cross into neighboring blocks; the extra actor budget is one per crew', () => {
  const a = { i: 0, j: 0, x0: 0, x1: 62, z0: 0, z1: 62 };
  const b = { i: 1, j: 0, x0: 78, x1: 140, z0: 0, z1: 62 };
  const lots = new Map([['0,0', a], ['1,0', b]]);
  const next = nextPatrolCorner(lots, a, 1, 1, true);
  assert.equal(next.lot, b);
  assert.equal(patrolRoute(a)[1].z, patrolRoute(b)[next.index].z);
  assert.deepEqual(nextPatrolCorner(lots, a, 1, 1, false), { lot: a, index: 2 });
  assert.equal(PATROL_LIMIT_PER_CREW, 1);
});
