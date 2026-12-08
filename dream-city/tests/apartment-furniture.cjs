/* DCT_TEST_URL=http://127.0.0.1:3807/dream-city/ node dream-city/tests/apartment-furniture.cjs */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
const wait = (page, check, value) => page.waitForFunction(check, value, { timeout: 120000 });

async function start(page, touch, errors) {
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('zev_welcome_seen', String(Date.now()));
    localStorage.setItem('ck_sound', '1');
    if (localStorage.getItem('dct_save_v1')) return;
    const now = new Date(), day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
    localStorage.setItem('dct_save_v1', JSON.stringify({
      name: 'Home Tester', made: true, daily: { day, last: day }, gfx: 'potato',
      guns2: { pistol: true }, ammo2: { pistol: { mag: 8, res: 42 } }, cornerV1: { stock: 21 },
      lifeV1: { leases: { 0: Date.now() + 3600000, '0:1': Date.now() + 3600000 } },
    }));
  });
  await enter(page, touch);
}

async function enter(page, touch) {
  await page.goto(url, { waitUntil: 'commit' });
  await wait(page, () => Boolean(window.DCT) && !document.getElementById('boot'));
  if (process.env.DCT_SOFTWARE_WEBGL_FAST === '1') {
    await page.evaluate(() => {
      DCT.renderer.render = () => {};
      DCT.REFLX.tick = () => {};
    });
  }
  for (const selector of ['#bStart', '#bGo']) {
    const button = page.locator(selector);
    await (touch ? button.tap() : button.click());
  }
  await wait(page, () => document.body.classList.contains('playing') && !!DCT.car);
  await page.evaluate(() => document.activeElement.blur());
}

const use = (page, touch, key = 'e') => touch ? page.locator('#tCar').tap() : page.keyboard.press(key);
const readSave = page => page.evaluate(() => JSON.parse(localStorage.getItem('dct_save_v1')));

async function apartmentAt(page, part, unit = 2, dz = 0, dx = 0) {
  await page.evaluate(([part, unit, dz, dx]) => {
    const home = DCT.HOMES[0], u = home.units[unit], point = u[part];
    Object.assign(DCT.pl, { x: point.x + dx, z: point.z + dz, y: .25 + u.floor * 3.3, vx: 0, vy: 0, vz: 0, ground: true });
  }, [part, unit, dz, dx]);
}

async function target(page, label) {
  await wait(page, label => document.getElementById('tCar').textContent === label, label);
}

async function testSafe(page) {
  await page.evaluate(() => { Object.assign(DCT.NET.N.inv.red, { n: 13, q: 84 }); });
  await apartmentAt(page, 'safe', 2, .35);
  await target(page, 'STASH SAFE');
  await use(page, false);
  await page.locator('#phScr').getByText('APT 201 · STASH SAFE').waitFor();
  for (const item of ['product-corner', 'product-red', 'ammo-pistol', 'gun-pistol']) {
    await page.locator('[data-inv="store:' + item + '"]').click();
  }
  let snapshot = await readSave(page);
  assert.deepEqual(snapshot.inventoryV1.safes['0:1'], {
    products: { 'product-corner': { qty: 10 }, 'product-red': { qty: 10, quality: 84 } },
    pistol: 30,
    guns: { pistol: { mag: 8, res: 12 } },
  });
  assert.equal(snapshot.cornerV1.stock, 11);
  assert.equal(snapshot.net.inv.red.n, 3);
  assert.equal(snapshot.guns2.pistol, undefined);
  await wait(page, () => DCT.HOMES[0].units[2].safe.hinge.rotation.y < -1);
  await page.locator('#phClose').click();
  await wait(page, () => DCT.HOMES[0].units[2].safe.hinge.rotation.y === 0);

  await apartmentAt(page, 'safe', 0, .35);
  await target(page, 'STASH SAFE');
  await use(page, false);
  assert.equal(await page.locator('[data-inv^="take:"]').count(), 0);
  await page.locator('#phClose').click();
  await apartmentAt(page, 'safe', 3, .35);
  await wait(page, () => document.getElementById('tCar').textContent !== 'STASH SAFE');

  await enter(page, false);
  await apartmentAt(page, 'safe', 2, .35);
  await target(page, 'STASH SAFE');
  await use(page, false);
  await page.evaluate(() => {
    const unit = DCT.HOMES[0].units[2];
    const expiry = DCT.SAVE.lifeV1.leases[unit.key];
    DCT.SAVE.lifeV1.leases[unit.key] = Date.now() - 1;
    document.querySelector('[data-inv="take:gun-pistol"]').click();
    DCT.SAVE.lifeV1.leases[unit.key] = expiry;
  });
  assert.equal(await page.evaluate(() => !!DCT.SAVE.guns2.pistol), false, 'an expired lease blocks an open inventory action');
  await page.locator('#phClose').click();
  await target(page, 'STASH SAFE');
  await use(page, false);
  for (const item of ['gun-pistol', 'ammo-pistol', 'product-red', 'product-corner']) {
    await page.locator('[data-inv="take:' + item + '"]').click();
  }
  snapshot = await readSave(page);
  assert.deepEqual(snapshot.ammo2.pistol, { mag: 8, res: 42 });
  assert.equal(snapshot.cornerV1.stock, 21);
  assert.deepEqual(snapshot.net.inv.red, { n: 13, q: 84 });
  assert.deepEqual(snapshot.inventoryV1.safes['0:1'].products, {});
  await page.locator('#phClose').click();
  console.log('PASS safe animation, product and weapon transfers, reload persistence, and lease isolation');
}

async function testMedia(page, touch) {
  const click = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
  await apartmentAt(page, 'tv', 0, .25);
  await target(page, 'TELEVISION');
  await use(page, touch);
  await click('[data-room-media="power"]');
  await page.getByText('Dream City News', { exact: true }).waitFor();
  await wait(page, () => !!DCT.HOMES[0].units[0].tv.screen.material.map);
  const frame = () => page.evaluate(() => {
    const texture = DCT.HOMES[0].units[0].tv.screen.material.map;
    return [texture.version, texture.image.toDataURL()];
  });
  const [revision, before] = await frame();
  await click('[data-room-media="next"]');
  await page.getByText('Night Run', { exact: true }).waitFor();
  await wait(page, revision => DCT.HOMES[0].units[0].tv.screen.material.map.version > revision, revision);
  const [secondRevision, after] = await frame();
  assert.notEqual(after, before);
  await wait(page, revision => DCT.HOMES[0].units[0].tv.screen.material.map.version > revision + 2, secondRevision);
  assert.notEqual((await frame())[1], after);
  await click('#phClose');

  await apartmentAt(page, 'radio', 0, .25, -.2);
  await target(page, 'RADIO');
  await use(page, touch);
  const carStation = await page.evaluate(() => DCT.SCAPE.station);
  await page.evaluate(() => {
    window.radioNotes = 0;
    const createOscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      window.radioNotes++;
      return createOscillator.call(this);
    };
  });
  await click('[data-room-media="power"]');
  await page.getByText('DREAM 99.1', { exact: true }).waitFor();
  await wait(page, () => window.radioNotes > 5);
  await click('[data-room-media="next"]');
  await page.getByText('BAY 102.7', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => DCT.SCAPE.station), carStation);
  await click('[data-room-media="power"]');
  await page.getByText('Powered off', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => DCT.HOMES[0].units[0].radio.on), false);
  await click('#phClose');
  await apartmentAt(page, 'door', 0, 1.3);
  await wait(page, () => DCT.HOMES[0].units[0].tv.screen.material.map === null);
  console.log('PASS animated TV channels and Web Audio radio on ' + (touch ? 'mobile' : 'desktop'));
}

async function sitAt(page, touch, source, label, key) {
  const at = await page.evaluate(source);
  await target(page, label);
  await use(page, touch, key);
  await target(page, 'STAND UP');
  const result = await page.evaluate(() => {
    const p = DCT.pl, root = DCT.me.root;
    return { x: p.x, z: p.z, root: root.position.y, floor: p.y, speed: p.sp };
  });
  assert.ok(Math.hypot(result.x - at.x, result.z - at.z) < .08, JSON.stringify({ at, result }));
  assert.ok(result.root < result.floor, JSON.stringify(result));
  assert.equal(result.speed, 0);
  await use(page, touch, key);
  await target(page, label);
}

async function testFurniture(page, touch) {
  await sitAt(page, touch, () => {
    const seat = DCT.HOMES[0].seats.find(s => s.kind === 'couch');
    Object.assign(DCT.pl, { x: seat.x, z: seat.z - .85, y: seat.floor, vx: 0, vz: 0, ground: true });
    return { x: seat.x, z: seat.z };
  }, 'SIT · COUCH');
  await sitAt(page, touch, () => {
    const seats = DCT.SHOP_SPOTS.filter(s => s.seats.length).flatMap(s => s.seats);
    for (const seat of seats) {
      if (DCT.SPOTS.seatTaken(seat)) continue;
      const at = { x: seat.x - Math.sin(seat.yaw) * .94, z: seat.z - Math.cos(seat.yaw) * .94 };
      if (DCT.city.collide({ ...at }, .4, .25).hit) continue;
      Object.assign(DCT.pl, { ...at, y: .25, vx: 0, vz: 0, ground: true });
      return { x: seat.x, z: seat.z };
    }
    throw Error('No free shop seat');
  }, 'SIT · CHAIR');
  await sitAt(page, touch, () => {
    const R = DCT.SPOTS.taco.room, x = R.cx + 16, z = R.fz + 4.05;
    Object.assign(DCT.pl, { x, z: z + .72, y: .25, vx: 0, vz: 0, ground: true });
    return { x, z };
  }, 'SIT · CHAIR');
  await sitAt(page, touch, () => {
    DCT.ck.startCustody('jail', 500);
    const cell = DCT.ck.JUSTICE.jailCells[0], x = cell.cx, z = cell.cz + 2.1;
    Object.assign(DCT.pl, { x, z: z - .96, y: .33, vx: 0, vz: 0, ground: true });
    return { x, z };
  }, 'REST ON BUNK', 'f');
  await sitAt(page, touch, () => {
    DCT.ck.startCustody('prison', 500);
    const cell = DCT.ck.JUSTICE.prisonCells[0], x = cell.cx, z = cell.cz + 1.8;
    Object.assign(DCT.pl, { x, z: z - .96, y: .33, vx: 0, vz: 0, ground: true });
    return { x, z };
  }, 'REST ON BUNK', 'f');
  console.log('PASS usable apartment, shop, outdoor patio, jail, and prison furniture on ' + (touch ? 'mobile' : 'desktop'));
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const touch of [false, true]) {
      const viewport = touch ? { width: 390, height: 844 } : { width: 850, height: 580 };
      const page = await browser.newPage({ viewport, isMobile: touch, hasTouch: touch });
      const errors = [];
      page.on('console', m => {
        if ((m.type() === 'error' && !m.text().startsWith('Failed to load resource')) ||
            m.text().startsWith('Dream City startup:')) errors.push(m.text());
      });
      try {
        await start(page, touch, errors);
        if (!touch) await testSafe(page);
        await testMedia(page, touch);
        await testFurniture(page, touch);
        assert.deepEqual(errors, []);
      } catch (error) {
        console.error(await page.evaluate(() => ({
          phase: window.dctBootPhase, status: document.querySelector('#startupStatus')?.textContent,
          use: document.querySelector('#tCar')?.textContent,
        })), errors.slice(0, 6));
        throw error;
      }
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
