import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCrewInvites, CREW_INVITE_MS } from '../crew-invites.js';

function setup() {
  let time = 1000000, next = 0, online = true;
  const metadata = new Map([
    ['a', { name: '<A>', crew: 'GOLD', col: '#ffd600' }],
    ['b', { name: 'Bee', crew: 'BLUE' }],
    ['c', { name: 'Cee', crew: 'SOLO-CEE' }],
  ]);
  const messages = [], states = new Map();
  function add(name) {
    const notifications = [], joins = [];
    const app = createCrewInvites({
      self: name, roster: () => metadata, online: () => online, now: () => time,
      makeId: () => 'invite-' + ++next, currentCrew: () => metadata.get(name).crew,
      changed: () => {}, notify: text => notifications.push(text),
      joinCrew: (crew, col) => { metadata.get(name).crew = crew; joins.push([crew, col]); },
      send: m => messages.push({ ...m, from: name }),
    });
    const entry = { app, notifications, joins };
    states.set(name, entry);
    return entry;
  }
  function deliver(index, target) {
    const m = messages[index];
    return states.get(target || m.to).app.receive(m);
  }
  return { a: add('a'), b: add('b'), c: add('c'), metadata, messages, deliver,
    advance: ms => { time += ms; }, offline: () => { online = false; } };
}

test('invites are addressed, show the correct crew, and require acceptance to change membership', () => {
  const { a, b, c, metadata, messages, deliver } = setup();
  assert.equal(a.app.invite('b'), true);
  assert.equal(deliver(0, 'c'), false);
  assert.equal(c.app.count(), 0);
  assert.equal(deliver(0), true);
  assert.equal(metadata.get('b').crew, 'BLUE');
  assert.match(b.app.view(), /&lt;A&gt; invited you/);
  assert.match(b.app.view(), /leave BLUE and join GOLD/);
  assert.equal(b.app.respond('a', true), true);
  assert.deepEqual(b.joins, [['GOLD', '#ffd600']]);
  assert.equal(metadata.get('b').crew, 'GOLD');
  assert.equal(messages[1].accepted, true);
  assert.equal(deliver(1), true);
  assert.match(a.notifications.at(-1), /Bee accepted/);
});

test('decline, invite spam, payload mismatch, stale sender and expiry do not join', () => {
  const { a, b, c, metadata, messages, deliver, advance, offline } = setup();
  assert.equal(c.app.invite('a'), false);
  assert.equal(a.app.invite('b'), true);
  assert.equal(a.app.invite('b'), false);
  assert.equal(b.app.receive({ ...messages[0], crew: 'FAKE' }), false);
  assert.equal(b.app.receive({ ...messages[0], from: 'unlisted' }), false);
  assert.equal(deliver(0), true);
  assert.equal(b.app.respond('a', false), true);
  assert.equal(deliver(0), false);
  assert.equal(deliver(1), true);
  assert.match(a.notifications.at(-1), /Bee declined/);
  assert.equal(a.app.invite('b'), false);
  advance(CREW_INVITE_MS + 1);
  assert.equal(deliver(0), false);
  assert.equal(a.app.invite('b'), true);
  assert.equal(deliver(2), true);
  advance(CREW_INVITE_MS + 1);
  assert.equal(b.app.respond('a', true), false);
  assert.equal(a.app.invite('b'), true);
  assert.equal(deliver(3), true);
  metadata.get('a').crew = 'GREEN';
  assert.equal(b.app.respond('a', true), false);
  assert.equal(metadata.get('b').crew, 'BLUE');
  assert.equal(b.joins.length, 0);
  offline();
  assert.equal(a.app.invite('c'), false);
});
