// Lane simulation data only; car meshes remain in the main city renderer.
export const trafficBudget = level => [20, 23, 26, 29, 32][level] ?? 20;
const PAINTS = ['#e23a5a', '#2a6fd6', '#f2f2f2', '#1c1c22', '#ffb300', '#2a9d8f', '#9b59cc', '#c0c4cc'];
const CREW_LOOPS = [
  [2, 5, 2, 4], [3, 6, 3, 6], [1, 4, 3, 5],
];
export function trafficSpec(city, slot, rivals) {
  // The first three crew cars exist even on the minimum setting. Higher settings carry a second wave.
  const crewIndex = slot >= 3 && slot <= 5 ? slot - 3 : slot >= 20 && slot <= 22 ? slot - 20 : -1;
  const crew = crewIndex >= 0 ? rivals[crewIndex] : null;
  if (crew) {
    const [a, b, c, d] = CREW_LOOPS[crewIndex];
    const [l, r, t, s] = [a, b, c, d].map(i => city.roadC(i));
    const corners = [{ x: l + 3.5, z: t + 3.5 }, { x: r - 3.5, z: t + 3.5 },
      { x: r - 3.5, z: s - 3.5 }, { x: l + 3.5, z: s - 3.5 }];
    const segment = (crewIndex + (slot >= 20 ? 2 : 0)) % corners.length;
    const car = { crew, color: crew.col, corners, segment, offset: 15 + crewIndex * 9, v: 10 + crewIndex };
    syncLoop(car);
    return car;
  }
  const alongX = slot % 2 === 0, dir = slot % 4 < 2 ? 1 : -1;
  const road = (alongX ? city.roadsZ : city.roadsX)[1 + (Math.floor(slot / 2) * 5 + slot % 2) % (city.N - 1)];
  const s = city.roadC(0) + 20 + ((slot * 97) % (city.SIZE - 40));
  const car = { alongX, dir, road, s, crew: null, color: PAINTS[slot % PAINTS.length], v: 9 + (slot % 4) * 2 };
  syncLane(car);
  return car;
}
function syncLane(car) {
  car.lane = car.road + (car.alongX ? 1 : -1) * car.dir * 3.5;
  car.x = car.alongX ? car.s : car.lane;
  car.z = car.alongX ? car.lane : car.s;
  car.yaw = car.alongX ? car.dir * Math.PI / 2 : car.dir > 0 ? 0 : Math.PI;
}
function syncLoop(car) {
  const a = car.corners[car.segment], b = car.corners[(car.segment + 1) % car.corners.length];
  car.alongX = a.x !== b.x;
  car.dir = Math.sign(car.alongX ? b.x - a.x : b.z - a.z);
  car.lane = car.alongX ? a.z : a.x;
  car.s = (car.alongX ? a.x : a.z) + car.dir * car.offset;
  car.x = car.alongX ? car.s : car.lane;
  car.z = car.alongX ? car.lane : car.s;
  car.yaw = car.alongX ? car.dir * Math.PI / 2 : car.dir > 0 ? 0 : Math.PI;
}
export function moveStreetTraffic(city, car, dt) {
  if (car.corners) {
    car.offset += car.speed * dt;
    const a = car.corners[car.segment], b = car.corners[(car.segment + 1) % car.corners.length];
    const length = Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
    if (car.offset >= length) { car.offset -= length; car.segment = (car.segment + 1) % car.corners.length; }
    syncLoop(car);
  } else {
    car.s += car.dir * car.speed * dt;
    const lo = city.roadC(0) + 10, hi = city.roadC(city.N) - 10;
    if (car.s > hi) { car.dir = -1; car.s = hi; }
    if (car.s < lo) { car.dir = 1; car.s = lo; }
    syncLane(car);
  }
}
