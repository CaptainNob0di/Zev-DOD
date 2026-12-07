import { THREE } from '../games/citykit/citykit.js?v=46';

export function createLocationMarkers(scene, locations) {
  const group = new THREE.Group();
  group.name = 'Location markers';
  group.visible = false;
  scene.add(group);
  const textures = new Map();
  const sprites = Array.from({ length: 7 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false }));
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
    const range = Math.min(camera.far - 10, quality < 2 ? 180 : 275);
    const limit = quality < 2 ? 4 : sprites.length;
    const visible = [];
    for (const location of locations) {
      const dx = location.x - camera.position.x, dz = location.z - camera.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > range) continue;
      const y = location.y + Math.min(23, Math.max(0, distance - 42) * .125);
      point.set(location.x, y, location.z).applyMatrix4(viewProjection);
      if (point.z < -1 || point.z > 1 || Math.abs(point.x) > 1.13 || Math.abs(point.y) > 1.13) continue;
      const score = distance + 105 * Math.hypot(point.x, point.y * .6);
      visible.push({ location, distance, y, score, xOnScreen: point.x, yOnScreen: point.y });
    }
    visible.sort((a, b) => a.score - b.score);
    const skyline = visible.find((entry) => entry.distance >= 85 && Math.abs(entry.xOnScreen) < .38);
    const displayed = skyline ? [skyline] : [];
    for (const entry of visible) {
      if (displayed.length === limit) break;
      if (displayed.some((other) => Math.abs(entry.xOnScreen - other.xOnScreen) < .12 &&
        Math.abs(entry.yOnScreen - other.yOnScreen) < .09)) continue;
      displayed.push(entry);
    }

    sprites.forEach((sprite, i) => {
      const entry = displayed[i];
      sprite.visible = Boolean(entry);
      if (!entry) return;
      const { location, distance, y } = entry;
      sprite.name = location.name;
      sprite.position.set(location.x, y, location.z);
      sprite.scale.setScalar(Math.max(2.35, distance * .068));
      // Long-range icons act as skyline waypoints, even when another block is in front.
      sprite.material.depthTest = distance < 85;
      const map = texture(location.icon, location.color);
      if (!sprite.material.map) sprite.material.needsUpdate = true;
      sprite.material.map = map;
      sprite.material.opacity = .65 + .35 * Math.min(1, (range - distance) / 24);
    });
  }

  return { tick, hide };
}
