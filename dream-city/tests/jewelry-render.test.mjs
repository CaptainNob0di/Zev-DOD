// Rebuilding the same gear for previews and lobby players must not allocate more GPU buffers.
import assert from 'node:assert/strict';
import test from 'node:test';
import { THREE } from '../../games/citykit/citykit.js?v=46';
import { addPlayerJewelry, JEWELRY } from '../player-jewelry.js';

const actor = () => {
  const root = new THREE.Group(), hips = new THREE.Group(), head = new THREE.Group();
  const arms = [{ fore: new THREE.Group() }, { fore: new THREE.Group() }];
  root.add(hips, head, ...arms.map(a => a.fore));
  return { root, hips, head, arms };
};
const accessories = id => {
  const p = addPlayerJewelry(actor(), JEWELRY.find(it => it.id === id).set);
  const meshes = [];
  p.root.traverse(o => { if (o.isMesh) meshes.push(o); });
  return meshes;
};

test('every catalog piece reuses geometry and material across preview and multiplayer rebuilds', () => {
  for (const { id } of JEWELRY) {
    const first = accessories(id), second = accessories(id);
    assert.ok(first.length > 0, id);
    assert.equal(first.length, second.length, id);
    first.forEach((mesh, i) => {
      assert.notEqual(mesh, second[i], id);
      assert.equal(mesh.geometry.id, second[i].geometry.id, id + ' geometry cache');
      assert.equal(mesh.material.id, second[i].material.id, id + ' material cache');
    });
  }
});
