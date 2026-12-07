/* Buy and equip are separate choices. Older outfits never auto-equip jewelry. */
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
      const old = [
        ['old-client', [{ at: 0, name: 'Old Player', crew: 'OTHER', look, car: 'hatch' }]],
        ['new-client', [{ at: 1, name: 'New Player', crew: 'OTHER', look: { watchV1: 'w_silver' }, car: 'hatch' }]],
      ];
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
    const checks = await page.evaluate(() => {
      const el = id => document.getElementById(id);
      const click = selector => document.querySelector(selector).click();
      const store = DCT.ck.PLACES.find(p => p.id === 'iceboxjewelers');
      const worn = p => p.root.userData.jewelry || [];
      const result = {
        defaultPlayer: worn(DCT.me), npc: worn(DCT.PEDS[0].p), clerk: worn(store.clerk.p),
        oldPlayer: worn(DCT.OTHERS.get('old-client').p), newPlayer: worn(DCT.OTHERS.get('new-client').p),
      };
      DCT.pl.x = store.x;
      DCT.pl.z = store.z;
      DCT.onKey('KeyE');
      result.title = el('crTitle').textContent;
      result.oldPurchaseOwned = !!document.querySelector('[data-wear="ch_iced"]');
      const actorsBefore = DCT.PEOPLE_ALL.size;
      for (let i = 0; i < 24; i++) click(i % 2 ? '[data-try="ch_gold"]' : '[data-try="w_gold"]');
      result.previewActorsRetained = DCT.PEOPLE_ALL.size - actorsBefore;
      click('[data-try="ch_gold"]');
      result.previewDidNotEquip = !DCT.SAVE.look.chainV1;
      click('[data-buy="ch_gold"]');
      result.bought = { cash: DCT.SAVE.cash, owned: DCT.SAVE.ward.includes('ch_gold'), notEquipped: !DCT.SAVE.look.chainV1 };
      click('[data-wear="ch_gold"]');
      el('crDone').click();
      result.equipped = worn(DCT.me);
      result.savedEquip = JSON.parse(localStorage.getItem('dct_save_v1')).look.chainV1;
      DCT.onKey('KeyE');
      click('[data-off="chain"]');
      el('crDone').click();
      result.removed = worn(DCT.me);
      result.stillOwned = DCT.SAVE.ward.includes('ch_gold');
      return result;
    });
    assert.deepEqual(checks, {
      defaultPlayer: [], npc: [], clerk: [], oldPlayer: [], newPlayer: ['w_silver'],
      title: 'ICE BOX JEWELERS', oldPurchaseOwned: true, previewActorsRetained: 0, previewDidNotEquip: true,
      bought: { cash: 331, owned: true, notEquipped: true },
      equipped: ['ch_gold'], savedEquip: 'ch_gold', removed: [], stillOwned: true,
    });
    assert.deepEqual(errors, []);
    console.log('PASS mobile jewelry: no defaults, buy and wear separately, remove, keep ownership, show intentional multiplayer equipment');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
