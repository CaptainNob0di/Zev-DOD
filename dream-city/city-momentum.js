// City Double: make two different active city challenges reinforce one another.
export const CITY_DOUBLE = Object.freeze({ windowMs: 6 * 60_000, cooldownMs: 12 * 60_000, bonus: 250, deliverySecondsLeft: 15 });
const activities = {
  race: 'finish top 3 in a race',
  delivery: 'finish a delivery with 15s+ left',
};
const other = kind => kind === 'race' ? 'delivery' : 'race';
const clean = (data, now) => {
  const clock = Number(data?.cooldownUntil);
  // Absurd or expired local dates cannot make the game wait indefinitely.
  const cooldownUntil = clock > now ? Math.min(clock, now + CITY_DOUBLE.cooldownMs) : 0;
  const expiresAt = Number(data?.expiresAt);
  const valid = !cooldownUntil && Object.hasOwn(activities, data?.first) &&
    expiresAt > now && expiresAt <= now + CITY_DOUBLE.windowMs;
  return { first: valid ? data.first : null, expiresAt: valid ? expiresAt : 0, cooldownUntil };
};
const remaining = (until, now) => {
  const sec = Math.ceil((until - now) / 1000);
  return sec >= 60 ? Math.ceil(sec / 60) + 'm' : sec + 's';
};
export const cityMomentumHint = (data, now = Date.now()) => {
  const state = clean(data, now);
  if (state.cooldownUntil) return `City Double reopens in ${remaining(state.cooldownUntil, now)}.`;
  if (state.first) return `City Double 1/2: ${activities[other(state.first)]} in ${remaining(state.expiresAt, now)}.`;
  return 'City Double: place top 3 in a race and finish a delivery with 15s+ left, within 6 minutes. +$250.';
};
// Call just once on successful, authoritative local challenge completion.
export function advanceCityMomentum(data, { kind, place, secondsLeft } = {}, now = Date.now()) {
  const state = clean(data, now);
  const qualified = (kind === 'race' && Number.isInteger(place) && place >= 1 && place <= 3) ||
    (kind === 'delivery' && Number.isFinite(secondsLeft) && secondsLeft >= CITY_DOUBLE.deliverySecondsLeft);
  if (!qualified || state.cooldownUntil || state.first === kind) return { state, bonus: 0, message: '' };
  if (!state.first) {
    state.first = kind;
    state.expiresAt = now + CITY_DOUBLE.windowMs;
    return { state, bonus: 0, message: `CITY DOUBLE 1/2: ${activities[other(kind)]} in 6m` };
  }
  state.first = null;
  state.expiresAt = 0;
  state.cooldownUntil = now + CITY_DOUBLE.cooldownMs;
  return { state, bonus: CITY_DOUBLE.bonus, message: `CITY DOUBLE +$${CITY_DOUBLE.bonus} BONUS` };
}
