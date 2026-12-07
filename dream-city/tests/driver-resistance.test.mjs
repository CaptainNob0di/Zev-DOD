import assert from 'node:assert/strict';
import test from 'node:test';
import { createDriverResistance } from '../driver-resistance.js';

function setup() {
  const car = { x: 0, z: 0, speed: 10 }, player = { x: 2, z: 0 };
  const driver = { fight: 14, down: 0 }, removed = [], messages = [];
  const s = createDriverResistance({
    player, available: () => !player.car,
    spawn: () => driver, remove: q => removed.push(q), notify: text => messages.push(text),
  });
  return { s, car, player, driver, removed, messages };
}
test('occupied traffic stops and is only claimed after its driver goes down', () => {
  const { s, car, driver, removed } = setup();
  assert.equal(s.attempt(car), false);
  assert.equal(car.speed, 0);
  assert.equal(s.attempt(car), false);
  assert.equal(s.holds(car), true);
  driver.down = 10;
  s.tick(.1, [car]);
  assert.equal(s.label(car), 'TAKE CAR');
  assert.equal(s.attempt(car), true);
  assert.equal(s.holds(car), false);
  assert.deepEqual(removed, []);
  s.tick(12, []);
  assert.deepEqual(removed, [driver]);
});
test('retreat, a removed vehicle, or an expired encounter releases traffic', () => {
  for (const cause of ['retreat', 'removed', 'timeout', 'entered other car']) {
    const { s, car, driver, player, removed } = setup();
    s.attempt(car);
    if (cause === 'retreat') player.x = 30;
    if (cause === 'entered other car') player.car = {};
    s.tick(cause === 'timeout' ? 14 : 1, cause === 'removed' ? [] : [car]);
    assert.equal(s.holds(car), false, cause);
    assert.deepEqual(removed, [driver], cause);
  }
});
