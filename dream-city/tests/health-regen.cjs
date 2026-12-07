/* Mobile gameplay regression. Runs against a local static server. */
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
      const { ck, update, renderer } = DCT;
      renderer.render = () => {};
      document.getElementById('bStart').click();
      document.getElementById('bGo').click();
      const step = (n) => { for (let i = 0; i < n; i++) update(.1); };
      step(1);
      ck.K.sh = 0;
      ck.hurtMe(42);
      step(1);
      const wounded = ck.K.hp;
      step(69);
      const grace = ck.K.hp;
      step(21);
      const recovered = Math.round(ck.K.hp * 10) / 10;
      ck.K.sh = 10;
      ck.hurtMe(4);
      step(1);
      step(60);
      return { wounded, grace, recovered, afterArmorHit: Math.round(ck.K.hp * 10) / 10, armor: ck.K.sh };
    });
    assert.deepEqual(results, { wounded: 58, grace: 58, recovered: 66, afterArmorHit: 66, armor: 6 });
    assert.deepEqual(errors, []);
    console.log('PASS mobile city health recovery, seven-second delay, four HP/sec, and reset on an armor hit');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
