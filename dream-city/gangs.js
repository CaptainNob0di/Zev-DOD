/* Dream City crews: rival NPC crews that raid territory, defenders that hold yours, and crew upgrades. */
import { THREE, makePerson, animPerson, wrapA } from '../games/citykit/citykit.js?v=20';

export const RIVALS = [
  { name: 'NEON VIPERS', col: '#39ff14', hair: '#111111', skin: 2 },
  { name: 'IRON KINGS', col: '#ff3b30', hair: '#e8e2d0', skin: 5 },
  { name: 'NIGHT OWLS', col: '#b36bff', hair: '#2a1a10', skin: 0 },
];
const UPG = {
  rec:   { ic: '🧍', name: 'Recruits',  base: 500, max: 4, now: (l) => `${2 + l} defenders per district`, next: (l) => `${3 + l} per district` },
  armor: { ic: '🦺', name: 'Body armor', base: 600, max: 5, now: (l) => `${70 + l * 25} HP each`, next: (l) => `${95 + l * 25} HP each` },
  wpn:   { ic: '🔫', name: 'Weapons',   base: 700, max: 5, now: (l) => `${['Pistols', 'Pistols', 'SMGs', 'SMGs', 'Rifles', 'Rifles'][l]} · ${7 + l * 3} dmg`, next: (l) => `${['Pistols', 'SMGs', 'SMGs', 'Rifles', 'Rifles', 'Rifles'][l + 1]} · ${10 + l * 3} dmg` },
  watch: { ic: '🔭', name: 'Lookouts',  base: 400, max: 3, now: (l) => `${15 + l * 15}s raid warning`, next: (l) => `${30 + l * 15}s raid warning` },
  bank:  { ic: '💰', name: 'Treasury',  base: 900, max: 5, now: (l) => `$${Math.round(10 * (1 + 0.6 * l))}/min per district`, next: (l) => `$${Math.round(10 * (1 + 0.6 * (l + 1)))}/min per district` },
};
const SKINS = [0, 1, 2, 3, 4, 5];
const GUNS = ['pistol', 'pistol', 'smg', 'smg', 'rifle', 'rifle'];

export function installGangs(C) {
  const { scene, city, pl, DISTRICTS, TURF, SAVE, save, toast, feed, ck, claim, paintTurf, myCrew, paintCash, phoneBuzz } = C;
  SAVE.crewUp = Object.assign({ rec: 0, armor: 0, wpn: 0, watch: 0, bank: 0 }, SAVE.crewUp || {});
  SAVE.raids = Object.assign({ won: 0, lost: 0 }, SAVE.raids || {});
  const U = SAVE.crewUp;
  const mine = (id) => TURF[id] && TURF[id].crew === myCrew();
  const rivalOf = (name) => RIVALS.find((r) => r.name === name);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const stats = () => ({ n: 2 + U.rec, hp: 70 + U.armor * 25, dmg: 7 + U.wpn * 3, gun: GUNS[U.wpn], warn: 15 + U.watch * 15 });
  const rnd = (a, b) => a + Math.random() * (b - a);

  // rival crews start with a couple of districts of their own
  if (!Object.values(TURF).some((t) => rivalOf(t.crew))) {
    const free = DISTRICTS.filter((d) => !TURF[d.id]).sort(() => Math.random() - 0.5);
    for (const r of RIVALS) for (let k = 0; k < 2; k++) { const d = free.pop(); if (d) TURF[d.id] = { crew: r.name, col: r.col, t: Date.now() }; }
    SAVE.turf = TURF; save(); paintTurf();
  }

  /* ---------- gang members ---------- */
  const MEN = [];                       // every live ganger (defenders + raiders)
  const tracers = [];
  const tmat = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
  function tracer(a, b) { const len = Math.hypot(b.x - a.x, b.z - a.z); const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, len), tmat); m.position.set((a.x + b.x) / 2, 1.3, (a.z + b.z) / 2); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); scene.add(m); tracers.push({ m, t: 0.09 }); }

  function spawn(team, col, x, z, d, hair, skin, hp, dmg, gun) {
    const p = makePerson({ hair: 'fade', hairCol: hair || '#111', top: 'hoodie', topCol: col, topCol2: '#ffffff', pants: '#17181d', shoes: '#f2f2f2', skin: skin ?? SKINS[Math.floor(Math.random() * 6)], cap: Math.random() < 0.5, capCol: col, chain: false });
    p.aimArm = 0; const g = ck.makeGun(gun); g.scale.setScalar(2.0); g.rotation.x = Math.PI / 2; g.position.set(0, -0.06, 0); p.arms[0].hand.add(g); g.visible = false;
    p.root.position.set(x, city.groundAt(x, z), z); scene.add(p.root);
    const m = { p, g, team, col, d, x, z, hp, maxhp: hp, dmg, cd: rnd(0.4, 1.4), down: 0, tx: x, tz: z, sp: 0, yaw: rnd(0, 6.28), gang: true, aim: false,
      gangHit(dmgIn) { if (this.down > 0) return; this.hp -= dmgIn; if (this.hp <= 0) kill(this, true); } };
    MEN.push(m); return m;
  }
  function kill(m, byPlayer) { m.down = team(m) ? 25 : 8; m.p.root.rotation.x = -Math.PI / 2; m.p.root.position.y += 0.4; m.g.visible = false; if (byPlayer && m.team === 'raid') { SAVE.cash += 60; paintCash(); save(); toast('Raider down +$60', 1000); } }
  const team = (m) => m.team === 'def';
  function remove(m) { scene.remove(m.p.root); const i = MEN.indexOf(m); if (i >= 0) MEN.splice(i, 1); }
  function step(m, dt, tx, tz, spd) {
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz); if (d < 0.6) { m.sp = 0; return; }
    const v = Math.min(spd, d / dt), p = { x: m.x + dx / d * v * dt, z: m.z + dz / d * v * dt }; city.collide(p, 0.4, 0); m.x = p.x; m.z = p.z; m.sp = v; m.yaw += wrapA(Math.atan2(dx, dz) - m.yaw) * Math.min(1, dt * 10);
  }
  const edge = (d, r) => { const a = rnd(0, 6.28), p = { x: d.x + Math.cos(a) * r, z: d.z + Math.sin(a) * r }; city.collide(p, 0.5, 0); return p; };

  /* ---------- defenders ---------- */
  const spawned = new Set();   // district ids that currently have their defenders out
  function manageDefenders(dt) {
    const S = stats();
    for (const d of DISTRICTS) {
      const own = mine(d.id), near = dist(d, pl) < 110, far = dist(d, pl) > 170;
      if (own && near && !spawned.has(d.id)) {
        spawned.add(d.id);
        for (let k = 0; k < S.n; k++) { const a = k / S.n * 6.28 + 0.5, px = d.x + Math.cos(a) * 6, pz = d.z + Math.sin(a) * 6, pp = { x: px, z: pz }; city.collide(pp, 0.5, 0); const m = spawn('def', SAVE.crewCol, pp.x, pp.z, d, '#111', undefined, S.hp, S.dmg, S.gun); m.post = { x: pp.x, z: pp.z }; m.idx = k; }
      } else if ((!own || far) && spawned.has(d.id)) { spawned.delete(d.id); for (const m of MEN.filter((q) => q.team === 'def' && q.d === d)) remove(m); }
    }
    // a bigger crew (upgrade) tops up the district right away
    for (const d of DISTRICTS) if (spawned.has(d.id)) { const have = MEN.filter((q) => q.team === 'def' && q.d === d); for (let k = have.length; k < S.n; k++) { const pp = edge(d, 7); const m = spawn('def', SAVE.crewCol, pp.x, pp.z, d, '#111', undefined, S.hp, S.dmg, S.gun); m.post = { x: pp.x, z: pp.z }; } for (const m of have) { m.maxhp = S.hp; m.dmg = S.dmg; } }
  }

  /* ---------- raids ---------- */
  let RAID = null, nextRaid = rnd(50, 75), nextWar = rnd(120, 200), income = 0, bannerT = 0;
  function startRaid() {
    const owned = DISTRICTS.filter((d) => mine(d.id)); if (!owned.length || RAID) return;
    const d = owned.sort((a, b) => dist(a, pl) - dist(b, pl)).slice(0, 3)[Math.floor(Math.random() * Math.min(3, owned.length))], rv = RIVALS[Math.floor(Math.random() * RIVALS.length)], S = stats();
    RAID = { d, rv, state: 'warn', t: S.warn, prog: 0, men: [], total: 3 + Math.min(4, Math.floor(SAVE.raids.won / 3)), life: 0 };
    toast(`⚠ ${rv.name} are moving on ${d.name} in ${S.warn}s`, 3500); feed(`⚠ ${rv.name} raid ${d.name}`); phoneBuzz && phoneBuzz();
  }
  function launchRaid() {
    const R = RAID, S = stats(); R.state = 'on'; R.life = 0;
    if (dist(R.d, pl) > 170) { R.abstract = rnd(20, 35); toast(`${R.rv.name} hit ${R.d.name}!`, 2200); return; }
    for (let k = 0; k < R.total; k++) { const pp = edge(R.d, rnd(38, 55)); const m = spawn('raid', R.rv.col, pp.x, pp.z, R.d, R.rv.hair, R.rv.skin, 55 + Math.min(40, SAVE.raids.won * 4), 6 + Math.min(6, SAVE.raids.won), SAVE.raids.won > 3 ? 'smg' : 'pistol'); R.men.push(m); }
    toast(`${R.rv.name} are at ${R.d.name}! Defend it!`, 2600);
  }
  function endRaid(captured, msg) {
    const R = RAID; RAID = null; nextRaid = rnd(110, 190);
    if (captured) { claim(R.d.id, R.rv.name, R.rv.col, false); SAVE.turf = TURF; SAVE.raids.lost++; save(); toast(`✖ ${R.d.name} LOST to ${R.rv.name}`, 3200); feed(`${R.rv.name} took ${R.d.name} from you`); }
    else { const pay = 150 + R.total * 25; SAVE.cash += pay; SAVE.raids.won++; save(); paintCash(); toast(`✔ ${R.d.name} HELD · +$${pay}`, 3000); feed(`Your crew held ${R.d.name}`); }
    for (const m of R.men) setTimeout(() => remove(m), 4000);
    paintTurf();
  }
  function tickRaid(dt) {
    const R = RAID; if (!R) return; const S = stats();
    if (R.state === 'warn') { R.t -= dt; if (R.t <= 0) launchRaid(); return; }
    R.life += dt;
    const defs = MEN.filter((m) => m.team === 'def' && m.d === R.d && m.down <= 0), alive = R.men.filter((m) => m.down <= 0);
    if (R.abstract !== undefined) {
      R.abstract -= dt; if (R.abstract > 0) return;
      const dp = S.n * (1 + U.armor * 0.25 + U.wpn * 0.25) * 1.4, rp = R.total * (1 + SAVE.raids.won * 0.08); endRaid(Math.random() > dp / (dp + rp)); return;
    }
    const inRing = alive.filter((m) => dist(m, R.d) < 8).length, defNear = defs.filter((m) => dist(m, R.d) < 16).length;
    R.prog = Math.max(0, Math.min(100, R.prog + dt * (inRing ? 5 * inRing - 4 * defNear - (dist(pl, R.d) < 9 ? 6 : 0) : -4)));
    if (R.prog >= 100) endRaid(true); else if (!alive.length) endRaid(false); else if (R.life > 200) endRaid(false);
  }

  /* ---------- rival wars (abstract, keeps the map alive) ---------- */
  function tickWar() {
    const r = RIVALS[Math.floor(Math.random() * RIVALS.length)], cand = DISTRICTS.filter((d) => !mine(d.id) && (!TURF[d.id] || TURF[d.id].crew !== r.name)); if (!cand.length) return;
    const d = cand[Math.floor(Math.random() * cand.length)], from = TURF[d.id] ? TURF[d.id].crew : null; claim(d.id, r.name, r.col, false); SAVE.turf = TURF; save();
    feed(from ? `${r.name} took ${d.name} from ${from}` : `${r.name} claimed ${d.name}`);
  }

  /* ---------- combat + behaviour ---------- */
  function think(m, dt) {
    const foes = MEN.filter((q) => q.team !== m.team && q.down <= 0 && dist(q, m) < 34); let tgt = null, td = 99;
    for (const q of foes) { const d = dist(q, m); if (d < td) { td = d; tgt = q; } }
    const plD = dist(pl, m), plFoe = m.team === 'raid' && !pl.car && plD < 28 && plD < td;   // raiders also fight you
    if (plFoe) { tgt = { x: pl.x, z: pl.z, isPl: true }; td = plD; }
    m.aim = !!tgt;
    if (tgt) {
      const dx = tgt.x - m.x, dz = tgt.z - m.z; m.yaw += wrapA(Math.atan2(dx, dz) - m.yaw) * Math.min(1, dt * 12);
      if (td > 13 && m.team === 'raid') step(m, dt, tgt.x, tgt.z, 3.2); else if (td > 16) step(m, dt, tgt.x, tgt.z, 3); else m.sp = 0;
      m.cd -= dt;
      if (m.cd <= 0 && td < 28) {
        m.cd = rnd(0.9, 1.5); const hitP = m.team === 'raid' ? 0.4 : 0.55; tracer({ x: m.x, z: m.z }, { x: tgt.x + rnd(-0.6, 0.6), z: tgt.z + rnd(-0.6, 0.6) });
        if (Math.random() < hitP) { if (tgt.isPl) ck.hurtMe(m.dmg); else { tgt.hp -= m.dmg; if (tgt.hp <= 0) kill(tgt, false); } }
      }
    } else if (m.team === 'raid') { step(m, dt, RAID ? RAID.d.x : m.x, RAID ? RAID.d.z : m.z, 3.4); }
    else { if (dist(m, m.post) > 1.5) step(m, dt, m.post.x, m.post.z, 2.4); else { m.sp = 0; m.yaw += Math.sin(performance.now() / 1500 + m.idx) * dt * 0.8; } }
  }
  function tick(dt) {
    manageDefenders(dt);
    nextRaid -= dt; if (nextRaid <= 0) { nextRaid = 20; if (!RAID && !(ck.mode && ck.mode !== 'free')) startRaid(); }
    nextWar -= dt; if (nextWar <= 0) { nextWar = rnd(150, 240); tickWar(); }
    tickRaid(dt);
    income += dt; if (income >= 60) { income = 0; const n = DISTRICTS.filter((d) => mine(d.id)).length; if (n) { const v = Math.round(10 * (1 + 0.6 * U.bank)) * n; SAVE.cash += v; save(); paintCash(); toast(`Crew income +$${v}`, 1600); } }
    for (let i = MEN.length - 1; i >= 0; i--) {
      const m = MEN[i];
      if (m.down > 0) { m.down -= dt; if (m.down <= 0) { if (m.team === 'raid') { remove(m); continue; } m.hp = m.maxhp; m.p.root.rotation.x = 0; m.x = m.post.x; m.z = m.post.z; } else continue; }
      think(m, dt);
      m.g.visible = m.aim; animPerson(m.p, m.sp, dt, m.aim, false, false, 0);
      m.p.root.position.set(m.x, city.groundAt(m.x, m.z), m.z); m.p.root.rotation.y = m.yaw;
    }
    for (const m of MEN) if (m.down > 0) m.p.root.position.y = city.groundAt(m.x, m.z) + 0.35;
    for (let i = tracers.length - 1; i >= 0; i--) { tracers[i].t -= dt; if (tracers[i].t <= 0) { scene.remove(tracers[i].m); tracers.splice(i, 1); } }
  }

  /* ---------- UI helpers for the Crew app ---------- */
  const price = (k) => UPG[k].base * (U[k] + 1);
  function html() {
    const S = stats(), held = DISTRICTS.filter((d) => mine(d.id)).length;
    let h = `<div class="pcard" style="margin-top:8px"><b>Crew defense</b><small>${held} district${held === 1 ? '' : 's'} · ${S.n} defenders each · raids held ${SAVE.raids.won} / lost ${SAVE.raids.lost}</small>${RAID ? `<small style="color:#ff6b5e">${RAID.state === 'warn' ? `⚠ ${RAID.rv.name} incoming in ${Math.ceil(RAID.t)}s` : `⚔ ${RAID.rv.name} at ${RAID.d.name} · ${Math.round(RAID.prog)}% lost`}</small>` : ''}</div><div class="plist">`;
    for (const k of Object.keys(UPG)) { const u = UPG[k], max = U[k] >= u.max;
      h += `<div class="pfr"><span class="pav sm" style="background:#222">${u.ic}</span><div><b>${u.name} <span style="opacity:.6">Lv ${U[k] + 1}</span></b><small>${u.now(U[k])}${max ? ' · MAX' : ' → ' + u.next(U[k])}</small></div>${max ? '' : `<button class="pbtn yes" data-up="${k}">$${price(k).toLocaleString()}</button>`}</div>`; }
    return h + '</div>';
  }
  function bind(el, redraw) {
    el.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => { const k = b.dataset.up; if (U[k] >= UPG[k].max) return; const p = price(k); if (SAVE.cash < p) { toast('Not enough cash'); return; } SAVE.cash -= p; U[k]++; save(); paintCash(); toast(`${UPG[k].name} upgraded`); redraw(); }));
  }
  function dots() {
    const out = [];
    for (const m of MEN) if (m.team === 'raid' && m.down <= 0) out.push({ x: m.x, z: m.z, c: m.col, r: 4 });
    if (RAID) out.push({ x: RAID.d.x, z: RAID.d.z, c: '#ff3b30', r: 9 });
    return out;
  }
  const targets = () => MEN.filter((m) => m.team === 'raid' && m.down <= 0);
  return { tick, html, bind, dots, targets, get raid() { return RAID; }, startRaid: () => { nextRaid = 0; }, MEN, stats, U, forceRaid: () => { nextRaid = 0; } };
}
