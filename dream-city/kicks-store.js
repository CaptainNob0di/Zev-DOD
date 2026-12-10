import { THREE, mergeStatic, textTex, animPerson } from '../games/citykit/citykit.js?v=46';

const X = 354, Z = 17, RETAIL = .25, BASEMENT = -3.6, HALF_W = 8.4, HALF_D = 8.9;
const DOOR_X = X - 3.6, FRONT = Z + HALF_D, WIDTH = 2.6;
const LIFT = { x: X + 5.5, z: Z - 5.9 };
const COUNTER = { x: X - 1.6, z: Z - 2.05 };
const REGISTER = { x: COUNTER.x, z: COUNTER.z - 1.4 };
const RECEIVING = { x: X + 5.65, z: Z + 2.35 };
const STATIONS = [
  { x: X - 5.6, z: Z + 4.45, name: 'CUT UPPERS', duration: 2.0 },
  { x: X - .8, z: Z + 4.45, name: 'STITCH UPPERS', duration: 2.4 },
  { x: X + 4.05, z: Z + 4.45, name: 'PRESS SOLES & BOX', duration: 2.5 },
];
export const KICKS_ADDRESS = Object.freeze({ x: DOOR_X, z: FRONT + 2.8, y: 6.4, name: 'Knockoff Kicks', icon: '👟', color: '#22e6ff' });
export const KICKS_BASEMENT_Y = BASEMENT;

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(.5, .5, 1, 12);
const OVAL = new THREE.SphereGeometry(.5, 12, 8);
const colors = ['#ddebe1', '#14ad9e', '#e59c4d', '#c47492', '#6567a3', '#c55847'];
const material = (color, emissive = .14, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .73, emissive: color, emissiveIntensity: emissive, ...extra });
const carryColors = [material('#296d66', .22), material('#e0ca87', .28)];
const position = (x, z, y = RETAIL) => ({ x, y, z });
const near = (p, a, range) => Math.hypot(p.x - a.x, p.z - a.z) < range;
const inside = (p) => Math.abs(p.x - X) < HALF_W - .18 && Math.abs(p.z - Z) < HALF_D - .12;
export const insideKicksBasement = (p) => p.y < -1 && inside(p);
const smooth = (t) => t * t * (3 - 2 * t);

function box(root, mat, x, y, z, w, h, d, geometry = BOX) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}
function label(root, title, x, y, z, w, fg = '#eef7e9', bg = '#1b3036', yaw = 0) {
  const font = `800 ${Math.min(61, Math.floor(855 / title.length))}px sans-serif`;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .23), new THREE.MeshBasicMaterial({ map: textTex(title, 512, 118, bg, fg, font) }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  root.add(mesh);
}
function tileMap(palette, brickwork = false) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d'), width = 32, height = brickwork ? 16 : 32;
  g.fillStyle = brickwork ? '#b4a696' : '#364344'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += height) for (let x = -width; x < 128; x += width) {
    const left = x + (brickwork && (y / height) % 2 ? width / 2 : 0);
    g.fillStyle = palette[Math.abs(x / width * 5 + y / height * 7) % palette.length];
    g.fillRect(left + 1, y + 1, width - 2, height - 2);
  }
  let seed = 304;
  for (let i = 0; i < 430; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    g.fillStyle = i % 2 ? '#ffffff18' : '#241b1918';
    g.fillRect((seed >>> 16) % 128, seed % 128, i % 3 + 1, 1);
  }
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(brickwork ? 4 : 5, brickwork ? 1 : 5);
  return tex;
}
function shoe(root, tone, x, y, z, scale, rotation) {
  const p = new THREE.Group();
  p.position.set(x, y, z); p.rotation.y = rotation; p.scale.setScalar(scale);
  const sole = material('#e8e5dc', .16), upper = material(tone, .18), shadow = material('#222729', .1);
  box(p, sole, 0, .057, 0, .27, .104, .61, OVAL);
  box(p, shadow, 0, .022, .01, .26, .045, .60, OVAL);
  box(p, upper, 0, .132, .027, .241, .182, .54, OVAL);
  box(p, upper, 0, .181, -.143, .211, .212, .24, OVAL);
  box(p, shadow, 0, .281, -.157, .119, .026, .11, OVAL);
  for (let i = 0; i < 3; i++) box(p, sole, 0, .214 - i * .012, -.04 + i * .044, .105, .012, .013);
  root.add(p);
}

function furnishings(scene, city) {
  const exterior = new THREE.Group(), retail = new THREE.Group(), basement = new THREE.Group();
  exterior.name = 'Knockoff Kicks storefront'; retail.name = 'Kicks retail and receiving'; basement.name = 'Kicks basement workshop';
  const annex = new THREE.Group(); scene.add(exterior, retail, basement, annex);
  const trim = material('#25373b', .13), white = material('#c4c9b9', .32);
  const brick = material('#b59c90', .10, { map: tileMap(['#845c51', '#956a5b', '#765850', '#8e655b'], true) });
  const wood = material('#9b704b', .22), black = material('#252b31', .22), teal = material('#247d74', .31);
  const yellow = material('#e3bb62', .46), steel = material('#66757c', .29), kraft = material('#b58a5b', .19);
  const lit = material('#f3e4be', 1.38), wall = material('#536666', .36);
  const glass = material('#adcfcd', .11, { transparent: true, opacity: .31, depthWrite: false, metalness: .15, roughness: .15 });
  function solid(x, z, w, d, h, minY, tag = 'kicks') {
    const s = city.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h, tag);
    s.minY = minY;
    return s;
  }
  const prop = (root, mat, x, y, z, w, h, d, floor) => {
    box(root, mat, x, y, z, w, h, d);
    solid(x, z, w, d, y + h / 2, floor);
  };
  // The street apron connects the shop doors to the Sports Park access road.
  box(exterior, material('#747873'), X, .19, FRONT + 4.25, 16.6, .09, 8.5);
  box(exterior, trim, X, 4.38, Z, 17.1, .44, 18.0);
  box(exterior, brick, X, 4.65, Z, 16.57, .22, 17.6);
  for (const s of [-1, 1]) prop(exterior, brick, X + s * HALF_W, 2.31, Z, .32, 4.12, 18, RETAIL);
  prop(exterior, brick, X, 2.31, Z - HALF_D, 16.8, 4.12, .32, RETAIL);
  const frontSections = [[X - HALF_W, DOOR_X - WIDTH / 2], [DOOR_X + WIDTH / 2, X + HALF_W]];
  for (const [a, b] of frontSections) {
    const x = (a + b) / 2, w = b - a;
    box(exterior, brick, x, .58, FRONT, w, .67, .34);
    box(exterior, glass, x, 1.98, FRONT, w, 2.17, .08);
    box(exterior, trim, x, 3.38, FRONT, w, .63, .37);
    solid(x, FRONT, w, .30, 4.3, RETAIL);
    for (let p = a; p < b; p += 2.05) box(exterior, trim, p, 1.95, FRONT, .10, 2.63, .14);
  }
  box(exterior, brick, X, 3.93, FRONT, 16.8, .68, .37);
  box(exterior, teal, X + .35, 3.54, FRONT + .67, 16.25, .15, 1.75);
  box(exterior, yellow, X + .35, 3.52, FRONT + 1.55, 16.25, .23, .09);
  box(exterior, trim, X + 1.45, 4.14, FRONT + .26, 10.8, .94, .31);
  label(exterior, 'KNOCKOFF KICKS', X + 1.45, 4.13, FRONT + .43, 7.8, '#ffe08a', '#25373b');
  label(exterior, 'CUT · STITCH · SOLE', X + .35, 3.29, FRONT + .23, 4.15, '#e0eddf');
  for (const x of [X - 6.5, X + 6.5]) box(exterior, lit, x, 3.43, FRONT + .95, .57, .06, .28);
  const doorHinge = new THREE.Group(); doorHinge.position.set(DOOR_X - WIDTH / 2, RETAIL, FRONT); annex.add(doorHinge);
  box(doorHinge, glass, WIDTH / 2, 1.29, 0, WIDTH, 2.58, .085);
  for (const side of [.06, WIDTH - .06]) box(doorHinge, trim, side, 1.29, 0, .12, 2.58, .14);
  for (const y of [.08, 2.52]) box(doorHinge, trim, WIDTH / 2, y, 0, WIDTH, .13, .14);
  box(doorHinge, yellow, WIDTH - .30, 1.22, .1, .1, .47, .16);
  const frontBlock = solid(DOOR_X, FRONT, WIDTH, .33, 2.85, RETAIL, 'kicks-door');
  box(exterior, trim, DOOR_X + WIDTH / 2, 1.49, FRONT, .12, 2.78, .29);

  // Retail floor, display islands, shop counter and a receiving desk with physical shelves.
  const terrazzo = tileMap(['#6d7774', '#838c86', '#717c78', '#677675']);
  box(retail, material('#c4cbc5', .32, { map: terrazzo, emissiveMap: terrazzo }), X, .226, Z, 16.57, .048, 17.57);
  for (const x of [X - 5.3, X - 1.7, X + 1.9, X + 5.5]) {
    box(retail, steel, x, .255, Z, .025, .007, 17.3);
    box(retail, lit, x, 3.92, Z, .16, .043, 13.2);
  }
  const stocked = new THREE.Group(); retail.add(stocked);
  for (const side of [-1, 1]) {
    const x = X + side * 7.25;
    prop(retail, teal, x, .73, Z + 3.7, 1.40, .96, 4.45, RETAIL);
    box(retail, white, x, 1.24, Z + 3.7, 1.60, .09, 4.56);
    for (let i = 0; i < 4; i++) shoe(stocked, colors[(i + (side === -1 ? 0 : 2)) % colors.length], x, 1.30, Z + 2.25 + i * .9, 1.3, side * Math.PI / 2);
  }
  for (const x of [X - 5.2, X - 2.9]) {
    prop(retail, wood, x, 1.0, Z - 7.85, 2.0, 1.50, .52, RETAIL);
    for (let i = 0; i < 3; i++) for (const off of [-.43, .43]) {
      box(stocked, material(colors[(i + (off > 0 ? 3 : 0)) % colors.length]), x + off, .64 + i * .4, Z - 7.51, .69, .22, .43);
    }
  }
  prop(retail, teal, COUNTER.x, .79, COUNTER.z, 4.4, 1.08, .88, RETAIL);
  box(retail, wood, COUNTER.x, 1.37, COUNTER.z, 4.62, .12, 1.08);
  box(retail, black, COUNTER.x, 1.56, COUNTER.z + .08, .62, .19, .36);
  box(retail, yellow, COUNTER.x, 1.71, COUNTER.z - .04, .44, .16, .09);
  box(retail, lit, COUNTER.x, .87, COUNTER.z + .45, 3.59, .045, .01);
  label(retail, 'CHECKOUT', COUNTER.x, 2.55, COUNTER.z + .09, 2.45);
  prop(retail, wood, RECEIVING.x + .71, .76, RECEIVING.z - .51, .72, 1.05, 1.4, RETAIL);
  label(retail, 'RECEIVING', RECEIVING.x + .14, 2.38, RECEIVING.z - .88, 2.78);
  const shipment = new THREE.Group(); retail.add(shipment);
  for (const [x, y, z, w] of [[0, .51, -.6, .70], [.68, .54, -.6, .6], [.2, .94, -.6, .56]]) {
    box(shipment, kraft, RECEIVING.x + x, y, RECEIVING.z + z - .58, w, .42, .61);
    box(shipment, white, RECEIVING.x + x, y + .217, RECEIVING.z + z - .58, w, .012, .085);
  }

  // Separate collision heights let players work below the street without hitting upstairs furniture.
  const B = BASEMENT;
  const concrete = tileMap(['#4e5e61', '#58656a', '#48595f', '#526060']);
  box(basement, material('#b0bbb9', .46, { map: concrete, emissiveMap: concrete }), X, B - .057, Z, 16.85, .11, 17.84);
  box(basement, material('#586363', .36), X, -.14, Z, 16.80, .15, 17.8);
  for (const s of [-1, 1]) {
    prop(basement, wall, X + s * HALF_W, B + 1.75, Z, .28, 3.5, 17.8, B);
    prop(basement, wall, X, B + 1.75, Z + s * HALF_D, 16.8, 3.5, .28, B);
    box(basement, yellow, X, B + 1.18, Z + s * (HALF_D - .15), 16.65, .16, .027);
  }
  for (const x of [X - 5.4, X, X + 5.4]) box(basement, lit, x, B + 3.34, Z, .14, .065, 14.7);
  for (const [i, s] of STATIONS.entries()) {
    const z = s.z + 1.00;
    prop(basement, steel, s.x, B + .50, z, 2.26, 1.0, .84, B);
    box(basement, wood, s.x, B + 1.045, z, 2.35, .09, .98);
    label(basement, `${i + 1}  ${s.name}`, s.x, B + 2.26, z + .05, 3.43, '#ffdc8d', '#25373b', Math.PI);
    if (i === 0) {
      box(basement, teal, s.x, B + 1.11, z, .94, .026, .63);
      for (const d of [-.48, -.19, .23]) box(basement, kraft, s.x + d, B + 1.15, z - .05, .31, .07, .43).rotation.y = d;
    } else if (i === 1) {
      for (const [x, y, w, h] of [[-.27, 1.36, .21, .55], [.17, 1.59, .96, .18], [.57, 1.36, .16, .43]])
        box(basement, white, s.x + x, B + y, z, w, h, .33);
      box(basement, yellow, s.x + .03, B + 1.80, z, .11, .22, .11, CYL);
    } else {
      box(basement, black, s.x, B + 1.22, z, .92, .23, .64);
      box(basement, yellow, s.x, B + 1.64, z + .08, 1.23, .47, .47);
      for (const d of [-.53, .53]) box(basement, steel, s.x + d, B + 1.35, z, .07, .61, .08);
    }
  }
  for (const side of [-1, 1]) {
    const x = X + side * 6.1;
    prop(basement, steel, x, B + .95, Z - 4.75, .78, 1.9, 3.5, B);
    for (let tier = 0; tier < 3; tier++) for (let i = 0; i < 3; i++) {
      box(basement, tier === 1 ? white : kraft, x, B + .48 + tier * .49, Z - 5.9 + i * 1.06, .60, .31, .69);
    }
  }
  for (const floor of [RETAIL, B]) {
    const root = floor === B ? basement : retail;
    for (const dx of [-1.25, 1.25]) box(root, trim, LIFT.x + dx, floor + 1.45, LIFT.z - .26, .20, 2.88, 1.12);
    box(root, steel, LIFT.x, floor + 2.82, LIFT.z + .32, 2.72, .24, .34);
    label(root, floor === B ? 'SALES FLOOR ↑' : 'WORKSHOP ↓', LIFT.x, floor + 2.83, LIFT.z + .51, 2.2, '#ffe19b');
  }
  const liftFloor = box(annex, steel, LIFT.x, RETAIL - .08, LIFT.z, 2.45, .13, 1.65);
  const liftGate = new THREE.Group(); annex.add(liftGate);
  const doors = [-1, 1].map(side => box(liftGate, steel, LIFT.x + side * .62, RETAIL + 1.26, LIFT.z + .87, 1.21, 2.53, .08));
  retail.remove(stocked, shipment);
  for (const root of [exterior, retail, basement, stocked, shipment]) { mergeStatic(root, 30, { bake: true }); root.matrixAutoUpdate = false; }
  retail.add(stocked, shipment);
  return { exterior, retail, basement, annex, doorHinge, frontBlock, liftFloor, doors, stocked, shipment };
}

export function createKicksStore({ scene, city, player, camera, business, isOpen, makePerson, crewColor, toast, beep, paintCash, canUse, moved }) {
  const view = furnishings(scene, city);
  const actors = [];
  let cashier = null, team = [], ride = null, work = null;
  let opening = 0, requested = 0, requestDoor = 0, buyerDelay = 2.5, saleDelay = 0, serial = 0;
  const onLowerFloor = () => insideKicksBasement(player);
  const floorAt = (p) => inside(p) ? (ride && p === player ? player.y : p.y < -1 ? BASEMENT : RETAIL) : null;
  const actor = (i, top, job) => {
    const p = makePerson({ skin: i % 6, hair: ['fade', 'bun', 'twists', 'ponytail'][i % 4], body: i % 2 ? 'female' : 'male',
      top: 'jacket', topCol: top, topCol2: '#dad8bf', pants: '#252c34', shoes: '#e5dfce' });
    p.root.name = job; view.annex.add(p.root); return p;
  };
  function report(action, sound = 710) {
    const r = action();
    toast(r.message, 2450);
    if (r.ok) { paintCash(); beep(sound); }
    return r.ok;
  }
  function moveBuyer(q, dt, x, z) {
    const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz);
    if (d < .12) return true;
    const f = Math.min(1, 2.8 * dt / d);
    q.x += dx * f; q.z += dz * f; q.yaw = Math.atan2(dx, dz); q.speed = 2.8;
    return false;
  }
  function readyBuyer() { return actors.find(q => q.mode === 'desk' && q.ready); }
  function checkout(q, staffed) {
    const result = business.checkout(q.pairs, staffed);
    if (!result.ok) { if (!staffed) toast(result.message); return false; }
    q.mode = 'leave'; q.leg = 0; q.ready = false; q.paid = true;
    paintCash();
    if (!staffed || near(player, REGISTER, 11)) { beep(965); toast(result.message, 2200); }
    return true;
  }
  function buyers(dt, open, data, nearby) {
    if (!open) for (const q of actors) if (q.mode !== 'leave') { q.mode = 'leave'; q.leg = 0; }
    if (open && data.stock > 0) {
      buyerDelay -= dt;
      if (buyerDelay <= 0 && actors.length < 3) {
        const id = serial++;
        actors.push({ id, x: DOOR_X - 2 + id % 3, z: FRONT + 5.8, yaw: Math.PI, speed: 0, mode: 'arrive', leg: 0, pairs: id % 3 === 2 ? 2 : 1 });
        buyerDelay = 6.5;
      }
    }
    const line = actors.filter(q => q.mode === 'desk');
    for (let i = actors.length - 1; i >= 0; i--) {
      const q = actors[i]; q.speed = 0;
      if (Math.abs(q.x - DOOR_X) < 1.5 && Math.abs(q.z - FRONT) < 1.9) requestDoor = Math.max(requestDoor, 1.15);
      if (q.mode === 'arrive') {
        const route = [[DOOR_X, FRONT + .46], [DOOR_X, FRONT - 2.3], [COUNTER.x, COUNTER.z + 4.0]];
        if (moveBuyer(q, dt, ...route[q.leg]) && ++q.leg === route.length) { q.mode = 'desk'; q.ready = false; }
      } else if (q.mode === 'desk') {
        const place = line.indexOf(q);
        q.ready = place === 0 && moveBuyer(q, dt, COUNTER.x, COUNTER.z + 1.26);
        if (place > 0) moveBuyer(q, dt, COUNTER.x, COUNTER.z + 1.26 + place * 1.20);
        if (q.ready) q.yaw = Math.PI;
      } else {
        const route = q.z > FRONT + .4 && q.leg === 0 ? [[DOOR_X - 4.8, FRONT + 6.3]] :
          [[DOOR_X, FRONT - 2.3], [DOOR_X, FRONT + 1.1], [DOOR_X - 4.8, FRONT + 6.3]];
        if (moveBuyer(q, dt, ...route[q.leg]) && ++q.leg === route.length) {
          if (q.p) view.annex.remove(q.p.root);
          actors.splice(i, 1); continue;
        }
      }
      if (nearby && !q.p) q.p = actor(q.id + 8, colors[q.id % colors.length], 'Kicks customer');
      if (!q.p) continue;
      q.p.root.visible = nearby && !onLowerFloor();
      if (q.p.root.visible) {
        q.p.root.position.set(q.x, RETAIL, q.z); q.p.root.rotation.y = q.yaw;
        animPerson(q.p, q.speed, dt);
        if (q.paid) {
          const { up, fore, hand } = q.p.arms[0];
          if (!q.package) {
            q.package = box(hand, carryColors[0], .08, -.17, .04, .24, .35, .17);
            box(q.package, carryColors[1], 0, .24, .51, .78, .08, .05);
          }
          up.rotation.x = -.27; fore.rotation.x = -.52;
        }
      }
    }
    saleDelay = Math.max(0, saleDelay - dt);
    const buyer = readyBuyer();
    if (open && data.cashier && data.stock > 0 && buyer && saleDelay === 0 && checkout(buyer, true)) saleDelay = 2.65;
  }
  function staff(dt, open, data, nearby) {
    if (nearby && data?.cashier && !cashier) cashier = actor(5, crewColor(), 'Kicks crew cashier');
    if (cashier) {
      cashier.root.visible = !!(nearby && open && data?.cashier && !onLowerFloor());
      if (cashier.root.visible) {
        cashier.root.position.set(REGISTER.x, RETAIL, REGISTER.z - .12);
        animPerson(cashier, 0, dt);
        if (saleDelay > 1.9) cashier.arms[0].up.rotation.x = -.85;
      }
    }
    if (nearby && data?.team && onLowerFloor() && !team.length) team = STATIONS.map((_, i) => actor(i + 1, '#337f79', 'Kicks workshop maker'));
    team.forEach((p, i) => {
      p.root.visible = !!(nearby && open && data?.active && onLowerFloor());
      if (!p.root.visible) return;
      p.root.position.set(STATIONS[i].x + .37, BASEMENT, STATIONS[i].z - .56);
      animPerson(p, 0, dt);
      if (data.teamMs) {
        p.arms[0].up.rotation.x = -.72 + Math.sin(data.teamMs * .013 + i) * .18;
        p.arms[1].up.rotation.x = -.84 + Math.cos(data.teamMs * .013 + i) * .18;
      }
    });
  }
  function elevator(dt) {
    if (ride && canUse()) {
      ride.t = Math.min(1, ride.t + dt / 1.85);
      const t = Math.max(0, Math.min(1, (ride.t - .20) / .60));
      player.y = ride.from + (ride.to - ride.from) * smooth(t);
      player.vy = 0; player.ground = true;
      if (ride.t === 1) { ride = null; moved(); }
    } else if (ride) { ride = null; }
    const y = ride ? player.y : onLowerFloor() ? BASEMENT : RETAIL;
    const gate = ride ? Math.min(1, ride.t * 6, (1 - ride.t) * 6) : 0;
    view.liftFloor.position.y = y - .08;
    view.doors.forEach((door, i) => { door.position.y = y + 1.27; door.position.x = LIFT.x + (i ? 1 : -1) * (.63 + .91 * (1 - gate)); });
  }
  function useLift() {
    if (ride) return;
    ride = { from: onLowerFloor() ? BASEMENT : RETAIL, to: onLowerFloor() ? RETAIL : BASEMENT, t: 0 };
    Object.assign(player, { x: LIFT.x, y: ride.from, z: LIFT.z, vx: 0, vy: 0, vz: 0 });
    moved(); beep(584);
  }
  function tick(dt) {
    const open = isOpen(), data = business.status(), close = near(player, KICKS_ADDRESS, 43);
    view.exterior.visible = camera.position.x + camera.far > X - 11;
    view.annex.visible = close;
    view.retail.visible = view.exterior.visible && !onLowerFloor();
    view.basement.visible = close && (onLowerFloor() || !!ride);
    view.stocked.visible = !!data?.stock;
    view.shipment.visible = !!data?.pending && !data.deliveryMs;
    requestDoor = Math.max(0, requestDoor - dt);
    requested = Math.max(0, requested - dt);
    const inDoor = (open || inside(player)) && Math.abs(player.x - DOOR_X) < WIDTH / 2 + .38 && Math.abs(player.z - FRONT) < .65 && player.y > -1;
    const want = (requested > 0 || requestDoor > 0 || inDoor) ? 1.55 : 0;
    opening += (want - opening) * Math.min(1, dt * 10);
    view.doorHinge.rotation.y = opening;
    view.frontBlock.disabled = opening > .80;
    buyers(dt, open, data, close);
    staff(dt, open, data, close);
    elevator(dt);
    if (work) {
      if (!open || !canUse() || !onLowerFloor() || !near(player, STATIONS[work.stage], 1.75)) work = null;
      else if ((work.left -= dt) <= 0) {
        const stage = work.stage; work = null;
        report(() => business.finishStage(stage), 810);
      }
    }
  }
  function target() {
    if (!canUse() || ride) return null;
    const p = player;
    if (p.y > -1 && near(p, { x: DOOR_X, z: FRONT }, 1.85)) return {
      name: 'KICKS ENTRANCE', use() {
        if (!isOpen() && !inside(p)) { toast('Knockoff Kicks is closed. Check Phone → Kicks.'); return; }
        requested = 5.0;
      },
    };
    if (!inside(p)) return null;
    if (near(p, LIFT, 1.87)) return { name: onLowerFloor() ? 'LIFT TO SALES FLOOR' : 'LIFT TO WORKSHOP', use: useLift };
    if (onLowerFloor()) {
      const stage = STATIONS.findIndex(s => near(p, s, 1.45));
      if (stage < 0) return null;
      const station = STATIONS[stage];
      return { name: work?.stage === stage ? `${station.name} · ${Math.ceil(work.left)}s` : station.name, use() {
        if (work) return;
        const r = business.beginStage(stage);
        if (!r.ok) { toast(r.message); return; }
        work = { stage, left: station.duration }; beep(520);
      } };
    }
    if (near(p, RECEIVING, 1.30)) return { name: 'RECEIVING DESK', use: () => report(business.receive) };
    if (near(p, REGISTER, 1.23)) return { name: 'CHECK OUT CUSTOMER', use() {
      if (!isOpen()) { toast('The shop is closed.'); return; }
      if (business.status()?.cashier) { toast('Your crew is running checkout. Recall the cashier from Phone → Ops to take over.'); return; }
      const buyer = readyBuyer();
      if (buyer) checkout(buyer, false);
      else toast(business.status()?.stock ? 'Wait for the next customer at the register.' : 'The shelves are empty. Make shoes downstairs.');
    } };
    return null;
  }
  return { tick, target, floorAt, inside, get moving() { return !!ride; }, get working() { return !!work; }, get buyers() { return actors; },
    view, points: { door: position(DOOR_X, FRONT), register: REGISTER, lift: LIFT, receiving: RECEIVING, stages: STATIONS } };
}
