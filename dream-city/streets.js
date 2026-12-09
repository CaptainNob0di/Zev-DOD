import { THREE, rng } from '../games/citykit/citykit.js?v=46';

export function roadSurface(withRelief = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const relief = document.createElement('canvas');
  relief.width = relief.height = 512;
  const ctx = canvas.getContext('2d'), height = relief.getContext('2d');
  const rand = rng(56);
  const image = ctx.createImageData(512, 512), grain = height.createImageData(512, 512);
  const field = Array.from({ length: 16 * 16 }, rand);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const i = x >> 5, j = y >> 5, u = (x % 32) / 32, v = (y % 32) / 32;
    const a = THREE.MathUtils.lerp(field[j * 16 + i], field[j * 16 + (i + 1) % 16], u);
    const b = THREE.MathUtils.lerp(field[((j + 1) % 16) * 16 + i], field[((j + 1) % 16) * 16 + (i + 1) % 16], u);
    const aggregate = rand(), base = THREE.MathUtils.lerp(a, b, v);
    const level = 53 + base * 30 + aggregate * 23 + (aggregate > .965 ? 24 : 0);
    const depth = 88 + base * 19 + aggregate * 78;
    const p = 4 * (y * 512 + x);
    image.data[p] = level;
    image.data[p + 1] = level + 2;
    image.data[p + 2] = level + 4;
    image.data[p + 3] = 255;
    grain.data[p] = grain.data[p + 1] = grain.data[p + 2] = depth;
    grain.data[p + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  height.putImageData(grain, 0, 0);
  for (let n = 0; n < 7; n++) {
    const x = 24 + rand() * 365, y = 28 + rand() * 405, length = 45 + rand() * 60;
    const seam = new Path2D();
    seam.moveTo(x, y);
    for (let i = 1; i <= 9; i++) seam.lineTo(x + i * length / 9, y + (rand() - .5) * 18 + i * 1.4);
    ctx.lineWidth = 4 + rand() * 3; ctx.strokeStyle = 'rgba(103,104,99,.4)'; ctx.stroke(seam);
    ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(24,28,33,.73)'; ctx.stroke(seam);
    height.strokeStyle = '#575757'; height.lineWidth = 2.5; height.stroke(seam);
  }
  // A shallow, uneven repair patch in the tile adds a second scale of wear.
  const patch = new Path2D('M71 346 L147 329 252 339 271 392 210 421 109 403 68 382 Z');
  ctx.fillStyle = 'rgba(30,33,36,.20)'; ctx.fill(patch);
  ctx.strokeStyle = 'rgba(24,26,28,.35)'; ctx.lineWidth = 2; ctx.stroke(patch);
  height.strokeStyle = '#888888'; height.lineWidth = 2; height.stroke(patch);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = withRelief ? 4 : 1;
  if (!withRelief) return { map, roughness: .92 };
  const bumpMap = new THREE.CanvasTexture(relief);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;
  return { map, bumpMap, bumpScale: .038, roughness: .92 };
}

export function streetDetails(city) {
  const instances = [];
  for (const x of city.roadsX) for (const z of city.roadsZ) {
    for (const side of [-1, 1]) {
      instances.push([x + side * 7.35, z + side * 11, 0], [x + side * 11, z - side * 7.35, Math.PI / 2]);
    }
  }
  const slots = new THREE.InstancedMesh(new THREE.BoxGeometry(.046, .018, .46),
    new THREE.MeshStandardMaterial({ color: '#383b40', roughness: .61, metalness: .61 }), instances.length * 8);
  const frame = new THREE.InstancedMesh(new THREE.BoxGeometry(.65, .018, .52),
    new THREE.MeshStandardMaterial({ color: '#222629', roughness: .7 }), instances.length);
  const o = new THREE.Object3D();
  instances.forEach(([x, z, yaw], i) => {
    o.position.set(x, .012, z);
    o.rotation.y = yaw;
    o.updateMatrix();
    frame.setMatrixAt(i, o.matrix);
    for (let j = 0; j < 8; j++) {
      const side = (j - 3.5) * .077;
      o.position.set(x + side * Math.cos(yaw), .025, z - side * Math.sin(yaw));
      o.updateMatrix();
      slots.setMatrixAt(i * 8 + j, o.matrix);
    }
  });
  frame.receiveShadow = slots.receiveShadow = true;
  city.group.add(frame, slots);
  addUtilityCovers(city);
  addCurbLeaves(city);
}

function addUtilityCovers(city) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  g.beginPath(); g.arc(64, 64, 61, 0, Math.PI * 2);
  g.fillStyle = '#17191a'; g.fill();
  g.beginPath(); g.arc(64, 64, 55, 0, Math.PI * 2);
  g.fillStyle = '#626567'; g.fill();
  g.clip();
  g.lineWidth = 3;
  g.strokeStyle = '#373b3c';
  for (let i = -112; i < 240; i += 10) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 120, 128); g.stroke();
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i - 120, 128); g.stroke();
  }
  g.fillStyle = '#2d3032'; g.fillRect(19, 52, 90, 24);
  g.fillStyle = '#b2b4af'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center';
  g.fillText('DREAM CITY', 64, 68);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(1.12, 1.12);
  geo.rotateX(-Math.PI / 2);
  const count = city.roadsX.length * (city.roadsZ.length - 1);
  const covers = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map, alphaTest: .5, roughness: .83, metalness: .2 }), count);
  const stamp = new THREE.Object3D();
  let i = 0;
  for (const x of city.roadsX) for (const z of city.roadsZ.slice(0, -1)) {
    stamp.position.set(x + (i % 2 ? -2.65 : 2.2), .018, z + 19 + i % 11);
    stamp.rotation.y = i * .72;
    stamp.updateMatrix();
    covers.setMatrixAt(i++, stamp.matrix);
  }
  covers.name = 'Utility covers';
  covers.receiveShadow = true;
  city.group.add(covers);
}

function addCurbLeaves(city) {
  const rand = rng(821);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const palette = ['#b58c36', '#963d25', '#d29b47', '#695a3c', '#a9572c', '#6d6c30'];
  for (let i = 0; i < 108; i++) {
    const angle = rand() * Math.PI * 2, radius = Math.sqrt(rand()) * 56;
    ctx.save();
    ctx.translate(64 + Math.cos(angle) * radius, 64 + Math.sin(angle) * radius);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.globalAlpha = .54 + rand() * .46;
    const length = 2 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.lineTo(-length * .58, -length * .47);
    ctx.lineTo(0, -length * .42);
    ctx.lineTo(length * .45, -length * .14);
    ctx.lineTo(length, 0);
    ctx.lineTo(length * .12, length * .52);
    ctx.lineTo(-length * .48, length * .38);
    ctx.closePath();
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.fill();
    ctx.strokeStyle = 'rgba(55,34,17,.5)'; ctx.lineWidth = .7;
    ctx.beginPath(); ctx.moveTo(-length * 1.16, 0); ctx.lineTo(length * .68, 0); ctx.stroke();
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ map, alphaTest: .38, roughness: .94, polygonOffset: true, polygonOffsetFactor: -1 });
  const geometry = new THREE.PlaneGeometry();
  geometry.rotateX(-Math.PI / 2);
  const object = new THREE.Object3D();
  // One batch per road intersection row so distant decals can be culled.
  for (const x of city.roadsX.slice(1, -1)) {
    const placements = [];
    for (const z of city.roadsZ.slice(1, -1)) {
      for (const side of [-1, 1]) {
        for (const run of [9, 15, 22, 32]) {
          placements.push([x + side * (6.3 + rand() * .6), z + side * (run + rand() * 4), 0]);
          if (rand() > .21) placements.push([x - side * (run + rand() * 4), z + side * (6.3 + rand() * .6), Math.PI / 2]);
        }
      }
    }
    const leaves = new THREE.InstancedMesh(geometry, material, placements.length);
    placements.forEach(([px, pz, yaw], i) => {
      object.position.set(px, .029, pz);
      object.rotation.y = yaw + (rand() - .5) * .3;
      object.scale.set(1.8 + rand() * 1.2, 1, 3.45 + rand() * 2.1);
      object.updateMatrix();
      leaves.setMatrixAt(i, object.matrix);
    });
    leaves.receiveShadow = true;
    leaves.name = 'Curb leaf litter';
    city.group.add(leaves);
  }
}
