const CELL_SIZE = 8;
const key = (x, z) => Math.floor(x / CELL_SIZE) + ':' + Math.floor(z / CELL_SIZE);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function benchSeats(x, z, yaw, h = .84, length = 2.6) {
  const count = Math.max(1, Math.floor(length / 1.05));
  return Array.from({ length: count }, (_, i) => {
    const offset = (i - (count - 1) / 2) * .94;
    return { x: x + Math.cos(yaw) * offset, z: z - Math.sin(yaw) * offset, h, yaw, kind: 'bench' };
  });
}

export const seatLabel = seat => seat.kind === 'bed' || seat.kind === 'bunk'
  ? 'REST ON ' + seat.kind.toUpperCase() : 'SIT · ' + seat.kind.toUpperCase();

export function createFurniture({ player, usable, occupied, clear, blocked }) {
  const cells = new Map();
  let seat = null, entry = null;

  function add(items) {
    for (const item of items) {
      const id = key(item.x, item.z);
      if (!cells.has(id)) cells.set(id, []);
      cells.get(id).push(item);
    }
  }

  function approach(candidate) {
    const space = candidate.space ?? .72, { yaw } = candidate;
    for (const angle of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const at = { x: candidate.x + Math.sin(yaw + angle) * space, z: candidate.z + Math.cos(yaw + angle) * space };
      if (distance(player, at) > 1.05 || !clear(at, player.y, .40)) continue;
      const between = { x: (player.x + at.x) / 2, z: (player.z + at.z) / 2 };
      if (!clear(between, player.y, .28)) continue;
      const crossesBarrier = [.2, .4, .6, .8].some(fraction => blocked({
        x: at.x + (candidate.x - at.x) * fraction,
        z: at.z + (candidate.z - at.z) * fraction,
      }, player.y, candidate));
      if (!crossesBarrier) return at;
    }
    return null;
  }

  function nearest() {
    let match = null, radius = 1.52;
    const minX = Math.floor((player.x - radius) / CELL_SIZE), maxX = Math.floor((player.x + radius) / CELL_SIZE);
    const minZ = Math.floor((player.z - radius) / CELL_SIZE), maxZ = Math.floor((player.z + radius) / CELL_SIZE);
    for (let i = minX; i <= maxX; i++) for (let j = minZ; j <= maxZ; j++) {
      for (const candidate of cells.get(i + ':' + j) || []) {
        const d = distance(candidate, player);
        if (d >= radius || !usable(candidate) || occupied(candidate) || !approach(candidate)) continue;
        match = candidate;
        radius = d;
      }
    }
    return match;
  }

  function sit(candidate) {
    if (seat || distance(candidate, player) >= 1.52 || !usable(candidate) || occupied(candidate)) return false;
    entry = approach(candidate);
    if (!entry) return false;
    seat = candidate;
    Object.assign(player, { x: seat.x, z: seat.z, yaw: seat.yaw, vx: 0, vy: 0, vz: 0, sp: 0 });
    return true;
  }

  function stand() {
    if (seat && distance(seat, player) < .25 && clear(entry, player.y, .4)) {
      Object.assign(player, entry);
    }
    seat = entry = null;
  }

  function tick(moving) {
    if (seat && (moving || distance(seat, player) > .25 || !usable(seat))) stand();
  }

  return { add, nearest, sit, stand, tick, get seat() { return seat; } };
}
