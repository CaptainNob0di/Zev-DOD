import { THREE, rng } from '../games/citykit/citykit.js?v=23';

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
}
