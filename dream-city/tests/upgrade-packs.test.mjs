import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { UPGRADE_PACKS, applyOwnedPacks, storeItems } from '../upgrade-packs.js';

const fixtures = UPGRADE_PACKS.map(p => ({
  id: p.id, item: p.id, qty: 1, game: 'dream-city', once: true, consumable: false,
  coins: p.coins, usd_cents: p.cents,
}));
const now = 1785000000000;
const day = 86400000;

test('owned bundle extends a current lease and preserves cash and existing vehicles', () => {
  const save = { cash: 610, cars: ['hatch', 'sedan'], lifeV1: { leases: { 0: now + day }, job: 'taxi' } };
  assert.deepEqual(applyOwnedPacks(save, [fixtures[0]], now), [UPGRADE_PACKS[0]]);
  assert.deepEqual(save.cars, ['hatch', 'sedan']);
  assert.equal(save.cash, 1860);
  assert.equal(save.lifeV1.leases[0], now + 3 * day);
  assert.equal(save.lifeV1.job, 'taxi');
});

test('repeated wallet sync and save reload do not grant the same bundle twice', () => {
  const save = { cash: 0, cars: ['hatch'] };
  applyOwnedPacks(save, fixtures, now);
  const restored = JSON.parse(JSON.stringify(save));
  assert.equal(applyOwnedPacks(restored, fixtures, now + day).length, 0);
  assert.deepEqual(restored, save);
  assert.equal(save.cash, 13250);
  assert.deepEqual(save.cars, ['hatch', 'sedan', 'pickup', 'sport', 'luxury']);
  assert.deepEqual(Object.values(save.lifeV1.leases).sort(), [now + 2 * day, now + 7 * day, now + 7 * day]);
});

test('wallet entries from other games and zero-quantity entries never deliver a pack', () => {
  const save = { cash: 500, cars: ['hatch'] };
  assert.equal(applyOwnedPacks(save, [{ ...fixtures[0], game: 'solitaire' }, { ...fixtures[1], qty: 0 }], now).length, 0);
  assert.equal(save.cash, 500);
});

test('store uses its server catalog and SQL preserves the expected prices and grant type', () => {
  assert.deepEqual(storeItems([]), []);
  assert.equal(storeItems([{ ...fixtures[0], usd_cents: 349 }])[0].usd, '3.49');
  assert.deepEqual(storeItems([{ ...fixtures[0], consumable: true }]), []);
  const sql = readFileSync(new URL('../../perci-game/payments/dream-city-packs.sql', import.meta.url), 'utf8');
  for (const p of UPGRADE_PACKS) {
    assert.match(sql, new RegExp(`'${p.id}',\\s+${p.coins},\\s+${p.cents}, true, false, 1, 'dream-city', false`));
  }
});
