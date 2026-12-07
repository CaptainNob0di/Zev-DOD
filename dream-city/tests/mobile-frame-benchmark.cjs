/* Local Bay Row benchmark; runs with real rendering, never with a render stub. */
const {chromium,devices}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.DCT_CHROMIUM || undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
 const page=await b.newPage({...devices['iPhone 13'],userAgent:devices['iPhone 13'].userAgent});
 const base=process.env.DCT_TEST_URL||'http://127.0.0.1:3000/dream-city/';
 const origin=new URL(base).origin;
 if (!['127.0.0.1','localhost'].includes(new URL(base).hostname)) throw Error('Use a local checkout for this benchmark');
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text().slice(0,200));});
 await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin&&u.pathname!=='/zev-welcome.js'?r.continue():r.abort();});
 await page.addInitScript(({gfx})=>{
  Math.random=(()=>{let s=112773;return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);})();
  const d=new Date(),day=[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
  localStorage.setItem('dct_save_v1',JSON.stringify({name:'Mobile Profile',crew:'QA',cash:1234,made:true,gfx,weather:'clear',daily:{day,last:day,goals:[]}}));
 },{gfx:process.env.GFX||'auto'});
 await page.goto(base,{waitUntil:'commit'});
 await page.waitForFunction(()=>window.DCT&&!document.getElementById('boot'),undefined,{timeout:90000});
 await page.evaluate(()=>{
  document.querySelector('#bStart').click(); document.querySelector('#bGo').click();
  const lot=DCT.activeParking.lots[0];
  Object.assign(DCT.pl,{x:lot.x-15,z:lot.z+9,y:.25,vx:0,vz:0,vy:0});
  DCT.cam.init=false; DCT.cam.yaw=Math.PI/2;
 });
 await page.waitForTimeout(2100);
 const sess=await page.context().newCDPSession(page);
 await sess.send('Profiler.enable');await sess.send('Profiler.start');
 let report=await page.evaluate(ms=>new Promise(done=>{
  const {renderer:R,pl,cam,Q,activeParking,PEDS,TRAFFIC}=DCT;
  const lot=activeParking.lots[0], before=R.info.render.frame;
  const frame=[],data=[]; let last=0,first=0;
  const raw=(t)=>{
   if(!first)first=t;
   if(last)frame.push(t-last);
   last=t;
   const time=t-first;
   pl.x=lot.x-15+Math.sin(time/3000)*5;pl.z=lot.z+9+Math.sin(time/5500)*3;cam.yaw=Math.PI/2+.18*Math.sin(time/4600);
   if(frame.length%30===0)data.push({calls:R.info.render.calls,triangles:R.info.render.triangles,geometry:R.info.memory.geometries,quality:Q.level,dpr:R.getPixelRatio()});
   if(time<ms)return requestAnimationFrame(raw);
   const values=frame.slice().sort((a,b)=>a-b), pct=x=>Math.round(values[Math.floor((values.length-1)*x)]||0);
   done({median:pct(.5),p95:pct(.95),worst:pct(1),stalls:frame.filter(t=>t>100).length,freezes:frame.filter(t=>t>500).length,rendered:R.info.render.frame-before,data,walkers:PEDS.filter(q=>q.neighborhoodRole&&q.p.root.visible).length,traffic:TRAFFIC.filter(q=>q.root.visible).length,parking:activeParking.visits.length,quality:Q.level});
  };
  requestAnimationFrame(raw);
 }), Number(process.env.MS)||12000);
 const {profile}=await sess.send('Profiler.stop'); if(process.env.PROFILE)fs.writeFileSync(process.env.PROFILE,JSON.stringify(profile)); console.log(JSON.stringify({report,errors:errors.slice(0,8)}));
 assert.equal(errors.length,0);
 assert.ok(report.rendered > 0 && report.walkers > 0 && report.traffic > 0, 'Route must render pedestrians and cars');
 } finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
