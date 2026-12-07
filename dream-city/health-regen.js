// Dream City health only. The grace period uses simulation time, not wall time.
export const REGEN_DELAY = 7;
export const REGEN_PER_SECOND = 4;

export function createHealthRegen() {
  let quiet = 0, lastHp, lastHit;
  return (dt, state, active = true) => {
    const { hp, hurtT, dead } = state;
    const wasHit = lastHp !== undefined && (hp < lastHp || !Object.is(hurtT, lastHit));
    lastHit = hurtT;
    if (!active || dead || !(hp > 0) || wasHit) quiet = 0;
    else if (Number.isFinite(dt) && dt > 0 && Number.isFinite(hp)) {
      const recovery = Math.max(0, dt - (REGEN_DELAY - quiet));
      quiet = Math.min(REGEN_DELAY, quiet + dt);
      if (recovery > 0 && hp < 100) state.hp = Math.min(100, hp + recovery * REGEN_PER_SECOND);
    }
    lastHp = state.hp;
  };
}
