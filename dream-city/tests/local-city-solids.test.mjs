import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useLocalCitySolids } from '../local-city-solids.js';

function city() {
  const solids = [];
  const roadsX = [-30, 45], roadsZ = [20], RW = 16;
  const groundAt = (x, z) => {
    for (const s of solids) if (s.tag === 'wall' && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.h;
    return roadsX.some(c => Math.abs(x - c) < RW / 2) || roadsZ.some(c => Math.abs(z - c) < RW / 2) ? 0 : .25;
  };
  const collide = (p, r, footY) => {
    for (const s of solids) {
      if (s.disabled || s.h <= footY + .6 || (s.minY !== undefined && s.minY > footY + 1.68) ||
          p.x + r <= s.x0 || p.x - r >= s.x1 || p.z + r <= s.z0 || p.z - r >= s.z1) continue;
      const dx = p.x - Math.max(s.x0, Math.min(s.x1, p.x)), dz = p.z - Math.max(s.z0, Math.min(s.z1, p.z));
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
      else { const l = p.x - s.x0, rt = s.x1 - p.x, t = p.z - s.z0, b = s.z1 - p.z, m = Math.min(l, rt, t, b);
        if (m === l) p.x = s.x0 - r; else if (m === rt) p.x = s.x1 + r; else if (m === t) p.z = s.z0 - r; else p.z = s.z1 + r; }
      p.hit = s;
    }
    return p;
  };
  return { solids, roadsX, roadsZ, RW, groundAt, collide };
}
const rng = (() => { let s = 29; return () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296); })();

test('local candidates match full collision and ground scans across city cells', () => {
  const C = city(), { collide, groundAt } = C;
  for (let i = 0; i < 260; i++) {
    const x0 = rng() * 250 - 125, z0 = rng() * 250 - 125;
    C.solids.push({ x0, x1:x0 + rng() * 38, z0, z1:z0 + rng() * 32, h:rng() * 9,
      tag:i%2?'wall':'bldg', minY:i%5?0:3.5, disabled:i%11===0 });
  }
  useLocalCitySolids(C);
  for (let i = 0; i < 3800; i++) {
    const x = rng() * 280 - 140, z = rng() * 280 - 140, r = .15 + rng() * 2, y = rng() * 6;
    assert.deepEqual(C.collide({ x, z }, r, y), collide({ x, z }, r, y));
    assert.equal(C.groundAt(x,z), groundAt(x,z));
  }
});

test('a shove checks newly reached cells, and newly added doors keep live flags', () => {
  const C = city(), { collide } = C;
  const first = {x0:25,z0:10,x1:27.95,z1:15,h:4,tag:'wall'};
  const door = {x0:28.1,z0:10,x1:31,z1:15,h:4,tag:'wall'};
  C.solids.push(first);
  useLocalCitySolids(C);
  const p = {x:27.5,z:12.5};
  assert.deepEqual(C.collide({...p},.65), collide({...p},.65,0));
  C.solids.push(door);
  assert.deepEqual(C.collide({...p},.65), collide({...p},.65,0));
  door.disabled = true;
  assert.deepEqual(C.collide({...p},.65), collide({...p},.65,0));
});
