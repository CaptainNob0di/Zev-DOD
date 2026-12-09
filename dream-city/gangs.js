/* Dream City crews: rival NPC crews that raid territory, defenders that hold yours, and crew upgrades. */
import { THREE, makePerson, animPerson, wrapA, PEOPLE } from '../games/citykit/citykit.js?v=46';
import { inShop } from './shops.js?v=22';
import { inDefendedCorner, cornerChallenger, cornerVisitor } from './corner-defense.js?v=1';
import { PATROL_LIMIT_PER_CREW, patrolTerritoryCrew, patrolThreat, patrolRoute, nextPatrolCorner, patrolSpots, choosePatrolSpot, patrolOffscreen } from './rival-patrol.js?v=3';

export const RIVALS = [
  { name: 'NEON VIPERS', col: '#39ff14', hair: '#111111', skin: 2 },
  { name: 'IRON KINGS', col: '#ff3b30', hair: '#e8e2d0', skin: 5 },
  { name: 'NIGHT OWLS', col: '#b36bff', hair: '#2a1a10', skin: 0 },
];
const UPG = {
  rec:   { ic: '🧍', name: 'Recruits',  base: 500, max: 4, now: (l) => `${2 + l} defenders per district`, next: (l) => `${3 + l} per district` },
  armor: { ic: '🦺', name: 'Body armor', base: 600, max: 5, now: (l) => `${70 + l * 25} HP each`, next: (l) => `${95 + l * 25} HP each` },
  wpn:   { ic: '🔫', name: 'Weapons',   base: 700, max: 5, now: (l) => `${['Pistols', 'Pistols', 'SMGs', 'SMGs', 'Rifles', 'Rifles'][l]} · ${7 + l * 3} dmg`, next: (l) => `${['Pistols', 'SMGs', 'SMGs', 'Rifles', 'Rifles', 'Rifles'][l + 1]} · ${10 + l * 3} dmg` },
  watch: { ic: '🔭', name: 'Lookouts',  base: 400, max: 3, now: (l) => `${8 + l * 4}s to set up when you arrive`, next: (l) => `${12 + l * 4}s to set up` },
  bank:  { ic: '💰', name: 'Treasury',  base: 900, max: 5, now: (l) => `$${Math.round(10 * (1 + 0.6 * l))}/min per district`, next: (l) => `$${Math.round(10 * (1 + 0.6 * (l + 1)))}/min per district` },
};
const SKINS = [0, 1, 2, 3, 4, 5];
const GUNS = ['pistol', 'pistol', 'smg', 'smg', 'rifle', 'rifle'];
const BACKUP_SIGHT = 24, BACKUP_LEASH = 28, BACKUP_TIME = 7;

export function installGangs(C) {
  const { scene, city, pl, DISTRICTS, TURF, SAVE, save, toast, feed, ck, claim, paintTurf, myCrew, paintCash, phoneBuzz } = C, N = C.net;
  SAVE.crewUp = Object.assign({ rec: 0, armor: 0, wpn: 0, watch: 0, bank: 0 }, SAVE.crewUp || {});
  SAVE.raids = Object.assign({ won: 0, lost: 0 }, SAVE.raids || {});
  const U = SAVE.crewUp;
  const rivalOf = (name) => RIVALS.find((r) => r.name === name);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const stats = () => ({ n: 2 + U.rec, hp: 70 + U.armor * 25, dmg: 7 + U.wpn * 3, gun: GUNS[U.wpn], warn: 8 + U.watch * 4 });
  const rnd = (a, b) => a + Math.random() * (b - a);

  // rival crews start with a few fixed districts (same on every device, older than any real claim so players' claims win merges)
  if (!Object.values(TURF).some((t) => rivalOf(t.crew))) {
    const ds = DISTRICTS.slice().sort((x, y) => (x.id < y.id ? -1 : 1));
    for (let k = 0; k < 6; k++) { const d = ds[(k * 7 + 3) % ds.length], r = RIVALS[k % 3]; if (!TURF[d.id]) TURF[d.id] = { crew: r.name, col: r.col, t: 0 }; }
    SAVE.turf = TURF; save(); paintTurf();
  }
  const isRivalCrew = (c) => !!rivalOf(c);
  const territoryCrew = (point) => patrolTerritoryCrew(point, TURF, city.roadsX, city.roadsZ);
  const owner = (id) => TURF[id] && !isRivalCrew(TURF[id].crew) ? TURF[id].crew : null;
  const mine = (id) => owner(id) === myCrew();
  const localPlayer = () => ({
    id: N.id, x: pl.x, z: pl.z, y: pl.y, car: !!pl.car, crew: myCrew(),
    safe: C.canConfront?.() === false, protected: C.canDefendAgainst?.() === false,
    corner: C.takeoverCorner?.(), cornerSafe: !C.canContest?.(),
    ko: !!ck.K?.dead, cu: ck.custody?.(), me: true,
  });
  const players = () => [localPlayer(), ...N.peers()];
  const districtById = new Map(DISTRICTS.map(d => [d.id, d]));
  const insideCorner = (q, d) => inDefendedCorner(q, d, city.RW);
  const isChallenger = (q, d, crew = TURF[d.id]?.crew) => cornerChallenger(q, d, crew, city.RW);
  const contested = new Map();
  let snapshotCorners, cornerSnapAt = 0;
  const upOf = (crew) => { if (crew === myCrew()) return U; const p = N.peers().find((q) => q.crew === crew && q.up); return Object.assign({ rec: 0, armor: 0, wpn: 0, watch: 0, bank: 0 }, p ? p.up : {}); };
  const statsOf = (crew) => { const u = upOf(crew); return { n: 2 + u.rec, hp: 70 + u.armor * 25, dmg: 7 + u.wpn * 3, gun: GUNS[u.wpn], warn: 8 + u.watch * 4, armor: u.armor, wpn: u.wpn }; };
  const nearPl = (ps, o, r) => ps.some((q) => dist(q, o) < r);

  /* ---------- shared gang simulation ----------
     The earliest-joined player is the HOST: only the host runs the AI. Everyone else renders puppets from the host's snapshots
     and sends their shots / damage back through the lobby channel, so the whole city sees the same crews, raids and fights. */
  const MEN = [], PUP = new Map(), tracers = [];
  let UID = 1, wasHost = null, snapT = 0, fightTime = 0;
  let streetScan = 0, streetId = 0, streetFight = null;
  const tmat = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
  function tracer(a, b) { const len = Math.hypot(b.x - a.x, b.z - a.z); if (len < 0.1) return; const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, len), tmat); m.position.set((a.x + b.x) / 2, 1.3, (a.z + b.z) / 2); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); scene.add(m); tracers.push({ m, t: 0.09 }); }
  function build(col, x, z, hair, skin, gun) {
    const p = makePerson({ hair: 'fade', hairCol: hair || '#111', top: 'hoodie', topCol: col, topCol2: '#ffffff', pants: '#17181d', shoes: '#f2f2f2', skin: skin ?? SKINS[Math.floor(Math.random() * 6)], cap: Math.random() < 0.5, capCol: col, chain: false });
    p.aimArm = 0; const g = ck.makeGun(gun || 'pistol'); g.scale.setScalar(2.0); g.rotation.x = Math.PI / 2; g.position.set(0, -0.06, 0); p.arms[0].hand.add(g); g.visible = false;
    p.root.position.set(x, city.groundAt(x, z), z); scene.add(p.root); return { p, g };
  }
  function spawn(team, col, x, z, d, hair, skin, hp, dmg, gun, crew) {
    const { p, g } = build(col, x, z, hair, skin, gun);
    const m = { id: UID++, p, g, team, col, d, crew, x, z, hp, maxhp: hp, dmg, cd: rnd(0.4, 1.4), down: 0, sp: 0, yaw: rnd(0, 6.28), gang: true, aim: false,
      gangHit(dmgIn, by = N.id) {
        if (this.down > 0 || !(dmgIn > 0)) return;
        if (this.team === 'riv' || this.team === 'raid') {
          noteFight(by, { kind: 'gang', id: this.id });
          this.defense = { attacker: by, until: fightTime + 12, personal: true };
        }
        this.flinch = .28; this.hp -= dmgIn;
        if (this.hp <= 0) kill(this, by);
      } };
    MEN.push(m); return m;
  }
  function reward(id, amt, msg) { if (id === N.id) { SAVE.cash += amt; paintCash(); save(); toast(msg, 1000); } else N.send({ t: 'gev', ev: 'pay', to: id, amt, msg }); }
  function kill(m, by) { m.backup = m.defense = null; if (m.patrol) { m.patrolTarget = null; m.patrolProvoked = m.patrolHot = m.hostile = false; }
    m.down = m.team === 'def' || m.team === 'riv' ? 25 : 8; m.g.visible = false; m.p.root.rotation.x = -Math.PI / 2; if (!by || (m.team !== 'raid' && m.team !== 'riv')) return;
    const cash = m.team === 'raid' ? 60 : 25;
    // The host owns the AI. Keep the existing payout protocol for remote players.
    if (by === N.id && C.onNpcLoot?.(m, 'street', cash)) return;
    reward(by, cash, m.team === 'raid' ? 'Raider down +$60' : 'Rival down +$25'); }
  function removeModel(m) {
    PEOPLE.delete(m.p.root); scene.remove(m.p.root);
  }
  function remove(m) { m.gone = true; removeModel(m); const i = MEN.indexOf(m); if (i >= 0) MEN.splice(i, 1); }   // gone = out of the fight for good
  // a clear street spot: never inside a shop or pushed into a wall
  function freeSpot(cx, cz, r0, r1) { let p = null;
    for (let k = 0; k < 24; k++) { const a = rnd(0, 6.28), r = rnd(r0, r1); p = { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r }; const q = { x: p.x, z: p.z }; city.collide(q, 0.5, 0); if (Math.hypot(q.x - p.x, q.z - p.z) < .05 && !inShop(p.x, p.z)) return p; }
    return city.randomSidewalk ? city.randomSidewalk() : p; }
  function step(m, dt, tx, tz, spd) {
    if (inShop(m.x, m.z)) { const q = m.team === 'def' ? m.post : freeSpot(m.x, m.z, 5, 14); m.x = q.x; m.z = q.z; m.best = 1e9; m.stuck = 0; return; }   // never wander around inside a shop
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz); if (d < 0.6) { m.sp = 0; m.stuck = 0; return; }
    // stuck against something? sidestep around it, and after 6 s hop to a clear spot near where we're heading
    if (d < (m.best ?? 1e9) - 0.4) { m.best = d; m.stuck = 0; } else m.stuck = (m.stuck || 0) + dt;
    if (m.stuck > 6) { const q = m.team === 'def' ? m.post : freeSpot(tx, tz, Math.min(d * .6, 8), Math.min(d * .6, 8) + 6); m.x = q.x; m.z = q.z; m.stuck = 0; m.best = 1e9; m.side = 0; return; }
    let ux = dx / d, uz = dz / d; if (m.stuck > 1.2) { m.side = m.side || (Math.random() < .5 ? 1 : -1); const sx = -uz * m.side, sz = ux * m.side; ux = ux * .3 + sx; uz = uz * .3 + sz; const n = Math.hypot(ux, uz); ux /= n; uz /= n; if (m.stuck > 3.5 && !m.flip) { m.side = -m.side; m.flip = 1; } } else m.flip = 0;
    const v = Math.min(spd, d / dt); let p = { x: m.x + ux * v * dt, z: m.z + uz * v * dt }; city.collide(p, 0.4, 0);
    if (inShop(p.x, p.z)) { const sd = m.side || 1; p = { x: m.x - uz * sd * v * dt, z: m.z + ux * sd * v * dt }; city.collide(p, 0.4, 0); if (inShop(p.x, p.z)) p = { x: m.x, z: m.z }; m.side = sd; }   // shop doorways are not a shortcut
    m.x = p.x; m.z = p.z; m.sp = v; m.yaw += wrapA(Math.atan2(ux, uz) - m.yaw) * Math.min(1, dt * 10);
  }
  function cornerStep(m, dt, target, speed) {
    const { x, z } = m;
    step(m, dt, target.x, target.z, speed);
    if (!insideCorner(m, m.d) && insideCorner({ x, z }, m.d)) {
      m.x = x; m.z = z; m.sp = 0;
    }
  }
  const edge = (d, r) => freeSpot(d.x, d.z, Math.max(2, r - 3), r + 3);

  /* ---------- defenders (host) ---------- */
  const spawned = new Map(), postCache = new Map(), routes = new Map();
  function cornerPosts(d) {
    if (postCache.has(d.id)) return postCache.get(d.id);
    const posts = [];
    const { x0, z0 } = d.L;
    for (const setback of [1.2, 2.8, .65]) for (const offset of [4, 6.4, 8.8, 11.2, 13.6, 16]) {
      for (const at of [{ x: x0 + setback, z: z0 + offset }, { x: x0 + offset, z: z0 + setback }]) {
        if (posts.some(post => dist(post, at) < 1.9) || inShop(at.x, at.z) || city.collide({ ...at }, .5, 0).hit) continue;
        posts.push(at);
      }
    }
    postCache.set(d.id, posts);
    return posts;
  }
  function cornerRoute(d) {
    if (!routes.has(d.id)) {
      const posts = cornerPosts(d);
      const walkable = (a, b) => {
        const steps = Math.ceil(dist(a, b));
        for (let i = 1; i < steps; i++) {
          const point = { x: a.x + (b.x - a.x) * i / steps, z: a.z + (b.z - a.z) * i / steps };
          if (inShop(point.x, point.z) || city.collide(point, .45, 0).hit) return false;
        }
        return true;
      };
      routes.set(d.id, new Map(posts.map(a => [
        a, posts.filter(b => b !== a && dist(a, b) < 10)
          .sort((b, c) => dist(a, b) - dist(a, c)).slice(0, 8).filter(b => walkable(a, b)),
      ])));
    }
    return routes.get(d.id);
  }
  function walkCorner(m, dt) {
    m.aim = false;
    if (!insideCorner(m, m.d)) { cornerStep(m, dt, m.post, 2.4); return; }
    if (!m.patrolPoint || dist(m, m.patrolPoint) < .8 || m.stuck > 3.5) {
      const current = m.patrolPoint || m.post, route = cornerRoute(m.d);
      const stops = route.get(current) || [];
      const options = stops.filter(p => p !== m.lastPoint && dist(m, p) > 1.3);
      m.lastPoint = current;
      m.patrolPoint = options.length ? options[(m.idx + (m.patrolLeg || 0)) % options.length] :
        stops.find(p => dist(m, p) > 1.3) || m.post;
      m.patrolLeg = (m.patrolLeg || 0) + 1;
      resetWalk(m);
    }
    cornerStep(m, dt, m.patrolPoint, 1.7);
  }
  function resetWalk(m) { m.best = 1e9; m.stuck = 0; m.side = 0; }
  function identifyDefender(m, crew, district) {
    m.p.root.name = 'Corner crew defender';
    m.p.root.userData.district = district;
    if (crew) m.crew = crew;
  }
  function manageDefenders(ps) {
    for (const d of DISTRICTS) {
      const crew = owner(d.id), col = TURF[d.id]?.col;
      let group = spawned.get(d.id);
      if (group && (group.crew !== crew || group.col !== col || !nearPl(ps, d, 170))) {
        for (const m of group.members) remove(m);
        spawned.delete(d.id);
        group = null;
      }
      if (!crew || !group && !nearPl(ps, d, 110)) continue;
      if (!group) { group = { crew, col, members: [], checks: new Map() }; spawned.set(d.id, group); }
      const S = statsOf(crew), posts = cornerPosts(d);
      for (const m of group.members) { m.maxhp = S.hp; m.dmg = S.dmg; }
      for (let k = group.members.length; k < Math.min(S.n, posts.length); k++) {
        const post = posts[k];
        const m = spawn('def', col, post.x, post.z, d, '#111', undefined, S.hp, S.dmg, S.gun, crew);
        m.post = post; m.idx = k; identifyDefender(m, crew, d.id); group.members.push(m);
      }
    }
  }

  /* ---------- rival street crews (host): 2 of each rival's guys hang out on their turf, jumpy if shot ---------- */
  const rspawned = new Set();
  function manageRivals(ps) {
    for (const d of DISTRICTS) {
      const rv = TURF[d.id] && rivalOf(TURF[d.id].crew), near = nearPl(ps, d, 100), far = !nearPl(ps, d, 160);
      if (rv && near && !rspawned.has(d.id)) {
        rspawned.add(d.id);
        for (const [k, post] of cornerPosts(d).slice(0, 2).entries()) {
          const m = spawn('riv', rv.col, post.x, post.z, d, rv.hair, rv.skin, 60, 7, k ? 'pistol' : 'smg', rv.name);
          Object.assign(m, { post, idx: k, wait: rnd(1, 4) });
        }
      }
      else if ((!rv || far) && rspawned.has(d.id)) { rspawned.delete(d.id); for (const m of MEN.filter((q) => q.team === 'riv' && !q.patrol && q.d === d)) remove(m); }
    }
  }

  // Two sidewalk walkers per faction, independent of district ownership.
  const patrolLots = new Map(city.lots.map(lot => [`${lot.i},${lot.j}`, lot]));
  const allSpots = patrolSpots(city.lots);
  let patrolScan = 0;
  function managePatrols(dt, ps) {
    patrolScan -= dt;
    if (patrolScan > 0) return;
    patrolScan = 1;
    const active = ps.filter(q => Number.isFinite(q.x) && Number.isFinite(q.z) && !q.ko && !q.cu && !(q.y > 2.8));
    if (!active.length) return;
    for (const q of active) if (q.me) q.view = C.patrolView?.();
    const sight = (a, b) => !city.blocked(a.x, a.z, b.x, b.z);
    const clear = at => !inShop(at.x, at.z) && !city.collide({ ...at }, .45, 0).hit;
    const walkers = MEN.filter(q => q.patrol);
    for (let i = walkers.length - 1; i >= 0; i--) {
      const m = walkers[i];
      m.quiet = patrolOffscreen(m, active, sight, 12) ? (m.quiet || 0) + 1 : 0;
      if (patrolOffscreen(m, active, sight, m.quiet)) { remove(m); walkers.splice(i, 1); }
    }
    // Stagger builds: add at most one member per faction each scan rather than six at once.
    for (const [k, rv] of RIVALS.entries()) {
      const existing = walkers.filter(q => q.crew === rv.name).length;
      if (existing >= PATROL_LIMIT_PER_CREW) continue;
      const focus = active[(k + existing) % active.length];
      const spot = choosePatrolSpot(allSpots, focus, active, walkers, clear, sight, 16.5 + k * 1.8 + existing);
      if (!spot) continue;
      const d = DISTRICTS.reduce((best, q) => !best || dist(q, spot.at) < dist(best, spot.at) ? q : best, null);
      if (!d) continue;
      const dir = (k + existing) % 2 ? -1 : 1;
      const index = (spot.index + (dir > 0 ? 1 : 0)) % 4;
      const m = spawn('riv', rv.col, spot.at.x, spot.at.z, d, rv.hair, rv.skin, 45, 5, 'pistol', rv.name);
      Object.assign(m, { patrol: true, post: spot.at, routeLot: spot.lot, routeIndex: index, routeDir: dir, hops: k });
      m.p.root.userData.roamingRival = true;
      walkers.push(m);
    }
  }
  function patrolWalk(m, dt) {
    m.aim = false; m.hostile = false;
    let at = patrolRoute(m.routeLot)[m.routeIndex];
    if (dist(m, at) < 1.2) {
      const next = nextPatrolCorner(patrolLots, m.routeLot, m.routeIndex, m.routeDir, ++m.hops % 3 === 0);
      m.routeLot = next.lot; m.routeIndex = next.index;
      at = patrolRoute(m.routeLot)[m.routeIndex];
      m.best = 1e9; m.stuck = 0;
    }
    step(m, dt, at.x, at.z, 1.68);
  }

  /* ---------- raids ----------
     A raid STAGES first: the rival crew gathers outside one of your districts and your phone buzzes. Nothing happens until a
     player actually rolls up (within ARRIVE metres); then lookouts give you a few seconds to set up and the raiders move in.
     Nobody shows up within STAGE seconds = the rivals get bored and back off (no loss). */
  const ARRIVE = 110, STAGE = 240;
  let RAID = null, VIEW = null, nextRaid = rnd(50, 75), nextWar = rnd(120, 200), income = 0;
  const dname = (id) => DISTRICTS.find((d) => d.id === id)?.name || 'a district';
  // events reach every device; each one decides what it means for the player
  function announce(e) { N.send(Object.assign({ t: 'gev' }, e)); handle(e); }
  function handle(e) {
    const me = e.crew === myCrew();
    if (e.ev === 'patrolWarn' && e.to === N.id && territoryCrew(pl) === e.crew) toast(`${e.crew}: Keep moving!`, 2400);
    else if (e.ev === 'corner-contested' && me) toast(`Your crew is defending ${dname(e.d)}`, 2600);
    else if (e.ev === 'stage') { toast(me ? `⚠ ${e.rv} are gathering near ${dname(e.d)}. Get there to defend it (GPS set)` : `${e.rv} are eyeing ${dname(e.d)}`, me ? 4200 : 2000); feed(`⚠ ${e.rv} gathering at ${dname(e.d)}`); if (me && phoneBuzz) phoneBuzz(); }
    else if (e.ev === 'warn') toast(me ? `${e.rv} spotted you. They hit ${dname(e.d)} in ${e.sec}s. Get in position!` : `${e.rv} are raiding ${dname(e.d)}`, me ? 3500 : 2000);
    else if (e.ev === 'gone') { feed(`${e.rv} backed off ${dname(e.d)}`); if (me) toast(`${e.rv} backed off ${dname(e.d)}`, 2400); }
    else if (e.ev === 'on') toast(me ? `${e.rv} are at ${dname(e.d)}! Defend it!` : `${e.rv} hit ${dname(e.d)}`, 2400);
    else if (e.ev === 'won') { feed(`${e.crew.replace(/^SOLO-/, '')} held ${dname(e.d)}`); if (me) { SAVE.cash += e.pay; SAVE.raids.won++; save(); paintCash(); toast(`✔ ${dname(e.d)} HELD · +$${e.pay}`, 3000); } }
    else if (e.ev === 'lost') { feed(`${e.rv} took ${dname(e.d)} from ${e.crew.replace(/^SOLO-/, '')}`); if (me) { SAVE.raids.lost++; save(); toast(`✖ ${dname(e.d)} LOST to ${e.rv}`, 3200); } }
    else if (e.ev === 'pay' && e.to === N.id) { SAVE.cash += e.amt; paintCash(); save(); toast(e.msg, 1000); }
  }
  function startRaid(ps) {
    const owned = DISTRICTS.filter((d) => owner(d.id) && nearPl(ps, d, 400)); if (!owned.length || RAID) return;
    const d = owned[Math.floor(Math.random() * owned.length)], rv = RIVALS[Math.floor(Math.random() * RIVALS.length)], crew = owner(d.id), S = statsOf(crew);
    RAID = { d, rv, crew, state: 'stage', t: STAGE, prog: 0, men: [], total: 3 + Math.min(4, Math.floor(SAVE.raids.won / 3)), life: 0, tough: Math.min(6, SAVE.raids.won) };
    announce({ ev: 'stage', d: d.id, rv: rv.name, crew });
  }
  function launchRaid() {
    const R = RAID; R.state = 'on'; R.life = 0; announce({ ev: 'on', d: R.d.id, rv: R.rv.name, crew: R.crew });
    R.cops = []; for (let k = 0; k < 2 + (R.tough > 3 ? 1 : 0); k++) { const pp = edge(R.d, rnd(50, 62)); R.cops.push(spawn('cop', '#27407a', pp.x, pp.z, R.d, '#222', 1, 90, 8, 'pistol', 'POLICE')); }
    for (let k = 0; k < R.total; k++) { const pp = edge(R.d, rnd(38, 55)); R.men.push(spawn('raid', R.rv.col, pp.x, pp.z, R.d, R.rv.hair, R.rv.skin, 55 + R.tough * 7, 6 + R.tough, R.tough > 3 ? 'smg' : 'pistol', R.rv.name)); }
  }
  function endRaid(captured) {
    const R = RAID; RAID = null; nextRaid = rnd(110, 190);
    if (captured) { claim(R.d.id, R.rv.name, R.rv.col, false); N.send({ t: 'turf', id: R.d.id, crew: R.rv.name, col: R.rv.col, turfAt: TURF[R.d.id].t }); SAVE.turf = TURF; save(); announce({ ev: 'lost', d: R.d.id, rv: R.rv.name, crew: R.crew }); }
    else announce({ ev: 'won', d: R.d.id, rv: R.rv.name, crew: R.crew, pay: 150 + R.total * 25 });
    for (const m of R.men) setTimeout(() => remove(m), 4000);
    for (const m of R.cops || []) setTimeout(() => remove(m), 12000);
    paintTurf();
  }
  function tickRaid(dt, ps) {
    const R = RAID; if (!R) return; const S = statsOf(R.crew);
    if (R.state === 'stage') { R.t -= dt;
      if (nearPl(ps, R.d, ARRIVE)) { R.state = 'warn'; R.t = S.warn; announce({ ev: 'warn', d: R.d.id, rv: R.rv.name, crew: R.crew, sec: S.warn }); }
      else if (R.t <= 0) { RAID = null; nextRaid = rnd(110, 190); announce({ ev: 'gone', d: R.d.id, rv: R.rv.name, crew: R.crew }); }
      return; }
    if (R.state === 'warn') { R.t -= dt; if (R.t <= 0) launchRaid(); return; }
    R.life += dt;
    const defs = MEN.filter((m) => m.team === 'def' && m.d === R.d && m.down <= 0), alive = R.men.filter((m) => !m.gone && m.down <= 0);   // a knocked-out raider is removed after 8 s: he must not count as alive again
    if (alive.length !== R.lastAlive) { R.lastAlive = alive.length; R.sinceDown = 0; } else R.sinceDown = (R.sinceDown || 0) + dt;
    if (alive.length === 1 && R.sinceDown > 40 && dist(alive[0], R.d) > 8) { feed(`The last ${R.rv.name} raider ran off`); alive[0].down = 1; return endRaid(false); }
    const inRing = alive.filter((m) => dist(m, R.d) < 8).length, defNear = defs.filter((m) => dist(m, R.d) < 16).length, plIn = ps.filter((q) => dist(q, R.d) < 9).length;
    R.prog = Math.max(0, Math.min(100, R.prog + dt * (inRing ? 5 * inRing - 4 * defNear - 6 * plIn : -4)));
    if (R.prog >= 100) endRaid(true); else if (!alive.length || R.life > 200) endRaid(false);
  }
  function tickWar() {
    const r = RIVALS[Math.floor(Math.random() * RIVALS.length)], cand = DISTRICTS.filter((d) => !owner(d.id) && (!TURF[d.id] || TURF[d.id].crew !== r.name)); if (!cand.length) return;
    const d = cand[Math.floor(Math.random() * cand.length)], from = TURF[d.id] ? TURF[d.id].crew : null; claim(d.id, r.name, r.col, false); N.send({ t: 'turf', id: d.id, crew: r.name, col: r.col, turfAt: TURF[d.id].t }); SAVE.turf = TURF; save();
    N.send({ t: 'gev', ev: 'war', d: d.id }); feed(from ? `${r.name} took ${d.name} from ${from}` : `${r.name} claimed ${d.name}`);
  }

  /* ---------- AI (host) ---------- */
  const foe = (a, b) => (a.team === 'def' ? b.team === 'raid' : a.team === 'raid' ? b.team === 'def' || b.team === 'cop' : a.team === 'cop' ? b.team === 'raid' || (b.team === 'riv' && b.hostile) : a.team === 'riv' ? !!a.hostile && b.team === 'cop' : false);
  const canJoinFight = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z) && !p.ko && !p.car && !p.cu && !p.safe && !(p.y > 2.8);
  const canDefendAgainst = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.z) &&
    !p.ko && !p.car && !p.cu && !(p.protected ?? p.safe) && !(p.y > 2.8);
  const seesFight = (a, b) => !inShop(b.x, b.z) && !city.blocked(a.x, a.z, b.x, b.z);
  function protectCivilian(attacker, victim) {
    if (!canDefendAgainst(attacker) || dist(attacker, victim) > 34 || inShop(victim.x, victim.z)) return;
    const crew = territoryCrew(victim);
    if (!isRivalCrew(crew) || territoryCrew(attacker) !== crew || attacker.crew === crew) return;
    let defender, range = 18;
    for (const m of MEN) {
      if (m.team !== 'riv' || m.crew !== crew || m.down > 0 || m.defense?.personal || territoryCrew(m) !== crew) continue;
      const d = dist(m, victim);
      if (d < range && seesFight(m, victim)) { defender = m; range = d; }
    }
    if (defender) defender.defense = { attacker: attacker.id, until: fightTime + 8, personal: false };
  }
  function civilianHit(victim) {
    if (N.host()) protectCivilian(localPlayer(), victim);
    else N.send({ t: 'gev', ev: 'civilian-hit', x: victim.x, z: victim.z });
  }
  function defend(m, dt, ps) {
    const order = m.defense;
    const attacker = ps.find(p => p.id === order.attacker);
    if (!canDefendAgainst(attacker) || order.until <= fightTime || dist(m, attacker) > 32 || inShop(attacker.x, attacker.z) ||
        (!order.personal && (territoryCrew(attacker) !== m.crew || territoryCrew(m) !== m.crew))) {
      m.defense = null;
      m.hostile = false;
      return false;
    }
    m.hostile = true;
    if (m.flinch > 0) { m.flinch -= dt; m.sp = 0; m.aim = false; return true; }
    m.aim = seesFight(m, attacker);
    const range = dist(m, attacker);
    if (range > 11 || !m.aim) {
      const { x, z } = m;
      step(m, dt, attacker.x, attacker.z, 2.45);
      if (!order.personal && territoryCrew(m) !== m.crew) { m.x = x; m.z = z; m.sp = 0; }
    }
    else { m.sp = 0; m.yaw += wrapA(Math.atan2(attacker.x - m.x, attacker.z - m.z) - m.yaw) * Math.min(1, dt * 12); }
    m.cd -= dt;
    if (m.aim && range <= 26 && m.cd <= 0) {
      m.cd = rnd(1.12, 1.55);
      tracer(m, attacker);
      noteFight(attacker.id, { kind: 'gang', id: m.id }, ps);
      if (attacker.me) ck.hurtMe(m.dmg);
      else N.send({ t: 'gev', ev: 'defense-hit', to: attacker.id, guard: m.id, x: attacker.x, z: attacker.z, dmg: m.dmg });
    }
    return true;
  }
  const defendingRaid = m => RAID?.state === 'on' && RAID.d === m.d;
  function fightOpponent(enemy, allyId, ps) {
    if (enemy.kind === 'player') return ps.find(p => p.id === enemy.id && canJoinFight(p));
    if (enemy.kind === 'gang') return MEN.find(m => m.id === enemy.id && !(m.down > 0) && !m.gone);
    if (allyId === N.id) return streetFight?.id === enemy.id && C.isStreetFoe(streetFight.foe) ? streetFight.foe : null;
    return enemy;
  }
  function noteFight(allyId, enemy, ps = players()) {
    const ally = ps.find(p => p.id === allyId && canJoinFight(p));
    if (!ally) return;
    const target = fightOpponent(enemy, allyId, ps);
    if (!target || target.crew === ally.crew || dist(ally, target) > BACKUP_SIGHT) return;
    const existing = MEN.find(m => m.backup?.ally === allyId && m.crew === ally.crew && !(m.down > 0) && !defendingRaid(m));
    if (existing && existing.backup.enemy.kind !== 'street' && enemy.kind === 'street') return;
    const sameOpponent = existing && existing.backup.enemy.kind === enemy.kind && existing.backup.enemy.id === enemy.id;
    if (existing && !sameOpponent && (!seesFight(existing, ally) || !seesFight(existing, target))) return;
    let helper = existing;
    if (!helper) {
      let nearest = BACKUP_SIGHT;
      for (const m of MEN) {
        if (m.team !== 'def' || m.crew !== ally.crew || m.down > 0 || m.backup || defendingRaid(m)) continue;
        const range = dist(m, ally);
        if (range >= nearest || dist(m, target) > BACKUP_SIGHT || !seesFight(m, ally) || !seesFight(m, target)) continue;
        nearest = range; helper = m;
      }
    }
    if (!helper) return;
    helper.backup = { ally: allyId, enemy, until: fightTime + BACKUP_TIME };
    if (!existing) {
      if (allyId === N.id) toast('Your crew stepped in', 2200);
      else N.send({ t: 'gev', ev: 'backup-joined', to: allyId, crew: ally.crew });
    }
  }
  function notePvp(from, to, damage) {
    if (!N.host() || from === to || !Number.isFinite(damage) || damage <= 0) return;
    const ps = players();
    noteFight(to, { kind: 'player', id: from }, ps);
    noteFight(from, { kind: 'player', id: to }, ps);
  }
  function clearStreetBackup(ally, id) {
    for (const m of MEN) if (m.backup?.ally === ally && m.backup.enemy.kind === 'street' && m.backup.enemy.id === id) m.backup = null;
  }
  function scanStreetFight(dt, host) {
    streetScan -= dt;
    if (streetScan > 0) return;
    streetScan = .6;
    const foe = C.canConfront?.() === false ? null : C.streetFoe?.();
    if (streetFight && streetFight.foe !== foe) {
      if (host) clearStreetBackup(N.id, streetFight.id);
      else N.send({ t: 'gev', ev: 'street-fight-ended', id: streetFight.id });
      streetFight = null;
    }
    if (!foe) return;
    streetFight ||= { id: ++streetId, foe };
    const id = streetFight.id;
    if (host) noteFight(N.id, { kind: 'street', id });
    else if ([...PUP.values()].some(m => m.team === 'def' && m.crew === myCrew() && dist(m, pl) < BACKUP_SIGHT))
      N.send({ t: 'gev', ev: 'street-fight', id, x: foe.x, z: foe.z });
  }
  function takeBackupDamage(shot) {
    if (shot.to !== N.id || C.canConfront?.() === false || pl.y > 2.8 || shot.crew === myCrew() && shot.kind === 'player') return;
    const damage = Math.max(0, Math.min(10, shot.dmg));
    if (!(damage > 0)) return;
    if (shot.kind === 'player' && dist(shot, pl) < 6) ck.hurtMe(damage);
    else if (shot.kind === 'street' && streetFight?.id === shot.fight && dist(shot, streetFight.foe) < 6 && C.isStreetFoe(streetFight.foe))
      C.hitStreetFoe(streetFight.foe, damage);
  }
  function backUpAlly(m, dt, ps) {
    const order = m.backup;
    if (!order) return false;
    const ally = ps.find(p => p.id === order.ally && p.crew === m.crew && canJoinFight(p));
    const target = ally && fightOpponent(order.enemy, order.ally, ps);
    if (!target || defendingRaid(m) || order.until <= fightTime || target.crew === m.crew ||
        dist(ally, m.post) > BACKUP_LEASH || dist(target, m.post) > BACKUP_LEASH || dist(target, ally) > BACKUP_SIGHT ||
        inShop(ally.x, ally.z) || inShop(target.x, target.z)) {
      m.backup = null;
      return false;
    }
    const range = dist(m, target);
    m.aim = seesFight(m, target);
    m.yaw += wrapA(Math.atan2(target.x - m.x, target.z - m.z) - m.yaw) * Math.min(1, dt * 12);
    if (range > 9 || !m.aim) step(m, dt, target.x, target.z, 3.1); else m.sp = 0;
    m.cd -= dt;
    if (!m.aim || range > 17 || m.cd > 0 || !seesFight(m, target)) return true;
    m.cd = rnd(1, 1.45);
    const { kind, id } = order.enemy;
    const shot = { t: 'gev', ev: 'backup-shot', guard: m.id, crew: m.crew, kind, fight: id,
      to: kind === 'player' ? id : kind === 'street' ? ally.id : null, x: target.x, z: target.z, dmg: Math.min(10, m.dmg) };
    tracer(m, target);
    if (kind === 'gang') { target.hp -= shot.dmg; if (target.hp <= 0) kill(target, null); }
    else if (shot.to === N.id) takeBackupDamage(shot);
    N.send(shot);
    return true;
  }
  function updateContests(ps) {
    const previous = new Set(contested.keys());
    contested.clear();
    for (const p of ps) {
      const d = districtById.get(p.corner);
      if (!d || !isChallenger(p, d) || inShop(p.x, p.z)) continue;
      if (!contested.has(d.id)) contested.set(d.id, []);
      contested.get(d.id).push(p);
    }
    for (const id of contested.keys()) {
      if (previous.has(id)) continue;
      const d = districtById.get(id);
      if (isRivalCrew(TURF[id]?.crew)) provoke(d);
      else announce({ ev: 'corner-contested', d: id, crew: owner(id) });
    }
    for (const m of [...MEN]) {
      if (m.cornerReinforcement && !contested.has(m.d.id)) remove(m);
    }
  }
  function updateChecks(dt, ps) {
    for (const [id, group] of spawned) {
      const d = districtById.get(id);
      for (const [playerId, check] of group.checks) {
        if (check.until && check.until <= fightTime) group.checks.delete(playerId);
        else if (!check.until && !ps.some(p => p.id === playerId && cornerVisitor(p, d, group.crew, city.RW))) {
          group.checks.delete(playerId);
        }
      }
      const current = group.visitor;
      if (current && (contested.has(id) || current.until <= fightTime || current.guard.down > 0 ||
          current.guard.backup || defendingRaid(current.guard) ||
          !ps.some(p => p.id === current.player && cornerVisitor(p, d, group.crew, city.RW) && seesFight(current.guard, p)))) {
        group.visitor = null;
        resetWalk(current.guard);
      }
      if (group.visitor || contested.has(id) || RAID?.state === 'on' && RAID.d === d) continue;
      for (const p of ps) {
        if (!cornerVisitor(p, d, group.crew, city.RW)) continue;
        let check = group.checks.get(p.id);
        if (!check) group.checks.set(p.id, check = { seen: 0 });
        if (check.until) continue;
        const guard = group.members.find(m => m.down <= 0 && !m.backup && dist(m, p) < 11 && seesFight(m, p));
        if (!guard) { check.seen = 0; continue; }
        check.seen += dt;
        if (check.seen < 1.2) continue;
        check.until = fightTime + 18;
        group.visitor = { player: p.id, guard, until: fightTime + 4.2 };
        const event = { t: 'gev', ev: 'corner-check', to: p.id, d: id, crew: group.crew, guard: guard.id };
        if (p.me) cornerNotice(event); else N.send(event);
        break;
      }
    }
  }
  function cornerNotice(event) {
    const d = districtById.get(event.d);
    if (!d || event.to !== N.id || !cornerVisitor(localPlayer(), d, event.crew, city.RW) ||
        TURF[d.id]?.crew !== event.crew) return;
    toast(`${event.crew.replace(/^SOLO-/, '')}: This corner's held. Keep moving.`, 2700);
  }
  function takeCornerDamage(event) {
    const d = districtById.get(event.d);
    if (!d || event.to !== N.id || TURF[d.id]?.crew !== event.crew ||
        !isChallenger(localPlayer(), d, event.crew) || !Number.isFinite(event.dmg)) return;
    if (event.dmg > 0) ck.hurtMe(Math.min(22, event.dmg));
  }
  function cornerFight(m, dt, opponents) {
    let target, distance = Infinity;
    for (const opponent of opponents) {
      const range = dist(m, opponent);
      if (range < distance) { target = opponent; distance = range; }
    }
    if (m.cornerTarget !== target.id) resetWalk(m);
    m.cornerTarget = target.id;
    m.aim = insideCorner(m, m.d) && seesFight(m, target);
    if (!m.aim || distance > 9) cornerStep(m, dt, target, 2.75);
    else {
      m.sp = 0;
      m.yaw += wrapA(Math.atan2(target.x - m.x, target.z - m.z) - m.yaw) * Math.min(1, dt * 12);
    }
    m.cd -= dt;
    if (m.cd > 0 || distance > 18 || !m.aim || !seesFight(m, target)) return;
    m.cd = rnd(1.15, 1.6);
    const shot = { t: 'gev', ev: 'corner-shot', d: m.d.id, crew: m.crew,
      guard: m.id, to: target.id, x: target.x, z: target.z, dmg: m.dmg };
    tracer(m, target);
    if (target.me) takeCornerDamage(shot); else N.send(shot);
  }
  function think(m, dt, ps, reservations) {
    if (m.defense && defend(m, dt, ps)) return;
    if (m.patrol) {
      const previous = m.patrolTarget;
      const { warn, target } = patrolThreat(m, ps, dt,
        (a, b) => territoryCrew(a) === m.crew && territoryCrew(b) === m.crew &&
          !inShop(b.x, b.z) && !city.blocked(a.x, a.z, b.x, b.z),
        id => !reservations.has(id) || reservations.get(id) === m);
      if (previous !== m.patrolTarget && reservations.get(previous) === m) reservations.delete(previous);
      if (m.patrolTarget) reservations.set(m.patrolTarget, m);
      if (warn) {
        const e = { t: 'gev', ev: 'patrolWarn', to: warn.id, crew: m.crew };
        if (warn.id === N.id) handle(e); else N.send(e);
      }
      if (m.flinch > 0) { m.flinch -= dt; m.sp = 0; m.aim = false; m.hostile = !!target; return; }
      if (!target) {
        if (m.patrolTarget) { m.sp = 0; m.aim = m.hostile = false; return; }
        return patrolWalk(m, dt);
      }
      m.hostile = true; m.aim = true;
      m.yaw += wrapA(Math.atan2(target.x - m.x, target.z - m.z) - m.yaw) * Math.min(1, dt * 12);
      if (dist(target, m) > 6) {
        const { x, z } = m;
        step(m, dt, target.x, target.z, 2.3);
        if (territoryCrew(m) !== m.crew) { m.x = x; m.z = z; m.sp = 0; }
      } else m.sp = 0;
      m.cd -= dt;
      if (m.cd <= 0) {
        m.cd = rnd(1.2, 1.8);
        tracer(m, target);
        noteFight(target.id, { kind: 'gang', id: m.id }, ps);
        if (target.id === N.id) ck.hurtMe(m.dmg);
        else N.send({ t: 'gev', ev: 'hurt', to: target.id, dmg: m.dmg, patrol: true, crew: m.crew });
      }
      return;
    }
    if (m.flinch > 0) { m.flinch -= dt; m.sp = 0; m.aim = false; return; }
    if ((m.team === 'def' || m.team === 'riv') && m.crew === TURF[m.d.id]?.crew) {
      const opponents = contested.get(m.d.id);
      if (opponents?.length) { cornerFight(m, dt, opponents); return; }
    }
    if (m.cornerTarget) { m.cornerTarget = null; resetWalk(m); }
    if (m.team === 'def' && backUpAlly(m, dt, ps)) return;
    let tgt = null, td = 99;
    for (const q of MEN) { if (q.down > 0 || !foe(m, q)) continue; const d = dist(q, m); if (d < 34 && d < td) { td = d; tgt = q; } }
    if (m.team === 'raid') for (const q of ps) { if (q.car || q.y > 2.8) continue; const d = dist(q, m); if (d < 28 && d < td) { td = d; tgt = { x: q.x, z: q.z, pid: q.id }; } }
    m.aim = !!tgt;
    if (tgt) {
      m.yaw += wrapA(Math.atan2(tgt.x - m.x, tgt.z - m.z) - m.yaw) * Math.min(1, dt * 12);
      if (td > (m.team === 'raid' ? 13 : 16)) step(m, dt, tgt.x, tgt.z, m.team === 'raid' ? 3.2 : 3); else m.sp = 0;
      m.cd -= dt;
      if (m.cd <= 0 && td < 28) {
        m.cd = rnd(0.9, 1.5); tracer({ x: m.x, z: m.z }, { x: tgt.x + rnd(-0.6, 0.6), z: tgt.z + rnd(-0.6, 0.6) });
        if (Math.random() < (m.team === 'raid' ? 0.4 : 0.55)) { if (tgt.pid) { noteFight(tgt.pid, { kind: 'gang', id: m.id }, ps); if (tgt.pid === N.id) ck.hurtMe(m.dmg); else N.send({ t: 'gev', ev: 'hurt', to: tgt.pid, dmg: m.dmg }); } else { tgt.hp -= m.dmg; if (tgt.hp <= 0) kill(tgt, null); } }
      }
    } else if (m.team === 'raid') step(m, dt, RAID ? RAID.d.x : m.x, RAID ? RAID.d.z : m.z, 3.4);
    else if (m.team === 'cop') step(m, dt, m.d.x + 6, m.d.z + 6, 3.6);
    else if (m.team === 'riv') { m.wait -= dt; if (m.wait <= 0) { m.wait = rnd(3, 8); const a = rnd(0, 6.28), r = rnd(0, 9); m.wx = m.post.x + Math.cos(a) * r; m.wz = m.post.z + Math.sin(a) * r; } if (m.wx !== undefined && dist(m, { x: m.wx, z: m.wz }) > 1) step(m, dt, m.wx, m.wz, 1.5); else m.sp = 0; }
    else {
      const visit = spawned.get(m.d.id)?.visitor;
      const person = visit?.guard === m && ps.find(p => p.id === visit.player);
      if (!person) { walkCorner(m, dt); return; }
      if (dist(m, person) > 2.6) cornerStep(m, dt, person, 1.95);
      else { m.sp = 0; m.yaw += wrapA(Math.atan2(person.x - m.x, person.z - m.z) - m.yaw) * Math.min(1, dt * 9); }
    }
  }
  function simTick(dt) {
    const ps = players();
    manageDefenders(ps); manageRivals(ps); managePatrols(dt, ps);
    updateContests(ps); updateChecks(dt, ps);
    nextRaid -= dt; if (nextRaid <= 0) { nextRaid = 20; if (!RAID && !(ck.mode && ck.mode !== 'free')) startRaid(ps); }
    nextWar -= dt; if (nextWar <= 0) { nextWar = rnd(70, 130); tickWar(); }
    tickRaid(dt, ps);
    const reservations = new Map();
    for (const m of MEN) if (m.patrol && m.patrolTarget && !(m.down > 0) && !reservations.has(m.patrolTarget))
      reservations.set(m.patrolTarget, m);
    for (let i = MEN.length - 1; i >= 0; i--) {
      const m = MEN[i];
      if (m.down > 0) { if (!contested.has(m.d.id) || !['def', 'riv'].includes(m.team) || m.patrol) m.down -= dt; if (m.down <= 0) { if (m.team === 'raid') { remove(m); continue; } m.hp = m.maxhp; m.p.root.rotation.x = 0; m.x = m.post.x; m.z = m.post.z; } else { m.p.root.position.set(m.x, city.groundAt(m.x, m.z) + 0.35, m.z); continue; } }
      think(m, dt, ps, reservations); m.g.visible = m.aim; animPerson(m.p, m.sp, dt, m.aim, false, false, 0);
      m.p.root.position.set(m.x, city.groundAt(m.x, m.z), m.z); m.p.root.rotation.y = m.yaw;
    }
    snapT += dt;
    if (snapT > 0.1) { snapT = 0; N.send({ t: 'gsnap', contestReady: [...contested.keys()], men: MEN.map((m) => [m.id, ({ def: 0, raid: 1, cop: 2, riv: 3 })[m.team], m.col, +m.x.toFixed(1), +m.z.toFixed(1), +m.yaw.toFixed(2), Math.round(m.hp), m.down > 0 ? 1 : 0, m.aim ? 1 : 0, +m.sp.toFixed(1), m.team === 'def' || m.team === 'raid' || m.patrol ? m.crew : '', m.d.id, m.patrol ? 1 : 0, backupPlayer(m) || '']), raid: RAID && { d: RAID.d.id, rv: RAID.rv.name, crew: RAID.crew, state: RAID.state, t: Math.round(RAID.t), prog: Math.round(RAID.prog) } }); }
  }
  const backupPlayer = (m) => m.backup?.enemy.kind === 'player' ? m.backup.enemy.id : null;

  /* ---------- puppets (everyone who is not the host) ---------- */
  function onSnap(m) {
    VIEW = m.raid || null; const now = performance.now(), seen = new Set();
    snapshotCorners = Array.isArray(m.contestReady) ? new Set(m.contestReady) : null;
    cornerSnapAt = now;
    for (const a of m.men) {
      const [id, tc, col, x, z, yaw, hp, down, aim, sp, crew, did, patrol, counterPlayer] = a; const raid = tc === 1 || tc === 3; seen.add(id); let q = PUP.get(id);
      if (!q) { const rv = RIVALS.find((r) => r.col === col), { p, g } = build(col, x, z, raid ? rv?.hair : tc === 2 ? '#222' : '#111', raid ? rv?.skin : tc === 2 ? 1 : undefined, tc === 0 ? 'smg' : 'pistol'); q = { id, p, g, team: ['def', 'raid', 'cop', 'riv'][tc], col, x, z, yaw, tx: x, tz: z, tyaw: yaw, hp, down: 0, gang: true, aim: 0, sp: 0, vx: 0, vz: 0, gangHit(dmg) { N.send({ t: 'ghit', id: this.id, dmg }); this.hp -= dmg; if (this.hp <= 0) { this.dwn = 1; this.hitDown = true; } } }; if (patrol && rv) { q.patrol = true; q.crew = rv.name; p.root.userData.roamingRival = true; } PUP.set(id, q); }
      if (tc === 0) identifyDefender(q, crew || owner(did), did);
      q.counterPlayer = counterPlayer; q.d = districtById.get(did);
      const ds = Math.max(0.05, (now - (q.seen || now - 100)) / 1000); q.vx = Math.max(-6, Math.min(6, (x - q.tx) / ds)); q.vz = Math.max(-6, Math.min(6, (z - q.tz) / ds));
      q.tx = x; q.tz = z; q.tyaw = yaw; q.hp = hp; if (!q.hitDown) q.dwn = down; if (!down) q.hitDown = false; q.aim = aim; q.ssp = sp; q.seen = now;
    }
    for (const [id, q] of PUP) if (!seen.has(id)) { removeModel(q); PUP.delete(id); }
  }
  function puppetTick(dt) {
    for (const q of PUP.values()) {
      const k = 1 - Math.exp(-dt * 14), ex = Math.min(0.25, (performance.now() - q.seen) / 1000); q.x += (q.tx + q.vx * ex - q.x) * k; q.z += (q.tz + q.vz * ex - q.z) * k; q.yaw += wrapA(q.tyaw - q.yaw) * k;
      const dwn = !!q.dwn; if (dwn && !(q.down > 0)) { q.p.root.rotation.x = -Math.PI / 2; q.g.visible = false; } else if (!dwn && q.down > 0) q.p.root.rotation.x = 0; q.down = dwn ? 1 : 0;
      if (!dwn) { q.g.visible = !!q.aim; animPerson(q.p, q.ssp, dt, !!q.aim, false, false, 0); }
      q.p.root.position.set(q.x, city.groundAt(q.x, q.z) + (dwn ? 0.35 : 0), q.z); q.p.root.rotation.y = q.yaw;
    }
  }
  function clearAll() { for (const m of [...MEN]) remove(m); for (const q of PUP.values()) removeModel(q); PUP.clear(); spawned.clear(); rspawned.clear(); contested.clear(); snapshotCorners = undefined; cornerSnapAt = 0; patrolScan = 0; RAID = null; VIEW = null; }
  function onMsg(m) {
    if (m.t === 'gsnap') { if (!N.host() && N.fromHost?.(m.from)) onSnap(m); }
    else if (m.t === 'ghit' && N.host()) {
      const q = MEN.find(x => x.id === m.id);
      if (!q) return;
      const challenger = contested.get(q.d.id)?.some(p => p.id === m.from && dist(p, q) < 44);
      if (q.team === 'raid' || q.team === 'riv' || m.from && (backupPlayer(q) === m.from || q.team === 'def' && challenger)) {
        q.gangHit(Math.max(0, Math.min(40, +m.dmg || 0)), m.from);
      }
    }
    else if (m.t === 'gev') { if (m.ev === 'street-fight' || m.ev === 'street-fight-ended') {
      if (!N.host() || !Number.isSafeInteger(m.id) || m.id <= 0) return;
      if (m.ev === 'street-fight-ended') clearStreetBackup(m.from, m.id);
      else if (Number.isFinite(m.x) && Number.isFinite(m.z)) noteFight(m.from, { kind: 'street', id: m.id, x: m.x, z: m.z });
    } else if (m.ev === 'civilian-hit') {
      if (N.host() && Number.isFinite(m.x) && Number.isFinite(m.z)) protectCivilian(players().find(p => p.id === m.from), m);
    } else if (m.ev === 'defense-hit') {
      if (!N.fromHost?.(m.from) || m.to !== N.id || !Number.isFinite(m.x) || !Number.isFinite(m.z) ||
          dist(m, pl) > 6 || !Number.isFinite(m.dmg) || m.dmg <= 0 || !canDefendAgainst(localPlayer())) return;
      const guard = PUP.get(m.guard);
      if (guard) tracer(guard, m);
      ck.hurtMe(Math.min(22, m.dmg));
    } else if (m.ev === 'backup-joined' || m.ev === 'backup-shot') {
      if (!N.fromHost?.(m.from)) return;
      if (m.ev === 'backup-joined') { if (m.to === N.id && m.crew === myCrew()) toast('Your crew stepped in', 2200); }
      else if (Number.isFinite(m.x) && Number.isFinite(m.z)) {
        const guard = PUP.get(m.guard);
        if (guard && dist(guard, pl) < 50) tracer(guard, m);
        takeBackupDamage(m);
      }
    } else if (m.ev === 'corner-check' || m.ev === 'corner-shot' || m.ev === 'corner-contested') {
      if (!N.fromHost?.(m.from)) return;
      const guard = PUP.get(m.guard);
      if (m.ev === 'corner-check') cornerNotice(m);
      else if (m.ev === 'corner-contested') handle(m);
      else if (m.to === N.id && Number.isFinite(m.x) && Number.isFinite(m.z) && dist(m, pl) < 5) {
        if (guard && dist(guard, pl) < 50) tracer(guard, m);
        takeCornerDamage(m);
      }
    } else if (m.ev === 'hurt') {
      if (m.to !== N.id || pl.y > 2.8) return;
      if (m.patrol && (C.canConfront?.() === false || (m.crew ? territoryCrew(pl) !== m.crew : !isRivalCrew(territoryCrew(pl))))) return;
      ck.hurtMe(m.dmg);
    } else if (m.ev === 'war') { /* turf msg already carries the change */ } else if (!N.host()) handle(m); else if (m.ev === 'pay') handle(m); }
  }
  function tick(dt) {
    const h = N.host(); if (h !== wasHost) { clearAll(); wasHost = h; nextRaid = rnd(40, 60); }
    fightTime += dt;
    scanStreetFight(dt, h);
    if (h) simTick(dt); else puppetTick(dt);
    income += dt; if (income >= 60) { income = 0; const n = DISTRICTS.filter((d) => mine(d.id)).length; if (n) { const v = Math.round(10 * (1 + 0.6 * U.bank)) * n; SAVE.cash += v; save(); paintCash(); toast(`Crew income +$${v}`, 1600); } }
    for (let i = tracers.length - 1; i >= 0; i--) { tracers[i].t -= dt; if (tracers[i].t <= 0) { scene.remove(tracers[i].m); tracers[i].m.geometry.dispose(); tracers.splice(i, 1); } }
  }

  /* ---------- UI helpers for the Crew app ---------- */
  const price = (k) => UPG[k].base * (U[k] + 1);
  const raidNow = () => (N.host() ? (RAID && { rv: RAID.rv.name, d: RAID.d.id, crew: RAID.crew, state: RAID.state, t: RAID.t, prog: RAID.prog }) : VIEW);
  /* ---------- player takeovers: the owners fight back ---------- */
  function provoke(d) {
    const rv = rivalOf(TURF[d.id]?.crew);
    const posts = cornerPosts(d);
    for (const post of posts.slice(2, 4)) {
      const m = spawn('riv', rv.col, post.x, post.z, d, rv.hair, rv.skin, 60, 7, 'pistol', rv.name);
      Object.assign(m, { post, cornerReinforcement: true, wait: 0 });
    }
  }
  function threats(d) {
    const crew = TURF[d.id]?.crew;
    if (crew && crew !== myCrew() && !N.host() &&
        (snapshotCorners === undefined || performance.now() - cornerSnapAt > 1500 ||
          snapshotCorners && !snapshotCorners.has(d.id))) return null;
    const source = N.host() ? MEN : PUP.values();
    let count = 0;
    for (const m of source) {
      if (m.down > 0 || m.patrol) continue;
      if (m.d === d && (m.team === 'def' || m.team === 'riv') && crew !== myCrew() &&
          (m.crew === crew || m.team === 'riv' && isRivalCrew(crew))) count++;
      else if (m.team === 'raid' && dist(m, d) < 9) count++;
    }
    return count;
  }
  function html() {
    const S = statsOf(myCrew()), held = DISTRICTS.filter((d) => mine(d.id)).length, R = raidNow();
    let h = `<div class="pcard" style="margin-top:8px"><b>Crew defense</b><small>${held} district${held === 1 ? '' : 's'} · ${S.n} defenders each · raids held ${SAVE.raids.won} / lost ${SAVE.raids.lost}</small>${R && R.crew === myCrew() ? `<small style="color:#ff6b5e">${R.state === 'stage' ? `⚠ ${R.rv} gathering at ${dname(R.d)} · go defend it` : R.state === 'warn' ? `⚠ ${R.rv} incoming in ${Math.ceil(R.t)}s` : `⚔ ${R.rv} at ${dname(R.d)} · ${Math.round(R.prog)}% lost`}</small>` : ''}</div><div class="plist">`;
    for (const k of Object.keys(UPG)) { const u = UPG[k], max = U[k] >= u.max;
      h += `<div class="pfr"><span class="pav sm" style="background:#222">${u.ic}</span><div><b>${u.name} <span style="opacity:.6">Lv ${U[k] + 1}</span></b><small>${u.now(U[k])}${max ? ' · MAX' : ' → ' + u.next(U[k])}</small></div>${max ? '' : `<button class="pbtn yes" data-up="${k}">$${price(k).toLocaleString()}</button>`}</div>`; }
    return h + '</div>';
  }
  function bind(el, redraw) {
    el.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => { const k = b.dataset.up; if (U[k] >= UPG[k].max) return; const p = price(k); if (SAVE.cash < p) { toast('Not enough cash'); return; } SAVE.cash -= p; U[k]++; save(); paintCash(); if (N.look) N.look(); toast(`${UPG[k].name} upgraded`); redraw(); }));
  }
  function dots() {
    const out = [], src = N.host() ? MEN : [...PUP.values()];
    for (const m of src) if ((m.team === 'raid' || (m.patrol && dist(m, pl) < 85)) && !(m.down > 0)) out.push({ x: m.x, z: m.z, c: m.col, r: 4 });
    const R = raidNow(); if (R) { const d = DISTRICTS.find((q) => q.id === R.d); if (d) out.push({ x: d.x, z: d.z, c: '#ff3b30', r: 9 }); }
    return out;
  }
  function targets() {
    const player = localPlayer(), host = N.host();
    const source = host ? MEN : [...PUP.values()];
    return source.filter(m => m.down <= 0 && (m.team === 'raid' || m.team === 'riv' ||
      (host ? backupPlayer(m) : m.counterPlayer) === N.id ||
      m.team === 'def' && m.d && isChallenger(player, m.d)));
  }
  // where the GPS should send you when your crew is under attack
  function alert() { const R = raidNow(); if (!R || R.crew !== myCrew()) return null; const d = DISTRICTS.find((q) => q.id === R.d); return d ? { x: d.x, z: d.z, label: `Defend ${d.name} · ${R.rv}` } : null; }
  return { threats, tick, html, bind, dots, targets, alert, onMsg, notePvp, civilianHit, get raid() { return RAID; }, MEN, PUP, U, forceRaid: () => { nextRaid = 0; }, stats: () => statsOf(myCrew()) };
}
