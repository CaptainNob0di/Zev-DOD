/* Dream City progression: the loop that brings you back.
   - STREET REP: every dollar you earn gives rep. Rep climbs you through 10 ranks; each rank-up pays a bonus.
   - DAILY STREAK: first visit each day pays a reward that grows for 7 days in a row (day 7 = jackpot). Miss a day = back to day 1.
   - DAILY GOALS: 3 fresh goals a day (earn cash, finish jobs, win challenges, defend turf, grab coins), each pays cash + rep. */
const RANKS = [[0, 'NOBODY'], [300, 'CORNER KID'], [900, 'HUSTLER'], [2000, 'STREET RUNNER'], [4000, 'SHOT CALLER'], [7000, 'LIEUTENANT'], [11000, 'UNDERBOSS'], [16000, 'BOSS'], [23000, 'KINGPIN'], [32000, 'LEGEND']];
const GOALS = {
  earn: { amts: [1000, 2500, 5000], txt: (n) => `Earn $${n.toLocaleString()}`, pay: (n) => Math.round(n * 0.15 + 150) },
  jobs: { amts: [2, 3, 4], txt: (n) => `Finish ${n} phone jobs`, pay: (n) => 150 * n },
  ch: { amts: [1, 2], txt: (n) => `Win ${n} challenge${n > 1 ? 's' : ''}`, pay: (n) => 300 * n },
  raids: { amts: [1, 2], txt: (n) => `Hold off ${n} rival raid${n > 1 ? 's' : ''}`, pay: (n) => 400 * n },
  coins: { amts: [10, 25], txt: (n) => `Collect ${n} coins`, pay: (n) => 20 * n },
};
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const STREAK_PAY = (s) => (s % 7 === 0 ? 1500 : 150 + 100 * ((s - 1) % 7));

export function installProgress({ SAVE, save, toast, paintCash, beep }) {
  SAVE.rep = Object.assign({ xp: 0, rank: 0, earned: 0 }, SAVE.rep || {});
  SAVE.daily = Object.assign({ last: '', streak: 0, goals: [], day: '' }, SAVE.daily || {});
  SAVE.stats = Object.assign({ jobs: 0, challenges: 0, earned: 0 }, SAVE.stats || {});
  const R = SAVE.rep, D = SAVE.daily, $ = (id) => document.getElementById(id);
  let lastCash = SAVE.cash, quiet = false;
  const metric = (k) => (k === 'earn' ? R.earned : k === 'jobs' ? SAVE.stats.jobs : k === 'ch' ? SAVE.stats.challenges : k === 'raids' ? (SAVE.raids ? SAVE.raids.won : 0) : (SAVE.coins || 0));
  const rankOf = (xp) => { let r = 0; RANKS.forEach(([need], i) => { if (xp >= need) r = i; }); return r; };

  /* ---------- DOM ---------- */
  const css = document.createElement('style'); css.textContent = `
  #prRank{display:flex;flex-direction:column;gap:3px;min-width:92px;cursor:pointer;color:#ffd60a!important;font:800 11px Poppins,sans-serif!important;letter-spacing:.5px}#prRank i{display:block;height:5px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden}#prRank i b{display:block;height:100%;background:linear-gradient(90deg,#ffd60a,#ff78c8);transition:width .4s}
  #prRank.pulse{animation:prPulse .7s 3}@keyframes prPulse{50%{transform:scale(1.12)}}
  #prBig{position:fixed;left:0;right:0;top:24%;z-index:60;text-align:center;pointer-events:none;opacity:0;transform:scale(.8);transition:all .25s;font:clamp(38px,10vw,80px)/1 Anton,Impact,sans-serif;color:#ffd60a;text-shadow:0 5px 0 #000,0 0 30px rgba(255,214,10,.6);letter-spacing:3px}#prBig.on{opacity:1;transform:scale(1)}#prBig small{display:block;font:800 clamp(14px,3.6vw,20px) Poppins,sans-serif;color:#fff;letter-spacing:0;margin-top:8px}
  #prDaily{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(10,5,18,.78);padding:14px;font-family:Poppins,sans-serif;color:#fff}#prDaily.on{display:flex}
  #prDaily .pb{width:min(460px,100%);max-height:100%;overflow:auto;background:linear-gradient(160deg,#2a1450,#160c26);border:3px solid #ffd60a;border-radius:20px;padding:16px;text-align:center}
  #prDaily h2{margin:0;font:34px Anton,Impact,sans-serif;color:#ffd60a;letter-spacing:1px}#prDaily .fl{font:800 15px Poppins;margin:2px 0 10px}
  #prDaily .days{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin:8px 0 12px}#prDaily .days div{border-radius:10px;padding:6px 0;background:rgba(255,255,255,.07);font:800 10px Poppins;border:2px solid transparent}#prDaily .days div b{display:block;font:14px Anton,Impact;color:#7dff6a}
  #prDaily .days .got{opacity:.45}#prDaily .days .now{border-color:#ffd60a;background:rgba(255,214,10,.15);transform:scale(1.08)}#prDaily .days .jack b{color:#ffd60a}
  #prDaily .gl{text-align:left;margin:6px 0 12px}#prDaily .g{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.06);margin:5px 0;font:700 13px Poppins}#prDaily .g span{flex:1}#prDaily .g small{display:block;font:600 11px Poppins;opacity:.7}#prDaily .g em{font-style:normal;font:900 12px Poppins;color:#7dff6a}#prDaily .g.done{opacity:.5}#prDaily .g i{display:block;height:5px;border-radius:3px;background:rgba(255,255,255,.12);margin-top:4px;overflow:hidden}#prDaily .g i b{display:block;height:100%;background:#7dff6a}
  #prDaily button{width:100%;padding:13px;border-radius:14px;border:3px solid #000;background:#ffd60a;font:22px Anton,Impact,sans-serif;letter-spacing:1px;cursor:pointer}
  #prDaily .rk{font:800 12px Poppins;opacity:.85;margin:4px 0}`;
  document.head.appendChild(css);
  const chip = document.createElement('div'); chip.className = 'glass'; chip.id = 'prRank'; chip.innerHTML = '<span id="prRankN"></span><i><b id="prRankB"></b></i>';
  const topR = $('topR'), cashEl = $('cash'); if (topR && cashEl) topR.insertBefore(chip, cashEl);
  const big = document.createElement('div'); big.id = 'prBig'; document.body.appendChild(big);
  const modal = document.createElement('div'); modal.id = 'prDaily'; modal.innerHTML = '<div class="pb" id="prBox"></div>'; document.body.appendChild(modal);
  chip.onclick = (e) => { e.stopPropagation(); showPanel(false); };
  modal.onclick = (e) => { if (e.target === modal) close(); };

  function banner(t, sub, ms = 2600) { big.innerHTML = `${t}${sub ? `<small>${sub}</small>` : ''}`; big.classList.add('on'); clearTimeout(big._t); big._t = setTimeout(() => big.classList.remove('on'), ms); }
  function jingle() { if (!beep) return; [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => beep(f), i * 90)); }
  function pay(n) { quiet = true; SAVE.cash += n; save(); paintCash(); quiet = false; lastCash = SAVE.cash; }
  function paintRank() {
    const r = R.rank, cur = RANKS[r][0], nxt = RANKS[r + 1] ? RANKS[r + 1][0] : null;
    $('prRankN').textContent = `⭐ ${RANKS[r][1]}`; $('prRankB').style.width = nxt ? `${Math.min(100, ((R.xp - cur) / (nxt - cur)) * 100)}%` : '100%';
  }
  function addXP(n) {
    if (n <= 0) return; R.xp = Math.round(R.xp + n); const r = rankOf(R.xp);
    if (r > R.rank) { R.rank = r; const bonus = 250 * r; save(); pay(bonus); jingle(); banner(`RANK UP · ${RANKS[r][1]}`, `+$${bonus.toLocaleString()} bonus${RANKS[r + 1] ? ` · next: ${RANKS[r + 1][1]}` : ' · you run this city'}`, 3400); chip.classList.remove('pulse'); void chip.offsetWidth; chip.classList.add('pulse'); }
    save(); paintRank();
  }
  /* ---------- daily goals ---------- */
  function newGoals() { const keys = Object.keys(GOALS).sort(() => Math.random() - 0.5).slice(0, 3);
    D.goals = keys.map((k) => { const G = GOALS[k], n = G.amts[Math.floor(Math.random() * G.amts.length)]; return { k, n, base: metric(k), done: false, pay: G.pay(n) }; }); }
  function checkGoals() { for (const g of D.goals) { if (g.done) continue; if (metric(g.k) - g.base >= g.n) { g.done = true; save(); pay(g.pay); addXP(150); jingle(); banner('GOAL COMPLETE', `${GOALS[g.k].txt(g.n)} · +$${g.pay.toLocaleString()}`); if (D.goals.every((x) => x.done)) setTimeout(() => { pay(500); banner('ALL DAILY GOALS DONE', '+$500 bonus · new goals tomorrow'); jingle(); }, 2800); } } }
  /* ---------- daily streak ---------- */
  let claimable = 0;
  function daily() {
    const today = dayKey(), y = new Date(); y.setDate(y.getDate() - 1);
    if (D.day !== today) { D.day = today; newGoals(); save(); }
    if (D.last === today) return false;
    D.streak = D.last === dayKey(y) ? D.streak + 1 : 1; claimable = STREAK_PAY(D.streak); save(); showPanel(true); return true;
  }
  function goalsHtml() { return D.goals.map((g) => { const have = Math.min(g.n, Math.max(0, metric(g.k) - g.base)); return `<div class="g ${g.done ? 'done' : ''}"><span>${g.done ? '✅' : '🎯'} ${GOALS[g.k].txt(g.n)}<small>${g.k === 'earn' ? '$' + have.toLocaleString() : have} / ${g.k === 'earn' ? '$' + g.n.toLocaleString() : g.n}</small><i><b style="width:${(have / g.n) * 100}%"></b></i></span><em>${g.done ? 'PAID' : '+$' + g.pay.toLocaleString()}</em></div>`; }).join(''); }
  function showPanel(claim) {
    const s = claim ? D.streak : Math.max(1, D.streak), w = Math.floor((s - 1) / 7) * 7, r = R.rank, nxt = RANKS[r + 1];
    const days = Array.from({ length: 7 }, (_, i) => { const d = w + i + 1; return `<div class="${d < s ? 'got' : d === s ? 'now' : ''} ${d % 7 === 0 ? 'jack' : ''}">DAY ${d}<b>$${STREAK_PAY(d).toLocaleString()}</b></div>`; }).join('');
    $('prBox').innerHTML = `<h2>${claim ? 'DAILY REWARD' : 'STREET REP'}</h2><div class="fl">🔥 ${s}-day streak${claim ? '' : ` · come back tomorrow for $${STREAK_PAY(s + 1).toLocaleString()}`}</div><div class="days">${days}</div>`
      + `<div class="rk">⭐ ${RANKS[r][1]} · ${R.xp.toLocaleString()} rep${nxt ? ` · ${(nxt[0] - R.xp).toLocaleString()} to ${nxt[1]}` : ''}</div>`
      + `<div class="gl"><b style="font:16px Anton,Impact;color:#22e6ff;letter-spacing:1px">TODAY'S GOALS</b>${goalsHtml()}</div>`
      + `<button id="prGo">${claim ? `CLAIM $${claimable.toLocaleString()}` : 'BACK TO THE CITY'}</button>`;
    $('prGo').onclick = () => { if (claim) { D.last = dayKey(); save(); pay(claimable); addXP(100); jingle(); toast(`🔥 Day ${D.streak} streak · +$${claimable.toLocaleString()} · come back tomorrow for $${STREAK_PAY(D.streak + 1).toLocaleString()}`, 3800); } close(); };
    modal.classList.add('on');
  }
  function close() { modal.classList.remove('on'); }
  /* ---------- hooks ---------- */
  // call after any cash change: money you gained becomes rep
  function onCash() { const d = SAVE.cash - lastCash; lastCash = SAVE.cash; if (quiet || d <= 0) return; R.earned += d; addXP(Math.min(1500, d / 4)); checkGoals(); }
  let t = 0;
  function tick(dt) { t += dt; if (t > 1) { t = 0; if (SAVE.cash !== lastCash) onCash(); checkGoals(); if (D.day && D.day !== dayKey()) daily(); } }
  paintRank();
  return { credit: pay, onCash, tick, daily, addXP, showPanel, get open() { return modal.classList.contains('on'); } };
}
