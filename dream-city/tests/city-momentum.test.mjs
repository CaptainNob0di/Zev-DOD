import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { advanceCityMomentum as advance, cityMomentumHint, CITY_DOUBLE } from '../city-momentum.js';

const time = 20_000_000;
const race = { kind: 'race', place: 3 };
const delivery = { kind: 'delivery', secondsLeft: 15 };

test('City Double pays once for two qualifying types in either order', () => {
  for (const [first, second, name] of [[race, delivery, 'delivery'], [delivery, race, 'race']]) {
    const start = advance(null, first, time);
    assert.equal(start.bonus, 0);
    assert.match(start.message, new RegExp(name));
    const saved = JSON.parse(JSON.stringify(start.state));
    assert.match(cityMomentumHint(saved, time + 1000), /1\/2/);
    const won = advance(saved, second, time + 1500);
    assert.equal(won.bonus, 250);
    assert.match(won.message, /\+\$250/);
    assert.equal(won.state.first, null);
    assert.match(cityMomentumHint(won.state, time + 2000), /reopens/);
    assert.equal(advance(won.state, second, time + 2100).bonus, 0);
    assert.equal(advance(won.state, first, won.state.cooldownUntil).state.first, first.kind);
  }
});

test('repeating a single action cannot earn money or extend the window', () => {
  const started = advance(null, race, time);
  for (let i = 1; i <= 3; i++) {
    const repeat = advance(started.state, race, time + i * 40_000);
    assert.equal(repeat.bonus, 0);
    assert.equal(repeat.state.expiresAt, time + CITY_DOUBLE.windowMs);
  }
  const tooLate = advance(started.state, delivery, time + CITY_DOUBLE.windowMs);
  assert.equal(tooLate.bonus, 0);
  assert.equal(tooLate.state.first, 'delivery');
});

test('slow deliveries, non-podium finishes, and passive operations do not qualify', () => {
  for (const result of [{ kind: 'delivery', secondsLeft: 14.99 }, { kind: 'delivery', secondsLeft: NaN },
    { kind: 'race', place: 4 }, { kind: 'race', place: 0 }, { kind: 'race', place: '1' },
    { kind: 'oprun', place: 1, secondsLeft: 20 }, {}, { kind: 'mission', place: 2 }]) {
    const attempt = advance(null, result, time);
    assert.equal(attempt.bonus, 0);
    assert.equal(attempt.state.first, null);
  }
});
