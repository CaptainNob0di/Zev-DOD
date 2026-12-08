import { THREE, clamp, mergeStatic, rng, textTex } from '../games/citykit/citykit.js?v=46';

export const FLOOR_COUNT = 5;   // the tallest building (Dream Towers); each home also carries its own .floors
export const FLOOR_HEIGHT = 3.3;
export const levelY = floor => .25 + floor * FLOOR_HEIGHT;
export const leaseKey = (home, floor) => floor ? home + ':' + floor : String(home);
export const rentRate = (home, floor) => (home ? 300 : 150) + floor * (home ? 75 : 40);

const boxGeometry = new THREE.BoxGeometry();
const materials = new Map();
const floorMaps = new Map();
function floorMap(type) {
  if (floorMaps.has(type)) return floorMaps.get(type);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d'), rand = rng(454);
  const tile = type === 'tile';
  const rowHeight = tile ? 64 : 32;
  ctx.fillStyle = tile ? '#535458' : '#514034';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += rowHeight) {
    const width = tile ? 64 : 128;
    for (let x = tile || y % 64 === 0 ? 0 : -64; x < 256; x += width) {
      const shade = Math.floor(174 + rand() * 48);
      ctx.fillStyle = tile ? `rgb(${shade},${shade},${shade})`
        : `rgb(${shade},${shade - 13},${shade - 23})`;
      ctx.fillRect(x + 1, y + 1, width - 2, rowHeight - 2);
      for (let j = 0; j < 16; j++) {
        ctx.fillStyle = rand() > .5 ? 'rgba(27,22,18,.11)' : 'rgba(255,255,255,.12)';
        const start = x + 3 + rand() * (width - 6);
        const grain = tile ? 2 : Math.min(x + width - start - 1, 8 + rand() * 47);
        ctx.fillRect(start, y + 2 + rand() * (rowHeight - 4), grain, 1);
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(tile ? 10 : 8, tile ? 4 : 7);
  map.anisotropy = 4;
  floorMaps.set(type, map);
  return map;
}

let BRICK = null;
function brickMap() {
  if (BRICK) return BRICK;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(77);
  g.fillStyle = '#b7aa9c'; g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) for (let col = -1; col < 5; col++) { const sh = 200 + r() * 55 | 0; g.fillStyle = `rgb(${sh},${sh * .78 | 0},${sh * .68 | 0})`; g.fillRect(col * 64 + (row % 2 ? 32 : 0) + 2, row * 16 + 2, 60, 12); }
  BRICK = new THREE.CanvasTexture(c); BRICK.colorSpace = THREE.SRGBColorSpace; BRICK.wrapS = BRICK.wrapT = THREE.RepeatWrapping; BRICK.repeat.set(3, 1.5); BRICK.anisotropy = 4; return BRICK;
}
let SIDING = null;
function sidingMap() {
  if (SIDING) return SIDING;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d'), random = rng(1129);
  for (let row = 0; row < 8; row++) {
    const y = row * 32, tone = 205 + Math.floor(random() * 26);
    const lap = g.createLinearGradient(0, y, 0, y + 32);
    lap.addColorStop(0, '#55585d');
    lap.addColorStop(.11, `rgb(${tone - 29},${tone - 27},${tone - 23})`);
    lap.addColorStop(.89, `rgb(${tone},${tone},${tone})`);
    lap.addColorStop(1, '#efefed');
    g.fillStyle = lap; g.fillRect(0, y, 256, 32);
    for (let i = 0; i < 85; i++) {
      g.fillStyle = i % 3 ? 'rgba(21,26,32,.09)' : 'rgba(255,255,249,.12)';
      g.fillRect(random() * 256, y + 4 + random() * 25, 3 + random() * 24, 1);
    }
  }
  SIDING = new THREE.CanvasTexture(canvas);
  SIDING.colorSpace = THREE.SRGBColorSpace;
  SIDING.wrapS = SIDING.wrapT = THREE.RepeatWrapping;
  SIDING.repeat.set(2, 1);
  SIDING.anisotropy = 4;
  return SIDING;
}
const material = (color, type = '') => {
  const key = color + type;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({
    color, roughness: type === 'metal' ? .27 : .78, metalness: type === 'metal' ? .73 : 0,
    ...(['wood', 'tile'].includes(type) ? { map: floorMap(type) } : {}),
    ...(type === 'glass' ? { transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false, metalness: .45, roughness: .17 } : {}),
    ...(type === 'light' ? { emissive: color, emissiveIntensity: .75 } : {}),
    ...(type === 'lamp' ? { emissive: color, emissiveIntensity: 1.8, roughness: .4 } : {}),
    ...(type === 'fabric' ? { roughness: .97 } : {}),
    ...(type === 'gloss' ? { roughness: .22, metalness: .05 } : {}),
    ...(type === 'brick' ? { map: brickMap(), roughness: .92 } : {}),
    ...(type === 'siding' ? { map: sidingMap(), roughness: .87 } : {}),
  }));
  return materials.get(key);
};

function courtyardTree(parent, x, z, seed) {
  const random = rng(seed);
  const bark = material('#524b43');
  const branch = new THREE.CylinderGeometry(.37, .5, 1, 6);
  const up = new THREE.Vector3(0, 1, 0);
  const twig = (a, b, width) => {
    const limb = new THREE.Mesh(branch, bark);
    const v = new THREE.Vector3().subVectors(b, a);
    limb.position.addVectors(a, b).multiplyScalar(.5);
    limb.quaternion.setFromUnitVectors(up, v.clone().normalize());
    limb.scale.set(width, v.length(), width);
    limb.castShadow = true;
    parent.add(limb);
  };
  const point = (dx, y, dz) => new THREE.Vector3(x + dx, y, z + dz);
  twig(point(0, .28, 0), point(.20, 3.68, -.14), .34);
  twig(point(.20, 3.68, -.14), point(.34, 5.88, .03), .18);
  for (let k = 0; k < 7; k++) {
    const yaw = k * 2.4, dx = Math.cos(yaw), dz = Math.sin(yaw), y = 2.48 + k * .31;
    const mid = point(dx * .86, y + .84, dz * .86), tip = point(dx * 1.64, y + 1.51, dz * 1.64);
    twig(point(.12, y, -.05), mid, .13 - k * .009);
    twig(mid, tip, .078 - k * .006);
    for (const side of [-1, 1]) {
      const spread = .4 + random() * .42;
      twig(mid, point(dx * 1.29 + side * dz * spread, y + 1.66 + random() * .6, dz * 1.29 - side * dx * spread), .029);
    }
  }
}

export function buildResidence(scene, city, lot, index) {
  const x = lot.x0 + 31, z = lot.z0 + 45, luxury = index === 1;
  const floors = luxury ? 3 : 5, perFloor = luxury ? 1 : 2;
  const name = luxury ? 'Dream Lofts' : 'Dream Towers';
  const structure = new THREE.Group(), furniture = new THREE.Group();
  const wall = luxury ? '#8f9b9d' : '#a66b53', frame = luxury ? '#2d3b42' : '#3a3634';
  const exterior = luxury ? 'siding' : 'brick', trim = luxury ? '#d9dfdc' : '#b9ad9e';
  const drywall = luxury ? '#d5c8b5' : '#cdbfae', oak = luxury ? '#a37750' : '#8e7458';
  const suiteDoors = [], liftDoors = [], units = [], seats = [];
  function mesh(parent, color, w, h, d, dx, y, dz, type) {
    const m = new THREE.Mesh(boxGeometry, material(color, type));
    m.scale.set(w, h, d);
    m.position.set(dx, y, dz);
    m.castShadow = type !== 'glass' && type !== 'light';
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function block(parent, color, w, h, d, dx, y, dz, minY, type) {
    const m = mesh(parent, color, w, h, d, x + dx, y, z + dz, type);
    if (minY !== undefined) {
      const solid = city.solid(x + dx - w / 2, z + dz - d / 2, x + dx + w / 2, z + dz + d / 2, y + h / 2, 'bldg');
      solid.minY = Math.max(minY, y - h / 2);
    }
    return m;
  }
  function sign(label, dx, y, dz, width, height) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({
      map: textTex(label, 512, 96, '#222a31', '#f5e6cf', '700 43px sans-serif'),
    }));
    m.position.set(x + dx, y, z + dz);
    structure.add(m);
    return m;
  }
  function sliding(dx, dz, floor, width, color) {
    const y = levelY(floor);
    const panels = [-1, 1].map(side => block(scene, color, width / 2, 2.4, .12, dx + side * width / 4, y + 1.2, dz, undefined, 'metal'));
    const solid = city.solid(x + dx - width / 2, z + dz - .10, x + dx + width / 2, z + dz + .10, y + 2.4, 'bldg');
    solid.minY = y - .15;
    return { x: x + dx, z: z + dz, y, panels, solid, amount: 0, open: false, width };
  }

  function furnishing(unit, f, y) {
    const side = unit.side, loft = !side;
    const sx = loft ? 4.34 : side * 5.6, sz = loft ? -7.25 : -8.25;
    f('#2a3439', .92, .84, .12, sx, .43, sz - .245, false, 'metal');
    for (const edge of [-1, 1]) {
      f('#2a3439', .08, .84, .61, sx + edge * .42, .43, sz, false, 'metal');
      f('#2a3439', .82, .08, .61, sx, .43 + edge * .38, sz, false, 'metal');
    }
    f('#435058', .78, .035, .52, sx, .42, sz, false, 'metal');
    const safeSolid = city.solid(x + sx - .46, z + sz - .31, x + sx + .46, z + sz + .31, y + .85, 'bldg');
    safeSolid.minY = y;
    const hinge = new THREE.Group();
    const panel = (color, w, h, d, px, py, pz) => mesh(hinge, color, w, h, d, px, py, pz, 'metal');
    panel('#495960', .82, .72, .09, .41, 0, 0);
    panel('#171e23', .22, .34, .045, .60, .09, .064);
    for (const dx of [.55, .60, .65]) for (const dy of [.012, .079, .146]) {
      panel('#a6b3b7', .024, .023, .01, dx, dy, .09);
    }
    panel('#abb9bf', .18, .055, .095, .39, -.07, .068);
    mergeStatic(hinge, 90, { bake: true });
    hinge.traverse(part => { if (part.isMesh) part.userData.dynamic = true; });
    hinge.position.set(x + sx - .41, y + .45, z + sz + .33);
    furniture.add(hinge);
    unit.safe = { x: x + sx, z: z + sz + .75, y, hinge };

    const tx = loft ? -8.2 : side * 8, tz = loft ? -3.714 : -3.164;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(loft ? 2.08 : 1.29, loft ? 1.08 : .69),
      new THREE.MeshBasicMaterial({ color: '#101922', toneMapped: false }));
    screen.position.set(x + tx, y + (loft ? 1.21 : .95), z + tz);
    screen.userData.dynamic = true;
    furniture.add(screen);
    unit.tv = { x: x + tx, z: z + tz + .85, screen, channel: 0, on: false };

    const rx = loft ? -.3 : side * .48, rz = loft ? -8.47 : -3.34;
    const ry = loft ? 1.13 : 1.08;
    f('#252b2f', .57, .25, .23, rx, ry, rz, false, 'metal');
    f('#53656c', .2, .11, .015, rx - .115, ry, rz + .122, false, 'metal');
    f('#a3b0b3', .071, .071, .025, rx + .19, ry, rz + .13, false, 'metal');
    f('#7a8b92', .025, .33, .025, rx + .225, ry + .20, rz - .07, false, 'metal');
    const lamp = mesh(furniture, '#11191b', .118, .038, .017, x + rx + .055, y + ry + .045, z + rz + .122, 'light');
    lamp.material = lamp.material.clone();
    lamp.userData.dynamic = true;
    unit.radio = { x: x + rx + (loft ? 0 : side * .83), z: z + rz + (loft ? .95 : 0), lamp, station: 0, on: false };

    const seat = (dx, dz, height, yaw, kind, space = .82) =>
      seats.push({ x: x + dx, z: z + dz, h: y + height, floor: y, yaw, kind, unit, space });
    if (loft) {
      for (const dx of [-9.08, -8.21, -7.34]) seat(dx, .74, .51, Math.PI, 'couch', .76);
      seat(-9.1, -5.28, .91, 0, 'bed', 1.24);
    } else {
      for (const dx of [7.49, 8.51]) seat(side * dx, .48, .48, Math.PI, 'couch', .70);
      for (const dx of [1.7, 2.9]) seat(side * dx, -2.2, .455, Math.PI / 2 * side * (dx < 2 ? 1 : -1), 'stool', .73);
      seat(side * 2, -6.23, .67, 0, 'bed', .93);
    }
  }

  for (let floor = 0; floor < floors; floor++) {
    const y = levelY(floor), h = FLOOR_HEIGHT, minY = y - .14;
    const s = (color, w, height, d, dx, cy, dz, collision = false, type) =>
      block(structure, color, w, height, d, dx, y + cy, dz, collision ? minY : undefined, type);
    const f = (color, w, height, d, dx, cy, dz, collision = false, type) =>
      block(furniture, color, w, height, d, dx, y + cy, dz, collision ? minY : undefined, type);

    // shell: floor, ceiling, back wall, side walls (with windows in the tower), front facade
    s(oak, 23.95, .14, 17.9, 0, -.050, 0, false, 'wood');
    s(luxury ? '#373c42' : '#eae4da', 24.36, .20, 18.36, 0, 3.17, 0);
    s(wall, 24, h, .27, 0, h / 2, -9, true, exterior);
    for (const side of [-1, 1]) {
      if (luxury) s(wall, .29, h, 18, side * 12, h / 2, 0, true, exterior);
      else {   // side wall with a window into each apartment
        s(wall, .29, h, 6.6, side * 12, h / 2, -5.7, true, 'brick'); s(wall, .29, h, 7.4, side * 12, h / 2, 5.3, true, 'brick');
        s(wall, .29, .9, 4, side * 12, .45, -.4, true, 'brick'); s(wall, .29, .75, 4, side * 12, h - .375, -.4, true, 'brick');
        s('#9cc3d2', .06, 1.65, 4, side * 12, 1.72, -.4, true, 'glass');
        for (const m of [-1, 0, 1]) s(frame, .12, 1.7, .08, side * 12.02, 1.72, -.4 + m * 1.96);
        s(frame, .2, .08, 4.1, side * 12.06, .9, -.4); s(frame, .2, .08, 4.1, side * 12.06, 2.55, -.4);
        s('#c9c3b8', .26, .07, 4.2, side * 12.14, .86, -.4);   // stone sill
      }
      for (const dx of [2.25, 7.25, 11.55]) s(wall, dx === 7.25 ? .55 : .75, h, .3, side * dx, h / 2, 9, true, exterior);
      for (const [dx, width] of [[4.75, 4.46], [9.35, 3.65]]) {
        s(luxury && !floor ? '#888580' : wall, width, .83, .29, side * dx, .42, 9, true, luxury && !floor ? 'brick' : exterior);
        s(wall, width, .65, .29, side * dx, 2.98, 9, true, exterior);
        s('#83b0c0', width, 1.84, .07, side * dx, 1.75, 9, true, 'glass');
        for (const mullion of [-1, 0, 1]) s(mullion ? trim : frame, mullion ? .13 : .075, 1.91, .13, side * dx + mullion * width * .49, 1.75, 9.13);
        s(trim, width + .16, .11, .27, side * dx, .83, 9.12);
        s(trim, width + .12, .12, .22, side * dx, 2.67, 9.12);
        s(frame, width - .05, .054, .085, side * dx, 1.69, 9.13);
        if (!luxury && floor) s('#d8d2c6', width + .3, .1, .32, side * dx, .78, 9.2);   // window sills
      }
    }
    if (floor === 0) {
      s(wall, 3.75, .86, .30, 0, 2.88, 9, true, exterior);
      s(frame, 5.7, .19, 2.75, 0, 2.74, 9.65, false, 'metal');
    } else {
      s(wall, 3.85, h, .3, 0, h / 2, 9, true, exterior);
      s(frame, 3.05, .15, .2, 0, 1.6, 9.18, false, 'metal');
    }
    if (!luxury) s('#6b6660', 24.5, .22, .42, 0, h - .05, 9.1);   // a concrete band between storeys

    // public corridor, lift
    s(luxury ? '#717881' : '#8b8f8c', 23.5, .03, 6.7, 0, .019, 5.55, false, 'tile');
    s(frame, .22, h, 2.9, 8.2, h / 2, 7.45, true);
    s(frame, 3.8, h, .22, 10.1, h / 2, 8.84, true);
    s(frame, 3.8, .9, .22, 10.1, 2.86, 6.0, true);
    liftDoors.push(sliding(10.1, 6, floor, 3.8, '#808995'));
    sign('LIFT  /  ' + (floor + 1), 10.1, y + 2.61, 5.86, 1.87, .29).lookAt(x + 10.1, y + 2.61, z + 5);
    for (const dx of [-7, 0, 6]) f('#fff0cb', 1.40, .06, .35, dx, 3.03, 4.4, false, 'light');
    for (const dx of [-11.7, 11.7]) s('#4a4440', .06, .12, 6.6, dx * .995, .08, 5.55);   // corridor baseboards

    if (luxury) {
      s(drywall, 10.8, h, .22, -6.6, h / 2, 2.2, true);
      s(drywall, 10.8, h, .22, 6.6, h / 2, 2.2, true);
      s(drywall, 2.4, .90, .22, 0, 2.85, 2.2, true);
      const door = sliding(0, 2.2, floor, 2.4, '#75634f'); suiteDoors.push(door);
      sign('SUITE ' + (floor + 1) + '01', 0, y + 2.62, 2.34, 1.9, .29);
      f('#b0ac9d', 4.0, .035, 2.5, 0, .054, 6.65);
      units.push({ i: units.length, floor, side: 0, key: leaseKey(index, floor), label: 'Suite ' + (floor + 1) + '01', rate: rentRate(index, floor), door,
        cabinet: { x: x + 8.68, z: z - .48 }, spawn: { x: x + 2, z: z - 3 } });
      // Bedroom and bath: partitions, bed linens, wardrobe, shower, vanity and fixtures.
      for (const side of [-1, 1]) {
        s(drywall, .18, 3.06, 4.8, side * 5.3, 1.53, -6.45, true);
        s(drywall, 3.7, 3.06, .2, side * 9.9, 1.53, -4.1, true);
      }
      f('#503c32', 3.0, .58, 3.7, -9.1, .29, -6.5, true);
      f('#f4ebdc', 2.92, .25, 3.51, -9.1, .69, -6.5);
      f('#536878', 2.95, .10, 2.08, -9.1, .86, -5.9);
      f('#644938', 3.05, 1.16, .14, -9.1, .58, -8.33);
      for (const dx of [-9.75, -8.45]) f('#fff6e5', .98, .17, .64, dx, .89, -7.6);
      f('#715844', 1.0, 2.24, 2.0, -11.27, 1.12, -2.4, true);
      f('#d8d6c9', 6.3, .034, 4.95, 8.65, .04, -6.5);
      f('#c6c9c7', 1.72, .12, 1.84, 10.6, .10, -7.48);
      f('#8ba8b4', .06, 2.04, 1.85, 9.77, 1.17, -7.48, true, 'glass');
      f('#eee9dc', 1.68, .73, .72, 7.25, .37, -8.46, true);
      f('#f8f4e9', 1.7, .10, .78, 7.25, .78, -8.46);
      f('#bacbd5', 1.39, .88, .035, 7.25, 1.59, -8.84, false, 'metal');
      f('#eee9dc', .70, .50, .83, 10.58, .25, -5.12, true);
      f('#f6f3e8', .66, .11, .72, 10.58, .54, -5.15);

      // Open kitchen, lounge and personal cabinet.
      f('#4e5857', 5.3, .93, .72, -.30, .47, -8.45, true);
      f('#f2e3cd', 5.4, .10, .78, -.30, .96, -8.45);
      for (let i = -2; i <= 2; i++) f('#b7ae9a', .31, .045, .035, -.3 + i, .72, -8.07, false, 'metal');
      f('#aab5b9', 1.04, 2.14, .85, 3.67, 1.07, -8.34, true, 'metal');
      f('#32383b', .05, .52, .05, 3.34, 1.57, -7.88);
      f('#686757', 6.0, .034, 4.42, -7.25, .043, -.86);
      f(luxury ? '#45616e' : '#7e784e', 3.65, .48, 1.34, -8.25, .26, .86, true);
      f(luxury ? '#3c505d' : '#6a674d', 3.63, .63, .28, -8.25, .70, 1.43);
      for (const dx of [-9.32, -7.17]) f('#a79579', .68, .19, .47, dx, .59, 1.02);
      f('#765337', 2.15, .35, .98, -8.21, .18, -1.08, true);
      f('#303336', 2.25, 1.21, .11, -8.2, 1.21, -3.78);
      f('#42596a', 2.6, 1.23, .82, 8.68, .62, .75, true);
      for (let i = -1; i <= 1; i++) f('#aab8bc', .28, .053, .05, 8.68 + i * .79, 1.02, .30, false, 'metal');
      for (const dz of [-1.7, -6.7]) f('#fff1d0', 1.5, .07, .34, 0, 3.02, dz, false, 'light');
      decorateLuxury(f, s);
      furnishing(units.at(-1), f, y);
    } else {
      // corridor wall with two apartment doors, and a party wall between the units
      s(drywall, 5.1, h, .22, -9.35, h / 2, 2.2, true); s(drywall, 10.4, h, .22, 0, h / 2, 2.2, true); s(drywall, 5.1, h, .22, 9.35, h / 2, 2.2, true);
      s('#2c2a28', .18, h, 11.2, 0, h / 2, -3.4, true);
      for (const side of [-1, 1]) {
        s(drywall, 1.6, .9, .22, side * 6, 2.85, 2.2, true);
        const door = sliding(side * 6, 2.2, floor, 1.6, side < 0 ? '#5b3f30' : '#3d4a5a'); suiteDoors.push(door);
        const no = (floor + 1) + (side < 0 ? '01' : '02');
        sign('APT ' + no, side * 6, y + 2.62, 2.34, 1.3, .25);
        f('#7a6248', 1.3, .03, .8, side * 6, .05, 3.0);   // doormat
        units.push({ i: units.length, floor, side, key: leaseKey(index, floor) + (side > 0 ? 'b' : ''), label: 'Apt ' + no, rate: rentRate(index, floor) - (side > 0 ? 10 : 0), door,
          cabinet: { x: x + side * 10.9, z: z + .9 }, spawn: { x: x + side * 6, z: z - 1.2 } });
        smallUnit(f, s, side);
        furnishing(units.at(-1), f, y);
      }
    }
  }
  const entry = sliding(0, 9, 0, 3.76, '#556471');
  sign(name.toUpperCase(), 0, 3.22, 9.23, 5.55, .51);

  const roof = levelY(floors);
  for (const side of [-1, 1]) {
    block(structure, trim, .20, roof, .17, side * 11.89, roof / 2, 9.23);
    block(structure, frame, .092, roof - .32, .11, side * 11.48, (roof - .32) / 2, 9.21, undefined, 'metal');
    block(structure, frame, .23, .52, .28, side * 2.16, 2.18, 9.27, undefined, 'metal');
    block(structure, '#ffe4b1', .17, .32, .055, side * 2.16, 2.18, 9.43, undefined, 'lamp');
    for (let floor = 1; floor < floors; floor++) {
      const y = levelY(floor);
      block(structure, frame, 11.6, .15, .26, side * 6.1, y + .11, 9.16, undefined, 'metal');
      if (luxury) {
        block(structure, '#7c8588', .94, .34, .39, side * 8.62, y + .66, 9.30, undefined, 'metal');
        for (let j = 0; j < 3; j++) block(structure, frame, .76, .03, .025, side * 8.62, y + .57 + j * .075, 9.515);
      }
    }
  }
  block(structure, frame, 24.42, .24, 18.45, 0, roof - .19, 0);
  for (const side of [-1, 1]) {
    block(structure, wall, 24.25, .65, .21, 0, roof + .24, side * 9, undefined, exterior);
    block(structure, wall, .21, .65, 18, side * 12, roof + .24, 0, undefined, exterior);
    block(structure, '#687171', 2.15, 1.14, 3.12, side * 6.2, roof + .5, -3.1, undefined, 'metal');
    for (let i = 0; i < 6; i++) block(structure, frame, 1.88, .035, .05, side * 6.2, roof + .15 + i * .14, -1.52);
  }
  if (!luxury) {
    // tower details: rooftop water tank, fire escape down the side, window AC units, a lit name on top
    const tx = -6, tz = 4;
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) block(structure, '#3a3634', .14, 1.6, .14, tx + lx * .9, roof + .8, tz + lz * .9, undefined, 'metal');
    block(structure, '#6e4a32', 2.3, 2.2, 2.3, tx, roof + 2.7, tz, undefined, 'wood'); block(structure, '#4a3424', 2.5, .5, 2.5, tx, roof + 4, tz);
    for (let fl = 1; fl < floors; fl++) {
      const fy = levelY(fl);
      block(structure, '#2a2826', 1.4, .06, 3.2, 12.85, fy, 3.2, undefined, 'metal');
      for (let k = 0; k < 9; k++) block(structure, '#2a2826', .04, 1, .04, 13.52, fy + .5, 1.7 + k * .37, undefined, 'metal');
      block(structure, '#2a2826', .05, .05, 3.2, 13.52, fy + 1, 3.2, undefined, 'metal');
      for (let st = 0; st < 8; st++) block(structure, '#33302d', 1.1, .05, .3, 12.85, fy - FLOOR_HEIGHT + .2 + st * .38, 4.6 - st * .34, undefined, 'metal');
    }
    for (let fl = 1; fl < floors; fl++) for (const [dx, dz] of [[-9.35, 9.35], [4.75, 9.35]]) if ((fl + dx) % 2) block(structure, '#c9ccc9', .9, .5, .45, dx, levelY(fl) + .55, dz, undefined, 'metal');
    const top = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.1), new THREE.MeshBasicMaterial({ map: textTex('DREAM TOWERS', 1024, 140, '#140c08', '#ffb347', '900 92px sans-serif') }));
    top.position.set(x, roof + .9, z + 9.25); structure.add(top);
  }
  for (const side of [-1, 1]) {
    block(structure, '#42484a', 2.55, .36, 1.44, side * 4.4, .42, 10.4, .22);
    for (let i = -1; i <= 1; i++) block(structure, '#4b6738', .56, .73 + Math.abs(i) * .12, .72, side * 4.4 + i * .67, .86, 10.4);
  }
  // Side gardens leave the full central approach and sidewalk clear.
  for (const side of [-1, 1]) {
    const dx = side * 8.15;
    block(structure, '#4f5039', 6.4, .09, 2.25, dx, .28, 10.62);
    block(structure, '#7d685c', 6.4, .31, .26, dx, .42, 11.74);
    for (let i = 0; i < 12; i++) {
      block(structure, '#313a3f', .052, .61, .052, dx + (i - 5.5) * .54, .87, 11.74, undefined, 'metal');
    }
    block(structure, '#313a3f', 6.45, .055, .07, dx, 1.17, 11.74, undefined, 'metal');
    for (const end of [-1, 1]) {
      block(structure, wall, .34, .94, .40, dx + end * 3.18, .74, 11.74, .25);
      block(structure, '#746c63', .43, .10, .48, dx + end * 3.18, 1.23, 11.74);
    }
    courtyardTree(structure, x + dx + side * 1.9, z + 10.92, 310 + index * 4 + side);
  }
  scene.add(structure, furniture);
  mergeStatic(structure);
  mergeStatic(furniture);

  const elevator = new THREE.Group();
  mesh(elevator, '#625f58', 3.7, .11, 2.5, 0, -.058, 0);
  mesh(elevator, '#777d83', 3.7, 2.48, .09, 0, 1.24, 1.22, 'metal');
  mesh(elevator, '#fff2cd', 2.2, .07, .53, 0, 2.44, 0, 'light');
  elevator.position.set(x + 10.1, levelY(0), z + 7.4);
  scene.add(elevator);
  return { index, name, x, z, floors, units, seats, entryZ: z + 10.4, entry, suiteDoors, liftDoors, elevator, furniture,
    cabinet: units[0].cabinet, lift: { x: x + 10.1, z: z + 6 }, moving: null,
  };

  /* ---- a small apartment (one side of the tower floor): studio with bed nook, bath, kitchenette, lounge ---- */
  function smallUnit(f, s, side) {
    const X = (v) => side * v;   // v is measured from the party wall toward the outer wall
    // painted plaster inside the brick shell
    s(drywall, 11.7, 3.0, .04, X(6.0), 1.55, -8.84); s(drywall, .04, 3.0, 6.5, X(11.83), 1.55, -5.7); s(drywall, .04, 3.0, .5, X(11.83), 1.55, 1.85);
    s(drywall, .04, .82, 4, X(11.83), .46, -.4); s(drywall, .04, .7, 4, X(11.83), 2.85, -.4);
    // bathroom in the back outer corner
    s(drywall, .16, 3.06, 3.6, X(8.4), 1.53, -7.2, true); s(drywall, 1.3, 3.06, .16, X(9.0), 1.53, -5.4, true); s(drywall, .95, .8, .16, X(11.45), 2.66, -5.4, true);
    f('#e9eef0', 3.4, .03, 3.4, X(10.2), .04, -7.2, false, 'tile');
    f('#c6c9c7', 1.4, .1, 1.4, X(11.1), .09, -8.2); f('#8ba8b4', .05, 2.0, 1.4, X(10.4), 1.1, -8.2, true, 'glass'); f('#b7c0c4', .08, .08, .3, X(11.6), 2.1, -8.2, false, 'metal');
    f('#f1efe8', .5, .42, .7, X(9.0), .21, -8.5, true); f('#f1efe8', .5, .5, .2, X(9.0), .55, -8.85);
    f('#efece4', 1.0, .78, .5, X(11.2), .39, -6.0, true); f('#b9cbd4', .8, .7, .03, X(11.2), 1.55, -5.55, false, 'metal'); f('#ffeccc', .7, .05, .1, X(11.2), 1.95, -5.56, false, 'lamp');
    f('#3d7a8c', .08, .7, .4, X(8.55), 1.3, -6.8, false, 'fabric');   // towel
    // bed nook against the back wall by the party wall
    f('#3b2c24', 2.3, .38, 3.1, X(2.0), .19, -7.3, true); f('#2b201a', 2.4, 1.0, .12, X(2.0), .6, -8.85);
    f('#f2ece2', 2.2, .22, 2.9, X(2.0), .48, -7.25, false, 'fabric'); f(side < 0 ? '#7b2e3a' : '#2f4e6e', 2.26, .1, 1.8, X(2.0), .62, -6.7, false, 'fabric');
    for (const o of [-.55, .55]) f('#fbf6ec', .8, .16, .5, X(2.0 + o), .67, -8.35, false, 'fabric');
    f('#5a4434', .5, .5, .45, X(3.65), .25, -8.5, true); f('#ffd9a0', .18, .3, .18, X(3.65), .68, -8.5, false, 'lamp');
    f(side < 0 ? '#a6492f' : '#3f6b5a', .9, .6, .04, X(2.0), 1.75, -8.86);   // art over the bed
    f('#d9c7a7', .9, .5, .03, X(2.0), 1.75, -8.84, false, 'light');
    // kitchenette along the party wall
    f('#3c4446', .62, .9, 3.6, X(.45), .45, -2.0, true); f('#e8e2d6', .66, .06, 3.64, X(.47), .93, -2.0, false, 'gloss');
    f('#9fb6bd', .03, .6, 3.6, X(.12), 1.3, -2.0, false, 'tile'); f('#3c4446', .4, .7, 3.6, X(.3), 2.1, -2.0);
    f('#1d1f21', .5, .02, .55, X(.5), .97, -1.0); f('#b8c2c6', .4, .1, .4, X(.5), .95, -2.9, false, 'metal');
    f('#c9d0d2', .7, 1.9, .7, X(.45), .95, .6, true, 'metal'); f('#2a2e30', .03, .5, .03, X(.82), 1.3, .4);
    f('#6d5440', 1.0, .05, 1.0, X(2.3), .76, -2.2); f('#3a2c22', .08, .74, .08, X(2.3), .38, -2.2);
    for (const o of [-.6, .6]) f('#4a3a2c', .4, .45, .4, X(2.3 + o), .23, -2.2, true);
    // lounge by the window
    f(side < 0 ? '#5d6b3c' : '#7a4b5a', 3.4, .03, 2.6, X(8.2), .04, -1.0, false, 'fabric');
    f(side < 0 ? '#3f4a5a' : '#5a4a3f', 2.6, .45, .95, X(8.0), .24, .55, true, 'fabric'); f(side < 0 ? '#36404e' : '#4e4036', 2.6, .6, .25, X(8.0), .65, .98, false, 'fabric');
    for (const o of [-1.1, 1.1]) f(side < 0 ? '#36404e' : '#4e4036', .25, .55, .95, X(8.0 + o), .45, .55, false, 'fabric');
    f('#6a4c34', 1.2, .35, .6, X(8.0), .18, -.7, true);
    f('#2a2a2c', 1.6, .5, .4, X(8.0), .25, -3.2, true); f('#0e0f12', 1.4, .8, .06, X(8.0), .95, -3.2);
    f('#7a5a3a', .4, .4, .4, X(11.4), .2, -2.4, true); f('#3f6b34', .6, .9, .6, X(11.4), .85, -2.4, false, 'fabric');   // plant
    for (const cz of [-2.75, 1.95]) f(side < 0 ? '#c9b48a' : '#8ab0c9', .1, 2.3, .7, X(11.78), 1.85, cz, false, 'fabric');   // curtains
    // storage cabinet + ceiling lights + baseboards
    f('#6e5a46', .9, 2.1, 1.3, X(10.9), 1.05, .9, true, 'wood'); f('#c9b48a', .03, .3, .03, X(10.43), 1.1, .9, false, 'metal');
    for (const [vx, vz] of [[3, -6.5], [6, -1.2], [10, -7.2]]) f('#fff3da', 1.0, .05, .5, X(vx), 3.04, vz, false, 'lamp');
    f('#4a4440', 11.6, .12, .05, X(6.0), .08, 2.05); f('#4a4440', .05, .12, 11, X(11.82), .08, -3.4);
  }
  /* ---- extra finish for the loft suites: baseboards, art, plants, lamps, rug and pendant lights ---- */
  function decorateLuxury(f, s) {
    f('#3e3328', 23.6, .12, .05, 0, .08, -8.84); f('#3e3328', .05, .12, 10, -11.82, .08, -4);
    f('#7a2e3a', 4.2, .03, 3, -7.2, .065, -.9, false, 'fabric');
    f('#c79a5a', 1.6, 1.0, .04, -10.45, 1.9, -3.7); f('#2b5d73', 1.5, .9, .02, -10.45, 1.9, -3.676, false, 'light');
    for (const dx of [-11.2, 11.2]) { f('#5a4434', .5, .45, .5, dx, .22, 1.6, true); f('#3f6b34', .7, 1.2, .7, dx, 1.05, 1.6, false, 'fabric'); }
    for (const dx of [-9.75, -8.45]) { f('#5a4434', .5, .5, .45, dx - .75 * Math.sign(dx + 9.1), .25, -8.5, true); }
    f('#ffd9a0', .2, .32, .2, -10.6, .66, -8.5, false, 'lamp'); f('#ffd9a0', .2, .32, .2, -7.6, .66, -8.5, false, 'lamp');
    for (const dx of [-1.6, 0, 1.6]) { f('#222', .02, .7, .02, dx - .3, 2.8, -7.6); f('#ffe8b8', .35, .25, .35, dx - .3, 2.35, -7.6, false, 'lamp'); }
    f('#e8e2d6', 5.4, .02, .7, -.3, 1.4, -8.8, false, 'tile');
  }
}

export function inResidence(home, p) {
  return Math.abs(p.x - home.x) < 11.8 && Math.abs(p.z - home.z) < 8.9;
}

export function floorAt(p, floors = FLOOR_COUNT) {
  return clamp(Math.floor((p.y - .25 + .60) / FLOOR_HEIGHT), 0, floors - 1);
}

function moveDoor(door, dt) {
  door.amount += ((door.open ? 1 : 0) - door.amount) * Math.min(1, dt * 8);
  door.solid.disabled = door.amount > .73;
  door.panels.forEach((m, i) => { m.position.x = door.x + (i ? 1 : -1) * door.width * (.25 + .55 * door.amount); });
}

export function updateResidence(home, p, dt, active, access, quality) {
  const distance = Math.hypot(p.x - home.x, p.z - home.z);
  home.furniture.visible = distance < 47 + quality * 13;
  const away = door => Math.hypot(p.x - door.x, p.z - door.z);
  if (away(home.entry) > 4) home.entry.open = false;
  moveDoor(home.entry, dt);
  const floor = floorAt(p, home.floors);
  for (const u of home.units) {
    const door = u.door;
    if (floor !== u.floor || away(door) > 4.3 || (!access(u) && p.z > home.z + 2.5)) door.open = false;
    moveDoor(door, dt);
  }
  for (const door of home.liftDoors) {
    if (!home.moving && away(door) > 4.2) door.open = false;
    moveDoor(door, dt);
  }
  const trip = home.moving;
  if (!trip) return;
  if (!active && !trip.empty) {
    home.moving = null;
    home.elevator.position.y = levelY(floor);
    return;
  }
  trip.t = Math.min(1, trip.t + dt / (1.0 + Math.abs(trip.to - trip.from) * .75));
  const blend = trip.t * trip.t * (3 - 2 * trip.t);
  home.elevator.position.y = levelY(trip.from) + (levelY(trip.to) - levelY(trip.from)) * blend;
  if (!trip.empty) {
    p.x = home.lift.x;
    p.z = home.lift.z + 1.35;
    p.y = home.elevator.position.y;
    p.vy = 0;
    p.ground = true;
  }
  if (trip.t === 1) {
    home.moving = null;
    home.liftDoors[trip.to].open = true;
  }
}
