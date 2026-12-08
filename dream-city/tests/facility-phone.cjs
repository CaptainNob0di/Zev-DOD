const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ ...devices['iPhone 13'] });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const target = new URL(route.request().url());
      return target.origin === origin && target.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      if (localStorage.getItem('dct_save_v1')) return;
      const d = new Date(),day = [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
      localStorage.setItem('dct_save_v1', JSON.stringify({name:'Phone QA',made:true,cash:500,bank:200,gfx:'potato',daily:{day,last:day,goals:[]}}));
    });
    async function enter(reload = false) {
      if (reload) await page.reload({ waitUntil:'commit' }); else await page.goto(url,{waitUntil:'commit'});
      await page.waitForFunction(() => window.DCT && !document.getElementById('boot'),undefined,{timeout:90000});
      await page.evaluate(() => {
        document.getElementById('bStart').click(); document.getElementById('bGo').click();
        DCT.renderer.render=()=>{};
      });
    }
    const state = () => page.evaluate(() => ({calls:DCT.SAVE.custody?.facilityCalls,books:DCT.SAVE.inmateBooks,cash:DCT.SAVE.cash,bank:DCT.SAVE.bank}));
    async function station(kind, pod, starting = false) {
      const layout=await page.evaluate(({kind,pod,starting}) => {
        const {ck,pl,facilityStations} = DCT;
        if(starting) ck.startCustody(kind, 520);
        if (kind==='jail') Object.assign(ck.JUSTICE,{jphase:'dayroom',jphaseT:40});
        else Object.assign(ck.JUSTICE,{phase:'yard',phaseT:40, lockGrace:0});
        const s=facilityStations.find(p=>p.kind===kind&&p.pod===pod);
        Object.assign(pl,{x:s.faceX,z:s.z,y:.25,vx:0,vz:0,vy:0});
        DCT.update(.016);
        return {distance:Math.hypot(pl.x-s.faceX,pl.z-s.z), solid:!!DCT.city.collide({x:s.faceX,z:s.z},.30,.25).hit, label:document.querySelector('#tCar').textContent};
      },{kind,pod,starting});
      assert.ok(layout.distance < .7 && !layout.solid && layout.label === 'PHONE',JSON.stringify(layout));
      await page.locator('#tCar').tap();
      assert.match(await page.locator('#phScr h4').first().textContent(),new RegExp(kind+' phone','i'));
      assert.ok(await page.locator('#hPhone').isHidden());
      assert.ok(await page.locator('#phHome').isHidden());
    }
    await enter();
    await page.evaluate(() => { DCT.ck.startCustody('jail',520); DCT.update(.016); DCT.onKey('KeyO'); DCT.phApp('calls'); });
    assert.ok(await page.locator('#hPhone').isHidden());
    assert.equal(await page.evaluate(() => DCT.PH.open),false);
    await station('jail','A');
    const contact = page.locator('[data-facility-contact="rae"]');
    const before = await state();
    for(let n=0;n<3;n++) await contact.tap();
    assert.equal(await contact.isDisabled(),true);
    assert.deepEqual(await state(),{...before,calls:3,books:0});
    await page.locator('[data-books="bank"]').tap();
    await contact.tap();
    assert.deepEqual(await state(),{calls:3,books:25,cash:before.cash,bank:before.bank-50});
    await page.locator('#phClose').tap();
    await station('jail','B');
    await page.locator('#phClose').tap();
    await enter(true); await page.waitForFunction(()=>DCT.ck.mode==='jail');
    assert.equal((await state()).calls,3);
    await station('prison','A',true);
    assert.equal((await state()).books,25);
    await contact.tap();
    assert.equal((await state()).books,0);
    assert.equal(await contact.isDisabled(),true);
    await page.locator('#phClose').tap();
    await station('prison','B');
    await page.evaluate(()=>{DCT.SAVE.custody.left=0;DCT.update(.03);});
    assert.ok(await page.locator('#hPhone').isVisible());
    assert.equal(await page.evaluate(()=>DCT.PH.open),false);
    await page.locator('#hPhone').tap();
    assert.ok(await page.locator('#phone').isVisible());
    assert.deepEqual(errors,[]);
    console.log('PASS mobile jail and prison phones in both pods: cell phone blocked in custody and restored on release; three free calls, $25 paid calls, top-up, reload and transfer');
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
