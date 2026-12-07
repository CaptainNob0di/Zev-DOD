/* Real low-graphics startup, neighborhood population and complete NPC parking visit. */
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
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      return u.origin === origin && u.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
      localStorage.setItem('dct_save_v1', JSON.stringify({ name: 'Busy Blocks QA', crew: 'TEST', cash: 1200,
        made: true, gfx: 'potato', daily: { day, last: day, goals: [] } }));
    });
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 90000 });
    const result = await page.evaluate(() => {
      const { TRAFFIC, PEDS, Q, update, renderer, city, pl, activeParking, scene } = DCT;
      const click = selector => { const node = document.querySelector(selector); if (!node) throw Error('Missing ' + selector); node.click(); };
      renderer.render = () => {};
      click('#bStart'); click('#bGo');
      const lot = activeParking.lots[0];
      Object.assign(pl, { x: lot.x - 15, z: lot.z + 9, y: .25, vx: 0, vz: 0, vy: 0 });
      DCT.cam.init = false;
      for (let i = 0; i < 48; i++) update(.1);
      const walkers = PEDS.filter(p => p.neighborhoodRole && p.p.root.visible && Math.hypot(p.x-pl.x, p.z-pl.z) < 31);
      const roles = [...new Set(walkers.map(q => q.neighborhoodRole))].sort();
      const rivals = window.__dct.G.MEN.filter(m => m.patrol && Math.hypot(m.x-pl.x,m.z-pl.z) < 34);
      const closeTraffic = TRAFFIC.filter(c => c.nearSlot && c.root.visible && Math.hypot(c.x-pl.x,c.z-pl.z) < 55).length;
      click('#hPhone'); click('#phHome'); click('[data-app="map"]');
      const listed = [...document.querySelectorAll('[data-gps]')].filter(b => b.textContent.includes('Parking')).length;
      click('#phClose');
      let visit = activeParking.visits.find(v => v.lot === lot);
      for (let i = 0; i < 130 && !visit; i++) {
        update(.1);
        visit = activeParking.visits.find(v => v.lot === lot);
      }
      if (!visit) throw Error('No local NPC took the parking entrance');
      const car = visit.car, started = visit.phase, phases = new Set([started]);
      let driverVisible = false, canTakeWhenVacant = false;
      for (let i = 0; i < 720 && activeParking.owns(car); i++) {
        activeParking.tick(.1);
        phases.add(visit.phase);
        driverVisible ||= !!visit.person?.root.visible && visit.person.root.name === 'Parking Lot Driver';
        canTakeWhenVacant ||= activeParking.canTake(car);
      }
      const district = DCT.DISTRICTS[0], heatBefore = 86;
      DCT.claim(district.id, 'TEST', '#ffaa22', false);
      const shop = DCT.SAVE.ops.list.chop = { d: district.id, heat: heatBefore, stock: 0, earned: 0 };
      DCT.ck.police.stars = 2;
      click('#hPhone'); click('#phHome'); click('[data-app="ops"]');
      click('[data-op="cool:chop"]');
      const closeVisible = !!document.querySelector('[data-chop-cooling]');
      const blocked = !DCT.OPSYS.tryChop(district.L.x0 + .6, district.L.z0 + 12, 0, true);
      const persisted = !!JSON.parse(localStorage.getItem('dct_save_v1')).ops.list.chop.cooling;
      shop.cooling.startedAt = Date.now() - 61000;
      shop.cooling.until = shop.cooling.startedAt + 60000;
      DCT.OPSYS.tick(1.1);
      const cooling = { closeVisible, blocked, persisted, open: !shop.cooling, heat: shop.heat, stars: DCT.ck.police.stars };
      return {
        cooling,
        gfx: Q.level, parkingLots: activeParking.lots.length, listed, closeTraffic, closeRivals: rivals.length,
        visibleWalkers: walkers.length, roles, phases: [...phases], driverVisible,
        canTakeWhenVacant, released: !activeParking.owns(car) && TRAFFIC.includes(car) &&
          Math.abs(car.x - lot.exit.x) < .1 && Math.abs(car.z - lot.exit.z) < .1 &&
          !scene.children.some(o => o.name === 'Parking Lot Driver'),
      };
    });
    assert.equal(result.gfx, 0);
    assert.equal(result.parkingLots, 3);
    assert.equal(result.listed, 3);
    assert.ok(result.closeTraffic >= 1, JSON.stringify(result));
    assert.ok(result.visibleWalkers >= 5, JSON.stringify(result));
    assert.deepEqual(result.roles, ['customer', 'fighter', 'walker']);
    assert.ok(result.closeRivals >= 3, JSON.stringify(result));
    assert.deepEqual(result.phases, ['enter','out','walk','visit','back','in','exit']);
    assert.equal(result.driverVisible && result.canTakeWhenVacant && result.released, true, JSON.stringify(result));
    assert.deepEqual(result.cooling, { closeVisible: true, blocked: true, persisted: true, open: true, heat: 26, stars: 2 });
    assert.deepEqual(errors, []);
    console.log('PASS low mobile: nearby shoppers, fighters and rival crews; traffic enters a marked lot, the driver walks out and the car rejoins traffic; chop shop cools without changing wanted stars');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
