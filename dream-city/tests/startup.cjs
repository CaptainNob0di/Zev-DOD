/* DCT_CHROMIUM=/usr/bin/chromium node dream-city/tests/startup.cjs */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
const modulePath = new URL('game.js', url).pathname;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3,
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text());
    });
    await page.addInitScript(() => {
      const d = new Date();
      const today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
      localStorage.setItem('dct_save_v1', JSON.stringify({
        daily: { last: today, day: today, goals: [] },
        name: 'Saved Rider', crew: 'TEST', cash: 5432, made: true, gfx: 'potato',
        guns2: { pistol: true }, ammo2: { pistol: { mag: 15, res: 10 } },
        turf: { '1-1': { crew: 'TEST', col: '#ffd60a', t: Date.now() - 600000 } },
        ops: { last: Date.now() - 120000, list: { kicks: { d: '1-1', stock: 18, sup: 40, heat: 0 } } },
      }));
    });

    let releaseModule;
    const blocked = new Promise((resolve) => { releaseModule = resolve; });
    await page.route('**/*', async (route) => {
      const resource = new URL(route.request().url());
      if (resource.origin !== origin || resource.pathname === '/zev-welcome.js') return route.abort();
      if (resource.pathname === modulePath) await blocked;
      return route.continue();
    });

    await page.goto(url, { waitUntil: 'commit' });
    await page.locator('#boot.behind-menu').waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(await page.evaluate(() => Boolean(window.DCT)), false);
    await page.locator('#bStart').tap({ timeout: 5000 });
    assert.equal(await page.locator('#inName').inputValue(), 'Saved Rider');
    await page.locator('#inName').fill('Ready Rider');
    await page.locator('#bGo').tap({ timeout: 5000 });
    assert.equal(await page.locator('#startupStatus').textContent(), 'Getting Dream City ready…');
    assert.equal(await page.evaluate(() => Boolean(window.DCT)), false);
    console.log('PASS mobile menu, saved profile, and city entry stay usable with the game download held');

    releaseModule();
    await page.waitForFunction(() => (window.DCT?.myCar && !document.getElementById('boot')) ||
      /DCT-/.test(document.getElementById('startupStatus')?.textContent), undefined, { timeout: 70000 });
    assert.equal(await page.locator('#startupStatus').textContent(), '', 'City startup should not show a failure code');
    assert.equal(await page.locator('#startupNote').isHidden(), true);
    assert.equal(await page.evaluate(() => DCT.SAVE.name), 'Ready Rider');
    assert.ok(await page.evaluate(() => DCT.SAVE.cash >= 5432));
    assert.ok(await page.evaluate(() => DCT.ck.PLACES.some(place => place.id === 'op_kicks')));
    assert.ok(await page.evaluate(() => DCT.SAVE.ops.list.kicks.stock > 18));
    assert.equal(await page.evaluate(() => DCT.TURF['1-1'].crew), 'TEST');
    assert.deepEqual(errors, []);
    console.log('PASS one queued tap enters the city after a real WebGL frame, retaining saved progress, territory, and a running crew operation');

    const shot = await page.evaluate(() => {
      const { ck, camera, city, scene, pl, PEDS, SAVE } = DCT;
      const x = city.roadC(2), z = city.roadC(2);
      const target = PEDS[0];
      Object.assign(pl, { x, y: 0, z, vx: 0, vz: 0 });
      Object.assign(target, { x, z: z + 4, hp: 10, down: 0 });
      target.p.root.position.set(x, 0, z + 4);
      camera.position.set(x, 1.2, z);
      camera.lookAt(x, 1.2, z + 5);
      camera.updateMatrixWorld(true);
      ck.pickWeapon(0);
      const cash = SAVE.cash, reserve = ck.AMMO.pistol.res;
      ck.K.cd = 0;
      ck.fire();
      const loot = scene.getObjectByName('NPC loot');
      return { down: target.down > 0, loot: !!loot, cash, reserve, noAutoCredit: SAVE.cash === cash && ck.AMMO.pistol.res === reserve };
    });
    assert.deepEqual(shot, { down: true, loot: true, cash: 5432, reserve: 10, noAutoCredit: true });
    await page.evaluate(() => {
      const loot = DCT.scene.getObjectByName('NPC loot');
      Object.assign(DCT.pl, { x: loot.position.x, z: loot.position.z, vx: 0, vz: 0 });
    });
    await page.waitForFunction(() => !DCT.scene.getObjectByName('NPC loot'));
    const collected = await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem('dct_save_v1'));
      return { cash: DCT.SAVE.cash, reserve: DCT.ck.AMMO.pistol.res, sameSave: stored.cash === DCT.SAVE.cash && stored.ammo2.pistol.res === DCT.ck.AMMO.pistol.res };
    });
    assert.ok(collected.cash >= shot.cash + 12 && collected.cash <= shot.cash + 30);
    assert.ok(collected.reserve >= shot.reserve + 3 && collected.reserve <= shot.reserve + 6);
    assert.equal(collected.sameSave, true);
    assert.deepEqual(errors, []);
    console.log('PASS a downed NPC leaves a pickup; walking over it adds and saves cash and reserve ammo');

    // The first real frame has already rendered. Speed up the simulation for the corner loop.
    await page.evaluate(() => {
      const { city, pl, ck, renderer } = DCT;
      renderer.render = () => {};
      ck.police.stars = 0;
      ck.police.clear();
      const l = city.lots.find(l => l.i === 1 && l.j === 1);
      const x = l.x0 + 4, z = l.z0 + 4;
      Object.assign(pl, { x, z, y: city.groundAt(x, z), vx: 0, vz: 0, vy: 0 });
    });
    const cashBeforeCorner = await page.evaluate(() => DCT.SAVE.cash);
    const openCorner = async () => {
      await page.locator('#hPhone').tap();
      await page.locator('#phHome').tap();
      await page.locator('[data-app="corner"]').tap();
    };
    await openCorner();
    await page.locator('[data-corner="buy"]').tap();
    await page.locator('[data-corner="grow"]').tap();
    await page.evaluate(() => { DCT.SAVE.cornerV1.readyAt = Date.now() - 1; });
    await page.locator('[data-corner="harvest"]').tap();
    const prep = await page.evaluate(() => ({ stock: DCT.SAVE.cornerV1.stock, cash: DCT.SAVE.cash }));
    assert.deepEqual(prep, { stock: 14, cash: cashBeforeCorner - 165 });

    await page.locator('[data-corner="self"]').tap();
    await page.locator('#phClose').tap();
    await page.evaluate(() => {
      for(let i = 0; i < 100 && !document.getElementById('spd').textContent.includes('SELL STOCK'); i++) DCT.update(.12);
    });
    assert.ok(await page.evaluate(() => DCT.scene.getObjectByName('Corner customer')));
    assert.equal(await page.locator('#tCar').textContent(), 'SELL');
    await page.locator('#tCar').tap();
    assert.equal(await page.evaluate(() => DCT.SAVE.cornerV1.sold), 1);

    await openCorner();
    await page.locator('[data-corner="crew"]').tap();
    await page.locator('[data-corner="crew"]').tap();
    await page.locator('[data-corner="crew"]').tap();
    assert.equal(await page.locator('[data-corner="crew"]').isDisabled(), true);
    await page.locator('[data-corner="recall"]').tap();
    assert.equal(await page.locator('[data-corner="crew"]').isEnabled(), true);
    await page.locator('[data-corner="crew"]').tap();
    await page.locator('#phClose').tap();
    const crewResult = await page.evaluate(() => {
      const crew = DCT.scene.children.filter(o => o.name === 'Corner crew seller');
      for (let i = 0; i < 130 && DCT.SAVE.cornerV1.sold < 4; i++) DCT.update(.12);
      const stored = JSON.parse(localStorage.getItem('dct_save_v1')).cornerV1;
      return { sellers: crew.length, tagged: crew.some(o => o.children.some(n => n.isSprite)),
        sold: stored.sold, stock: stored.stock, earned: stored.earned };
    });
    assert.ok(crewResult.sellers === 3 && !crewResult.tagged && crewResult.sold === 4 &&
      crewResult.stock === 10 && crewResult.earned >= 120, JSON.stringify(crewResult));
    const remote = await page.evaluate(() => {
      const { NET, pl, SAVE } = DCT;
      NET.N.inv.red.n = 2;
      const deals = NET.N.stats.deals;
      pl.z += 68;
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
      for (let i = 0; i < 160; i++) DCT.update(.12);
      const paused = NET.N.inv.red.n === 2 && SAVE.cornerV1.sold === 4;
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
      for (let i = 0; i < 230 && (NET.N.inv.red.n === 2 || SAVE.cornerV1.sold === 4); i++) DCT.update(.12);
      delete navigator.onLine;
      const stored = JSON.parse(localStorage.getItem('dct_save_v1'));
      return { paused, stash: stored.net.inv.red.n, deals: stored.net.stats.deals - deals,
        sold: stored.cornerV1.sold, remainsOpen: !!DCT.scene.getObjectByName('Corner crew seller') };
    });
    assert.ok(remote.paused && remote.stash < 2 && remote.deals >= 1 && remote.sold > 4 && remote.remainsOpen, JSON.stringify(remote));
    await openCorner();
    await page.locator('[data-corner="stop"]').tap();
    await page.locator('#phClose').tap();
    assert.equal(await page.evaluate(() => !!DCT.scene.getObjectByName('Corner crew seller')), false);
    assert.deepEqual(errors, []);
    console.log('PASS mobile Corner Sales: three untagged sellers, remote weed and chip sales, offline pause, saved inventory, and remote close');

    const hospitalPin = page.locator('.locationMarker[data-location="Dream City General Hospital"]:visible');
    async function faceHospital(distance) {
      await page.evaluate(distance => {
        const { HOSP, pl, cam, city, update } = DCT;
        const { x, z } = HOSP.entrance;
        Object.assign(pl, { x, z: z - distance, y: city.groundAt(x, z - distance), yaw: 0, vx: 0, vz: 0 });
        Object.assign(cam, { yaw: 0, pitch: .08, init: false });
        update(.15);
      }, distance);
      await hospitalPin.waitFor({ state: 'visible', timeout: 5000 });
      return hospitalPin.boundingBox();
    }
    const nearPin = await faceHospital(22);
    const farPin = await faceHospital(105);
    for (const pin of [nearPin, farPin]) {
      assert.equal(pin.width, 40);
      assert.ok(pin.y > 0 && pin.y < 844 * .6, JSON.stringify(pin));
    }
    assert.ok(await page.locator('.locationMarker:visible').count() <= 4);
    assert.equal(await hospitalPin.evaluate(el => getComputedStyle(el).filter), 'none');
    await page.locator('#hMenu').tap();
    await page.locator('#locationMarkers').waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
    console.log('PASS sharp full-resolution mobile location icons near and at 105 m, with no markers over the menu');

  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
