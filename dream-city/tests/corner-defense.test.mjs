import assert from 'node:assert/strict';
import { cornerChallenger, cornerVisitor, inDefendedCorner } from '../corner-defense.js';

const corner = { id: '2-2', x: 4, z: 4, L: { x0: 0, x1: 62, z0: 0, z1: 62 } };
const player = { crew: 'BLUE', x: 4, z: 7, y: .25, corner: corner.id, cornerSafe: false };
const crew = 'GOLD', roadWidth = 16;
assert.ok(cornerChallenger(player, corner, crew, roadWidth));
assert.ok(cornerVisitor({ ...player, corner: undefined }, corner, crew, roadWidth));
assert.equal(cornerChallenger({ ...player, corner: undefined }, corner, crew, roadWidth), false);
for (const change of [{ crew }, { cornerSafe: true }, { car: true }, { ko: true }, { cu: true }, { y: 3.3 }, { x: -8.1 }, { z: 22.1 }]) {
  assert.equal(cornerChallenger({ ...player, ...change }, corner, crew, roadWidth), false);
}
for (const change of [{ crew }, { safe: true }, { car: true }, { ko: true }, { cu: true }, { y: 3.3 }, { z: 14.1 }]) {
  assert.equal(cornerVisitor({ ...player, ...change }, corner, crew, roadWidth), false);
}
assert.equal(inDefendedCorner({ x: -8.1, z: corner.z }, corner, roadWidth), false, 'the next block is off limits even within pursuit range');
assert.equal(inDefendedCorner({ x: -7.9, z: corner.z }, corner, roadWidth), true);
assert.equal(cornerChallenger({ ...player, safe: true }, corner, crew, roadWidth), true, 'ambient patrol opt-outs do not excuse an active takeover');
