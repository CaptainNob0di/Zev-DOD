import { THREE, REFL, CAR_MODELS as BASE_MODELS, makeCar as baseCar, mergeStatic, clamp, lerp } from '../games/citykit/citykit.js?v=46';

export const CAR_MODELS = {
  ...Object.fromEntries(Object.entries(BASE_MODELS).filter(([, model]) => !model.kind)),
  luxury: { name: 'Monarch Executive', price: 7200, len: 5.12, wid: 1.96, hgt: 1.51, speed: 35, accel: 13, grip: 2.8, col: '#273c55' },
  pickup: { name: 'Prairie 4×4', price: 5600, len: 5.55, wid: 2.11, hgt: 1.94, speed: 32, accel: 12, grip: 2.6, col: '#7c3b29' },
  ...Object.fromEntries(Object.entries(BASE_MODELS).filter(([, model]) => model.kind)),
};
const VEHICLE_SCALE = 1.08;
export const STREET_MODELS = Object.keys(CAR_MODELS).filter(id => !CAR_MODELS[id].kind);
const SHAPES = {
  // Belt, front/rear roof edge, rear glass foot, hood height, tail height, wheel radius.
  hatch: [.91, .29, -.58, -.94, .74, .87, .33],
  sedan: [.88, .18, -.50, -.84, .72, .76, .35],
  muscle: [.90, .19, -.46, -.78, .81, .77, .37],
  suv: [1.10, .50, -1.03, -1.33, 1.01, 1.02, .40],
  sport: [.72, .23, -.39, -.87, .53, .63, .35],
  luxury: [.93, .29, -.68, -1.22, .81, .80, .36],
  pickup: [1.14, .83, -.41, -.52, 1.04, 1.02, .43],
};
const box = new THREE.BoxGeometry();
const material = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: .65, ...opts });
const trim = material('#151820');
const alloy = REFL.add(material('#d4d9e0', { metalness: 1, roughness: .14 }), 1.6);
const glass = REFL.add(new THREE.MeshPhysicalMaterial({ color: '#6f8aa3', metalness: .2, roughness: .03, clearcoat: 1, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), 1.8);
const lamps = REFL.add(new THREE.MeshPhysicalMaterial({ color: '#ebf9ff', emissive: '#bedfff', emissiveIntensity: 1.3, roughness: .05, clearcoat: 1 }), 1.2);
const display = material('#254c69', { emissive: '#52b9ff', emissiveIntensity: .65 });
const leather = material('#1e2831');
const tanLeather = material('#96704d');
const tread = material('#191b20', { roughness: .96 });
const steeringRim = new THREE.TorusGeometry(.16, .021, 8, 24);
const scratchMaterial = material('#a3a1a0', { metalness: .65 });
const vinyl = material('#151f2b', { roughness: .35 });

function part(group, mat, w, h, d, x, y, z, casts = true) {
  const m = new THREE.Mesh(box, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = casts;
  group.add(m);
  return m;
}

function surface(group, mat, vertices) {
  const positions = [];
  for (let i = 1; i + 1 < vertices.length; i++) positions.push(...vertices[0], ...vertices[i], ...vertices[i + 1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = !mat.transparent;
  group.add(mesh);
}

function deck(group, paint, a, b) {
  // Cross sections wrap from the floor rail to the sculpted upper shoulder.
  const section = ([z, w, bottom, top]) => [
    [-w * .88, bottom, z], [-w, bottom + .16, z], [-w * .97, top - .09, z],
    [-w * .74, top, z], [w * .74, top, z], [w * .97, top - .09, z],
    [w, bottom + .16, z], [w * .88, bottom, z],
  ];
  const from = section(a), to = section(b);
  for (let i = 0; i < from.length; i++) {
    const j = (i + 1) % from.length;
    surface(group, paint, [from[i], from[j], to[j], to[i]]);
  }
  surface(group, paint, from.slice().reverse());
  surface(group, paint, to);
}

/* ---- curved bodywork: smooth profiles (Catmull-Rom through key points) lofted with rounded superellipse cross sections ---- */
function spline(keys) {
  return (z) => {
    if (z <= keys[0][0]) return keys[0][1]; const n = keys.length - 1; if (z >= keys[n][0]) return keys[n][1];
    let i = 0; while (i < n - 1 && z > keys[i + 1][0]) i++;
    const p0 = keys[Math.max(0, i - 1)][1], p1 = keys[i][1], p2 = keys[i + 1][1], p3 = keys[Math.min(n, i + 2)][1], t = (z - keys[i][0]) / (keys[i + 1][0] - keys[i][0] || 1), t2 = t * t, t3 = t2 * t;
    return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
}
// ring(z) -> array of [x, y]; builds one closed, capped, smooth-shaded surface
function loft(zs, ring, caps = true) {
  const rings = zs.map((z) => ring(z)), P = rings[0].length, pos = [], idx = [];
  zs.forEach((z, k) => rings[k].forEach(([x, y]) => pos.push(x, y, z)));
  for (let k = 0; k < zs.length - 1; k++) for (let j = 0; j < P; j++) { const a = k * P + j, b = k * P + (j + 1) % P, c = (k + 1) * P + (j + 1) % P, d = (k + 1) * P + j; idx.push(a, d, b, b, d, c); }
  if (caps) for (const [k, flip] of [[0, true], [zs.length - 1, false]]) { const c0 = pos.length / 3; let cx = 0, cy = 0; rings[k].forEach(([x, y]) => { cx += x / P; cy += y / P; }); pos.push(cx, cy, zs[k]); for (let j = 0; j < P; j++) { const a = k * P + j, b = k * P + (j + 1) % P; flip ? idx.push(c0, b, a) : idx.push(c0, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// rounded cross section: superellipse, narrower at the top (tumblehome)
function section(w, b, t, { nx = 4.2, ny = 2.8, taper = .1, P = 28 } = {}) {
  const out = [];
  for (let j = 0; j < P; j++) { const a = -Math.PI / 2 + j / P * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a), yn = .5 + .5 * Math.sign(s2) * Math.pow(Math.abs(s2), 2 / ny);
    out.push([w * Math.sign(c) * Math.pow(Math.abs(c), 2 / nx) * (1 - taper * Math.max(0, yn - .45) * 1.8), b + (t - b) * yn]); }
  return out;
}
const range = (a, b, n, extra = []) => { const r = []; for (let k = 0; k <= n; k++) r.push(a + (b - a) * k / n); return [...new Set([...r, ...extra.filter((z) => z > a && z < b)])].sort((x, y) => x - y); };
const BODY_CACHE = new Map();
function curvedBody(model, M, S) {
  const key = model + M.len + M.wid + M.hgt; if (BODY_CACHE.has(key)) return BODY_CACHE.get(key);
  const [belt, roofF, roofR, rearGlass, nose, tail, radius] = S, half = M.wid / 2, front = M.len / 2, rear = -front, roof = M.hgt, sill = radius * .83;
  const dashZ = roofF + (model === 'sport' ? .53 : .42), frontAxle = front - .82, rearAxle = rear + .82, pickup = model === 'pickup';
  const z0 = pickup ? rearGlass + .02 : rear + .02, z1 = front - .02;
  // side profile: top edge (bumper → trunk → belt → hood → nose) and the width plan, both smooth
  const top = spline([[rear, tail - .22], [rear + .12, tail - .03], [rear + .35, tail], [rearGlass, belt + .01], [dashZ, belt + .01], [frontAxle, nose + .06], [front - .3, nose + .01], [front - .1, nose - .08], [front, nose - .26]]);
  const width = spline([[rear, half * .8], [rear + .25, half * .95], [rearAxle, half], [0, half * .985], [frontAxle, half], [front - .25, half * .93], [front, half * .78]]);
  const archR = radius + .07, arch = (z) => { let y = sill; for (const a of [frontAxle, rearAxle]) { const d = Math.abs(z - a); if (d < archR) y = Math.max(y, radius + Math.sqrt(archR * archR - d * d) * .92); } return y; };
  const bottom = (z) => { const endLift = Math.max(0, Math.abs(z) - (front - .35)) * .5; return Math.min(top(z) - .12, Math.max(arch(z), sill + endLift)); };
  const extra = []; for (const a of [frontAxle, rearAxle]) for (let k = -6; k <= 6; k++) extra.push(a + k * archR / 6.2);
  const zs = range(z0, z1, 34, extra);
  const body = loft(zs, (z) => section(width(z), bottom(z), top(z), { nx: 4.6, ny: model === 'sport' ? 2.4 : 2.9, taper: .08 }));
  // greenhouse: glass that leans in toward the roof, curved windshield + back light
  const roofW = half * (model === 'suv' ? .86 : .76);
  const gTop = spline([[rearGlass, belt + .02], [roofR - .06, roof - .05], [roofR + .15, roof], [roofF - .15, roof], [roofF + .06, roof - .05], [dashZ, belt + .02]]);
  const gz = range(rearGlass + .01, dashZ - .01, 26);
  const glassG = loft(gz, (z) => { const t = gTop(z), b = belt - .02, yr = (t - b) / Math.max(.01, roof - b), wb = width(z) * .93, wt = lerp(wb, roofW, clamp(yr, 0, 1));
    return section(1, 0, 1, { nx: 5, ny: 3.2, taper: 0, P: 24 }).map(([x, y]) => [x * lerp(wb, wt, y), b + (t - b) * y]); });
  // painted roof skin over the top of the glass
  const rz = range(roofR - .04, roofF + .04, 12);
  const roofG = loft(rz, (z) => { const t = gTop(z) + .012; return section(roofW * 1.03, t - .06, t, { nx: 5, ny: 2.2, taper: 0, P: 24 }); });
  const out = { body, glassG, roofG, dashZ, frontAxle, rearAxle, roofW, width, top };
  BODY_CACHE.set(key, out); return out;
}

export function makeCar(id, color) {
  const M = Object.hasOwn(CAR_MODELS, id) ? CAR_MODELS[id] : CAR_MODELS.hatch;
  if (!Object.hasOwn(CAR_MODELS, id)) id = 'hatch';
  if (M.kind) return baseCar(id, color);
  const seedModel = id === 'luxury' ? 'sedan' : id === 'pickup' ? 'suv' : id;
  const c = baseCar(seedModel, color || M.col);
  c.model = id;
  c.M = M;
  return fitCabin(c);
}

export function fitCabin(c) {
  if (c.open || c.cabin) return c;
  const { M, body, paint, model } = c;
  const patrol = c.isCop ? body.children.slice(-5) : [];
  body.clear();
  // Build and batch at the origin, then attach the original (possibly parked) body.
  const shell = new THREE.Group();
  const [belt, roofF, roofR, rearGlass, nose, tail, radius] = SHAPES[model];
  const half = M.wid / 2, front = M.len / 2, rear = -front, roof = M.hgt, sill = radius * .83;
  const dashZ = roofF + (model === 'sport' ? .53 : .42), doorEnd = rearGlass + .08;
  const cabinLeather = ['luxury', 'pickup'].includes(model) ? tanLeather : leather;
  paint.side = THREE.DoubleSide;
  paint.roughness = .3;
  paint.clearcoatRoughness = .035;
  REFL.add(paint, 1.3);
  const frontAxle = front - .82, rearAxle = rear + .82;
  const CB = curvedBody(model, M, SHAPES[model]);
  { const m = new THREE.Mesh(CB.body, paint); m.castShadow = true; m.receiveShadow = true; shell.add(m); }
  { const m = new THREE.Mesh(CB.roofG, paint); m.castShadow = true; shell.add(m); }
  { const m = new THREE.Mesh(CB.glassG, glass); shell.add(m); }
  if (model === 'pickup') {
    part(shell, tread, half * 1.72, .08, doorEnd - rear, 0, .67, (rear + doorEnd) / 2);
    for (const side of [-1, 1]) {
      part(shell, paint, .19, .34, doorEnd - rear, side * (half - .09), .88, (rear + doorEnd) / 2);
      part(shell, tread, .23, .05, doorEnd - rear, side * (half - .09), 1.06, (rear + doorEnd) / 2);
    }
    part(shell, paint, half * 1.94, .42, .12, 0, .85, rear + .07);
    for (let i = -4; i <= 4; i++) part(shell, trim, .025, .025, 1.82, i * .17, .72, -1.62);
  }
  part(shell, trim, half * 1.85, .12, dashZ - doorEnd, 0, sill + .02, (dashZ + doorEnd) / 2);
  const roofW = CB.roofW;
  // side mirrors
  for (const side of [-1, 1]) { const mir = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), paint); mir.scale.set(.8, .75, 1.3); mir.position.set(side * (half * .93 + .1), belt + .07, dashZ - .12); shell.add(mir); const arm = part(shell, trim, .1, .03, .05, side * (half * .93 + .03), belt + .05, dashZ - .1); arm.castShadow = false; }
  for (const side of [-1, 1]) {
    for (const [topZ, bottomZ] of [[roofF, dashZ], [roofR, rearGlass]]) {
      const delta = new THREE.Vector3(side * (half * .88 - roofW), belt - roof + .09, bottomZ - topZ);
      const pillar = part(shell, model === 'sport' ? trim : paint, .06, delta.length(), .07,
        side * (half * .88 + roofW) / 2, (belt + roof) / 2, (bottomZ + topZ) / 2);
      pillar.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), delta.normalize());
    }
    part(shell, trim, .09, .1, dashZ - doorEnd, side * (half - .06), sill, (dashZ + doorEnd) / 2);
    for (const [z, y] of [[frontAxle, nose], [rearAxle, tail]]) {
      if (model === 'suv' || model === 'pickup') { const arch = new THREE.Mesh(new THREE.TorusGeometry(radius + .08, .045, 6, 20, Math.PI), trim); arch.rotation.y = Math.PI / 2; arch.position.set(side * (half * .99), radius, z); shell.add(arch); }
    }
  }

  const brake = material('#a82330', { emissive: '#ff243a', emissiveIntensity: .65 });
  const runningWidth = model === 'luxury' ? .28 : .47;
  { const gr = new THREE.Mesh(new THREE.CapsuleGeometry(.07, half * (model === 'sport' ? 1.05 : .7), 6, 12), trim); gr.rotation.z = Math.PI / 2; gr.scale.set(1, 1, .5); gr.position.set(0, nose - .24, front - .1); shell.add(gr);
    for (let i = -4; i <= 4; i++) part(shell, model === 'luxury' ? alloy : vinyl, .012, .1, .02, i * half * .09, nose - .24, front - .06); }
  for (const side of [-1, 1]) {
    { const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), lamps); hl.scale.set(half * (model === 'sport' ? .2 : .17), model === 'sport' ? .045 : .07, .09); hl.position.set(side * half * .62, nose - .1, front - .17); hl.rotation.y = side * .25; shell.add(hl);
      const hs = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), vinyl); hs.scale.set(half * .22, model === 'sport' ? .06 : .09, .07); hs.position.set(side * half * .62, nose - .1, front - .19); hs.rotation.y = side * .25; shell.add(hs);
      const tl = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), brake); tl.scale.set(half * .26, model === 'pickup' ? .12 : .055, .06); tl.position.set(side * half * .6, tail - .1, rear + (model === 'pickup' ? .04 : .12)); tl.rotation.y = -side * .2; shell.add(tl); }
    part(shell, alloy, .115, .06, .14, side * half * .62, sill + .08, rear + .03);
  }
  const bumper = new THREE.Group();
  { const bb = new THREE.Mesh(new THREE.CapsuleGeometry(.08, half * 1.55, 6, 12), trim); bb.rotation.z = Math.PI / 2; bb.position.set(0, sill + .1, front - .1); bb.castShadow = true; bumper.add(bb); }
  part(bumper, alloy, .22, .073, .02, 0, sill + .22, front + .031, false);
  const damage = new THREE.Group();
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    part(damage, i % 2 ? trim : scratchMaterial, .008, .014, .22 + i * .06, side * (half * .966 + .001), belt - .15 - i * .037, dashZ - .35 - i * .06, false).rotation.x = -.19;
  }
  mergeStatic(damage, Infinity);
  damage.visible = false;

  const interior = new THREE.Group();
  const eyeZ = model === 'pickup' ? .25 : -.10;
  const dashY = belt - .05;
  part(interior, vinyl, half * 1.64, .16, .28, 0, dashY, dashZ - .15);
  part(interior, alloy, half * 1.52, .027, .035, 0, dashY - .034, dashZ - .30, false);
  part(interior, display, .29, .15, .03, 0, dashY + .06, dashZ - .284, false);
  part(interior, display, .29, .065, .024, half * .42, dashY + .036, dashZ - .30, false);
  part(interior, trim, .24, .19, 1.06, 0, sill + .19, eyeZ + .12);
  part(interior, alloy, .035, .12, .035, 0, sill + .33, eyeZ + .36);
  for (const side of [-1, 1]) {
    const x = side * half * .43;
    part(interior, cabinLeather, .46, .13, .40, x, sill + .17, eyeZ - .05);
    part(interior, cabinLeather, .45, .35, .12, x, sill + .37, eyeZ - .28).rotation.x = -.12;
    part(interior, cabinLeather, .21, .14, .09, x, sill + .59, eyeZ - .31);
  }
  if (model !== 'sport') {
    part(interior, cabinLeather, half * 1.47, .13, .37, 0, sill + .19, doorEnd + .35);
    part(interior, cabinLeather, half * 1.48, .34, .13, 0, sill + .35, doorEnd + .17);
  }
  const steering = new THREE.Group();
  const wheel = new THREE.Mesh(steeringRim, trim);
  steering.add(wheel);
  part(steering, trim, .32, .043, .027, 0, 0, 0);
  part(steering, trim, .046, .126, .027, 0, -.057, 0);
  part(steering, alloy, .065, .049, .032, 0, 0, -.018, false);
  steering.rotation.x = -.41;
  steering.position.set(half * .43, dashY - .02, dashZ - .48);
  mergeStatic(interior, Infinity);
  interior.add(steering);

  const doors = [];
  for (const side of [-1, 1]) {
    const hinge = dashZ - .04, length = hinge - doorEnd;
    const door = new THREE.Group();
    // the outer skin is the curved body; the door panel sits just inside it and only shows when the door swings open
    const panel = part(door, paint, .04, belt - sill - .025, length - .025, -side * .035, (belt + sill) / 2, -length / 2);
    panel.castShadow = true; const skin = CB.width((hinge + doorEnd) / 2) - half * .947;
    part(door, cabinLeather, .085, (belt - sill) * .48, length * .9, -side * .063, belt - .13, -length * .51);
    part(door, alloy, .03, .035, .15, side * (skin + .012), belt - .1, -length * .75, false);
    mergeStatic(door, Infinity);
    door.position.set(side * half * .947, 0, hinge);
    // panel seams drawn on the body so you can still see where the doors are
    for (const z of [hinge - .01, doorEnd + .01]) part(shell, trim, .012, belt - sill - .06, .014, side * (CB.width(z) * .985 + .004), (belt + sill) / 2 + .01, z, false);
    part(shell, trim, .012, .014, length - .03, side * (CB.width((hinge + doorEnd) / 2) * .985 + .004), sill + .05, (hinge + doorEnd) / 2, false);
    doors.push(door);
  }
  mergeStatic(shell, Infinity);
  body.add(shell, bumper, interior, damage, ...doors, ...patrol);
  const wheelY = c.wheels[0].position.y;
  c.wheels.forEach((w, i) => {
    const spin = w.children[0];
    const wheel = new THREE.Group();
    wheel.add(...spin.children.slice());
    mergeStatic(wheel, Infinity);
    spin.add(wheel);
    w.position.set((i % 2 ? 1 : -1) * (half - .11), radius, i < 2 ? frontAxle : rearAxle);
    w.scale.setScalar(radius / wheelY);
  });
  c.root.scale.setScalar(VEHICLE_SCALE);
  c.M = { ...M, wid: M.wid * VEHICLE_SCALE, len: M.len * VEHICLE_SCALE, hgt: M.hgt * VEHICLE_SCALE };
  c.cabin = {
    passengerEye: new THREE.Vector3(-half * .42, roof - .16, eyeZ),
    passengerSeat: new THREE.Vector3(-half * .43, sill + .235, eyeZ - .05),
    doors, interior, steering, brake, bumper, damage, radius, frontAxle, rearAxle,
    eye: new THREE.Vector3(half * .42, roof - .16, eyeZ),
    compression: 0, velocity: 0, pitch: 0, wear: 0,
  };
  return c;
}

export function damageCar(c, impact) {
  if (!c.cabin || impact < 5) return;
  c.cabin.wear = clamp(c.cabin.wear + (impact - 4) / 85, 0, 1);
  showDamage(c);
}

export function showDamage(c) {
  const cabin = c.cabin;
  if (!cabin) return;
  cabin.damage.visible = cabin.wear >= .12;
  cabin.bumper.rotation.x = -.39 * cabin.wear;
  cabin.bumper.position.z = -.15 * cabin.wear;
  c.paint.roughness = .23 + cabin.wear * .46;
  c.paint.clearcoat = 1 - cabin.wear * .8;
}

export function updateCarRide(c, city, dt, gas, brake) {
  const d = c.cabin;
  if (!d) return;
  d.brake.emissiveIntensity = brake > .1 ? 2.6 : .65;
  d.steering.rotation.z = c.steer * -1.6;
  const ground = z => city.groundAt(c.x + Math.sin(c.yaw) * z, c.z + Math.cos(c.yaw) * z);
  const front = ground(d.frontAxle), rear = ground(d.rearAxle);
  const target = .33 * (front + rear) + Math.sin(c.spin * .72) * Math.min(.025, Math.abs(c.speed) * .001);
  d.velocity += ((target - d.compression) * 82 - 14 * d.velocity) * dt;
  d.compression += d.velocity * dt;
  d.pitch = lerp(d.pitch, (rear - front) / (d.frontAxle - d.rearAxle) - .05 * (gas - brake), 1 - Math.exp(-dt * 8));
  c.body.position.y = d.compression;
  c.body.rotation.x = d.pitch;
  c.wheels.forEach((w, i) => { w.position.y = d.radius + .54 * (i < 2 ? front : rear) + .25 * d.compression; });
  if (c.bump) damageCar(c, c.bump);
}

export function createEngine(audio) {
  let engine;
  return (car, throttle, cockpit) => {
    if (!audio.ac) return;
    if (!engine) {
      const ac = audio.ac, low = ac.createOscillator(), high = ac.createOscillator();
      const filter = ac.createBiquadFilter(), volume = ac.createGain();
      filter.type = 'lowpass';
      low.type = 'triangle';
      high.type = 'sawtooth';
      const harmonic = ac.createGain();
      harmonic.gain.value = .20;
      low.connect(filter);
      high.connect(harmonic).connect(filter);
      filter.connect(volume).connect(audio.master);
      volume.gain.value = 0;
      low.start();
      high.start();
      engine = { low, high, filter, volume };
    }
    const time = audio.ac.currentTime;
    engine.volume.gain.setTargetAtTime(car ? .048 + throttle * .07 : 0, time, .09);
    if (!car) return;
    const ratio = Math.abs(car.speed) / car.M.speed;
    const band = ratio * 4.8;
    const idle = ({ muscle: 31, pickup: 34, sport: 57, luxury: 41 })[car.model] || (car.open ? 58 : 40);
    const hz = idle + (band % 1) * 53 + band * 3 + throttle * 15;
    engine.low.frequency.setTargetAtTime(hz, time, .07);
    engine.high.frequency.setTargetAtTime(hz * 2, time, .07);
    engine.filter.frequency.setTargetAtTime((cockpit ? 240 : 460) + throttle * 300, time, .12);
  };
}
