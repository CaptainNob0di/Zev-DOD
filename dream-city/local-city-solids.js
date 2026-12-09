// Spatial broad phase for the city, preserving the original insertion-ordered collision
// responses. Door height/disabled flags are read from the live solids, not cached.
export function useLocalCitySolids(city, cell = 28) {
  const map = new Map(), walls = new Map();
  let source = city.solids, built = 0;
  const cellAt = n => Math.floor(n / cell);
  const key = (x, z) => x + ',' + z;
  function append(grid, id, k) {
    const list = grid.get(k);
    if (list) list.push(id);
    else grid.set(k, [id]);
  }
  function sync() {
    if (source !== city.solids || built > city.solids.length) {
      map.clear(); walls.clear(); built = 0; source = city.solids;
    }
    for (; built < source.length; built++) {
      const q = source[built];
      if (![q.x0, q.x1, q.z0, q.z1].every(Number.isFinite) ||
          q.x1 - q.x0 > 4096 || q.z1 - q.z0 > 4096) return false;
      for (let x = cellAt(q.x0), endX = cellAt(q.x1); x <= endX; x++) {
        for (let z = cellAt(q.z0), endZ = cellAt(q.z1); z <= endZ; z++) {
          const k = key(x, z);
          append(map, built, k);
          if (q.tag === 'wall') append(walls, built, k);
        }
      }
    }
    return true;
  }
  const { groundAt, blocked, collide } = city;
  if (blocked) city.blocked = (ax, az, bx, bz, y = 1.4) => {
    const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
    if (!Number.isFinite(x0 + x1 + z0 + z1) || x1 - x0 > cell * 5 || z1 - z0 > cell * 5 || !sync()) return blocked(ax, az, bx, bz, y);
    const dx = bx - ax, dz = bz - az;
    for (let x = cellAt(x0); x <= cellAt(x1); x++) for (let z = cellAt(z0); z <= cellAt(z1); z++) {
      const candidates = map.get(key(x, z));
      if (!candidates) continue;
      for (const id of candidates) {
        const s = source[id];
        if (s.x0 > x1 || s.x1 < x0 || s.z0 > z1 || s.z1 < z0 || s.disabled ||
            s.h < y || s.minY > y || s.tag === 'edge' || s.tag === 'sea') continue;
        let enter = 0, exit = 1;
        if (Math.abs(dx) >= 1e-9) {
          const a = (s.x0 - ax) / dx, b = (s.x1 - ax) / dx;
          enter = Math.max(enter, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b));
        } else if (ax < s.x0 || ax > s.x1) continue;
        if (Math.abs(dz) >= 1e-9) {
          const a = (s.z0 - az) / dz, b = (s.z1 - az) / dz;
          enter = Math.max(enter, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b));
        } else if (az < s.z0 || az > s.z1) continue;
        if (enter <= exit) return true;
      }
    }
    return false;
  };
  city.groundAt = (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return groundAt(x, z);
    if (!sync()) return groundAt(x, z);
    const candidates = walls.get(key(cellAt(x), cellAt(z)));
    if (candidates) for (const id of candidates) {
      const s = source[id];
      if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.h;
    }
    const onRoad = city.roadsX.some(c => Math.abs(x - c) < city.RW / 2) ||
      city.roadsZ.some(c => Math.abs(z - c) < city.RW / 2);
    return onRoad ? 0 : .25;
  };
  const empty = [];
  const bounds = (p, r) => [cellAt(p.x - r), cellAt(p.x + r), cellAt(p.z - r), cellAt(p.z + r)];
  function pick([x0, x1, z0, z1]) {
    if (x0 === x1 && z0 === z1) return map.get(key(x0, z0)) || empty;
    const ids = new Set();
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const found = map.get(key(x, z));
      if (found) for (const id of found) ids.add(id);
    }
    return [...ids].sort((a, b) => a - b);
  }
  city.collide = (p, r, footY = 0) => {
    if (!(r > 0 && r < cell && Number.isFinite(p.x) && Number.isFinite(p.z))) return collide(p, r, footY);
    if (!sync()) return collide(p, r, footY);
    let box = bounds(p, r), candidates = pick(box), i = 0;
    while (i < candidates.length) {
      const id = candidates[i++], s = source[id];
      if (s.disabled || s.h <= footY + .6 || (s.minY !== undefined && s.minY > footY + 1.68) ||
          p.x + r <= s.x0 || p.x - r >= s.x1 || p.z + r <= s.z0 || p.z - r >= s.z1) continue;
      const dx = p.x - Math.max(s.x0, Math.min(s.x1, p.x)), dz = p.z - Math.max(s.z0, Math.min(s.z1, p.z));
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
      else {
        const l = p.x - s.x0, rr = s.x1 - p.x, t = p.z - s.z0, b = s.z1 - p.z, m = Math.min(l, rr, t, b);
        if (m === l) p.x = s.x0 - r;
        else if (m === rr) p.x = s.x1 + r;
        else if (m === t) p.z = s.z0 - r;
        else p.z = s.z1 + r;
      }
      p.hit = s;
      const next = bounds(p, r);
      if (next.some((v, k) => v !== box[k])) {
        box = next;
        candidates = pick(box);
        // A shove can enter a different cell. Only inspect later solids, just like the full scan.
        i = candidates.findIndex(q => q > id);
        if (i < 0) break;
      }
    }
    return p;
  };
}
