import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../perci-moto/vendor/three.module.js';
import { createBodyLoot } from '../body-loot.js';

function setup() {
  const scene = new THREE.Scene();
  const actor = { x: 10, y: 0, z: 10 };
  let cash = 0, rounds = 0, capacity = 2, allowed = true;
  const loot = createBodyLoot({
    THREE, scene, player: () => actor, groundAt: () => 0, canCollect: () => allowed,
    giveCash: n => { cash += n; }, notify: () => {},
    giveAmmo: n => {
      const qty = Math.min(n, capacity - rounds);
      rounds += qty;
      return { qty, name: 'Test weapon' };
    },
  });
  return { scene, actor, loot, rewards: () => [cash, rounds], capacity: n => { capacity = n; }, allow: yes => { allowed = yes; } };
}

test('cash and ammo only collect once, on foot and near the pickup', () => {
  const { scene, actor, loot, rewards, capacity, allow } = setup();
  const npc = { x: 0, z: 0 };
  assert.equal(loot.spawn(npc, { cash: 20, ammo: 5 }), true);
  assert.equal(loot.spawn(npc, { cash: 20, ammo: 5 }), false);
  loot.tick(.5);
  assert.deepEqual(rewards(), [0, 0]);
  actor.x = actor.z = 0;
  actor.y = 3;
  loot.tick(.5);
  actor.y = 0;
  allow(false);
  loot.tick(.5);
  assert.deepEqual(rewards(), [0, 0]);
  allow(true);
  loot.tick(.5);
  loot.tick(.5);
  assert.deepEqual(rewards(), [20, 2]);
  assert.equal(scene.children.length, 1);
  capacity(5);
  loot.tick(.5);
  assert.deepEqual(rewards(), [20, 5]);
  assert.equal(scene.children.length, 0);
  assert.equal(loot.spawn(npc), false);
});

test('uncollected drops expire and have a scene budget', () => {
  const { scene, loot, rewards } = setup();
  for (let i = 0; i < 40; i++) loot.spawn({ x: i, z: 0 });
  assert.equal(scene.children.length, 28);
  loot.tick(45);
  assert.equal(scene.children.length, 0);
  assert.deepEqual(rewards(), [0, 0]);
});
