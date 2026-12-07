// The ambient patrols have a short warning window, no mission ownership, and bounded pursuit.
export const PATROL_LIMIT_PER_CREW = 1;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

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
