/* Run against a local static server: DCT_TEST_URL=http://127.0.0.1:3000/dream-city/ node dream-city/tests/gameplay.cjs */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
const softwareWebGLFast = process.env.DCT_SOFTWARE_WEBGL_FAST === '1';
const wait = (page, condition, arg) => page.waitForFunction(condition, arg, { timeout: 60000 });
const pressUse = (page, touch) => touch ? page.locator('#tCar').tap() : page.keyboard.press('e');

async function setup(page, name) {
  const errors = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text());
  });
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    // Hosted services are exercised separately. Local gameplay never writes to the live lobby.
    return route.abort();
  });
  await page.addInitScript(name => {
    localStorage.setItem('zev_welcome_seen', String(Date.now()));
    if (localStorage.getItem('dct_save_v1')) return;
    const now = new Date(), today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
    localStorage.setItem('dct_save_v1', JSON.stringify({
      name, crew: 'QA', cash: 1400, made: true, gfx: 'potato',
      daily: { day: today, last: today },
      guns2: { pistol: true }, ammo2: { pistol: { mag: 11, res: 60 } },
      inventoryV1: { home: { pistol: 25 }, medkits: 2, trunks: { hatch: { pistol: 12 } } },
      lifeV1: { leases: { 0: Date.now() + 3600000 }, job: 'delivery', shifts: 1 },
    }));
  }, name);
  await page.goto(url, { waitUntil: 'commit' });
  await wait(page, () => !!window.DCT && !document.getElementById('boot'));
  if (softwareWebGLFast) {
    // A real WebGL frame opened the menu. Keep the same browser inputs and simulation for the controls.
    await page.evaluate(() => {
      DCT.renderer.render = () => {};
      DCT.REFLX.tick = () => {};
    });
  }
  return errors;
}

async function begin(page) {
  await page.locator('#bStart').click();
  await page.locator('#bGo').click();
  await wait(page, () => document.body.classList.contains('playing') && !!DCT.car);
  await page.evaluate(() => document.activeElement.blur());
}

async function presentationTest(page) {
  await wait(page, () => DCT.camera.position.z > DCT.HOMES[1].z + 25);
  assert.equal(await page.evaluate(() => DCT.scene.getObjectByName('Street lobby').visible), true);
  assert.equal(await page.evaluate(() => DCT.scene.getObjectByName('Neon stage rings').visible), true);
  assert.equal(await page.locator('#title .dx-crest svg').count(), 1);
  await page.locator('#lbStyle').click();
  await wait(page, () => document.querySelector('#creator').classList.contains('on') &&
    Math.abs(DCT.camera.position.x - DCT.HOMES[1].x) < 3 && DCT.camera.position.z < DCT.HOMES[1].z);
  const camera = await page.evaluate(() => DCT.camera.position.toArray());
  await page.getByRole('button', { name: 'Hair fade', exact: true }).click();
  await wait(page, () => DCT.SAVE.look.hair === 'fade');
  assert.deepEqual(await page.evaluate(() => DCT.camera.position.toArray()), camera);
  await page.getByRole('button', { name: 'Blue', exact: true }).click();
  await page.getByRole('button', { name: 'Faded', exact: true }).click();
  assert.deepEqual(await page.evaluate(() => {
    const look = JSON.parse(localStorage.getItem('dct_save_v1')).look;
    return [look.faceCovering, look.denimWash];
  }), ['Blue', true]);
  await page.locator('#crDone').click();
  await wait(page, () => document.querySelector('#title').classList.contains('on') &&
    DCT.camera.position.z > DCT.HOMES[1].z + 25);
  assert.equal(await page.evaluate(() => DCT.scene.getObjectByName('Street lobby').getObjectsByProperty('name', 'Pleated face covering').length >= 3), true);
  console.log('PASS street menu, character creator, and saved face covering and denim');
}

async function cabinetTest(page) {
  const placed = await page.evaluate(() => {
    const home = DCT.HOMES[0];
    DCT.PH.offers.length = 0;
    Object.assign(DCT.pl, { x: home.x, z: home.entryZ, y: .25, vx: 0, vz: 0 });
    DCT.cam.yaw = Math.PI;
    DCT.cam.init = false;
    return { x: home.x, z: home.z };
  });
  await pressUse(page, false);
  await wait(page, () => DCT.HOMES[0].entry.solid.disabled);
  await page.keyboard.down('w');
  await wait(page, z => DCT.pl.z < z + 8, placed.z);
  await page.keyboard.up('w');

  await page.evaluate(() => {
    const home = DCT.HOMES[0];
    Object.assign(DCT.pl, { x: home.lift.x, z: home.lift.z - 1.4, y: .25, vx: 0, vz: 0 });
    DCT.cam.yaw = 0;
  });
  await pressUse(page, false);
  await wait(page, () => DCT.HOMES[0].liftDoors[0].solid.disabled);
  await page.keyboard.down('w');
  await wait(page, () => DCT.pl.z > DCT.HOMES[0].lift.z + .65);
  await page.keyboard.up('w');
  await pressUse(page, false);
  await page.locator('[data-lift="1"]').click();
  await wait(page, () => !DCT.HOMES[0].moving && Math.abs(DCT.pl.y - 3.55) < .03);
  assert.equal(await page.evaluate(() => DCT.HOMES[0].units[2].door.solid.disabled), false);

  await page.evaluate(() => {
    const h = DCT.HOMES[0];
    Object.assign(DCT.pl, { x: h.units[2].door.x, z: h.z + 3.4, y: 3.55, vx: 0, vz: 0 });
  });
  await pressUse(page, false);
  await page.locator('[data-life="rent:0:2"]').click();
  await page.locator('#phClose').click();
  await pressUse(page, false);
  await wait(page, () => DCT.HOMES[0].units[2].door.solid.disabled);

  await page.evaluate(() => {
    const h = DCT.HOMES[0];
    Object.assign(DCT.pl, { x: h.units[2].cabinet.x + .9, z: h.units[2].cabinet.z, y: 3.55, vx: 0, vz: 0 });
  });
  await pressUse(page, false);
  await page.locator('[data-inv="store:ammo-pistol"]').click();
  assert.equal(await page.evaluate(() => DCT.SAVE.inventoryV1.apartments['0:1'].pistol), 55);
  await page.locator('[data-inv="take:ammo-pistol"]').click();
  assert.equal(await page.evaluate(() => DCT.SAVE.inventoryV1.apartments['0:1'].pistol), 25);
  await page.locator('[data-zone="equipment"]').scrollIntoViewIfNeeded();
  const grip = page.locator('[data-drag="pack:gun-pistol"]');
  await grip.scrollIntoViewIfNeeded();
  const source = await grip.boundingBox();
  const target = await page.locator('[data-zone="equipment"]').boundingBox();
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 });
  await page.mouse.up();
  await wait(page, () => DCT.ck.K.w === 0);
  await page.locator('[data-inv="drop:medkit"]').click();
  await page.locator('#phClose').click();
  assert.equal(await page.evaluate(() => DCT.SAVE.inventoryV1.medkits), 0);
  await pressUse(page, false);
  assert.equal(await page.evaluate(() => DCT.SAVE.inventoryV1.medkits), 2);
  assert.equal(await page.evaluate(() => DCT.SAVE.inventoryV1.drops.length), 0);
  console.log('PASS entry collision, elevator boarding and travel, rental gate, legacy cabinet migration, round transfers, drag to equip, drop and pickup');
}

async function employmentTest(page) {
  await page.locator('#hPhone').click();
  await page.locator('#phHome').click();
  await page.locator('[data-app="life"]').click();
  await page.locator('[data-life="shift"]').click();
  await wait(page, () => DCT.CH?.employment === 'delivery');
  await page.evaluate(() => {
    const g = DCT.CH;
    Object.assign(DCT.pl, { ...g.from, y: 0, vx: 0, vz: 0 });
  });
  await wait(page, () => DCT.CH?.have);
  await page.evaluate(() => {
    const g = DCT.CH;
    Object.assign(DCT.pl, { ...g.to, y: 0, vx: 0, vz: 0 });
  });
  await wait(page, () => !DCT.CH);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dct_save_v1')));
  assert.equal(saved.lifeV1.shifts, 2);
  assert.equal(saved.lifeV1.career.delivery, 2);
  assert.equal(saved.lifeV1.wages, 50);
  assert.equal(saved.stats.jobs, 1);
  assert.equal(saved.inventoryV1.apartments['0:1'].pistol, 25);
  assert.equal(saved.ammo2.pistol.mag, 11);
  await page.reload({ waitUntil: 'commit' });
  await wait(page, () => !!window.DCT);
  assert.equal(await page.evaluate(() => DCT.SAVE.lifeV1.shifts), 2);
  assert.equal(await page.evaluate(() => DCT.SAVE.inventoryV1.apartments['0:1'].pistol), 25);
  console.log('PASS delivery shift completion, wage and progression accounting, reload persistence');
}

async function drivingTest(page, touch) {
  await page.evaluate(() => {
    Object.assign(DCT.pl, { x: DCT.myCar.x + 1.8, z: DCT.myCar.z, vx: 0, vz: 0, y: 0 });
    DCT.inp.k.clear();
  });
  await pressUse(page, touch);
  await wait(page, () => !!DCT.pl.car && !DCT.carTransition);
  if (touch) await page.locator('#tView').tap();
  else await page.keyboard.press('v');
  await wait(page, () => DCT.cockpit && Math.abs(DCT.camera.position.y - DCT.myCar.cabin.eye.y) < .25);

  if (touch) {
    const client = await page.context().newCDPSession(page);
    const bounds = await page.locator('#tGas').boundingBox();
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bounds.x + 15, y: bounds.y + 15 }] });
    await wait(page, () => DCT.inp.btn.gas && DCT.myCar.speed > 1.4);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await page.evaluate(() => DCT.inp.btn.gas), false);
  } else {
    await page.keyboard.down('w');
    await wait(page, () => DCT.myCar.speed > 1.4);
    await page.keyboard.up('w');
  }
  await page.evaluate(() => { DCT.myCar.speed = 0; });
  await pressUse(page, touch);
  await wait(page, () => !DCT.pl.car && !DCT.carTransition && !DCT.cockpit);
  console.log('PASS ' + (touch ? 'mobile touch' : 'desktop keyboard') + ' boarding, cockpit, acceleration and exit');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const desktop = await browser.newPage({ viewport: { width: 850, height: 580 } });
    const errors = await setup(desktop, 'Desktop QA');
    await presentationTest(desktop);
    await begin(desktop);
    await drivingTest(desktop, false);
    // Keep the real render for driving. Skip GPU submission for the DOM and physics assertions
    // below so software WebGL does not stretch the entire release suite.
    await desktop.evaluate(() => { DCT.renderer.render = () => {}; });
    await cabinetTest(desktop);
    await employmentTest(desktop);
    assert.deepEqual(errors, []);
    await desktop.close();
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const mobileErrors = await setup(mobile, 'Mobile QA');
    await begin(mobile);
    assert.ok(await mobile.evaluate(() => document.body.classList.contains('touch')));
    await drivingTest(mobile, true);
    assert.deepEqual(mobileErrors, []);
    await mobile.close();
  } catch (error) {
    console.error('FAILED:', error && error.stack || error);
    for (const context of browser.contexts()) for (const page of context.pages()) {
      console.error(await page.evaluate(() => window.DCT ? ({
        x: DCT.pl.x, y: DCT.pl.y, z: DCT.pl.z, key: [...DCT.inp.k],
        state: DCT.ck.state, phone: DCT.PH.app, open: DCT.PH.open,
        frame: DCT.renderer.info.render.frame,
      }) : { boot: document.querySelector('#bootTxt')?.textContent }));
    }
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
