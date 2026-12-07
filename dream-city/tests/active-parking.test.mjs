import assert from 'node:assert/strict';
import test from 'node:test';
import { parkingLayout, createActiveParking } from '../active-parking.js';

const lot = parkingLayout(1,3,0,0,62,-8);
const remake = (x = lot.entry.x - 5) => ({
  x, z:lot.entry.z, s:x, lane:lot.entry.z, yaw:Math.PI/2, speed:5,
  dir:1, alongX:true, trafficSlot:1, spin:0,
  root:{ position:{set(){}}, rotation:{} }, wheels:[],
});

test('public lots preserve normal blocks elsewhere and have aligned driveways and pedestrian bays', () => {
  assert.equal(parkingLayout(2,2,0,0,62,-8),null);
  assert.deepEqual([lot.key,lot.x,lot.z,lot.entry.z,lot.slots.length],['1,3',31,21,-4.5,4]);
  const slot = lot.slots[1];
  const entryPath = lot.ingress(slot), outbound = lot.egress(slot), walk = lot.walk(slot);
  assert.equal(entryPath.at(-1),slot);
  assert.deepEqual(outbound.at(-1),lot.exit);
  assert.ok(lot.exit.x > lot.entry.x);
  assert.ok(walk.every(p => p.x >= 0 && p.z >= 0 && p.x <= 62 && p.z <= 62));
});

test('parking borrows a moving traffic car, respects active holds, and releases removed vehicles', () => {
  const c = remake(), d = remake(lot.entry.x - 9), cars = [c,d], player = {x:lot.x,z:lot.z+25};
  const manager = createActiveParking({
    scene:{}, city:{groundAt:()=>.25}, lots:[lot], traffic:cars, player,
    low:()=>true, held:car=>car===c,
  });
  manager.tick(.25);
  assert.equal(manager.owns(c),false);
  assert.equal(manager.owns(d),true);
  assert.equal(manager.canTake(d),false);
  const starting = d.x;
  manager.tick(.25);
  assert.ok(d.x > starting);
  assert.equal(manager.visits[0].phase,'enter');
  cars.pop();
  manager.tick(.25);
  assert.equal(manager.visits.length,0);
  assert.equal(manager.take(d),false);
});
