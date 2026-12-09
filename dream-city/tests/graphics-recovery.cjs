/* Trigger actual WebGL loss in an isolated mobile browser. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = new URL(process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/');
url.searchParams.delete('safe');
const ready = page => page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 115000 });
const entered = page => page.waitForFunction(() => window.DCT?.myCar && document.body.classList.contains('playing'), undefined, { timeout: 115000 });

async function interruptGraphics(page, restore = true) {
  await page.evaluate(restore => {
    const canvas = DCT.renderer.domElement;
    const extension = DCT.renderer.getContext().getExtension('WEBGL_lose_context');
    if (!extension) throw Error('WebGL loss extension is unavailable');
    window.qaGraphicsRestored = false;
    canvas.addEventListener('webglcontextrestored', () => { window.qaGraphicsRestored = true; }, { once: true });
    if (restore) canvas.addEventListener('webglcontextlost', () => setTimeout(() => extension.restoreContext(), 220), { once: true });
    extension.loseContext();
  }, restore);
}

(async () => {
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  if (process.env.HTTPS_PROXY && url.protocol === 'https:') args.push('--proxy-server=' + process.env.HTTPS_PROXY);
  const browser = await chromium.launch({ executablePath: process.env.DCT_CHROMIUM || undefined, args });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 690 }, isMobile: true, hasTouch: true });
    const errors = [], navigations = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations.push(frame.url()); });
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      return u.origin === url.origin && u.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      if (localStorage.getItem('dct_save_v1')) return;
      const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
      localStorage.setItem('dct_save_v1', JSON.stringify({
        name: 'Graphics QA', crew: 'TEST', cash: 12500,
        made: true, gfx: 'ultra', daily: { day, last: day, goals: [] },
        cornerV1: { stock: 8 }, turf: { '1-1': { crew: 'TEST', col: '#a9efbc', t: Date.now() } },
      }));
    });
    await page.goto(url.href, { waitUntil: 'commit' });
    await ready(page);
    await page.evaluate(() => {
      document.querySelector('#bStart').click();
      document.querySelector('#bGo').click();
    });
    await entered(page);

    const checkpoint = await page.evaluate(() => {
      const { pl, city, cam } = DCT;
      Object.assign(pl, { x: city.roadC(1), z: city.roadC(1) + 5, y: 0, yaw: .75, ground: true, vx: 0, vz: 0, vy: 0 });
      Object.assign(cam, { init: false, yaw: .75 });
      return { x: pl.x, z: pl.z };
    });
    await page.waitForFunction(() => {
      const sun = DCT.scene.children.find(node => node.isDirectionalLight);
      return sun?.shadow.mapSize.x <= 1024;
    });
    await page.waitForFunction(point => {
      const s = JSON.parse(sessionStorage.getItem('dct_session_position_v1'));
      return s && Math.hypot(s.x - point.x, s.z - point.z) < 1;
    }, checkpoint);
    await page.evaluate(() => {
      DCT.startDelivery();
      window.qaDelivery = DCT.CH;
    });

    async function assertResume() {
      const snapshot = await page.evaluate(() => ({
        x: DCT.pl.x, z: DCT.pl.z, cash: DCT.SAVE.cash, stock: DCT.SAVE.cornerV1.stock,
        owner: DCT.TURF['1-1'].crew, preference: DCT.SAVE.gfx, graphics: DCT.Q.level,
      }));
      assert.ok(Math.hypot(snapshot.x - checkpoint.x, snapshot.z - checkpoint.z) < 1, JSON.stringify(snapshot));
      assert.equal(snapshot.cash, 12500);
      assert.equal(snapshot.stock, 8);
      assert.equal(snapshot.owner, 'TEST');
      assert.equal(snapshot.preference, 'ultra');
      assert.equal(snapshot.graphics, 0);
    }

    for (let i = 0; i < 2; i++) {
      await interruptGraphics(page);
      await page.waitForFunction(() => window.qaGraphicsRestored &&
        document.getElementById('graphicsRecovery').hidden && DCT.renderer.info.render.frame > 0,
      undefined, { timeout: 60000 });
      await assertResume();
      assert.equal(await page.evaluate(() => DCT.CH === window.qaDelivery), true);
      assert.equal(navigations.length, 1, 'Restoring a lost context must keep the same document');
    }
    console.log('PASS two mobile graphics interruptions resume rendering in the same session, with the active delivery, position and save intact.');

    await interruptGraphics(page, false);
    await page.locator('#graphicsRecovery').waitFor({ state: 'visible' });
    const resume = page.getByRole('button', { name: 'Resume in low graphics' });
    await resume.waitFor({ state: 'visible' });
    assert.equal(navigations.length, 1, 'An unrecoverable context waits for the player to choose to reload');
    await resume.tap();
    await page.waitForURL(u => u.searchParams.get('safe') === '1');
    await entered(page);
    await assertResume();
    assert.equal(navigations.length, 2);
    assert.deepEqual(errors, []);
    console.log('PASS when the browser cannot restore graphics, the manual fallback reloads once and restores the saved position, cash, stock and territory.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
