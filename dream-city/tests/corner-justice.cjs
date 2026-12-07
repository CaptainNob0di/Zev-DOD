/* Mobile browser coverage with a local test save; external services are blocked. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      return u.origin === origin && u.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      const d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
      localStorage.setItem('dct_save_v1', JSON.stringify({ name: 'Justice QA', crew: 'TEST', cash: 1000, made: true, gfx: 'potato',
        daily: { last: today, day: today }, cornerV1: { stock: 6, readyAt: Date.now() + 120000 },
      }));
    });
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 95000 });
    await page.evaluate(() => {
      DCT.renderer.render = () => {};
      document.getElementById('bStart').click();
      document.getElementById('bGo').click();
    });
    const saleAndArrest = await page.evaluate(() => {
      const { ck, city, SAVE } = DCT;
      const cops = ck.police.officers.splice(0), cars = ck.police.cars.splice(0);
      const x = city.roadC(1), z = city.roadC(1), readyAt = SAVE.cornerV1.readyAt;
      const noWitness = ck.witnessedCrime(2, 'Caught selling weed', 'dry-test', x, z);
      const cleanAtStart = ck.police.stars === 0 && SAVE.pending.length === 0;
      ck.police.officers.push({ x: x + 2, z, down: 0 });
      const witnessed = ck.witnessedCrime(2, 'Caught selling weed', 'live-test', x, z);
      const stars = ck.police.stars;
      const sale = SAVE.pending.some(c => c.why === 'Caught selling weed');
      ck.police.officers.splice(0, 1, ...cops);
      ck.police.cars.push(...cars);
      ck.arrest();
      const stored = JSON.parse(localStorage.getItem('dct_save_v1'));
      return { noWitness, cleanAtStart, witnessed, stars, sale, confiscated: stored.cornerV1.stock === 0,
        possession: stored.pending.some(c => c.why === 'Possession of weed stock'), growIntact: stored.cornerV1.readyAt === readyAt };
    });
    assert.deepEqual(saleAndArrest, { noWitness: false, cleanAtStart: true, witnessed: true, stars: 2, sale: true,
      confiscated: true, possession: true, growIntact: true });
    console.log('PASS sale witness, wanted stars, booking possession, and protected grow timer');
    await page.waitForFunction(() => document.getElementById('ckShop').classList.contains('on'));
    const prison = await page.evaluate(() => {
      const { ck, SAVE, scene, pl, update } = DCT;
      ck.closeShop();
      ck.startCustody('prison', 600);
      ck.JUSTICE.phase = 'yard'; ck.JUSTICE.phaseT = 350; ck.JUSTICE.friskT = 350;
      const guards = ck.JUSTICE.guardsP.splice(0);
      update(.08);
      const move = name => {
        const node = scene.getObjectByName(name);
        Object.assign(pl, { x: node.position.x, y: .35, z: node.position.z, vx: 0, vz: 0, vy: 0 });
      };
      const use = () => ck.onKey('KeyE');
      const cash = SAVE.cash;
      move('Yard runner'); use();
      move('Yard parcel'); use();
      const carry = SAVE.custody.yardParcel === true;
      move('Yard runner'); use();
      const paidParcel = SAVE.cash - cash;
      move('Card shark'); use();
      for (let i = 0; i < 80 && !document.getElementById('ckAct').textContent.includes('MATCH NOW'); i++) update(.05);
      use();
      const paidCard = SAVE.cash - cash - paidParcel;
      for (let i = 0; i < 64; i++) update(.26);
      move('Yard runner'); use();
      move('Yard parcel'); use();
      const beforeSearch = SAVE.custody.yardParcel;
      SAVE.cornerV1.stock = 3; // Simulate an older save arriving in custody with carried stock.
      const before = SAVE.custody.left, readyAt = SAVE.cornerV1.readyAt;
      const walkingGuard = guards.find(g => !g.tower);
      Object.assign(walkingGuard, { x: pl.x, z: pl.z, frisk: true, busyT: 0, target: null });
      ck.JUSTICE.guardsP.push(walkingGuard);
      ck.tick(.04, true);
      const stored = JSON.parse(localStorage.getItem('dct_save_v1'));
      return { carry, paidParcel, paidCard, beforeSearch, parcelSeized: stored.custody.yardParcel === false,
        weedSeized: stored.cornerV1.stock === 0, growIntact: stored.cornerV1.readyAt === readyAt,
        penalty: stored.custody.left - before, notice: document.getElementById('toast').textContent };
    });
    assert.ok(prison.carry && prison.paidParcel === 85 && prison.paidCard === 45, JSON.stringify(prison));
    assert.ok(prison.beforeSearch && prison.parcelSeized && prison.weedSeized && prison.growIntact, JSON.stringify(prison));
    assert.ok(prison.penalty >= 19.8 && prison.penalty <= 20.1, JSON.stringify(prison));
    assert.match(prison.notice, /Shakedown.*yard parcel/);
    assert.deepEqual(errors, []);
    console.log('PASS yard parcel and card payouts; a real guard shakedown seizes carried contraband and preserves the grow');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
