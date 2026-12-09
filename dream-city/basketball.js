import { THREE } from '../games/citykit/citykit.js?v=46';
import { BASKETBALL } from './race-circuits.js?v=1';
import { courtHoops } from './sports-park.js?v=1';

const RADIUS = .12, RIM = .225, FLOOR = .28 + RADIUS, GRAVITY = 9.81, GREEN = .62;
const between = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function launchBall(ball, hoop, hold, facing) {
  const dx = hoop.x - ball.x, dz = hoop.z - ball.z, d = Math.hypot(dx, dz), duration = between(1.37 + d * .057, 1.4, 1.94);
  const error = hold - GREEN, swing = Math.abs(error), aim = (Math.sin(facing) * dz - Math.cos(facing) * dx) / Math.max(d, 1);
  const lateral = aim * (.06 + d * .012) + error * .16;
  const range = error * (.25 + swing * 2.6) * (1.05 + d * .18) + Math.max(0, d - 8) * .025;
  const nx = dx / Math.max(d, 1), nz = dz / Math.max(d, 1);
  ball.vx = (dx + nx * range + nz * lateral) / duration;
  ball.vz = (dz + nz * range - nx * lateral) / duration;
  ball.vy = (hoop.y - ball.y + .5 * GRAVITY * duration ** 2 - swing * .16) / duration;
  ball.points = d >= 6.75 || (Math.abs(dx) > 6.6 && Math.abs(dz) < 1.42) ? 3 : 2;
  ball.shot = true;
}

export function simulateBall(ball, dt, hoops = courtHoops()) {
  let points = 0;
  const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
  for (let k = 0; k < steps; k++) {
    const { x, y, z } = ball;
    ball.x += ball.vx * h;
    ball.y += ball.vy * h - .5 * GRAVITY * h ** 2;
    ball.z += ball.vz * h;
    ball.vy -= GRAVITY * h;
    for (const hoop of hoops) {
      const reach = hoop.boardZ - hoop.side * RADIUS;
      if ((z - reach) * hoop.side <= 0 && (ball.z - reach) * hoop.side > 0 &&
          Math.abs(ball.x - hoop.x) < 1.03 && ball.y > 3.10 && ball.y < 4.26) {
        ball.z = reach; ball.vz *= -.67;
      }
      const dx = ball.x - hoop.x, dz = ball.z - hoop.z, lateral = Math.hypot(dx, dz);
      const dh = ball.y - hoop.y;
      if (ball.shot && ball.vy < 0 && y > hoop.y && dh <= 0) {
        const t = (y - hoop.y) / (y - ball.y);
        if (Math.hypot(x + (ball.x - x) * t - hoop.x, z + (ball.z - z) * t - hoop.z) <= RIM - RADIUS + .014) {
          points = ball.points; ball.shot = false; ball.vx *= .3; ball.vz *= .3;
        }
      }
      // Tube collision only as a ball enters the rim's collision volume.
      const radial = lateral - RIM, contact = Math.hypot(radial, dh);
      if (contact >= RADIUS + .017 || contact < .0001) continue;
      const nx = dx / Math.max(lateral, .001) * radial / contact;
      const nz = dz / Math.max(lateral, .001) * radial / contact, ny = dh / contact;
      const entry = ball.vx * nx + ball.vy * ny + ball.vz * nz;
      if (entry >= 0) continue;
      ball.vx -= 1.67 * entry * nx; ball.vy -= 1.67 * entry * ny; ball.vz -= 1.67 * entry * nz;
      ball.x += nx * .024; ball.y += ny * .024; ball.z += nz * .024;
    }
    if (ball.y <= FLOOR) {
      ball.y = FLOOR;
      if (ball.vy < -.64) ball.vy *= -.67;
      else ball.vy = 0;
      const drag = Math.exp(-2.5 * h);
      ball.vx *= drag; ball.vz *= drag;
      ball.shot = false;
    }
    for (const [axis, center, bound, velocity] of [['x', BASKETBALL.x, 7.86, 'vx'], ['z', BASKETBALL.z, 14.86, 'vz']]) {
      if (Math.abs(ball[axis] - center) <= bound) continue;
      ball[axis] = between(ball[axis], center - bound, center + bound);
      ball[velocity] *= -.7;
    }
  }
  return points;
}

export function createBasketball({ scene, ui, toast, beep, best, setBest }) {
  const hoops = courtHoops();
  const geometry = new THREE.SphereGeometry(RADIUS, 16, 12);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#dc7830', roughness: .91 }));
  const seam = new THREE.TorusGeometry(RADIUS * .99, .004, 4, 22), ink = new THREE.MeshBasicMaterial({ color: '#4c2a1b' });
  for (const y of [0, Math.PI / 2]) { const m = new THREE.Mesh(seam, ink); m.rotation.y = y; mesh.add(m); }
  const seam3 = new THREE.Mesh(seam, ink); seam3.rotation.x = Math.PI / 2; mesh.add(seam3);
  mesh.name = 'Playable basketball'; scene.add(mesh);
  const ball = { x: BASKETBALL.x - 5.8, y: FLOOR, z: BASKETBALL.z, vx: 0, vy: 0, vz: 0, shot: false, points: 0 };
  let held = false, charge = 0, shooting = false, lastDown = false, wind = 0, dribble = 0;
  let mode = 'practice', score = 0, attempts = 0, made = 0, left = 0, message = '', lastText = '';
  const onCourt = p => Math.abs(p.x - BASKETBALL.x) < 7.96 && Math.abs(p.z - BASKETBALL.z) < 14.9;
  const atCourt = p => Math.abs(p.x - BASKETBALL.x) < 12 && Math.abs(p.z - BASKETBALL.z) < 17;
  const canPickup = p => onCourt(p) && ball.y < p.y + 1.35 && !ball.shot && Math.hypot(p.x - ball.x, p.z - ball.z) < 2.15;
  const syncBall = () => mesh.position.set(ball.x, ball.y, ball.z);
  const drop = () => { held = shooting = lastDown = false; charge = 0; Object.assign(ball, { vx: 0, vy: 0, vz: 0, shot: false }); };
  function use(p) {
    if (held) { drop(); return true; }
    if (!canPickup(p)) return false;
    held = true; message = ''; return true;
  }
  function start(p) {
    if (!atCourt(p) || mode === 'timed') return false;
    mode = 'timed'; score = attempts = made = 0; left = 60; message = ''; return true;
  }
  function resetRound() {
    if (mode === 'timed') { mode = 'practice'; left = 0; score = attempts = made = 0; message = ''; }
  }
  function tick(dt, player, yaw, down, enabled, touch) {
    const nearby = atCourt(player), playable = enabled && onCourt(player);
    ui.panel.hidden = !nearby || !enabled;
    ui.shoot.hidden = !held || !playable || !touch;
    ui.start.hidden = mode === 'timed';
    mesh.visible = Math.abs(player.x - BASKETBALL.x) < 120 && Math.abs(player.z - BASKETBALL.z) < 120;
    if (held && !onCourt(player)) drop();
    if (!enabled) { shooting = lastDown = false; charge = 0; return; }
    if (!nearby) { resetRound(); return; }
    if (mode === 'timed') left = Math.max(0, left - dt);
    if (held) {
      if (playable && down && !lastDown) { charge = 0; shooting = true; }
      if (shooting && down) charge = Math.min(1, charge + dt);
      dribble += dt * (player.sp > 1 ? 9 : 5);
      const hand = shooting ? .18 : .55;
      ball.x = player.x + Math.sin(yaw) * .4 + Math.cos(yaw) * hand;
      ball.z = player.z + Math.cos(yaw) * .4 - Math.sin(yaw) * hand;
      ball.y = player.y + (shooting ? 1.64 : .15 + Math.abs(Math.cos(dribble)) * .82);
      if (shooting && !down && lastDown) {
        const direction = h => {
          const dx = h.x - ball.x, dz = h.z - ball.z, d = Math.hypot(dx, dz);
          return d > 11 || d < .65 ? -2 : (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d;
        };
        const hoop = direction(hoops[0]) > direction(hoops[1]) ? hoops[0] : hoops[1];
        if (direction(hoop) > .37) {
          launchBall(ball, hoop, charge, yaw); held = false; attempts++; beep(510);
          message = Math.abs(charge - GREEN) < .1 ? 'Good release' : charge < GREEN ? 'Early release' : 'Late release';
        } else message = 'Face a basket within shooting range';
        shooting = false; charge = 0;
      }
    } else {
      const gained = simulateBall(ball, dt, hoops);
      if (gained && (mode !== 'timed' || left > 0)) { score += gained; made++; message = `+${gained} points`; beep(920); }
      if (Math.abs(ball.vx) + Math.abs(ball.vz) > .15) { mesh.rotation.x += ball.vz * dt / RADIUS; mesh.rotation.z -= ball.vx * dt / RADIUS; }
    }
    if (mode === 'timed' && left <= 0) {
      if (score > best()) { setBest(score); toast(`New court record · ${score} points`); }
      mode = 'practice'; message = `Time · ${score} points · ${made}/${attempts} made`;
    }
    wind = Math.max(0, wind - dt);
    if (held && !shooting && wind === 0 && Math.abs(Math.cos(dribble)) < .12) { wind = .22; beep(130); }
    lastDown = !!down;
    syncBall();
    const line = `${score} PTS · ${made}/${attempts} MADE${mode === 'timed' ? ` · ${Math.ceil(left)}s` : ` · BEST ${best()}`}`;
    if (line !== lastText) { ui.score.textContent = line; lastText = line; }
    ui.tip.textContent = message || (held ? (touch ? 'Hold SHOOT and release in green' : 'Hold Space and release in green') : canPickup(player) ? 'Use to pick up the ball' : 'Retrieve the ball to shoot again');
    ui.meter.hidden = !shooting;
    if (shooting) ui.power.style.width = `${charge * 100}%`;
  }
  syncBall();
  return { tick, use, start, canPickup, atCourt, get held() { return held; }, get ball() { return ball; }, get score() { return score; } };
}
