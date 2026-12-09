/* Browser integration on an isolated static server or the published build. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/');
const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 80000 });

async function enter(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text());
  });
  await page.route('**/*', route => {
    const request = new URL(route.request().url());
    return request.origin === url.origin && request.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    if (localStorage.getItem('dct_save_v1')) return;
    const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
    localStorage.setItem('dct_save_v1', JSON.stringify({ name: 'Sports QA', crew: 'QA', cash: 1900, made: true,
      gfx: 'potato', weather: 'clear', daily: { day, last: day, goals: [] }, best: { race: 70 } }));
  });
  await page.goto(url.href, { waitUntil: 'commit' });
  await wait(page, () => window.DCT?.sports && !document.getElementById('boot'));
  await page.locator('#bStart').click();
  await page.locator('#bGo').click();
  await wait(page, () => DCT.myCar && document.body.classList.contains('playing'));
  await page.evaluate(() => document.activeElement.blur());
  return errors;
}

async function goToHoops(page) {
  await page.locator('#hMenu').click();
  await page.locator('#mCh').click();
  await page.locator('#cHoops').click();
  await wait(page, () => DCT.gps.dest?.label === 'Dream City Hoops' && DCT.gps.pts.some(p => p.x === 303 && p.z === 39));
  await page.evaluate(() => {
    const { pl, cam, city, sports } = DCT;
    const gap = city.collide({ x: 282, z: 39 }, 1.2);
    const fence = city.collide({ x: 282, z: 50 }, 1.2);
    if (gap.hit || !fence.hit) throw Error('Sports park entrance does not match the existing city boundary');
    const { x, z } = sports.basketball.ball;
    Object.assign(pl, { x: x + .7, z, y: .25, vx: 0, vz: 0, vy: 0, ground: true });
    cam.init = false;
  });
  await page.locator('#hoopHud').waitFor({ state: 'visible' });
}

async function shoot(page, touch) {
  if (touch) await page.locator('#tCar').tap();
  else await page.keyboard.press('e');
  await wait(page, () => DCT.sports.basketball.held);
  await page.evaluate(() => {
    const { BASKETBALL: court } = DCT.sports;
    Object.assign(DCT.pl, { x: court.x - .18, z: court.z + 8.4, y: .25, vx: 0, vz: 0, vy: 0 });
    Object.assign(DCT.cam, { yaw: 0, pitch: .04, init: false });
  });
  if (process.env.DCT_SCREENSHOT && !touch) await page.screenshot({ path: '/tmp/dct-150-court.png' });
  let release;
  if (touch) {
    const shoot = page.locator('#hoopShoot');
    await shoot.waitFor({ state: 'visible' });
    const bounds = await shoot.boundingBox(), cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }] });
    release = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.keyboard.down('Space');
    release = () => page.keyboard.up('Space');
  }
  await wait(page, () => parseFloat(document.querySelector('#hoopPower').style.width) >= 59);
  await release();
  await wait(page, () => DCT.sports.basketball.score === 2);
  assert.match(await page.locator('#hoopScore').textContent(), /2 PTS · 1\/1 MADE/);
  console.log(`PASS ${touch ? 'mobile touch' : 'desktop keyboard'} pickup, charge, release, rim crossing, and score`);
}

async function trackRace(page, id, button) {
  await page.locator('#hMenu').click();
  await page.locator('#mCh').click();
  await page.locator(button).click();
  await wait(page, id => DCT.CH?.R.id === id && DCT.CH.phase === 'go' && DCT.pl.car, id);
  if (process.env.DCT_SCREENSHOT) await page.screenshot({ path: `/tmp/dct-150-${id}.png` });
  const initial = await page.evaluate(() => ({ cash: DCT.SAVE.cash, x: DCT.myCar.x, z: DCT.myCar.z }));
  await page.keyboard.down('w');
  await wait(page, ({ x, z }) => Math.hypot(DCT.myCar.x - x, DCT.myCar.z - z) > 4, initial);
  await page.keyboard.up('w');
  const result = await page.evaluate(() => {
    const { R, racers } = DCT.CH;
    const set = (p) => { Object.assign(DCT.myCar, { x: p.x, z: p.z, speed: 0 }); };
    // Exercise the normal race, vehicle and progression entry points for each gate without
    // spending minutes rendering the uneventful straights on software WebGL.
    let reverseProtected = false;
    const first = R.pts[0];
    set(R.point(first.along + 2, R.width)); DCT.update(1 / 60);
    set(R.point(first.along + 2)); DCT.update(1 / 60);
    set(R.point(first.along - 2)); DCT.update(1 / 60);
    reverseProtected = DCT.CH.i === 0;
    for (const gate of R.pts) {
      set(R.point(gate.along - 2)); DCT.update(1 / 60);
      set(R.point(gate.along + 2)); DCT.update(1 / 60);
    }
    return { complete: !DCT.CH, best: DCT.SAVE.best[R.id], streetBest: DCT.SAVE.best.race,
      cash: DCT.SAVE.cash, rivals: racers.length, reverseProtected };
  });
  assert.equal(result.complete, true);
  assert.equal(result.reverseProtected, true);
  assert.equal(result.rivals, 5);
  assert.ok(result.best > 0);
  assert.equal(result.streetBest, 70);
  assert.ok(result.cash > initial.cash);
  console.log(`PASS ${id} grid and countdown, keyboard acceleration, gate direction, full lap count, cash and separate saved record`);
}

(async () => {
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  if (process.env.HTTPS_PROXY && url.protocol === 'https:') args.push('--proxy-server=' + process.env.HTTPS_PROXY);
  const browser = await chromium.launch({ executablePath: process.env.DCT_CHROMIUM || undefined, args });
  try {
    const desktop = await browser.newPage({ viewport: { width: 900, height: 620 } });
    const desktopErrors = await enter(desktop);
    await goToHoops(desktop);
    await desktop.locator('#hoopStart').click();
    await shoot(desktop, false);
    const best = await desktop.evaluate(() => {
      const { basketball } = DCT.sports;
      for (let i = 0; i < 61; i++) basketball.tick(1, DCT.pl, DCT.cam.yaw, false, true, false);
      return JSON.parse(localStorage.getItem('dct_save_v1')).best.hoops;
    });
    assert.equal(best, 2);
    console.log('PASS timed shootout saves the personal record');
    await trackRace(desktop, 'paved', '#cPaved');
    await trackRace(desktop, 'dirt', '#cDirt');
    await desktop.evaluate(() => DCT.raceMsg({ t: 'raceinv', id: 'qa-track', from: 'qa-host', name: 'QA Host', seed: 91, inMs: 19000, track: 'dirt' }));
    await wait(desktop, () => document.querySelector('#raceInv').classList.contains('on'));
    assert.match(await desktop.locator('#raceInv b').textContent(), /Redline Dirt Circuit/);
    await desktop.evaluate(() => DCT.raceJoin());
    await wait(desktop, () => DCT.CH?.R.id === 'dirt' && DCT.CH.host === 'qa-host');
    assert.deepEqual(desktopErrors, []);
    console.log('PASS a lobby race invite selects the same dirt course and grid');
    await desktop.close();

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const mobileErrors = await enter(mobile);
    await goToHoops(mobile);
    await shoot(mobile, true);
    await mobile.locator('#hMenu').tap();
    await mobile.locator('#mCh').tap();
    await mobile.locator('#cDirt').tap();
    await wait(mobile, () => DCT.CH?.R.id === 'dirt' && DCT.CH.phase === 'go' && DCT.pl.car);
    const gas = await mobile.locator('#tGas').boundingBox(), cdp = await mobile.context().newCDPSession(mobile);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: gas.x + 15, y: gas.y + 15 }] });
    await wait(mobile, () => DCT.myCar.speed > 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.deepEqual(mobileErrors, []);
    console.log('PASS mobile dirt race enters the grid and responds to the gas pedal');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
