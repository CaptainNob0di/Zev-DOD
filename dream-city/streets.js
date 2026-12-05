import { THREE, rng } from '../games/citykit/citykit.js?v=28';

export function roadSurface() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const rand = rng(56);
  const image = ctx.createImageData(512, 512);
  for (let p = 0; p < image.data.length; p += 4) {
    const level = 55 + rand() * 24 + (rand() > .94 ? 15 : 0);
    image.data.set([level, level + 1, level + 4, 255], p);
  }
  ctx.putImageData(image, 0, 0);
  for (let n = 0; n < 28; n++) {
    const x = rand() * 512, y = rand() * 512;
    ctx.fillStyle = rand() > .5 ? 'rgba(31,32,34,.21)' : 'rgba(145,144,140,.12)';
    ctx.fillRect(x, y, 13 + rand() * 62, 1 + rand() * 1.3);
  }
  for (let n = 0; n < 16; n++) {
    const x = rand() * 512, y = rand() * 512, radius = 10 + rand() * 46;
    const stain = ctx.createRadialGradient(x, y, 0, x, y, radius);
    stain.addColorStop(0, 'rgba(21,24,28,.24)');
    stain.addColorStop(1, 'rgba(21,24,28,0)');
    ctx.fillStyle = stain;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  ctx.strokeStyle = 'rgba(22,23,26,.18)';
  for (let seam = 0; seam < 4; seam++) {
    ctx.beginPath();
    const y = 65 + seam * 128;
    ctx.moveTo(0, y);
    for (let x = 32; x < 512; x += 32) ctx.lineTo(x, y + (rand() - .5) * 4);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  const bumpMap = map.clone();
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.needsUpdate = true;
  return { map, bumpMap, bumpScale: .026, roughness: .95 };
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
  addCurbLeaves(city);
}

function addCurbLeaves(city) {
  const rand = rng(821);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const palette = ['#a47124', '#8d4528', '#be8337', '#775139', '#9f592a', '#57502c'];
  for (let i = 0; i < 125; i++) {
    const angle = rand() * Math.PI * 2, radius = Math.sqrt(rand()) * 56;
    ctx.save();
    ctx.translate(64 + Math.cos(angle) * radius, 64 + Math.sin(angle) * radius);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.globalAlpha = .54 + rand() * .46;
    const length = 2 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(-1, -length * .66, length, 0);
    ctx.quadraticCurveTo(0, length * .72, -length, 0);
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.fill();
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ map, alphaTest: .32, roughness: .97, polygonOffset: true, polygonOffsetFactor: -1 });
  const geometry = new THREE.PlaneGeometry();
  geometry.rotateX(-Math.PI / 2);
  const object = new THREE.Object3D();
  // One batch per road intersection row so distant decals can be culled.
  for (const x of city.roadsX.slice(1, -1)) {
    const placements = [];
    for (const z of city.roadsZ.slice(1, -1)) {
      for (const side of [-1, 1]) {
        for (const run of [12, 18, 29]) {
          placements.push([x + side * (6.7 + rand() * .55), z + side * (run + rand() * 4), 0]);
          if (rand() > .35) placements.push([x - side * (run + rand() * 4), z + side * (6.7 + rand() * .55), Math.PI / 2]);
        }
      }
    }
    const leaves = new THREE.InstancedMesh(geometry, material, placements.length);
    placements.forEach(([px, pz, yaw], i) => {
      object.position.set(px, .029, pz);
      object.rotation.y = yaw + (rand() - .5) * .3;
      object.scale.set(1.15 + rand() * .65, 1, 2.6 + rand() * 2.1);
      object.updateMatrix();
      leaves.setMatrixAt(i, object.matrix);
    });
    leaves.receiveShadow = true;
    leaves.name = 'Curb leaf litter';
    city.group.add(leaves);
  }
}
