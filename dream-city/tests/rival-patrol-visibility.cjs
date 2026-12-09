/* Mobile low-graphics visibility, using actual scene, camera and draw layers (local server only). */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/?safe=1';
const origin = new URL(url).origin;
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      return u.origin === origin && u.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      const d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
      localStorage.setItem('dct_save_v1', JSON.stringify({ name: 'Patrol QA', crew: 'TEST', cash: 500,
        made: true, gfx: 'potato', daily: { day: today, last: today, goals: [] } }));
    });
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 90000 });
    const result = await page.evaluate(() => {
      const { G } = window.__dct;
      const { TURF, Q, update, renderer, city, pl, camera, cam, scene } = DCT;
      const draw = renderer.render.bind(renderer);
      renderer.render = () => {};
      document.getElementById('bStart').click();
      document.getElementById('bGo').click();
      for (const id of Object.keys(TURF)) delete TURF[id];
      const walk = () => G.MEN.filter(m => m.patrol);
      for (let i = 0; i < 20; i++) { update(.1); scene.updateMatrixWorld(true); }
      const initial = walk().map(m => [m.crew, Math.hypot(pl.x - m.x, pl.z - m.z)]);
      function inView(m) {
        const r = m.p.root;
        if (!r.visible || !r.userData.roamingRival || !camera.layers.test(r.getObjectByProperty('isMesh', true).layers) ||
            city.blocked(camera.position.x, camera.position.z, m.x, m.z, 1.5)) return false;
        const p = r.position.clone().add({ x: 0, y: 1.5, z: 0 }).project(camera);
        return Math.abs(p.x) < .95 && Math.abs(p.y) < .95 && p.z > -1 && p.z < 1;
      }
      const seen = new Set();
      let peak = 0;
      for (let k = 0; k < 12; k++) {
        cam.yaw = k * Math.PI / 6;
        cam.init = false;
        for (let i = 0; i < 4; i++) { update(.1); scene.updateMatrixWorld(true); }
        camera.updateMatrixWorld();
        const onScreen = walk().filter(inView);
        onScreen.forEach(m => seen.add(m.crew));
        if (onScreen.length > peak) { draw(scene, camera); peak = onScreen.length; }
      }
      const rival = walk()[0];
      const boundary = city.roadC(1), z = boundary + 12;
      const approach = () => {
        Object.assign(pl, { x: boundary + 2, z, y: 0, vx: 0, vz: 0 });
        Object.assign(rival, { x: boundary + 4, z: z + 2, cd: .1, patrolTarget: null, patrolHot: false });
      };
      approach();
      G.tick(.1);
      const neutral = !rival.patrolTarget && !rival.aim;
      TURF['1-1'] = { crew: rival.crew, col: rival.col, t: Date.now() };
      approach();
      G.tick(.1);
      const warned = rival.patrolTarget === DCT.meId && !rival.aim;
      G.tick(2.7);
      const attacked = rival.aim;
      pl.x = boundary - 2;
      G.tick(.1);
      const backedOff = !rival.patrolTarget && !rival.aim;
      delete TURF['1-1'];
      approach();
      DCT.PVP.protectT = 0;
      const health = DCT.ck.K.hp;
      rival.gangHit(1);
      G.tick(.31);
      G.tick(.3);
      const selfDefense = rival.defense?.attacker === DCT.meId && rival.defense.personal && DCT.ck.K.hp < health;
      rival.defense = null;
      DCT.ck.K.hp = 100;
      TURF['1-1'] = { crew: rival.crew, col: rival.col, t: Date.now() };
      const pedestrian = DCT.PEDS[0];
      for (const q of DCT.PEDS) Object.assign(q, { x: boundary - 30, z: z + 18 });
      Object.assign(pl, { x: boundary + 2, z, yaw: 0 });
      Object.assign(rival, { x: boundary + 5, z: z + 4, patrolTarget: null, patrolHot: false });
      Object.assign(pedestrian, { x: pl.x, z: z + 1.15, hp: 30, down: 0, brave: false, fight: 0 });
      DCT.ck.pickWeapon(-1);
      DCT.ck.punch();
      const civilianDefense = pedestrian.fight > 0 && !pedestrian.flee;
      const intervened = G.MEN.some(m => m.defense?.attacker === DCT.meId && !m.defense.personal);
      pedestrian.fight = 0;
      for (const m of G.MEN) m.defense = null;
      TURF['1-1'] = { crew: 'TEST', col: '#ffc632', t: Date.now() };
      TURF['1-0'] = { crew: rival.crew, col: rival.col, t: Date.now() };
      Object.assign(pl, { x: boundary + 11, z: boundary - 2, y: 0 });
      Object.assign(rival, { x: pl.x + 3, z: pl.z - 2, cd: .01, patrolTarget: DCT.meId, patrolProvoked: true });
      const obstruction = city.solid(boundary - 5, boundary - .2, boundary + 30, boundary + .2, 6, 'wall');
      G.tick(.2);
      const unseenFight = !G.MEN.some(m => m.backup);
      obstruction.disabled = true;
      rival.cd = .01;
      const before = rival.hp;
      for (let i = 0; i < 14 && rival.hp === before; i++) G.tick(.2);
      const helper = G.MEN.find(m => m.backup?.enemy.id === rival.id);
      const assisted = Boolean(helper && rival.hp < before);
      pl.z -= 80;
      G.tick(.15);
      const returned = helper && helper.backup === null;
      const untagged = walk().every(m => !m.p.root.children.some(o => o.isSprite));
      return { initial, peak, seen: [...seen].sort(), tier: Q.level, neutral, warned, attacked, backedOff, selfDefense, civilianDefense, intervened, unseenFight, assisted, returned, untagged };
    });
    assert.equal(result.tier, 0, JSON.stringify(result));
    assert.equal(result.initial.length, 6, JSON.stringify(result));
    assert.ok(result.initial.every(([, d]) => d > 10 && d < 34), JSON.stringify(result));
    assert.ok(result.peak >= 2, JSON.stringify(result));
    assert.deepEqual(result.seen, ['IRON KINGS', 'NEON VIPERS', 'NIGHT OWLS'], JSON.stringify(result));
    assert.equal(result.neutral && result.warned && result.attacked && result.backedOff, true, JSON.stringify(result));
    assert.equal(result.selfDefense && result.civilianDefense && result.intervened, true, JSON.stringify(result));
    assert.equal(result.unseenFight && result.assisted && result.returned, true, JSON.stringify(result));
    assert.equal(result.untagged, true, JSON.stringify(result));
    assert.deepEqual(errors, []);
    console.log('PASS: six mobile low-graphics walkers spawn near the player, and all three crews render in the camera sweep');
    console.log('PASS: roaming crew stays calm on neutral ground, escalates on its block and stops at the road centerline');
    console.log('PASS: a struck rival retaliates on neutral ground, a struck pedestrian counters, and a nearby rival intervenes on its territory');
    console.log('PASS: a wall prevents backup, a clear view allows defense against a rival, and the defender disengages when the player leaves');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
