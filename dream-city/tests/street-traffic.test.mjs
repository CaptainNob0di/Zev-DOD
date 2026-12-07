import assert from 'node:assert/strict';
import test from 'node:test';
import { moveStreetTraffic, trafficBudget, trafficSpec } from '../street-traffic.js';

const roads = Array.from({ length: 8 }, (_, i) => -273 + i * 78);
const city = { roadsX: roads, roadsZ: roads, N: 7, SIZE: 562, roadC: i => roads[i] };
const crews = [{ name: 'ONE', col: '#abcdef' }, { name: 'TWO', col: '#765432' }, { name: 'THREE', col: '#654321' }];
test('every graphics level raises the traffic cap while the lowest stays modest', () => {
  const caps = [0, 1, 2, 3, 4].map(trafficBudget);
  assert.equal(caps[0], 20);
  assert.equal(caps[4], 32);
  assert.ok(caps.every((v, i) => i === 0 || v > caps[i - 1]));
});
test('all three crews have matching cars even at the minimum and their routes turn', () => {
  const fleet = Array.from({ length: trafficBudget(0) }, (_, k) => trafficSpec(city, k, crews));
  const marked = fleet.filter(c => c.crew);
  assert.deepEqual(marked.map(c => c.crew.name), crews.map(c => c.name));
  for (const c of marked) {
    assert.equal(c.color, c.crew.col);
    const originalAxis = c.alongX, originalSegment = c.segment;
    c.speed = 10;
    for (let i = 0; i < 1000 && c.segment === originalSegment; i++) moveStreetTraffic(city, c, .05);
    assert.notEqual(c.segment, originalSegment);
    assert.notEqual(c.alongX, originalAxis);
    assert.ok(roads.some(r => Math.abs(c.lane - r) === 3.5));
  }
});
