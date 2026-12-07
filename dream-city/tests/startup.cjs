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
    await page.addInitScript(() => localStorage.setItem('dct_save_v1', JSON.stringify({
      name: 'Saved Rider', crew: 'TEST', cash: 5432, made: true, gfx: 'potato',
      guns2: { pistol: true }, ammo2: { pistol: { mag: 15, res: 10 } },
      turf: { '1-1': { crew: 'TEST', col: '#ffd60a', t: Date.now() - 600000 } },
      ops: { last: Date.now() - 120000, list: { kicks: { d: '1-1', stock: 18, sup: 40, heat: 0 } } },
    })));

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

  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
