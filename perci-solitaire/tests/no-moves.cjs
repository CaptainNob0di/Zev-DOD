/* Run against a static server with SOLITAIRE_URL=http://127.0.0.1:3808/perci-solitaire/. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const url = process.env.SOLITAIRE_URL || 'http://127.0.0.1:3808/perci-solitaire/';
const origin = new URL(url).origin;
const card = (s, r, up = true) => ({ s, r, up, id: s * 13 + r });
const deal = (fields = {}) => ({
  t: Array.from({ length: 7 }, () => []),
  f: Array.from({ length: 4 }, () => []),
  stock: [], waste: [], score: 100, moves: 9, draw: 1, buff: 0, ...fields,
});

async function open(page, snapshot) {
  await page.route('**/*', route => {
    const resource = new URL(route.request().url());
    return resource.origin === origin && resource.pathname !== '/zev-welcome.js' ? route.continue() : route.abort();
  });
  await page.addInitScript(snapshot => {
    localStorage.setItem('ps_snd', '0');
    localStorage.setItem('ps_vib', '0');
    localStorage.setItem('ps_arc_mature', '0');
    if (snapshot) localStorage.setItem('ps_sol_resume', JSON.stringify({ t: Date.now(), S: snapshot, draw: snapshot.draw }));
  }, snapshot);
  await page.goto(url);
}

async function setDeal(page, snapshot) {
  await page.evaluate(snapshot => {
    Net.match = null;
    peek = false;
    hist = [];
    S = snapshot;
    show('');
    after();
  }, snapshot);
}

const result = page => page.locator('#sEnd.on #endTitle');

async function desktop(page, errors) {
  await open(page, deal({ stock: [card(0, 6, false)], waste: [card(2, 8)] }));
  await page.locator('#sEnd.on').getByText('NO MOVES LEFT').waitFor();
  assert.equal(await page.locator('#endM').textContent(), 'Score 100 • Moves 9');
  assert.equal(await page.locator('#post').isHidden(), true);
  assert.equal(await page.evaluate(() => localStorage.getItem('ps_sol_resume')), null);
  await page.getByRole('button', { name: 'NEW DEAL' }).click();
  await page.locator('#sTitle.on').waitFor();
  console.log('PASS stalled saved deal ends and offers a new deal');

  await setDeal(page, deal({ stock: [card(0, 0, false), card(2, 7, false)] }));
  await page.locator('#board .card.back').first().click();
  assert.equal(await page.locator('#sEnd').isHidden(), true);
  await page.locator('#board .card.back').first().click();
  await page.locator('.card[data-from=w]').click();
  assert.equal(await result(page).textContent(), 'NO MOVES LEFT');
  console.log('PASS Draw 1 waits for a playable card deeper in the stock');

  await setDeal(page, deal({ draw: 3, stock: [card(0, 6, false), card(0, 0, false), card(2, 7, false)] }));
  assert.equal(await result(page).textContent(), 'NO MOVES LEFT');

  await setDeal(page, deal({
    t: [[card(1, 8)], [], [], [], [], [], []],
    f: [Array.from({ length: 8 }, (_, r) => card(0, r)), [], [], []],
  }));
  await page.locator('#hint').click();
  assert.equal(await page.locator('.card.glow').getAttribute('data-from'), 'f0');
  await page.locator('.card[data-from=f0]').click();
  assert.equal(await page.evaluate(() => S.t[0].length), 2);

  await setDeal(page, deal({ t: [[card(1, 10), card(0, 9)], [card(3, 10)], [], [], [], [], []] }));
  await page.locator('#hint').click();
  assert.equal(await page.locator('.card.glow').getAttribute('data-i'), '1');
  await page.locator('.card[data-from=t0][data-i="1"]').click();
  assert.equal(await page.evaluate(() => S.t[1].length), 2);
  console.log('PASS Draw 3 skips buried cards and detects foundation pulls and movable tableau stacks');

  await setDeal(page, deal({
    f: [0, 1, 2, 3].map(s => Array.from({ length: s ? 13 : 12 }, (_, r) => card(s, r))),
    waste: [card(0, 12)],
  }));
  await page.locator('.card[data-from=w]').click();
  await page.locator('#sEnd.on').getByText('YOU BEAT BROKE-PILOT').waitFor();
  assert.equal(await page.locator('#post').isVisible(), true);
  assert.ok(Number(await page.evaluate(() => localStorage.getItem('ps_solbest'))) > 100);
  assert.deepEqual(errors, []);
  console.log('PASS winning updates the local best and offers leaderboard posting');
}

async function mobile(page, errors) {
  await open(page);
  await page.locator('#sTitle.on').waitFor();
  await setDeal(page, deal({
    draw: 3,
    stock: [card(2, 11, false), card(0, 7, false)],
    waste: [card(1, 6), card(2, 5), card(0, 0), card(1, 8)],
  }));
  assert.equal(await page.locator('#sEnd').isHidden(), true);
  for (let i = 0; i < 3; i++) await page.locator('#board').locator(i === 1 ? '.slot' : '.card.back').first().tap();
  assert.equal(await page.evaluate(() => S.waste.at(-1).r), 0);
  await page.locator('.card[data-from=w]').tap();
  assert.equal(await result(page).textContent(), 'NO MOVES LEFT');
  assert.equal(await page.locator('#endM').textContent(), 'Score 90 • Moves 13');
  await page.locator('#again').tap();
  await page.locator('#d1').tap();
  assert.equal(await page.evaluate(() => S.draw), 1);
  assert.deepEqual(errors, []);
  console.log('PASS mobile play continues through a useful recycle and ends as soon as the last move is played');
}

async function online(page, errors) {
  await open(page);
  await page.locator('#sTitle.on').waitFor();
  for (const [i, mode] of ['race', 'blitz'].entries()) {
    const completed = await page.evaluate(({ mode, n, state }) => {
      const sent = [];
      Net.me = 'local';
      Net.opp = { id: 'peer', name: 'Rival' };
      Net.ch = { send: packet => sent.push(packet) };
      Net.match = { mode, n, done: false, opp: '', mine: null, theirs: null };
      S = state;
      show('');
      after();
      const final = sent.find(p => p.event === 'final')?.payload;
      const status = netState();
      const message = document.getElementById('resM').textContent;
      netGot('final', { from: 'peer', n, v: 10, label: 'Rival score' });
      return { final, status, message, result: Net.match.result, remaining: S };
    }, { mode, n: i + 1, state: deal() });
    assert.equal(completed.final.v, 100);
    assert.equal(completed.final.label, mode === 'race' ? '0 cards' : '100 pts');
    assert.equal(completed.status.label, completed.final.label);
    assert.match(completed.message, /^No moves left.*Waiting for Rival/);
    assert.equal(completed.result, 'win');
    assert.equal(completed.remaining, null);
  }
  assert.deepEqual(errors, []);
  console.log('PASS online Race and Blitz submit the stalled player’s score and settle normally');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.SOLITAIRE_CHROMIUM || undefined });
  try {
    for (const [touch, test] of [[false, desktop], [true, mobile], [false, online]]) {
      const page = await browser.newPage({ hasTouch: touch, isMobile: touch, viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 700 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await test(page, errors);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
