import assert from 'node:assert/strict';
import test from 'node:test';
import { createApartmentCrew } from '../apartment-crew.js';

function setup({ SAVE = {}, leases = { '0:2b': 200, '1': 200 } } = {}) {
  const a = { key: '0:2b', i: 0, floor: 2, side: 1 };
  const b = { key: '1', i: 0, floor: 0, side: 0 };
  const home = { index: 0, x: 100, z: 100, entryZ: 110.4, units: [a] };
  const loft = { index: 1, x: 200, z: 200, entryZ: 210.4, units: [b] };
  const player = { x: 100, y: .25, z: 111 };
  const world = new Set(), notices = [], state = { now: 100, crew: 'ZEV', saves: 0, blocked: false, here: null };
  const posts = createApartmentCrew({
    SAVE, save: () => state.saves++, homes: [home, loft], player,
    leaseEnd: unit => leases[unit.key] || 0,
    crew: () => state.crew, color: () => '#decafe', unitHere: () => state.here,
    levelY: f => .25 + 3.3 * f, groundAt: () => .25,
    clearAt: () => !state.blocked,
    makePerson: () => {
      const root = { userData: {}, position: { set(x, y, z) { Object.assign(this, { x, y, z }); } }, rotation: {} };
      return { root };
    },
    attach: root => world.add(root), remove: root => world.delete(root), pose() {},
    notify: msg => notices.push(msg), now: () => state.now,
  });
  const actor = slot => [...world].find(root => root.userData.apartmentCrew.slot === slot);
  return { SAVE, leases, a, b, home, loft, player, world, notices, state, posts, actor };
}
test('phone toggles visible NPC posts with one per role and no door overlap', () => {
  const { posts, SAVE, a, home, state, actor, world, player } = setup();
  assert.match(posts.html(home, a), /POST INSIDE/);
  assert.equal(posts.action('aptcrew:0:0:inside'), true);
  assert.equal(posts.action('aptcrew:0:0:outside'), true);
  assert.deepEqual(Object.keys(SAVE.apartmentCrewV1).sort(), ['inside', 'outside']);
  assert.equal(actor('inside'), undefined);
  assert.equal(actor('outside').position.x, 102.65);
  assert.equal(actor('outside').visible, true);
  state.here = a;
  player.y = 6.85;
  posts.tick(.05);
  assert.equal(actor('inside').visible, true);
  assert.equal(actor('inside').position.y, 6.85);
  assert.equal(actor('outside').visible, false);
  assert.match(posts.html(home, a), /RECALL INSIDE/);
  posts.action('aptcrew:0:0:inside');
  assert.equal(world.size, 1);
  assert.equal(SAVE.apartmentCrewV1.inside, undefined);
});
test('rental renewal keeps current posts, expiry or crew changes remove them', () => {
  const { posts, SAVE, leases, a, state, world } = setup();
  posts.action('aptcrew:0:0:outside');
  state.now = 150;
  leases[a.key] = 300;
  posts.onLeasePaid(a, 200, 300);
  assert.equal(SAVE.apartmentCrewV1.outside.until, 300);
  state.now = 201;
  posts.tick();
  assert.equal(world.size, 1);
  state.crew = 'NEW';
  posts.tick();
  assert.equal(world.size, 0);
  assert.deepEqual(SAVE.apartmentCrewV1, {});
  posts.action('aptcrew:0:0:outside');
  state.now = 301;
  leases[a.key] = 500;
  posts.onLeasePaid(a, 300, 500);
  assert.deepEqual(SAVE.apartmentCrewV1, {});
  assert.equal(world.size, 0);
});
test('saved posts restore only under an active lease and same crew', () => {
  const { SAVE, posts, state, actor } = setup();
  posts.action('aptcrew:0:0:outside');
  const stored = JSON.parse(JSON.stringify(SAVE));
  const fresh = setup({ SAVE: stored });
  fresh.posts.tick();
  assert.equal(fresh.actor('outside').visible, true);
  state.now = 210;
  posts.tick();
  assert.equal(actor('outside'), undefined);
});
test('unleased, solo, blocked, and invalid requests cannot spawn or save anything', () => {
  const { SAVE, posts, leases, a, home, state, world } = setup();
  state.crew = '';
  assert.match(posts.html(home, a), /Join or start/);
  posts.action('aptcrew:0:0:outside');
  assert.equal(state.saves, 0);
  state.crew = 'ZEV';
  state.blocked = true;
  posts.action('aptcrew:0:0:outside');
  assert.equal(state.saves, 0);
  leases[a.key] = 0;
  assert.equal(posts.html(home, a), '');
  posts.action('aptcrew:0:0:outside');
  assert.equal(posts.action('aptcrew:0:0:constructor'), false);
  assert.equal(state.saves, 0);
  assert.equal(world.size, 0);
  assert.deepEqual(SAVE.apartmentCrewV1, {});
});
