/* A legacy save and a legacy remote player's outfit must not put jewelry on any actor. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
const legacy = { chain: 'iced', cuban: true, watch: 'gold', ears: 'hoops', rings: 'iced', grill: 'gold' };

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
    await page.addInitScript(look => {
      const d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
      localStorage.setItem('dct_save_v1', JSON.stringify({ name: 'Outfit QA', crew: 'TEST', cash: 731, made: true,
        gfx: 'potato', daily: { day: today, last: today, goals: [] }, ward: ['ch_iced','t_hoodie','s_gold'],
        look: { ...look, shades: 'gold', top: 'hoodie', cap: true, capStyle: 'beanie' } }));
      const old = [['old-client', [{ at: 0, name: 'Old Player', crew: 'OTHER', look, car: 'hatch' }]]];
      window.supabase = { createClient: () => ({
        removeChannel() {},
        channel() {
          const c = {
            on(type, _filter, fn) { if (type === 'presence') c.sync = fn; return c; },
            subscribe(fn) { setTimeout(() => { fn('SUBSCRIBED'); c.sync?.(); }, 0); return c; },
            presenceState() { return Object.fromEntries(old); },
            track() {}, send() {},
          }; return c;
        },
      }) };
    }, legacy);
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 90000 });
    await page.evaluate(() => {
      DCT.renderer.render = () => {};
      document.getElementById('lbStyle').click();
      if (document.querySelector('[data-k="chain"]')) throw Error('Creator can still equip a chain');
      document.querySelector('[data-rand]').click();
      document.getElementById('crDone').click();
      document.getElementById('bStart').click();
      document.getElementById('bGo').click();
    });
    await page.waitForFunction(() => DCT.OTHERS.has('old-client'));
    const checks = await page.evaluate(async look => {
      const { makePerson, PEOPLE } = await import('/games/citykit/citykit.js?v=46');
      const local = DCT.me;
      const npc = DCT.PEDS[0].p;
      const remote = DCT.OTHERS.get('old-client').p;
      const clean = subject => Object.keys(look).every(k => !Object.prototype.hasOwnProperty.call(subject, k));
      const signature = actor => {
        const meshes = [];
        actor.root.traverse(o => { if (o.isMesh) meshes.push(o.geometry.attributes.position.count); });
        return meshes.join(',');
      };
      const saved = JSON.parse(localStorage.getItem('dct_save_v1'));
      return {
        clean: [local.look, npc.look, remote.look, saved.look].every(clean),
        sameMeshes: signature(makePerson(look)) === signature(makePerson({})),
        sharedActors: PEOPLE === DCT.PEOPLE_ALL && [local, npc, remote].every(p => PEOPLE.has(p.root)),
        wardrobe: saved.ward,
        cash: saved.cash,
      };
    }, legacy);
    assert.deepEqual(checks, { clean: true, sameMeshes: true, sharedActors: true, wardrobe: ['ch_iced','t_hoodie','s_gold'], cash: 731 });
    assert.deepEqual(errors, []);
    console.log('PASS mobile: no jewelry on the player, NPCs, the creator, or older remote players; save and wardrobe preserved');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
