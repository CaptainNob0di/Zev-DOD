/* Walk-in ground-floor shops for every generic Dream City building.
   The ground floor is a glass box (clear panes, mullions, kick plates) with an open doorway in the middle of every
   side, a lit ceiling, corner columns, and an interior styled for the shop on the sign. A counter in the middle is
   where you buy things (handled by places.js through SHOP_SPOTS). Materials are shared, so the static merger still
   folds everything into a few draw calls per city cell. */
import { THREE } from '../games/citykit/citykit.js?v=40';

export const SHOP_H = 4.4, DOOR = 2.6;
export const SHOP_SPOTS = [];      // { x, z, name, kind } counter positions, read by places.js
export const SHOP_FEET = [];       // ground-floor footprints, for the indoor camera
export const inShop = (x, z) => SHOP_FEET.some((f) => x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1);

export const SHOP_KIND = {
  'HARBOR DELI': 'diner', 'BURGER BARN': 'diner', 'NIGHT OWL DINER': 'diner', 'HOT WINGS': 'diner', 'WING STOP 24': 'diner', 'TACO TOWN': 'diner',
  'NEON NOODLES': 'noodle', 'OCEAN SUSHI': 'noodle', 'CORAL CAFE': 'cafe', 'DONUT DEPOT': 'cafe', 'SCOOP SHOP': 'cafe', 'MANGO JUICE': 'cafe',
  'PIZZA PALACE': 'pizza', 'DREAM MART': 'mart', 'FRESH MARKET': 'mart', 'CORNER LIQUOR': 'mart', 'PALM PHARMACY': 'pharmacy',
  'SUNSET LAUNDRY': 'laundry', 'BAY BARBER': 'salon', 'LOTUS NAILS': 'salon', 'INK STUDIO': 'salon',
  'GULF SHOES': 'retail', 'VINE BOOKS': 'books', 'VINYL CITY': 'retail', 'PHONE FIX': 'retail', 'PEARL PAWN': 'retail',
  'CITY BANK': 'money', 'CHECK CASHING': 'money', 'GAME VAULT': 'arcade', 'DREAM FITNESS': 'gym', 'SPORTS ZONE': 'gym', 'MIDWEST HARDWARE': 'hardware', 'HIGH TIDE': 'dispensary',
};

const MC = {};
const mat = (key, o) => MC[key] || (MC[key] = (() => { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: .7 }, o)); if (o.night !== undefined) { m.userData.archNight = o.night; m.userData.archDay = o.day || 0; delete m.night; } return m; })());
const glow = (key, c, day = .6, night = 1.4) => { const m = mat('g' + key, { color: c, emissive: c, emissiveIntensity: day, roughness: .4 }); m.userData.archNight = night; m.userData.archDay = day; return m; };
const lit = (key, c, r = .7) => { const m = mat('l' + key, { color: c, roughness: r, emissive: c, emissiveIntensity: .02 }); m.userData.archNight = .16; m.userData.archDay = .02; return m; };   // interiors stay readable at night
const GLASS = () => MC.glass || (MC.glass = new THREE.MeshStandardMaterial({ color: '#d8f0ff', transparent: true, opacity: .18, roughness: .04, metalness: .1, depthWrite: false, envMapIntensity: 1.4 }));
const FRAME = () => mat('frame', { color: '#2b2f36', roughness: .45, metalness: .6 });
const PROD = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#ffd60a', '#9b5de5'];
const FLOORS = { dispensary: '#2b2f2a', diner: '#c9b79c', noodle: '#3a2a22', cafe: '#d8c3a5', pizza: '#a8442c', mart: '#e9e6df', pharmacy: '#f2f4f6', laundry: '#cfd8dc', salon: '#1f1f24', retail: '#bfb6a8', books: '#6b4a2e', money: '#d9d4c7', arcade: '#16121f', gym: '#2b2b2e', hardware: '#9e9a92' };
export const ACCENT = { dispensary: '#3ddc84', diner: '#d62828', noodle: '#c1121f', cafe: '#2a9d8f', pizza: '#2b7a3d', mart: '#1d4ed8', pharmacy: '#16a34a', laundry: '#0ea5e9', salon: '#a21caf', retail: '#f97316', books: '#7c3aed', money: '#15803d', arcade: '#22e6ff', gym: '#ef4444', hardware: '#ea580c' };
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(.5, .5, 1, 14), SPH = new THREE.SphereGeometry(.5, 12, 8);

export function buildShop(grp, w, d, cx, cz, name, r, solid) {
  const kind = SHOP_KIND[name] || 'retail', H = SHOP_H, A = ACCENT[kind];
  const add = (geo, m, sx, sy, sz, x, y, z, ry = 0, coll = 0) => { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; grp.add(o);
    if (coll) { const hx = Math.abs(Math.cos(ry)) * sx / 2 + Math.abs(Math.sin(ry)) * sz / 2, hz = Math.abs(Math.sin(ry)) * sx / 2 + Math.abs(Math.cos(ry)) * sz / 2; solid(cx + x - hx, cz + z - hz, cx + x + hx, cz + z + hz, coll, 'prop'); } return o; };
  const bx = (m, sx, sy, sz, x, y, z, ry, coll) => add(BOX, m, sx, sy, sz, x, y, z, ry, coll);

  /* ---- shell: floor, ceiling + light panels, corner columns, glass walls with a doorway per side ---- */
  bx(lit('floor' + kind, FLOORS[kind], .55), w - .2, .06, d - .2, 0, .28, 0);
  bx(glow('ceil', '#f1ece2', .8, .9), w - .2, .08, d - .2, 0, H - .06, 0);
  for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) bx(glow('panel', '#fff6e0', .5, 1.3), w * .28, .04, d * .16, i * w * .22, H - .12, j * d * .24);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(FRAME(), .45, H, .45, sx * (w / 2 - .22), H / 2, sz * (d / 2 - .22));
  for (const [axis, s] of [['z', 1], ['z', -1], ['x', 1], ['x', -1]]) {
    const L = axis === 'z' ? w : d, n = s * (axis === 'z' ? d / 2 : w / 2);
    const P = (t, y, along, high, thick) => axis === 'z' ? [along, high, thick, t, y, n] : [thick, high, along, n, y, t];
    bx(FRAME(), ...P(0, H - .32, L, .64, .3));   // header the sign hangs on
    for (const [a, b] of [[-L / 2 + .4, -DOOR / 2], [DOOR / 2, L / 2 - .4]]) {
      const len = b - a, mid = (a + b) / 2;
      bx(FRAME(), ...P(mid, .5, len, .5, .26)); bx(GLASS(), ...P(mid, .75 + (H - 1.39) / 2, len, H - 1.39, .05));
      const k = Math.max(1, Math.round(len / 3)); for (let q = 0; q <= k; q++) bx(FRAME(), ...P(a + (len * q) / k, H / 2, .11, H - .5, .14));
      const [sx, , sz, x, , z] = P(mid, 0, len, 0, .34); solid(cx + x - sx / 2, cz + z - sz / 2, cx + x + sx / 2, cz + z + sz / 2, H, 'shopwall');
    }
  }
  SHOP_FEET.push({ x0: cx - w / 2 + .3, x1: cx + w / 2 - .3, z0: cz - d / 2 + .3, z1: cz + d / 2 - .3 });

  /* ---- counter in the middle (where you buy), clear aisles from every door ---- */
  const top = kind === 'money' ? '#e8e2d6' : kind === 'arcade' ? '#24203a' : '#d9d4ca';
  bx(lit('counter' + kind, A, .5), 3.4, 1.05, 1.2, 0, .82, 0, 0, 1.2); bx(lit('ctop' + kind, top, .35), 3.6, .07, 1.35, 0, 1.38, 0);
  bx(mat('reg', { color: '#1d1f24', metalness: .4, roughness: .4 }), .5, .32, .4, .9, 1.58, .1); bx(glow('regscr', '#7dff6a', .6, 1), .42, .22, .02, .9, 1.62, -.1);
  bx(glow('menu' + kind, A, .55, 1.3), 3, .9, .08, 0, H - .9, .1);   // lit menu board hanging over the counter
  const seats = [];   // world-space seats (x, z, facing yaw, seat height) for seated customers
  const gear = [];   // usable workout machines (gyms)
  SHOP_SPOTS.push({ x: cx, z: cz - 1.75, cx, cz, w, d, name, kind, seats, gear });

  /* ---- each quadrant (outside the door aisles) gets furniture for this kind of shop ---- */
  const qw = w / 2 - DOOR / 2 - 1.1, qd = d / 2 - DOOR / 2 - 1.1;
  const Q = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j], k) => ({ k, x: i * (DOOR / 2 + .8 + qw / 2), z: j * (DOOR / 2 + .8 + qd / 2), w: qw, d: qd }));
  const wood = lit('wood', '#8a5a34', .6), dark = lit('dwood', '#3b2a1e', .6), metal = mat('imetal', { color: '#8d939b', metalness: .6, roughness: .35 }), white = lit('white', '#f4f4f2', .5), black = lit('black', '#16161a', .5), accent = lit('acc' + kind, A, .55);
  const prod = (i) => lit('p' + (i % PROD.length), PROD[i % PROD.length], .6);
  const shelf = (x, z, len, ry, h = 1.8, m = metal, items = true) => { bx(m, len, h, .6, x, .3 + h / 2, z, ry, h); if (items) for (let lv = 0; lv < 3; lv++) for (let s2 = -1; s2 <= 1; s2 += 2) { const ox = Math.sin(ry) * s2 * .33, oz = Math.cos(ry) * s2 * .33; bx(prod(lv * 2 + (s2 > 0 ? 1 : 0) + Math.floor(x + z)), len * .9, .26, .12, x + ox, .62 + lv * (h - .3) / 3, z + oz, ry); } };
  const table = (x, z, round, m = wood) => { if (round) { add(CYL, m, 1, .06, 1, x, 1.05, z); add(CYL, black, .1, .75, .1, x, .66, z); } else { bx(m, 1.3, .07, .9, x, 1.05, z); bx(black, .12, .75, .12, x, .66, z); } };
  const stool = (x, z, m = accent) => { add(CYL, m, .45, .1, .45, x, .95, z); add(CYL, metal, .07, .6, .07, x, .6, z); };
  const chair = (x, z, ry, m = accent) => { seats.push({ x: cx + x, z: cz + z, yaw: ry, h: .82 }); bx(m, .5, .08, .5, x, .78, z, ry); bx(m, .5, .55, .07, x - Math.sin(ry) * .22, 1.05, z - Math.cos(ry) * .22, ry); };
  for (const q of Q) {
    const long = q.w >= q.d, L = Math.max(q.w, q.d) - .6, S = Math.min(q.w, q.d), ry = long ? 0 : Math.PI / 2;
    const along = (t) => long ? [q.x + t, q.z] : [q.x, q.z + t], across = (t) => long ? [q.x, q.z + t] : [q.x + t, q.z];
    switch (kind) {
      case 'diner': case 'pizza': {
        if (kind === 'pizza' && q.k === 0) { add(SPH, lit('brick', '#9c4a2c', .9), 2.6, 2.2, 2.6, q.x, 1.1, q.z); bx(glow('oven', '#ff7a1a', .9, 1.6), .9, .5, .1, q.x, .95, q.z - 1.25); bx(lit('brick', '#9c4a2c', .9), .6, 1.8, .6, q.x, 3.2, q.z); solid(cx + q.x - 1.3, cz + q.z - 1.3, cx + q.x + 1.3, cz + q.z + 1.3, 2, 'prop'); break; }
        for (let t = -L / 2 + 1; t <= L / 2 - 1; t += 2.4) { const [x, z] = along(t); bx(kind === 'pizza' ? lit('check', '#e8e2d0', .7) : wood, long ? 1 : 1.4, .07, long ? 1.4 : 1, x, 1.05, z); bx(black, .12, .75, .12, x, .66, z);
          for (const s2 of [-1, 1]) { const ox = long ? s2 * .9 : 0, oz = long ? 0 : s2 * .9; seats.push({ x: cx + x + ox * .95, z: cz + z + oz * .95, yaw: Math.atan2(-ox, -oz), h: .8 }); bx(accent, long ? .5 : 1.5, .5, long ? 1.5 : .5, x + ox, .55, z + oz); bx(accent, long ? .15 : 1.5, .7, long ? 1.5 : .15, x + ox * 1.35, 1.0, z + oz * 1.35); }
          solid(cx + x - 1.1, cz + z - 1.1, cx + x + 1.1, cz + z + 1.1, 1.2, 'prop'); }
        break; }
      case 'noodle': for (let t = -L / 2 + .9; t <= L / 2 - .9; t += 1.9) { const [x, z] = along(t); bx(dark, 1.1, .07, 1.1, x, .85, z); bx(black, .12, .55, .12, x, .55, z); for (const s2 of [-1, 1]) { const [ax, az] = long ? [x, z + s2 * .85] : [x + s2 * .85, z]; add(CYL, accent, .4, .06, .4, ax, .62, az); seats.push({ x: cx + ax, z: cz + az, yaw: Math.atan2(x - ax, z - az), h: .66 }); } add(SPH, glow('lantern', '#ff3b30', .7, 1.6), .55, .7, .55, x, H - 1.1, z); add(CYL, black, .02, .7, .02, x, H - .5, z); solid(cx + x - .6, cz + z - .6, cx + x + .6, cz + z + .6, 1, 'prop'); } break;
      case 'cafe': for (let t = -L / 2 + 1; t <= L / 2 - 1; t += 2.2) { const [x, z] = along(t); table(x, z, true, white); chair(x + (long ? 0 : .8), z + (long ? .8 : 0), long ? Math.PI : -Math.PI / 2); chair(x - (long ? 0 : .8), z - (long ? .8 : 0), long ? 0 : Math.PI / 2); solid(cx + x - .6, cz + z - .6, cx + x + .6, cz + z + .6, 1.1, 'prop'); }
        if (q.k === 0) { const [x, z] = across(0); bx(GLASS(), long ? L * .5 : 1, 1, long ? 1 : L * .5, x, 1.3, z); bx(glow('case', '#ffe3c2', .5, 1.2), long ? L * .5 : 1, .8, long ? 1 : L * .5, x, .4, z, 0, 1.3); }
        break;
      case 'mart': case 'pharmacy': case 'hardware': case 'books': case 'retail': {
        const m = kind === 'pharmacy' ? white : kind === 'books' ? wood : kind === 'hardware' ? metal : kind === 'retail' ? white : metal, h = kind === 'books' || kind === 'hardware' ? 2.4 : 1.7;
        if (kind === 'mart' && q.k === 0) { for (let t = -L / 2 + .7; t <= L / 2 - .7; t += 1.3) { const [x, z] = along(t); bx(lit('fridge', '#cfd8e3', .4), 1.2, 2.3, .8, x, 1.45, z, ry, 2.3); bx(glow('fridgeG', '#bfe9ff', .6, 1.2), 1.0, 1.9, .02, x + (long ? 0 : -.41), 1.5, z + (long ? -.41 : 0), ry); } break; }
        if (kind === 'retail' && q.k % 2) { for (let t = -L / 2 + 1; t <= L / 2 - 1; t += 2.2) { const [x, z] = along(t); bx(white, 1.6, .9, .9, x, .75, z, ry, 1); for (let p = 0; p < 3; p++) bx(prod(p + q.k), .3, .25, .3, x - .5 + p * .5, 1.33, z, ry); } break; }
        const rows = Math.max(1, Math.floor(S / 2.4)); for (let k = 0; k < rows; k++) { const off = (k - (rows - 1) / 2) * 2.4, [x, z] = across(off); shelf(x, z, L, ry, h, m); }
        if (kind === 'pharmacy' && q.k === 0) { bx(glow('cross', '#22c55e', .8, 1.6), .2, 1, .2, q.x, H - .9, q.z); bx(glow('cross', '#22c55e', .8, 1.6), 1, .2, .2, q.x, H - .9, q.z); }
        break; }
      case 'laundry': for (let t = -L / 2 + .6; t <= L / 2 - .6; t += 1.05) for (const s2 of [-1, 1]) { const [x0, z0] = along(t), x = x0 + (long ? 0 : s2 * .5), z = z0 + (long ? s2 * .5 : 0); bx(white, .95, 1.1, .95, x, .85, z, 0, 1.1); const door = add(CYL, black, .62, .05, .62, x + (long ? 0 : s2 * .48), .95, z + (long ? s2 * .48 : 0)); door.rotation.x = long ? Math.PI / 2 : 0; door.rotation.z = long ? 0 : Math.PI / 2; } break;
      case 'salon': for (let t = -L / 2 + 1; t <= L / 2 - 1; t += 2) { const [x, z] = along(t); bx(black, .2, 2.2, 1.4, x + (long ? 0 : .9), 1.4, z + (long ? .9 : 0), ry + Math.PI / 2); bx(mat('mirror', { color: '#dfe7ee', metalness: .95, roughness: .05 }), .05, 1.4, 1.1, x + (long ? 0 : .78), 1.6, z + (long ? .78 : 0), ry + Math.PI / 2); add(CYL, metal, .5, .45, .5, x, .5, z); bx(accent, .7, .18, .7, x, .85, z); bx(accent, .7, .8, .15, x - (long ? 0 : .32), 1.3, z - (long ? .32 : 0), ry + (long ? 0 : Math.PI / 2)); solid(cx + x - .5, cz + z - .5, cx + x + .5, cz + z + .5, 1.2, 'prop'); } break;
      case 'money': { const [x, z] = across(0); bx(lit('teller', '#4a2f1e', .5), long ? L : 1, 1.1, long ? 1 : L, x, .85, z, 0, 1.2); bx(GLASS(), long ? L : .05, 1.2, long ? .05 : L, x, 2, z); for (let t = -L / 2 + 1; t < L / 2; t += 2.2) { const [ax, az] = along(t); bx(glow('tscr', '#7fe8ff', .5, 1), .5, .35, .04, ax, 1.65, az); } break; }
      case 'arcade': for (let t = -L / 2 + .6; t <= L / 2 - .6; t += 1.1) for (const s2 of [-1, 1]) { const [x0, z0] = along(t), x = x0 + (long ? 0 : s2 * .6), z = z0 + (long ? s2 * .6 : 0), face = long ? (s2 > 0 ? 0 : Math.PI) : (s2 > 0 ? Math.PI / 2 : -Math.PI / 2); bx(black, .85, 2, .8, x, 1.3, z, face, 2); const cols = ['#22e6ff', '#ff3df0', '#ffd60a', '#7dff6a']; bx(glow('arc' + (Math.abs(Math.round(x * 3 + z)) % 4), cols[Math.abs(Math.round(x * 3 + z)) % 4], .9, 1.5), .62, .5, .03, x + Math.sin(face) * .41, 1.75, z + Math.cos(face) * .41, face); } break;
      case 'dispensary': { const glassM = mat('dglass', { color: '#cfefff', transparent: true, opacity: .35, roughness: .05, metalness: .1 }), jarM = mat('djar', { color: '#e8fff0', transparent: true, opacity: .55, roughness: .1 }), budM = lit('dbud', '#5fae3e', .7), lidM = lit('dlid', '#1d1f24', .5), leafM = lit('dleaf', '#2f8a3a', .7);
        for (let t = -L / 2 + 1; t <= L / 2 - 1; t += 2.2) { const [x, z] = along(t); bx(black, long ? 1.9 : .8, .9, long ? .8 : 1.9, x, .75, z, 0, 1.2); bx(glassM, long ? 1.9 : .8, .35, long ? .8 : 1.9, x, 1.38, z); bx(accent, long ? 1.9 : .8, .04, long ? .8 : 1.9, x, 1.21, z);
          for (let k = -2; k <= 2; k++) { const jx = x + (long ? k * .35 : 0), jz = z + (long ? 0 : k * .35); add(CYL, jarM, .1, .2, .1, jx, 1.32, jz); add(CYL, budM, .07, .1, .07, jx, 1.29, jz); add(CYL, lidM, .1, .03, .1, jx, 1.44, jz); } }
        { const [x, z] = across(S / 2 - .4); for (let k = 0; k < 4; k++) { const [ax, az] = along(-L / 2 + 1 + k * (L - 2) / 3); add(CYL, lit('dpot', '#6b4a2e', .8), .25, .4, .25, ax + (long ? 0 : x), .5, az + (long ? z : 0)); bx(leafM, .5, .5, .5, ax + (long ? 0 : x), 1, az + (long ? z : 0), k); } }
      } break;
      case 'gym': for (let t = -L / 2 + 1; t <= L / 2 - 1; t += 2) { const [x, z] = along(t); if (q.k % 2) { bx(black, .8, .25, 1.8, x, .43, z, ry, .6); bx(metal, .06, 1, .06, x - .35, .8, z + (long ? .8 : 0), ry); bx(metal, .06, 1, .06, x + .35, .8, z + (long ? .8 : 0), ry); bx(glow('tread', '#22e6ff', .5, 1), .5, .3, .05, x, 1.35, z + (long ? .85 : 0), ry); gear.push({ kind: 'tread', x: cx + x, z: cz + z, yaw: ry, y0: 0, deck: .56, r: 1.3 }); } else { bx(black, .5, .45, 1.5, x, .5, z, ry, .6); add(CYL, metal, .05, 2, .05, x, 1.25, z).rotation.z = Math.PI / 2; for (const s2 of [-1, 1]) add(CYL, black, .5, .12, .5, x + s2 * .9, 1.25, z).rotation.z = Math.PI / 2; gear.push({ kind: 'bench', x: cx + x, z: cz + z, yaw: ry, y0: 0, top: .73, r: 1.3 }); } } break;
    }
  }
  return kind;
}
