/* Two actual game clients use a local test transport; this never joins the live lobby. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.DCT_TEST_URL || 'http://127.0.0.1:3000/dream-city/';
const origin = new URL(url).origin;
const entries = new Map();
const packets = [];
const clients = [];
const dispatch = (fn) => setTimeout(() => { Promise.resolve(fn()).catch(error => console.error(error.message)); }, 0);
function updatePresence() {
  const snapshot = Object.fromEntries([...entries].map(([id, val]) => [id, [val.meta]]));
  return Promise.all(clients.filter(p => !p.isClosed()).map(p => p.evaluate(snapshot => window.testLocalPresence?.(snapshot), snapshot)));
}

async function client(browser, name, crew) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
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
    } else if (op === 'send' && payload.t?.startsWith('crew-invite')) {
      packets.push(payload);
      for (const p of clients) if (p !== page && !p.isClosed()) dispatch(() => p.evaluate(payload => window.testLocalReceive?.(payload), payload));
    }
    return 'ok';
  });
  await page.addInitScript(({ name, crew }) => {
    const d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
    localStorage.setItem('dct_save_v1', JSON.stringify({ name, crew, cash: 5432, made: true, gfx: 'potato', daily: { last: today, day: today } }));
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
  }, { name, crew });
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.DCT && !document.getElementById('boot'), undefined, { timeout: 90000 });
  await page.evaluate(() => {
    DCT.renderer.render = () => {};
    document.getElementById('bStart').click();
    document.getElementById('bGo').click();
  });
  await page.waitForFunction(() => DCT.myCar && document.getElementById('net').textContent === 'LIVE LOBBY');
  return { page, errors };
}

async function openCrew(page) {
  await page.locator('#hPhone').evaluate(b => b.click());
  await page.locator('#phHome').evaluate(b => b.click());
  await page.locator('[data-app="crew"]').evaluate(b => b.click());
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.DCT_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const a = await client(browser, 'Invite Sender', 'GOLD');
    const b = await client(browser, 'Invite Target', 'BLUE');
    await a.page.waitForFunction(() => DCT.OTHERS.size === 1);
    await b.page.waitForFunction(() => DCT.OTHERS.size === 1);
    await openCrew(a.page);
    await a.page.locator('[data-crew-invite]').evaluate(n => n.click());
    assert.equal(await a.page.locator('[data-crew-invite]').textContent(), 'INVITED');
    await b.page.waitForFunction(() => document.getElementById('phBadge').textContent === '1');
    assert.equal(await b.page.evaluate(() => DCT.SAVE.crew), 'BLUE');
    await openCrew(b.page);
    assert.match(await b.page.locator('#crewInvites').textContent(), /Accept to leave BLUE and join GOLD/);
    await b.page.locator('[data-crew-accept]').evaluate(n => n.click());
    await a.page.waitForFunction(() => [...DCT.OTHERS.values()].some(o => o.meta?.crew === 'GOLD'));
    assert.deepEqual(await b.page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('dct_save_v1'));
      return { crew: s.crew, cash: s.cash, invites: document.getElementById('phBadge').textContent };
    }), { crew: 'GOLD', cash: 5432, invites: '0' });
    assert.equal(packets.filter(m => m.t === 'crew-invite').length, 1);
    assert.equal(packets.filter(m => m.t === 'crew-invite-reply' && m.accepted).length, 1);
    assert.deepEqual([...a.errors, ...b.errors], []);
    console.log('PASS two mobile game clients: invite, badge, explicit acceptance, saved crew, and updated roster');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
