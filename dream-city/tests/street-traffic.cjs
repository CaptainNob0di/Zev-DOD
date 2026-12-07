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
      const { TRAFFIC, TURF, Q, update, renderer, city, pl, ck } = DCT;
      const G = window.__dct.G;
      renderer.render = () => {};
      document.getElementById('bStart').click();
      document.getElementById('bGo').click();
      for (const id of Object.keys(TURF)) delete TURF[id];
      for (let i = 0; i < 35; i++) update(.1);
      const cars = TRAFFIC.filter(c => c.crew).sort((a, b) => a.crew.name.localeCompare(b.crew.name));
      const before = cars.map(c => c.s);
      for (let i = 0; i < 5; i++) update(.1);
      const patrols = G.MEN.filter(m => m.patrol);
      const walking = patrols.some(m => m.sp > 0);
      let chosen;
      for (const m of patrols) {
        const spots = [[4,0], [-4,0], [0,4], [0,-4]];
        for (const [dx, dz] of spots) {
          const x = m.x + dx, z = m.z + dz;
          if (city.blocked(m.x, m.z, x, z) || city.collide({ x, z }, .35, 0).hit || DCT.inShop(x, z)) continue;
          Object.assign(pl, { x, z, y: city.groundAt(x,z) });
          if (ck.indoors() || DCT.homeInside()) continue;
          chosen = m; break;
        }
        if (chosen) break;
      }
      if (!chosen) throw Error('No open spot beside a street patrol');
      const hp = ck.K.hp;
      G.tick(.05);
      const warned = G.MEN.some(m => m.patrolTarget === DCT.meId && !m.patrolHot)
        && document.getElementById('toast').textContent.includes('Keep moving!');
      for (let i = 0; i < 45; i++) G.tick(.1);
      const confronting = G.MEN.filter(m => m.patrolTarget === DCT.meId && m.patrolHot).length;
      const tookDamage = ck.K.hp < hp;
      pl.x += 25;
      G.tick(.1);
      const released = G.MEN.every(m => !m.patrolHot);
      return {
        patrols: patrols.map(m => m.crew).sort(), walking, warned, confronting, tookDamage, released,
        tier: Q.level, total: TRAFFIC.length, colors: cars.map(c => [c.crew.name, '#' + c.paint.color.getHexString()]),
        moving: cars.some((c, i) => c.s !== before[i]),
      };
    });
    assert.deepEqual(results, {
      tier: 0, total: 20, moving: true,
      patrols: ['IRON KINGS', 'IRON KINGS', 'NEON VIPERS', 'NEON VIPERS', 'NIGHT OWLS', 'NIGHT OWLS'], walking: true, warned: true, confronting: 1, tookDamage: true, released: true,
      colors: [['IRON KINGS','#ff3b30'], ['NEON VIPERS','#39ff14'], ['NIGHT OWLS','#b36bff']],
    });
    assert.deepEqual(errors, []);
    console.log('PASS mobile: extra traffic is capped in low graphics all crews have moving color-matched cars, and patrols walk, warn, confront and back off');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
