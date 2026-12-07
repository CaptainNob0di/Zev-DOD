import { THREE } from '../games/citykit/citykit.js?v=46';

export function createLocationMarkers(scene, locations) {
  const group = new THREE.Group();
  group.name = 'Location markers';
  group.visible = false;
  scene.add(group);
  const textures = new Map();
  const sprites = Array.from({ length: 7 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
    sprite.visible = false;
    group.add(sprite);
    return sprite;
  });
  const viewProjection = new THREE.Matrix4(), point = new THREE.Vector3();
  let refresh = 0;

  function texture(icon, color) {
    const key = icon + color;
    if (!textures.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const g = canvas.getContext('2d');
      const halo = g.createRadialGradient(64, 62, 29, 64, 62, 62);
      halo.addColorStop(0, color + 'bd');
      halo.addColorStop(1, color + '00');
      g.fillStyle = halo;
      g.fillRect(0, 0, 128, 128);

      g.beginPath(); g.arc(64, 62, 34, 0, Math.PI * 2);
      g.fillStyle = '#161328'; g.fill();
      g.strokeStyle = color; g.lineWidth = 4; g.stroke();
      g.font = '36px system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffffff'; g.fillText(icon, 64, 63);
      g.beginPath(); g.moveTo(58, 99); g.lineTo(70, 99); g.lineTo(64, 108); g.closePath();
      g.fillStyle = color; g.fill();

      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      textures.set(key, map);
    }
    return textures.get(key);
  }

  function hide() {
    group.visible = false;
    refresh = 0;
  }

  function tick(dt, camera, quality) {
    group.visible = true;
    refresh -= dt;
    if (refresh > 0) return;
    refresh = .12;
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const range = quality < 2 ? 52 : 86, limit = quality < 2 ? 4 : sprites.length;
    const visible = [];
    for (const location of locations) {
      const dx = location.x - camera.position.x, dz = location.z - camera.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > range) continue;
      point.set(location.x, location.y, location.z).applyMatrix4(viewProjection);
      if (point.z < -1 || point.z > 1 || Math.abs(point.x) > 1.13 || Math.abs(point.y) > 1.13) continue;
      visible.push({ location, distance });
    }
    visible.sort((a, b) => a.distance - b.distance);

    sprites.forEach((sprite, i) => {
      const entry = i < limit && visible[i];
      sprite.visible = Boolean(entry);
      if (!entry) return;
      const { location, distance } = entry;
      sprite.name = location.name;
      sprite.position.set(location.x, location.y, location.z);
      sprite.scale.setScalar(2.35 + distance * .033);
      const map = texture(location.icon, location.color);
      if (!sprite.material.map) sprite.material.needsUpdate = true;
      sprite.material.map = map;
      sprite.material.opacity = Math.min(1, (range - distance) / 12);
    });
  }

  return { tick, hide };
}
