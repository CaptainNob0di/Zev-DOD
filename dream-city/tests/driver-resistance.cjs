/* Actual mobile Use + melee controls, with the live lobby blocked. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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
      localStorage.setItem('dct_save_v1', JSON.stringify({ name: 'Recovery QA', crew: 'TEST', cash: 500,
        made: true, gfx: 'potato', daily: { day: today, last: today, goals: [] } }));
    });
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 90000 });
    const results = await page.evaluate(() => {
      const { ck, update, renderer, pl, city, PEDS, TRAFFIC } = DCT;
      renderer.render = () => {};
      const click = id => document.getElementById(id).click();
      click('bStart');
      click('bGo');
      const step = n => { for (let i = 0; i < n; i++) update(.1); };
      step(1);
      const car = TRAFFIC[0];
      const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      const at = [-1, 1].map(side => ({ x: car.x + Math.cos(car.yaw) * side * 2, z: car.z - Math.sin(car.yaw) * side * 2 }))
        .find(at => !city.collide({ ...at }, .35, 0).hit);
      if (!at) throw Error('Test traffic has no clear side');
      Object.assign(pl, at, { y: city.groundAt(at.x, at.z), vx: 0, vz: 0, vy: 0 });
      const size = PEDS.length, before = ck.K.hp;
      click('tCar');
      const driver = PEDS.find(p => p.carOwner);
      if (!driver) throw Error('Driver failed to spawn through the mobile Use button');
      click('tCar');
      const contested = !DCT.carTransition && !pl.car && TRAFFIC.includes(car) && PEDS.length === size + 1;
      step(15);
      const foughtBack = ck.K.hp < before && driver.fight > 0;
      ck.pickWeapon(-1);
      for (let i = 0; i < 5 && !(driver.down > 0); i++) {
        if (dist(pl, driver) > 1.9) Object.assign(pl, { x: driver.x + .7, z: driver.z });
        pl.yaw = Math.atan2(driver.x - pl.x, driver.z - pl.z);
        ck.punch();
        step(4);
      }
      const downed = driver.down > 0;
      // After the same Use action, the car boards only once the driver is down.
      Object.assign(pl, at, { y: city.groundAt(at.x, at.z), vx: 0, vz: 0, vy: 0 });
      click('tCar');
      step(10);
      const stole = pl.car === car && !TRAFFIC.includes(car);
      DCT.leaveCar(true);
      click('tCar');
      step(10);
      const emptyReentry = pl.car === car && PEDS.filter(p => p.carOwner).length === 1;
      return { contested, foughtBack, downed, stole, emptyReentry };
    });
    assert.deepEqual(results, { contested: true, foughtBack: true, downed: true, stole: true, emptyReentry: true });
    assert.deepEqual(errors, []);
    console.log('PASS mobile: civilian driver resists, damages the player, can be knocked down, and empty cars stay usable');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
