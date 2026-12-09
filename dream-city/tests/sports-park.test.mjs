import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, SPORTS_PARK, parkContains, crossedGate, trackDriver } from '../race-circuits.js';
import { launchBall, simulateBall } from '../basketball.js';
import { courtHoops } from '../sports-park.js';
import { driveCar } from '../../games/citykit/citykit.js';

for (const track of Object.values(TRACKS)) {
  test(`${track.name} has a closed course and requires each gate in the correct direction`, () => {
    assert.ok(track.length > 400);
    assert.deepEqual(track.point(track.length), track.start);
    assert.equal(track.pts.length, track.laps * track.gatesPerLap);
    const gate = track.pts[0];
    const before = track.point(gate.along - 1), after = track.point(gate.along + 1);
    assert.equal(crossedGate(before, after, gate, track.width / 2), true);
    assert.equal(crossedGate(after, before, gate, track.width / 2), false);
    assert.equal(crossedGate(track.point(gate.along - 1, track.width), track.point(gate.along + 1, track.width), gate, track.width / 2), false);
    assert.ok(track.path.every(p => parkContains(p.x, p.z)));
  });
  test(`AI cars can run the full ${track.surface} race using the regular vehicle physics`, () => {
    for (const lane of [-2.5, 2.5]) {
      const start = track.point(-25, lane);
      const car = { ...start, yaw: Math.atan2(start.ux, start.uz), speed: 0, spin: 0, steer: 0,
        M: { speed: 30, accel: 12, wid: 2.3 }, root: { position: { set() {} }, rotation: {} }, body: { rotation: {} }, wheels: [] };
      let gate = 0;
      for (let elapsed = 0; elapsed < 125 && gate < track.pts.length; elapsed += 1 / 60) {
        const before = { x: car.x, z: car.z };
        driveCar(car, trackDriver(track, car, lane), 1 / 60, { collide: point => point });
        if (crossedGate(before, car, track.pts[gate], track.width / 2)) gate++;
        assert.ok(track.nearest(car.x, car.z).width < track.width / 2);
      }
      assert.equal(gate, track.pts.length);
    }
  });
}

test('the east entrance admits a car while keeping the rest of the city boundary', () => {
  assert.equal(parkContains(SPORTS_PARK.x0 + 2, SPORTS_PARK.gateZ), true);
  assert.equal(parkContains(SPORTS_PARK.x0 + 2, SPORTS_PARK.gateZ + 20), false);
  assert.equal(parkContains(SPORTS_PARK.x1 + 2, SPORTS_PARK.gateZ), false);
});

test('both baskets count a made shot once and distinguish two from three points', () => {
  for (const hoop of courtHoops()) for (const [distance, expected] of [[4, 2], [7.2, 3]]) {
    const ball = { x: hoop.x, y: 1.85, z: hoop.z - hoop.side * distance };
    launchBall(ball, hoop, .62, hoop.side > 0 ? 0 : Math.PI);
    let scored = 0;
    for (let step = 0; step < 240; step++) scored += simulateBall(ball, 1 / 60);
    assert.equal(scored, expected);
    assert.equal(ball.shot, false);
    assert.ok(ball.y >= .4 - 1e-6, 'a loose ball stays above the floor');
  }
});

test('an early release can miss and a ball traveling upward through the rim cannot score', () => {
  const [hoop] = courtHoops();
  const ball = { x: hoop.x, y: 1.85, z: hoop.z + 7.2 };
  launchBall(ball, hoop, .25, Math.PI);
  for (let step = 0; step < 240; step++) assert.equal(simulateBall(ball, 1 / 60), 0);
  assert.equal(simulateBall({ x: hoop.x, y: hoop.y - .03, z: hoop.z, vx: 0, vy: 4, vz: 0, points: 2, shot: true }, .02), 0);
});
