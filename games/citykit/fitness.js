/* fitness.js — usable workout gear + hoops.
   Stations are registered by whoever builds the gear (gym shops, the prison yard). Walk up, press USE (E),
   and a short timing game runs while your character does the reps on the machine:
     bench / pullup / curl → tap when the marker is in the green → STRENGTH (harder punches)
     tread                  → mash to keep the belt speed up      → CARDIO (faster sprint)
     hoops                  → stop the shot meter in the green    → points, best score, a little cardio
   A station can also bring its own activity (run/start/update) — the prison visiting booths use that. */
import { THREE, clamp, lerp } from './citykit.js?v=38';

const KIND = {
  bench: { name: 'BENCH PRESS', stat: 'str', reps: 8 },
  pullup: { name: 'PULL-UPS', stat: 'str', reps: 6 },
  curl: { name: 'DUMBBELL CURLS', stat: 'str', reps: 10 },
  tread: { name: 'TREADMILL', stat: 'cardio' },
  hoops: { name: 'SHOOT HOOPS' },
};
const CSS = `#fitUI{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:60;display:none;min-width:300px;max-width:92vw;background:rgba(12,14,20,.86);border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:12px 14px;color:#fff;font:600 13px system-ui,sans-serif;text-align:center;backdrop-filter:blur(6px)}
#fitUI .ft-t{font:900 18px Anton,Impact,sans-serif;letter-spacing:1px}#fitUI .ft-i{opacity:.85;margin:6px 0}#fitUI .ft-m{position:relative;height:18px;border-radius:9px;background:#2a2e38;overflow:hidden;margin:8px 0}
#fitUI .ft-m i{position:absolute;top:0;bottom:0;background:#3ddc84;opacity:.85}#fitUI .ft-m b{position:absolute;top:-2px;bottom:-2px;width:5px;margin-left:-2px;background:#fff;border-radius:2px;box-shadow:0 0 8px #fff}
#fitUI .ft-b{display:flex;gap:8px;justify-content:center;margin-top:8px}#fitUI button{font:900 16px system-ui;border:0;border-radius:12px;padding:12px 22px;color:#111;background:#ffd60a}#fitUI button.x{background:#444;color:#fff;padding:12px 16px}
#fitUI.hit .ft-m{box-shadow:0 0 0 2px #3ddc84}#fitUI.miss .ft-m{box-shadow:0 0 0 2px #ff4d4d}`;

const V = new THREE.Vector3(), V2 = new THREE.Vector3();

/* pose any person for a station: lift 0..1 is how far into the rep they are */
export function posePerson(p, kind, lift, st, y0 = 0) {
  const R = p.root, A = p.arms, Lg = p.legs, yaw = st.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
  R.rotation.order = 'YXZ'; R.rotation.set(0, yaw, 0); p.hips.rotation.set(0, 0, 0);
  for (const a of A) { a.up.rotation.set(0, 0, 0); a.fore.rotation.set(0, 0, 0); }
  if (kind === 'bench') {   // on your back, feet at the near end, pressing the bar up
    R.rotation.x = -Math.PI / 2; R.position.set(st.x + fx * .85, (st.top != null ? st.top : y0 + .45) + .14, st.z + fz * .85);
    for (const [k, a] of A.entries()) { const s = k ? 1 : -1; a.up.rotation.x = lerp(-.55, -Math.PI / 2, lift); a.up.rotation.z = s * lerp(-1.15, -.05, lift); a.fore.rotation.x = lerp(-1.75, -.05, lift); }
    for (const l of Lg) { l.thigh.rotation.x = -.25; l.shin.rotation.x = 1.3; }
  } else if (kind === 'pullup') {   // hanging from the bar, chin up to it
    R.position.set(st.x, y0 + (st.barH || 2.55) - 2.2 + lift * .45, st.z);
    for (const [k, a] of A.entries()) { const s = k ? 1 : -1; a.up.rotation.x = Math.PI - lift * .75; a.up.rotation.z = s * -.18 * (1 - lift); a.fore.rotation.x = -lift * 1.7; }
    for (const l of Lg) { l.thigh.rotation.x = -.35; l.shin.rotation.x = .9; }
  } else if (kind === 'curl') {   // standing, arms alternate
    R.position.set(st.x, y0, st.z);
    for (const [k, a] of A.entries()) { const t = k ? lift : Math.max(0, 1 - lift * 1.4); a.up.rotation.x = .08; a.up.rotation.z = (k ? 1 : -1) * -.12; a.fore.rotation.x = -.15 - t * 2.1; }
    for (const l of Lg) { l.thigh.rotation.x = 0; l.shin.rotation.x = 0; }
  } else if (kind === 'shoot') {   // ball over the head, then the release
    R.position.set(st.x, y0, st.z);
    for (const [k, a] of A.entries()) { const s = k ? 1 : -1; a.up.rotation.x = lerp(-2.2, -2.9, lift); a.up.rotation.z = s * -.2; a.fore.rotation.x = lerp(-1.4, -.1, lift); }
    for (const l of Lg) { l.thigh.rotation.x = lerp(-.35, 0, lift); l.shin.rotation.x = lerp(.6, 0, lift); }
  } else if (kind === 'sit' || kind === 'phone') {   // on a stool; 'phone' holds the receiver to the ear
    R.position.set(st.x, (st.seat != null ? st.seat : y0 + .5) - .85, st.z);
    for (const l of Lg) { l.thigh.rotation.x = -1.4; l.shin.rotation.x = 1.4; }
    for (const a of A) { a.up.rotation.x = -.8; a.fore.rotation.x = -.6; }
    if (kind === 'phone') { A[1].up.rotation.x = -.5; A[1].up.rotation.z = .9 + lift * .05; A[1].fore.rotation.x = -2.5; }
  }
  p.hips.position.y = .95;
}

export function installFitness(ctx) {
  const { scene, SAVE, save, toast, audio, pl } = ctx;
  const F = SAVE.fit || (SAVE.fit = { str: 0, cardio: 0, shots: 0, made: 0, best: 0 });
  const ST = [];
  let A = null;   // the running session

  if (!document.getElementById('fitCSS')) { const s = document.createElement('style'); s.id = 'fitCSS'; s.textContent = CSS; document.head.appendChild(s); }
  const ui = document.createElement('div'); ui.id = 'fitUI'; ui.innerHTML = '<div class="ft-t"></div><div class="ft-m"><i></i><b></b></div><div class="ft-i"></div><div class="ft-b"><button class="go">TAP</button><button class="x">✕</button></div>'; document.body.appendChild(ui);
  const $t = ui.querySelector('.ft-t'), $m = ui.querySelector('.ft-m'), $z = ui.querySelector('.ft-m i'), $k = ui.querySelector('.ft-m b'), $i = ui.querySelector('.ft-i'), $go = ui.querySelector('.go');
  const press = (e) => { e.preventDefault(); e.stopPropagation(); tap(); };
  $go.addEventListener('touchstart', press, { passive: false }); $go.addEventListener('mousedown', press);
  ui.querySelector('.x').addEventListener('click', (e) => { e.stopPropagation(); stop(); });
  ui.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });

  // props: a barbell, two dumbbells, the basketball
  const iron = new THREE.MeshStandardMaterial({ color: '#2a2c30', metalness: .7, roughness: .35 }), chrome = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: .9, roughness: .2 });
  const barbell = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 2, 8), chrome); b.rotation.z = Math.PI / 2; barbell.add(b); for (const s of [-1, 1]) { const pl2 = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .08, 16), iron); pl2.rotation.z = Math.PI / 2; pl2.position.x = s * .8; barbell.add(pl2); } }
  const dumb = () => { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .3, 8), chrome); h.rotation.z = Math.PI / 2; g.add(h); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .08, 10), iron); w.rotation.z = Math.PI / 2; w.position.x = s * .15; g.add(w); } return g; };
  const bells = [dumb(), dumb()];
  const ballTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e0621f'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#2a1408'; g.lineWidth = 3; for (const x of [0, 32, 64, 96]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); } g.beginPath(); g.moveTo(0, 32); g.lineTo(128, 32); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), new THREE.MeshStandardMaterial({ map: ballTex, roughness: .7 }));
  for (const o of [barbell, ...bells, ball]) { o.visible = false; o.userData.dynamic = true; scene.add(o); }

  const add = (st) => { st.r = st.r || 1.7; ST.push(st); return st; };
  const near = () => {
    if (A) return null; let best = null, bd = 1e9;
    for (const st of ST) { if (st.ok && !st.ok()) continue; if (st.busy && st.busy()) continue;
      const inA = st.area ? pl.x > st.area.x0 && pl.x < st.area.x1 && pl.z > st.area.z0 && pl.z < st.area.z1 : false;
      const d = Math.hypot(pl.x - st.x, pl.z - st.z); if ((d < st.r || inA) && d < bd) { bd = d; best = st; } }
    return best;
  };
  const label = (st) => st.label || ('USE ' + (KIND[st.kind] ? KIND[st.kind].name : st.kind.toUpperCase()));
  const target = () => { const st = near(); return st ? { name: label(st), use: () => start(st) } : null; };

  function show(on) { ui.style.display = on ? 'block' : 'none'; }
  function flash(cls) { ui.classList.remove('hit', 'miss'); void ui.offsetWidth; ui.classList.add(cls); }
  const stats = () => `💪 STR ${F.str.toFixed(0)} · 🫀 CARDIO ${F.cardio.toFixed(0)}`;
  const newZone = (w) => { const a = .05 + Math.random() * (.9 - w); return [a, a + w]; };

  function start(st) {
    if (A) return; const K = KIND[st.kind] || {};
    A = { st, kind: st.kind, t: 0, lift: 0, done: 0 };
    A.ox = pl.x; A.oz = pl.z; A.oy = pl.y || 0;
    if (st.run) { A.custom = true; show(false); st.run.start(A); return; }
    if (K.stat === 'str') { Object.assign(A, { reps: 0, need: K.reps, miss: 0, m: 0, dir: 1, sp: .9, zone: newZone(.28 + F.str * .0008) }); }
    else if (st.kind === 'tread') { Object.assign(A, { speed: 0, dist: 0, left: 12 }); }
    else if (st.kind === 'hoops') { Object.assign(A, { shots: 0, made: 0, pts: 0, streak: 0, m: 0, dir: 1, fly: null }); hoopSpot(true); }
    $go.textContent = st.kind === 'tread' ? 'RUN!' : st.kind === 'hoops' ? 'SHOOT' : 'LIFT';
    show(true); draw(); audio.blip(520, 780, .08, 'triangle', .05);
  }
  function stop(msg) {
    if (!A) return; const st = A.st; if (A.custom && st.run.end) st.run.end(A);
    pl.x = A.kind === 'hoops' ? A.spot.x : A.ox; pl.z = A.kind === 'hoops' ? A.spot.z : A.oz; if (pl.y != null) pl.y = A.oy; pl.vx = pl.vz = 0;
    const me = ctx.me(); me.root.rotation.order = 'XYZ'; me.root.rotation.set(0, pl.yaw, 0); me.root.position.set(pl.x, pl.y || 0, pl.z);
    for (const o of [barbell, ...bells, ball]) o.visible = false;
    A = null; show(false); if (msg) toast(msg, 2400); save();
  }
  const gain = (stat, amt) => { const before = F[stat]; F[stat] = Math.min(100, F[stat] + amt * (1 - F[stat] / 110)); return F[stat] - before; };

  function tap() {
    if (!A || A.custom || A.over) return;
    const K = KIND[A.kind] || {};
    if (K.stat === 'str') {
      if (A.lift > .35) return;   // let the last rep finish
      const hit = A.m >= A.zone[0] && A.m <= A.zone[1];
      if (hit) { A.reps++; A.lift = 1; flash('hit'); audio.blip(420 + A.reps * 40, 640 + A.reps * 40, .09, 'triangle', .06); A.sp *= 1.07; A.zone = newZone(Math.max(.1, .28 - A.reps * .016 + F.str * .0008)); }
      else { A.miss++; flash('miss'); audio.blip(160, 110, .14, 'square', .06); }
      if (A.reps >= A.need) finishSet(true); else if (A.miss >= 3) finishSet(false);
    } else if (A.kind === 'tread') { A.speed = Math.min(11, A.speed + .85); audio.blip(220, 240, .03, 'sine', .02); }
    else if (A.kind === 'hoops') shoot();
    draw();
  }
  function finishSet(ok) {
    const g = gain('str', A.reps * .32); A.over = 1.1;
    A.msg = ok ? `💪 Set done! STR ${F.str.toFixed(1)} (+${g.toFixed(1)})` : `😮‍💨 Failed rep — racked it. ${A.reps} reps · STR +${g.toFixed(1)}`;
    if (ctx.onWorkout) ctx.onWorkout(A.kind, A.reps);
  }

  // ---- hoops ----
  function hoopSpot(first) {
    const st = A.st, H = st.hoop; let x, z;
    const fx = st.face ? st.face.x : 0, fz = st.face ? st.face.z : -1;
    for (let k = 0; k < 24; k++) { const a = (Math.random() - .5) * 2.6, d = 2.5 + Math.random() * 6.5, vx = fx * Math.cos(a) + fz * Math.sin(a), vz = -fx * Math.sin(a) + fz * Math.cos(a); x = H.x + vx * d; z = H.z + vz * d; if (!st.area || (x > st.area.x0 + .6 && x < st.area.x1 - .6 && z > st.area.z0 + .6 && z < st.area.z1 - .6)) break; }
    if (first) { const d0 = Math.hypot(pl.x - H.x, pl.z - H.z); if (d0 < 9.5 && d0 > 1.5) { x = pl.x; z = pl.z; } }
    A.from = A.spot ? { x: A.spot.x, z: A.spot.z } : { x: pl.x, z: pl.z }; A.spot = { x, z }; A.move = first ? 0 : .6;
  }
  function shoot() {
    if (A.fly || A.move > 0 || A.shots >= 10) return;
    const H = A.st.hoop, d = Math.hypot(A.spot.x - H.x, A.spot.z - H.z), w = clamp(.3 - d * .017 + F.cardio * .0007, .07, .32), c = .72;
    const off = Math.abs(A.m - c) / (w / 2), make = off <= 1, three = d > 6.7;
    const p0 = V.set(A.spot.x, (A.st.y0 || 0) + 2.45, A.spot.z).clone();
    const miss = make ? null : { x: (Math.random() - .5) * .7, z: (A.m < c ? -.32 : .3) };
    const p1 = new THREE.Vector3(H.x + (miss ? miss.x * .5 : 0), H.y + .1, H.z + (miss ? miss.z : 0));
    A.fly = { p0, p1, t: 0, T: .8 + d * .035, apex: 1.3 + d * .13, make, three, phase: 'air', vel: new THREE.Vector3() };
    A.lift = 1; A.shots++; F.shots++;
  }
  function stepBall(dt) {
    const f = A.fly, H = A.st.hoop; f.t += dt;
    if (f.phase === 'air') { const s = Math.min(1, f.t / f.T); ball.position.lerpVectors(f.p0, f.p1, s); ball.position.y += 4 * f.apex * s * (1 - s); ball.rotation.x -= dt * 9;
      if (s >= 1) { f.phase = f.make ? 'net' : 'rim'; f.t2 = 0;
        if (f.make) { const pts = f.three ? 3 : 2; A.made++; F.made++; A.streak++; A.pts += pts; audio.blip(900, 1500, .16, 'triangle', .07); A.msg = (A.streak >= 3 ? `🔥 ${A.streak} STRAIGHT! ` : '') + (f.three ? 'SPLASH! +3' : 'SWISH! +2'); f.vel.set(0, -1.5, 0); if (H.net) H.net.userData.sw = 1; }
        else { A.streak = 0; audio.blip(320, 190, .14, 'square', .08); A.msg = 'CLANK!'; const a = Math.atan2(ball.position.x - H.x, ball.position.z - H.z); f.vel.set(Math.sin(a) * 2.4 + (Math.random() - .5), 2.2, Math.cos(a) * 2.4); } } }
    else { f.t2 += dt; f.vel.y -= 9.8 * dt; ball.position.addScaledVector(f.vel, dt); const fl = (A.st.y0 || 0) + .12; if (ball.position.y < fl) { ball.position.y = fl; f.vel.y = Math.abs(f.vel.y) * .55; f.vel.x *= .8; f.vel.z *= .8; }
      if (f.t2 > 1.1) { A.fly = null; if (A.shots >= 10) endHoops(); else hoopSpot(false); } }
  }
  function endHoops() {
    A.over = 1.6; const best = A.pts > F.best; if (best) F.best = A.pts; const g = gain('cardio', A.shots * .12);
    A.msg = `🏀 ${A.made}/10 · ${A.pts} PTS${best ? ' · NEW BEST!' : ` · best ${F.best}`}`; if (g > .05) A.msg += ` · CARDIO +${g.toFixed(1)}`;
    if (ctx.onWorkout) ctx.onWorkout('hoops', A.made);
  }

  function draw() {
    if (!A || A.custom) return; const K = KIND[A.kind] || {};
    $t.textContent = K.name || A.kind;
    if (K.stat === 'str') { $m.style.display = 'block'; $z.style.left = A.zone[0] * 100 + '%'; $z.style.width = (A.zone[1] - A.zone[0]) * 100 + '%'; $k.style.left = A.m * 100 + '%'; $i.textContent = A.over ? A.msg : `REP ${A.reps}/${A.need} · misses ${A.miss}/3 · tap in the green · ${stats()}`; }
    else if (A.kind === 'tread') { $m.style.display = 'block'; $z.style.left = '55%'; $z.style.width = '35%'; $k.style.left = clamp(A.speed / 11, 0, 1) * 100 + '%'; $i.textContent = A.over ? A.msg : `${A.left.toFixed(1)}s · ${A.dist.toFixed(0)} m · mash to stay in the green · ${stats()}`; }
    else if (A.kind === 'hoops') { const H = A.st.hoop, d = Math.hypot(A.spot.x - H.x, A.spot.z - H.z), w = clamp(.3 - d * .017 + F.cardio * .0007, .07, .32); $m.style.display = 'block'; $z.style.left = (.72 - w / 2) * 100 + '%'; $z.style.width = w * 100 + '%'; $k.style.left = A.m * 100 + '%'; $i.textContent = A.over || A.fly ? (A.msg || '') + ` · ${A.pts} pts` : `SHOT ${A.shots + 1}/10 · ${A.pts} pts · ${(d * 3.28).toFixed(0)} ft${d > 6.7 ? ' (THREE)' : ''}`; }
  }

  function update(dt) {
    for (const st of ST) if (st.hoop && st.hoop.net && st.hoop.net.userData.sw > 0) { const n = st.hoop.net; n.userData.sw = Math.max(0, n.userData.sw - dt * 2.5); n.scale.set(1 - n.userData.sw * .25, 1 + n.userData.sw * .35, 1 - n.userData.sw * .25); }
    if (!A) return;
    if ((A.st.ok && !A.st.ok()) || (ctx.canStart && !ctx.canStart(true))) { stop(); return; }
    A.t += dt; A.lift = Math.max(0, A.lift - dt * 1.6);
    if (A.custom) { if (A.st.run.update(A, dt)) stop(A.msg); return; }
    if (A.over) { A.over -= dt; draw(); if (A.over <= 0) stop(A.msg); return; }
    if (A.m != null) { A.m += A.dir * (A.sp || 1.15) * dt; if (A.m > 1) { A.m = 1; A.dir = -1; } if (A.m < 0) { A.m = 0; A.dir = 1; } }
    if (A.kind === 'tread') { A.speed = Math.max(0, A.speed - 2.4 * dt); A.dist += A.speed * dt; A.left -= dt; if (A.left <= 0) { const inZone = A.dist / 12; const g = gain('cardio', A.dist / 22); A.over = 1.2; A.msg = `🫀 ${A.dist.toFixed(0)} m run · CARDIO ${F.cardio.toFixed(1)} (+${g.toFixed(1)})`; if (ctx.onWorkout) ctx.onWorkout('tread', inZone); } }
    if (A.kind === 'hoops') { if (A.move > 0) A.move = Math.max(0, A.move - dt); if (A.fly) stepBall(dt); }
    draw();
  }

  // runs after the normal walk animation: lock the body onto the machine and do the rep
  function pose(me) {
    if (!A) return; const st = A.st, y0 = st.y0 != null ? st.y0 : (A.oy || 0);
    if (A.custom) { posePerson(me, A.pose || 'sit', A.lift, st, y0); return; }
    for (const o of [barbell, ...bells, ball]) o.visible = false;
    if (A.kind === 'tread') { me.root.rotation.order = 'XYZ'; me.root.rotation.set(0, st.yaw || 0, 0); me.root.position.set(st.x, y0 + (st.deck || .56), st.z); pl.x = st.x; pl.z = st.z; return; }
    if (A.kind === 'hoops') {
      const H = st.hoop, k = A.move > 0 ? 1 - A.move / .6 : 1, x = lerp(A.from ? A.from.x : A.spot.x, A.spot.x, k), z = lerp(A.from ? A.from.z : A.spot.z, A.spot.z, k);
      pl.x = x; pl.z = z; const yaw = Math.atan2(H.x - x, H.z - z); pl.yaw = yaw;
      if (A.move > 0) { me.root.rotation.order = 'XYZ'; me.root.rotation.set(0, yaw, 0); me.root.position.set(x, y0, z); }
      else posePerson(me, 'shoot', A.fly ? 1 : A.lift, { x, z, yaw }, y0);
      ball.visible = true; if (!A.fly) { me.root.updateMatrixWorld(true); me.arms[0].hand.getWorldPosition(V); me.arms[1].hand.getWorldPosition(V2); ball.position.addVectors(V, V2).multiplyScalar(.5); ball.position.y += .1; }
      return;
    }
    const lift = A.kind === 'curl' ? (Math.sin(A.t * 3) * .5 + .5) * .3 + A.lift * .7 : Math.max(A.lift, .15);
    posePerson(me, A.kind, lift, st, y0); pl.x = st.x; pl.z = st.z;
    me.root.updateMatrixWorld(true); me.arms[0].hand.getWorldPosition(V); me.arms[1].hand.getWorldPosition(V2);
    if (A.kind === 'bench' || A.kind === 'pullup') { if (A.kind === 'bench') { barbell.visible = true; barbell.position.addVectors(V, V2).multiplyScalar(.5); barbell.rotation.set(0, (st.yaw || 0) + Math.PI / 2, 0); } }
    else if (A.kind === 'curl') { bells[0].visible = bells[1].visible = true; bells[0].position.copy(V); bells[1].position.copy(V2); bells[0].rotation.y = bells[1].rotation.y = st.yaw || 0; }
  }

  addEventListener('keydown', (e) => {
    if (A) {
      if (['Space', 'KeyE', 'KeyF', 'Enter'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat || A.kind === 'tread') tap(); }
      else if (e.code === 'Escape' || e.code === 'KeyQ') { e.preventDefault(); e.stopImmediatePropagation(); stop(); }
      return;
    }
    if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat && (!ctx.canStart || ctx.canStart())) { const st = near(); if (st) { e.preventDefault(); e.stopImmediatePropagation(); start(st); } }
  }, true);

  return {
    add, target, start, stop, update, pose, tap, F, ST, near, label,
    get active() { return !!A; }, get session() { return A; },
    animSp: () => (A && A.kind === 'tread' ? A.speed : A && A.kind === 'hoops' && A.move > 0 ? 3 : 0),
    punchMul: () => 1 + F.str / 100 * .8,
    runMul: () => 1 + F.cardio / 100 * .3,
  };
}
