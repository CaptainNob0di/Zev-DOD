// Short-lived world pickups. Only collected cash/ammo enters the player save.
export function createBodyLoot({ THREE, scene, player, groundAt, canCollect, giveCash, giveAmmo, notify, random = Math.random }) {
  const seen = new WeakSet();
  const drops = [];
  const ttl = 45;
  const limit = 28;
  let models;

  function visuals() {
    return models ||= {
      cash: new THREE.BoxGeometry(.42, .11, .27),
      ammo: new THREE.BoxGeometry(.29, .18, .26),
      band: new THREE.BoxGeometry(.12, .113, .274),
      green: new THREE.MeshBasicMaterial({ color: '#76f0a2' }),
      gold: new THREE.MeshBasicMaterial({ color: '#ffc451' }),
      cream: new THREE.MeshBasicMaterial({ color: '#eef1ca' }),
    };
  }

  function remove(index) {
    scene.remove(drops[index].mesh);
    drops.splice(index, 1);
  }

  function spawn(npc, { cash = 12 + Math.floor(random() * 19), ammo = 3 + Math.floor(random() * 4) } = {}) {
    if (!npc || seen.has(npc) || !Number.isFinite(npc.x) || !Number.isFinite(npc.z) || (!cash && !ammo)) return false;
    seen.add(npc);
    if (drops.length >= limit) remove(0);
    const { x, z } = npc, y = groundAt(x, z);
    const mesh = new THREE.Group();
    mesh.name = 'NPC loot';
    mesh.position.set(x, y + .18, z);
    const v = visuals();
    const bills = new THREE.Group();
    bills.add(new THREE.Mesh(v.cash, v.green), new THREE.Mesh(v.band, v.cream));
    bills.position.x = -.24;
    bills.visible = cash > 0;
    const pack = new THREE.Mesh(v.ammo, v.gold);
    pack.position.x = .24;
    pack.visible = ammo > 0;
    mesh.add(bills, pack);
    scene.add(mesh);
    drops.push({ x, y, z, mesh, bills, pack, cash, ammo, age: 0 });
    return true;
  }

  function tick(dt) {
    const p = player(), ready = canCollect();
    let cash = 0;
    const ammo = new Map();
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.age += dt;
      if (d.age >= ttl) { remove(i); continue; }
      d.mesh.rotation.y += dt * 1.5;
      d.mesh.position.y = d.y + .23 + Math.sin(d.age * 4) * .06;
      if (!ready || d.age < .2 || Math.abs(d.y - p.y) > 1 || Math.hypot(d.x - p.x, d.z - p.z) >= 1.65) continue;
      if (d.cash > 0) { cash += d.cash; d.cash = 0; d.bills.visible = false; }
      if (d.ammo > 0) {
        const result = giveAmmo(d.ammo);
        if (result?.qty > 0) {
          d.ammo -= result.qty;
          ammo.set(result.name, (ammo.get(result.name) || 0) + result.qty);
          d.pack.visible = d.ammo > 0;
        }
      }
      if (!d.cash && !d.ammo) remove(i);
    }
    if (cash) giveCash(cash);
    if (cash || ammo.size) notify(cash, [...ammo]);
  }

  return { spawn, tick };
}
