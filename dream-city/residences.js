import { THREE, clamp, mergeStatic, rng, textTex } from '../games/citykit/citykit.js?v=29';

export const FLOOR_COUNT = 3;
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

const material = (color, type = '') => {
  const key = color + type;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({
    color, roughness: type === 'metal' ? .27 : .78, metalness: type === 'metal' ? .73 : 0,
    ...(['wood', 'tile'].includes(type) ? { map: floorMap(type) } : {}),
    ...(type === 'glass' ? { transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false, metalness: .45, roughness: .17 } : {}),
    ...(type === 'light' ? { emissive: color, emissiveIntensity: .75 } : {}),
  }));
  return materials.get(key);
};

export function buildResidence(scene, city, lot, index) {
  const x = lot.x0 + 31, z = lot.z0 + 45, luxury = index === 1;
  const name = luxury ? 'Dream Lofts' : 'Dream Residence';
  const structure = new THREE.Group(), furniture = new THREE.Group();
  const wall = luxury ? '#ac9c87' : '#966954', frame = luxury ? '#354e55' : '#3e3b39';
  const drywall = luxury ? '#d5c8b5' : '#c1a78f', oak = luxury ? '#a37750' : '#88745c';
  const suiteDoors = [], liftDoors = [];
  function mesh(parent, color, w, h, d, dx, y, dz, type) {
    const m = new THREE.Mesh(boxGeometry, material(color, type));
    m.scale.set(w, h, d);
    m.position.set(dx, y, dz);
    m.castShadow = type !== 'glass';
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

  for (let floor = 0; floor < FLOOR_COUNT; floor++) {
    const y = levelY(floor), h = FLOOR_HEIGHT, minY = y - .14;
    const s = (color, w, height, d, dx, cy, dz, collision = false, type) =>
      block(structure, color, w, height, d, dx, y + cy, dz, collision ? minY : undefined, type);
    const f = (color, w, height, d, dx, cy, dz, collision = false, type) =>
      block(furniture, color, w, height, d, dx, y + cy, dz, collision ? minY : undefined, type);

    s(oak, 23.95, .14, 17.9, 0, -.050, 0, false, 'wood');
    s('#373c42', 24.36, .20, 18.36, 0, 3.17, 0);
    s(wall, .29, h, 18, -12, h / 2, 0, true);
    s(wall, .29, h, 18, 12, h / 2, 0, true);
    s(wall, 24, h, .27, 0, h / 2, -9, true);
    for (const side of [-1, 1]) {
      for (const dx of [2.25, 7.25, 11.55]) {
        s(wall, dx === 7.25 ? .55 : .75, h, .3, side * dx, h / 2, 9, true);
      }
      for (const [dx, width] of [[4.75, 4.46], [9.35, 3.65]]) {
        s(wall, width, .83, .29, side * dx, .42, 9, true);
        s(wall, width, .65, .29, side * dx, 2.98, 9, true);
        s('#83b0c0', width, 1.84, .07, side * dx, 1.75, 9, true, 'glass');
        for (const mullion of [-1, 0, 1]) s(frame, .075, 1.87, .11, side * dx + mullion * width * .49, 1.75, 9.09);
        s(frame, width + .14, .075, .25, side * dx, .84, 9.12);
      }
    }
    if (floor === 0) {
      s(wall, 3.75, .86, .30, 0, 2.88, 9, true);
      s(frame, 5.7, .19, 2.75, 0, 2.74, 9.65, false, 'metal');
    } else {
      s(wall, 3.85, h, .3, 0, h / 2, 9, true);
      s(frame, 3.05, .15, .2, 0, 1.6, 9.18, false, 'metal');
    }

    // Public corridor and lift enclosure, then a separate apartment.
    s('#717881', 23.5, .03, 6.7, 0, .019, 5.55, false, 'tile');
    s(drywall, 10.8, h, .22, -6.6, h / 2, 2.2, true);
    s(drywall, 10.8, h, .22, 6.6, h / 2, 2.2, true);
    s(drywall, 2.4, .90, .22, 0, 2.85, 2.2, true);
    suiteDoors.push(sliding(0, 2.2, floor, 2.4, luxury ? '#75634f' : '#635347'));
    sign('SUITE ' + (floor + 1) + '01', 0, y + 2.62, 2.34, 1.9, .29);
    s(frame, .22, h, 2.9, 8.2, h / 2, 7.45, true);
    s(frame, 3.8, h, .22, 10.1, h / 2, 8.84, true);
    s(frame, 3.8, .9, .22, 10.1, 2.86, 6.0, true);
    liftDoors.push(sliding(10.1, 6, floor, 3.8, '#808995'));
    sign('LIFT  /  ' + (floor + 1), 10.1, y + 2.61, 5.86, 1.87, .29).lookAt(x + 10.1, y + 2.61, z + 5);
    f('#b0ac9d', 4.0, .035, 2.5, 0, .054, 6.65);
    for (const dx of [-7, 0, 6]) f('#fff0cb', 1.40, .06, .35, dx, 3.03, 4.4, false, 'light');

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
  }
  const entry = sliding(0, 9, 0, 3.76, '#556471');
  sign(name.toUpperCase(), 0, 3.22, 9.23, 5.55, .51);

  const roof = levelY(FLOOR_COUNT);
  block(structure, frame, 24.42, .24, 18.45, 0, roof - .19, 0);
  for (const side of [-1, 1]) {
    block(structure, wall, 24.25, .65, .21, 0, roof + .24, side * 9);
    block(structure, wall, .21, .65, 18, side * 12, roof + .24, 0);
    block(structure, '#687171', 2.15, 1.14, 3.12, side * 6.2, roof + .5, -3.1, undefined, 'metal');
    for (let i = 0; i < 6; i++) block(structure, frame, 1.88, .035, .05, side * 6.2, roof + .15 + i * .14, -1.52);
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
  return { index, name, x, z, entryZ: z + 10.4, entry, suiteDoors, liftDoors, elevator, furniture,
    cabinet: { x: x + 8.68, z: z - .48 }, lift: { x: x + 10.1, z: z + 6 }, moving: null,
  };
}

export function inResidence(home, p) {
  return Math.abs(p.x - home.x) < 11.8 && Math.abs(p.z - home.z) < 8.9;
}

export function floorAt(p) {
  return clamp(Math.floor((p.y - .25 + .60) / FLOOR_HEIGHT), 0, FLOOR_COUNT - 1);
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
  const floor = floorAt(p);
  for (const [i, door] of home.suiteDoors.entries()) {
    if (floor !== i || away(door) > 4.3 || (!access(i) && p.z > home.z + 2.5)) door.open = false;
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
