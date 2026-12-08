/* Dream City side missions: shoot-out style jobs with their own armed NPCs.
   OPERATION TAKEOVER  storm a rival crew's stash spot in waves, beat their lieutenant, hold the spot -> the district is yours
   DEAL GONE WRONG     a deal in a lot turns into an ambush: survive 3 waves
   HIT CONTRACT        take out a target and his bodyguards before he gets away
   ARMORED TRUCK       drop the guards, grab the cash bags, then lose the cops
   HOLD THE BLOCK      waves of attackers try to take one of your corners
   Enemies are local to your game. They behave like other shootable NPCs (gangHit) and hurt you through ck.hurtMe. */
import { THREE, makePerson, animPerson, wrapA } from '../games/citykit/citykit.js?v=46';
import { inShop } from './shops.js?v=22';

export const MISSIONS = {
  optake: { name: 'OPERATION TAKEOVER', icon: '🏴', pay: 1500, desc: "Storm a rival crew's stash spot. Clear 2 waves, drop their lieutenant, hold the spot. The district becomes yours." },
  deal: { name: 'DEAL GONE WRONG', icon: '💼', pay: 900, desc: 'Meet a buyer in a lot. It is a setup. Survive 3 waves of shooters.' },
  hit: { name: 'HIT CONTRACT', icon: '🎯', pay: 1200, desc: 'Take out the mark before he escapes. He has bodyguards. Bonus if you do it fast.' },
  truck: { name: 'ARMORED TRUCK', icon: '🚚', pay: 2000, desc: 'Drop the guards, grab 3 cash bags, then lose the cops (3 stars).' },
  bank: { name: 'BANK ROBBERY', icon: '🏦', pay: 3200, desc: 'Match the vault symbols at Dream City Bank, grab three cash bags, lose the cops, and deliver the haul.' },
  defend: { name: 'HOLD THE BLOCK', icon: '🛡️', pay: 1000, desc: 'Attackers come for one of your corners in 4 waves. Your crew helps hold the ring. Call more backup for $300.' },
};

export const DEFEND_BACKUP_COST = 300;

export function installMissions(C) {
  const { scene, city, pl, ck, SAVE, save, toast, paintCash, DISTRICTS, TURF, claim, myCrew, paintTurf, RIVALS, chatter, feed } = C;
  const rnd = (a, b) => a + Math.random() * (b - a), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const MEN = [], ALLIES = [], props = [], tracers = [];
  let M = null;   // the running mission
  const tmat = new THREE.MeshBasicMaterial({ color: '#ffcf6a' });
  let crewTracerMat;
  const ME = () => ({ x: pl.car ? C.carPos().x : pl.x, z: pl.car ? C.carPos().z : pl.z });
  const vaultSymbols = [
    { name: 'DIAMOND', glyph: '◇', color: '#60dbff' },
    { name: 'CIRCLE', glyph: '○', color: '#ff8aaf' },
    { name: 'TRIANGLE', glyph: '△', color: '#ffcf62' },
  ];

  function freeSpot(cx, cz, r0, r1) { let p = null;
    for (let k = 0; k < 30; k++) { const a = rnd(0, 6.28), r = rnd(r0, r1); p = { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r }; const q = { x: p.x, z: p.z }; city.collide(q, 0.5, 0); if (Math.hypot(q.x - p.x, q.z - p.z) < .05 && !inShop(p.x, p.z)) return p; }
    return p; }
  function tracer(a, b, friendly = false) { const len = Math.hypot(b.x - a.x, b.z - a.z); if (len < .1) return; const m = new THREE.Mesh(new THREE.BoxGeometry(.035, .035, len), friendly ? (crewTracerMat ||= new THREE.MeshBasicMaterial({ color: '#8eebca' })) : tmat); m.position.set((a.x + b.x) / 2, 1.3, (a.z + b.z) / 2); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); scene.add(m); tracers.push({ m, t: .07 }); }
  function prop(obj) { scene.add(obj); props.push(obj); return obj; }
  const box = (w, h, d, col, x, y, z, solid) => { const m = prop(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col, roughness: .8 }))); m.position.set(x, y, z); m.castShadow = true; if (solid) { const s = city.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + h / 2, 'mission'); m.userData.solid = s; } return m; };
  function beacon(x, z, col) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .22, depthWrite: false })); b.position.y = 20; g.add(b);
    const r = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.8, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = .32; g.add(r); g.position.set(x, 0, z); return prop(g); }

  /* ---------- enemies ---------- */
  function enemy(x, z, o = {}) {
    const col = o.col || '#c0392b';
    const p = makePerson({ hair: o.boss ? 'locs' : 'fade', hairCol: o.hair || '#111', top: o.top || (o.boss ? 'jacket' : 'hoodie'), topCol: col, topCol2: '#ffffff', pants: o.pants || '#17181d', shoes: '#f2f2f2', skin: o.skin ?? Math.floor(Math.random() * 6), cap: !o.boss && Math.random() < .5, capCol: col, chain: !!o.boss, chainT: 'cuban' });
    const gun = o.gun || (Math.random() < .35 ? 'smg' : 'pistol'), gm = ck.makeGun(gun); gm.scale.setScalar(2); gm.rotation.x = Math.PI / 2; gm.position.set(0, -.06, 0); p.arms[0].hand.add(gm); gm.visible = false;
    if (o.boss) p.root.scale.setScalar(1.12);
    if (o.label) { const t = ck.tagSprite(o.label, '#1a0508', '#ff4d5e', 2.2); t.position.y = 2.35; p.root.add(t); }
    p.root.position.set(x, city.groundAt(x, z), z); scene.add(p.root);
    const hp = o.hp || 55;
    const m = { p, g: gm, x, z, yaw: rnd(0, 6.28), hp, maxhp: hp, dmg: o.dmg || 7, cd: rnd(.6, 1.6), down: 0, sp: 0, aim: false, alert: !!o.alert, post: { x, z }, role: o.role || 'goon', boss: !!o.boss, mark: !!o.mark, gang: true,
      rate: gun === 'smg' ? .45 : gun === 'shotgun' ? 1.3 : gun === 'rifle' ? .7 : 1.05,
      gangHit(dmgIn) { if (this.down > 0 || this.dead) return; this.flinch = .25; this.hp -= dmgIn; alertAll(); if (this.hp <= 0) killMan(this); } };
    MEN.push(m); return m;
  }
  function killMan(m, byCrew = false) { m.dead = true; m.down = 1; m.g.visible = false; m.p.root.rotation.x = -Math.PI / 2; m.p.root.position.y = city.groundAt(m.x, m.z) + .35;
    if (!byCrew) C.onNpcLoot?.(m, m.boss ? 'officer' : 'street');
    const bounty = m.boss ? 250 : m.mark ? 0 : 40; if (bounty && !byCrew) { SAVE.cash += bounty; paintCash(); save(); toast(`${m.boss ? 'Lieutenant' : 'Enemy'} down +$${bounty}`, 900); }
    setTimeout(() => { scene.remove(m.p.root); const i = MEN.indexOf(m); if (i >= 0) MEN.splice(i, 1); }, 9000); }
  function alertAll() { if (!M) return; for (const m of MEN) if (!m.alert) { m.alert = true; if (Math.random() < .3) chatter.say(m.p, ['Over there!', 'It\'s a hit!', 'Light him up!', 'Get him!'][Math.floor(Math.random() * 4)]); } }
  const alive = (f) => MEN.filter((m) => !m.dead && (!f || f(m)));

  function step(m, dt, tx, tz, spd) {
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz); if (d < .5) { m.sp = 0; return; }
    let ux = dx / d, uz = dz / d; if (m.stuck > 1) { const s = m.side || 1; const sx = -uz * s, sz = ux * s; ux = ux * .3 + sx; uz = uz * .3 + sz; const n = Math.hypot(ux, uz); ux /= n; uz /= n; }
    const v = Math.min(spd, d / dt), p = { x: m.x + ux * v * dt, z: m.z + uz * v * dt }; city.collide(p, .4, 0); if (inShop(p.x, p.z)) { p.x = m.x; p.z = m.z; }
    const moved = Math.hypot(p.x - m.x, p.z - m.z); m.stuck = moved < v * dt * .3 ? (m.stuck || 0) + dt : 0; if (m.stuck > 3) { m.side = -(m.side || 1); m.stuck = 0; }
    m.x = p.x; m.z = p.z; m.sp = v; m.yaw += wrapA(Math.atan2(ux, uz) - m.yaw) * Math.min(1, dt * 10);
  }
  // shooting AI: keep a fighting distance, strafe, shoot when there is line of sight
  function think(m, dt) {
    if (m.flinch > 0) { m.flinch -= dt; m.sp = 0; return; }
    const me = ME(), d = dist(m, me), sees = d < 40 && !city.blocked(m.x, m.z, me.x, me.z, 1.4);
    if (!m.alert && (d < (m.mark ? 18 : 24) && sees)) alertAll();
    if (m.mark && m.alert) { const away = M.escape; step(m, dt, away.x, away.z, 5.2); m.aim = false; return; }   // the mark runs for it
    if (!m.alert) { // idle: hang around the post
      m.wait = (m.wait || 0) - dt; if (m.wait <= 0) { m.wait = rnd(3, 7); const a = rnd(0, 6.28), r = rnd(0, 4); m.wx = m.post.x + Math.cos(a) * r; m.wz = m.post.z + Math.sin(a) * r; }
      if (m.wx !== undefined && Math.hypot(m.wx - m.x, m.wz - m.z) > .8) step(m, dt, m.wx, m.wz, 1.3); else m.sp = 0; m.aim = false; return; }
    if (m.goal && M && M.kind === 'defend') {   // attackers push into the ring, shooting on the way
      const g = M.site; if (dist(m, g) > 2.5) step(m, dt, g.x + (m.ox || 0), g.z + (m.oz || 0), 3.4); else m.sp = 0;
    } else {
      const want = m.boss ? 9 : 13, side = (m.id || 1) % 2 ? 1 : -1;
      if (d > want + 6 || !sees) step(m, dt, me.x, me.z, m.boss ? 2.6 : 3.4);
      else if (d < want - 5) step(m, dt, m.x - (me.x - m.x), m.z - (me.z - m.z), 2.6);
      else { const ax = me.x - m.x, az = me.z - m.z, n = Math.hypot(ax, az) || 1; step(m, dt, m.x - az / n * side * 3, m.z + ax / n * side * 3, 1.8); }
    }
    m.aim = sees; if (sees) m.yaw += wrapA(Math.atan2(me.x - m.x, me.z - m.z) - m.yaw) * Math.min(1, dt * 12);
    m.cd -= dt;
    if (sees && m.cd <= 0 && d < 34 && !ck.K.dead && !pl.car) {
      m.cd = m.rate * rnd(.85, 1.3); const miss = rnd(.4, 1.4) * (1 + d / 18);
      tracer({ x: m.x, z: m.z }, { x: me.x + rnd(-miss, miss) * .5, z: me.z + rnd(-miss, miss) * .5 });
      const moving = Math.hypot(pl.vx || 0, pl.vz || 0) > 3, chance = (m.boss ? .5 : .32) * (moving ? .6 : 1) * Math.max(.35, 1 - d / 40);
      if (Math.random() < chance) ck.hurtMe(m.dmg);
    }
  }

  /* ---------- Hold the Block: verified approaches and friendly NPCs ---------- */
  function defenseSpot(s, offset, ranges, reserve = []) {
    for (const radius of ranges) for (let k = 0; k < 12; k++) {
      const angle = (offset + k * 5) * Math.PI / 6;
      const p = { x: s.x + Math.cos(angle) * radius, z: s.z + Math.sin(angle) * radius };
      const q = city.collide({ ...p }, .52, 0);
      if (dist(p, q) >= .04 || inShop(p.x, p.z) || city.blocked(p.x, p.z, s.x, s.z, 1.25)) continue;
      if (reserve.some(o => !o.dead && dist(o, p) < 1.15)) continue;
      return p;
    }
    return null;
  }
  function reinforce(n, paid) {
    const pending = [];
    for (let i = 0; i < n; i++) {
      const spot = defenseSpot(M.site, ALLIES.length + i * 3, [5, 7, 3.5, 9], ALLIES.concat(pending));
      if (!spot) return false; // Do not charge for an incomplete squad.
      pending.push(spot);
    }
    const col = SAVE.crewCol || '#79deae';
    for (const [i, spot] of pending.entries()) {
      const p = makePerson({ skin: (ALLIES.length + i) % 6, hair: 'fade', top: 'hoodie', topCol: col, pants: '#263648', cap: true, capCol: '#222631' });
      const g = ck.makeGun('pistol');
      g.scale.setScalar(2);
      g.rotation.x = Math.PI / 2;
      g.position.set(0, -.06, 0);
      p.arms[0].hand.add(g);
      g.visible = false;
      p.root.position.set(spot.x, city.groundAt(spot.x, spot.z), spot.z);
      p.root.name = paid ? 'Hold the Block backup' : 'Hold the Block defender';
      scene.add(p.root);
      ALLIES.push({ ...spot, p, g, paid, cd: .6 + i * .4, yaw: 0 });
    }
    return true;
  }
  function backupInfo() {
    if (M?.kind !== 'defend') return null;
    const available = M.stage === 'fight' && !M.backup && !ck.K.dead && !ck.custody?.() && dist(ME(), M.site) < 70;
    return { cost: DEFEND_BACKUP_COST, available, arrived: !!M.backup, affordable: SAVE.cash >= DEFEND_BACKUP_COST };
  }
  function callBackup() {
    const info = backupInfo();
    if (!info) return false;
    if (!info.available) { toast(info.arrived ? 'Backup is already on the block.' : 'Get to the block before calling backup.', 1800); return false; }
    if (!info.affordable) { toast('You need $300 Dream Cash for backup.', 1800); return false; }
    if (!reinforce(3, true)) { toast('Backup couldn’t get in. No cash was taken.', 2000); return false; }
    M.backup = true;
    SAVE.cash -= DEFEND_BACKUP_COST;
    save(); paintCash();
    return true;
  }
  function crewTick(dt) {
    const list = alive(m => m.goal);
    for (const a of ALLIES) {
      let target = null, best = 27;
      for (const m of list) {
        if (m.dead) continue;
        const d = dist(a, m);
        if (d < best && !city.blocked(a.x, a.z, m.x, m.z, 1.3)) { best = d; target = m; }
      }
      a.cd -= dt;
      if (target) {
        a.yaw += wrapA(Math.atan2(target.x - a.x, target.z - a.z) - a.yaw) * Math.min(1, dt * 9);
        if (a.cd <= 0) {
          a.cd = a.paid ? rnd(.8, 1.3) : rnd(1.45, 1.95);
          tracer(a, target, true);
          target.hp -= a.paid ? 12 : 8;
          if (target.hp <= 0) killMan(target, true);
        }
      }
      a.g.visible = Boolean(target);
      a.p.root.rotation.y = a.yaw;
      animPerson(a.p, 0, dt, Boolean(target));
    }
  }
  function keepAttackerReachable(m, dt) {
    const s = M.site, d = dist(m, s), hasBody = Boolean(m.p.root.parent) && m.p.root.visible;
    if (!Number.isFinite(m.bestApproach)) m.bestApproach = d;
    if (d < m.bestApproach - .7) { m.bestApproach = d; m.approachStall = 0; }
    else if (!Number.isFinite(d) || d > 6.5 || city.blocked(m.x, m.z, s.x, s.z, 1.3)) m.approachStall = (m.approachStall || 0) + dt;
    else m.approachStall = 0;
    if (hasBody && Number.isFinite(d) && m.approachStall < 7) return;
    const spot = (m.repositions || 0) < 2 ? defenseSpot(s, m.id || 0, [16, 12, 9], MEN) : null;
    if (spot) {
      m.repositions = (m.repositions || 0) + 1;
      m.x = spot.x; m.z = spot.z;
      m.approachStall = m.stuck = 0;
      m.bestApproach = dist(m, s);
      m.p.root.position.set(m.x, city.groundAt(m.x, m.z), m.z);
      m.p.root.visible = true;
      if (!m.p.root.parent) scene.add(m.p.root);
    } else {
      // A missing or permanently blocked actor is not a live objective.
      m.dead = true;
      scene.remove(m.p.root);
    }
  }

  /* ---------- picking a place ---------- */
  const rivalOf = (name) => RIVALS.find((r) => r.name === name);
  function nearDistrict(filter) { const me = ME(); const list = DISTRICTS.filter(filter).sort((a, b) => dist(a, me) - dist(b, me)); return list[Math.min(list.length - 1, 1)] || list[0] || DISTRICTS[0]; }

  /* ---------- start ---------- */
  function start(kind) {
    stop(); const S = MISSIONS[kind]; if (!S) return null;
    if (kind === 'bank' && !C.bank) return null;
    M = { kind, name: S.name, t: 0, stage: 'go', wave: 0, pay: S.pay, objs: [] };
    if (kind === 'optake') {
      const d = nearDistrict((q) => TURF[q.id] && rivalOf(TURF[q.id].crew)) || nearDistrict(() => true), rv = (TURF[d.id] && rivalOf(TURF[d.id].crew)) || RIVALS[Math.floor(Math.random() * RIVALS.length)];
      Object.assign(M, { site: { x: d.x, z: d.z }, d, rv, waves: 2, hold: 0, need: 10, line0: `Hit the ${rv.name} stash at ${d.name}` });
    } else if (kind === 'deal') {
      const p = city.randomSidewalk(); Object.assign(M, { site: freeSpot(p.x, p.z, 0, 6), waves: 3, line0: 'Meet the buyer at the lot' });
    } else if (kind === 'hit') {
      const p = city.randomSidewalk(); const s = freeSpot(p.x, p.z, 0, 6); const a = rnd(0, 6.28); Object.assign(M, { site: s, escape: freeSpot(s.x + Math.cos(a) * 110, s.z + Math.sin(a) * 110, 0, 10), line0: 'Find the mark' });
    } else if (kind === 'truck') {
      const p = city.randomSidewalk(); Object.assign(M, { site: freeSpot(p.x, p.z, 0, 4), bags: 0, line0: 'Hit the armored truck' });
    } else if (kind === 'bank') {
      const { cx, fz } = C.bank;
      const symbols = vaultSymbols.slice();
      const sequence = [];
      while (symbols.length) sequence.push(symbols.splice(Math.floor(Math.random() * symbols.length), 1)[0]);
      Object.assign(M, { site: { x: cx, z: fz - 2.5 }, sequence, step: 0, opened: 0, bags: 0,
        drop: { x: city.roadC(5), z: city.roadC(4) + 10 }, line0: 'Go to Dream City Bank' });
    } else if (kind === 'defend') {
      const mine = DISTRICTS.filter((q) => TURF[q.id] && TURF[q.id].crew === myCrew()); const d = mine.length ? mine.sort((a, b) => dist(a, ME()) - dist(b, ME()))[0] : nearDistrict(() => true);
      Object.assign(M, { site: { x: d.x, z: d.z }, d, waves: 4, prog: 0, line0: `Get to ${d.name}`, rv: RIVALS[Math.floor(Math.random() * RIVALS.length)] });
    }
    M.beacon = beacon(M.site.x, M.site.z, '#ff3b5c');
    if (kind === 'bank') M.beacon.userData.bankProp = true;
    toast(`${S.icon} ${S.name}: ${M.line0} (GPS set)`, 3000);
    return M;
  }
  function stop() {
    for (const m of MEN) scene.remove(m.p.root);
    MEN.length = 0;
    for (const object of props) {
      scene.remove(object);
      if (object.userData.solid) object.userData.solid.h = 0;
      if (object.userData.bankProp) {
        object.traverse(part => {
          if (!part.isMesh) return;
          part.geometry.dispose();
          part.material.map?.dispose();
          part.material.dispose();
        });
      }
    }
    props.length = 0;
    for (const ally of ALLIES) scene.remove(ally.p.root);
    ALLIES.length = 0;
    for (const tracer of tracers) {
      scene.remove(tracer.m);
      tracer.m.geometry.dispose();
    }
    tracers.length = 0;
    M = null;
  }

  function bankProp(object) {
    object.userData.bankProp = true;
    return prop(object);
  }
  function bankPart(w, h, d, color, x, y, z, glow = false) {
    const material = glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .48 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    return mesh;
  }
  function setUpBank() {
    const { cx, bz } = C.bank;
    const x = cx + 9.2, z = bz - 1.12;
    const vault = bankProp(new THREE.Group());
    vault.name = 'Bank mission cash vault';
    vault.position.set(x, .3, z);
    vault.add(bankPart(3.5, 2.3, .10, '#1a2930', 0, 1.15, .34));
    for (const side of [-1, 1]) {
      vault.add(bankPart(.20, 2.3, .82, '#51626d', side * 1.65, 1.15, 0));
      vault.add(bankPart(3.4, .17, .82, '#51626d', 0, side > 0 ? 2.23 : .10, 0));
    }
    vault.add(bankPart(3.15, .08, .67, '#667781', 0, .66, -.025));
    const door = new THREE.Group();
    door.position.set(-1.56, 0, -.43);
    door.add(bankPart(3.12, 2.04, .18, '#66717d', 1.56, 1.15, 0),
      bankPart(.45, .34, .12, '#1b252c', 2.65, 1.15, -.13),
      bankPart(.06, 1.75, .05, '#8da6b1', 1.56, 1.15, -.12));
    vault.add(door);
    M.door = door;
    M.bagsAt = [-1, 0, 1].map(offset => {
      const bag = new THREE.Group(), bx = offset * .99;
      bag.name = 'Bank cash bag';
      bag.position.set(bx, .83, -.13);
      bag.add(bankPart(.58, .27, .36, '#25725b', 0, 0, 0), bankPart(.23, .11, .06, '#b6c98b', 0, .13, -.15));
      vault.add(bag);
      return { x: x + bx, z: z - 1.38, m: bag, got: false };
    });
    M.pads = vaultSymbols.map((symbol, i) => {
      const px = x + (i - 1) * 1.55, pz = z - 2.85;
      const pad = bankProp(new THREE.Group());
      pad.name = 'Vault symbol ' + symbol.name;
      pad.position.set(px, .3, pz);
      const lamp = bankPart(.66, .10, .55, symbol.color, 0, .08, 0, true);
      pad.add(bankPart(.82, .13, .68, '#283640', 0, 0, 0), lamp);
      bankProp(ck.sign(symbol.glyph, px, 1.23, pz, .96, '#182633', symbol.color, Math.PI));
      return { x: px, z: pz, symbol, lamp, got: false };
    });
    M.beacon.visible = false;
    M.stage = 'vault';
  }

  function bankTarget() {
    if (M?.kind !== 'bank' || !C.canUseBank() || !C.bank.inside(pl.x, pl.z)) return null;
    if (M.stage === 'vault') {
      const pad = M.pads.find(p => dist(p, pl) < .76);
      if (!pad) return null;
      return { name: 'VAULT · ' + pad.symbol.name, use() {
        if (pad.got || M.alarm <= 0) return;
        if (M.alarm === undefined) {
          M.alarm = 75;
          ck.crime(3, 'Dream City Bank robbery', 'bank-heist');
          toast('Vault alarm · 75 seconds to collect the cash');
        }
        if (pad.symbol !== M.sequence[M.step]) {
          M.alarm -= 5;
          M.step = 0;
          for (const p of M.pads) { p.got = false; p.lamp.material.color.set(p.symbol.color); }
          toast('Wrong symbol · sequence reset, 5 seconds lost');
          return;
        }
        pad.got = true;
        pad.lamp.material.color.set('#66fda0');
        if (++M.step === M.sequence.length) { M.stage = 'loot'; toast('Vault open · collect all three cash bags'); }
      } };
    }
    if (M.stage === 'loot' && M.opened > .74) {
      const bag = M.bagsAt.find(b => !b.got && dist(b, pl) < .67);
      if (!bag) return null;
      return { name: 'TAKE CASH BAG', use() {
        if (bag.got || M.alarm <= 0) return;
        bag.got = true;
        bag.m.visible = false;
        M.bags++;
        if (M.bags === M.bagsAt.length) {
          M.stage = 'getaway';
          if (ck.police.stars < 3) ck.police.crime(3 - ck.police.stars, 'Bank cash taken');
          toast('Haul collected · leave the bank and lose the cops');
        }
      } };
    }
    return null;
  }

  function bankTick(dt, me) {
    if (M.stage === 'go') {
      if (C.bank.inside(me.x, me.z) && C.canUseBank()) setUpBank();
      return { line: M.line0, target: M.site };
    }
    if (M.stage === 'vault' || M.stage === 'loot') {
      if (M.alarm !== undefined) M.alarm -= dt;
      if (M.alarm <= 0) return { done: false, msg: 'THE VAULT LOCKED DOWN' };
      const timer = M.alarm === undefined ? '' : ` · ${Math.ceil(M.alarm)}s`;
      if (M.stage === 'vault') {
        const next = M.pads.find(p => p.symbol === M.sequence[M.step]);
        return { line: `MATCH ${next.symbol.glyph} ${next.symbol.name} · ${M.step}/3${timer}`, target: next };
      }
      M.opened = Math.min(1, M.opened + dt * 1.9);
      M.door.rotation.y = M.opened * 1.95;
      return { line: `TAKE THE CASH · ${M.bags}/3${timer}`, target: M.bagsAt.find(b => !b.got) };
    }
    if (M.stage === 'getaway') {
      if (dist(me, M.site) < 65 || ck.police.stars) return { line: ck.police.stars ? `LOSE THE COPS · ${ck.police.stars}★` : 'GET CLEAR OF THE BANK', target: null };
      M.stage = 'drop';
      M.beacon = beacon(M.drop.x, M.drop.z, '#62efae');
      M.beacon.userData.bankProp = true;
    }
    if (ck.police.stars) return { line: `LOSE THE COPS · ${ck.police.stars}★`, target: null };
    const distance = dist(me, M.drop);
    if (distance < 4 && pl.y < 1.1) return { done: true, msg: 'BANK HAUL DELIVERED' };
    return { line: `DELIVER THE HAUL · ${Math.round(distance)}m`, target: M.drop };
  }

  /* ---------- the site when you arrive ---------- */
  let UID = 1;
  function setUp() {
    const s = M.site, kind = M.kind; M.stage = 'fight';
    const rv = M.rv || RIVALS[Math.floor(Math.random() * 3)], col = rv.col;
    if (kind === 'optake') {
      for (const [dx, dz] of [[-2, -1.5], [2.2, 1.2], [-1, 2.4]]) box(1.4, 1.1, 1.4, '#6b4a2a', s.x + dx, .8, s.z + dz, true);   // stash crates (cover)
      for (let k = 0; k < 5; k++) { const p = freeSpot(s.x, s.z, 3, 9); enemy(p.x, p.z, { col, hair: rv.hair, skin: rv.skin }).id = UID++; }
      M.wave = 1; feed && feed(`You hit the ${rv.name} at ${M.d.name}`);
    } else if (kind === 'deal') {
      box(4.6, 1.8, 2, '#1d1f24', s.x + 3, 1.1, s.z, true); box(1.2, .6, .8, '#c9a227', s.x, .55, s.z, false);   // the buyer's van + the briefcase
      for (let k = 0; k < 3; k++) { const p = freeSpot(s.x, s.z, 3, 6); const m = enemy(p.x, p.z, { col: '#2b2b2b', top: 'suit', gun: 'pistol' }); m.id = UID++; }
      M.wave = 0; M.betray = 3.5; toast('The buyer is here... something feels off', 2200);
    } else if (kind === 'hit') {
      const mk = enemy(s.x, s.z, { col: '#f5f5f5', top: 'suit', hp: 120, mark: true, label: '🎯 THE MARK', gun: 'pistol' }); mk.id = UID++; M.mark = mk;
      for (let k = 0; k < 3; k++) { const p = freeSpot(s.x, s.z, 2, 5); enemy(p.x, p.z, { col: '#111111', top: 'suit', hp: 75, gun: k ? 'pistol' : 'smg', dmg: 8 }).id = UID++; }
    } else if (kind === 'truck') {
      const tr = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 5.4), new THREE.MeshStandardMaterial({ color: '#4a5a4a', roughness: .5, metalness: .4 })); body.position.y = 1.5; tr.add(body);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.6, 1.6), new THREE.MeshStandardMaterial({ color: '#3a483a', roughness: .5, metalness: .4 })); cab.position.set(0, 1.1, 3.3); tr.add(cab);
      for (const [wx, wz] of [[-1.2, -1.8], [1.2, -1.8], [-1.2, 2.6], [1.2, 2.6]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .35, 14), new THREE.MeshStandardMaterial({ color: '#111' })); w.rotation.z = Math.PI / 2; w.position.set(wx, .5, wz); tr.add(w); }
      tr.position.set(s.x, .25, s.z); prop(tr); const sol = city.solid(s.x - 1.3, s.z - 2.8, s.x + 1.3, s.z + 4.2, 2.8, 'mission'); tr.userData.solid = sol;
      for (let k = 0; k < 5; k++) { const p = freeSpot(s.x, s.z, 3, 7); enemy(p.x, p.z, { col: '#2c3e50', top: 'jacket', hp: 80, gun: k < 2 ? 'rifle' : 'pistol', dmg: 9 }).id = UID++; }
      M.bagsAt = [0, 1, 2].map((k) => { const a = k * 2.1, x = s.x + Math.cos(a) * 3.4, z = s.z - 3.6 + Math.sin(a) * 1.2; const b = prop(new THREE.Mesh(new THREE.SphereGeometry(.38, 10, 8), new THREE.MeshStandardMaterial({ color: '#2f6b2f', roughness: .9 }))); b.scale.y = .8; b.position.set(x, .6, z); b.visible = false; return { x, z, m: b, got: false }; });
    } else if (kind === 'defend') { M.wave = 0; M.gap = 4; reinforce(2, false); toast(ALLIES.length ? 'Your crew is here. Hold the ring!' : 'Get in the ring. Here they come.', 2000); }
  }
  function nextWave() {
    const s = M.site, rv = M.rv || RIVALS[0]; M.wave++;
    if (M.kind === 'optake') {
      if (M.wave === M.waves + 1) { const p = freeSpot(s.x, s.z, 14, 22); const b = enemy(p.x, p.z, { col: rv.col, hair: rv.hair, skin: rv.skin, boss: true, hp: 320, dmg: 12, gun: 'shotgun', alert: true, label: `${rv.name} LIEUTENANT` }); b.id = UID++; chatter.say(b.p, 'You picked the wrong block!'); toast('⚠ Their LIEUTENANT showed up!', 2400); for (let k = 0; k < 2; k++) { const q = freeSpot(s.x, s.z, 16, 24); enemy(q.x, q.z, { col: rv.col, hair: rv.hair, alert: true }).id = UID++; } return; }
      for (let k = 0; k < 4 + M.wave; k++) { const p = freeSpot(s.x, s.z, 22, 32); enemy(p.x, p.z, { col: rv.col, hair: rv.hair, skin: rv.skin, alert: true, hp: 55 + M.wave * 10 }).id = UID++; } toast(`Backup incoming: wave ${M.wave}`, 1800);
    } else if (M.kind === 'deal') {
      const n = 3 + M.wave * 2; for (let k = 0; k < n; k++) { const p = freeSpot(s.x, s.z, 20, 30); enemy(p.x, p.z, { col: '#2b2b2b', top: k % 3 ? 'hoodie' : 'suit', alert: true, hp: 50 + M.wave * 12, gun: M.wave >= 3 && k < 2 ? 'rifle' : undefined }).id = UID++; } toast(`Wave ${M.wave} of ${M.waves}`, 1600);
    } else if (M.kind === 'defend') {
      const n = 3 + M.wave; for (let k = 0; k < n; k++) { const p = defenseSpot(s, k * 2 + M.wave, [24, 19, 14, 10], MEN); if (!p) continue; const m = enemy(p.x, p.z, { col: rv.col, hair: rv.hair, skin: rv.skin, alert: true, hp: 50 + M.wave * 10 }); m.id = UID++; m.goal = true; m.ox = rnd(-1.5, 1.5); m.oz = rnd(-1.5, 1.5); }
      toast(`${rv.name} wave ${M.wave} of ${M.waves}`, 1800);
    }
  }

  /* ---------- per frame: returns { line, target } or { done: true/false, msg } ---------- */
  function tick(dt) {
    for (let i = tracers.length - 1; i >= 0; i--) { tracers[i].t -= dt; if (tracers[i].t <= 0) { scene.remove(tracers[i].m); tracers[i].m.geometry.dispose(); tracers.splice(i, 1); } }
    if (!M) return null;
    M.t += dt; const me = ME(), s = M.site, dS = dist(me, s);
    if (M.beacon) { M.beacon.children[1].rotation.z += dt; M.beacon.children[0].material.opacity = .16 + .08 * Math.sin(M.t * 4); }
    for (const m of MEN) { if (m.dead) continue; if (M.kind === 'defend' && m.goal) keepAttackerReachable(m, dt); if (m.dead) continue; think(m, dt); m.g.visible = m.aim; animPerson(m.p, m.sp, dt, m.aim, false, false, 0); m.p.root.position.set(m.x, city.groundAt(m.x, m.z), m.z); m.p.root.rotation.y = m.yaw; }
    if (ck.K.dead) return { done: false, msg: 'YOU GOT DROPPED' };
    if (M.kind === 'bank') return bankTick(dt, me);
    if (M.stage === 'go') { if (dS < 70) setUp(); return { line: `${M.line0} · ${Math.round(dS)}m`, target: s }; }
    if (dS > 160 && M.kind !== 'truck' && M.kind !== 'hit') return { done: false, msg: 'YOU LEFT THE JOB' };
    const left = alive((m) => !m.mark).length;
    if (M.kind === 'optake') {
      if (left === 0 && M.wave <= M.waves) { nextWave(); return { line: 'Clear them out', target: s }; }
      if (M.wave > M.waves && left === 0) {   // all clear: hold the stash
        const inside = dS < 3.8 && !pl.car; M.beacon.children[1].material.color.set(inside ? '#7dff6a' : '#ffd60a');
        if (inside) M.hold += dt; else M.hold = Math.max(0, M.hold - dt * .5);
        const pct = Math.min(100, Math.round(M.hold / M.need * 100));
        if (M.hold >= M.need) { claim(M.d.id, myCrew(), SAVE.crewCol, true); paintTurf(); return { done: true, msg: `${M.d.name.toUpperCase()} TAKEN` }; }
        return { line: `HOLD THE STASH ${'▮'.repeat(Math.round(pct / 10))}${'▯'.repeat(10 - Math.round(pct / 10))} ${pct}%`, target: s };
      }
      return { line: `${M.wave > M.waves ? 'LIEUTENANT' : 'WAVE ' + M.wave + '/' + M.waves} · ${left} enem${left === 1 ? 'y' : 'ies'} left`, target: s };
    }
    if (M.kind === 'deal') {
      if (M.betray > 0 && MEN.some((m) => m.alert || m.dead)) { M.betray = 0; toast('💥 It was a setup! Survive!', 2000); }
      if (M.betray > 0) { if (dS < 6) { M.betray -= dt; if (M.betray <= 0) { alertAll(); chatter.say(MEN[0] && MEN[0].p, 'Nothing personal!'); toast('💥 SETUP! Survive!', 2000); } } return { line: dS < 6 ? 'Waiting on the buyer...' : 'Walk up to the buyer', target: s }; }
      if (left === 0) { if (M.wave >= M.waves) return { done: true, msg: 'YOU SURVIVED THE SETUP' }; nextWave(); }
      return { line: `SURVIVE · wave ${Math.max(1, M.wave)}/${M.waves} · ${left} shooter${left === 1 ? '' : 's'}`, target: s };
    }
    if (M.kind === 'hit') {
      const mk = M.mark; if (mk.dead) { if (M.t < 90) M.pay += 500; return { done: true, msg: M.t < 90 ? 'CLEAN HIT · FAST BONUS +$500' : 'TARGET ELIMINATED' }; }
      if (dist(mk, M.escape) < 4) return { done: false, msg: 'THE MARK GOT AWAY' };
      return { line: mk.alert ? `🎯 HE'S RUNNING! ${Math.round(dist(mk, M.escape))}m from escaping` : `Find the mark · ${Math.round(dist(me, mk))}m`, target: mk };
    }
    if (M.kind === 'truck') {
      if (M.stage === 'fight') { if (left === 0) { M.stage = 'bags'; for (const b of M.bagsAt) b.m.visible = true; toast('Guards down. Grab the cash bags!', 2000); } return { line: `Drop the truck guards · ${left} left`, target: s }; }
      if (M.stage === 'bags') { for (const b of M.bagsAt) if (!b.got && dist(me, b) < 1.6 && !pl.car) { b.got = true; b.m.visible = false; M.bags++; toast(`💰 Bag ${M.bags}/3`, 900); }
        const next = M.bagsAt.find((b) => !b.got); if (!next) { M.stage = 'heat'; ck.police.crime(3, 'Armored truck robbery'); if (ck.police.stars) toast('🚨 3 STARS. Lose the cops to get paid!', 2600); return { line: 'Lose the cops!', target: null }; }
        return { line: `Grab the cash bags · ${M.bags}/3`, target: next }; }
      if (M.stage === 'heat') { if (ck.police.stars <= 0) return { done: true, msg: 'CLEAN GETAWAY' }; return { line: `LOSE THE COPS · ${ck.police.stars}★`, target: null }; }
    }
    if (M.kind === 'defend') {
      M.crewRetry = (M.crewRetry || 0) - dt;
      if (ALLIES.length < 2 && M.crewRetry <= 0) { M.crewRetry = 1.5; reinforce(2 - ALLIES.length, false); }
      crewTick(dt);
      const att = alive((m) => m.goal), inRing = att.filter((m) => dist(m, s) < 7).length, plIn = dS < 8 && !pl.car;
      M.prog = Math.max(0, Math.min(100, M.prog + dt * (inRing ? 6 * inRing - (plIn ? 5 : 0) - Math.min(5, ALLIES.length * 1.25) : -5)));
      if (M.prog >= 100) return { done: false, msg: `${M.d.name.toUpperCase()} WAS TAKEN` };
      if (!att.length) { M.gap -= dt; if (M.gap <= 0) { if (M.wave >= M.waves) return { done: true, msg: `${M.d.name.toUpperCase()} HELD` }; nextWave(); M.gap = 5; } }
      const pct = Math.round(M.prog);
      return { line: att.length ? `WAVE ${M.wave}/${M.waves} · ${att.length} attacker${att.length === 1 ? '' : 's'} · threat ${pct}%` : M.wave ? `Wave cleared · next in ${Math.ceil(M.gap)}s` : `Get set · ${Math.ceil(M.gap)}s`, target: s };
    }
    return null;
  }
  const targets = () => MEN.filter((m) => !m.dead);
  const dots = () => MEN.filter((m) => !m.dead).map((m) => ({ x: m.x, z: m.z, c: m.mark ? '#ffd60a' : m.boss ? '#ff00aa' : '#ff3b30', r: m.boss || m.mark ? 6 : 4 }));
  return { start, stop, tick, targets, dots, bankTarget, backupInfo, callBackup, get active() { return M; }, MEN };
}
