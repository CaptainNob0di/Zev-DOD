/* Real Playwright Smoke: minimap, City Double and chase camera. No public multiplayer. */
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const url=new URL(process.env.DCT_TEST_URL||'http://127.0.0.1:3000/dream-city/');
const baseOnly=process.env.DCT_MAP_ONLY==='1';
const wait=(p,f)=>p.waitForFunction(f,undefined,{timeout:45000});
(async ()=>{
 const browser=await chromium.launch({executablePath:process.env.DCT_CHROMIUM||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
 const page=await browser.newPage({...devices['iPhone 13']});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text());});
 await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===url.origin&&u.pathname!=='/zev-welcome.js'?r.continue():r.abort()});
 await page.addInitScript(()=>{
  const d=new Date(),day=[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
  localStorage.setItem('dct_save_v1',JSON.stringify({name:'City Test',crew:'QA',cash:1500,made:true,gfx:'low',weather:'clear',daily:{day,last:day,goals:[]}}));
  let filled=0; window.mapFillCounts=[];
  const {fillRect,clearRect}=CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.fillRect=function(...args){if(this.canvas.id==='map')filled++;return fillRect.apply(this,args)};
  CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='map'){window.mapFillCounts.push(filled);filled=0;}return clearRect.apply(this,args)};
 });
 await page.goto(url.href,{waitUntil:'commit'});
 await wait(page,()=>window.DCT&&!document.getElementById('boot'));
 await page.locator('#bStart').tap(); await page.locator('#bGo').tap();
 await wait(page,()=>DCT.myCar&&document.body.classList.contains('playing'));
 await page.evaluate(()=>{
  const lot=DCT.activeParking.lots[0];
  Object.assign(DCT.pl,{x:lot.x-15,z:lot.z+9,y:.25,vx:0,vz:0,vy:0});
  DCT.cam.init=false;DCT.cam.yaw=Math.PI/2;window.mapFillCounts=[];
 });
 await wait(page,()=>window.mapFillCounts.length>=9);
 const perf=await page.evaluate(()=>({map:DCT.minimapWork,fills:Math.round(window.mapFillCounts.slice(2,9).reduce((a,b)=>a+b,0)/7),
  drivingQuality:DCT.Q.level,draws:DCT.renderer.info.render.frame,walkers:DCT.PEDS.filter(q=>q.neighborhoodRole&&q.p.root.visible).length, cars:DCT.TRAFFIC.filter(c=>c.root.visible).length}));
 console.log('LIVE GAME MAP TEST',JSON.stringify(perf));
 assert.ok(perf.draws>0&&perf.walkers>0&&perf.cars>0);
 if(baseOnly)return;
 assert.ok(perf.map.drawn>0&&perf.map.scanned<perf.map.total*.3);
 await page.evaluate(()=>DCT.panel('challenges'));
 assert.match(await page.locator('#cMomentum').textContent(),/City Double/);
 await page.locator('#cDel').tap();
 await wait(page,()=>DCT.CH?.kind==='delivery');
 await page.evaluate(()=>{DCT.CH.have=true;Object.assign(DCT.pl,{...DCT.CH.to,y:.25,vx:0,vz:0,vy:0});});
 await wait(page,()=>DCT.SAVE.cityMomentum?.first==='delivery'&&!DCT.CH);
 console.log('OK delivery qualifies');
 const deliveryCash=await page.evaluate(()=>DCT.SAVE.cash);
 await page.evaluate(()=>DCT.startRace());
 await wait(page,()=>DCT.CH?.kind==="race"&&DCT.pl.car&&!DCT.carTransition);
 await page.evaluate(()=>{
  const ch=DCT.CH;for(const r of ch.racers)r.gone=true;
  ch.phase='go';ch.t0=performance.now()-10000;ch.i=ch.pts.length-1;
  Object.assign(DCT.myCar,{...ch.pts.at(-1),speed:0,vx:0,vz:0});
 });
 await wait(page,()=>DCT.SAVE.cityMomentum?.cooldownUntil>Date.now()&&!DCT.CH);
 const finish=await page.evaluate(()=>({cash:DCT.SAVE.cash,stored:JSON.parse(localStorage.getItem('dct_save_v1')).cityMomentum,
  toast:document.querySelector('#toast').textContent}));
 assert.ok(finish.cash>deliveryCash+250&&finish.stored.cooldownUntil>Date.now());
 assert.match(finish.toast,/CITY DOUBLE \+\$250 BONUS/);
 console.log('OK final race paid bonus');
 await page.evaluate(()=>{
  DCT.leaveCar(true);
  const c=DCT.myCar;
  DCT.pl.car=c;
  DCT.cam.init=false;
  DCT.cam.yaw=c.yaw=Math.PI/2;
  // Hold the vehicle at a location and speed in the synthetic test only.
  const x=(DCT.city.roadsX[2]+DCT.city.roadsX[3])/2,z=DCT.city.roadsZ[2]+2;
  window.qaCruise=setInterval(()=>{Object.assign(c,{x,z,speed:c.M.speed*.93,vx:0,vz:0,yaw:Math.PI/2});},12);
 });
 await wait(page,()=>DCT.camera.fov>77);
 console.log('OK chase camera widened');
 await page.emulateMedia({reducedMotion:'reduce'});
 await wait(page,()=>DCT.camera.fov<74.3);
 await page.evaluate(()=>{clearInterval(window.qaCruise);DCT.leaveCar(true);DCT.panel('menu');});
 await page.locator('#mCine').tap();
 assert.match(await page.locator('#mCine').textContent(),/OFF/);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('dct_save_v1')).cinematicDrive),false);
 assert.deepEqual(errors,[]);
 console.log('PASS City Double paid once, touches worked, driving lens eased and honors reduced motion');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
