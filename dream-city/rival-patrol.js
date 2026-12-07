// The ambient patrols have a short warning window, no mission ownership, and bounded pursuit.
export const PATROL_LIMIT_PER_CREW = 2;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function patrolTerritoryCrew(point, turf, roadsX, roadsZ) {
  // A district includes its sidewalks and the adjoining road lanes up to their centerlines.
  const i = Math.floor((point.x - roadsX[0]) / (roadsX[1] - roadsX[0]));
  const j = Math.floor((point.z - roadsZ[0]) / (roadsZ[1] - roadsZ[0]));
  if (i < 0 || j < 0 || i >= roadsX.length - 1 || j >= roadsZ.length - 1) return null;
  return turf[`${i}-${j}`]?.crew ?? null;
}

export function patrolThreat(m, players, dt, visible, unclaimed = () => true) {
  const canMeet = q => unclaimed(q.id) && q.crew !== m.crew && !q.safe && !q.ko && !q.cu && !q.car && !(q.y > 2.8);
  const before = m.patrolTarget;
  const response = m.patrolProvoked ? 18 : 13;
  let candidate = players.find(q => q.id === before && canMeet(q) && distance(m, q) < response && visible(m, q));
  if (!candidate && !m.patrolProvoked) {
    for (const q of players) if (canMeet(q) && distance(m, q) < 8 && visible(m, q) && (!candidate || distance(m, q) < distance(m, candidate))) candidate = q;
  }
  if (!candidate) {
    m.patrolTarget = null; m.patrolProvoked = false; m.patrolWait = 0; m.patrolHot = false;
    return {};
  }
  const changed = candidate.id !== before;
  m.patrolTarget = candidate.id;
  if (m.patrolProvoked) m.patrolHot = true;
  else if (changed) { m.patrolWait = 2.6; m.patrolHot = false; }
  else if (!m.patrolHot) {
    // Move back from the warning radius to defuse it without having to leave the block.
    if (distance(m, candidate) >= 8) {
      m.patrolTarget = null; m.patrolWait = 0; m.patrolHot = false;
      return {};
    }
    m.patrolWait -= dt;
    if (m.patrolWait <= 0) m.patrolHot = true;
  }
  return { warn: changed && !m.patrolHot ? candidate : null, target: m.patrolHot ? candidate : null };
}

export function patrolRoute(lot) {
  const { x0, x1, z0, z1 } = lot;
  return [{ x: x0 + 1.2, z: z0 + 1.2 }, { x: x1 - 1.2, z: z0 + 1.2 },
    { x: x1 - 1.2, z: z1 - 1.2 }, { x: x0 + 1.2, z: z1 - 1.2 }];
}

// Two distinct corners across a neighboring street are connected at the same end of the block.
const ADJACENT = [
  [[-1, 0, 1], [0, -1, 3]], [[1, 0, 0], [0, -1, 2]],
  [[1, 0, 3], [0, 1, 1]], [[-1, 0, 2], [0, 1, 0]],
];
export function nextPatrolCorner(lotByGrid, lot, i, dir, hop) {
  if (hop) for (const [dx, dz, j] of ADJACENT[i]) {
    const across = lotByGrid.get(`${lot.i + dx},${lot.j + dz}`);
    if (across) return { lot: across, index: j };
  }
  return { lot, index: (i + dir + 4) % 4 };
}

// Include actual stretches of sidewalk, not just block corners potentially hidden around a building.
export function patrolSpots(lots, spacing = 4.8) {
  const spots = [];
  for (const lot of lots) {
    const corners = patrolRoute(lot);
    for (let index = 0; index < corners.length; index++) {
      const a = corners[index], b = corners[(index + 1) % corners.length];
      const segments = Math.max(1, Math.round(distance(a, b) / spacing));
      for (let j = 0; j < segments; j++) {
        const t = j / segments;
        spots.push({ lot, index, at: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t } });
      }
    }
  }
  return spots;
}

const yawOf = q => Number.isFinite(q.yaw) ? q.yaw : null;
function facing(from, at) {
  const yaw = yawOf(from);
  if (yaw === null) return 1;
  const dx = at.x - from.x, dz = at.z - from.z;
  return (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / (Math.hypot(dx, dz) || 1);
}

export function choosePatrolSpot(spots, focus, activePlayers, existing, clear, sight, preferred = 18) {
  const view = focus.view || focus;
  const options = [];
  for (const spot of spots) {
    const { at } = spot;
    const r = distance(at, focus);
    if (r < 13.5 || r > 48 || activePlayers.some(p => p !== focus && distance(at, p) < 13.5) ||
        existing.some(m => distance(m, at) < 4.2)) continue;
    const inView = facing(view, at), cameraDistance = distance(view, at);
    const score = Math.abs(r - preferred) + Math.max(0, .55 - inView) * 5 +
      (inView < .1 ? 3 : 0) + Math.max(0, cameraDistance - ((view.range || 34) - 3)) * 1.5;
    options.push({ spot, score });
  }
  options.sort((a, b) => a.score - b.score);
  let fallback = null;
  for (const { spot } of options.slice(0, 48)) {
    if (!clear(spot.at)) continue;
    if (sight(view, spot.at)) return spot;
    if (!fallback) fallback = spot;
  }
  return fallback;
}

export function patrolOffscreen(m, players, sight, quietFor = 0) {
  if (m.patrolTarget || m.down > 0 || !players.length) return false;
  return players.every(p => {
    const view = p.view || p, d = distance(p, m);
    if (d < 25) return false;
    const range = view.range || 46, visible = distance(view, m) < range + 6 &&
      facing(view, m) > .12 && sight(view, m);
    if (visible) return false;
    return d > Math.max(46, range) || (quietFor >= 12 && d > 29);
  });
}
