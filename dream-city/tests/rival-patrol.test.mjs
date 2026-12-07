import test from 'node:test';
import assert from 'node:assert/strict';
import { PATROL_LIMIT_PER_CREW, patrolTerritoryCrew, patrolThreat, patrolRoute, nextPatrolCorner, patrolSpots, choosePatrolSpot, patrolOffscreen } from '../rival-patrol.js';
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
test('patrols break off at a territory boundary even while the player is in attack range', () => {
  const roads = [-78, 0, 78];
  const turf = { '0-0': { crew: 'NEON VIPERS' }, '1-0': { crew: 'IRON KINGS' } };
  const m = { ...squad(), x: -5, z: -5 };
  const inside = { ...player, x: -2, z: -5 };
  const otherCrew = { ...inside, x: 1 };
  const sameTerritory = (a, b) => [a, b].every(p => patrolTerritoryCrew(p, turf, roads, roads) === m.crew);
  assert.deepEqual(patrolThreat(m, [otherCrew], .1, sameTerritory), {});
  assert.equal(patrolThreat(m, [inside], .1, sameTerritory).warn, inside);
  assert.equal(patrolThreat(m, [inside], 2.7, sameTerritory).target, inside);
  assert.deepEqual(patrolThreat(m, [otherCrew], .1, sameTerritory), {});
  assert.equal(m.patrolHot, false);
  turf['0-0'].crew = 'BLUE';
  assert.deepEqual(patrolThreat(m, [inside], 3, sameTerritory), {});
  assert.equal(patrolTerritoryCrew({ x: 78, z: 0 }, turf, roads, roads), null);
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
test('street routes stay on the outer blocks and cross into neighboring blocks; the extra actor budget is two per crew', () => {
  const a = { i: 0, j: 0, x0: 0, x1: 62, z0: 0, z1: 62 };
  const b = { i: 1, j: 0, x0: 78, x1: 140, z0: 0, z1: 62 };
  const lots = new Map([['0,0', a], ['1,0', b]]);
  const next = nextPatrolCorner(lots, a, 1, 1, true);
  assert.equal(next.lot, b);
  assert.equal(patrolRoute(a)[1].z, patrolRoute(b)[next.index].z);
  assert.deepEqual(nextPatrolCorner(lots, a, 1, 1, false), { lot: a, index: 2 });
  assert.equal(PATROL_LIMIT_PER_CREW, 2);
});


test('uses street-side samples and chooses a clear, look-ahead spot inside low graphics range', () => {
  const lot = { i: 0, j: 0, x0: -28, x1: 28, z0: -28, z1: 28 };
  const spots = patrolSpots([lot]);
  assert.ok(spots.length > 36, 'sidewalk stretches provide many more choices than four corners');
  const focus = { x: -30, z: 0, view: { x: -31, z: -4, yaw: 0, range: 34 } };
  const other = { x: -30, z: 34 };
  const at = choosePatrolSpot(spots, focus, [focus, other], [], visible, (_from, q) => q.z > 10).at;
  assert.ok(at.z > 10 && at.x < -25);
  assert.ok(Math.hypot(at.x - focus.x, at.z - focus.z) >= 13.5);
  assert.ok(Math.hypot(at.x - other.x, at.z - other.z) >= 13.5);
  assert.ok(Math.hypot(at.x - focus.view.x, at.z - focus.view.z) < focus.view.range);
  const second = choosePatrolSpot(spots, focus, [focus], [at], visible, visible).at;
  assert.ok(Math.hypot(at.x - second.x, at.z - second.z) >= 4.2);
});

test('does not relocate witnessed, nearby, or challenging walkers', () => {
  const p = { x: 0, z: 0, view: { x: 0, z: -4, yaw: 0, range: 34 } };
  assert.equal(patrolOffscreen({ x: 0, z: 31 }, [p], visible, 13), false);
  assert.equal(patrolOffscreen({ x: -18, z: 0 }, [p], () => false, 13), false);
  assert.equal(patrolOffscreen({ x: 50, z: 30, patrolTarget: 'p' }, [p], () => false, 13), false);
  assert.equal(patrolOffscreen({ x: 0, z: -34 }, [p], visible, 11), false);
  assert.equal(patrolOffscreen({ x: 0, z: -34 }, [p], visible, 12), true);
  assert.equal(patrolOffscreen({ x: 0, z: 100 }, [p], visible), true);
});
