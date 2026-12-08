/* Two actual game clients use a local test transport; this never joins the live lobby. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
const entries = new Map();
const packets = [];
const clients = [];
let closing = false;
const dispatch = (fn) => setTimeout(() => {
  if (!closing) Promise.resolve(fn()).catch(error => { if (!closing) console.error(error.message); });
}, 0);
function updatePresence() {
  const snapshot = Object.fromEntries([...entries].map(([id, val]) => [id, [val.meta]]));
  return Promise.all(clients.filter(p => !p.isClosed()).map(p => p.evaluate(snapshot => window.testLocalPresence?.(snapshot), snapshot)));
}

async function client(browser, name, crew, { mobile = true, turf = {} } = {}) {
  const page = await browser.newPage(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 980, height: 620 } });
  clients.push(page);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const u = new URL(route.request().url());
    return u.origin === origin && u.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
  });
  await page.exposeFunction('testLocalSignal', (op, key, payload) => {
    if (op === 'track') {
      entries.set(key, { page, meta: payload });
      dispatch(updatePresence);
    } else if (op === 'untrack') {
      entries.delete(key);
      dispatch(updatePresence);
    } else if (op === 'send' && (payload.t?.startsWith('crew-invite') ||
        ['prison-visit', 'shared-ride', 'lobby-call', 'turf', 'turfs', 'hello', 'pos', 'gsnap', 'pvp', 'ghit', 'gev'].includes(payload.t))) {
      if (!['pos', 'gsnap'].includes(payload.t)) packets.push(payload);
      for (const p of clients) if (p !== page && !p.isClosed()) dispatch(() => p.evaluate(payload => window.testLocalReceive?.(payload), payload));
    }
    return 'ok';
  });
  await page.addInitScript(({ name, crew, turf }) => {
    const d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
    localStorage.setItem('dct_save_v1', JSON.stringify({ name, crew, turf, cash: 5432, made: true, gfx: 'potato', daily: { last: today, day: today } }));
    const channels = [];
    let presence = {};
    window.testLocalPresence = next => {
      presence = next;
      for (const c of channels) c.sync?.();
    };
    window.testLocalReceive = payload => {
      for (const c of channels) c.recv?.({ payload });
    };
    window.supabase = { createClient: () => ({
      removeChannel(channel) {
        const i = channels.indexOf(channel);
        if (i >= 0) channels.splice(i, 1);
        return Promise.resolve('ok');
      },
      channel(_name, options) {
        const key = options.config.presence.key;
        const c = {
          on(kind, _spec, fn) { if (kind === 'broadcast') c.recv = fn; else c.sync = fn; return c; },
          subscribe(fn) { setTimeout(() => fn('SUBSCRIBED'), 0); return c; },
          presenceState: () => presence,
          track: meta => testLocalSignal('track', key, meta),
          untrack: () => testLocalSignal('untrack', key),
          unsubscribe: () => Promise.resolve('ok'),
          send: m => testLocalSignal('send', key, m.payload),
        };
        channels.push(c);
        return c;
      },
    }) };
  }, { name, crew, turf });
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 115000 });
  await page.evaluate(() => {
    DCT.renderer.render = () => {};
    DCT.REFLX.tick = () => {};
    document.getElementById('bStart').click();
    document.getElementById('bGo').click();
    DCT.PH.offerT = 3600;
  });
  await page.waitForFunction(() => DCT.myCar && document.getElementById('net').textContent === 'LIVE LOBBY');
  return { page, errors };
}

async function sharedRide(driver, passenger) {
  await driver.page.evaluate(() => {
    const x = DCT.city.roadC(3), z = DCT.city.roadC(3);
    Object.assign(DCT.myCar, { x, z, yaw: 0, speed: 0 });
    Object.assign(DCT.pl, { x: x + 1.8, z, y: 0, vx: 0, vz: 0, ground: true });
    DCT.myCar.root.position.set(x, 0, z);
    DCT.cam.yaw = 0;
    document.activeElement.blur();
  });
  await driver.page.keyboard.press('e');
  await driver.page.waitForFunction(() => !!DCT.pl.car && !DCT.carTransition);
  assert.ok(await driver.page.evaluate(() => DCT.myCar.root.scale.x > 1 && DCT.myCar.M.wid > 1.85));
  const id = await driver.page.evaluate(() => DCT.meId);
  await passenger.page.waitForFunction(id => !!DCT.OTHERS.get(id)?.rideTrip, id);
  await passenger.page.evaluate(id => {
    const peer = DCT.OTHERS.get(id);
    Object.assign(DCT.pl, { x: peer.tx - 1.8, z: peer.tz, y: 0, vx: 0, vz: 0, ground: true });
  }, id);
  await passenger.page.waitForFunction(() => document.querySelector('#tCar').textContent === 'RIDE');
  await passenger.page.locator('#tCar').tap();
  await passenger.page.waitForFunction(() => document.querySelector('#tCar').textContent === 'EXIT RIDE');
  assert.equal(await passenger.page.evaluate(() => !!DCT.pl.car), false);

  const start = await passenger.page.evaluate(() => DCT.pl.z);
  await driver.page.keyboard.down('w');
  await passenger.page.waitForFunction(start => DCT.pl.z > start + 5, start);
  await passenger.page.locator('#tView').tap();
  await passenger.page.waitForFunction(() => DCT.cockpit);
  assert.ok(await passenger.page.locator('#tGas').isHidden());
  await passenger.page.locator('#tCar').tap();
  assert.equal(await passenger.page.locator('#tCar').textContent(), 'EXIT RIDE');
  await driver.page.keyboard.up('w');
  await driver.page.evaluate(() => { DCT.myCar.speed = 0; });
  await passenger.page.waitForFunction(id => Math.abs(DCT.OTHERS.get(id).sp) < .5, id);
  await passenger.page.locator('#tCar').tap();
  await passenger.page.waitForFunction(() => document.querySelector('#tCar').textContent !== 'EXIT RIDE');
  assert.ok(await driver.page.evaluate(() => !!DCT.pl.car));
  assert.equal(await passenger.page.evaluate(() => DCT.cockpit), false);

  await passenger.page.waitForFunction(() => document.querySelector('#tCar').textContent === 'RIDE');
  await passenger.page.locator('#tCar').tap();
  await passenger.page.waitForFunction(() => document.querySelector('#tCar').textContent === 'EXIT RIDE');
  await driver.page.keyboard.press('e');
  await passenger.page.waitForFunction(() => document.querySelector('#tCar').textContent !== 'EXIT RIDE');
  await driver.page.waitForFunction(() => !DCT.pl.car && !DCT.carTransition);
  console.log('PASS larger car, two-player ride, passenger cockpit, safe exit, and driver exit cleanup');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.DCT_CHROMIUM || undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  });
  try {
    const a = await client(browser,'Visitor QA','GOLD',{mobile:false});
    const b = await client(browser,'Inmate QA','BLUE');
    await sharedRide(a, b);
    const visit = selector => '#visitPanel ' + selector;
    const panel = '#visitPanel';
    const click = (page, sel) => page.locator(sel).evaluate(n=>n.click());
    const place = await a.page.evaluate(() => {
      const {x,z} = DCT.VISIT_CHECKIN;
      Object.assign(DCT.pl,{x,z,y:.25,vx:0,vz:0});
      DCT.update(.03);
      return {x,z,label:document.querySelector('#tCar').textContent,clear:!DCT.city.collide({x,z},.4,.25).hit};
    });
    assert.equal(place.label,'VISIT');
    assert.ok(place.clear);
    const saved = await b.page.evaluate(() => {
      DCT.ck.startCustody('prison',500);
      Object.assign(DCT.ck.JUSTICE,{phase:'yard',phaseT:90});
      // Stand in the public yard away from inmate fights.
      const p = DCT.ck.JUSTICE.prison;
      Object.assign(DCT.pl,{x:p.x0+14,z:p.z0+9,y:.25,vx:0,vz:0});
      DCT.update(.03);
      return {x:DCT.pl.x,z:DCT.pl.z};
    });
    await a.page.waitForFunction(()=> [...DCT.OTHERS.values()].some(o=>o.visitAvailable));
    await b.page.waitForFunction(()=> [...DCT.OTHERS.values()].some(o=>Math.hypot(o.tx-DCT.VISIT_CHECKIN.x,o.tz-DCT.VISIT_CHECKIN.z)<1));
    await click(a.page,'#tCar');
    const request=visit('[data-visit-action^="request:"]');
    await click(a.page,request);
    await b.page.locator(visit('[data-visit-action="accept"]')).waitFor();
    assert.equal(await b.page.evaluate(()=> DCT.prisonVisits.active),null);
    assert.ok(await b.page.locator('#hPhone').isHidden());
    await b.page.locator(visit('[data-visit-action="accept"]')).tap();
    for (const client of [a,b]) {
      await client.page.waitForFunction(()=>!document.getElementById('visitPanel').hidden && !!DCT.prisonVisits.active);
      await client.page.locator(visit('input')).waitFor();
    }
    const visitor=await a.page.evaluate(()=>({role:DCT.prisonVisits.active.role,x:DCT.pl.x,z:DCT.pl.z,booth:DCT.prisonVisits.active.booth,custody:DCT.ck.custody()}));
    const inmate=await b.page.evaluate(()=>({role:DCT.prisonVisits.active.role,x:DCT.pl.x,z:DCT.pl.z,booth:DCT.prisonVisits.active.booth,custody:DCT.ck.custody(),left:DCT.SAVE.custody.left}));
    assert.ok(visitor.role==='visitor'&&!visitor.custody && inmate.role==='inmate'&&inmate.custody,JSON.stringify([visitor,inmate]));
    assert.equal(visitor.booth,inmate.booth);
    assert.ok(Math.abs(visitor.x-inmate.x)<.08&&Math.abs(visitor.z-inmate.z-1.8)<.08);
    await a.page.locator(visit('input')).fill('Hey, good to see you!');
    await click(a.page,visit('button[type="submit"]'));
    await b.page.getByText('Hey, good to see you!',{exact:false}).waitFor();
    await b.page.locator(visit('[data-visit-action="leave"]')).tap();
    await a.page.locator(panel).waitFor({state:'hidden'});
    await b.page.locator(panel).waitFor({state:'hidden'});
    const outside=await a.page.evaluate(()=>Math.hypot(DCT.pl.x-DCT.VISIT_CHECKIN.x,DCT.pl.z-DCT.VISIT_CHECKIN.z));
    const inside=await b.page.evaluate(({x,z})=>({d:Math.hypot(DCT.pl.x-x,DCT.pl.z-z),kind:DCT.ck.mode,left:DCT.SAVE.custody.left}),saved);
    assert.ok(outside<1.0 && inside.d<1.0 && inside.kind==='prison' && inside.left<=inmate.left,JSON.stringify({outside,inside}));
    assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
    console.log('PASS a desktop visitor and mobile inmate meet across the glass with consent, send text, and return to their own locations without leaving custody');
  } finally { closing=true;await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
