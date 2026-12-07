/* DCT_CHROMIUM=/usr/bin/chromium node dream-city/tests/recovery.cjs */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
const wait = (page, condition) => page.waitForFunction(condition, undefined, { timeout: 60000 });

async function ready(page, entry = url) {
  await page.goto(entry, { waitUntil: 'commit' });
  await wait(page, () => window.DCT && !document.getElementById('boot'));
}

async function mobileRecovery(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text());
  });
  await page.route('**/*', (route) => {
    const request = new URL(route.request().url());
    if (request.origin !== origin || request.pathname === '/zev-welcome.js') return route.abort();
    return route.continue();
  });
  await page.addInitScript(() => {
    if (localStorage.getItem('dct_save_v1')) return;
    const now = new Date(), today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
    localStorage.setItem('dct_save_v1', JSON.stringify({
      name: 'Recovery QA', made: true, gfx: 'ultra', cash: 12000, daily: { day: today, last: today },
      guns2: { pistol: true }, ammo2: { pistol: { mag: 2, res: 9 } },
    }));
  });
  const safe = new URL(url);
  safe.searchParams.set('safe', '1');
  const failModule = (route) => route.abort();
  const gameModule = (request) => request.pathname === new URL('game.js', url).pathname;
  await page.route(gameModule, failModule);
  await page.goto(url, { waitUntil: 'commit' });
  const retry = page.getByRole('link', { name: 'Retry in low graphics' });
  await retry.waitFor({ state: 'visible' });
  assert.equal(await page.locator('#boot .verge').isVisible(), true);
  assert.equal(await retry.getAttribute('href'), safe.href);
  await page.unroute(gameModule, failModule);
  await retry.tap();
  await wait(page, () => window.DCT && !document.getElementById('boot'));
  assert.equal(await page.evaluate(() => DCT.Q.level), 0);
  assert.equal(await page.evaluate(() => DCT.SAVE.gfx), 'ultra');
  console.log('PASS mobile module failure, low-graphics retry and saved graphics preference');

  await ready(page);
  await page.locator('#bStart').tap();
  // The real menu has rendered. Avoid measuring Ultra frame latency on a software GPU.
  const gfx = await page.evaluate(() => {
    document.getElementById('bGo').click();
    const { renderer, Q, camera } = DCT;
    const actual = { tier: Q.level, ratio: renderer.getPixelRatio(), far: camera.far };
    Q.set('potato');
    renderer.render = () => {};
    DCT.REFLX.tick = () => {};
    return actual;
  });
  assert.equal(gfx.tier, 4);
  assert.ok(Number.isFinite(gfx.ratio) && gfx.ratio > 0 && Number.isFinite(gfx.far));
  console.log('PASS startup from a saved Ultra setting');

  {
    const supply = (id) => page.locator(`[data-supply="${id}"]`);
    await page.locator('#hPhone').tap();
    await page.locator('#phHome').tap();
    await page.locator('[data-app="supplies"]').tap();
    assert.equal(await supply('ammo:1').count(), 0);
    const cash = await page.evaluate(() => DCT.SAVE.cash);
    for (const kind of ['ammo', 'armor']) {
      for (let tier = 1; tier <= 3; tier++) await supply('capacity:' + kind).tap();
      assert.equal(await supply('capacity:' + kind).isDisabled(), true);
    }
    await supply('ammo:0').tap();
    await supply('armor').tap();
    assert.equal(await supply('ammo:0').isDisabled(), true);
    assert.equal(await supply('armor').isDisabled(), true);
    const result = await page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem('dct_save_v1'));
      DCT.ck.buySupply('ammo:1');
      DCT.ck.buySupply('capacity:ammo');
      return { cash: DCT.SAVE.cash, capacity: save.supplyCapacity, ammo: save.ammo2.pistol, armor: DCT.ck.K.sh };
    });
    assert.deepEqual(result, {
      cash: cash - 9730, capacity: { ammo: 3, armor: 3 }, ammo: { mag: 15, res: 180 }, armor: 200,
    });
    await page.locator('#phClose').tap();
    console.log('PASS mobile supply purchases, tier caps, balances and save data');
  }

  const recovered = await page.evaluate(() => {
    const { HOSP, ck, pl, me, SAVE } = DCT;
    const ambulance = HOSP.UNITS[0];
    Object.assign(pl, { x: ambulance.bay.x + 2, z: ambulance.bay.z, vx: 0, vz: 0, y: 0 });
    const cash = SAVE.cash, position = [pl.x, pl.z];
    ck.hurtMe(450);
    let sawTreatment = false, sawLift = false;
    for (let i = 0; i < 700 && HOSP.downed; i++) {
      HOSP.tick(.05);
      sawTreatment ||= ambulance.state === 'treat';
      sawLift ||= ambulance.state === 'assist' && me.root.visible && me.root.rotation.x > -1.5 && me.root.rotation.x < -.1;
    }
    return { sawTreatment, sawLift, hp: ck.K.hp, downed: HOSP.downed, dead: ck.K.dead,
      stayed: pl.x === position[0] && pl.z === position[1], bill: cash - SAVE.cash, cancelled: !ambulance.job };
  });
  assert.deepEqual(recovered, { sawTreatment: true, sawLift: true, hp: 60, downed: false, dead: false, stayed: true, bill: 75, cancelled: true });
  await page.evaluate(() => DCT.ck.hurtMe(450));
  await page.locator('#emsGo').tap();
  assert.deepEqual(await page.evaluate(() => ({ downed: DCT.HOSP.downed, hp: DCT.ck.K.hp, inside: DCT.HOSP.inside(DCT.pl.x, DCT.pl.z) })),
    { downed: false, hp: 100, inside: true });
  console.log('PASS EMT treatment, assist animation, on-site recovery and optional ER transport');

  await ready(page, safe.href);
  assert.deepEqual(await page.evaluate(() => ({
    capacity: DCT.SAVE.supplyCapacity, reserve: DCT.ck.AMMO.pistol.res,
    armorLimit: DCT.ck.supplyOffers().find((offer) => offer.id === 'armor').detail,
  })), { capacity: { ammo: 3, armor: 3 }, reserve: 180, armorLimit: '0 / 200 armor' });
  assert.deepEqual(errors, []);
  console.log('PASS capacity tiers and reserve ammo restored after reload');
  await page.close();
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try { await mobileRecovery(browser); }
  finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
