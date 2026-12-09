import { THREE, mergeStatic, textTex } from '../games/citykit/citykit.js?v=46';
import { BASKETBALL, SPORTS_PARK, TRACKS } from './race-circuits.js?v=1';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const standard = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .92, ...extra });
const flat = (color) => new THREE.MeshBasicMaterial({ color });
function box(root, mat, x, y, z, w, h, d) {
  const mesh = new THREE.Mesh(BOX, mat);
  mesh.position.set(x, y, z); mesh.scale.set(w, h, d);
  mesh.receiveShadow = true; root.add(mesh);
  return mesh;
}
function plane(root, mat, x, y, z, w, d) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.receiveShadow = true; root.add(mesh);
  return mesh;
}
function sign(root, title, x, y, z, width, color, yaw = 0) {
  const map = textTex(title.toUpperCase(), 512, 96, '#1b2025', color, '800 50px sans-serif');
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 96 / 512), new THREE.MeshBasicMaterial({ map }));
  mesh.position.set(x, y, z); mesh.rotation.y = yaw; root.add(mesh);
}
function paintedSurface(dirt) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d'); g.fillStyle = dirt ? '#89613d' : '#383c43'; g.fillRect(0, 0, 128, 128);
  let seed = 91;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let n = 0; n < 1050; n++) {
    const x = random() * 128, y = random() * 128;
    g.fillStyle = n % 3 ? (dirt ? '#ae8255' : '#565c65') : (dirt ? '#654327' : '#272b32');
    g.globalAlpha = .19 + random() * .22;
    g.fillRect(x, y, dirt ? 2.3 : 1.2, dirt ? 3 + random() * 7 : 1.6);
  }
  if (dirt) for (const x of [23, 34, 91, 102]) {
    g.globalAlpha = .22; g.fillStyle = '#583c28'; g.fillRect(x, 0, 5, 128);
  }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}
function strip(root, track, left, right, y, material) {
  const vertices = [], uvs = [], indices = [];
  let along = 0;
  const path = [...track.path, track.path[0]];
  for (let i = 0; i < path.length; i++) {
    if (i) along += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    const a = track.point(along, left), b = track.point(along, right);
    vertices.push(a.x, y, a.z, b.x, y, b.z); uvs.push(0, along / 9, 1, along / 9);
    if (i) { const k = i * 2; indices.push(k - 2, k - 1, k, k, k - 1, k + 1); }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material); mesh.receiveShadow = true; root.add(mesh);
}
function trackVenue(root, track) {
  const dirt = track.id === 'dirt', half = track.width / 2;
  const surfaceMap = paintedSurface(dirt);
  const surface = standard('#ffffff', { map: surfaceMap, emissive: '#b7ada1', emissiveMap: surfaceMap, emissiveIntensity: .29 });
  strip(root, track, -half - 2, half + 2, .252, standard(dirt ? '#bd9870' : '#747f76'));
  strip(root, track, -half, half, .268, surface);
  const edge = flat(dirt ? '#dcb879' : '#eceef0');
  for (const side of [-1, 1]) strip(root, track, side * half - .09, side * half + .09, .281, edge);
  const red = flat(dirt ? '#a04d29' : '#d44746'), pale = flat('#eee5d8'), metal = standard('#343e44');
  for (let d = 0; d < track.length; d += dirt ? 10 : 5) {
    const side = dirt ? 1 : -1, point = track.point(d), next = track.point(d + 5);
    if (point.ux * next.ux + point.uz * next.uz > .995 && d % 20 !== 0) continue;
    const curb = track.point(d, side * (half + .38));
    box(root, Math.round(d / 5) % 2 ? pale : red, curb.x, .29, curb.z, .68, .12, 4.2).rotation.y = Math.atan2(curb.ux, curb.uz);
  }
  const finish = track.start;
  for (let x = 0; x < 14; x++) for (let z = 0; z < 2; z++) {
    const at = track.point((z - .5) * .55, (x - 6.5) * track.width / 14);
    box(root, (x + z) % 2 ? pale : metal, at.x, .288, at.z, track.width / 14, .018, .55).rotation.y = Math.atan2(at.ux, at.uz);
  }
  for (const lane of [-half - 1, half + 1]) {
    const post = track.point(0, lane);
    box(root, metal, post.x, 2.55, post.z, .32, 4.6, .38);
  }
  const yaw = Math.atan2(finish.ux, finish.uz);
  box(root, metal, finish.x, 5, finish.z, track.width + 2.5, .46, .54).rotation.y = yaw;
  sign(root, track.name, finish.x - finish.ux * .31, 5.08, finish.z - finish.uz * .31, 12, track.color, yaw + Math.PI);
  sign(root, track.name, finish.x + finish.ux * .31, 5.08, finish.z + finish.uz * .31, 12, track.color, yaw);
  const [px, pz] = track.pit;
  plane(root, standard(dirt ? '#756451' : '#464e56'), px, .284, pz, 26, 16);
  for (let i = -2; i <= 2; i++) box(root, pale, px + i * 4.3, .298, pz - 5, .10, .018, 5);
  for (const x of [px - 4.4, px + 4.4]) box(root, metal, x, 1.55, pz + 6, .2, 2.6, .22);
  sign(root, `${dirt ? 'DIRT' : 'PAVED'} · ${track.laps} LAPS`, px, 2.6, pz + 6, 9, track.color);
  for (let tier = 0; tier < 3; tier++) box(root, tier % 2 ? metal : standard('#77838a'), px + 17, .54 + tier * .48, pz + 8 - tier * .93, 16, .20, .9);
}

function courtPaint() {
  const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 704;
  const g = canvas.getContext('2d'), sx = canvas.width / 16, sz = canvas.height / 30;
  g.scale(sx, sz); g.translate(8, 15);
  g.fillStyle = '#233e48'; g.fillRect(-8, -15, 16, 30);
  g.fillStyle = '#a4513b'; g.fillRect(-7.5, -14, 15, 28);
  for (let i = 0; i < 85; i++) { g.fillStyle = i % 3 ? '#964b39' : '#b05b45'; g.fillRect(-7.45, -13.95 + i * .328, 14.9, .032); }
  g.strokeStyle = '#ffefcf'; g.lineWidth = .052; g.strokeRect(-7.5, -14, 15, 28);
  const circle = (x, z, radius, from = 0, to = Math.PI * 2) => { g.beginPath(); g.arc(x, z, radius, from, to); g.stroke(); };
  g.beginPath(); g.moveTo(-7.5, 0); g.lineTo(7.5, 0); g.stroke(); circle(0, 0, 1.8);
  for (const s of [-1, 1]) {
    g.save(); g.scale(1, s);
    g.fillStyle = '#244853'; g.fillRect(-2.45, 8.2, 4.9, 5.8);
    g.strokeRect(-2.45, 8.2, 4.9, 5.8); circle(0, 8.2, 1.8);
    const hoop = 12.42, r = 6.75, angle = Math.acos(6.6 / r), join = hoop - Math.sin(angle) * r;
    circle(0, hoop, r, Math.PI + angle, 2 * Math.PI - angle);
    for (const x of [-6.6, 6.6]) { g.beginPath(); g.moveTo(x, join); g.lineTo(x, 14); g.stroke(); }
    g.restore();
  }
  g.font = '800 0.79px sans-serif'; g.fillStyle = '#ffefcf'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DCT', 0, 0);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; return map;
}

export function courtHoops() {
  return [-1, 1].map(side => ({ x: BASKETBALL.x, y: 3.3, z: BASKETBALL.z + side * 12.42, boardZ: BASKETBALL.z + side * 12.82, side }));
}
function courtVenue(root, city) {
  const { x, z } = BASKETBALL, metal = standard('#263c46'), rimMat = standard('#fa7235'), white = flat('#f6f6ed');
  const paint = courtPaint();
  plane(root, standard('#ffffff', { map: paint, emissive: '#cabeb1', emissiveMap: paint, emissiveIntensity: .38 }), x, .276, z, 16, 30);
  const lines = [];
  for (const hoop of courtHoops()) {
    const postZ = z + hoop.side * 14.65;
    box(root, metal, x, 1.84, postZ, .22, 3.2, .22);
    box(root, metal, x, 3.39, (postZ + hoop.boardZ) / 2, .15, .12, Math.abs(postZ - hoop.boardZ));
    box(root, standard('#b0dadb'), x, 3.66, hoop.boardZ, 1.83, 1.08, .08);
    const face = hoop.boardZ - hoop.side * .05;
    for (const side of [-1, 1]) box(root, white, x + side * .3, 3.54, face, .029, .45, .015);
    for (const height of [3.33, 3.76]) box(root, white, x, height, face, .61, .028, .015);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.225, .019, 8, 24), rimMat);
    rim.rotation.x = -Math.PI / 2; rim.position.set(x, hoop.y, hoop.z); root.add(rim);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      for (const off of [-.27, .27]) lines.push(x + Math.cos(a) * .223, hoop.y - .015, hoop.z + Math.sin(a) * .223,
        x + Math.cos(a + off) * .135, hoop.y - .36, hoop.z + Math.sin(a + off) * .135);
    }
  }
  const fence = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
    box(root, metal, (ax + bx) / 2, 2.47, (az + bz) / 2, .075, .075, len).rotation.y = Math.atan2(dx, dz);
    for (let d = 0; d <= len; d += 3.4) box(root, metal, ax + dx * d, 1.34, az + dz * d, .1, 2.36, .1);
    for (let d = 0; d < len; d += .5) {
      const end = Math.min(len, d + .5);
      lines.push(ax + dx * d, .27, az + dz * d, ax + dx * end, 2.47, az + dz * end,
        ax + dx * end, .27, az + dz * end, ax + dx * d, 2.47, az + dz * d);
    }
    city.solid(Math.min(ax, bx) - .11, Math.min(az, bz) - .11, Math.max(ax, bx) + .11, Math.max(az, bz) + .11, 2.46, 'fence');
  };
  fence(x + 8, z - 15, x + 8, z + 15); fence(x - 8, z - 15, x - 8, z - 2.2);
  fence(x - 8, z + 2.2, x - 8, z + 15); fence(x - 8, z - 15, x + 8, z - 15); fence(x - 8, z + 15, x + 8, z + 15);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  root.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#bbc7c3', transparent: true, opacity: .57 })));
  sign(root, BASKETBALL.name, x - 8.04, 2.85, z, 8.2, '#ffd680', -Math.PI / 2);
  for (const s of [-1, 1]) city.bench(x - 10.1, z + s * 6, -Math.PI / 2);
  city.lamp(x - 10, z - 12); city.lamp(x + 10, z + 12);
}

export function buildSportsPark(scene, city) {
  const root = new THREE.Group(); root.name = 'Dream City Sports Park'; scene.add(root);
  const { x0, x1, z0, z1, gateZ, roadX } = SPORTS_PARK;
  const grass = standard('#616d4b'), asph = standard('#41464d'), mark = flat('#d0b969');
  plane(root, grass, (x0 + x1) / 2, .15, (z0 + z1) / 2, x1 - x0, z1 - z0);
  plane(root, asph, (x0 + 384) / 2, .19, gateZ, 384 - x0 + 1, 15);
  plane(root, asph, roadX, .20, 15, 12, 117);
  plane(root, asph, 329, .215, -2, 53, 10);
  plane(root, asph, 329, .216, 59, 53, 10);
  for (let z = -39; z <= 68; z += 7) box(root, mark, roadX, .215, z, .13, .012, 3);
  for (let x = x0; x <= 375; x += 7) box(root, mark, x, .222, gateZ, 3, .012, .13);
  const steel = standard('#304349');
  for (const z of [gateZ - 7.7, gateZ + 7.7]) box(root, steel, x0 + 9, 2.4, z, .46, 4.5, .46);
  box(root, steel, x0 + 9, 4.5, gateZ, .39, .55, 16.8);
  sign(root, 'Dream City Sports Park', x0 + 8.77, 4.57, gateZ, 14.8, '#ffe094', -Math.PI / 2);
  for (const track of Object.values(TRACKS)) trackVenue(root, track);
  courtVenue(root, city);
  // Batch the park with area culling while retaining its receive-shadow surfaces.
  mergeStatic(root, 52, { bake: true });
  root.matrixAutoUpdate = false;
  return root;
}
