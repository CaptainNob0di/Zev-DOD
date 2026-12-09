// Drop visual cost, not traffic or simulation. A mobile session only steps down:
// repeatedly rebuilding render targets to chase short FPS changes can itself stall.
export function createMobileFrameBudget({ safe = false } = {}) {
  let tier = safe ? 1 : 0;
  let pressure = 0, worst = 0, freezes = 0;
  const reset = () => { pressure = 0; };
  function sample(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return false;
    worst = Math.max(worst, ms);
    if (ms >= 500) freezes++;
    pressure = Math.max(0, pressure + (ms >= 500 ? 5 : ms > 85 ? 2 : ms > 50 ? .65 : -.6));
    if (pressure < 8 || tier >= 2) return false;
    tier++;
    reset();
    return true;
  }
  function limits(quality, requestedView = 1) {
    const view = Math.max(.75, Math.min(1.3, Number(requestedView) || 1));
    if (tier === 2) return { far: Math.max(128, 138 * view), ratio: .48, effects: false };
    if (tier === 1) return { far: Math.max(135, 158 * view), ratio: .56, effects: false };
    const far = [160, 188, 216, 250, 285][quality] ?? 160;
    const ratio = [.60, .75, .85, .95, 1.05][quality] ?? .6;
    return { far: Math.max(135, far * view), ratio, effects: quality >= 3 };
  }
  return { sample, reset, limits, get tier() { return tier; }, get state() { return { tier, worst, freezes }; } };
}
