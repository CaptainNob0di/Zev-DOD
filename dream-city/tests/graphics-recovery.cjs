/* Trigger actual WebGL loss in an isolated mobile browser. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = new URL(process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/');
url.searchParams.delete('safe');
const ready = page => page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 115000 });
const entered = page => page.waitForFunction(() => window.DCT?.myCar && document.body.classList.contains('playing'), undefined, { timeout: 115000 });

async function interruptGraphics(page) {
  await page.evaluate(() => {
    const canvas = DCT.renderer.domElement;
    const extension = DCT.renderer.getContext().getExtension('WEBGL_lose_context');
    if (!extension) throw Error('WebGL loss extension is unavailable');
    window.qaGraphicsRestored = false;
    canvas.addEventListener('webglcontextrestored', () => { window.qaGraphicsRestored = true; }, { once: true });
    canvas.addEventListener('webglcontextlost', () => setTimeout(() => extension.restoreContext(), 220), { once: true });
    extension.loseContext();
  });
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

    await interruptGraphics(page);
    await page.waitForURL(u => u.searchParams.get('safe') === '1', { timeout: 15000 });
    await entered(page);
    await assertResume();
    assert.equal(navigations.length, 2);
    console.log('PASS a mobile graphics interruption triggers one low-graphics restart and resumes at the saved street position.');

    await interruptGraphics(page);
    await page.locator('#graphicsRecovery').waitFor({ state: 'visible' });
    await page.waitForFunction(() => window.qaGraphicsRestored, undefined, { timeout: 10000 });
    await page.waitForTimeout(1600);
    assert.equal(navigations.length, 2, 'Restoring a lost context in low graphics must not navigate');
    assert.equal(await page.locator('#graphicsRecovery').isVisible(), true);
    await page.getByRole('button', { name: 'Resume in low graphics' }).tap();
    await entered(page);
    await assertResume();
    assert.equal(navigations.length, 3);
    assert.deepEqual(errors, []);
    console.log('PASS a second interruption waits for explicit recovery, with no reload loop and no loss of cash, stock or territory.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
