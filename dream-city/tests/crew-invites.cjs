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
        ['lobby-call', 'turf', 'turfs', 'hello', 'pos', 'gsnap', 'pvp', 'ghit', 'gev'].includes(payload.t))) {
      if (!['pos', 'gsnap'].includes(payload.t)) packets.push(payload);
      for (const p of clients) if (p !== page && !p.isClosed()) dispatch(() => p.evaluate(payload => window.testLocalReceive?.(payload), payload));
    }
    return 'ok';
  });
  await page.addInitScript(({ name, crew, turf }) => {
    const d = new Date(), today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
    localStorage.setItem('dct_save_v1', JSON.stringify({ name, crew, turf, cash: 5432, made: true, gfx: 'potato', daily: { last: today, day: today } }));
    const connections = window.qaConnections = [];
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(config) { super(config); connections.push(this); }
    };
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
    document.getElementById('bStart').click();
    document.getElementById('bGo').click();
    DCT.PH.offerT = 3600;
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
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  try {
    const a = await client(browser, 'Invite Sender', 'GOLD', { mobile: false });
    const savedClaim = { crew: 'BLUE', col: '#2277ee', t: Date.now() - 60000 };
    const b = await client(browser, 'Invite Target', 'BLUE', { turf: { '1-1': savedClaim, '2-1': savedClaim } });
    await a.page.waitForFunction(() => DCT.OTHERS.size === 1);
    await b.page.waitForFunction(() => DCT.OTHERS.size === 1);
    for (const { page } of [a, b]) {
      await page.evaluate(() => {
        const corner = DCT.DISTRICTS.find(d => d.id === '1-1');
        Object.assign(DCT.pl, { x: corner.x, z: corner.z, y: .25, vx: 0, vz: 0 });
      });
      await page.waitForFunction(() => {
        const { G } = window.__dct;
        const residents = [...G.MEN, ...G.PUP.values()];
        return ['1-1', '2-1'].every(id => DCT.TURF[id]?.crew === 'BLUE' && residents.filter(m =>
          m.team === 'def' && m.crew === 'BLUE' && m.p.root.userData.district === id).length === 2);
      });
      assert.deepEqual(await page.evaluate(() => ({
        npcTags: DCT.scene.children.filter(o => o.name === 'Corner crew defender').some(o => o.children.some(n => n.isSprite)),
        playerTags: [...DCT.OTHERS.values()].every(o => o.p.root.children.some(n => n.isSprite)),
        carTags: [...DCT.OTHERS.values()].every(o => o.c.root.children.some(n => n.isSprite)),
      })), { npcTags: false, playerTags: true, carTags: true });
    }
    assert.equal(await a.page.evaluate(() => window.__dct.G.MEN.filter(m => m.team === 'def' && m.crew === 'BLUE').every(m =>
      Math.hypot(m.x - m.d.x, m.z - m.d.z) <= 12.5 && !DCT.inShop(m.x, m.z) && !DCT.city.collide({ x: m.x, z: m.z }, .45).hit)), true);
    await a.page.evaluate(() => DCT.claim('1-1', 'GOLD', '#ffbd44', true));
    await b.page.waitForFunction(() => DCT.TURF['1-1'].crew === 'GOLD' && [...window.__dct.G.PUP.values()].some(m =>
      m.team === 'def' && m.p.root.userData.district === '1-1' && m.crew === 'GOLD'));
    await b.page.evaluate(savedClaim => window.__dct.netMsg({ t: 'turfs', all: { '1-1': savedClaim } }), savedClaim);
    assert.equal(await b.page.evaluate(() => JSON.parse(localStorage.getItem('dct_save_v1')).turf['1-1'].crew), 'GOLD');
    console.log('PASS two-client territory sync and captures, with untagged defenders and player tags on foot and in cars');

    const startingPosts = await a.page.evaluate(() => window.__dct.G.MEN
      .filter(m => m.team === 'def' && m.d.id === '1-1').map(m => ({ id: m.id, x: m.x, z: m.z })));
    await a.page.waitForFunction(posts => window.__dct.G.MEN.some(m => posts.some(p =>
      p.id === m.id && Math.hypot(m.x - p.x, m.z - p.z) > 1.35)), startingPosts);
    const guest = await b.page.evaluate(() => {
      const d = DCT.DISTRICTS.find(d => d.id === '1-1');
      Object.assign(DCT.pl, { x: d.x, z: d.z, y: .25, vx: 0, vz: 0, ground: true });
      DCT.PVP.protectT = 0;
      return { id: DCT.meId, hp: DCT.ck.K.hp };
    });
    await b.page.waitForFunction(() => document.querySelector('#toast').textContent.includes("This corner's held"));
    assert.equal(await b.page.evaluate(() => DCT.ck.K.hp), guest.hp);
    assert.ok(packets.some(p => p.ev === 'corner-check' && p.d === '1-1' && p.to === guest.id));
    await b.page.waitForFunction(() => document.querySelector('#tCar').textContent === 'TAKE OVER');
    await b.page.locator('#tCar').tap();
    await b.page.waitForFunction(hp => DCT.ck.K.hp < hp &&
      document.querySelector('#chLine').textContent.includes('CONTESTED'), guest.hp);
    assert.equal(await b.page.evaluate(() => DCT.CH.hold), 0);
    assert.ok(packets.some(p => p.ev === 'corner-shot' && p.d === '1-1' && p.to === guest.id));
    await b.page.evaluate(() => {
      const d = DCT.DISTRICTS.find(d => d.id === '1-1');
      Object.assign(DCT.pl, { x: d.L.x0 - 9, z: d.z, vx: 0, vz: 0 });
    });
    await a.page.waitForFunction(() => !window.__dct.G.MEN.some(m => m.d.id === '1-1' && m.cornerTarget));
    const fired = packets.filter(p => p.ev === 'corner-shot').length;
    await b.page.waitForFunction(() => document.querySelector('#chLine').textContent.includes('ENTER THE RING'));
    assert.equal(packets.filter(p => p.ev === 'corner-shot').length, fired);
    await b.page.evaluate(() => {
      const d = DCT.DISTRICTS.find(d => d.id === '1-1');
      Object.assign(DCT.pl, { x: d.x, z: d.z, y: .25, vx: 0, vz: 0 });
    });
    await a.page.waitForFunction(() => window.__dct.G.MEN.some(m => m.team === 'def' && m.d.id === '1-1' && m.cornerTarget));
    await b.page.evaluate(() => {
      for (const m of window.__dct.G.targets().filter(m => m.team === 'def' && m.d.id === '1-1')) {
        m.gangHit(40);
        m.gangHit(40);
      }
    });
    await a.page.waitForFunction(() => {
      const guards = window.__dct.G.MEN.filter(m => m.team === 'def' && m.d.id === '1-1');
      return guards.length === 2 && guards.every(m => m.down > 0);
    });
    await b.page.waitForFunction(() => DCT.CH.hold > .3);
    await b.page.evaluate(() => { DCT.CH.hold = DCT.CH.need - .12; });
    await b.page.waitForFunction(() => !DCT.CH && DCT.TURF['1-1'].crew === 'BLUE');
    await a.page.waitForFunction(() => DCT.TURF['1-1'].crew === 'BLUE');
    await a.page.evaluate(() => DCT.claim('1-1', 'GOLD', '#ffbd44', true));
    await b.page.waitForFunction(() => DCT.TURF['1-1'].crew === 'GOLD');
    console.log('PASS corner patrols, warning without damage, guest takeover defense and retreat, and synchronized capture after defeating the crew');


    await a.page.keyboard.press('Tab');
    await a.page.locator('#phHome').click();
    await a.page.locator('[data-app="calls"]').click();
    await a.page.locator('[data-voice-peer]').click();
    await b.page.locator('#lobbyCallNotice').tap();
    assert.match(await b.page.locator('.pcall').textContent(), /Incoming voice call/);
    await b.page.locator('[data-voice-action="answer"]').tap();
    await Promise.all([a, b].map(async ({ page }) => {
      await page.waitForFunction(() => window.qaConnections[0]?.connectionState === 'connected' &&
        !!document.querySelector('audio')?.srcObject, undefined, { timeout: 18000 });
      const heard = await page.evaluate(async () => {
        for (let tries = 0; tries < 20; tries++) {
          const stats = [...(await window.qaConnections[0].getStats()).values()];
          if (stats.some(v => v.type === 'inbound-rtp' && v.bytesReceived > 0) &&
              stats.some(v => v.type === 'outbound-rtp' && v.bytesSent > 0)) return true;
          await new Promise(resolve => setTimeout(resolve, 150));
        }
        return false;
      });
      assert.equal(heard, true);
    }));
    await b.page.locator('[data-voice-action="mute"]').tap();
    assert.equal(await b.page.evaluate(() => window.qaConnections[0].getSenders()[0].track.enabled), false);
    await b.page.locator('[data-voice-action="hang"]').tap();
    await a.page.waitForFunction(() => window.qaConnections[0]?.connectionState === 'closed' && !document.querySelector('audio'));
    assert.equal(packets.filter(p => p.t === 'lobby-call' && p.action === 'ring').length, 1);
    await Promise.all([a, b].map(({ page }) => page.locator('#phClose').evaluate(button => button.click())));
    console.log('PASS desktop-to-mobile voice rings, connects bidirectional audio, mutes the mic and hangs up on both clients');

    async function walkToFlag(page, district, offset) {
      await page.evaluate(({ district, offset }) => {
        const d = DCT.DISTRICTS.find(d => d.id === district);
        Object.assign(DCT.pl, { x: d.x + offset, z: d.L.z0 + 1.2, y: .25, vx: 0, vz: 0 });
        DCT.PVP.protectT = 0;
      }, { district, offset });
    }
    // Use a clear stretch near a patrolling guard so this tests visible PvP.
    const fight = await a.page.evaluate(() => {
      const { city } = DCT, spots = [];
      const guards = window.__dct.G.MEN.filter(m => m.team === 'def' && m.d.id === '1-1' && m.crew === 'GOLD');
      for (const guard of guards) {
        for (let step = 0; step < 12; step++) {
          const angle = step * Math.PI / 6;
          const at = { x: guard.x + 4 * Math.cos(angle), z: guard.z + 4 * Math.sin(angle) };
          if (DCT.inShop(at.x, at.z) || city.collide({ ...at }, .55, .25).hit ||
              city.blocked(guard.x, guard.z, at.x, at.z)) continue;
          const other = spots.find(p => Math.hypot(p.x - at.x, p.z - at.z) > 3 &&
            !city.blocked(at.x, at.z, p.x, p.z) && !city.blocked(guard.x, guard.z, p.x, p.z));
          if (other) return [other, at];
          spots.push(at);
        }
      }
      throw new Error('No clear space visible to the corner crew');
    });
    await Promise.all([a, b].map(({ page }, i) => page.evaluate(at => {
      Object.assign(DCT.pl, { ...at, y: .25, vx: 0, vz: 0 });
      DCT.PVP.protectT = 0;
    }, fight[i])));
    await a.page.waitForFunction(at => {
      const guest = [...DCT.OTHERS.values()][0];
      const { city, pl } = DCT;
      return guest && !guest.roamSafe && !guest.safe && Math.hypot(guest.tx - at.x, guest.tz - at.z) < 1.2 &&
        window.__dct.G.MEN.some(m => m.team === 'def' && m.crew === 'GOLD' && m.d.id === '1-1' && m.down <= 0 &&
          !city.blocked(m.x, m.z, pl.x, pl.z) && !city.blocked(m.x, m.z, guest.tx, guest.tz));
    }, fight[1]);
    await b.page.waitForFunction(() => DCT.pvpTargets().length === 1);
    const hpByPlayer = await b.page.evaluate(() => {
      const target = DCT.pvpTargets()[0];
      target.gangHit(8);
      return DCT.ck.K.hp;
    });
    await a.page.waitForFunction(() => window.__dct.G.MEN.some(m => m.team === 'def' && m.crew === 'GOLD' && m.backup?.enemy.kind === 'player'));
    await b.page.waitForFunction(hp => DCT.ck.K.hp < hp && window.__dct.G.targets().some(m => m.team === 'def'), hpByPlayer);
    assert.ok(packets.some(m => m.t === 'gev' && m.ev === 'backup-shot' && m.kind === 'player'));
    await walkToFlag(b.page, '2-1', 1);
    await a.page.waitForFunction(() => !window.__dct.G.MEN.some(m => m.team === 'def' && m.backup?.enemy.kind === 'player'));
    await b.page.evaluate(() => {
      const { PEDS, pl } = DCT;
      Object.assign(PEDS[0], { x: pl.x + 4, z: pl.z, fight: 14, flinch: 3, down: 0, hp: 28 });
    });
    await b.page.waitForFunction(() => DCT.PEDS[0].hp < 28);
    assert.ok(packets.some(m => m.t === 'gev' && m.ev === 'backup-shot' && m.kind === 'street'));
    await b.page.evaluate(() => { DCT.PEDS[0].fight = 0; });
    await a.page.waitForFunction(() => !window.__dct.G.MEN.some(m => m.team === 'def' && m.backup));
    console.log('PASS lobby PvP protection, counter-targeting the defending crew, disengagement after retreat, and a guest’s local street fight');

    await openCrew(a.page);
    const savedCash = await b.page.evaluate(() => DCT.SAVE.cash);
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
    }), { crew: 'GOLD', cash: savedCash, invites: '0' });
    assert.equal(packets.filter(m => m.t === 'crew-invite').length, 1);
    assert.equal(packets.filter(m => m.t === 'crew-invite-reply' && m.accepted).length, 1);
    assert.deepEqual([...a.errors, ...b.errors], []);
    console.log('PASS desktop and mobile clients: invite, badge, explicit acceptance, saved crew, and updated roster');
  } finally { closing = true; await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
