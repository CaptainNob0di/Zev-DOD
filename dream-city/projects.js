/* Lincoln Homes: the residential "projects" blocks on the east edge of Dream City (column i = 6, blocks j = 0..5).
   Two-storey brick row houses (dark and red brick) with white porches, columns and steps, front walks through
   chain-link yard fences, cracked concrete sidewalks, grass, a fenced courtyard in the middle, and a corner store
   (DREAM CORNER MART, a real walk-in mart from shops.js) facing the crew corner.

   Built inside makeCity's `special` hook, so these lots stay normal districts: the capture ring, totem, crew
   defenders, corner sellers, ATMs and sidewalk pedestrians all work as before. The corner (x0, z0) stays open: the
   store starts 11 m in from both edges, so defender posts (≤ 3 m in) and seller walk-ins (10.5 m out) stay clear.
   Column 6 is built last, so the city's random sequence (and every other block's layout) is unchanged.

   Graphics: textures are small canvases (256 px brick / concrete / grass, 64 px fence) shared by every house, and
   UVs are scaled per face, so the static merger folds a whole block into a few draw calls. On ?safe=1 the blocks use
   plain colours and no textures at all. */
import { THREE } from '../games/citykit/citykit.js?v=46';
import { buildShop, SHOP_KIND, SHOP_H } from './shops.js?v=22';

export const PROJECT_BLOCKS = new Set(['6,0', '6,1', '6,2', '6,3', '6,4', '6,5']);
export const PROJECTS_NAME = 'LINCOLN HOMES';
SHOP_KIND['DREAM CORNER MART'] = 'mart';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const TEX = {};
function canvasTex(key, size, draw) {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (TEX[key] = t);
}
function seeded(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const brickTex = (key, base, mortar, spread) => canvasTex(key, 256, (g, S) => {
  const r = seeded(key.length * 977 + 13); g.fillStyle = mortar; g.fillRect(0, 0, S, S);
  const bw = 32, bh = 11;
  for (let y = 0, row = 0; y < S; y += bh + 1, row++) for (let x = (row % 2) * -bw / 2; x < S; x += bw + 1) {
    const v = (r() - .5) * spread; g.fillStyle = `rgb(${base[0] + v * 1.15 | 0},${base[1] + v | 0},${base[2] + v | 0})`; g.fillRect(x, y, bw, bh);
    g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, y + bh - 2, bw, 2);
  }
});
const concreteTex = () => canvasTex('concrete', 256, (g, S) => {
  const r = seeded(4242); g.fillStyle = '#c6c2bb'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) { const v = 165 + r() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v - 6},.35)`; g.fillRect(r() * S, r() * S, 2, 2); }
  g.strokeStyle = 'rgba(55,55,55,.5)'; g.lineWidth = 2; g.strokeRect(1, 1, S - 2, S - 2);                 // slab joints
  g.strokeStyle = 'rgba(60,60,60,.4)'; g.lineWidth = 1; g.beginPath(); let x = r() * S, y = 0; g.moveTo(x, y);   // a crack
  while (y < S) { x += (r() - .5) * 26; y += 10; g.lineTo(x, y); } g.stroke();
  g.fillStyle = 'rgba(90,80,60,.12)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(r() * S, r() * S, 6 + r() * 14, 0, 7); g.fill(); }   // old stains
});
const grassTex = () => canvasTex('grass', 256, (g, S) => {
  const r = seeded(777); g.fillStyle = '#5f8a36'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const t = r(); g.fillStyle = t < .4 ? 'rgba(120,160,70,.6)' : t < .75 ? 'rgba(78,112,44,.6)' : t < .92 ? 'rgba(150,165,85,.5)' : 'rgba(150,130,90,.45)'; g.fillRect(r() * S, r() * S, 1.5, 3); }
});
const fenceTex = () => canvasTex('fence', 64, (g, S) => {
  g.clearRect(0, 0, S, S); g.strokeStyle = '#c9cdd2'; g.lineWidth = 2.4;
  for (let i = -S; i < S * 2; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); g.beginPath(); g.moveTo(i + S, 0); g.lineTo(i, S); g.stroke(); }
});

// box geometry whose UVs repeat every `tile` metres on every face (so one shared texture fits any size)
function uvBox(w, h, d, tile) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];   // +x -x +y -y +z -z
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * faces[f][0] / tile, uv.getY(i) * faces[f][1] / tile); }
  return g;
}
function uvPlane(w, d, tile) { const g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile); g.rotateX(-Math.PI / 2); return g; }

let M = null;
function materials(plain) {
  if (M) return M;
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: .85 }, o));
  const night = (m, n, d = 0) => { m.userData.archNight = n; m.userData.archDay = d; return m; };
  M = {
    darkBrick: plain ? std({ color: '#3d302c' }) : std({ map: brickTex('dark', [58, 44, 40], '#6c6460', 22), roughness: .92 }),
    redBrick: plain ? std({ color: '#8e3e2c' }) : std({ map: brickTex('red', [150, 62, 44], '#9a8f86', 40), roughness: .92 }),
    tanBrick: plain ? std({ color: '#b08c64' }) : std({ map: brickTex('tan', [176, 140, 100], '#8a8278', 30), roughness: .92 }),
    concrete: plain ? std({ color: '#c3bfb8', roughness: .9 }) : std({ map: concreteTex(), roughness: .9 }),
    grass: plain ? std({ color: '#5f8a36', roughness: 1 }) : std({ map: grassTex(), roughness: 1 }),
    fence: std({ color: '#c9cdd2', map: plain ? null : fenceTex(), alphaTest: .4, side: THREE.DoubleSide, metalness: .5, roughness: .4, transparent: false, opacity: plain ? .35 : 1 }),
    post: std({ color: '#a7adb3', metalness: .6, roughness: .35 }),
    trim: std({ color: '#f1f0ec', roughness: .6 }),
    roof: std({ color: '#26262a', roughness: .85 }),
    parapet: std({ color: '#1d1d20', roughness: .8 }),
    door: std({ color: '#3a2418', roughness: .7 }),
    glass: std({ color: '#161d24', roughness: .25, metalness: .1 }),
    litGlass: night(std({ color: '#1a222a', roughness: .25, metalness: .1, emissive: '#ffcf86', emissiveIntensity: 0 }), .95, 0),
    blind: night(std({ color: '#e5e1d6', roughness: .8, emissive: '#ffe2a8', emissiveIntensity: 0 }), .55, 0),
  };
  if (plain) { M.fence.transparent = true; M.fence.depthWrite = false; }
  return M;
}

export function buildProjects(city, i, j, x0, z0, B, { plain = false } = {}) {
  const m = materials(plain), grp = city.group, solid = city.solid, R = seeded(1000 + i * 31 + j * 7);
  const Y = .25;   // top of the block's sidewalk slab
  const add = (geo, mat, x, y, z, ry = 0, cast = true) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = cast; o.receiveShadow = true; grp.add(o); return o; };
  const box = (w, h, d, mat, x, y, z, ry = 0, tile = 0, cast = true) => tile ? add(uvBox(w, h, d, tile), mat, x, y, z, ry, cast) : (() => { const o = add(BOX, mat, x, y, z, ry, cast); o.scale.set(w, h, d); return o; })();
  const flat = (w, d, mat, x, z, y, tile) => add(uvPlane(w, d, tile), mat, x, y, z, 0, false);
  const X = (u) => x0 + u, Z = (v) => z0 + v;

  /* ---- ground: concrete sidewalk ring (4 m), grass inside, a concrete plaza at the crew corner ---- */
  flat(B, 4, m.concrete, X(B / 2), Z(2), Y + .004, 3); flat(B, 4, m.concrete, X(B / 2), Z(B - 2), Y + .004, 3);
  flat(4, B - 8, m.concrete, X(2), Z(B / 2), Y + .005, 3); flat(4, B - 8, m.concrete, X(B - 2), Z(B / 2), Y + .005, 3);
  flat(B - 8, B - 8, m.grass, X(B / 2), Z(B / 2), Y + .003, 4);
  flat(23, 19, m.concrete, X(4 + 11.5), Z(4 + 9.5), Y + .006, 3);

  /* ---- the corner store: a real walk-in mart on the ground floor, tan brick upstairs, lit signs on both streets ---- */
  { const w = 14, d = 12, cx = X(18), cz = Z(15), g = new THREE.Group(); g.position.set(cx, 0, cz); grp.add(g);
    buildShop(g, w, d, cx, cz, 'DREAM CORNER MART', R, solid);
    const up = new THREE.Mesh(uvBox(w, 3.8, d, 1.6), m.tanBrick); up.position.set(0, SHOP_H + 1.9, 0); up.castShadow = up.receiveShadow = true; g.add(up);
    const cap = new THREE.Mesh(BOX, m.parapet); cap.scale.set(w + .5, .5, d + .5); cap.position.set(0, SHOP_H + 4, 0); cap.castShadow = true; g.add(cap);
    for (let k = -1; k <= 1; k += 2) for (const [fx, fz, ry] of [[k * 3.6, -d / 2 - .06, 0], [-w / 2 - .06, k * 3, Math.PI / 2]]) {   // upstairs windows
      const t = new THREE.Mesh(BOX, m.trim); t.scale.set(1.7, 1.9, .12); t.position.set(fx, SHOP_H + 2, fz); t.rotation.y = ry; g.add(t);
      const gl = new THREE.Mesh(BOX, R() < .5 ? m.litGlass : m.blind); gl.scale.set(1.4, 1.6, .14); gl.position.set(fx, SHOP_H + 2, fz); gl.rotation.y = ry; g.add(gl); }
    const signTex = canvasTex('martSign', 512, (c, S) => { c.fillStyle = '#101014'; c.fillRect(0, 0, S, S / 5); c.fillStyle = '#ff3b55'; c.font = '900 52px Impact, Anton, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DREAM CORNER MART', S / 2, 40); c.fillStyle = '#ffd60a'; c.font = '700 22px Arial, sans-serif'; c.fillText('SNACKS · DRINKS · LOTTO · ATM', S / 2, 84); });
    signTex.repeat.set(1, .2); signTex.offset.set(0, .8);
    const sm = new THREE.MeshBasicMaterial({ map: signTex }); sm.toneMapped = false;
    for (const [sx, sz, ry] of [[0, -d / 2 - .2, Math.PI], [-w / 2 - .2, 0, -Math.PI / 2]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 1.85), sm); s.position.set(sx, SHOP_H + .05 + .95, sz); s.rotation.y = ry; s.userData.dynamic = true; g.add(s); }
  }

  /* ---- row houses: face the street on each side, porch + steps + walk + chain-link yard fence with a gate ---- */
  const H = 6.4, W = 9, D = 10;
  // side: 'n' faces -z (front at v=9), 's' faces +z (front at v=B-9), 'w' faces -x, 'e' faces +x. a = start along the street.
  const rows = [['n', 29], ['n', 40], ['e', 22], ['e', 33], ['e', 44], ['s', 9], ['s', 20], ['s', 31], ['w', 26]];
  for (const [side, a] of rows) {
    const dark = R() < .6, wall = dark ? m.darkBrick : m.redBrick, gable = dark;
    // local frame: along = direction of the street, out = towards the street
    const F = { n: { o: [0, -1], al: [1, 0], at: (al, dep) => [al, 9 + dep] }, s: { o: [0, 1], al: [1, 0], at: (al, dep) => [al, B - 9 - dep] },
      w: { o: [-1, 0], al: [0, 1], at: (al, dep) => [9 + dep, al] }, e: { o: [1, 0], al: [0, 1], at: (al, dep) => [B - 9 - dep, al] } }[side];
    const P = (al, dep) => { const [u, v] = F.at(a + W / 2 + al, dep); return [X(u), Z(v)]; };   // al = along offset from house centre, dep = depth in from the front face (negative = towards street)
    const ry = side === 'n' ? Math.PI : side === 's' ? 0 : side === 'w' ? -Math.PI / 2 : Math.PI / 2;
    const along = (w, h, d, mat, al, y, dep, tile) => { const [x, z] = P(al, dep); return box(w, h, d, mat, x, y, z, ry, tile); };
    // body
    { const [cx, cz] = P(0, D / 2), hx = F.al[0] ? W / 2 : D / 2, hz = F.al[0] ? D / 2 : W / 2;
      along(W, H, D, wall, 0, Y + H / 2, D / 2, 1.6); solid(cx - hx, cz - hz, cx + hx, cz + hz, H, 'bldg'); }
    // roof: gable (dark houses) or flat with a parapet (red brick)
    if (gable) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.01, 1, 1, 4, 1), m.roof); const [x, z] = P(0, D / 2); r.position.set(x, Y + H + 1.45, z); r.rotation.y = ry + Math.PI / 4; r.scale.set(W * .78, 2.9, D * .78); r.castShadow = true; grp.add(r); }
    else along(W + .3, .45, D + .3, m.parapet, 0, Y + H + .22, D / 2);
    // front windows (two per floor, ground floor beside the door), door, side windows
    for (const fl of [0, 1]) for (const s of [-1, 1]) {
      const y = Y + (fl ? 4.75 : 1.75), off = s * (fl ? 2.3 : 2.6);
      along(1.55, 1.85, .12, m.trim, off, y, -.05); along(1.3, 1.6, .14, R() < .45 ? m.litGlass : R() < .5 ? m.blind : m.glass, off, y, -.07);
      along(1.8, .14, .32, m.trim, off, y - .95, -.12);   // sill
    }
    along(1.15, 2.25, .12, m.door, 0, Y + 1.12, -.05); along(1.45, .2, .16, m.trim, 0, Y + 2.33, -.07);
    for (const s of [-1, 1]) for (const fl of [0, 1]) { const [x, z] = P(s * (W / 2 + .06), D * .55); const sw = side === 'n' || side === 's'; box(sw ? .14 : 1.2, 1.5, sw ? 1.2 : .14, R() < .4 ? m.litGlass : m.glass, x, Y + (fl ? 4.75 : 1.75), z, 0); }
    // porch: slab, two columns, roof, three steps
    along(4.6, .42, 3, m.concrete, 0, Y + .21, -1.5, 3);
    for (const s of [-1, 1]) along(.26, 2.75, .26, m.trim, s * 2.05, Y + .42 + 1.37, -2.85);
    along(4.9, .22, 3.3, m.trim, 0, Y + 3.25, -1.55);
    for (let k = 0; k < 3; k++) along(1.6, .14, .42, m.concrete, 0, Y + .07 + (2 - k) * .14, -3.15 - k * .4, 3);
    // front walk to the sidewalk
    { const [x, z] = P(0, -4.6); const sw = side === 'n' || side === 's'; add(uvPlane(sw ? 1.4 : 1.6, sw ? 1.6 : 1.4, 3), m.concrete, x, Y + .007, z, 0, false); }
    // chain-link yard fence along the sidewalk with a gate gap at the walk
    for (const s of [-1, 1]) {
      const len = W / 2 + 1 - .8, mid = s * (.8 + len / 2), [x, z] = P(mid, -4.75), sw = side === 'n' || side === 's';
      const f = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.35), m.fence); f.position.set(x, Y + .68, z); f.rotation.y = sw ? 0 : Math.PI / 2; f.castShadow = !plain; grp.add(f);
      if (!plain) { const uv = f.geometry.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * len / .55, uv.getY(q) * 1.35 / .55); }
      for (const e of [mid - len / 2, mid + len / 2]) { const [px, pz] = P(e, -4.75); box(.07, 1.45, .07, m.post, px, Y + .72, pz); }
      const [tx, tz] = P(mid, -4.75); box(sw ? len : .05, .05, sw ? .05 : len, m.post, tx, Y + 1.38, tz);
      const hx = sw ? len / 2 : .06, hz = sw ? .06 : len / 2; solid(x - hx, z - hz, x + hx, z + hz, 1.4, 'prop');
    }
  }

  /* ---- fenced courtyard in the middle: benches and a clothesline ---- */
  { const c0 = 23, c1 = 39, len = c1 - c0;
    for (const [u, v, ry, gap] of [[c0 + len / 2, c0, 0, true], [c0 + len / 2, c1, 0, false], [c0, c0 + len / 2, Math.PI / 2, false], [c1, c0 + len / 2, Math.PI / 2, true]]) {
      const segs = gap ? [[-len / 2, -1.2], [1.2, len / 2]] : [[-len / 2, len / 2]];
      for (const [p, q] of segs) { const l = q - p, mid = (p + q) / 2, x = ry ? X(u) : X(u + mid), z = ry ? Z(v + mid) : Z(v);
        const f = new THREE.Mesh(new THREE.PlaneGeometry(l, 1.7), m.fence); f.position.set(x, Y + .85, z); f.rotation.y = ry; f.castShadow = !plain; grp.add(f);
        if (!plain) { const uv = f.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * l / .55, uv.getY(k) * 1.7 / .55); }
        const hx = ry ? .06 : l / 2, hz = ry ? l / 2 : .06; solid(x - hx, z - hz, x + hx, z + hz, 1.7, 'prop');
        box(ry ? .05 : l, .05, ry ? l : .05, m.post, x, Y + 1.72, z); }
      for (let k = 0; k <= 4; k++) { const t = -len / 2 + k * len / 4; box(.08, 1.8, .08, m.post, ry ? X(u) : X(u + t), Y + .9, ry ? Z(v + t) : Z(v)); }
    }
    for (const [u, v] of [[27, 30], [35, 32]]) { box(2.2, .12, .6, m.door, X(u), Y + .5, Z(v)); box(.12, .5, .5, m.post, X(u - .9), Y + .25, Z(v)); box(.12, .5, .5, m.post, X(u + .9), Y + .25, Z(v)); solid(X(u - 1.1), Z(v - .3), X(u + 1.1), Z(v + .3), .6, 'prop'); }
    for (const u of [26, 36]) { box(.09, 2.2, .09, m.post, X(u), Y + 1.1, Z(36)); solid(X(u - .1), Z(35.9), X(u + .1), Z(36.1), 2.2, 'prop'); }
    box(10, .02, .02, m.post, X(31), Y + 2.1, Z(36));
  }
  return true;
}
