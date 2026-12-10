/** Tiny presentation-only driving camera. No world, input or renderer dependencies. */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const seconds = dt => Number.isFinite(dt) ? clamp(dt, 0, .1) : 0;
const ease = (a, b, rate, dt) => a + (b - a) * -Math.expm1(-rate * dt);

/**
 * Drive-camera motion intensity, 0..1. A broad dead zone at parking speeds and
 * a smoothstep curve keep the lens quiet near zero and at top speed.
 */
export function createDriveCinematic(reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')) {
  let blend = 0;
  return {
    reset() { blend = 0; },
    update(dt, speed, maxSpeed, active = true) {
      if (reducedMotion?.matches) { blend = 0; return blend; }
      const top = Number.isFinite(maxSpeed) && maxSpeed > 0 ? maxSpeed : 30;
      const forward = active && Number.isFinite(speed) ? Math.max(0, speed) : 0;
      const t = clamp((forward / top - .18) / .72, 0, 1);
      const aim = t * t * (3 - 2 * t);
      blend = ease(blend, aim, aim > blend ? 3.5 : 5, seconds(dt));
      // Don't keep evaluating a drifting tail once the effect settles.
      if (Math.abs(blend - aim) < .001) blend = aim;
      return blend;
    },
  };
}

/** Time-based filter; keep projection writes out of steady state. */
export function easeCameraFov(camera, target, dt) {
  if (!Number.isFinite(target) || !Number.isFinite(camera.fov)) return false;
  if (Math.abs(target - camera.fov) < .1) return false;
  const next = ease(camera.fov, target, 9, seconds(dt));
  if (Math.abs(next - camera.fov) < .025) return false;
  camera.fov = next;
  camera.updateProjectionMatrix();
  return true;
}
