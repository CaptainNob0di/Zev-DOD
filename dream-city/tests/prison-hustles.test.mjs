import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene } from '../../perci-moto/vendor/three.module.js';
import { createPrisonHustles } from '../prison-hustles.js';

function setup() {
  const scene = new Scene(), pl = { x: 0, y: .35, z: 0 }, record = {};
  let cash = 0, risk = false, active = true;
  const catches = [];
  const hustle = createPrisonHustles({
    scene, player: () => pl, yard: () => ({ x0: 0, z0: 0 }), custody: () => record,
    allowed: () => active, position: (x, z) => ({ x, z }),
    makePerson: name => Object.assign(new Group(), { name }),
    makeMarker: name => Object.assign(new Group(), { name }),
    watched: () => risk, notify: () => {}, credit: n => { cash += n; },
    caught: (why, repeat) => catches.push([why, repeat]), save: () => {}, random: () => 0,
  });
  hustle.tick(.01);
  const move = name => { const p = scene.getObjectByName(name).position; pl.x = p.x; pl.z = p.z; };
  return { hustle, record, scene, move, cash: () => cash, watch: yes => { risk = yes; },
    open: yes => { active = yes; }, catches };
}

test('yard run pays only when the marked parcel is collected and handed in', () => {
  const { hustle, record, move, cash } = setup();
  move('Yard runner');
  assert.equal(hustle.use(), true);
  assert.equal(hustle.use(), false);
  move('Yard parcel');
  assert.equal(hustle.use(), true);
  assert.equal(record.yardParcel, true);
  assert.equal(cash(), 0);
  move('Yard runner');
  assert.equal(hustle.use(), true);
  assert.equal(cash(), 85);
  assert.equal(record.yardParcel, false);
  assert.equal(hustle.use(), false);
});

test('card timing pays once and guarded actions can lead to discipline', () => {
  const { hustle, move, cash, watch, catches } = setup();
  move('Card shark');
  assert.equal(hustle.use(), true);
  assert.equal(hustle.use(), true);
  assert.equal(cash(), 0);
  hustle.tick(7);
  assert.equal(hustle.use(), true);
  hustle.tick(1.2);
  assert.match(hustle.label(), /MATCH NOW/);
  assert.equal(hustle.use(), true);
  assert.equal(cash(), 45);
  hustle.tick(16);
  watch(true);
  assert.equal(hustle.use(), true);
  hustle.tick(1.2);
  assert.equal(hustle.use(), true);
  assert.equal(cash(), 45);
  assert.equal(catches.length, 1);
  assert.equal(catches[0][1], false);
  hustle.tick(21);
  move('Yard runner');
  hustle.use();
  move('Yard parcel');
  hustle.use();
  assert.equal(catches[1][1], true);
});

test('a shakedown confiscates a carried parcel without paying and yard closure hides contacts', () => {
  const { hustle, record, scene, move, cash, open } = setup();
  move('Yard runner'); hustle.use();
  move('Yard parcel'); hustle.use();
  assert.equal(hustle.confiscate(), true);
  assert.equal(record.yardParcel, false);
  assert.equal(hustle.confiscate(), false);
  assert.equal(cash(), 0);
  open(false); hustle.tick(.1);
  assert.equal(scene.children.length, 0);
});
