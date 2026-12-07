import { THREE } from '../games/citykit/citykit.js?v=46';

// Let the renderer cull rows of crops and markings in local chunks. A single
// instanced mesh spanning town submits every instance, even from the city center.
export function tileScenery(group, size = 96) {
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  for (const source of [...group.children]) {
    if (!source.isInstancedMesh || source.count < 250 || source.morphTexture) continue;
    const cells = new Map();
    for (let i = 0; i < source.count; i++) {
      source.getMatrixAt(i, matrix);
      const e = matrix.elements;
      const key = Math.floor(e[12] / size) + ',' + Math.floor(e[14] / size);
      const list = cells.get(key);
      if (list) list.push(i);
      else cells.set(key, [i]);
    }
    if (cells.size <= 1) continue;
    const tiles = new THREE.Group();
    tiles.name = source.name || 'Tiled city scenery';
    tiles.position.copy(source.position);
    tiles.quaternion.copy(source.quaternion);
    tiles.scale.copy(source.scale);
    tiles.visible = source.visible;
    for (const ids of cells.values()) {
      const mesh = new THREE.InstancedMesh(source.geometry, source.material, ids.length);
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      mesh.renderOrder = source.renderOrder;
      mesh.layers.mask = source.layers.mask;
      for (let i = 0; i < ids.length; i++) {
        source.getMatrixAt(ids[i], matrix);
        mesh.setMatrixAt(i, matrix);
        if (source.instanceColor) {
          source.getColorAt(ids[i], tint);
          mesh.setColorAt(i, tint);
        }
      }
      mesh.computeBoundingSphere();
      tiles.add(mesh);
    }
    group.remove(source);
    source.dispose(); // geometry and materials remain shared by the replacement tiles
    group.add(tiles);
  }
}
