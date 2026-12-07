import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHealthRegen, REGEN_DELAY as delay, REGEN_PER_SECOND as rate } from '../health-regen.js';

test('health heals only after the delay, at four per second, and caps at 100', () => {
  const tick = createHealthRegen(), hp = { hp: 50, sh: 20, hurtT: 0 };
  tick(delay, hp);
  assert.equal(hp.hp, 50);
  tick(2, hp);
  assert.equal(hp.hp, 50 + 2 * rate);
  tick(60, hp);
  assert.equal(hp.hp, 100);
  assert.equal(hp.sh, 20);
});

test('any recorded hit restarts the grace period, even when armor absorbs it', () => {
  const tick = createHealthRegen(), hp = { hp: 40, sh: 12, hurtT: 0 };
  tick(6, hp);
  hp.sh = 8; hp.hurtT = 6;
  tick(.1, hp);
  tick(6.9, hp);
  assert.equal(hp.hp, 40);
  hp.hp = 30;
  tick(.05, hp);
  tick(7, hp);
  assert.equal(hp.hp, 30);
  tick(1, hp);
  assert.equal(hp.hp, 34);
  assert.equal(hp.sh, 8);
});

test('paused, stunned and downed players do not regenerate or revive', () => {
  const tick = createHealthRegen(), hp = { hp: 50, hurtT: 0, dead: false };
  tick(30, hp, false);
  assert.equal(hp.hp, 50);
  tick(2, hp);
  assert.equal(hp.hp, 50);
  hp.hp = 0; hp.dead = true;
  tick(60, hp);
  assert.equal(hp.hp, 0);
  assert.equal(hp.dead, true);
});
