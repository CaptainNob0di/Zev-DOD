import test from 'node:test';
import assert from 'node:assert/strict';
import { transferCount, createInventory } from '../inventory.js';
import { leaseKey, levelY, floorAt, rentRate } from '../residences.js';
import { CAR_MODELS, STREET_MODELS, makeCar, damageCar } from '../vehicles.js';

test('legacy lease keys and ground rents stay valid when adding upper suites', () => {
  assert.equal(leaseKey(0, 0), '0');
  assert.equal(leaseKey(1, 0), '1');
  assert.notEqual(leaseKey(1, 1), leaseKey(1, 2));
  assert.equal(rentRate(0, 0), 150);
  assert.equal(rentRate(1, 0), 300);
  for (let level = 0; level < 3; level++) assert.equal(floorAt({ y: levelY(level) }), level);
});

test('stack transfers respect source, destination capacity, and batch size', () => {
  assert.equal(transferCount(40, 80, 90, 30), 10);
  assert.equal(transferCount(40, 0, 90, 30), 30);
  assert.equal(transferCount(2, 0, 5), 2);
  assert.equal(transferCount(4, 6, 5), 0);
});

test('dropped consumables can be recovered without exceeding backpack capacity', () => {
  const oldSave = { inventoryV1: { medkits: 4, trunks: { hatch: { pistol: 30 } } }, guns2: {}, ward: [] };
  let saves = 0;
  const inventory = createInventory({
    SAVE: oldSave,
    ck: { WEAPONS: [], AMMO: {}, K: { reload: 0 } },
    save: () => saves++,
    toast() {},
    ready: () => true,
    syncDrops() {},
    clothes: [],
  });
  const drop = { item: 'medkit', qty: 3 };
  inventory.data().drops.push(drop);
  assert.equal(inventory.pickup(drop), true);
  assert.equal(oldSave.inventoryV1.medkits, 5);
  assert.equal(drop.qty, 2);
  assert.equal(inventory.pickup(drop), false);
  assert.equal(oldSave.inventoryV1.trunks.hatch.pistol, 30);
  assert.equal(saves, 1);
});

test('all street models have separate doors, steering and persistent-damage visuals', () => {
  assert.ok(STREET_MODELS.includes('luxury'));
  assert.ok(STREET_MODELS.includes('pickup'));
  for (const id of STREET_MODELS) {
    const car = makeCar(id);
    assert.equal(car.model, id);
    assert.equal(car.cabin.doors.length, 2);
    assert.equal(car.wheels.length, 4);
    assert.ok(car.cabin.eye.y < CAR_MODELS[id].hgt);
    assert.equal(car.cabin.damage.visible, false);
    damageCar(car, 22);
    assert.ok(car.cabin.wear > 0);
    assert.equal(car.cabin.damage.visible, true);
  }
  assert.equal(makeCar('dirt').open, true);
  assert.equal(makeCar('atv').open, true);
  assert.equal(makeCar('unknown-model').model, 'hatch');
});
