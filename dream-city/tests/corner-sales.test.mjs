import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene } from '../../perci-moto/vendor/three.module.js';
import { CORNER_RULES as R, createCornerSales } from '../corner-sales.js';

function setup({ readyAt = 0, ...existing } = {}) {
  let time = 1000, controlled = true, crew = true, trading = true, saves = 0;
  const scene = new Scene(), pl = { x: 4, y: .25, z: 4 };
  const sales = [];
  const corner = { id: '1-1', name: 'Test block', x: 4, z: 4 };
  const SAVE = { cash: 1000, crewCol: '#aaffbb', cornerV1: { readyAt, ...existing } };
  const app = createCornerSales({
    SAVE, scene, now: () => time, random: () => 0, makePerson: () => ({ root: new Group() }),
    animPerson: () => {}, groundAt: () => .25, player: () => pl,
    nearby: () => controlled && Math.hypot(corner.x - pl.x, corner.z - pl.z) < 4.75 ? corner : null,
    nearest: () => controlled ? corner : null, owns: () => controlled,
    hasCrew: () => crew, canTrade: () => trading,
    route: () => {}, notify: () => {}, paintCash: () => {}, save: () => saves++, onSale: at => { sales.push(at); },
  });
  return { app, SAVE, scene, pl, sales, advance: n => { time += n; }, ownership: yes => { controlled = yes; },
    crew: yes => { crew = yes; }, trading: yes => { trading = yes; }, saves: () => saves };
}

test('buying, timed growing and harvesting update the saved stash without overflow', () => {
  const { app, SAVE, advance, saves } = setup({ stock: 2 });
  assert.equal(app.action('buy'), true);
  assert.equal(SAVE.cash, 1000 - R.buyCost);
  assert.equal(SAVE.cornerV1.stock, 8);
  assert.equal(app.action('grow'), true);
  assert.equal(app.action('grow'), false);
  assert.equal(app.action('harvest'), false);
  advance(R.growMs);
  assert.equal(app.action('harvest'), true);
  assert.equal(SAVE.cornerV1.readyAt, 0);
  assert.equal(SAVE.cornerV1.stock, 16);
  assert.equal(SAVE.cash, 1000 - R.buyCost - R.growCost);
  assert.equal(saves(), 3);
  SAVE.cornerV1.stock = R.capacity - 1;
  assert.equal(app.action('buy'), false);
});

test('customer walks up before a player sale and cannot pay twice', () => {
  const { app, SAVE, scene, pl, trading } = setup({ stock: 4 });
  pl.x += 6;
  assert.equal(app.action('self'), false);
  pl.x -= 6;
  assert.equal(app.action('self'), true);
  assert.equal(app.sell(), false);
  app.tick(2);
  const buyer = scene.getObjectByName('Corner customer');
  assert.ok(buyer);
  assert.equal(buyer.position.x, 14.5);
  app.tick(2);
  assert.ok(buyer.position.x < 14.5);
  app.tick(2);
  assert.match(app.offer(), /SELL STOCK.*30/);
  assert.equal(SAVE.cash, 1000);
  trading(false);
  assert.equal(app.sell(), false);
  trading(true);
  assert.equal(app.sell(), true);
  assert.equal(app.sell(), false);
  assert.deepEqual(SAVE.cornerV1, { stock: 3, sold: 1, earned: 30, readyAt: 0 });
  assert.equal(SAVE.cash, 1030);
});

test('crew NPC sells from the same stash, and leaving or losing turf closes the corner', () => {
  const { app, SAVE, scene, pl, crew, ownership } = setup({ stock: 4 });
  crew(false);
  assert.equal(app.action('crew'), false);
  crew(true);
  assert.equal(app.action('crew'), true);
  assert.ok(scene.getObjectByName('Corner crew seller'));
  for (let i = 0; i < 88; i++) app.tick(.1);
  assert.equal(SAVE.cornerV1.sold, 1);
  assert.equal(SAVE.cornerV1.stock, 3);
  assert.equal(SAVE.cash, 1030);
  pl.z += 20;
  app.tick(.1);
  assert.equal(scene.children.length, 0);
  app.tick(50);
  assert.equal(SAVE.cornerV1.sold, 1);
  pl.z -= 20;
  assert.equal(app.action('crew'), true);
  ownership(false);
  app.tick(20);
  assert.equal(scene.children.length, 0);
  assert.equal(SAVE.cornerV1.sold, 1);
});

test('three crew sellers serve their own customers at one corner and can be recalled individually', () => {
  const { app, SAVE, scene, sales, saves } = setup({ stock: 6 });
  for (let i = 0; i < 3; i++) assert.equal(app.action('crew'), true);
  assert.equal(app.action('crew'), false);
  assert.match(app.view(), /3 \/ 3 CREW SELLERS/);
  const sellers = () => scene.children.filter(o => o.name === 'Corner crew seller');
  assert.equal(sellers().length, 3);
  for (let i = 0; i < 100 && sales.length < 3; i++) app.tick(.1);
  assert.equal(new Set(sales.map(at => `${at.x},${at.z}`)).size, 3);
  assert.deepEqual(SAVE.cornerV1, { stock: 3, readyAt: 0, sold: 3, earned: 90 });
  assert.equal(SAVE.cash, 1090);
  assert.equal(saves(), 3);
  const [first, second] = sellers();
  assert.equal(app.action('recall'), true);
  assert.deepEqual(sellers(), [first, second]);
  assert.match(app.view(), /2 \/ 3 CREW SELLERS/);
  assert.equal(app.action('stop'), true);
  assert.equal(scene.children.length, 0);
});

test('multiple sellers cannot oversell the last unit of stock', () => {
  const { app, SAVE, scene, sales, saves } = setup({ stock: 1 });
  for (let i = 0; i < 3; i++) assert.equal(app.action('crew'), true);
  for (let i = 0; i < 240; i++) app.tick(.1);
  assert.deepEqual(SAVE.cornerV1, { stock: 0, readyAt: 0, sold: 1, earned: 30 });
  assert.equal(SAVE.cash, 1030);
  assert.equal(sales.length, 1);
  assert.equal(saves(), 1);
  assert.equal(scene.children.length, 0);
});
