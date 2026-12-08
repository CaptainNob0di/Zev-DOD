/* Browser test for the complete Dream City Bank mission using phone and Use controls. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
const wait = (page, predicate, arg) => page.waitForFunction(predicate, arg, { timeout: 120000 });
const use = (page, touch) => touch ? page.locator('#tCar').tap() : page.keyboard.press('e');

async function startMission(page, touch) {
  if (touch) await page.locator('#hPhone').tap();
  else await page.keyboard.press('Tab');
  const click = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
  await click('[data-app="challenges"]');
  await click('[data-gig="mis-bank"]');
  await wait(page, () => DCT.CH?.mis?.kind === 'bank');
}

async function enterVaultRoom(page) {
  await page.evaluate(() => {
    const bank = DCT.SPOTS.bank.room;
    Object.assign(DCT.pl, { x: bank.cx + 9, z: bank.bz - 6, y: .3, vx: 0, vy: 0, vz: 0, ground: true });
  });
  await wait(page, () => DCT.CH?.mis.stage === 'vault');
}

async function goToPoint(page, kind, index) {
  const clear = await page.evaluate(([kind, index]) => {
    const at = DCT.CH.mis[kind][index];
    const point = { x: at.x, z: at.z };
    Object.assign(DCT.pl, { ...point, y: .3, vx: 0, vy: 0, vz: 0, ground: true });
    return !DCT.city.collide(point, .4, .3).hit;
  }, [kind, index]);
  assert.ok(clear, 'Mission objectives must have a clear approach');
}

async function exercise(page, touch) {
  await startMission(page, touch);
  const initial = await page.evaluate(() => ({ cash: DCT.SAVE.cash, bank: DCT.SAVE.bank, done: DCT.SAVE.done }));
  await enterVaultRoom(page);
  if (!touch) {
    const badIndex = await page.evaluate(() => DCT.CH.mis.pads.findIndex(p => p.symbol !== DCT.CH.mis.sequence[0]));
    await goToPoint(page, 'pads', badIndex);
    await wait(page, () => document.getElementById('tCar').textContent.startsWith('VAULT'));
    await use(page, touch);
    assert.equal(await page.evaluate(() => DCT.CH.mis.step), 0);
    assert.ok(await page.evaluate(() => DCT.CH.mis.alarm < 71 && DCT.ck.police.stars >= 3));
    await page.evaluate(() => { DCT.CH.mis.alarm = .001; });
    await wait(page, () => !DCT.CH);
    assert.equal(await page.evaluate(() => DCT.SAVE.cash), initial.cash);
    assert.equal(await page.evaluate(() => !!DCT.scene.getObjectByName('Bank mission cash vault')), false);
    await page.evaluate(() => DCT.ck.police.clear());
    await startMission(page, touch);
    await enterVaultRoom(page);
  }
  const order = await page.evaluate(() => DCT.CH.mis.sequence.map(s => DCT.CH.mis.pads.findIndex(p => p.symbol === s)));
  for (const [step, index] of order.entries()) {
    await goToPoint(page, 'pads', index);
    await wait(page, () => document.getElementById('tCar').textContent.startsWith('VAULT'));
    await use(page, touch);
    assert.equal(await page.evaluate(() => DCT.CH.mis.step), step + 1);
  }
  await wait(page, () => DCT.CH.mis.opened > .76);
  assert.ok(await page.evaluate(() => DCT.CH.mis.door.rotation.y > 1.4));
  for (let i = 0; i < 3; i++) {
    await goToPoint(page, 'bagsAt', i);
    await wait(page, () => document.getElementById('tCar').textContent === 'TAKE CASH BAG');
    await use(page, touch);
    assert.equal(await page.evaluate(() => DCT.CH.mis.bags), i + 1);
  }
  assert.equal(await page.evaluate(() => DCT.SAVE.cash), initial.cash);

  await page.evaluate(() => {
    Object.assign(DCT.pl, { ...DCT.CH.mis.drop, y: 0, vx: 0, vy: 0, vz: 0 });
  });
  await wait(page, () => document.getElementById('chLine').textContent.includes('LOSE THE COPS'));
  assert.equal(await page.evaluate(() => DCT.CH.mis.stage), 'getaway');
  await page.evaluate(() => DCT.ck.police.clear());
  await wait(page, () => !DCT.CH);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dct_save_v1')));
  assert.deepEqual({ cash: saved.cash, bank: saved.bank, done: saved.done }, {
    cash: initial.cash + 3200, bank: initial.bank, done: initial.done + 1,
  });
  assert.equal(await page.evaluate(() => !!DCT.scene.getObjectByName('Bank mission cash vault')), false);
  console.log('PASS bank mission on ' + (touch ? 'mobile touch' : 'desktop keyboard') + ': vault, alarm, three bags, getaway and saved payout');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    for (const touch of [false, true]) {
      const page = await browser.newPage({ viewport: touch ? { width: 390, height: 844 } : { width: 720, height: 510 }, isMobile: touch, hasTouch: touch });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
      await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await page.addInitScript(() => {
        const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
        localStorage.setItem('zev_welcome_seen', String(Date.now()));
        // An established character earns the mission payout without triggering a rank-up bonus.
        localStorage.setItem('dct_save_v1', JSON.stringify({
          name: 'Vault Tester', made: true, gfx: 'potato', cash: 700, bank: 560,
          rep: { xp: 32000, rank: 9 }, daily: { day, last: day },
        }));
      });
      await page.goto(url, { waitUntil: 'commit' });
      await wait(page, () => window.DCT && !document.getElementById('boot'));
      await page.evaluate(() => {
        DCT.renderer.render = () => {};
        DCT.REFLX.tick = () => {};
        document.getElementById('bStart').click();
        document.getElementById('bGo').click();
        DCT.PH.offerT = 600;
        document.activeElement.blur();
      });
      await wait(page, () => document.body.classList.contains('playing') && DCT.myCar);
      await exercise(page, touch);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
