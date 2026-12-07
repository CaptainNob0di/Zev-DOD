import assert from 'node:assert/strict';
import test from 'node:test';
import { nearbyLaneSpec, pickNeighborhoodWalk, sidewalkBudget } from '../neighborhood-traffic.js';
const roads = Array.from({ length: 8 }, (_, i) => -273 + i * 78);
const city = {
  N: 7, roadsX: roads, roadsZ: roads, roadC: i => roads[i],
  lots: [{ x0: 0, x1: 62, z0: 0, z1: 62 }, { x0: 0, x1: 62, z0: -78, z1: -16 }],
  collide: p => p,
  blocked: (_x, _z, x) => x < 12,
};
test('low graphics can add seven pedestrians within useful sidewalk range, avoiding overlaps', () => {
  const player = { x: 13, z: -4 }, view = { x: 13, z: -7, yaw: Math.PI / 2 }, seen = [];
  for (let n = 0; n < sidewalkBudget(0); n++) {
    const at = pickNeighborhoodWalk(city, player, view, seen, n, q => q.z < 2);
    assert.ok(at, 'should keep finding local sidewalk space');
    assert.ok(Math.hypot(at.x - player.x, at.z - player.z) <= 25);
    assert.ok(seen.every(q => Math.hypot(q.x - at.x, q.z - at.z) >= 4.2));
    seen.push(at);
  }
  assert.ok(seen.filter(q => !city.blocked(view.x, view.z, q.x, q.z)).length >= 4);
});
test('local civilian traffic faces the part of the road near the player, not away', () => {
  const p = { x: roads[3], z: roads[4] };
  const base = { crew: null, x: 200, z: 200, color: '#abc', v: 10 };
  const c = nearbyLaneSpec(city, p, base, 16, []);
  assert.equal(c.nearSlot, true);
  assert.ok(Math.hypot(c.x - p.x, c.z - p.z) < 48);
  const fwd = Math.sin(c.yaw) * (p.x - c.x) + Math.cos(c.yaw) * (p.z - c.z);
  assert.ok(fwd > 0);
  const crew = { ...base, crew: { name: 'TEST' } };
  assert.equal(nearbyLaneSpec(city, p, crew, 16, []), crew);
});
