const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.SOLITAIRE_URL || 'http://127.0.0.1:3808/perci-solitaire/';
const origin = new URL(url).origin;
const card = (s,r,up=true) => ({s,r,up,id:s*13+r});
const fixture = {
 t: [Array.from({length:7}, (_,i)=>card(0,6-i,i===6)),[card(1,10)],[card(3,12)],[card(2,11)],[],[],[]],
 f: [[],[],[],[]], stock: [card(0,8,false),card(0,7,false)], waste: [], score:0, moves:0, draw:1, buff:0,
};

async function run(browser, mobile){
 const page = await browser.newPage(mobile ? {viewport:{width:390,height:844},isMobile:true,hasTouch:true} : {});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 await page.route('**/*', route=>{
  const r=new URL(route.request().url());
  return r.origin===origin&&r.pathname!=='/zev-welcome.js'?route.continue():route.abort();
 });
 await page.addInitScript(fixture=>{
  if(sessionStorage.getItem('streakFixtureReady'))return;
  sessionStorage.setItem('streakFixtureReady','1');
  localStorage.setItem('ps_snd','0');
  localStorage.setItem('ps_arc_mature','0');
  localStorage.setItem('ps_sol_resume',JSON.stringify({t:Date.now(),S:fixture,draw:1}));
 }, fixture);
 await page.goto(url);
 const hit = selector=>page.locator(selector).first()[mobile?'tap':'click']();
 const current=()=>page.evaluate(()=>({score:S.score,st:S.streak, label:document.getElementById('streak').textContent}));
 for(let i=0;i<3;i++)await hit('[data-from=t0]');
 let got=await current();
 assert.equal(got.st.count,3);
 assert.equal(got.st.points,10);
 assert.equal(got.score,55);
 assert.equal(got.label,'STREAK 3 +10');
 await page.reload();
 assert.deepEqual(await current(),got);
 for(let i=0;i<4;i++)await hit('[data-from=t0]');
 assert.equal((await current()).st.points,80);
 await hit('#board .card.back');
 assert.equal((await current()).st.count,7);
 await hit('[data-from=w]');
 assert.equal((await current()).st.points,110);
 await hit('#undo');
 assert.equal((await current()).st.points,80);
 await hit('[data-from=w]');
 assert.equal((await current()).st.points,110);
 await hit('#board .card.back');
 await hit('[data-from=w]');
 assert.equal((await current()).st.points,140);
 // The layout offers a real non-progress move, which resets the chain.
 await hit('[data-from=t3]');
 assert.equal((await current()).st.count,0);
 // Credit cannot be earned again by pulling a previously banked card back.
 const replay=await page.evaluate(()=>{
  S.t[4]=[{s:1,r:9,up:true,id:22}];after();
  move('f0',8,'t4');
  move('t4',1,'f0');
  return S.streak;
 });
 assert.equal(replay.count,0);
 assert.equal(replay.points,140);
 // A one-card stock with a playable card does not break a streak on a draw, but recycling does.
 const recycled=await page.evaluate(()=>{
  S.stock=[]; S.waste=[{s:1,r:0,up:true,id:13}]; S.streak.count=4; after();
  stockTap();
  return S.streak;
 });
 assert.equal(recycled.count,0);
 assert.equal(recycled.points,140);

 await page.evaluate(()=>{
  S.t=[[],[],[],[],[],[],[]];S.f=[[],[],[],[]];S.waste=[];S.stock=[];after();
 });
 assert.equal(await page.locator('#endTitle').textContent(),'NO MOVES LEFT');
 assert.equal(await page.locator('#endStreak').textContent(),'Best streak: 9 • Streak points earned: 140');

 const online=await page.evaluate(fixture=>{
  const packets=[];
  Net.me='me';Net.opp={name:'Rival',id:'rival'};Net.ch={send:m=>packets.push(m)};
  Net.match={mode:'blitz',n:1,done:false,mine:null,theirs:null};
  S=fixture;show('');after();
  for(let i=0;i<3;i++)move('t0',S.t[0].length-1,'f0');
  const hud=document.getElementById('sc').textContent;
  finishOnlineDeal();
  return {hud, final:packets.find(p=>p.event==='final').payload.v};
 }, fixture);
 assert.match(online.hud,/55 PTS$/);
 assert.equal(online.final,55);
 assert.deepEqual(errors,[]);
 await page.close();
 console.log('PASS '+(mobile?'mobile':'desktop')+': tiers, reload, undo, recycling, anti-repeat, and Blitz score');
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.SOLITAIRE_CHROMIUM||undefined});
 try{await run(browser,false);await run(browser,true)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
