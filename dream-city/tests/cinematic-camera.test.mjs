import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDriveCinematic, easeCameraFov } from '../cinematic-camera.js';

function across(lens, frames, dt, speed, max = 30, active = true) {
  let x = 0;
  for (let i = 0; i < frames; ++i) x = lens.update(dt, speed, max, active);
  return x;
}

test('the drive lens stays still for parking or reverse and eases into a bounded effect', () => {
  const lens = createDriveCinematic({ matches: false });
  assert.equal(across(lens, 30, 1 / 60, 4), 0);
  assert.equal(across(lens, 30, 1 / 60, -24), 0);
  assert.ok(lens.update(1 / 60, 28, 30) < .1);
  assert.ok(across(lens, 40, 1 / 60, 28) > .85);
  assert.ok(across(lens, 1000, 1 / 60, Infinity) === 0);
  assert.equal(across(lens, 360, 1 / 60, 150), 1);
  assert.ok(across(lens, 30, 1 / 60, 28, 30, false) < .1);
});

test('frame rate does not change the effective drive camera smoothing', () => {
  const a = across(createDriveCinematic(), 15, 1 / 30, 28);
  const b = across(createDriveCinematic(), 30, 1 / 60, 28);
  assert.ok(Math.abs(a - b) < 1e-10);
  assert.equal(createDriveCinematic().update(15, 28, 30), createDriveCinematic().update(.1, 28, 30));
});

test('live reduced-motion changes suppress the effect and reset clears an old lens', () => {
  const preference = { matches: false };
  const lens = createDriveCinematic(preference);
  assert.ok(across(lens, 60, 1 / 60, 28, 30) > .9);
  preference.matches = true;
  assert.equal(lens.update(1 / 60, 28, 30), 0);
  preference.matches = false;
  assert.ok(lens.update(1 / 60, 28, 30) < .1);
  lens.reset();
  assert.equal(lens.update(1 / 60, 0, 30), 0);
});

test('projection only updates for visible FOV changes and does not jump on the first frame', () => {
  let calls = 0;
  const camera = { fov: 62, updateProjectionMatrix() { calls++; } };
  assert.equal(easeCameraFov(camera, 62, 1 / 60), false);
  assert.equal(easeCameraFov(camera, 62.02, 1 / 60), false);
  assert.equal(easeCameraFov(camera, 67, NaN), false);
  assert.equal(easeCameraFov(camera, 67, 1 / 60), true);
  assert.ok(camera.fov > 62 && camera.fov < 63);
  for (let i = 0; i < 90; i++) easeCameraFov(camera, 67, 1 / 60);
  assert.ok(Math.abs(camera.fov - 67) < .2);
  assert.ok(calls < 45);
});
