/* Both crew assignments through the mobile phone; external services are disabled. */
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
      if (localStorage.getItem('dct_save_v1')) return;
      const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
      const orders = ['qa-one', 'qa-two'].map(id => ({ id, name: 'Buyer QA', pers: 'regular', look: 0,
        prod: 'red', qty: 2, each: 100, ttl: 150, meet: { x: 10, z: 10 }, state: 'new' }));
      localStorage.setItem('dct_save_v1', JSON.stringify({ name: 'Crew Job QA', crew: 'TESTERS', crewCol: '#28afea',
        cash: 2000, made: true, gfx: 'potato', daily: { day, last: day, goals: [] },
        net: { orders, inv: { red: { n: 12, q: 80 } }, market: {}, heat: 0, rep: 0 } }));
    });
    const start = async () => {
      await page.goto(url, { waitUntil: 'commit' });
      await page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 90000 });
      await page.evaluate(() => {
        DCT.renderer.render = () => {};
        DCT.REFLX.tick = () => {};
        document.getElementById('bStart').click();
        document.getElementById('bGo').click();
        DCT.update(.05);
      });
    };
    await start();
    await page.evaluate(() => DCT.phApp('network'));
    const dispatch = page.locator('[data-ncrew="qa-one"]');
    await dispatch.scrollIntoViewIfNeeded();
    const rect = await dispatch.boundingBox();
    const touch = await page.context().newCDPSession(page);
    await page.evaluate(() => { window.heldDispatch = document.querySelector('[data-ncrew="qa-one"]'); });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
      { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
    ] });
    const refresh = await page.evaluate(() => {
      DCT.SAVE.net.orders.find(o => o.id === 'qa-one').ttl = 113.6;
      DCT.PH.drawT = 0;
      DCT.update(.06);
      return { sameButton: window.heldDispatch === document.querySelector('[data-ncrew="qa-one"]'),
        clock: document.querySelector('[data-norder-ttl="qa-one"]')?.textContent };
    });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(refresh.sameButton, true, 'the phone refresh must preserve a Send Crew button while it is being tapped');
    assert.equal(refresh.clock, '114s');
    await page.waitForFunction(() => DCT.SAVE.net.orders.find(o => o.id === 'qa-one')?.state === 'crew');
    const prepared = await page.evaluate(() => {
      const click = q => { const el = document.querySelector(q); if (!el) throw Error('Missing ' + q); el.click(); };
      const openApp = app => { click('#phHome'); click('[data-app="' + app + '"]'); };
      const { SAVE } = DCT;
      const reserved = SAVE.net.inv.red.n;
      const busyButton = document.querySelector('[data-ncrew="qa-two"]');
      const usedCapacity = busyButton.disabled && busyButton.nextElementSibling.textContent === 'Your runner is on another delivery.';
      click('[data-ncancel="qa-one"]');
      const refunded = SAVE.net.inv.red.n;
      SAVE.net.inv.red.n = 1;
      DCT.PH.drawT = 0;
      DCT.update(.02);
      const blocked = document.querySelector('[data-ncrew="qa-one"]');
      const stockMessage = blocked.disabled && blocked.nextElementSibling.textContent;
      SAVE.net.inv.red.n = refunded;
      DCT.PH.drawT = 0;
      DCT.update(.02);
      click('[data-ncrew="qa-one"]');
      openApp('life');
      click('[data-life="rent:0:0"]');
      // Both posts can stay assigned while the courier is out on the order.
      click('[data-life="aptcrew:0:0:inside"]');
      click('[data-life="aptcrew:0:0:outside"]');
      const pending = SAVE.net.orders.find(o => o.id === 'qa-one').state;
      return { reserved, usedCapacity, refunded, stockMessage, pending, cash: SAVE.cash };
    });
    assert.equal(prepared.reserved, 10);
    assert.equal(prepared.usedCapacity, true);
    assert.equal(prepared.refunded, 12);
    assert.equal(prepared.stockMessage, 'Need 1 more Red Rock bag.');
    assert.equal(prepared.pending, 'crew');

    await start();   // Pending order and posts restored from real local storage.
    const result = await page.evaluate(() => {
      const click = q => { const el = document.querySelector(q); if (!el) throw Error('Missing ' + q); el.click(); };
      const { SAVE, HOMES, pl, scene, update } = DCT;
      const order = SAVE.net.orders.find(o => o.id === 'qa-one');
      order.delivery.due = Date.now() - 1;
      update(.1);
      const output = { cash: SAVE.cash, stock: SAVE.net.inv.red.n, deals: SAVE.net.stats.deals, finished: !SAVE.net.orders.some(o => o.id === 'qa-one') };
      const home = HOMES[0], unit = home.units[0];
      click('#hPhone'); click('#phHome'); click('[data-app="life"]');
      output.restoredControls = ([...document.querySelectorAll('[data-life^="aptcrew:0:0:"]')].filter(b => /recall/i.test(b.textContent))).length;
      click('#phClose');
      Object.assign(pl, { x: home.x, z: home.entryZ + 2, y: .25 });
      for (let i = 0; i < 10; i++) update(.08);
      const actors = (which) => scene.children.filter(root => root.userData.apartmentCrew?.slot === which && root.visible);
      output.outside = actors('outside').length;
      Object.assign(pl, { x: unit.spawn.x, z: unit.spawn.z, y: .25 + 3.3 * unit.floor });
      for (let i = 0; i < 10; i++) update(.08);
      output.inside = actors('inside').length;
      SAVE.lifeV1.leases[unit.key] = Date.now() - 10;
      for (let i = 0; i < 10; i++) update(.08);
      output.expired = actors('inside').length + actors('outside').length;
      return output;
    });
    assert.deepEqual(result, { cash: prepared.cash + 187, stock: 10, deals: 1, finished: true,
      restoredControls: 2, outside: 1, inside: 1, expired: 0 });
    assert.deepEqual(errors, []);
    console.log('PASS mobile: dispatch survives a refresh mid-tap, explains unavailable orders, recalls stock, pays once after reload, and restores apartment posts');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
