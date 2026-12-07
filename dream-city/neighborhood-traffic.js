const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const sidewalkBudget = level => [7, 9, 11, 13, 14][level] ?? 7;

export function pickNeighborhoodWalk(city, player, view, busy, serial, publicSpot) {
  const max = 25, min = 9, frontX = Math.sin(view.yaw), frontZ = Math.cos(view.yaw);
  const candidates = [];
  for (const L of city.lots) {
    const pad = 1.2, x0 = L.x0 + pad, x1 = L.x1 - pad, z0 = L.z0 + pad, z1 = L.z1 - pad;
    if (player.x < x0 - max || player.x > x1 + max || player.z < z0 - max || player.z > z1 + max) continue;
    const corners = [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
    for (let k = 0; k < 4; k++) {
      const end = (k + 1) % 4, a = corners[k], b = corners[end], length = distance(a, b);
      for (let s = 2 + serial % 3; s < length - 1; s += 4) {
        const at = { x: a.x + (b.x - a.x) * s / length, z: a.z + (b.z - a.z) * s / length };
        const d = distance(at, player);
        if (d < min || d > max || busy.some(q => distance(q, at) < 4.2)) continue;
        const seenDistance = distance(at, view);
        const ahead = ((at.x - player.x) * frontX + (at.z - player.z) * frontZ) / d;
        const score = Math.abs(d - (13 + serial % 4 * 2)) + (seenDistance > 25 ? 8 : 0) - 4 * ahead;
        candidates.push({ ...at, L, c: serial % 2 ? k : end, dir: serial % 2 ? -1 : 1, score });
      }
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  // Line-of-sight first; if the player is behind an obstruction, keep stocking accessible sidewalks.
  let fallback = null;
  for (const p of candidates) {
    if (!publicSpot(p) || city.collide({ x: p.x, z: p.z }, .4, .25).hit) continue;
    if (!city.blocked(view.x, view.z, p.x, p.z)) return p;
    fallback ||= p;
  }
  return fallback;
}

export function nearbyLaneSpec(city, player, spec, serial, traffic) {
  if (spec.crew) return spec;
  const options = [];
  const min = city.roadC(0) + 13, max = city.roadC(city.N) - 13;
  for (const alongX of [serial % 2 === 0, serial % 2 !== 0]) {
    const lateral = alongX ? player.z : player.x, longitudinal = alongX ? player.x : player.z;
    const lanes = alongX ? city.roadsZ : city.roadsX;
    const ranked = lanes.slice().sort((a, b) => Math.abs(a - lateral) - Math.abs(b - lateral)).slice(0, 2);
    for (const road of ranked) for (const dir of [serial % 4 < 2 ? 1 : -1, serial % 4 < 2 ? -1 : 1]) {
      const lane = road + (alongX ? 1 : -1) * dir * 3.5;
      for (const gap of [34, 47, 62]) {
        const s = longitudinal - dir * gap;
        if (s < min || s > max) continue;
        const x = alongX ? s : lane, z = alongX ? lane : s;
        if (traffic.some(c => Math.hypot(c.x - x, c.z - z) < 12)) continue;
        const yaw = alongX ? dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI;
        const score = Math.abs(lane - lateral) * 2.2 + gap + (alongX !== (serial % 2 === 0) ? 6 : 0);
        options.push({ ...spec, alongX, dir, road, lane, s, x, z, yaw, nearSlot: true, score });
      }
    }
  }
  options.sort((a, b) => a.score - b.score);
  return options[0] || spec;
}
