import { THREE, CAR_MODELS as BASE_MODELS, makeCar as baseCar, mergeStatic, clamp, lerp } from '../games/citykit/citykit.js?v=32';

export const CAR_MODELS = {
  ...Object.fromEntries(Object.entries(BASE_MODELS).filter(([, model]) => !model.kind)),
  luxury: { name: 'Monarch Executive', price: 7200, len: 5.12, wid: 1.96, hgt: 1.51, speed: 35, accel: 13, grip: 2.8, col: '#273c55' },
  pickup: { name: 'Prairie 4×4', price: 5600, len: 5.55, wid: 2.11, hgt: 1.94, speed: 32, accel: 12, grip: 2.6, col: '#7c3b29' },
  ...Object.fromEntries(Object.entries(BASE_MODELS).filter(([, model]) => model.kind)),
};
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
const alloy = material('#bfc6d0', { metalness: .85, roughness: .25 });
const glass = material('#829db5', { metalness: .43, roughness: .12, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
const lamps = material('#ebf9ff', { emissive: '#bedfff', emissiveIntensity: 1.3 });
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
  paint.roughness = .23;
  paint.clearcoatRoughness = .045;
  const frontAxle = front - .82, rearAxle = rear + .82;
  deck(shell, paint, [dashZ, half * .94, sill, belt], [frontAxle, half, radius + .13, nose + .09]);
  deck(shell, paint, [frontAxle, half, radius + .13, nose + .09], [front - .08, half * .88, sill + .04, nose]);
  if (model !== 'pickup') {
    deck(shell, paint, [rear + .08, half * .89, sill + .04, tail], [rearAxle, half, radius + .13, tail + .085]);
    deck(shell, paint, [rearAxle, half, radius + .13, tail + .085], [doorEnd, half * .95, sill, belt]);
  } else {
    part(shell, tread, half * 1.72, .08, doorEnd - rear, 0, .67, (rear + doorEnd) / 2);
    for (const side of [-1, 1]) {
      part(shell, paint, .19, .34, doorEnd - rear, side * (half - .09), .88, (rear + doorEnd) / 2);
      part(shell, tread, .23, .05, doorEnd - rear, side * (half - .09), 1.06, (rear + doorEnd) / 2);
    }
    part(shell, paint, half * 1.94, .42, .12, 0, .85, rear + .07);
    for (let i = -4; i <= 4; i++) part(shell, trim, .025, .025, 1.82, i * .17, .72, -1.62);
  }
  part(shell, trim, half * 1.85, .12, dashZ - doorEnd, 0, sill + .02, (dashZ + doorEnd) / 2);
  const roofW = half * (model === 'suv' ? .85 : .75);
  deck(shell, paint, [roofR, roofW * .98, roof - .073, roof], [roofF, roofW, roof - .073, roof]);
  surface(shell, glass, [[-roofW, roof - .06, roofF], [roofW, roof - .06, roofF],
    [half * .87, belt + .04, dashZ], [-half * .87, belt + .04, dashZ]]);
  surface(shell, glass, [[-roofW, roof - .06, roofR], [roofW, roof - .06, roofR],
    [half * .86, belt + .04, rearGlass], [-half * .86, belt + .04, rearGlass]]);
  for (const side of [-1, 1]) {
    for (const [topZ, bottomZ] of [[roofF, dashZ], [roofR, rearGlass]]) {
      const delta = new THREE.Vector3(side * (half * .88 - roofW), belt - roof + .09, bottomZ - topZ);
      const pillar = part(shell, paint, .082, delta.length(), .085,
        side * (half * .88 + roofW) / 2, (belt + roof) / 2, (bottomZ + topZ) / 2);
      pillar.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), delta.normalize());
    }
    part(shell, trim, .09, .1, dashZ - doorEnd, side * (half - .06), sill, (dashZ + doorEnd) / 2);
    for (const [z, y] of [[frontAxle, nose], [rearAxle, tail]]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(radius + .045, .028, 5, 18, Math.PI), model === 'suv' || model === 'pickup' ? trim : paint);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(side * (half * .95), radius, z);
      shell.add(arch);
      part(shell, trim, .08, .06, .21, side * half * .77, y - .08, z);
    }
  }

  const brake = material('#a82330', { emissive: '#ff243a', emissiveIntensity: .65 });
  const runningWidth = model === 'luxury' ? .28 : .47;
  part(shell, trim, half * (model === 'sport' ? 1.5 : 1.05), .19, .05, 0, nose - .18, front - .048);
  for (let i = -5; i <= 5; i++) part(shell, model === 'luxury' ? alloy : vinyl, .015, .14, .025, i * half * .085, nose - .18, front - .017);
  for (const side of [-1, 1]) {
    part(shell, lamps, half * runningWidth, .035, .04, side * half * .64, nose - .055, front - .045, false);
    part(shell, vinyl, half * .29, .105, .068, side * half * .65, nose - .17, front - .06);
    part(shell, brake, half * .48, model === 'pickup' ? .19 : .045, .045, side * half * .63, tail - .085, rear + .035, false);
    part(shell, alloy, .115, .06, .14, side * half * .62, sill + .08, rear + .03);
  }
  const bumper = new THREE.Group();
  part(bumper, trim, half * 1.76, .13, .15, 0, sill + .12, front - .05);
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
    const panel = part(door, paint, .095, belt - sill - .025, length - .025, 0, (belt + sill) / 2, -length / 2);
    panel.castShadow = true;
    part(door, cabinLeather, .085, (belt - sill) * .48, length * .9, -side * .063, belt - .13, -length * .51);
    part(door, alloy, .037, .035, .15, side * .065, belt - .07, -length * .75, false);
    part(door, trim, .08, .087, .21, side * .09, belt + .08, -.18);
    part(door, alloy, .13, .063, .017, side * .105, belt + .08, -.29, false);
    surface(door, glass, [[0, belt, -.02], [-side * (half * .90 - roofW), roof - .073, roofF - hinge],
      [-side * (half * .90 - roofW), roof - .073, roofR - hinge], [0, belt, -length + .025]]);
    mergeStatic(door, Infinity);
    door.position.set(side * half * .947, 0, hinge);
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
  c.cabin = {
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
