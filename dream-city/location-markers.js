import { THREE } from '../games/citykit/citykit.js?v=46';

export function createLocationMarkers(locations) {
  const layer = document.createElement('div');
  layer.id = 'locationMarkers';
  layer.hidden = true;
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const markers = Array.from({ length: 7 }, () => {
    const badge = document.createElement('span');
    badge.className = 'locationMarker';
    badge.hidden = true;
    layer.append(badge);
    return badge;
  });
  const viewProjection = new THREE.Matrix4(), point = new THREE.Vector3();
  let refresh = 0, displayed = [], cameraPosition, cameraMatrix;

  function hide() {
    layer.hidden = true;
    refresh = 0;
  }

  function project(location, distance) {
    const lift = Math.min(24, Math.max(0, distance - 36) * .14);
    const y = location.y + lift;
    if ((location.x - cameraPosition.x) * cameraMatrix[8] + (y - cameraPosition.y) * cameraMatrix[9] +
        (location.z - cameraPosition.z) * cameraMatrix[10] >= 0) return false;
    point.set(location.x, y, location.z).applyMatrix4(viewProjection);
    if (point.z < -1 || Math.abs(point.x) > .97 || point.y < -.97) return false;
    // Keep a nearby overhead location in view when you're directly below it.
    if (point.y > 1.09 && distance > 40) return false;
    point.y = Math.min(point.y, .83);
    return true;
  }

  function tick(dt, camera, quality) {
    layer.hidden = false;
    refresh -= dt;
    camera.updateMatrixWorld();
    cameraPosition = camera.position;
    cameraMatrix = camera.matrixWorld.elements;
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const width = window.innerWidth, height = window.innerHeight;
    const range = quality < 2 ? 180 : Math.min(camera.far - 10, 275);
    const distanceTo = location => Math.hypot(location.x - camera.position.x, location.z - camera.position.z);
    if (refresh <= 0) {
      refresh = .12;
      const limit = quality < 2 ? 4 : markers.length;
      const visible = [];
      for (const location of locations) {
        const distance = distanceTo(location);
        if (distance > range || !project(location, distance)) continue;
        const score = distance + 105 * Math.hypot(point.x, point.y * .6);
        visible.push({ location, distance, score, x: point.x, y: point.y });
      }
      visible.sort((a, b) => a.score - b.score);
      const skyline = visible.find(entry => entry.distance >= 85 && Math.abs(entry.x) < .38);
      displayed = skyline ? [skyline] : [];
      for (const entry of visible) {
        if (displayed.length === limit) break;
        if (displayed.some(other => Math.abs(entry.x - other.x) * width < 102 &&
          Math.abs(entry.y - other.y) * height < 102)) continue;
        displayed.push(entry);
      }
    }

    markers.forEach((badge, i) => {
      const location = displayed[i]?.location;
      const distance = location ? distanceTo(location) : Infinity;
      badge.hidden = distance > range || !project(location, distance);
      if (badge.hidden) return;
      if (badge.dataset.location !== location.name) {
        badge.dataset.location = location.name;
        badge.textContent = location.icon;
        badge.style.setProperty('--marker-tint', location.color);
      }
      // Position the badge in CSS pixels so game resolution and bloom cannot soften the glyph.
      const x = Math.max(23, Math.min(width - 23, Math.round((1 + point.x) * width / 2)));
      const y = Math.max(26, Math.min(height - 26, Math.round((1 - point.y) * height / 2)));
      badge.style.transform = `translate(${x}px, ${y}px)`;
    });
  }

  return { tick, hide };
}
