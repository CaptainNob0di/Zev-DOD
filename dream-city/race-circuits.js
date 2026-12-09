const CIRCUITS = {
  paved: {
    name: 'Dream Speedway', surface: 'pavement', color: '#f7ce57', laps: 3, width: 14,
    x: 394, z: -78, pit: [341, -2],
    shape: [[0, 61], [42, 61], [64, 48], [69, 25], [69, -37], [57, -58],
      [30, -64], [-43, -64], [-65, -49], [-72, -21], [-72, 28], [-58, 54], [-41, 61]],
  },
  dirt: {
    name: 'Redline Dirt Circuit', surface: 'dirt', color: '#fa985a', laps: 2, width: 15,
    x: 394, z: 126, pit: [348, 59],
    shape: [[0, -48], [42, -48], [66, -33], [69, -9], [54, 7], [62, 31],
      [43, 54], [8, 51], [-14, 21], [-37, 22], [-49, 49], [-68, 35], [-71, -11], [-58, -38], [-36, -48]],
  },
};
export const SPORTS_PARK = Object.freeze({ x0: 281, x1: 492, z0: -168, z1: 204, gateZ: 39, gateHalf: 8.5, roadX: 303 });
export const BASKETBALL = Object.freeze({ name: 'Dream City Hoops', icon: '🏀', color: '#fa9b48', x: 397, z: 45, w: 15, length: 28 });

function spline(a, b, c, d, t) {
  const t2 = t * t, t3 = t2 * t;
  return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

function makeCircuit(id, spec) {
  const { shape } = spec, n = shape.length, path = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(offset => shape[(i + offset + n) % n]);
    for (let j = 0; j < 8; j++) {
      path.push({ x: spec.x + spline(a[0], b[0], c[0], d[0], j / 8), z: spec.z + spline(a[1], b[1], c[1], d[1], j / 8) });
    }
  }
  let length = 0;
  const segments = path.map((a, i) => {
    const b = path[(i + 1) % path.length], len = Math.hypot(b.x - a.x, b.z - a.z);
    const segment = { ...a, ux: (b.x - a.x) / len, uz: (b.z - a.z) / len, len, start: length };
    length += len;
    return segment;
  });
  function point(distance, lane = 0) {
    const along = ((distance % length) + length) % length;
    const seg = segments.find(s => along < s.start + s.len) ?? segments[0], d = along - seg.start;
    return { x: seg.x + seg.ux * d - seg.uz * lane, z: seg.z + seg.uz * d + seg.ux * lane, ux: seg.ux, uz: seg.uz, along };
  }
  function nearest(x, z) {
    let distance2 = Infinity, along = 0;
    for (const s of segments) {
      const dx = x - s.x, dz = z - s.z, d = Math.max(0, Math.min(s.len, dx * s.ux + dz * s.uz));
      const delta = (dx - s.ux * d) ** 2 + (dz - s.uz * d) ** 2;
      if (delta < distance2) { distance2 = delta; along = s.start + d; }
    }
    return { along, width: Math.sqrt(distance2) };
  }
  const gatesPerLap = Math.ceil(length / 32);
  const pts = Array.from({ length: gatesPerLap * spec.laps }, (_, i) => point((i % gatesPerLap + 1) * length / gatesPerLap));
  return { ...spec, id, icon: id === 'paved' ? '🏁' : '🏜️', path, length, gatesPerLap, start: point(0), pts, point, nearest,
    access: { x: spec.pit[0], z: spec.pit[1] } };
}

export const TRACKS = Object.fromEntries(Object.entries(CIRCUITS).map(([id, spec]) => [id, makeCircuit(id, spec)]));

export function crossedGate(before, after, gate, halfWidth) {
  const ax = before.x - gate.x, az = before.z - gate.z;
  const bx = after.x - gate.x, bz = after.z - gate.z;
  const a = ax * gate.ux + az * gate.uz, b = bx * gate.ux + bz * gate.uz;
  if (a >= 0 || b < 0) return false;
  const t = -a / (b - a), x = ax + (bx - ax) * t, z = az + (bz - az) * t;
  return Math.abs(z * gate.ux - x * gate.uz) <= halfWidth;
}

export function trackDriver(track, car, lane) {
  const current = track.nearest(car.x, car.z);
  const lookahead = 6 + Math.max(0, car.speed) * .42;
  const target = track.point(current.along + lookahead, lane);
  const here = track.point(current.along), ahead = track.point(current.along + lookahead + 7);
  const bend = here.ux * ahead.ux + here.uz * ahead.uz;
  const max = Math.min(car.M.speed, track.id === 'dirt' ? 21 : 32);
  const want = Math.max(6.5, max * (current.width > track.width / 2 ? .5 : Math.max(.38, bend)));
  const angle = Math.atan2(target.x - car.x, target.z - car.z) - car.yaw;
  const steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(angle), Math.cos(angle)) * 2.5));
  return { gas: car.speed < want ? 1 : 0, brake: car.speed > want + 1 ? 1 : 0, steer, grip: track.id === 'dirt' ? .86 : 1 };
}

export function parkContains(x, z) {
  const { x0, x1, z0, z1, gateZ, gateHalf } = SPORTS_PARK;
  return x >= x0 && x < x1 && z > z0 && z < z1 && (x >= x0 + 20 || Math.abs(z - gateZ) < gateHalf);
}
