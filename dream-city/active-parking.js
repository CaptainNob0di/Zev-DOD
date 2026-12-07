// In-world parking visits borrow cars from the existing traffic fleet.
import { THREE, PEOPLE, makePerson, animPerson, textTex, wrapA } from '../games/citykit/citykit.js?v=46';

const SITES = new Map([
  ['1,3', 'Bay Row Parking'],
  ['3,1', 'Market Parking'],
  ['5,5', 'Eastside Parking'],
]);
const LEFT_DOOR = 0;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function parkingLayout(i, j, x0, z0, block, road) {
  const key = i + ',' + j, name = SITES.get(key);
  if (!name) return null;
  const p = (x, z) => ({ x: x0 + x, z: z0 + z });
  const slots = [24, 28, 32, 36].map(x => p(x, 17.5));
  return {
    key, name, x: x0 + block / 2, z: z0 + 21, road,
    entry: { x: x0 + 16, z: road + 3.5 },
    exit: { x: x0 + 52, z: road + 3.5 },
    slots,
    ingress: slot => [{ x: x0 + 16, z: road + 3.5 }, p(20, 1), p(20, 8), { x: slot.x, z: z0 + 12 }, slot],
    egress: slot => [{ x: slot.x, z: z0 + 24 }, p(44, 28), p(47, 24), p(47, 3), { x: x0 + 52, z: road + 3.5 }],
    walk: slot => [{ x: slot.x - 1.6, z: slot.z + .45 }, { x: slot.x - 1.6, z: z0 + 23 }, p(19, 23), p(17, 25)],
  };
}

export function buildParkingLot(city, i, j, x0, z0, block) {
  const lot = parkingLayout(i, j, x0, z0, block, city.roadC(j));
  if (!lot) return null;
  const group = new THREE.Group();
  group.name = lot.name;
  city.group.add(group);
  const dark = new THREE.MeshStandardMaterial({ color: '#282d35', roughness: .93 });
  const walk = new THREE.MeshStandardMaterial({ color: '#8d9aa2', roughness: .83 });
  const white = new THREE.MeshStandardMaterial({ color: '#dce3ea', emissive: '#1e2733', roughness: .8 });
  const gold = new THREE.MeshStandardMaterial({ color: '#ffd05c', emissive: '#44300a', roughness: .84 });
  const steel = new THREE.MeshStandardMaterial({ color: '#455663', roughness: .72, metalness: .25 });
  const plane = (w,d,x,z,mat,y=.267) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w,d), mat);
    o.rotation.x = -Math.PI / 2; o.position.set(x0+x,y,z0+z); o.receiveShadow = true; group.add(o); return o;
  };
  // Asphalt flows across the raised sidewalk at the marked entry and exit.
  plane(36, 37, 33, 21.5, dark);
  plane(6.5, 6.4, 20, 2.4, dark); plane(6.5, 6.4, 47, 2.4, dark);
  plane(4, 14, 16, 24, walk, .28); plane(33, 2.7, 32, 37, walk, .275);
  for (const z of [14.4, 31]) {
    for (let i = 0; i <= 6; i++) plane(.14, 6.2, 22 + i * 4, z + 3.1, white, .28);
    plane(24, .14, 34, z, white, .28); plane(24, .14, 34, z + 6.2, white, .28);
  }
  for (let i = 0; i < 8; i++) plane(.45, 2.4, 18 + i * .82, 23, white, .282);
  const arrow = (x,z,angle) => {
    const shape = new THREE.Shape();
    shape.moveTo(-.22,-1); shape.lineTo(.22,-1); shape.lineTo(.22,.15); shape.lineTo(.55,.15);
    shape.lineTo(0,.95); shape.lineTo(-.55,.15); shape.lineTo(-.22,.15); shape.lineTo(-.22,-1);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), gold);
    m.rotation.set(-Math.PI / 2, 0, angle); m.position.set(x0+x,.28,z0+z); group.add(m);
  };
  arrow(20, 4, Math.PI); arrow(47, 5, 0);
  for (const x of [24, 43]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(.16,3.15,.16), steel);
    post.position.set(x0+x,1.825,z0+3.2); group.add(post);
  }
  for (const [x, label] of [[24, 'P  •  ' + lot.name.toUpperCase()], [43, 'EXIT  →']]) {
    const t = textTex(label, 512, 96, '#263652','#f2f6ff','900 37px Poppins, sans-serif');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.32), new THREE.MeshBasicMaterial({ map: t }));
    sign.rotation.y = Math.PI; sign.position.set(x0+x,2.8,z0+3.1); group.add(sign);
  }
  return lot;
}

function move(entity, target, speed, dt) {
  const d = dist(entity, target), t = Math.min(1, speed * dt / (d || 1));
  const yaw = d > .015 ? Math.atan2(target.x-entity.x,target.z-entity.z) : entity.yaw;
  entity.yaw += wrapA(yaw-entity.yaw) * Math.min(1, dt*5);
  entity.x += (target.x-entity.x) * t; entity.z += (target.z-entity.z) * t;
  return t >= 1 || d < .09;
}

export function createActiveParking({ scene, city, lots, traffic, player, low, held }) {
  const visits = new Map(), nextUse = new Map(), lastCar = new WeakMap();
  let clock = 0, scan = 0;
  function releasePerson(v) {
    if (!v.person) return;
    PEOPLE.delete(v.person.root); scene.remove(v.person.root); v.person = null;
  }
  function setDoor(car, angle) {
    const door = car.cabin?.doors?.[LEFT_DOOR];
    if (door) door.rotation.y = angle;
  }
  function dispose(v) {
    releasePerson(v); setDoor(v.car, 0);
    visits.delete(v.car); nextUse.set(v.lot, clock + 13); lastCar.set(v.car, clock + 58);
  }
  function carPose(v, dt, speed) {
    const c = v.car;
    c.speed = speed;
    c.root.position.set(c.x, city.groundAt(c.x, c.z), c.z);
    c.root.rotation.y = c.yaw;
    c.spin += speed * dt / .38;
    if (speed) c.wheels?.forEach(w => w.children.forEach(m => { m.rotation.x = c.spin; }));
  }
  function spawnPerson(v, at) {
    const n = v.car.trafficSlot || 0;
    const topCol = v.car.crew?.col || ['#414c63','#516352','#764a55','#4f586b'][n % 4];
    const p = makePerson({ body: n % 3 === 0 ? 'female' : 'male', skin: n % 6, hair: n % 3 === 0 ? 'bun' : 'fade', top: 'jacket', topCol, pants:'#212530', shoes:'#eee', cap:false });
    p.root.name = 'Parking Lot Driver';
    scene.add(p.root);
    v.person = p;
    v.ped = { ...at, yaw: -Math.PI / 2 };
  }
  function personPose(v, dt, speed) {
    if (!v.person) return;
    const p = v.person, a = v.ped;
    p.root.visible = Math.hypot(a.x-player.x,a.z-player.z) < 53;
    p.root.position.set(a.x, city.groundAt(a.x,a.z), a.z);
    p.root.rotation.y = a.yaw;
    if (p.root.visible) animPerson(p, speed, dt);
  }
  function canVisit(c, lot) {
    const { entry, exit } = lot;
    if (visits.has(c) || held(c) || (lastCar.get(c) || 0) > clock || c.alongX !== true || c.dir !== 1 ||
        Math.abs(c.lane-entry.z) > .2 || c.x < entry.x-12 || c.x > entry.x-.7 || c.speed < 1.5) return false;
    if (c.corners) {
      const end = c.corners[(c.segment+1) % c.corners.length];
      if (end.x < exit.x+1) return false;
    }
    return true;
  }
  function openVisit(c, lot) {
    const slot = lot.slots[(c.trafficSlot || 0) % lot.slots.length];
    visits.set(c, { car:c, lot, slot, startX:c.x, path:lot.ingress(slot), walking:lot.walk(slot), index:0, phase:'enter', time:0 });
  }
  function advance(v, dt) {
    const { car: c, phase } = v;
    if (phase === 'enter' || phase === 'exit') {
      const target = v.path[v.index], speed = phase === 'enter' ? 4.8 : 5.4;
      // Pause the maneuver if the player is directly in its short projected path.
      const distance = dist(c,target), next = Math.min(1, (speed*dt+1.8)/(distance||1));
      const ahead = { x:c.x+(target.x-c.x)*next, z:c.z+(target.z-c.z)*next };
      const exitBlocked = phase === 'exit' && v.index === v.path.length-1 && dist(c,target) < 6 &&
        traffic.some(other => other !== c && !visits.has(other) && other.alongX &&
          Math.abs(other.lane-target.z) < 1.1 && Math.abs(other.x-target.x) < 7);
      if (exitBlocked || dist(ahead,player) < (player.car ? 2.7 : 1.1)) { carPose(v,dt,0); return; }
      const reached = move(c,target,speed,dt);
      carPose(v,dt,speed);
      if (!reached || ++v.index < v.path.length) return;
      if (phase === 'exit') {
        c.yaw = Math.PI/2; c.s = v.lot.exit.x; c.speed = 5.4;
        if (c.corners) c.offset += v.lot.exit.x-v.startX;
        c.root.rotation.y = c.yaw; dispose(v); return;
      }
      c.yaw = 0; carPose(v,dt,0);
      v.phase = 'out'; v.time = 0;
    } else if (phase === 'out') {
      v.time += dt; setDoor(c, Math.sin(Math.min(1,v.time/.65)*Math.PI)*.85);
      if (!v.person && v.time >= .26) spawnPerson(v,v.walking[0]);
      personPose(v,dt,0);
      if (v.time >= .65) { setDoor(c,0); v.phase='walk'; v.index=1; }
    } else if (phase === 'walk' || phase === 'back') {
      const speed = 1.6, target = v.walking[v.index];
      const reached = move(v.ped,target,speed,dt); personPose(v,dt,speed);
      if (!reached) return;
      if (phase === 'walk' && ++v.index >= v.walking.length) { v.phase='visit'; v.time=0; }
      else if (phase === 'back' && --v.index < 0) { v.phase='in'; v.time=0; }
    } else if (phase === 'visit') {
      personPose(v, dt, 0);
      if ((v.time += dt) >= 4.2) { v.phase='back'; v.index=v.walking.length-2; }
    } else if (phase === 'in') {
      v.time += dt; setDoor(c,Math.sin(Math.min(1,v.time/.65)*Math.PI)*.85);
      personPose(v,dt,0);
      if (v.time >= .35) releasePerson(v);
      if (v.time >= .65) { setDoor(c,0); v.phase='exit'; v.path=v.lot.egress(v.slot); v.index=0; }
    }
  }
  const canTake = c => ['walk','visit','back'].includes(visits.get(c)?.phase);
  return {
    lots,
    get visits() { return [...visits.values()]; },
    owns: c => visits.has(c),
    canTake,
    take(c) {
      if (!canTake(c)) return false;
      dispose(visits.get(c)); return true;
    },
    tick(dt) {
      clock += dt;
      for (const v of visits.values()) {
        if (!traffic.includes(v.car)) { dispose(v); continue; }
        advance(v,dt);
      }
      if ((scan -= dt) > 0) return;
      scan = .24;
      const cap = low() ? 1 : 2;
      if (visits.size >= cap) return;
      const near = [...lots].sort((a,b) => dist(a,player)-dist(b,player));
      for (const lot of near) {
        if (dist(lot,player) > (low() ? 68 : 105) || (nextUse.get(lot)||0) > clock || [...visits.values()].some(v=>v.lot===lot)) continue;
        const c = traffic.find(c => canVisit(c,lot));
        if (c) { openVisit(c,lot); if (visits.size >= cap) break; }
      }
    },
  };
}
