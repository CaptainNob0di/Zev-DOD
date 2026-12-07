/* Mobile Hold the Block regression. Runs against a local game server. */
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
    page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      return u.origin === origin && u.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      const d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
      localStorage.setItem('dct_save_v1', JSON.stringify({ name: 'Defense QA', crew: 'TEST', cash: 335,
        made: true, gfx: 'potato', daily: { day: today, last: today, goals: [] },
        turf: { '1-1': { crew: 'TEST', col: '#ffd60a', t: Date.now() } },
      }));
    });
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 90000 });
    const initial = await page.evaluate(() => {
      const { MIS, scene, city, pl } = DCT;
      DCT.renderer.render = () => {};
      document.getElementById('bStart').click();
      document.getElementById('bGo').click();
      DCT.startMission('defend');
      const { x, z } = MIS.active.site;
      Object.assign(pl, { x, z, y: city.groundAt(x, z), vx: 0, vz: 0, vy: 0 });
      MIS.tick(.02);
      return { starters: scene.children.filter(n => n.name === 'Hold the Block defender').length, offer: MIS.backupInfo() };
    });
    assert.equal(initial.starters, 2);
    assert.deepEqual(initial.offer, { cost: 300, available: true, arrived: false, affordable: true });
    const noMoney = await page.evaluate(() => {
      DCT.SAVE.cash = 299;
      const accepted = DCT.MIS.callBackup();
      const cash = DCT.SAVE.cash;
      DCT.SAVE.cash = 335;
      return { accepted, cash };
    });
    assert.deepEqual(noMoney, { accepted: false, cash: 299 });

    await page.locator('#hPhone').tap();
    await page.locator('#phHome').tap();
    await page.locator('[data-app="calls"]').tap();
    await page.locator('[data-hold-backup]').tap();
    const backup = await page.evaluate(() => ({
      cash: DCT.SAVE.cash,
      stored: JSON.parse(localStorage.getItem('dct_save_v1')).cash,
      allies: DCT.scene.children.filter(n => n.name === 'Hold the Block backup').length,
      acceptedTwice: DCT.MIS.callBackup(),
    }));
    assert.deepEqual(backup, { cash: 35, stored: 35, allies: 3, acceptedTwice: false });
    await page.locator('#phClose').tap();

    const result = await page.evaluate(() => {
      const { MIS, scene, ck, SAVE } = DCT;
      const live = () => MIS.MEN.filter(m => !m.dead && m.goal);
      const advanceTo = wave => {
        for (let i = 0; i < 75 && MIS.active.wave < wave; i++) MIS.tick(.1);
        return MIS.active.wave;
      };
      const initialWave = advanceTo(1), first = live();
      const crew = scene.children.find(o => o.name === 'Hold the Block defender');
      const enemy = first[0];
      enemy.x = crew.position.x; enemy.z = crew.position.z + .65; enemy.hp = 200;
      for (let i = 0; i < 35; i++) MIS.tick(.1);
      const crewHelped = enemy.hp < 200;
      const cash = SAVE.cash;
      if (!enemy.dead) enemy.gangHit(enemy.hp + 1);
      const playerLoot = SAVE.cash > cash && !!scene.getObjectByName('NPC loot');
      for (const m of live()) m.gangHit(m.hp + 1);
      const secondWave = advanceTo(2);
      const pair = live().slice(0, 2);
      for (const m of live().slice(2)) m.gangHit(m.hp + 1);
      for (const m of pair) { scene.remove(m.p.root); m.x += 500; m.z += 500; }
      MIS.tick(.2);
      const recovered = pair.length === 2 && pair.every(m => !m.dead && m.p.root.parent && Math.hypot(m.x - MIS.active.site.x, m.z - MIS.active.site.z) < 20);
      for (let attempt = 0; attempt < 2; attempt++) {
        for (const m of pair) if (!m.dead) scene.remove(m.p.root);
        MIS.tick(.2);
      }
      const thirdWave = advanceTo(3);
      for (const m of live()) m.gangHit(m.hp + 1);
      const fourthWave = advanceTo(4);
      for (const m of live()) m.gangHit(m.hp + 1);
      let completed = false;
      for (let i = 0; i < 80 && !completed; i++) completed = MIS.tick(.1)?.done === true;
      MIS.stop();
      const removed = !scene.children.some(o => o.name.startsWith('Hold the Block'));
      return { initialWave, secondWave, thirdWave, fourthWave, recovered, completed, removed, crewHelped, playerLoot, dead: ck.K.dead };
    });
    assert.deepEqual(result, { initialWave: 1, secondWave: 2, thirdWave: 3, fourthWave: 4, recovered: true,
      completed: true, removed: true, crewHelped: true, playerLoot: true, dead: false });
    assert.deepEqual(errors, []);
    console.log('PASS four waves, missing-attacker recovery, working NPC defenders, and a single $300 mobile backup call');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
