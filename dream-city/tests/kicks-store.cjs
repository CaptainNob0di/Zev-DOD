/* Full Knockoff Kicks workflow in desktop and mobile Chromium. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/');
const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 90000 });

async function enter(page, modern = false) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text());
  });
  await page.route('**/*', route => {
    const u = new URL(route.request().url());
    return u.origin === url.origin && u.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
  });
  await page.addInitScript((newPurchase) => {
    window.qaKicksOffset = 0;
    const realtime = Date.now.bind(Date);
    Date.now = () => realtime() + window.qaKicksOffset;
    if (localStorage.getItem('dct_save_v1')) return;
    const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
    const kicks = { d: '1-1', stock: 8.5, sup: 6, earned: 890, heat: 9 };
    localStorage.setItem('dct_save_v1', JSON.stringify({ name: 'Kicks QA', crew: 'QA', cash: 7800, made: true,
      gfx: 'low', weather: 'clear', daily: { day, last: day, goals: [] },
      turf: { '1-1': { crew: 'QA', col: '#64bba8', t: Date.now() } }, ops: { list: newPurchase ? {} : { kicks }, last: Date.now() - 180000 } }));
  }, modern);
  await page.goto(url.href, { waitUntil: 'commit' });
  await wait(page, () => window.DCT?.kicksStore && !document.getElementById('boot'));
  await page.locator('#bStart').click();
  await page.locator('#bGo').click();
  await wait(page, () => window.DCT?.myCar && document.body.classList.contains('playing'));
  await page.evaluate(() => document.activeElement.blur());
  return errors;
}
const use = (page, touch) => touch ? page.locator('#tCar').tap() : page.keyboard.press('e');
async function openKicks(page, touch = false, viaOps = false) {
  const click = touch ? 'tap' : 'click';
  await page.locator('#hPhone')[click]();
  await page.locator('#phHome')[click]();
  if (viaOps) {
    await page.locator('[data-app="ops"]')[click]();
    assert.equal(await page.locator('[data-kicks-ops]').count(), 0);
  }
  await page.locator('[data-app="kicks"]')[click]();
}
async function noSideScroll(page) {
  const result = await page.locator('#phScr').evaluate(el => {
    const area = el.getBoundingClientRect(), buttons = Array.from(el.querySelectorAll('.kicksActions button'));
    return { horizontal: el.scrollWidth - el.clientWidth, buttons: buttons.map(b => {
      const r = b.getBoundingClientRect();
      return r.left >= area.left && r.right <= area.right + 1 && r.height >= 44;
    }) };
  });
  assert.ok(result.horizontal <= 1);
  assert.deepEqual(result.buttons, [true, true, true, true, true, true]);
}
async function place(page, name, extra = {}) {
  await page.evaluate(({ name, extra }) => {
    const { pl, cam, kicksStore } = DCT;
    const spot = /^\d$/.test(name) ? kicksStore.points.stages[+name] : kicksStore.points[name];
    Object.assign(pl, { x: spot.x, z: spot.z, vx: 0, vy: 0, vz: 0, yaw: Math.PI, ground: true }, extra);
    Object.assign(cam, { yaw: pl.yaw, pitch: .13, init: false });
  }, { name, extra });
}
async function lift(page, lower, touch) {
  await place(page, 'lift');
  await use(page, touch);
  await wait(page, lower => !DCT.kicksStore.moving && (lower ? DCT.pl.y < -3.4 : DCT.pl.y > .2), lower);
  assert.equal(await page.evaluate(() => DCT.kicksStore.inside(DCT.pl)), true);
}

(async () => {
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  if (process.env.HTTPS_PROXY && url.protocol === 'https:') args.push('--proxy-server=' + process.env.HTTPS_PROXY);
  const browser = await chromium.launch({ executablePath: process.env.DCT_CHROMIUM || undefined, args });
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 620 } });
    const errors = await enter(page);
    assert.deepEqual(await page.evaluate(() => {
      const o = DCT.OPSYS.list.kicks;
      return [o.d, o.stock, o.sup, o.earned];
    }), ['1-1', 8.5, 6, 890]);
    await openKicks(page, false, true);
    const order = page.locator('[data-op="order:kicks"]');
    await order.click();
    assert.equal(await page.evaluate(() => DCT.SAVE.cash), 7560);
    assert.equal(await order.isDisabled(), true);
    await page.locator('[data-op="route:kicks"]').click();
    await wait(page, () => DCT.gps.dest?.label === 'Knockoff Kicks' && DCT.gps.dest.x > 281);
    await page.locator('#phClose').click();
    const entrance = await page.evaluate(() => DCT.kicksStore.points.door);
    await place(page, 'door', { y: .25, z: entrance.z + 1.30 });
    await wait(page, () => document.querySelector('#spd').textContent.includes('KICKS ENTRANCE'));
    await use(page, false);
    await wait(page, () => DCT.kicksStore.view.frontBlock.disabled);
    await page.keyboard.down('w');
    await wait(page, () => DCT.kicksStore.inside(DCT.pl));
    await page.keyboard.up('w');
    if (process.env.DCT_SCREENSHOT) await page.screenshot({ path: '/tmp/dct-151-entrance.png' });
    console.log('PASS old Kicks balances and district survive, a paid order persists, GPS routes to the store, and the entrance opens');

    await place(page, 'receiving', { y: .25 });
    await use(page, false);
    assert.equal(await page.evaluate(() => DCT.OPSYS.list.kicks.sup), 6);
    await page.evaluate(() => { window.qaKicksOffset += 37000; });
    await wait(page, () => DCT.kicksStore.view.shipment.visible);
    await use(page, false);
    assert.equal(await page.evaluate(() => DCT.OPSYS.list.kicks.sup), 36);
    await use(page, false);
    assert.equal(await page.evaluate(() => DCT.OPSYS.list.kicks.sup), 36);
    await lift(page, true, false);
    await place(page, '1');
    await use(page, false);
    assert.equal(await page.evaluate(() => !!DCT.OPSYS.kicks.status().manual), false);
    for (let stage = 0; stage < 3; stage++) {
      await place(page, String(stage));
      await use(page, false);
      await wait(page, () => DCT.kicksStore.working);
      if (stage === 0 && process.env.DCT_SCREENSHOT) await page.screenshot({ path: '/tmp/dct-151-workshop.png' });
      await wait(page, () => !DCT.kicksStore.working);
    }
    assert.deepEqual(await page.evaluate(() => [DCT.OPSYS.list.kicks.stock, DCT.OPSYS.list.kicks.sup]), [13.5, 31]);
    console.log('PASS timed delivery, receiving exactly once, working basement lift, and cutting, stitching and pressing a sellable batch');

    await lift(page, false, false);
    await place(page, 'register');
    await wait(page, () => DCT.kicksStore.buyers.some(q => q.ready));
    await use(page, false);
    assert.equal(await page.evaluate(() => DCT.SAVE.cash), 7604);
    await openKicks(page);
    await page.locator('[data-op="cashier:kicks"]').click();
    await wait(page, () => DCT.kicksStore.view.annex.getObjectByName('Kicks crew cashier')?.visible);
    await wait(page, () => DCT.OPSYS.kicks.status().sold >= 2);
    assert.ok(await page.evaluate(() => DCT.OPSYS.kicks.status().wages >= 6));
    const beforeHire = await page.evaluate(() => DCT.SAVE.cash);
    await page.locator('[data-op="team:kicks"]').click();
    await wait(page, () => DCT.OPSYS.list.kicks.workshop.teamJob);
    assert.ok(await page.evaluate((cash) => DCT.SAVE.cash <= cash - 1520, beforeHire));
    await page.locator('#phClose').click();
    await lift(page, true, false);
    await wait(page, () => DCT.kicksStore.view.annex.children.filter(o => o.name === 'Kicks workshop maker' && o.visible).length === 3);
    await page.evaluate(() => { window.qaKicksOffset += 38000; });
    await wait(page, () => DCT.OPSYS.kicks.status().produced >= 10);
    const persisted = await page.evaluate(() => {
      const o = JSON.parse(localStorage.getItem('dct_save_v1')).ops.list.kicks;
      return { earned: o.earned, sold: o.workshop.sold, produced: o.workshop.produced, team: o.workshop.team };
    });
    assert.ok(persisted.earned >= 972 && persisted.sold >= 2 && persisted.produced >= 10 && persisted.team);
    assert.deepEqual(errors, []);
    console.log('PASS player checkout, visible automatic crew cashier, earned hiring unlock, paid workshop makers, and save persistence');
    await page.close();

    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const mobileErrors = await enter(phone, true);
    await openKicks(phone, true);
    await phone.locator('[data-op="buy:kicks"]').tap();
    assert.equal(await phone.evaluate(() => DCT.OPSYS.kicksOpen()), true);
    assert.equal(await phone.evaluate(() => DCT.OPSYS.list.kicks.sup), 0);
    for (const width of [320, 390]) {
      await phone.setViewportSize({ width, height: 844 });
      await noSideScroll(phone);
    }
    if (process.env.DCT_SCREENSHOT) await phone.screenshot({ path: '/tmp/dct-154-kicks-phone.png' });
    await phone.locator('[data-op="order:kicks"]').tap();
    await wait(phone, () => document.querySelector('[data-kicks-field="delivery"]').textContent.includes('Supply delivery in'));
    assert.equal(await phone.locator('[data-op="order:kicks"]').isDisabled(), true);
    await phone.locator('#phClose').tap();
    await place(phone, 'receiving', { y: .25 });
    await phone.evaluate(() => { window.qaKicksOffset += 39000; });
    await wait(phone, () => document.querySelector('#tCar').textContent === 'RECEIVING DESK');
    await use(phone, true);
    assert.equal(await phone.evaluate(() => DCT.OPSYS.list.kicks.sup), 30);
    await lift(phone, true, true);
    await place(phone, '0');
    await wait(phone, () => document.querySelector('#tCar').textContent === 'CUT UPPERS');
    await use(phone, true);
    await wait(phone, () => DCT.OPSYS.kicks.status().manual?.stage === 1);
    assert.deepEqual(mobileErrors, []);
    console.log('PASS mobile Kicks tile, all six controls fit at 320/390px, touch purchase/order, receiving and basement workshop');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
