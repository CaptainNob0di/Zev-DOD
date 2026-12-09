/* ZEV Crime Kit: guns + gun store, police + wanted levels, booking, courthouse + judge, jail, prison, warrants, breakouts.
   One module any city-kit game can plug in (Dream City uses it). installCrime(ctx) returns hooks the game calls.
   ctx: { scene, city, camera, cam, inp, audio, chatter, SAVE, save, toast, pl, me(), wear(lookOrNull), inCar(), car(), exitCar(),
          peds(), traffic(), blocks: { arms, pd, court, prison } (city lots), names: { arms, pd, court, prison, city }, spawn(), moved(), onArrest() } */
import { THREE, makePerson, animPerson, holdItem, textTex, clamp, lerp, wrapA, Police, mergeStatic, driveCar } from './citykit.js?v=46';
import { posePerson } from './fitness.js?v=13';
import { GunInspect } from './gunshop.js?v=15';
export function installCrime(ctx) {
  const { scene, city, camera, cam, inp, audio, chatter, SAVE, save, toast } = ctx, pl = ctx.pl;
  const N = Object.assign({ arms: 'DREAM ARMS', pd: 'DREAM CITY PD', court: 'DREAM CITY COURT', prison: 'DREAM STATE PRISON', city: 'Dream City' }, ctx.names || {});
  const B_ARMS = ctx.blocks.arms, B_PD = ctx.blocks.pd, B_COURT = ctx.blocks.court, B_PRISON = ctx.blocks.prison;
  const $ = (id) => document.getElementById(id), money = (n) => '$' + Math.round(n).toLocaleString();
  const K = { hp: 100, sh: 0, dead: false, w: -1, cd: 0, reload: 0, spin: 0, service: null, goal: null, hurtT: -9 };
  let mode = 'free', T = 0, state = 'play';
  const PLACES = [];
  function cash(n, why) { SAVE.cash = Math.max(0, SAVE.cash + n); save(); if (why) toast(`${n >= 0 ? '+' : '-'}$${Math.abs(n)} ${why}`, 1400); if (ctx.paintCash) ctx.paintCash(); }
  function pay(n) { if (SAVE.cash < n) { toast('Not enough cash'); return false; } cash(-n); return true; }
  function farSidewalk(from, min = 120) { let q, n = 0; do { q = city.randomSidewalk(); n++; } while (n < 50 && Math.hypot(q.x - from.x, q.z - from.z) < min); return q; }
  const me = () => ctx.me();
  /* ---------- DOM: HUD + shop panel ---------- */
  const css = document.createElement('style'); css.textContent = `
  #ckHud{position:fixed;left:max(12px,env(safe-area-inset-left));top:calc(max(12px,env(safe-area-inset-top)) + 176px);z-index:11;width:150px;pointer-events:none;font:800 11px Poppins,sans-serif;color:#fff}
  body:not(.playing) #ckHud,body:not(.playing) #ckBar,body:not(.playing) #ckTask,body:not(.playing) #ckAct,body:not(.playing) #ckCross,body:not(.playing) #ckBig{display:none!important}
  #ckHud .bar{height:8px;border-radius:5px;background:rgba(0,0,0,.4);overflow:hidden;margin:3px 0}#ckHud .bar i{display:block;height:100%}#ckHp{background:linear-gradient(90deg,#ff4d5e,#ff8a5a)}#ckSh{background:linear-gradient(90deg,#2aa8ff,#6fe0ff)}
  #ckStars{font:22px Anton,Impact,sans-serif;letter-spacing:2px;color:#ffd60a;text-shadow:0 2px 0 #000}#ckStars i{color:rgba(255,255,255,.25);font-style:normal}#ckStars.flash{animation:ckf .5s infinite}@keyframes ckf{50%{opacity:.4}}#ckStars.arrest{color:#ff3a4a}
  #ckTask{position:fixed;left:50%;top:calc(max(10px,env(safe-area-inset-top)) + 64px);transform:translateX(-50%);z-index:11;font:800 12px Poppins,sans-serif;color:#7dff6a;background:rgba(14,10,24,.55);border-radius:10px;padding:6px 12px;display:none;white-space:nowrap;pointer-events:none}#ckTask.warn{color:#ff7a5a}
  #ckBar{position:fixed;left:50%;bottom:max(12px,calc(env(safe-area-inset-bottom) + 6px));transform:translateX(-50%);z-index:32;display:flex;gap:6px;padding:6px;border-radius:16px;background:rgba(8,6,16,.42);backdrop-filter:blur(6px);max-width:calc(100vw - 16px);overflow-x:auto;scrollbar-width:none}
  #ckBar .slot{position:relative;flex:0 0 auto}#ckBar .slot i{position:absolute;left:4px;top:2px;font:900 9px Poppins,sans-serif;font-style:normal;opacity:.65}#ckBar .slot span{font:800 8px Poppins,sans-serif;letter-spacing:.3px;margin-top:1px;max-width:52px;overflow:hidden;white-space:nowrap}#ckBar .slot em{font:700 8px Poppins,sans-serif;font-style:normal;color:#ffd60a}#ckBar .slot.off{opacity:.4}#ckBar .slot.on{background:rgba(255,214,10,.18)}
  #ckBar .slot{width:58px;height:54px;border-radius:10px;background:rgba(14,10,24,.5);border:1px solid rgba(255,255,255,.18);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font:800 9px Poppins,sans-serif;cursor:pointer}#ckBar .slot.on{box-shadow:0 0 0 2px #ffd60a inset}#ckBar .slot b{font-size:18px;line-height:1}
  #ckCross{position:fixed;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;z-index:11;pointer-events:none;display:none}#ckCross:before,#ckCross:after{content:"";position:absolute;background:#fff;box-shadow:0 0 3px #000}#ckCross:before{left:10px;top:0;width:2px;height:22px}#ckCross:after{top:10px;left:0;height:2px;width:22px}body.armed #ckCross{display:block}#ckCross{width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid rgba(255,255,255,.8);border-radius:50%;box-shadow:0 0 4px #000,inset 0 0 3px #000;transition:transform .08s,border-color .08s}#ckCross:before{left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#ff3b30}#ckCross:after{display:none}body.ads #ckCross{width:22px;height:22px;margin:-11px 0 0 -11px}#ckCross.onT{border-color:#ff3b30;box-shadow:0 0 8px #ff3b30,inset 0 0 3px #000}#ckLock{position:fixed;width:48px;height:48px;margin:-24px 0 0 -24px;pointer-events:none;z-index:11;display:none}#ckLock i{position:absolute;inset:0;border:2px solid #ff3b30;border-radius:4px;transform:rotate(45deg) scale(.6);box-shadow:0 0 6px #ff3b30}#ckLock b{position:absolute;left:2px;right:2px;top:52px;height:5px;background:rgba(0,0,0,.55);border-radius:3px;overflow:hidden}#ckLock u{display:block;height:100%;background:#ff3b30;width:100%}.ckPop{position:fixed;z-index:12;pointer-events:none;font:900 15px Impact,Anton,sans-serif;color:#fff;text-shadow:0 0 3px #000,0 1px 2px #000;animation:ckPop .75s ease-out forwards}.ckPop.hd{color:#ffd60a;font-size:19px}@keyframes ckPop{to{transform:translateY(-44px);opacity:0}}body.hitm #ckCross{border-color:#ff3b30;transform:scale(1.35)}
  #holeFx{position:fixed;inset:0;z-index:9;pointer-events:none;opacity:0;transition:opacity .8s;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 22%,rgba(0,0,0,.82) 70%,rgba(0,0,0,.95));display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:96px;color:#ff5a5a;font:900 22px Anton,Impact,sans-serif;letter-spacing:2px;text-shadow:0 2px 8px #000}#holeFx.on{opacity:1}#holeFx small{font:600 12px system-ui;color:#ddd;letter-spacing:0}
  #ckAct{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:calc(52% + 14px);transform:none;max-width:44vw;overflow:hidden;text-overflow:ellipsis;z-index:12;font:16px Anton,Impact,sans-serif;letter-spacing:1px;color:#120a1c;background:#ffd60a;border:3px solid #000;border-radius:12px;padding:8px 14px;display:none;white-space:nowrap;cursor:pointer;user-select:none}
  #ckBig{position:fixed;left:0;right:0;top:36%;text-align:center;z-index:13;font:clamp(60px,14vw,120px) Anton,Impact,sans-serif;color:#ff3a4a;text-shadow:0 6px 0 #000;letter-spacing:4px;opacity:0;transition:opacity .2s;pointer-events:none}#ckBig.on{opacity:1}
  #ckHurt{position:fixed;inset:0;z-index:10;pointer-events:none;background:radial-gradient(ellipse at center,transparent 50%,rgba(255,0,30,.6));opacity:0}
  #ckShop{position:fixed;inset:0;z-index:46;display:none;align-items:center;justify-content:center;background:rgba(10,5,18,.72);padding:14px}#ckShop.on{display:flex}
  #ckShop.court{align-items:flex-end;background:linear-gradient(rgba(10,5,18,0) 25%,rgba(10,5,18,.6))}#ckShop.court .sbox{max-height:50vh;padding:12px 14px;border-radius:18px 18px 12px 12px}#ckShop.court h2{font-size:26px}
  body.incourt .hud,body.incourt #ckBar,body.incourt #ckAct,body.incourt #ckTask,body.incourt #ckHud,body.incourt .ck-stick,body.incourt .tbtn,body.incourt #gpsBar,body.incourt #chHud{opacity:0!important;pointer-events:none}
  #ckShop .sbox{width:min(560px,100%);max-height:100%;overflow:auto;background:#160c26;border:3px solid #ffd60a;border-radius:18px;padding:16px;color:#fff;font-family:Poppins,sans-serif}
  #ckShop h2{font:32px Anton,Impact,sans-serif;color:#ffd60a;margin:0;letter-spacing:1px}#ckShop .hi{margin:4px 0 8px;font-size:13px;opacity:.9}#ckShop .cash{float:right;font:22px Anton,Impact;color:#7dff6a}
  #ckShop .sr{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:12px;background:rgba(255,255,255,.06);margin:6px 0}#ckShop .sr>div{flex:1}#ckShop .sr b{display:block;font:800 14px Poppins}#ckShop .sr small{opacity:.75;font-size:11px}
  #ckShop .sr button{min-width:80px;padding:8px 10px;border-radius:10px;border:2px solid #000;background:#ffd60a;color:#120a1c;font:800 12px Poppins;cursor:pointer}#ckShop .sr button:disabled{opacity:.45}
  #ckShop h4{font:16px Anton,Impact;letter-spacing:1px;color:#22e6ff;margin:12px 0 4px}#ckShop .done{display:block;width:100%;margin-top:10px;padding:12px;border-radius:14px;border:3px solid #000;background:#ffd60a;font:20px Anton,Impact;cursor:pointer}
  .charges{text-align:left;font-size:13px;margin:4px 0 8px;padding-left:18px}.charges b{color:#ffd60a}.warn{color:#ff5a5a;font-weight:800}.dim{opacity:.7}
  @media (max-height:500px){#ckHud{left:calc(max(12px,env(safe-area-inset-left)) + 150px);top:max(12px,env(safe-area-inset-top));width:130px}body:has(#gpsBar.on) #ckHud{top:calc(max(12px,env(safe-area-inset-top)) + 58px)}#ckStars{font-size:18px}}
  body.custody #ckBar,body.unarmed .ck-stick.fire,body.custody .ck-stick.fire{display:none!important}`;
  document.head.appendChild(css);
  const hud = document.createElement('div'); hud.innerHTML = `<div id="ckHud"><div>♥ <span id="ckHpN">100</span></div><div class="bar"><i id="ckHp" style="width:100%"></i></div><div class="bar"><i id="ckSh" style="width:0%"></i></div><div id="ckStars"></div></div>
   <div id="ckTask"></div><div id="ckBar"></div><div id="ckCross"></div><div id="ckAct"></div><div id="holeFx"><b></b><small>Solitary. No yard, no jobs, no visitors.</small></div><div id="ckBig"></div><div id="ckHurt"></div>
   <div id="ckShop"><div class="sbox"><span class="cash" id="ckCash"></span><h2 id="ckTitle"></h2><p class="hi" id="ckHi"></p><div id="ckRows"></div><button class="done" id="ckDone">DONE</button></div></div>`;
  document.body.appendChild(hud);
  const big = (t) => { $('ckBig').textContent = t; $('ckBig').classList.add('on'); setTimeout(() => $('ckBig').classList.remove('on'), 2200); };
  /* ---------- guns (sold at the gun store) ---------- */
  const WEAPONS = [
    { id: 'pistol', gun: 1, icon: '🔫', name: '9mm Pistol', desc: 'Light, accurate, 15 rounds.', price: 300, ammoP: 30, dmg: 26, rate: 0.2, mag: 15, reserve: 90, spread: 0.01, range: 80, col: '#ffe08a' },
    { id: 'revolver', gun: 1, icon: '🤠', name: 'Heavy Revolver', desc: 'Six shots that hit like a truck.', price: 650, ammoP: 40, dmg: 65, rate: 0.55, mag: 6, reserve: 36, spread: 0.006, range: 90, col: '#ffd36a' },
    { id: 'smg', gun: 1, icon: '💨', name: 'Compact SMG', desc: 'Full-auto, sprays fast.', price: 900, ammoP: 50, dmg: 13, rate: 0.065, mag: 30, reserve: 180, spread: 0.035, range: 60, col: '#ffe08a', auto: true },
    { id: 'shotgun', gun: 1, icon: '💥', name: 'Pump Shotgun', desc: '8 pellets a blast. Point blank king.', price: 1100, ammoP: 50, dmg: 15, pellets: 8, rate: 0.85, mag: 6, reserve: 36, spread: 0.09, range: 32, col: '#ffb85a' },
    { id: 'rifle', gun: 1, icon: '🎖️', name: 'Assault Rifle', desc: 'Full-auto, steady, long range.', price: 1800, ammoP: 70, dmg: 21, rate: 0.1, mag: 30, reserve: 180, spread: 0.016, range: 110, col: '#ffe08a', auto: true },
    { id: 'sniper', gun: 1, icon: '🎯', name: 'Sniper Rifle', desc: 'Scope zoom, one-shot most bots.', price: 2500, ammoP: 80, dmg: 160, rate: 1.3, mag: 5, reserve: 25, spread: 0.001, range: 220, col: '#fff2b0', zoom: true },
    { id: 'minigun', gun: 1, icon: '🌀', name: 'Minigun', desc: 'Spins up, then shreds. 200 rounds.', price: 6000, ammoP: 200, dmg: 12, rate: 0.045, mag: 200, reserve: 400, spread: 0.05, range: 70, col: '#ffd36a', auto: true, spin: true },
    { id: 'glauncher', gun: 1, icon: '🥚', name: 'Grenade Launcher', desc: 'Lobs bouncing grenades. Boom.', price: 4000, ammoP: 120, dmg: 130, rate: 0.9, mag: 6, reserve: 18, spread: 0, range: 60, col: '#7dff6a', explosive: 'lob' },
    { id: 'rpg', gun: 1, icon: '🚀', name: 'Rocket Launcher', desc: 'One rocket, one huge explosion.', price: 7500, ammoP: 250, dmg: 240, rate: 1.6, mag: 1, reserve: 8, spread: 0, range: 120, col: '#ff7a3a', explosive: 'rocket' },
    { id: 'paint', gun: 1, icon: '🎨', name: 'Paintball Gun', desc: 'Full-auto paint. Splats everything. Pure fun.', price: 150, ammoP: 15, dmg: 5, rate: 0.11, mag: 40, reserve: 200, spread: 0.02, range: 60, col: '#ff4fd8', auto: true, paint: true },
  ];
  SAVE.guns2 = SAVE.guns2 || {}; SAVE.pending = SAVE.pending || [];
  const ownedG = (i) => !!SAVE.guns2[WEAPONS[i].id];
  const AMMO = {}; WEAPONS.forEach((w) => (AMMO[w.id] = Object.assign({ mag: w.mag, res: w.reserve }, (SAVE.ammo2 || {})[w.id] || {})));
  const loadout = () => WEAPONS.map((w, i) => i).filter(ownedG);
  const ARMOR_PRICE = 250;
  const CAPACITY = [
    { ammo: 100, armor: 100 },
    { ammo: 125, armor: 125, ammoPrice: 600, armorPrice: 750 },
    { ammo: 150, armor: 150, ammoPrice: 1200, armorPrice: 1500 },
    { ammo: 200, armor: 200, ammoPrice: 2400, armorPrice: 3000 },
  ];
  const capacityTier = (kind) => clamp(Math.floor(Number(SAVE.supplyCapacity?.[kind]) || 0), 0, CAPACITY.length - 1);
  const armorLimit = () => CAPACITY[capacityTier('armor')].armor;
  const reserveLimit = (w) => Math.ceil(w.reserve * CAPACITY[capacityTier('ammo')].ammo / 100);
  function refillAmmo(w) {
    AMMO[w.id] = { mag: w.mag, res: Math.max(AMMO[w.id].res, reserveLimit(w)) };
    SAVE.ammo2 = AMMO;
  }
  function refillOwnedAmmo() {
    for (const i of loadout()) refillAmmo(WEAPONS[i]);
  }
  function capacityOffer(kind) {
    const tier = capacityTier(kind), current = CAPACITY[tier], next = CAPACITY[tier + 1];
    const ammo = kind === 'ammo', label = ammo ? 'Ammo reserve capacity' : 'Armor capacity', unit = ammo ? '% of base' : ' points';
    return { id: 'capacity:' + kind, label, icon: ammo ? '🎒' : '🛡️',
      detail: `Tier ${tier + 1}/${CAPACITY.length} · ${current[kind]}${unit}${next ? ` → ${next[kind]}${unit}` : ''}`,
      price: next?.[kind + 'Price'], full: !next };
  }
  function supplyOffers() {
    return [
      { id: 'armor', label: 'Body armor refill', icon: '🛡️', detail: `${Math.ceil(K.sh)} / ${armorLimit()} armor`, price: ARMOR_PRICE, full: K.sh >= armorLimit() },
      ...loadout().map((i) => {
        const w = WEAPONS[i], a = AMMO[w.id], limit = reserveLimit(w);
        return { id: 'ammo:' + i, label: w.name + ' ammo', icon: w.icon, price: w.ammoP,
          detail: `${a.mag} / ${w.mag} loaded · ${a.res} / ${limit} reserve`, full: a.mag >= w.mag && a.res >= limit };
      }),
      capacityOffer('ammo'), capacityOffer('armor'),
    ];
  }
  function buySupply(id) {
    if (K.dead || mode !== 'free' || police.stun > 0) return;
    const offer = supplyOffers().find((item) => item.id === id);
    if (!offer || offer.full) return;
    if (SAVE.cash < offer.price) { toast('Not enough cash'); return; }
    if (id === 'armor') K.sh = armorLimit();
    else if (id.startsWith('ammo:')) refillAmmo(WEAPONS[Number(id.slice(5))]);
    else {
      const kind = id.slice(9);
      SAVE.supplyCapacity = { ...SAVE.supplyCapacity, [kind]: capacityTier(kind) + 1 };
    }
    cash(-offer.price);
    buildBar();
    toast(`${offer.label} ${id.startsWith('capacity:') ? 'upgraded' : 'refilled'}`);
  }
  function muzzle() { const v = new THREE.Vector3(); const h = me().held; if (h) { h.updateWorldMatrix(true, false); v.set(0, 0.04, (h.userData.len || 0.3) + 0.02); h.localToWorld(v); } else v.set(pl.x, 1.4, pl.z); return v; }
  function holdGun() { const m = me(); if (m.held) { m.held.parent && m.held.parent.remove(m.held); m.held = null; } if (K.w >= 0 && mode === 'free') { const gn = makeGun(WEAPONS[K.w].id); gn.scale.setScalar(2.1); gn.rotation.x = Math.PI / 2; gn.position.set(0, -0.06, 0); m.aimArm = 0; m.arms[0].hand.add(gn); m.held = gn; } const armed = K.w >= 0 && mode === 'free'; document.body.classList.toggle('armed', armed); document.body.classList.toggle('unarmed', !armed); inp.fireStick = armed; }
  function pickWeapon(i) { if (i >= 0 && !ownedG(i)) { toast(`Buy it at ${N.arms}`); return; } K.w = i; K.reload = 0; K.spin = 0; holdGun(); buildBar(); }
  function cycle(dir) { const L = [-1, ...loadout()], k = L.indexOf(K.w); pickWeapon(L[(k + dir + L.length) % L.length]); }
  /* item bar along the bottom: 1 = fists, then every gun you own (with ammo), then extras the game adds (first aid, ...) */
  const extras = () => (ctx.barExtra ? ctx.barExtra() : []);
  let barSig = '';
  const sigOf = () => K.w + '|' + loadout().map((i) => i + ':' + AMMO[WEAPONS[i].id].mag + '/' + AMMO[WEAPONS[i].id].res).join(',') + '|' + extras().map((x) => x.icon + x.n + (x.off ? 0 : 1)).join(',');
  function buildBar() { const L = loadout(), X = extras(); barSig = sigOf(); let n = 1;
    const slot = (attr, on, icon, name, sub, off) => `<div class="slot ${on ? 'on' : ''} ${off ? 'off' : ''}" ${attr}><i>${n++ % 10}</i><b>${icon}</b><span>${name}</span>${sub ? `<em>${sub}</em>` : ''}</div>`;
    $('ckBar').innerHTML = slot('data-w="-1"', K.w < 0, '✊', 'FISTS') + L.map((i) => { const w = WEAPONS[i], A = AMMO[w.id]; return slot(`data-w="${i}"`, i === K.w, w.icon, w.name.split(' ').pop().toUpperCase(), `${A.mag}/${A.res}`); }).join('') + X.map((x, k) => slot(`data-x="${k}"`, false, x.icon, x.name, x.n !== undefined ? '×' + x.n : '', x.off)).join('');
    $('ckBar').querySelectorAll('.slot').forEach((s) => { const f = (e) => { e.preventDefault(); e.stopPropagation(); if (s.dataset.x !== undefined) { const x = extras()[+s.dataset.x]; if (x && !x.off) { x.use(); buildBar(); } } else pickWeapon(+s.dataset.w); }; s.addEventListener('touchstart', f, { passive: false }); s.addEventListener('click', f); }); }
  function useSlot(n) { const L = loadout(), X = extras(); if (n === 1) return pickWeapon(-1); if (n - 2 < L.length) return pickWeapon(L[n - 2]); const x = X[n - 2 - L.length]; if (x && !x.off) { x.use(); buildBar(); } }
  const ray = new THREE.Raycaster();
  /* ---------- gunfight feel: lock-on marker, aim assist, recoil, spread bloom, headshots, damage pops ---------- */
  K.bloom = 0; K.rec = 0;
  const lockEl = document.createElement('div'); lockEl.id = 'ckLock'; lockEl.innerHTML = '<i></i><b><u></u></b>'; document.body.appendChild(lockEl);
  let LOCK = null; const _lv = new THREE.Vector3(), _lf = new THREE.Vector3();
  const hostiles = () => [...(ctx.targets ? ctx.targets() : []), ...police.officers.filter((o) => police.stars > 0 || (o.hp ?? 60) < 60)];
  const adsNow = () => !!((inp.btn && inp.btn.aim) || (inp.fs && inp.fs.m > 0.05));
  function findLock() {
    camera.getWorldDirection(_lf); let best = null, ba = 9; const maxA = inp.touch ? 0.3 : 0.16;
    for (const t of hostiles()) { if (t.down > 0) continue; _lv.set(t.x - camera.position.x, 1.3 - camera.position.y, t.z - camera.position.z); const d = _lv.length(); if (d > 60 || d < 2) continue; _lv.divideScalar(d); const a = Math.acos(Math.min(1, _lv.dot(_lf))); if (a < maxA && a < ba && !city.blocked(pl.x, pl.z, t.x, t.z, 1.4)) { ba = a; best = t; } }
    return best ? { t: best, a: ba } : null;
  }
  function popDmg(p, n, head) {
    const v = p.clone().project(camera); if (v.z > 1) return; const e = document.createElement('div'); e.className = 'ckPop' + (head ? ' hd' : ''); e.textContent = (head ? 'HEAD ' : '') + n;
    e.style.left = (v.x * 0.5 + 0.5) * innerWidth - 14 + 'px'; e.style.top = (-v.y * 0.5 + 0.5) * innerHeight - 10 + 'px'; document.body.appendChild(e); setTimeout(() => e.remove(), 800);
  }
  function gunFeel(dt, armedNow) {
    K.bloom = Math.max(0, K.bloom - dt * 0.1);
    if (K.rec > 0 && ctx.cam) { const r = Math.min(K.rec, dt * 0.6); ctx.cam.pitch += r; K.rec -= r; }
    const L = armedNow ? findLock() : null; LOCK = L ? L.t : null;
    const cross = $('ckCross'); const w = K.w >= 0 ? WEAPONS[K.w] : null;
    if (cross && w) { const mv = inp.move(), sp = (w.spread * (Math.hypot(mv.x, mv.y) > 0.2 ? 1.6 : 1) * (adsNow() ? 0.6 : 1) + K.bloom) * (w.pellets ? 1.4 : 1), sz = clamp(26 + sp * 520, 26, 92); cross.style.width = cross.style.height = sz + 'px'; cross.style.margin = -sz / 2 + 'px 0 0 ' + -sz / 2 + 'px'; cross.classList.toggle('onT', !!(L && L.a < 0.05)); }
    if (L) {
      const t = L.t, v = new THREE.Vector3(t.x, 1.25, t.z).project(camera); lockEl.style.display = v.z < 1 ? 'block' : 'none'; lockEl.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; lockEl.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px';
      lockEl.querySelector('u').style.width = clamp(((t.hp ?? 60) / (t.maxhp || (police.officers.includes(t) ? 60 : 60))) * 100, 4, 100) + '%';
      // gentle magnetism toward the target while aiming or firing (stronger on touch)
      if (ctx.cam && adsNow() && w && !w.zoom) {
        const dx = t.x - camera.position.x, dz = t.z - camera.position.z, hd = Math.hypot(dx, dz) || 1, wantYaw = Math.atan2(dx, dz), wantPitch = Math.atan2(-(1.25 - camera.position.y), hd) + 0.13, k = Math.min(1, dt * (inp.touch ? 5 : 2.6));
        ctx.cam.yaw += wrapA(wantYaw - ctx.cam.yaw) * k * 0.55; ctx.cam.pitch += (wantPitch - ctx.cam.pitch) * k * 0.45;
      }
    } else lockEl.style.display = 'none';
  }
  const kickFor = (w) => (w.pellets ? 0.07 : w.id === 'sniper' ? 0.09 : w.id === 'revolver' ? 0.055 : w.auto ? 0.011 : 0.02);
  function rayS(o, d, c, r) { const oc = new THREE.Vector3().subVectors(o, c), b = oc.dot(d), cc = oc.lengthSq() - r * r, h = b * b - cc; if (h < 0) return null; const t = -b - Math.sqrt(h); return t > 0 ? t : null; }
  const FX = [];
  function burst(p, col, n = 10, sz = 0.12) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(sz, 6, 4), new THREE.MeshBasicMaterial({ color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(p); const v = new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8); scene.add(m); FX.push({ m, t: 0.5, life: 0.5, v }); } }
  function tracer(a, b, col, w = 0.022, life = 0.05) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(w, w, L, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); scene.add(m); FX.push({ m, t: life, life }); }
  const GUNSND = { pistol: [420, 60, 0.12, 0.1, 'square'], revolver: [260, 40, 0.25, 0.14, 'square'], smg: [520, 80, 0.07, 0.07, 'square'], shotgun: [180, 30, 0.35, 0.16, 'sawtooth'], rifle: [380, 60, 0.1, 0.1, 'square'], sniper: [220, 30, 0.45, 0.16, 'sawtooth'], minigun: [600, 120, 0.05, 0.06, 'square'], glauncher: [200, 90, 0.2, 0.1, 'triangle'], rpg: [140, 60, 0.4, 0.12, 'sawtooth'], paint: [900, 500, 0.06, 0.05, 'sine'] };
  function sound(id) { const s = GUNSND[id]; if (s) { audio.blip(s[0], s[1], s[2], s[4], s[3]); audio.blip(s[0] * 0.5, 40, s[2] * 0.8, 'sawtooth', s[3] * 0.8); } }
  function fire() {
    if (mode !== 'free' || K.w < 0 || ctx.inCar()) return; const w = WEAPONS[K.w], A = AMMO[w.id]; if (K.cd > 0 || K.reload > 0) return;
    if (A.mag <= 0) { reload(); return; }
    A.mag--; K.cd = w.rate * (w.spin ? 1 + 3 * (1 - K.spin) : 1);
    const mv = inp.move(), ads = adsNow(), sp = w.spread * (Math.hypot(mv.x, mv.y) > 0.2 ? 1.6 : 1) * (w.spin ? 2 - K.spin : 1) * (ads ? 0.6 : 1) + K.bloom * (ads ? 0.5 : 1);
    { const kk = kickFor(w) * (ads ? 0.7 : 1); if (ctx.cam) { ctx.cam.pitch -= kk; ctx.cam.yaw += (Math.random() - 0.5) * kk * 0.8; K.rec += kk * 0.75; } K.bloom = Math.min(0.06, K.bloom + (w.auto ? 0.005 : 0.011)); }
    if (w.explosive) launch(w); else for (let k = 0; k < (w.pellets || 1); k++) shootRay(w, sp);
    const mz = muzzle(); burst(mz, '#ffd36a', 3, 0.07); flashLight(mz); sound(w.id);
    if (police.officers.some((o) => !(o.down > 0) && Math.hypot(o.x - pl.x, o.z - pl.z) < 35 && !city.blocked(o.x, o.z, pl.x, pl.z))) crime(1, 'Shots fired near a cop', 'shots');
    for (const q of ctx.peds()) if (!(q.down > 0) && !(ctx.pedAttacked && q.fight > 0) && Math.hypot(q.x - pl.x, q.z - pl.z) < 25) { q.flee = 4; const a = Math.random() * 6.28; q.tx = q.x + Math.cos(a) * 25; q.tz = q.z + Math.sin(a) * 25; }
  }
  function shootRay(w, sp) {
    ray.setFromCamera(new THREE.Vector2((Math.random() - 0.5) * sp * 2, (Math.random() - 0.5) * sp * 2), camera);
    const o = ray.ray.origin; let d = ray.ray.direction.clone(), bt = w.range, hit = null, head = false;
    const all = [...ctx.peds(), ...police.officers, ...(ctx.targets ? ctx.targets() : [])];
    const scan = () => { for (const t of all) { if (t.down > 0) continue; const c = new THREE.Vector3(t.x, 1.2, t.z), r = inp.touch ? 0.75 : 0.5; let tt = rayS(o, d, c, r), hd = false; const th = rayS(o, d, new THREE.Vector3(t.x, 1.64, t.z), 0.2); if (th !== null && (tt === null || th <= tt + 0.3)) { tt = th; hd = true; } if (tt !== null && tt < bt) { bt = tt; hit = t; head = hd; } } };
    scan();
    // aim assist: shots that were close to a locked-on target get bent onto it (phones most of all)
    if (!hit && LOCK && LOCK.down !== 1 && Math.random() < (inp.touch ? 0.7 : 0.35)) { const tg = new THREE.Vector3(LOCK.x + (Math.random() - 0.5) * 0.5, 1.15 + Math.random() * 0.4, LOCK.z + (Math.random() - 0.5) * 0.5); const d2 = tg.sub(o).normalize(), ang = Math.acos(Math.min(1, d2.dot(d))); if (ang < (inp.touch ? 0.2 : 0.1)) { d = d2; scan(); } }
    const end = o.clone().addScaledVector(d, bt);
    if (hit && city.blocked(pl.x, pl.z, hit.x, hit.z, 1.4)) { hit = null; }
    { const m0 = muzzle(); tracer(m0, end, w.col); if (ctx.onShot) ctx.onShot(m0, end, w.col); } burst(end, w.paint ? ['#ff4fd8', '#22e6ff', '#ffd60a', '#7dff6a'][Math.floor(Math.random() * 4)] : '#bbbbbb', w.paint ? 8 : 3, 0.06); if (w.paint) splat(end);
    if (!hit) return;
    const dmg = head ? w.dmg * 2 : w.dmg; popDmg(end, Math.round(dmg), head);
    document.body.classList.add('hitm'); clearTimeout(shootRay._t); shootRay._t = setTimeout(() => document.body.classList.remove('hitm'), 140);
    if (hit.gangHit) { hit.gangHit(dmg); return; }
    hit.hp = (hit.hp ?? (police.officers.includes(hit) ? 60 : 30)) - dmg;
    if (police.officers.includes(hit)) { if (hit.hp <= 0) { police.knock(hit); if (!w.paint) ctx.onNpcLoot?.(hit, 'officer'); hit.hp = 60; crime(2, 'Took down an officer', 'cop' + Math.random()); } else crime(2, 'Shot at an officer', 'shotcop'); }
    else {
      const defends = ctx.pedAttacked?.(hit);
      if (hit.hp <= 0) { knockPed(hit); if (!w.paint) ctx.onNpcLoot?.(hit, 'street'); hit.hp = 30; crime(2, 'Took someone down', 'ped' + Math.random()); }
      else { crime(1, 'Shot at a civilian', 'civ'); if (defends) counterPed(hit); else hit.flee = 4; }
    }
  }
  function reload() { const w = WEAPONS[K.w], A = AMMO[w.id]; if (K.reload > 0 || A.mag === w.mag || A.res <= 0) return; K.reload = 1.1; audio.blip(300, 500, 0.2, 'triangle', 0.05); }
  function knockPed(q) { if (q.down > 0) return; q.fight = q.wind = q.swingT = 0; q.down = 10; q.p.root.rotation.x = -Math.PI / 2; q.p.root.position.y = 0.45; if (chatter) chatter.bubble(q.p, 'Ow!', 1.2); }
  function hurtMe(dmg) { if (K.dead) return; K.hurtT = T; const s = Math.min(K.sh, dmg); K.sh -= s; K.hp -= dmg - s; if (K.hp <= 0) { K.hp = 0; K.dead = true; down(); } }
  function down() {
    if (mode === 'jail' || mode === 'prison') { if (SAVE.custody) SAVE.custody.left += 15; for (const m of [...JUSTICE.inmates, ...(JUSTICE.jInmates || [])]) { m.fight = 0; m.hostile = false; } toast('Knocked out. Woke up in your cell. Infirmary +0:15', 2400); setTimeout(() => { const c = mode === 'jail' ? myJCell() : myPCell(); pl.x = c.cx; pl.z = c.cz + 0.5; K.hp = 100; K.dead = false; }, 2000); return; }
    if (ctx.onDowned && mode === 'free') { big('DOWN'); if (ctx.inCar()) ctx.exitCar(); police.clear(); ctx.onDowned(); return; }   // lie there until the EMTs come (or go to the hospital)
    big('KNOCKED OUT'); if (ctx.inCar()) ctx.exitCar(); const bill = Math.min(SAVE.cash, 150); cash(-bill); police.clear();
    setTimeout(() => { const s = ctx.spawn(); pl.x = s.x; pl.z = s.z; K.hp = 100; K.sh = 0; K.dead = false; toast(`Hospital bill ${money(bill)}`, 2200); if (ctx.moved) ctx.moved(); }, 2400);
  }
  /* ---------- police ---------- */
  const police = new Police(scene, city, { label: N.pd.split(' ')[0] === 'DREAM' ? 'POLICE' : 'POLICE', foot: ctx.copFoot ?? 8, cars: ctx.copCars ?? 4, onCrime: (n, why) => { toast(`${'★'.repeat(n)}  ${why}`, 1600); audio.blip(520, 380, 0.25, 'square', 0.06); } });
  const crimeCD = {};
  // ctx.immune(): a player the law leaves alone unless they kill a cop. Everyone else plays by the normal rules.
  const COP_KILL = /^(took down|blew up|ran down) an officer/i, immune = () => !!(ctx.immune && ctx.immune());
  { const real = police.crime.bind(police); police.crime = (n, why) => { if (immune() && !COP_KILL.test(why) && !/warrant|prison ?break|jailbreak/i.test(why)) return; real(n, why); }; }
  function forgive() { report = null; if (STOP) endStop(null); if (SAVE.pending.some((c) => COP_KILL.test(c.why))) return; SAVE.pending = []; SAVE.warrant = null; SAVE.court = null; SAVE.missedCourt = 0; SAVE.tickets = []; if (mode === 'free') police.clear(); save(); }
  // small stuff (a punch, a fender-bender, bumping a pedestrian) only counts if a cop actually SEES it; a bystander calls it in now and then.
  // Serious stuff (hurting officers, explosions, stealing a cop car) always counts.
  let report = null, lastNoWit = -99;
  function copSees(x, z, r = 38) { return police.officers.some((o) => !(o.down > 0) && Math.hypot(o.x - x, o.z - z) < r && !city.blocked(o.x, o.z, x, z)) || police.cars.some((c) => Math.hypot(c.x - x, c.z - z) < r * 1.3 && !city.blocked(c.x, c.z, x, z)); }
  function crime(n, why, key) { if (mode !== 'free' || (immune() && !COP_KILL.test(why))) return; if (crimeCD[key] > T) return; crimeCD[key] = T + 2;
    if (n < 2 && ctx.inCar() && !police.stars && !STOP && copSees(pl.x, pl.z, 45) && !(ctx.noStops && ctx.noStops())) { startStop(why, n); return; }
    if (n < 2 && !copSees(pl.x, pl.z)) {
      if (!report && Math.random() < 0.15) report = { why, t: T + 10 };   // a witness might phone it in a little later
      else if (T - lastNoWit > 20) { lastNoWit = T; toast('No cops saw that', 1200); }
      return; }
    police.crime(n, why); addCharge(why, n); }
  function witnessedCrime(n, why, key, x, z) {
    if (mode !== 'free' || immune() || crimeCD[key] > T || !copSees(x, z, 26)) return false;
    crimeCD[key] = T + 8;
    police.crime(n, why);
    addCharge(why, n);
    return true;
  }
  function reportTick() { if (!report || T < report.t) return; const r = report; report = null; if (mode !== 'free' || police.stars) return; police.crime(1, 'Witness reported: ' + r.why); addCharge(r.why, 1); toast('📞 A witness called the cops on you', 2200); }
  function makeGun(id) {
    const g = new THREE.Group(), black = new THREE.MeshStandardMaterial({ color: '#1b1c20', roughness: 0.4, metalness: 0.7 }), steel = new THREE.MeshStandardMaterial({ color: '#8a8f98', roughness: 0.3, metalness: 0.9 }), wood = new THREE.MeshStandardMaterial({ color: '#7a4a24', roughness: 0.7 }), olive = new THREE.MeshStandardMaterial({ color: '#4a5a3a', roughness: 0.6 });
    const B = (w, h, d, m, x, y, z, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx; g.add(b); return b; };
    const C = (r, l, m, x, y, z) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 10), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); g.add(c); return c; };
    if (id === 'pistol') { B(0.05, 0.07, 0.24, black, 0, 0.03, 0.08); B(0.045, 0.12, 0.06, black, 0, -0.05, 0, -0.2); }
    else if (id === 'revolver') { C(0.02, 0.2, steel, 0, 0.04, 0.15); C(0.045, 0.06, steel, 0, 0.03, 0.04); B(0.045, 0.12, 0.06, wood, 0, -0.05, -0.02, -0.3); }
    else if (id === 'smg') { B(0.06, 0.09, 0.34, black, 0, 0.03, 0.1); B(0.04, 0.16, 0.05, black, 0, -0.08, 0.12); B(0.045, 0.1, 0.05, black, 0, -0.04, -0.02, -0.2); C(0.015, 0.1, steel, 0, 0.04, 0.3); }
    else if (id === 'shotgun') { C(0.022, 0.7, steel, 0, 0.05, 0.28); C(0.03, 0.22, wood, 0, 0.0, 0.32); B(0.05, 0.09, 0.26, wood, 0, 0.0, -0.12, 0.15); }
    else if (id === 'rifle') { B(0.06, 0.1, 0.5, olive, 0, 0.03, 0.12); C(0.016, 0.24, black, 0, 0.04, 0.48); B(0.045, 0.16, 0.06, black, 0, -0.09, 0.16, 0.2); B(0.05, 0.1, 0.22, olive, 0, 0.0, -0.22); B(0.03, 0.05, 0.18, black, 0, 0.11, 0.12); }
    else if (id === 'sniper') { B(0.05, 0.08, 0.6, black, 0, 0.03, 0.1); C(0.014, 0.4, black, 0, 0.04, 0.6); C(0.03, 0.26, black, 0, 0.12, 0.1); B(0.05, 0.1, 0.26, black, 0, 0.0, -0.3); }
    else if (id === 'minigun') { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; C(0.014, 0.6, steel, Math.cos(a) * 0.05, 0.04 + Math.sin(a) * 0.05, 0.35); } C(0.08, 0.25, black, 0, 0.04, 0.0); B(0.05, 0.12, 0.08, black, 0, 0.12, 0.0); }
    else if (id === 'glauncher') { C(0.055, 0.42, olive, 0, 0.05, 0.18); C(0.07, 0.14, black, 0, 0.05, -0.02); B(0.045, 0.13, 0.06, black, 0, -0.06, 0.0, -0.2); }
    else if (id === 'rpg') { C(0.06, 1.0, olive, 0, 0.08, 0.15); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 10), new THREE.MeshStandardMaterial({ color: '#7a7a6a' })); cone.rotation.x = Math.PI / 2; cone.position.set(0, 0.08, 0.75); g.add(cone); B(0.04, 0.12, 0.05, black, 0, -0.03, 0.05); }
    else if (id === 'paint') { B(0.06, 0.1, 0.32, new THREE.MeshStandardMaterial({ color: '#ff4fd8', roughness: 0.4 }), 0, 0.03, 0.1); const hop = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: '#22e6ff', transparent: true, opacity: 0.8 })); hop.position.set(0, 0.15, 0.05); g.add(hop); B(0.04, 0.12, 0.05, black, 0, -0.07, 0.0, -0.2); C(0.018, 0.22, black, 0, 0.04, 0.34); }
    g.userData.len = new THREE.Box3().setFromObject(g).max.z; g.rotation.x = -Math.PI / 2; g.position.y = -0.04; g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
  }
  const PROJ = [];
  function launch(w) {
    const mz = muzzle(), f = new THREE.Vector3(); camera.getWorldDirection(f);
    const m = new THREE.Mesh(w.explosive === 'rocket' ? new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8) : new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshStandardMaterial({ color: w.explosive === 'rocket' ? '#555' : '#3a5a2a', emissive: w.col, emissiveIntensity: 0.6 }));
    m.position.copy(mz); scene.add(m); const v = f.clone().multiplyScalar(w.explosive === 'rocket' ? 45 : 22); if (w.explosive === 'lob') v.y += 5;
    PROJ.push({ m, v, w, t: w.explosive === 'rocket' ? 3 : 2.2, kind: w.explosive });
  }
  function explode(p, w) {
    audio.blip(70, 30, 0.7, 'sawtooth', 0.14); burst(p, '#ff9a3a', 30, 0.25); burst(p, '#ffe08a', 16, 0.15); burst(p, '#444', 12, 0.3);
    const fl = new THREE.PointLight('#ff9a3a', 60, 18); fl.position.copy(p).add(new THREE.Vector3(0, 1, 0)); scene.add(fl); setTimeout(() => scene.remove(fl), 160);
    const R = w.explosive === 'rocket' ? 7 : 6;
    if (ctx.explodeHits) ctx.explodeHits(p, R, w.dmg);
    for (const c of ctx.peds()) if (!(c.down > 0) && Math.hypot(c.x - p.x, c.z - p.z) < R) { knockPed(c); ctx.onNpcLoot?.(c, 'street'); crime(2, 'Explosion hurt people', 'boomciv'); }
    for (const o of police.officers) if (!(o.down > 0) && Math.hypot(o.x - p.x, o.z - p.z) < R) { police.knock(o); ctx.onNpcLoot?.(o, 'officer'); crime(2, 'Blew up an officer', 'boomcop' + Math.random()); }
    for (const c of [...ctx.traffic(), ...police.cars]) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < R + 1) { c.speed = 0; c.root.position.y = 0.3; setTimeout(() => (c.root.position.y = 0), 300); if (c.isCop) crime(2, 'Blew up a cop car', 'boomcar'); else crime(1, 'Blew up a car', 'boomcar2'); } }
    const dme = Math.hypot(pl.x - p.x, pl.z - p.z); if (dme < R * 0.7) hurtMe(40 * (1 - dme / (R * 0.7)));
  }
  function tickProj(dt) {
    for (let i = PROJ.length - 1; i >= 0; i--) { const P = PROJ[i]; P.t -= dt; if (P.kind === 'lob') P.v.y -= 16 * dt; P.m.position.addScaledVector(P.v, dt); const p = P.m.position;
      if (P.kind === 'rocket') { P.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), P.v.clone().normalize()); burst(p, '#bbbbbb', 1, 0.12); }
      if (P.kind === 'lob' && p.y < 0.3) { p.y = 0.3; P.v.y *= -0.45; P.v.x *= 0.6; P.v.z *= 0.6; }
      let boom = P.t <= 0 || (P.kind === 'rocket' && (p.y < 0.2 || city.blocked(p.x - P.v.x * dt, p.z - P.v.z * dt, p.x, p.z, p.y)));
      for (const c of ctx.peds()) if (!(c.down > 0) && Math.hypot(c.x - p.x, c.z - p.z) < 1 && p.y < 2) boom = true;
      for (const o of police.officers) if (!(o.down > 0) && Math.hypot(o.x - p.x, o.z - p.z) < 1 && p.y < 2) boom = true;
      if (P.kind === 'lob' && city.blocked(p.x - P.v.x * dt, p.z - P.v.z * dt, p.x, p.z, p.y)) { P.v.x *= -0.5; P.v.z *= -0.5; }
      if (boom) { explode(p.clone(), P.w); scene.remove(P.m); PROJ.splice(i, 1); } }
  }
  const SPLATS = []; const splatGeo = new THREE.CircleGeometry(0.35, 12);
  function splat(p) { const m = new THREE.Mesh(splatGeo, new THREE.MeshBasicMaterial({ color: ['#ff4fd8', '#22e6ff', '#ffd60a', '#7dff6a', '#ff7a3a'][Math.floor(Math.random() * 5)], transparent: true, opacity: 0.9, depthWrite: false })); m.position.set(p.x, Math.max(0.3, p.y), p.z); m.lookAt(camera.position); scene.add(m); SPLATS.push(m); if (SPLATS.length > 60) scene.remove(SPLATS.shift()); }
  let flashL = null; function flashLight(p) { if (!flashL) { flashL = new THREE.PointLight('#ffcf7a', 0, 6); scene.add(flashL); } flashL.position.copy(p); flashL.intensity = 8; setTimeout(() => (flashL.intensity = 0), 40); }
  
  const ringGeo = new THREE.RingGeometry(1.1, 1.45, 36);
  function placeRing(x, z, col) { const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.33, z); r.userData.dynamic = true; scene.add(r); return r; }
  function sign(text, x, y, z, w, bg, fg, rotY = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.18), new THREE.MeshBasicMaterial({ map: textTex(text, 1024, 184, bg, fg), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m); return m; }
  function tagSprite(text, bg, fg, w = 2.4) { const cw = Math.max(512, text.length * 24 + 40); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(text, cw, 96, bg, fg, '800 40px Poppins, sans-serif'), depthTest: true })); s.scale.set(w, w * 96 / cw, 1); return s; }
  const STAFF = [];
  function staff(look, x, z, yaw, label, walk) { const p = makePerson(look); p.root.position.set(x, 0.25, z); p.root.rotation.y = yaw; scene.add(p.root); if (label) { const t = tagSprite(label, '#120a1c', '#ffd60a', 2.6); t.position.y = 2.25; p.root.add(t); } const s = { p, x, z, yaw, walk, t: Math.random() * 10 }; STAFF.push(s); return s; }
  function seatNPC(look, x, z, yaw, label, seatTop) { const s = staff(look, x, z, yaw, label); s.sit = true; s.fixed = true; s.p.root.position.y = seatTop - 0.85; return s; }
  // a storefront building: solid block with a glass shop window, awning, big sign, a clerk at the counter out front
  /* ---------- walk-in buildings: every storefront is a real room (door, windows, roof that hides when you step in) ---------- */
  const INTERIORS = [];
  const PFLOORS = [];   // walkable upper floors / stair ramps: { x0, x1, z0, z1, y } or ramps { ramp, za, zb, ya, yb }
  function floorAt(x, z, y) { let best = -Infinity; for (const f of PFLOORS) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue; const h = f.ramp ? f.ya + (f.yb - f.ya) * clamp((z - f.za) / (f.zb - f.za), 0, 1) : f.y; if (h <= y + 0.7 && h > best) best = h; } return best; }
  const MATC = new Map(); const sm = (c, r = 0.8, m = 0, e) => { const k = c + r + m + (e || ''); let x = MATC.get(k); if (!x) { x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); if (e) { x.emissive = new THREE.Color(e); x.emissiveIntensity = 0.9; } MATC.set(k, x); } return x; };
  function bx(w, h, d, mat, x, y, z, solid, ry = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof mat === 'string' ? sm(mat) : mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); if (solid) { const hw = Math.abs(Math.cos(ry)) * w / 2 + Math.abs(Math.sin(ry)) * d / 2, hd = Math.abs(Math.sin(ry)) * w / 2 + Math.abs(Math.cos(ry)) * d / 2; city.solid(x - hw, z - hd, x + hw, z + hd, solid === true ? h + y - h / 2 : solid, 'wall'); } return m; }
  function cyl(r, h, mat, x, y, z) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), typeof mat === 'string' ? sm(mat) : mat); m.position.set(x, y, z); m.castShadow = true; scene.add(m); return m; }
  function floorTex(kind) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    if (kind === 'marble') { g.fillStyle = '#ece8e2'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(120,110,100,.25)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(Math.random() * 256, 0); g.bezierCurveTo(Math.random() * 256, 90, Math.random() * 256, 170, Math.random() * 256, 256); g.stroke(); } g.strokeStyle = 'rgba(0,0,0,.12)'; g.strokeRect(0, 0, 256, 256); }
    else if (kind === 'wood') { for (let i = 0; i < 8; i++) { g.fillStyle = ['#8a5a34', '#93623a', '#7e5230'][i % 3]; g.fillRect(0, i * 32, 256, 31); } g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 8; i++) g.fillRect(((i * 97) % 256), i * 32, 2, 32); }
    else if (kind === 'carpet') { g.fillStyle = '#5a1e2a'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } }
    else { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#c9ccd2' : '#e2e4e8'; g.fillRect(x * 64, y * 64, 64, 64); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  // shell: footprint x cx±w/2, z from z0+4 (front, door) to z0+d (back). Returns the room for furnishing.
  function walkIn(cx, z0, w, d, h, col, inner, floor) {
    const fz = z0 + 4, bz = z0 + d, D = bz - fz, x0 = cx - w / 2, x1 = cx + w / 2, T = 0.45, DOOR = 3.6, wall = sm(col, 0.85), inM = sm(inner, 0.9);
    const ft = floorTex(floor); ft.repeat.set(w / 4, D / 4); const fl = new THREE.Mesh(new THREE.PlaneGeometry(w - T, D - T), new THREE.MeshStandardMaterial({ map: ft, roughness: floor === 'marble' ? 0.35 : 0.8 })); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.3, fz + D / 2); fl.receiveShadow = true; scene.add(fl);
    const mats2 = (outside) => [outside ? wall : inM, outside ? wall : inM, wall, wall, inM, wall];
    // front wall: low wall + windows + lintel on each side of the door
    const fw = (w - DOOR) / 2, glassMats = [];
    for (const sd of [-1, 1]) { const x = cx + sd * (DOOR / 2 + fw / 2);
      const lo = new THREE.Mesh(new THREE.BoxGeometry(fw, 1, T), [wall, wall, wall, wall, inM, wall]); lo.position.set(x, 0.5, fz); scene.add(lo);
      const hi = new THREE.Mesh(new THREE.BoxGeometry(fw, h - 3.6, T), [wall, wall, wall, wall, inM, wall]); hi.position.set(x, 3.6 + (h - 3.6) / 2, fz); hi.castShadow = true; scene.add(hi);
      const gmat = new THREE.MeshPhysicalMaterial({ color: '#cfefff', transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false, emissive: '#ffd89a', emissiveIntensity: 0 }); glassMats.push(gmat); const gl = new THREE.Mesh(new THREE.PlaneGeometry(fw - 0.4, 2.6), gmat); gl.position.set(x, 2.3, fz); scene.add(gl);
      for (let k = 0; k <= 3; k++) bx(0.12, 2.6, 0.2, '#2a2a30', x - fw / 2 + 0.2 + k * (fw - 0.4) / 3, 2.3, fz, false);
      city.solid(sd < 0 ? x0 : cx + DOOR / 2, fz - T / 2, sd < 0 ? cx - DOOR / 2 : x1, fz + T / 2, h, 'bldg'); }
    { const m = new THREE.Mesh(new THREE.BoxGeometry(DOOR, h - 3.6, T), [wall, wall, wall, wall, inM, wall]); m.position.set(cx, 3.6 + (h - 3.6) / 2, fz); scene.add(m); }
    for (const sd of [-1, 1]) bx(0.18, 3.6, 0.6, '#222228', cx + sd * DOOR / 2, 1.8, fz, false);
    bx(DOOR + 0.2, 0.04, 1.8, '#222', cx, 0.32, fz - 1.1, false);   // doormat
    { const m = new THREE.Mesh(new THREE.BoxGeometry(T, h, D), [inM, wall, wall, wall, wall, wall]); m.position.set(x0, h / 2, fz + D / 2); m.castShadow = true; scene.add(m); city.solid(x0 - T / 2, fz, x0 + T / 2, bz, h, 'bldg'); }
    { const m = new THREE.Mesh(new THREE.BoxGeometry(T, h, D), [wall, inM, wall, wall, wall, wall]); m.position.set(x1, h / 2, fz + D / 2); m.castShadow = true; scene.add(m); city.solid(x1 - T / 2, fz, x1 + T / 2, bz, h, 'bldg'); }
    { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, T), [wall, wall, wall, wall, wall, inM]); m.position.set(cx, h / 2, bz); m.castShadow = true; scene.add(m); city.solid(x0, bz - T / 2, x1, bz + T / 2, h, 'bldg'); }
    // ceiling light panels (seen once the roof hides) + the roof itself
    for (let lz = fz + 4; lz < bz - 2; lz += 6) bx(Math.min(w - 6, 14), 0.08, 0.6, sm('#fff8e6', 0.5, 0, '#fff4d6'), cx, Math.min(h - 0.4, 6), lz, false);
    const roof = new THREE.Group(); scene.add(roof); { const r = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, D + 0.6), sm('#3a3a40', 0.9)); r.position.set(cx, h + 0.25, fz + D / 2); r.castShadow = true; roof.add(r); const t = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.6, 0.5), wall); t.position.set(cx, h + 0.3, fz - 0.1); roof.add(t); }
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(w - 3, 6), new THREE.MeshBasicMaterial({ color: '#ffcf86', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); spill.rotation.x = -Math.PI / 2; spill.position.set(cx, 0.34, fz - 3.2); spill.visible = false; scene.add(spill);
    const room = { cx, fz, bz, D, x0, x1, w, h, roof, glassMats, spill, inside: (x, z) => x > x0 + 0.2 && x < x1 - 0.2 && z > fz + 0.2 && z < bz - 0.2 };
    INTERIORS.push(room); return room;
  }
  // furniture per kind
  const posterTex = (lines, bg, fg) => { const c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 320); g.fillStyle = fg; g.textAlign = 'center'; lines.forEach(([t, f, y]) => { g.font = f; g.fillText(t, 128, y); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  function plane(w, h, tex, x, y, z, ry) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; }
  const furnitureSeat = (x, z, h, yaw, kind, area, floor, space) =>
    ctx.addFurnitureSeat?.({ x, z, h, yaw, kind, area, floor, space });
  function bench(x, z, ry, len = 3) {
    const count = Math.floor(len / 1.05);
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * .94;
      furnitureSeat(x + Math.cos(ry) * offset, z - Math.sin(ry) * offset, .81, ry, 'bench', 'free', .3, .84);
    }
    bx(len, 0.12, 0.6, '#6a4424', x, 0.75, z, false, ry); bx(len, 0.7, 0.1, '#6a4424', x - Math.sin(ry) * 0.3, 1.1, z - Math.cos(ry) * 0.3, false, ry); for (const s of [-1, 1]) bx(0.1, 0.45, 0.5, '#2a2a2a', x + Math.cos(ry) * s * (len / 2 - 0.2), 0.5, z - Math.sin(ry) * s * (len / 2 - 0.2), false, ry); city.solid(x - (Math.abs(Math.cos(ry)) * len + Math.abs(Math.sin(ry)) * 0.7) / 2, z - (Math.abs(Math.sin(ry)) * len + Math.abs(Math.cos(ry)) * 0.7) / 2, x + (Math.abs(Math.cos(ry)) * len + Math.abs(Math.sin(ry)) * 0.7) / 2, z + (Math.abs(Math.sin(ry)) * len + Math.abs(Math.cos(ry)) * 0.7) / 2, 1.2, 'wall'); }
  function plant(x, z) { cyl(0.35, 0.6, '#c8b090', x, 0.6, z); const l = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), sm('#3a7a3a', 0.9)); l.position.set(x, 1.4, z); l.scale.y = 1.3; scene.add(l); city.solid(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 1, 'wall'); }
  const FURNISH = {
    lab(R) { const { cx, fz, bz, x0, x1 } = R, H = R.h || 7;   // a gritty storage unit: pallets, racks, buzzing tube lights
      for (let k = 0; k < 3; k++) { const tube = new THREE.Mesh(new THREE.BoxGeometry(3.2, .08, .2), sm('#eafff4', .4, 0, '#d8ffe9')); tube.position.set(cx - 6 + k * 6, H - .4, fz + 7); scene.add(tube); }
      for (const z of [fz + 3, fz + 7.5]) { bx(1.2, .14, 1.2, '#8a6a3a', x0 + 1.3, .36, z, false); bx(1, .9, 1, '#6f5a3c', x0 + 1.3, .9, z, 1); bx(.9, .6, .9, '#7b6646', x0 + 1.3, 1.65, z, false); }
      for (const z of [fz + 3.5]) { bx(.8, 2.8, 3.4, '#3a3d44', x1 - .8, 1.6, z, 3); for (let lv = 0; lv < 3; lv++) bx(.7, .35, 3, ['#5d4a35', '#4a3f33', '#6b543a'][lv], x1 - .8, .7 + lv * .9, z, false); }
      plane(4, 1, posterTex([['AUTHORIZED ONLY', '900 40px Anton, Impact, sans-serif', 58]], '#1a1a1e', '#ff3b30'), cx - 7, 4.4, bz - .3, Math.PI); },
    taco(R) { const { cx, fz, bz, x0, x1 } = R, H = R.h || 7;
      const COLS = ['#ff4f6d', '#ffb02e', '#2ec4b6', '#7b5cff', '#ff7a3d', '#3ddc84'];
      for (let row = 0; row < 3; row++) { const z = fz + 3 + row * 4.2; for (let x = x0 + 1; x < x1 - 1; x += 1.1) { const flag = new THREE.Mesh(new THREE.PlaneGeometry(.8, .7), new THREE.MeshStandardMaterial({ color: COLS[(Math.round(x) + row) % COLS.length], side: THREE.DoubleSide, emissive: COLS[(Math.round(x) + row) % COLS.length], emissiveIntensity: .65 })); flag.position.set(x, H - 1.3 - Math.sin((x - x0) / (x1 - x0) * Math.PI) * .45, z); flag.rotation.y = .1; scene.add(flag); } }   // papel picado
      R.tables = R.tables || []; for (const [px, sgn] of [[x0 + 2.2, 1], [x1 - 2.2, -1]]) for (const z of [fz + 3.2, fz + 7.4]) { R.tables.push({ x: px, z, top: 1.236, round: 0.25, side: sgn }); bx(1.1, .07, 1.1, '#2a7f62', px, 1.2, z, false); bx(.12, 1.1, .12, '#222', px, .65, z, false); for (const dz of [-.8, .8]) {
          bx(.45, .08, .45, '#f2c230', px, .95, z + dz, false);
          furnitureSeat(px, z + dz, .99, dz > 0 ? Math.PI : 0, 'stool', 'free', .3, 1);
        } city.solid(px - .6, z - 1.2, px + .6, z + 1.2, 1.3, 'prop'); }
      bx(5, 1, 1, '#e8552b', cx, .8, bz - 1.4, 1.2); for (let k = 0; k < 6; k++) bx(.55, .14, .45, ['#c0392b', '#27ae60', '#f39c12', '#ecf0f1', '#8e44ad', '#d35400'][k], cx - 2 + k * .8, 1.37, bz - 1.4, false);   // salsa bar
      plane(6.4, 1.8, posterTex([["SUNSET TACO'S", '900 46px Anton, Impact, sans-serif', 58], ['TACOS $9 · BURRITO $12', '700 22px Poppins, sans-serif', 105], ['NACHOS $8 · HORCHATA $4', '700 22px Poppins, sans-serif', 140]], '#3a1250', '#ffd23f'), cx, 4.4, bz - .3, Math.PI);
      for (const px of [x0 + .9, x1 - .9]) { bx(.7, .5, .7, '#b5651d', px, .5, bz - .9, false); bx(.35, 1.4, .35, '#2f8f4e', px, 1.45, bz - .9, false); bx(.5, .25, .25, '#2f8f4e', px + .3, 1.6, bz - .9, false); } },
    food(R) { const { cx, fz, bz, x0, x1 } = R;
      R.tables = R.tables || []; for (const [bxp, sgn] of [[x0 + 2.2, 1], [x1 - 2.2, -1]]) for (const z of [fz + 3, fz + 7]) {   // booths: table between two benches
        R.tables.push({ x: bxp, z, top: 1.04, round: 0.3, side: sgn });
        bx(1.4, 0.08, 1.1, '#f2c230', bxp, 1.0, z, false); bx(0.16, 0.95, 0.16, '#333', bxp, 0.5, z, false);
        for (const dz of [-1.05, 1.05]) { bx(1.5, 0.5, 0.6, '#7a2fb5', bxp, 0.5, z + dz, false); bx(1.5, 0.8, 0.14, '#7a2fb5', bxp, 1.1, z + dz * 1.32, false);
          furnitureSeat(bxp, z + dz, .75, dz > 0 ? Math.PI : 0, 'booth', 'free', .3, 1.18);
        } city.solid(bxp - 0.8, z - 1.5, bxp + 0.8, z + 1.5, 1.2, 'prop'); }
      plane(6, 1.6, posterTex([['MAYBE MENU', '900 46px Anton, Impact, sans-serif', 60], ['SLIDER $5 · SACK $30', '700 22px Poppins, sans-serif', 110], ['FRIES $4 · SHAKE $6', '700 22px Poppins, sans-serif', 145]], '#2a0f45', '#ffd23f'), cx, 4.6, bz - 0.3, Math.PI);
      bx(1.2, 2.1, 0.8, '#d63a3a', x1 - 1.2, 1.05, bz - 1.2, 1.4); bx(0.9, 0.9, 0.05, sm('#ffd23f', 0.4, 0, '#ffd23f'), x1 - 1.2, 1.5, bz - 1.62, false); },
    bank(R) { const { cx, fz, bz, x0, x1 } = R, cz = fz + R.D * 0.55;
      for (const z of [fz + 3, fz + 6.5]) { bench(x0 + 1.2, z, Math.PI / 2, 3); bench(x1 - 1.2, z, -Math.PI / 2, 3); }
      const gold = sm('#d4a537', 0.3, 0.85), glass = new THREE.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false });
      for (const sx of [-1.7, 1.7]) { for (let k = 0; k < 4; k++) bx(0.09, 1, 0.09, gold, cx + sx, 0.75, fz + 2.6 + k * 1.6, false); bx(0.03, 0.05, 4.8, '#9e1b2a', cx + sx, 1.15, fz + 5, false); }
      for (let k = -1; k <= 1; k++) { bx(2.1, 1.05, 0.04, glass, cx + k * 2.35, 2.0, cz - 0.15, false); bx(0.06, 1.1, 0.08, gold, cx + k * 2.35 + 1.08, 2.0, cz - 0.15, false); }
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.32, 36), sm('#9aa3ad', 0.3, 0.85)); vault.rotation.x = Math.PI / 2; vault.position.set(cx + 5.2, 2.1, bz - 0.3); scene.add(vault);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.12, 10, 40), sm('#5d656e', 0.4, 0.8)); rim.position.copy(vault.position); rim.position.z -= 0.12; scene.add(rim);
      for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.09), gold); sp.rotation.z = k * Math.PI / 3; sp.position.copy(vault.position); sp.position.z -= 0.22; scene.add(sp); }
      plane(5, 1.1, posterTex([['DREAM CITY BANK', '900 50px Anton, Impact, sans-serif', 70], ['SAFE · SOUND · SINCE 1987', '700 24px Poppins, sans-serif', 118]], '#0f3d2e', '#f4e2b0'), cx - 3.2, 5.2, bz - 0.3, Math.PI);
      for (const px of [x0 + 1, x1 - 1]) { bx(0.6, 0.6, 0.6, '#3a2a1e', px, 0.55, bz - 1, false); const lf = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), sm('#2f7d3c', 0.9)); lf.position.set(px, 1.35, bz - 1); scene.add(lf); } },
    pd(R, ctr) { const { cx, fz, bz, x0, x1 } = R;
      for (const z of [fz + 3, fz + 6.5]) { bench(x0 + 1.2, z, Math.PI / 2, 3); bench(x1 - 1.2, z, -Math.PI / 2, 3); }
      const board = bx(6, 2.4, 0.1, '#6a4a2a', x0 + 0.35, 2.4, fz + 11, false, Math.PI / 2);
      for (let k = 0; k < 4; k++) plane(1.1, 1.4, posterTex([['WANTED', '900 54px Anton, Impact, sans-serif', 60], ['★'.repeat(1 + k % 3), '40px sans-serif', 120], ['$' + (500 + k * 250), '900 44px Anton, Impact, sans-serif', 290]], '#f3ead2', '#7a1010'), x0 + 0.45, 2.4, fz + 8.9 + k * 1.4, Math.PI / 2);
      plane(5, 1.1, posterTex([['DREAM CITY PD', '900 56px Anton, Impact, sans-serif', 70], ['SERVE · PROTECT', '700 28px Poppins, sans-serif', 120]], '#1b2a4a', '#ffffff'), cx, 5.2, bz - 0.3, Math.PI);
      bx(3.4, 3.2, 0.12, '#2a3a5a', cx + 6, 1.9, bz - 0.28, false); plane(3, 0.6, posterTex([['HOLDING →', '900 60px Anton, Impact, sans-serif', 190]], '#111', '#ffd60a'), cx + 6, 3.8, bz - 0.36, Math.PI);
      for (const sx of [-1, 1]) { cyl(0.04, 3.4, '#bbbbbb', cx + sx * 7, 1.9, bz - 1.2); const f = bx(1.2, 0.7, 0.02, sx < 0 ? '#1b2a4a' : '#d8dde6', cx + sx * 7 + 0.6, 3.2, bz - 1.2, false); }
      cyl(0.25, 1.2, '#dfe9f2', x1 - 1.2, 0.9, bz - 1.2); plant(x0 + 1, bz - 1); plant(x1 - 1, fz + 1.2); },
    court(R) { const { cx, fz, bz, x0, x1 } = R;
      // judge's bench up on a dais, witness stand, counsel tables, a rail and the gallery pews
      bx(10, 0.9, 3.6, '#5a3a20', cx, 0.75, bz - 3, true); bx(8, 0.7, 0.6, '#6a4424', cx, 1.55, bz - 4.5, 2.2); bx(8.4, 0.12, 1.5, '#7a5030', cx, 1.96, bz - 4.15, false);
      for (const [lz, li] of [[bz - 5, 2.6], [bz - 11, 2.2], [bz - 17, 1.8]]) { const pl2 = new THREE.PointLight('#ffe6bd', li, 26, 1.4); pl2.position.set(cx, 5.2, lz); scene.add(pl2); }
      { const sp = new THREE.SpotLight('#fff0d0', 14, 14, 0.7, 0.5, 1.2); sp.position.set(cx, 5.4, bz - 8); sp.target.position.set(cx, 2.4, bz - 2.9); scene.add(sp, sp.target); }
      bx(R.w - 1, 5.6, 0.15, '#4a3020', cx, 3.1, bz - 0.4, false); bx(1.1, 1.5, 0.5, '#2a1a12', cx, 2.0, bz - 1.9, false); bx(1.3, 1.9, 0.14, '#2a1a12', cx, 2.75, bz - 1.6, false);
      plane(2.3, 0.42, posterTex([['JUDGE HARMON', '900 38px Anton, Impact, sans-serif', 60]], '#c9a227', '#2a1a10'), cx - 2.2, 1.55, bz - 4.83, Math.PI);
      cyl(0.09, 0.22, '#3a2412', cx + 1.4, 2.08, bz - 4.0); bx(0.32, 0.05, 0.32, '#3a2412', cx + 1.4, 2.04, bz - 4.0, false); { const gv = bx(0.5, 0.07, 0.07, '#3a2412', cx + 0.9, 2.15, bz - 4.0, false); gv.rotation.z = 0.2; }
      for (const sx of [-1, 1]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 5, 12), sm('#e8dcc0', 0.6)); col.position.set(cx + sx * 6.2, 2.8, bz - 0.9); scene.add(col); }
      const CF = COURTFOLK; for (const [dx, lk, who] of [[-4, { skin: 1, hair: 'fade', hairCol: '#222222', top: 'suit', topCol: '#1b2a4a', pants: '#1b2a4a', shoes: '#111111' }, 'PROSECUTOR'], [4, { skin: 3, hair: 'bun', hairCol: '#2a1a10', top: 'suit', topCol: '#4a1a2a', pants: '#4a1a2a', shoes: '#111111' }, 'PUBLIC DEFENDER']]) { bx(0.7, 0.5, 0.7, '#2a2a30', cx + dx, 0.5, bz - 11.4, false); CF[who === 'PROSECUTOR' ? 'pros' : 'pd'] = seatNPC(lk, cx + dx, bz - 11.4, 0, who, 0.78); }
      seatNPC({ skin: 4, hair: 'long', hairCol: '#222222', top: 'tank', topCol: '#7a5aa8', pants: '#222222' }, cx - 2.8, bz - 6.3, 0, 'COURT REPORTER', 0.78); bx(1.3, 0.8, 0.8, '#6a4424', cx - 2.8, 0.7, bz - 5.6, 1.2); bx(0.7, 0.5, 0.7, '#2a2a30', cx - 2.8, 0.5, bz - 6.3, false);
      (CF.bailiff = staff({ skin: 2, hair: 'fade', top: 'jacket', topCol: '#7a6a4a', pants: '#3a3a2a', shoes: '#111111', cap: true, capCol: '#3a3a2a' }, cx - 6.4, bz - 7.2, Math.PI * 0.75, 'BAILIFF')).fixed = true;
      // gallery pews where you wait for your case to be called
      for (const pz of [bz - 15, bz - 18]) for (const sx of [-1, 1]) { bx(5.2, 0.1, 0.8, '#7a5030', cx + sx * 4.2, 0.75, pz, false); bx(5, 0.42, 0.6, '#3a2a1a', cx + sx * 4.2, 0.5, pz, false); bx(5.2, 0.9, 0.1, '#6a4424', cx + sx * 4.2, 1.2, pz - 0.42, false); }
      plane(2.4, 2.4, posterTex([['⚖', '200px serif', 220]], '#3a2a1a', '#e8c86a'), cx, 5.4, bz - 0.3, Math.PI);
      for (const sx of [-1, 1]) { cyl(0.04, 4, '#cfcfcf', cx + sx * 6, 2.3, bz - 1.4); bx(1.3, 0.8, 0.02, sx < 0 ? '#1b2a4a' : '#7a1010', cx + sx * 6 + 0.66, 3.9, bz - 1.4, false); }
      bx(2.2, 1.1, 2, '#6a4424', cx + 6.5, 0.85, bz - 7, true); bx(0.6, 1, 0.6, '#3a2a1a', cx + 6.5, 1.0, bz - 6.6, false);
      for (const sx of [-1, 1]) { bx(4, 0.1, 1.6, '#7a5030', cx + sx * 4, 1.1, bz - 10, false); for (const lx of [-1.8, 1.8]) bx(0.1, 0.8, 1.4, '#3a2a1a', cx + sx * 4 + lx, 0.7, bz - 10, false); city.solid(cx + sx * 4 - 2, bz - 10.8, cx + sx * 4 + 2, bz - 9.2, 1.2, 'wall'); }
      for (const sx of [-1, 1]) bx((R.w - 6) / 2 - 1, 1, 0.12, '#6a4424', cx + sx * ((R.w - 6) / 4 + 1.5), 0.8, bz - 12.5, true);
      for (let r = 0; r < 3; r++) for (const sx of [-1, 1]) bench(cx + sx * ((R.w - 6) / 4 + 1.5), bz - 14.5 - r * 2.2, Math.PI, (R.w - 6) / 2 - 2);
      // jury box on the left
      bx(1, 1, 6, '#6a4424', x0 + 4, 0.8, bz - 9, true); const JL = [{ skin: 0, hair: 'fade', top: 'jacket', topCol: '#2a6fd6', pants: '#222222' }, { skin: 3, hair: 'long', hairCol: '#2a1a10', top: 'tank', topCol: '#d22b3a', pants: '#2a3a5a' }, { skin: 1, hair: 'bun', hairCol: '#c9a227', top: 'jacket', topCol: '#2a9d8f', pants: '#333333' }, { skin: 4, hair: 'fade', top: 'tank', topCol: '#ffb300', pants: '#222222' }, { skin: 2, hair: 'long', hairCol: '#222222', top: 'jacket', topCol: '#9b59ff', pants: '#222222' }, { skin: 5, hair: 'fade', top: 'jacket', topCol: '#e8e8ee', pants: '#2a2a30' }];
      for (let k = 0; k < 6; k++) { bx(0.6, 0.5, 0.6, '#2a2a30', x0 + 2.2, 0.55, bz - 11.4 + k * 0.95, false); const j = seatNPC(k === 4 ? { skin: 4, hair: 'ponytail', hairCol: '#1d1410', top: 'tee', topCol: '#8a5cd6', pants: '#333333' } : JL[k], x0 + 2.2, bz - 11.4 + k * 0.95, Math.PI / 2, null, 0.8); (COURTFOLK.jury ||= []).push(j); }
      for (let r = 0; r < 3; r++) for (const sx of [-1, 1]) for (let q = 0; q < 2; q++) if ((r * 3 + q + (sx > 0 ? 1 : 0)) % 3 !== 2) seatNPC(JL[(r * 2 + q + (sx > 0 ? 3 : 0)) % 6], cx + sx * ((R.w - 6) / 4 + 1.5) + (q ? 1.1 : -1.1), bz - 14.5 - r * 2.2 + 0.1, 0, null, 0.81);
      const carpet = new THREE.Mesh(new THREE.PlaneGeometry(3, R.D - 6), new THREE.MeshStandardMaterial({ color: '#6a1a24', roughness: 1 })); carpet.rotation.x = -Math.PI / 2; carpet.position.set(cx, 0.31, fz + (R.D - 6) / 2); scene.add(carpet); },
    jewelry(R) { const { cx, fz, bz, x0, x1 } = R, gl = new THREE.MeshPhysicalMaterial({ color: '#dff6ff', transparent: true, opacity: 0.28, roughness: 0.03, depthWrite: false });
      const caseAt = (x, z, ry, n) => { bx(4, 1, 1.2, '#14161e', x, 0.8, z, 1.5, ry); const g = new THREE.Mesh(new THREE.BoxGeometry(4, 0.5, 1.2), gl); g.position.set(x, 1.55, z); g.rotation.y = ry; scene.add(g); bx(3.8, 0.04, 1, sm('#3a0a1a', 1), x, 1.32, z, false, ry);
        for (let k = 0; k < n; k++) { const off = -1.5 + k * (3 / (n - 1)), px = x + Math.cos(ry) * off, pz = z - Math.sin(ry) * off; const piece = new THREE.Mesh(k % 3 === 0 ? new THREE.TorusGeometry(0.13, 0.035, 8, 18) : k % 3 === 1 ? new THREE.OctahedronGeometry(0.11, 0) : new THREE.TorusGeometry(0.08, 0.03, 8, 14), new THREE.MeshStandardMaterial({ color: k % 2 ? '#ffcc33' : '#e8fbff', metalness: 0.55, roughness: 0.2, emissive: k % 2 ? '#ffcc33' : '#e8fbff', emissiveIntensity: 0.6 })); piece.position.set(px, 1.48, pz); piece.rotation.x = k % 3 === 1 ? 0 : -1.2; piece.userData.dynamic = true; piece.userData.spin = 1; scene.add(piece); GLINT.push(piece); } };
      caseAt(x0 + 1.4, fz + 7, Math.PI / 2, 6); caseAt(x1 - 1.4, fz + 7, -Math.PI / 2, 6); caseAt(cx - 4, fz + 4, 0, 5); caseAt(cx + 4, fz + 4, 0, 5);
      for (const sx of [-1, 1]) { const mir = new THREE.Mesh(new THREE.PlaneGeometry(2, 3.2), new THREE.MeshStandardMaterial({ color: '#cfe8f0', metalness: 0.9, roughness: 0.05 })); mir.position.set(cx + sx * 7, 2.4, bz - 0.26); mir.rotation.y = Math.PI; scene.add(mir); bx(2.3, 3.5, 0.1, '#c9a227', cx + sx * 7, 2.4, bz - 0.2, false); }
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), sm('#fff4c8', 0.3, 0.2, '#ffe9a8')); ch.position.set(cx, Math.min(R.h - 1.2, 5.6), fz + R.D / 2); scene.add(ch);
      const run = new THREE.Mesh(new THREE.PlaneGeometry(2.4, R.D - 3), new THREE.MeshStandardMaterial({ color: '#3a0a1a', roughness: 1 })); run.rotation.x = -Math.PI / 2; run.position.set(cx, 0.31, fz + (R.D - 3) / 2); scene.add(run);
      for (const sx of [-1, 1]) { cyl(0.06, 1, '#c9a227', cx + sx * 1.6, 0.8, fz + 1.4); } },
    clothes(R) { const { cx, fz, bz, x0, x1 } = R, CL = ['#d22b3a', '#2a6fd6', '#111111', '#ffffff', '#ffb300', '#9b59ff', '#2a9d8f', '#ff78c8'];
      const rack = (x, z, ry) => { for (const s of [-1, 1]) cyl(0.04, 1.8, '#c0c0c8', x + Math.cos(ry) * s * 1.5, 1.2, z - Math.sin(ry) * s * 1.5); const bar = bx(3.1, 0.05, 0.05, '#c0c0c8', x, 2.05, z, false, ry);
        for (let k = 0; k < 9; k++) { const o = -1.3 + k * 0.33; bx(0.08, 0.9, 0.6, CL[(k + Math.round(x)) % CL.length], x + Math.cos(ry) * o, 1.55, z - Math.sin(ry) * o, false, ry + Math.PI / 2); }
        city.solid(x - (Math.abs(Math.cos(ry)) * 3.2 + 0.6) / 2, z - (Math.abs(Math.sin(ry)) * 3.2 + 0.6) / 2, x + (Math.abs(Math.cos(ry)) * 3.2 + 0.6) / 2, z + (Math.abs(Math.sin(ry)) * 3.2 + 0.6) / 2, 2.1, 'wall'); };
      rack(cx - 5, fz + 4, 0); rack(cx + 5, fz + 4, 0); rack(cx - 5, fz + 8.5, 0); rack(x0 + 1.4, fz + 11, Math.PI / 2);
      for (let k = 0; k < 4; k++) { const y = 0.9 + k * 0.7; bx(0.7, 0.06, 5, '#e8e2d6', x1 - 0.8, y, fz + 11, false); for (let j = 0; j < 6; j++) bx(0.5, 0.2, 0.6, CL[(j + k) % CL.length], x1 - 0.8, y + 0.13, fz + 8.9 + j * 0.8, false); }
      city.solid(x1 - 1.2, fz + 8.4, x1 - 0.4, fz + 13.6, 3.6, 'wall');
      // fitting rooms with curtains at the back left
      for (let k = 0; k < 3; k++) { const x = x0 + 2 + k * 2.4; bx(0.1, 2.6, 2, '#e8e2d6', x - 1.15, 1.6, bz - 1.3, false); const cu = bx(2.2, 2.4, 0.05, ['#ff4fd8', '#22e6ff', '#ffd60a'][k], x, 1.6, bz - 2.3, false); } bx(0.1, 2.6, 2, '#e8e2d6', x0 + 8.35, 1.6, bz - 1.3, false); city.solid(x0, bz - 2.4, x0 + 8.4, bz, 2.6, 'wall');
      plane(3.2, 0.6, posterTex([['FITTING ROOMS', '900 46px Anton, Impact, sans-serif', 190]], '#111', '#ff4fd8'), x0 + 4.4, 3.3, bz - 2.35, Math.PI);
      const mir = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), new THREE.MeshStandardMaterial({ color: '#cfe8f0', metalness: 0.9, roughness: 0.05 })); mir.position.set(cx + 6, 2.2, bz - 0.26); mir.rotation.y = Math.PI; scene.add(mir); },
  };
  const GLINT = [], COURTFOLK = {};
  function storefront(cx, z0, w, d, h, col, name, signCol, clerkLook, clerkName, kind, id) {
    const style = { pd: ['#e4e8ee', 'tile'], court: ['#efe6d8', 'marble'], jewelry: ['#f4f0ea', 'marble'], clothes: ['#f6f2ee', 'wood'], bank: ['#efe9dc', 'marble'], food: ['#f3ead8', 'tile'], taco: ['#f5dcc0', 'tile'], lab: ['#5b5f66', 'tile'] }[id === 'pd' ? 'pd' : id === 'bank' ? 'bank' : id === 'food' ? 'food' : id === 'taco' ? 'taco' : id === 'lab' ? 'lab' : id === 'court' ? 'court' : /jewel/.test(id) ? 'jewelry' : /thread|cloth/.test(id) ? 'clothes' : 'pd'];
    const R = walkIn(cx, z0, w, d, h, col, style[0], style[1]);
    sign(name, cx, Math.min(h - 1.6, 7.4), R.fz - 0.3, Math.min(w - 4, 20), signCol, '#ffffff', Math.PI);
    const aw = bx(5.2, 0.22, 2, signCol, cx, 3.95, R.fz - 1.1, false); aw.rotation.x = -0.15;
    // the counter / desk inside, clerk behind it, the action ring in front
    const kindF = style === undefined ? 'pd' : id === 'bank' ? 'bank' : id === 'food' ? 'food' : id === 'taco' ? 'taco' : id === 'lab' ? 'lab' : id === 'court' ? 'court' : /jewel/.test(id) ? 'jewelry' : /thread|cloth/.test(id) ? 'clothes' : 'pd';
    let cz = R.fz + R.D * 0.55, P;
    if (kindF !== 'court') { bx(7, 1.1, 1.1, kindF === 'pd' ? '#2a3a5a' : kindF === 'bank' ? '#4a2f1e' : kindF === 'food' ? '#5b2a86' : kindF === 'taco' ? '#e8552b' : kindF === 'lab' ? '#2b2e33' : '#1e1a20', cx, 0.85, cz, 1.4); bx(7.3, 0.08, 1.3, kindF === 'pd' ? '#d8dde6' : '#e8e2d6', cx, 1.44, cz, false); bx(0.6, 0.4, 0.5, '#111', cx + 2.4, 1.68, cz, false); bx(0.5, 0.3, 0.04, sm('#7dff6a', 0.5, 0, '#7dff6a'), cx + 2.4, 1.85, cz - 0.27, false); }
    else cz = R.bz - 4.4;
    FURNISH[kindF](R);
    const c = staff(clerkLook, cx, kindF === 'court' ? R.bz - 2.9 : cz + 1.2, Math.PI, clerkName); if (kindF === 'court') { c.sit = true; c.p.root.position.y = 1.75 - 0.85; const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.56, 1.3, 14), sm('#08080a', 0.95)); rb.position.set(0, 0.95, 0.02); c.p.root.add(rb); c.p.root.children.forEach((o) => { if (o.sprite || o.isSprite) o.position.y = 2.7; }); }
    const pz = kindF === 'court' ? R.bz - 6.2 : cz - 1.7;
    P = { id, name, kind, x: cx, z: pz, clerk: c, room: R, ring: placeRing(cx, pz, signCol) }; PLACES.push(P); return P;
  }
  const lotAt = () => null;
  const severity = () => Math.min(15, SAVE.pending.reduce((a, c) => a + c.stars, 0));
  const myPod = () => (SAVE.look && SAVE.look.body === 'female' ? 'f' : 'm'), myPCell = () => JUSTICE.prisonCells[myPod() === 'f' ? 3 : 0], myJCell = () => JUSTICE.jailCells[myPod() === 'f' ? 3 : 0], myGate = () => JUSTICE.base.gates[myPod()];
  const JUSTICE = { lawyer: false, cells: {}, prison: null, guardsJ: [], guardsP: [], inmates: [], digT: 0, pickT: 0, phase: 'yard', phaseT: 40, outside: 0, laundry: null, fast: false, fit: [], visitCd: 0, wipeTables: [], wet: [] };
  const JUMPSUIT = { top: 'tank', topCol: '#ff7a1a', topCol2: '#ffffff', pants: '#ff7a1a', shoes: '#f4f4f4', cap: false, chain: false };
  const GUARD_LOOK = { skin: 2, hair: 'fade', top: 'jacket', topCol: '#6a6a5a', pants: '#3a3a30', shoes: '#111', cap: true, capCol: '#3a3a30', chain: false };
  
  /* ---------- buildings ---------- */
  const barMat = new THREE.MeshStandardMaterial({ color: '#6a6e76', metalness: 0.8, roughness: 0.35 });
  function cellRow(x0, z0, n, w, d, area, faceZ = -1) {   // n cells side by side, doors face -z (faceZ -1)
    const cells = [], H = 3, wallM = new THREE.MeshStandardMaterial({ color: '#c9c4b8', roughness: 0.9 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(n * w, 0.2, d), new THREE.MeshStandardMaterial({ color: '#8a8a86' })); slab.position.set(x0 + n * w / 2, 0.35, z0 + d / 2); scene.add(slab);
    const back = new THREE.Mesh(new THREE.BoxGeometry(n * w, H, 0.3), wallM); back.position.set(x0 + n * w / 2, H / 2 + 0.3, z0 + d); back.castShadow = true; scene.add(back); city.solid(x0, z0 + d - 0.15, x0 + n * w, z0 + d + 0.15, H, 'bldg');
    const roof = new THREE.Mesh(new THREE.BoxGeometry(n * w + 0.4, 0.25, d + 0.4), wallM); roof.position.set(x0 + n * w / 2, H + 0.45, z0 + d / 2); scene.add(roof);
    for (let k = 0; k <= n; k++) { const sx = x0 + k * w, m = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, d), wallM); m.position.set(sx, H / 2 + 0.3, z0 + d / 2); m.castShadow = true; scene.add(m); city.solid(sx - 0.15, z0, sx + 0.15, z0 + d, H, 'bldg'); }
    for (let k = 0; k < n; k++) {
      const cx = x0 + k * w + w / 2, door = new THREE.Group();
      for (let b = 0; b < Math.floor(w / 0.32); b++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, H, 6), barMat); bar.position.set(x0 + k * w + 0.2 + b * 0.32, H / 2 + 0.3, z0); door.add(bar); }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), barMat); rail.position.set(cx, H * 0.55 + 0.3, z0); door.add(rail); scene.add(door);
      const solid = city.solid(x0 + k * w, z0 - 0.15, x0 + (k + 1) * w, z0 + 0.15, H, 'cell');
      const bunk = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.4, 0.9), new THREE.MeshStandardMaterial({ color: '#4a5a6a' })); bunk.position.set(cx, 0.65, z0 + d - 0.7); scene.add(bunk); city.solid(cx - w * 0.35, z0 + d - 1.15, cx + w * 0.35, z0 + d - 0.25, 0.9, 'wall');
      furnitureSeat(cx, z0 + d - .7, .85, Math.PI, 'bunk', area, .33, 1.02);
      const toilet = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.45, 10), new THREE.MeshStandardMaterial({ color: '#e8e8e8' })); toilet.position.set(cx + w * 0.32, 0.6, z0 + 0.9); scene.add(toilet);
      cells.push({ cx, cz: z0 + d / 2, door, solid, open: false });
    }
    return cells;
  }
  function setGate(pod, open) { const g = JUSTICE.base && JUSTICE.base.gates[pod]; if (!g) return; g.open = open; g.solid.h = open ? 0 : 3.6; g.door.position.y = open ? 3 : 0; }
  let fadeEl = null; function fadeMsg(t) { if (!fadeEl) { fadeEl = document.createElement('div'); fadeEl.style.cssText = 'position:fixed;inset:0;z-index:80;background:#000;display:flex;align-items:center;justify-content:center;color:#fff;font:22px Anton,Impact,sans-serif;letter-spacing:2px;text-align:center;padding:20px;opacity:0;transition:opacity .35s;pointer-events:none'; document.body.appendChild(fadeEl); } fadeEl.textContent = t; fadeEl.style.opacity = 1; clearTimeout(fadeEl._t); fadeEl._t = setTimeout(() => (fadeEl.style.opacity = 0), 1300); }
  function setDoor(c, open) { c.open = open; c.solid.h = open ? 0 : 3; c.door.position.x = open ? (c.cx > 0 ? 1 : -1) * 0 : 0; c.door.position.y = open ? 2.6 : 0; }
  function buildJustice() {
    // BLOCK COUNTY COURT on block (2,2): columns, steps, pediment, Judge Harmon on the steps
    { const L = B_COURT, cx = L.x0 + 30, z0 = L.z0 + 6;
      const P = storefront(cx, z0, 32, 26, 13, '#ece6da', N.court, '#3a2a1a', { skin: 0, hair: 'fade', hairCol: '#d8d8d8', top: 'suit', topCol: '#0b0b0d', pants: '#0b0b0d', shoes: '#0b0b0d', chain: false, cap: false }, 'JUDGE HARMON', 'court', 'court');
      const stone = new THREE.MeshStandardMaterial({ color: '#efe9dd', roughness: 0.8 });
      for (let k = 0; k < 8; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 10, 16), stone); c.position.set(cx - 14 + k * 4, 5.3, z0 + 2.6); c.castShadow = true; scene.add(c); }
      for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(34 - k * 2, 0.3, 2.4 - k * 0.6), stone); st.position.set(cx, 0.4 + k * 0.3, z0 + 0.6 + k * 0.6); scene.add(st); }
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 34, 3), stone); ped.rotation.z = Math.PI / 2; ped.scale.set(1, 1, 3.2); ped.position.set(cx, 15.2, z0 + 3); scene.add(ped);
      const scale = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), new THREE.MeshBasicMaterial({ map: textTex('⚖', 256, 100, '#ece6da', '#3a2a1a', '900 84px serif') })); scale.position.set(cx, 15, z0 + 0.4); scale.rotation.y = Math.PI; scene.add(scale);
      city.building(L.x0 + 30, L.z0 + 48, 50, 16, 10, ['#d8d2c8', '#7cc4ec', '#fafafa']); JUSTICE.court = P; }
    // COUNTY JAIL: the basement under DREAM CITY PD. Built as its own enclosed level (concrete, low ceiling, fluorescent strips);
    // you get taken down the stairs from the PD lobby. Men's pod on the left, women's pod on the right, a barred gate on each,
    // a booking corridor in front with Officer Diaz on patrol and the stairs back up.
    { const L = B_PD, BX = Math.round(city.roadC(0) + city.SIZE * 0.1), BZ = Math.round(-city.SIZE / 2 - 260), W = 44, D = 34, H = 3.6;
      const conc = new THREE.MeshStandardMaterial({ color: '#8d8f93', roughness: 0.95 }), paintM = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
      const box = (w, h, d, m, x, y, z, solid) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = true; scene.add(b); if (solid) city.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h, 'bldg'); return b; };
      box(W, 0.1, D, paintM('#6f7277'), BX + W / 2, 0.27, BZ + D / 2);                                   // floor
      box(W + 1, 0.3, D + 1, conc, BX + W / 2, H + 0.45, BZ + D / 2);                                   // ceiling
      box(W + 1, H, 0.5, conc, BX + W / 2, H / 2 + 0.3, BZ - 0.25, true); box(W + 1, H, 0.5, conc, BX + W / 2, H / 2 + 0.3, BZ + D + 0.25, true);
      box(0.5, H, D, conc, BX - 0.25, H / 2 + 0.3, BZ + D / 2, true); box(0.5, H, D, conc, BX + W + 0.25, H / 2 + 0.3, BZ + D / 2, true);
      box(W, 0.9, 0.05, paintM('#2a4a7a'), BX + W / 2, 0.75, BZ + 0.02);                                // painted stripe
      // fluorescent strips + pipes along the ceiling
      const lamp = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e8f4ff', emissiveIntensity: 1.4 });
      for (let k = 0; k < 4; k++) for (const lz of [BZ + 5, BZ + 14, BZ + 23]) box(2.4, 0.06, 0.3, lamp, BX + 6 + k * 11, H + 0.27, lz);
      for (const pz of [BZ + 1, BZ + 1.5]) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, W, 8), paintM('#5a6a5a')); pp.rotation.z = Math.PI / 2; pp.position.set(BX + W / 2, H - 0.1, pz); scene.add(pp); }
      // divider between the two pods + the pod fronts (fence with a barred gate each)
      box(0.4, H, D - 8, conc, BX + W / 2, H / 2 + 0.3, BZ + 8 + (D - 8) / 2, true);
      const gates = {};
      for (const [pod, px0] of [['m', BX], ['f', BX + W / 2]]) {
        const gx = px0 + W / 4, gw = 3;
        for (const [a, b] of [[px0 + 0.2, gx - gw / 2], [gx + gw / 2, px0 + W / 2 - 0.2]]) { const len = b - a; for (let k = 0; k <= len / 0.35; k++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, H, 6), barMat); bar.position.set(a + k * 0.35, H / 2 + 0.3, BZ + 8); scene.add(bar); } city.solid(a, BZ + 7.85, b, BZ + 8.15, H, 'bldg'); box(len, 0.08, 0.08, barMat, (a + b) / 2, H * 0.55, BZ + 8); }
        const door = new THREE.Group(); for (let k = 0; k < 9; k++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, H, 6), barMat); bar.position.set(gx - gw / 2 + 0.15 + k * 0.34, H / 2 + 0.3, BZ + 8); door.add(bar); } const rl = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.1, 0.1), barMat); rl.position.set(gx, H * 0.55, BZ + 8); door.add(rl); scene.add(door);
        gates[pod] = { x: gx, z: BZ + 7.2, door, solid: city.solid(gx - gw / 2, BZ + 7.85, gx + gw / 2, BZ + 8.15, H, 'cell'), open: false };
        sign(pod === 'm' ? 'POD A · MEN' : 'POD B · WOMEN', gx, H - 0.35, BZ + 7.7, 6, pod === 'm' ? '#1b2a4a' : '#5a1a4a', '#ffffff', Math.PI);
        box(W / 2 - 1, 0.02, 19.5, paintM(pod === 'm' ? '#59708f' : '#8a6a8f'), px0 + W / 4, 0.33, BZ + 18);   // pod floor colour
        // dayroom: steel tables with stools, a wall phone
        for (const tz of [BZ + 14, BZ + 21]) { box(2.6, 0.1, 1.2, barMat, gx, 1.0, tz); box(0.25, 0.7, 0.25, barMat, gx, 0.65, tz); city.solid(gx - 1.3, tz - 0.6, gx + 1.3, tz + 0.6, 1.1, 'wall'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 10), barMat); st.position.set(gx + sx * 0.8, 0.55, tz + sz * 1.0); scene.add(st);
          furnitureSeat(st.position.x, st.position.z, .8, sz > 0 ? Math.PI : 0, 'stool', 'jail', .33);
         } }
        box(0.4, 0.6, 0.15, paintM('#222'), pod === 'm' ? px0 + 0.4 : px0 + W / 2 - 0.4, 1.6, BZ + 12);
      }
      // TV on the divider (both pods can see it)
      for (const sx of [-1, 1]) { box(0.08, 1.1, 1.9, paintM('#111'), BX + W / 2 + sx * 0.25, 2.6, BZ + 16); box(0.02, 0.9, 1.7, new THREE.MeshBasicMaterial({ color: '#3a7aff' }), BX + W / 2 + sx * 0.3, 2.6, BZ + 16); }
      // cells along the back wall of each pod: 3 each, yours is the first in your pod
      JUSTICE.jailCells = [...cellRow(BX + 2, BZ + D - 6, 3, 6, 5.6, 'jail'), ...cellRow(BX + W / 2 + 2, BZ + D - 6, 3, 6, 5.6, 'jail')];
      // booking corridor: desk, bench, the stairs up to the lobby
      box(5, 1.1, 1.1, paintM('#2a3a5a'), BX + 8, 0.85, BZ + 3.2, true); box(5.3, 0.08, 1.3, paintM('#d8dde6'), BX + 8, 1.44, BZ + 3.2);
      box(4, 0.45, 0.8, paintM('#4a4a50'), BX + W - 8, 0.55, BZ + 1.2, true);
      for (const offset of [-1.2, 0, 1.2]) furnitureSeat(BX + W - 8 + offset, BZ + 1.2, .775, 0, 'bench', 'jail', .3, .87);
      const stairs = { x: BX + W / 2, z: BZ + 2.2 };
      for (let k = 0; k < 6; k++) box(3.2, 0.22 + k * 0.22, 0.45, paintM('#9a9a9e'), stairs.x, 0.3 + (0.22 + k * 0.22) / 2, BZ + 0.25 + (5 - k) * 0.45);
      sign('↑ STAIRS · LOBBY', stairs.x, H - 0.4, BZ + 0.3, 5, '#ffd60a', '#120a1c', 0);
      sign(N.pd + ' · HOLDING · B1', BX + 8, H - 0.4, BZ + 0.3, 8, '#1b2a4a', '#ffffff', 0);
      // lights only burn while you're down here
      JUSTICE.baseLights = []; for (const lx of [BX + 11, BX + 33]) { const l = new THREE.PointLight('#eef6ff', 0, 30, 1.2); l.position.set(lx, H - 0.5, BZ + 16); scene.add(l); JUSTICE.baseLights.push(l); } { const l = new THREE.PointLight('#eef6ff', 0, 26, 1.2); l.position.set(BX + W / 2, H - 0.5, BZ + 4); scene.add(l); JUSTICE.baseLights.push(l); }
      JUSTICE.base = { BX, BZ, W, D, stairs, gates, inside: (x, z) => x > BX - 1 && x < BX + W + 1 && z > BZ - 1 && z < BZ + D + 1 };
      JUSTICE.jailExit = { x: L.x0 + 4, z: L.z0 + 32 };
      const g = makePerson(Object.assign({}, GUARD_LOOK, { topCol: '#1b2a4a', pants: '#1b2a4a', capCol: '#1b2a4a' })); scene.add(g.root); const t = tagSprite('OFFICER DIAZ', '#1b2a4a', '#ffffff', 2); t.position.y = 2.25; g.root.add(t);
      JUSTICE.guardsJ.push({ p: g, x: BX + 4, z: BZ + 5.4, x0: BX + 4, x1: BX + W - 4, dir: 1 });
      // two people in each pod, the right gender for it
      JUSTICE.jInmates = [];
      const NM = { m: ['DRE', 'BIG T', 'SMOKEY', 'LIL RAY'], f: ['KEISHA', 'TINA', 'MAMA JO', 'LEXI'] };
      for (const pod of ['m', 'f']) for (let k = 0; k < 2; k++) { const fem = pod === 'f', p = makePerson(Object.assign({}, JUMPSUIT, { body: fem ? 'female' : 'male', skin: (k * 3 + (fem ? 1 : 4)) % 6, hair: fem ? ['long', 'bun', 'ponytail'][k] : ['fade', 'twists'][k] })); scene.add(p.root); const tg = tagSprite(NM[pod][k], '#3a2a1a', '#ff9a3a', 1.6); tg.position.y = 2.2; p.root.add(tg);
        const cell = JUSTICE.jailCells[(pod === 'f' ? 3 : 0) + 1 + k], x = cell.cx, z = cell.cz; JUSTICE.jInmates.push({ p, pod, cell, x, z, tx: x, tz: z, tag: NM[pod][k] }); }
    }
    // BLOCK STATE PRISON on block (4,4)
    { const L = B_PRISON, x0 = L.x0 + 2, z0 = L.z0 + 2, S = city.B - 4, H = 6, wallM = new THREE.MeshStandardMaterial({ color: '#9a9488', roughness: 0.95 });
      const yard = new THREE.Mesh(new THREE.BoxGeometry(S, 0.1, S), new THREE.MeshStandardMaterial({ color: '#b8ad98', roughness: 1 })); yard.position.set(x0 + S / 2, 0.3, z0 + S / 2); scene.add(yard);
      const wall = (ax, az, bx, bz) => { const w = Math.hypot(bx - ax, bz - az), m = new THREE.Mesh(new THREE.BoxGeometry(ax === bx ? 1 : w, H, az === bz ? 1 : w), wallM); m.position.set((ax + bx) / 2, H / 2 + 0.3, (az + bz) / 2); m.castShadow = true; scene.add(m); city.solid(Math.min(ax, bx) - 0.5, Math.min(az, bz) - 0.5, Math.max(ax, bx) + 0.5, Math.max(az, bz) + 0.5, H, 'bldg');
        const wire = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 6, 12), barMat); for (let k = 0; k < Math.floor(w / 1.2); k++) { const r = wire.clone(); const t = k / Math.floor(w / 1.2); r.position.set(ax + (bx - ax) * t, H + 0.65, az + (bz - az) * t); r.rotation.y = ax === bx ? 0 : Math.PI / 2; scene.add(r); } };
      const gx = x0 + S / 2; wall(x0, z0, gx - 4, z0); wall(gx + 4, z0, x0 + S, z0); wall(x0, z0 + S, x0 + S, z0 + S); wall(x0, z0, x0, z0 + S); wall(x0 + S, z0, x0 + S, z0 + S);
      const gate = new THREE.Group(); for (let b = 0; b < 24; b++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, H, 6), barMat); bar.position.set(gx - 4 + b / 3, H / 2 + 0.3, z0); gate.add(bar); } scene.add(gate);
      const gateSolid = city.solid(gx - 4, z0 - 0.4, gx + 4, z0 + 0.4, H, 'cell');
      sign(N.prison, gx, H + 2.2, z0 - 0.6, 18, '#3a3a30', '#ffffff', Math.PI);
      // towers at the corners with tower guards
      for (const [tx, tz] of [[x0, z0], [x0 + S, z0], [x0, z0 + S], [x0 + S, z0 + S]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 10, 2.4), wallM); leg.position.set(tx, 5.3, tz); scene.add(leg); const cab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 3.4), new THREE.MeshStandardMaterial({ color: '#6a6a5a' })); cab.position.set(tx, 11.4, tz); scene.add(cab); const g = makePerson(GUARD_LOOK); g.root.position.set(tx, 10.3, tz); scene.add(g.root); JUSTICE.guardsP.push({ p: g, x: tx, z: tz, tower: true }); }
      // cell block along the back wall (6 cells, yours is the first)
      // housing: POD A (men) on the left, POD B (women) on the right, a fence between them, 3 cells each
      JUSTICE.prisonCells = [...cellRow(x0 + 6, z0 + S - 9, 3, 6, 5, 'prison'), ...cellRow(x0 + 32, z0 + S - 9, 3, 6, 5, 'prison')];
      for (const [px, col] of [[x0 + 15, '#59708f'], [x0 + 41, '#8a6a8f']]) { const f = new THREE.Mesh(new THREE.BoxGeometry(19, 0.02, 5), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 })); f.position.set(px, 0.36, z0 + S - 11.5); scene.add(f); }
      /* ===== CELL HOUSE: a roofed, three-storey building over both pods. Ground floor = cells + dayroom; floors 2 and 3 are
         walkable tiers (catwalks with railings in front of the upper cells), reached by switchback stair towers at each end.
         The roof stays on; only the front wall's upper half fades while you're inside so the camera can see you.
         A guard hallway runs down the middle to the glass control booth. ===== */
      { const HZ = z0 + 40, BZ = z0 + S - 0.5, LX = x0 + 0.5, RX = x0 + S - 0.5, MX = (LX + RX) / 2, T1 = 3.6, T2 = 7.2, RH = 10.8;
        const conc = sm('#bdb6a8', 0.92), trim = sm('#5d5f63', 0.5, 0.6), lamp = sm('#fff8e6', 0.5, 0, '#fff4d6'), floorM = sm('#9a9c98', 0.45);
        const wallS = (ax0, az0, ax1, az1, top, minY = 0, tag = 'bldg') => { const s = city.solid(ax0, az0, ax1, az1, top, tag); if (minY > 0) s.minY = minY; return s; };
        const flo = (fx0, fz0, fx1, fz1, y, ramp) => PFLOORS.push(Object.assign({ x0: Math.min(fx0, fx1), x1: Math.max(fx0, fx1), z0: Math.min(fz0, fz1), z1: Math.max(fz0, fz1), y }, ramp || {}));
        const hideG = new THREE.Group(), roofG = new THREE.Group(); scene.add(hideG); scene.add(roofG);
        { const f = new THREE.Mesh(new THREE.BoxGeometry(RX - LX, 0.04, BZ - HZ), floorM); f.position.set(MX, 0.36, (HZ + BZ) / 2); f.receiveShadow = true; scene.add(f); }
        // front wall: ground floor with three entrances, the upper storeys above (fade while you're inside)
        const doors = [[x0 + 13, x0 + 17, 'POD A · MEN'], [x0 + 26.9, x0 + 30.1, 'MAIN HALL'], [x0 + 40, x0 + 44, 'POD B · WOMEN']];
        let px = LX; for (const [a, b] of [...doors, [RX, RX]]) { if (a - px > 0.05) bx(a - px, 3, 0.5, conc, (px + a) / 2, 1.8, HZ, true); px = b; }
        for (const [a, b, lab] of doors) { bx(0.25, 3, 0.7, trim, a, 1.8, HZ, false); bx(0.25, 3, 0.7, trim, b, 1.8, HZ, false); hideG.add(sign(lab, (a + b) / 2, 3.75, HZ - 0.3, Math.max(3.2, b - a + 0.6), '#2a2e36', '#ffd60a', Math.PI)); }
        const upM = new THREE.MeshStandardMaterial({ color: '#bdb6a8', roughness: 0.92, transparent: true, opacity: 1 });
        { const up = new THREE.Mesh(new THREE.BoxGeometry(RX - LX, RH - 3.3, 0.5), upM); up.position.set(MX, 3.3 + (RH - 3.3) / 2, HZ); up.castShadow = true; up.userData.dynamic = true; scene.add(up); wallS(LX, HZ - 0.25, RX, HZ + 0.25, RH + 0.5, 3.0);
          for (const wy of [5.4, 9.0]) for (let sx = LX + 3; sx < RX - 2; sx += 4.2) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.6, 0.06), sm('#1d2530', 0.2, 0.3)); w.position.set(sx, wy, HZ - 0.28); hideG.add(w); }
          for (let k = 0; k < 4; k++) { const band = new THREE.Mesh(new THREE.BoxGeometry(RX - LX + 0.1, 0.18, 0.56), trim); band.position.set(MX, [3.45, T1 + 3.3, RH][k] || RH, HZ); if (k < 3) hideG.add(band); }
          hideG.add(sign('CELL HOUSE', MX, RH - 0.9, HZ - 0.3, 9, '#2a2e36', '#ffffff', Math.PI)); }
        // the outer prison walls are only 6 m: carry the cell house sides and back up to the roof
        bx(1, RH - 6.3, BZ - HZ + 0.5, conc, x0, 6.3 + (RH - 6.3) / 2, (HZ + BZ) / 2, false); wallS(x0 - 0.5, HZ, x0 + 0.5, z0 + S + 0.5, RH + 0.5, 3.0);
        bx(1, RH - 6.3, BZ - HZ + 0.5, conc, x0 + S, 6.3 + (RH - 6.3) / 2, (HZ + BZ) / 2, false); wallS(x0 + S - 0.5, HZ, x0 + S + 0.5, z0 + S + 0.5, RH + 0.5, 3.0);
        bx(S + 1, RH - 6.3, 1, conc, x0 + S / 2, 6.3 + (RH - 6.3) / 2, z0 + S, false); wallS(x0, z0 + S - 0.5, x0 + S, z0 + S + 0.5, RH + 0.5, 3.0);
        // the roof: slab, parapet, rooftop units, a skylight strip — always on
        { const r = new THREE.Mesh(new THREE.BoxGeometry(RX - LX + 1.6, 0.4, BZ - HZ + 1.6), sm('#4f5054', 0.9)); r.position.set(MX, RH + 0.2, (HZ + BZ) / 2); r.castShadow = true; r.receiveShadow = true; roofG.add(r);
          for (const [w, d, x, z] of [[RX - LX + 1.6, 0.4, MX, HZ - 0.6], [RX - LX + 1.6, 0.4, MX, BZ + 0.6], [0.4, BZ - HZ + 1.6, LX - 0.6, (HZ + BZ) / 2], [0.4, BZ - HZ + 1.6, RX + 0.6, (HZ + BZ) / 2]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, d), conc); p.position.set(x, RH + 0.8, z); roofG.add(p); }
          for (const [ax, az] of [[x0 + 12, HZ + 6], [x0 + 44, HZ + 10], [x0 + 30, HZ + 13]]) { const u = new THREE.Mesh(new THREE.BoxGeometry(3, 1.4, 2.2), sm('#8c9096', 0.6, 0.4)); u.position.set(ax, RH + 1.1, az); u.castShadow = true; roofG.add(u); const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 16), sm('#3a3c40', 0.5, 0.5)); fan.position.set(ax, RH + 1.85, az); roofG.add(fan); }
          const sky = new THREE.Mesh(new THREE.BoxGeometry(RX - LX - 8, 0.1, 1.6), sm('#9fc6e0', 0.15, 0.3)); sky.position.set(MX, RH + 0.45, (HZ + BZ) / 2); roofG.add(sky); }
        for (const lz of [HZ + 3.2, HZ + 6.5]) bx(RX - LX - 3, 0.08, 0.35, lamp, MX, RH - 0.25, lz, false);
        // guard hallway: full-height walls, barred sally-port gates (locked) into each pod, control booth, infirmary at the end
        for (const X of [x0 + 26, x0 + 31]) { bx(0.4, RH - 0.3, 4.75, conc, X, (RH + 0.3) / 2, HZ + 2.62, true); bx(0.4, RH - 0.3, BZ - (HZ + 7), conc, X, (RH + 0.3) / 2, (HZ + 7 + BZ) / 2, true); bx(0.4, RH - 3.3, 2, conc, X, 3.3 + (RH - 3.3) / 2, HZ + 6, false); wallS(X - 0.2, HZ + 5, X + 0.2, HZ + 7, RH, 3.0);
          for (let k = 0; k <= 6; k++) cyl(0.035, 3, barMat, X, 1.8, HZ + 5.05 + k * 0.32); city.solid(X - 0.15, HZ + 5, X + 0.15, HZ + 7, 3, 'cell'); }
        for (const sx of [x0 + 26.6, x0 + 30.4]) bx(0.12, 0.01, BZ - HZ - 1, sm('#e8c21a', 0.6), sx, 0.38, (HZ + BZ) / 2, false);
        for (let lz = HZ + 2; lz < BZ - 1; lz += 4) bx(1.2, 0.06, 0.4, lamp, x0 + 28.5, 3.4, lz, false);
        { const cz = HZ + 13, glass = new THREE.MeshPhysicalMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
          bx(4.6, 1.1, 4, trim, x0 + 28.5, 0.85, cz, false); city.solid(x0 + 26.2, cz - 2, x0 + 30.8, cz + 2, 2.8, 'wall');
          const g = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.5, 3.9), glass); g.position.set(x0 + 28.5, 2.15, cz); scene.add(g); bx(4.8, 0.15, 4.2, trim, x0 + 28.5, 2.95, cz, false);
          for (let k = 0; k < 3; k++) bx(0.7, 0.45, 0.05, sm('#123', 0.3, 0, '#3ad1ff'), x0 + 27.3 + k * 1.2, 1.75, cz - 1.2, false);
          sign('CONTROL', x0 + 28.5, 3.35, cz - 2.1, 3, '#7a1010', '#ffffff', Math.PI);
          const co = makePerson(GUARD_LOOK); scene.add(co.root); posePerson(co, 'sit', 0, { x: x0 + 28.5, z: cz + 0.4, yaw: Math.PI, seat: 0.82 }, 0.3); const t = tagSprite('C.O. REYES', '#3a3a30', '#ffffff', 2); t.position.y = 2.25; co.root.add(t); }
        bx(1.6, 2.5, 0.06, sm('#d7dde3', 0.5), x0 + 28.5, 1.6, BZ - 0.25, false); sign('INFIRMARY', x0 + 28.5, 3.2, BZ - 0.3, 3, '#ffffff', '#c1121f', Math.PI);
        // dayroom: steel tables with stools, a TV on each pod's hallway wall
        for (const tx of [x0 + 10, x0 + 21, x0 + 36, x0 + 47]) { cyl(0.75, 0.06, trim, tx, 1.05, HZ + 4); cyl(0.12, 0.7, trim, tx, 0.7, HZ + 4); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6; const sx = tx + Math.sin(a) * 1.15, sz = HZ + 4 + Math.cos(a) * 1.15;
          cyl(0.2, 0.5, trim, sx, 0.6, sz);
          furnitureSeat(sx, sz, .85, a + Math.PI, 'stool', 'prison', .37);
         } city.solid(tx - 0.8, HZ + 3.2, tx + 0.8, HZ + 4.8, 1.1, 'prop'); JUSTICE.wipeTables.push({ x: tx, z: HZ + 4, top: 1.085, round: 0.4 }); }
        for (const [tx, s] of [[x0 + 25.75, -1], [x0 + 31.25, 1]]) { bx(0.08, 0.9, 1.6, sm('#0b0b10', 0.3), tx, 2.6, HZ + 2.5, false); bx(0.02, 0.78, 1.45, sm('#113', 0.3, 0, '#4fa3ff'), tx + s * 0.05, 2.6, HZ + 2.5, false); }
        // each pod: cells on floors 2 + 3, catwalks with railings, and a switchback stair tower against the outer wall
        const zf = z0 + S - 9, CZ0 = zf - 1.6;   // cell fronts; catwalks run zf-1.6 .. zf
        for (const [cx0, xo, s, c1] of [[x0 + 6, x0 + 0.6, 1, x0 + 25.8], [x0 + 32, x0 + S - 0.6, -1, x0 + 31.2]]) { const n = 3, w = 6, cA = Math.min(xo, c1), cB = Math.max(xo, c1), cm = (cA + cB) / 2, cl = cB - cA;
          bx(n * w, RH - 3.45, 0.3, conc, cx0 + n * w / 2, 3.45 + (RH - 3.45) / 2, zf + 5, false);
          for (const ty of [T1, T2]) {
            if (ty === T2) bx(n * w, 0.15, 5, sm('#8a8a86', 0.8), cx0 + n * w / 2, ty - 0.075, zf + 2.5, false);
            for (let k = 0; k <= n; k++) bx(0.3, 3.45, 5, conc, cx0 + k * w, ty + 1.72, zf + 2.5, false);
            for (let k = 0; k < n; k++) { for (let b = 0; b < 18; b++) cyl(0.03, 3.2, barMat, cx0 + k * w + 0.2 + b * 0.32, ty + 1.6, zf); bx(w, 0.08, 0.08, barMat, cx0 + k * w + w / 2, ty + 1.75, zf, false);
              bx(0.9, 0.15, 2, sm('#6f7a86', 0.6), cx0 + k * w + 1.2, ty + 0.5, zf + 3.6, false);
              furnitureSeat(cx0 + k * w + 1.2, zf + 3.55, ty + .575, Math.PI / 2, 'bunk', 'prison', ty);
              bx(0.5, 0.45, 0.45, sm('#e8e8e8', 0.4), cx0 + k * w + w - 0.8, ty + 0.25, zf + 4.4, false);
              const pl2 = sign('C-' + (ty === T1 ? 2 : 3) + (s > 0 ? 'A' : 'B') + (k + 1), cx0 + k * w + w / 2, ty + 3.05, zf - 0.05, 1.2, '#1b2a4a', '#ffffff', Math.PI); }
            wallS(cx0, zf - 0.12, cx0 + n * w, zf + 0.12, ty + 3.4, ty - 0.3);   // locked cell fronts
            // catwalk slab + railing (posts, mid + top rail) + a lamp strip underneath
            bx(cl, 0.15, 1.6, trim, cm, ty - 0.075, zf - 0.8, false); flo(cA, CZ0, cB, zf, ty);
            const r0 = s > 0 ? xo + 4.95 : c1, r1 = s > 0 ? c1 : xo - 4.95, rm = (r0 + r1) / 2, rl = r1 - r0;
            bx(rl, 0.06, 0.06, barMat, rm, ty + 1.05, CZ0 + 0.02, false); bx(rl, 0.05, 0.05, barMat, rm, ty + 0.55, CZ0 + 0.02, false);
            for (let x = r0; x <= r1 + 0.01; x += 1.5) bx(0.06, 1.05, 0.06, barMat, x, ty + 0.52, CZ0 + 0.02, false);
            wallS(r0, CZ0 - 0.1, r1, CZ0 + 0.1, ty + 1.1, ty - 0.3);
            const e0 = Math.min(xo, cx0), e1 = Math.max(xo, s > 0 ? cx0 : cx0 + n * w); wallS(s > 0 ? xo : cx0 + n * w, zf - 0.1, s > 0 ? cx0 : xo, zf + 0.1, ty + 1.2, ty - 0.3); void e0; void e1;
            bx(cl - 1, 0.05, 0.25, lamp, cm, ty - 0.18, zf - 0.8, false);
          }
          // stair tower: lane A ground→2 (rises toward the cells), lane B 2→3 (rises back toward the front), floor-3 walkway over lane A + landing
          const A0 = xo, A1 = xo + s * 2.4, B0 = xo + s * 2.5, B1 = xo + s * 4.9, Z0 = z0 + 41.6, Z1 = CZ0, steps = 14, run = (Z1 - Z0) / steps;
          for (let k = 0; k < steps; k++) { const za = Z0 + k * run, zb = za + run;
            const ya = 0.37 + (T1 - 0.37) * (k + 1) / steps; bx(2.4, 0.12, run + 0.02, trim, (A0 + A1) / 2, ya - 0.06, (za + zb) / 2, false);
            const yb = T2 - (T2 - T1) * k / steps; bx(2.4, 0.12, run + 0.02, trim, (B0 + B1) / 2, yb - 0.06, (za + zb) / 2, false); }
          for (const [ya, yb, xx] of [[0.37, T1, (A0 + A1) / 2], [T2, T1, (B0 + B1) / 2]]) { const len = Math.hypot(Z1 - Z0, yb - ya), st = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.25, len), trim); st.position.set(xx, (ya + yb) / 2 - 0.25, (Z0 + Z1) / 2); st.rotation.x = Math.atan2(yb - ya, Z1 - Z0) * -1; scene.add(st); }
          flo(A0, Z0, A1, Z1, 0, { ramp: true, za: Z0, zb: Z1, ya: 0.37, yb: T1 });
          flo(B0, Z0, B1, Z1, 0, { ramp: true, za: Z0, zb: Z1, ya: T2, yb: T1 });
          bx(2.4, 0.15, Z1 - Z0, trim, (A0 + A1) / 2, T2 - 0.075, (Z0 + Z1) / 2, false); flo(A0, Z0, A1, Z1, T2);
          bx(4.9, 0.15, 1.2, trim, (A0 + B1) / 2, T2 - 0.075, Z0 - 0.6, false); flo(A0, Z0 - 1.2, B1, Z0, T2);
          bx(4.9, 0.15, 1.2, trim, (A0 + B1) / 2, T1 - 0.075, Z1 + 0.0, false);
          // divider between the lanes (doubles as the floor-3 walkway rail), outer rail of lane B, block under lane B, landing rails
          const D = xo + s * 2.45; bx(0.1, T2 + 1.1, Z1 - Z0, sm('#7d828a', 0.5, 0.4), D, (T2 + 1.1) / 2 + 0.2, (Z0 + Z1) / 2, false); wallS(D - 0.06, Z0, D + 0.06, Z1, T2 + 1.2);
          for (let z = Z0; z <= Z1 + 0.01; z += 1.45) bx(0.06, T2 + 1.1, 0.06, barMat, B1 + s * 0.05, (T2 + 1.1) / 2 + 0.2, z, false);
          bx(0.06, 0.06, Z1 - Z0, barMat, B1 + s * 0.05, T2 + 1.1, (Z0 + Z1) / 2, false); bx(0.06, 0.06, Z1 - Z0, barMat, B1 + s * 0.05, T1 + 1.05, (Z0 + Z1) / 2, false);
          wallS(Math.min(B1, B1 + s * 0.1), Z0 - 1.2, Math.max(B1, B1 + s * 0.1), Z1, T2 + 1.2);
          wallS(Math.min(B0, B1), Z0, Math.max(B0, B1), Z1, 3.0);
          wallS(Math.min(A0, B1), Z0 - 1.3, Math.max(A0, B1), Z0 - 1.15, T2 + 1.1, T2 - 0.3); bx(4.9, 0.06, 0.06, barMat, (A0 + B1) / 2, T2 + 1.05, Z0 - 1.2, false);
          sign('STAIRS · FLOORS 2-3', (A0 + A1) / 2, 2.9, Z0 - 0.3, 2.4, '#2a2e36', '#ffd60a', Math.PI);
        }
        // inside: the front wall's upper storeys turn see-through (still there, just ghosted) instead of vanishing
        const fade = { get visible() { return hideG.visible; }, set visible(v) { hideG.visible = v; upM.opacity = v ? 1 : 0.38; upM.depthWrite = v; } };
        INTERIORS.push({ cx: MX, fz: HZ, D: BZ - HZ, h: 6, w: RX - LX, roof: fade, glassMats: [], inside: (x, z) => x > LX && x < RX && z > HZ + 0.3 && z < BZ });
        // INTERIOR LIGHTING: hanging fluorescent fixtures over the dayroom, a light in every cell, lamps along each tier,
        // plus a fill light so the block is never pitch black at night (real lights are pooled to the nearest ones, so these cost nothing far away)
        { const hot = sm('#fff8e6', 0.5, 0, '#fff4d6'); hot.emissiveIntensity = 2.4; hot.userData.noBake = true;
          for (const fx of [x0 + 10, x0 + 21, x0 + 36, x0 + 47]) for (const fz of [HZ + 4, HZ + 9.5]) { bx(2.6, 0.12, 0.45, trim, fx, 6.2, fz, false); bx(2.5, 0.04, 0.34, hot, fx, 6.12, fz, false); for (const ox of [-1, 1]) cyl(0.012, RH - 6.3, barMat, fx + ox * 1.1, (RH + 6.2) / 2, fz); }
          for (const c of JUSTICE.prisonCells) { bx(0.9, 0.05, 0.3, hot, c.cx, 3.25, c.cz + 0.6, false); }
          for (const [cx0] of [[x0 + 6], [x0 + 32]]) for (const ty of [T1, T2]) for (let k = 0; k < 3; k++) bx(0.9, 0.05, 0.3, hot, cx0 + k * 6 + 3, ty + 3.25, zf + 2.6, false);
          JUSTICE.pLights = [];
          const L = (x, y, z, i, d) => { const l = new THREE.PointLight('#fff1d8', 0, d, 1.4); l.position.set(x, y, z); l.userData.on = i; scene.add(l); JUSTICE.pLights.push(l); };
          for (const fx of [x0 + 10, x0 + 21, x0 + 36, x0 + 47]) L(fx, 5.6, HZ + 7, 3.2, 22);
          for (const cx0 of [x0 + 15, x0 + 41]) { L(cx0, 3.1, zf + 1.5, 2.6, 16); L(cx0, T1 + 2.9, zf - 0.6, 2.4, 14); L(cx0, T2 + 2.9, zf - 0.6, 2.4, 14); }
          L(x0 + 28.5, 3.1, HZ + 9, 2.2, 16); L(x0 + 28.5, 3.1, BZ - 4, 2, 14);
          JUSTICE.pFill = new THREE.AmbientLight('#ffeedd', 0); scene.add(JUSTICE.pFill);
          JUSTICE.cellHouse = { inside: (x, z) => x > LX && x < RX && z > HZ + 0.3 && z < BZ }; }
      }
      /* ===== VISITATION: a hallway in from the yard, four booths with glass partitions and handset phones. Sit down (USE) and someone comes to see you. ===== */
      { const VX0 = x0 + 44, VX1 = x0 + S - 0.5, VZ0 = z0 + 20.5, VZ1 = z0 + 29.5, VH = 4, GZ = z0 + 26.5, wv = sm('#d2cbbd', 0.9), trim = sm('#5d5f63', 0.5, 0.6), roofV = new THREE.Group(); scene.add(roofV);
        { const f = new THREE.Mesh(new THREE.BoxGeometry(VX1 - VX0, 0.04, VZ1 - VZ0), sm('#c9ccd2', 0.5)); f.position.set((VX0 + VX1) / 2, 0.37, (VZ0 + VZ1) / 2); scene.add(f); }
        bx(0.4, VH, 1.3, wv, VX0, 0.3 + VH / 2, VZ0 + 0.65, true); bx(0.4, VH, VZ1 - (VZ0 + 3.7), wv, VX0, 0.3 + VH / 2, (VZ0 + 3.7 + VZ1) / 2, true); bx(0.4, VH - 3, 2.4, wv, VX0, 3.3 + (VH - 3) / 2, VZ0 + 2.5, false);
        bx(VX1 - VX0, VH, 0.4, wv, (VX0 + VX1) / 2, 0.3 + VH / 2, VZ1, true);
        bx(VX1 - VX0, 1.6, 0.4, wv, (VX0 + VX1) / 2, 1.1, VZ0, true);
        { const up = new THREE.Mesh(new THREE.BoxGeometry(VX1 - VX0, VH - 1.6, 0.4), wv); up.position.set((VX0 + VX1) / 2, 1.9 + (VH - 1.6) / 2, VZ0); roofV.add(up);
          const r = new THREE.Mesh(new THREE.BoxGeometry(VX1 - VX0 + 0.8, 0.3, VZ1 - VZ0 + 0.8), sm('#55565a', 0.9)); r.position.set((VX0 + VX1) / 2, VH + 0.45, (VZ0 + VZ1) / 2); r.castShadow = true; scene.add(r); }
        sign('VISITATION', VX0 - 0.25, 3.75, VZ0 + 2.5, 3.4, '#1b3a5a', '#ffffff', -Math.PI / 2);
        bx(VX1 - VX0 - 2, 0.06, 0.3, sm('#fff8e6', 0.5, 0, '#fff4d6'), (VX0 + VX1) / 2, VH + 0.1, VZ0 + 3, false); bx(VX1 - VX0 - 2, 0.06, 0.3, sm('#fff8e6', 0.5, 0, '#fff4d6'), (VX0 + VX1) / 2, VH + 0.1, VZ1 - 1.5, false);
        // the partition: knee wall, counter ledges both sides, thick glass, wall above
        const PX0 = VX0 + 0.2; bx(VX1 - PX0, 0.8, 0.25, wv, (PX0 + VX1) / 2, 0.7, GZ, false); bx(VX1 - PX0, 1.7, 0.25, wv, (PX0 + VX1) / 2, 3.45, GZ, false);
        for (const s of [-1, 1]) bx(VX1 - PX0, 0.06, 0.45, sm('#8a8f96', 0.4, 0.5), (PX0 + VX1) / 2, 1.12, GZ + s * 0.33, false);
        { const g = new THREE.Mesh(new THREE.PlaneGeometry(VX1 - PX0, 1.5), new THREE.MeshPhysicalMaterial({ color: '#d6efff', transparent: true, opacity: 0.22, roughness: 0.03, depthWrite: false, side: THREE.DoubleSide })); g.position.set((PX0 + VX1) / 2, 1.85, GZ); scene.add(g); }
        city.solid(PX0, GZ - 0.15, VX1, GZ + 0.15, VH, 'wall');
        for (const dx of [x0 + 46, x0 + 48.8, x0 + 51.6, x0 + 54.4]) { bx(0.08, 1.7, VZ1 - (GZ - 1.9), sm('#4a5a6a', 0.6), dx, 1.15, (GZ - 1.9 + VZ1) / 2, false); city.solid(dx - 0.06, GZ - 1.9, dx + 0.06, VZ1, 1.7, 'wall'); }
        bx(1.2, 2.4, 0.05, sm('#5a4a3a', 0.7), x0 + 50.2, 1.5, VZ1 - 0.23, false); sign('VISITORS', x0 + 50.2, 3.0, VZ1 - 0.26, 2, '#1b3a5a', '#ffffff', Math.PI);
        const yardOK = () => mode === 'prison' && JUSTICE.phase === 'yard' && state === 'play';
        JUSTICE.visitationBooths = Array.from({ length: 4 }, (_, i) => ({ x: x0 + 47.4 + i * 2.8, inmateZ: GZ - .9, visitorZ: GZ + .9 }));
        const VISITORS = [
          { name: 'AUNTIE RAE', look: { body: 'female', hair: 'bun', skin: 3, top: 'jacket', topCol: '#b03a6a', pants: '#2a2a3a' }, lines: ['Baby, are you eating in here?', 'I put something on your books. Stay out the way.'], give: () => { if (ctx.creditBooks) ctx.creditBooks(150); else SAVE.cash += 150; return '💵 Auntie Rae put $150 on your books'; } },
          { name: 'ATTY. GOLDMAN', look: { skin: 0, hair: 'fade', top: 'suit', topCol: '#1d2433', pants: '#1d2433', shoes: '#111' }, lines: ['I filed a motion this morning.', 'Keep your record clean and I can get time knocked off.'], give: () => { const C = SAVE.custody, cut = Math.min(90, C.left * 0.25); C.left -= cut; return `⚖ Your lawyer's motion went through · -${fmtT(cut)}`; } },
          { name: 'COUSIN DRE', look: { skin: 4, hair: 'twists', top: 'hoodie', topCol: '#2a6a3a', pants: '#3a3a44' }, lines: ['The block is still yours, I got it locked down.', 'Hold your head. We outside when you touch down.'], give: () => { if (ctx.creditBooks) ctx.creditBooks(250); else SAVE.cash += 250; return '💵 Dre slipped $250 into your commissary'; } },
          { name: 'LIL SIS', look: { body: 'female', hair: 'ponytail', skin: 2, top: 'hoodie', topCol: '#7a4ad8', pants: '#2a2a3a' }, lines: ['I drew you a picture!', 'Hurry up and come home, okay?'], give: () => { SAVE.custody.left = Math.max(1, SAVE.custody.left - 20); return '💜 Good-behavior credit · -0:20'; } },
        ];
        const MY = ['Appreciate you for coming.', "I'm good in here, for real.", 'Tell everybody I said wassup.', "I'll be home soon."];
        for (let i = 0; i < 4; i++) { const bx2 = x0 + 47.4 + i * 2.8;
          cyl(0.22, 0.45, trim, bx2, 0.6, GZ - 0.9); cyl(0.22, 0.45, trim, bx2, 0.6, GZ + 0.9);
          for (const s of [-1, 1]) { bx(0.1, 0.24, 0.08, sm('#111', 0.4), bx2 - 0.95, 1.65, GZ + s * 0.18, false); bx(0.04, 0.5, 0.04, sm('#111', 0.4), bx2 - 0.95, 1.3, GZ + s * 0.2, false); }
          sign(String(i + 1), bx2, 2.85, GZ - 0.14, 0.7, '#1b3a5a', '#ffffff', Math.PI);
          JUSTICE.fit.push({ kind: 'visit', label: 'VISITATION · SIT DOWN', x: bx2, z: GZ - 0.9, yaw: 0, r: 1.1, y0: 0.3, seat: 0.84, ok: () => yardOK() && !ctx.visitBoothBusy?.(i), run: {
            start(A) { A.pose = 'sit'; if ((JUSTICE.visitCd || 0) > 0) { A.msg = `No visitors on the list right now · next visit in ${fmtT(JUSTICE.visitCd)}`; A.none = true; return; }
              const V = VISITORS[Math.floor(Math.random() * VISITORS.length)], p = makePerson(Object.assign({}, V.look)); scene.add(p.root); const tg = tagSprite(V.name, '#1b3a5a', '#ffffff', 1.6); tg.position.y = 2.2; p.root.add(tg);
              A.vis = { V, p, said: 0 }; p.root.position.set(x0 + 50.2, 0.3, VZ1 - 0.6); },
            update(A, dt) { if (A.none) return A.t > 0.4; const v = A.vis, st = A.st, sx = st.x, sz = GZ + 0.9;
              if (A.t < 1.6) { const k = A.t / 1.6, x = lerp(x0 + 50.2, sx, k), z = lerp(VZ1 - 0.6, sz, Math.min(1, k * 1.4)); v.p.root.rotation.set(0, Math.atan2(sx - x, sz - z) || Math.PI, 0); v.p.root.position.set(x, 0.3, z); animPerson(v.p, 1.4, dt); }
              else { A.pose = 'phone'; posePerson(v.p, 'phone', 0, { x: sx, z: sz, yaw: Math.PI, seat: 0.84 }, 0.3); }
              if (A.t > 2 && v.said === 0) { v.said = 1; chatter.say(v.p, v.V.lines[0]); }
              if (A.t > 4.4 && v.said === 1) { v.said = 2; chatter.say(me(), MY[Math.floor(Math.random() * MY.length)]); }
              if (A.t > 6.6 && v.said === 2) { v.said = 3; chatter.say(v.p, v.V.lines[1]); }
              if (A.t > 9) { A.msg = v.V.give(); JUSTICE.visitCd = 90; save(); return true; } return false; },
            end(A) { if (A.vis) { scene.remove(A.vis.p.root); A.vis = null; } } } }); }
        INTERIORS.push({ cx: (VX0 + VX1) / 2, fz: VZ0, D: VZ1 - VZ0, h: VH, w: VX1 - VX0, roof: roofV, glassMats: [], inside: (x, z) => x > VX0 && x < VX1 && z > VZ0 && z < VZ1 });
      }
      /* ===== YARD GYM (left side): rubber mats, two benches with racks, two pull-up bars, a dumbbell rack ===== */
      { const gx0 = x0 + 3, gx1 = x0 + 15, gz0 = z0 + 17, gz1 = z0 + 27, ok = () => mode === 'prison' && JUSTICE.phase === 'yard' && state === 'play', iron = sm('#2a2c30', 0.35, 0.7), steel = sm('#8d939b', 0.35, 0.6), pad = sm('#7a1d1d', 0.7);
        bx(gx1 - gx0, 0.04, gz1 - gz0, sm('#26282c', 0.95), (gx0 + gx1) / 2, 0.37, (gz0 + gz1) / 2, false);
        sign('YARD GYM', x0 + 9, 3.1, gz0 - 0.2, 3.6, '#26282c', '#ffd60a', Math.PI); bx(0.12, 2.6, 0.12, steel, x0 + 7.2, 1.6, gz0 - 0.15, false); bx(0.12, 2.6, 0.12, steel, x0 + 10.8, 1.6, gz0 - 0.15, false);
        for (const bxp of [x0 + 5, x0 + 8.5]) { const bz0 = z0 + 20;
          bx(0.45, 0.12, 1.4, pad, bxp, 0.69, bz0, false); bx(0.12, 0.34, 0.12, steel, bxp, 0.5, bz0 - 0.55, false); bx(0.12, 0.34, 0.12, steel, bxp, 0.5, bz0 + 0.55, false);
          for (const s of [-1, 1]) { bx(0.08, 1.25, 0.08, steel, bxp + s * 0.55, 0.95, bz0 - 0.62, false); bx(0.14, 0.06, 0.14, steel, bxp + s * 0.55, 1.45, bz0 - 0.55, false); }
          city.solid(bxp - 0.3, bz0 - 0.75, bxp + 0.3, bz0 + 0.75, 0.75, 'prop');
          JUSTICE.fit.push({ kind: 'bench', x: bxp, z: bz0, yaw: 0, y0: 0.3, top: 0.75, ok }); }
        for (const pz of [z0 + 19.5, z0 + 23]) { const px0 = x0 + 12.8;
          for (const s of [-1, 1]) bx(0.12, 2.9, 0.12, steel, px0 + s * 0.75, 1.75, pz, false); cyl(0.035, 1.6, steel, px0, 2.85, pz).rotation.z = Math.PI / 2;
          JUSTICE.fit.push({ kind: 'pullup', x: px0, z: pz, yaw: 0, y0: 0.3, barH: 2.55, ok }); }
        { const rz = z0 + 25.4; bx(3.4, 0.08, 0.6, steel, x0 + 7, 0.95, rz, false); bx(3.4, 0.08, 0.6, steel, x0 + 7, 0.55, rz, false); for (const s of [-1, 1]) bx(0.08, 0.9, 0.6, steel, x0 + 7 + s * 1.65, 0.75, rz, false);
          for (let k = 0; k < 6; k++) for (const ly of [1.05, 0.65]) { const dx = x0 + 5.6 + k * 0.55; cyl(0.06, 0.08, iron, dx, ly, rz - 0.12).rotation.x = Math.PI / 2; cyl(0.06, 0.08, iron, dx, ly, rz + 0.12).rotation.x = Math.PI / 2; }
          city.solid(x0 + 5.2, rz - 0.35, x0 + 8.8, rz + 0.35, 1.1, 'prop');
          for (const cx2 of [x0 + 6, x0 + 8]) JUSTICE.fit.push({ kind: 'curl', x: cx2, z: rz - 1.4, yaw: 0, y0: 0.3, ok }); }
      }
      /* ===== BASKETBALL COURT (middle of the yard): painted half court, regulation-height hoop with a net ===== */
      { const cx = x0 + 29, cz0 = z0 + 15, cz1 = z0 + 30, cw = 15, hz = z0 + 28.6, rimY = 0.3 + 3.05;
        const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), u = 512 / 15, X = (m) => 256 + m * u, Y = (m) => 512 - m * u;   // m from baseline
        g.fillStyle = '#3c6e8f'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#b5523a'; g.fillRect(X(-2.45), Y(5.8), 4.9 * u, 5.8 * u);
        g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.strokeRect(3, 3, 506, 506); g.strokeRect(X(-2.45), Y(5.8), 4.9 * u, 5.8 * u);
        g.beginPath(); g.arc(256, Y(5.8), 1.8 * u, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(X(-6.6), 512); g.lineTo(X(-6.6), Y(1.4)); g.arc(256, Y(1.4), 6.75 * u, Math.PI - Math.acos(6.6 / 6.75), Math.acos(6.6 / 6.75), false); g.lineTo(X(6.6), 512); g.stroke();
        g.beginPath(); g.arc(256, 0, 1.8 * u, 0, Math.PI); g.stroke();
        g.font = '900 34px Impact, sans-serif'; g.fillStyle = 'rgba(255,255,255,.55)'; g.textAlign = 'center'; g.fillText('DREAM STATE', 256, 150);
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        const fl = new THREE.Mesh(new THREE.PlaneGeometry(cw, cz1 - cz0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 })); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0.37, (cz0 + cz1) / 2); fl.receiveShadow = true; scene.add(fl);
        const white = sm('#f4f4f4', 0.5), steel = sm('#5d6168', 0.4, 0.6);
        cyl(0.11, 3.8, steel, cx, 2.2, cz1 + 0.6); bx(0.14, 0.14, 1.3, steel, cx, 3.85, cz1 - 0.05, false); city.solid(cx - 0.2, cz1 + 0.4, cx + 0.2, cz1 + 0.8, 4, 'prop');
        bx(1.8, 1.05, 0.06, white, cx, rimY + 0.55, hz + 0.6, false); bx(0.59, 0.45, 0.07, sm('#c1121f', 0.5), cx, rimY + 0.35, hz + 0.59, false); bx(0.5, 0.36, 0.08, white, cx, rimY + 0.35, hz + 0.585, false);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 8, 24), sm('#ff5a1a', 0.4, 0.5)); rim.rotation.x = Math.PI / 2; rim.position.set(cx, rimY, hz); scene.add(rim);
        bx(0.06, 0.04, 0.36, sm('#ff5a1a', 0.4, 0.5), cx, rimY, hz + 0.42, false);
        const net = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.42, 14, 3, true), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.85 })); net.geometry.translate(0, -0.21, 0); net.position.set(cx, rimY, hz); net.userData.dynamic = true; scene.add(net);
        city.bench(x0 + 38.5, z0 + 22, 0);
        const ok = () => mode === 'prison' && JUSTICE.phase === 'yard' && state === 'play';
        JUSTICE.fit.push({ kind: 'hoops', label: 'SHOOT HOOPS', x: cx, z: hz, r: 0, y0: 0.3, area: { x0: cx - cw / 2, x1: cx + cw / 2, z0: cz0, z1: cz1 }, hoop: { x: cx, y: rimY, z: hz, net }, face: { x: 0, z: -1 }, ok });
      }
      // laundry + rules board + hoop + benches
      const lau = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 7), new THREE.MeshStandardMaterial({ color: '#c9c4b8' })); lau.position.set(x0 + S - 7, 2.3, z0 + 16); scene.add(lau); city.solid(x0 + S - 12, z0 + 12.5, x0 + S - 2, z0 + 19.5, 4, 'bldg'); sign('LAUNDRY', x0 + S - 7, 4.8, z0 + 12.4, 6, '#3a3a30', '#ffffff', Math.PI);
      JUSTICE.laundryDoor = { x: x0 + S - 12.8, z: z0 + 16 }; JUSTICE.laundryBin = { x: x0 + 10, z: z0 + 30 };
      const bin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: '#2a5a9a' })); bin.position.set(JUSTICE.laundryBin.x, 0.85, JUSTICE.laundryBin.z); scene.add(bin);
      const rules = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.6), new THREE.MeshBasicMaterial({ map: rulesTex(), side: THREE.DoubleSide })); rules.position.set(x0 + 20, 2.6, z0 + 8); rules.rotation.y = Math.PI; scene.add(rules); const rp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2, 0.2), barMat); rp.position.set(x0 + 20, 1.2, z0 + 8.1); scene.add(rp);
      for (const [bx2, bz2] of [[x0 + 18, z0 + 33], [x0 + 40, z0 + 33]]) city.bench(bx2, bz2, 0);
      // the weak spot: a stack of crates by the left wall you can climb
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.4), new THREE.MeshStandardMaterial({ color: '#8a6a3a' })); crate.position.set(x0 + 1.4, 1.5, z0 + 30); scene.add(crate); JUSTICE.climb = { x: x0 + 2.5, z: z0 + 30, out: { x: x0 - 3, z: z0 + 30 } };
      // KITCHEN (front left) with a serving window, MESS tables in the middle, WORKSHOP (back right) with the plate press, the JOB BOARD by the rules
      const hut = (cx2, cz2, w, d, col, label, face) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 4, d), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 })); m.position.set(cx2, 2.3, cz2); m.castShadow = true; scene.add(m); city.solid(cx2 - w / 2, cz2 - d / 2, cx2 + w / 2, cz2 + d / 2, 4, 'bldg'); sign(label, cx2, 4.8, cz2 + face * (d / 2 + 0.05), Math.min(w - 1, 6), '#3a3a30', '#ffffff', face > 0 ? 0 : Math.PI); };
      hut(x0 + 8, z0 + 11, 9, 6, '#c9c4b8', 'KITCHEN', 1);
      { const win = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 0.2), new THREE.MeshStandardMaterial({ color: '#2a2a2a' })); win.position.set(x0 + 8, 1.9, z0 + 14.05); scene.add(win); const sill = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.8), barMat); sill.position.set(x0 + 8, 1.3, z0 + 14.4); scene.add(sill); }
      JUSTICE.kitchenWin = { x: x0 + 8, z: z0 + 15.4 };
      JUSTICE.messTables = [];
      for (let k = 0; k < 3; k++) { const tx = x0 + 18 + k * 8, tz = z0 + 38; const top = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 1.6), barMat); top.position.set(tx, 1.05, tz); scene.add(top); for (const sz of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 0.45), barMat); b.position.set(tx, 0.62, tz + sz * 1.2); scene.add(b);
          for (const dx of [-1.38, 0, 1.38]) furnitureSeat(tx + dx, b.position.z, .67, sz > 0 ? Math.PI : 0, 'bench', 'prison', .3);
         } const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), barMat); leg.position.set(tx, 0.65, tz); scene.add(leg); JUSTICE.messTables.push({ x: tx, z: tz - 1.9 }); JUSTICE.wipeTables.push({ x: tx, z: tz, top: 1.115, long: 2.0, deep: 0.5 }); }
      sign('MESS HALL', x0 + 26, 2.6, z0 + 35.4, 5, '#3a3a30', '#ffffff', Math.PI);
      hut(x0 + 51, z0 + 34, 8, 8, '#a8a294', 'WORKSHOP', -1);
      { const press = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 1.2), new THREE.MeshStandardMaterial({ color: '#3a5a7a', metalness: 0.5, roughness: 0.5 })); press.position.set(x0 + 45.6, 1.1, z0 + 34); scene.add(press); const pl2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.45), new THREE.MeshStandardMaterial({ color: '#f2d45a' })); pl2.position.set(x0 + 45.6, 1.95, z0 + 34); scene.add(pl2); }
      JUSTICE.press = { x: x0 + 44.4, z: z0 + 34 };
      { const bd = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3), new THREE.MeshBasicMaterial({ map: textTex('WORK DETAIL', 512, 366, '#2a5a3a', '#ffffff', '900 64px Anton, Impact, sans-serif'), side: THREE.DoubleSide })); bd.position.set(x0 + 27, 2.6, z0 + 8); bd.rotation.y = Math.PI; scene.add(bd); const bp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2, 0.2), barMat); bp.position.set(x0 + 27, 1.2, z0 + 8.1); scene.add(bp); }
      JUSTICE.board = { x: x0 + 27, z: z0 + 9.6 };
      JUSTICE.prison = { x0, z0, S, gate, gateSolid, gx, out: { x: gx, z: z0 - 6 }, tunnelOut: { x: x0 + 11, z: z0 + S + 4 } };
      /* ===== SEGREGATION ("THE HOLE"): two solitary cells with steel doors, front-right of the yard ===== */
      { const sx0 = x0 + 42, sx1 = x0 + 55.5, sz0 = z0 + 1.6, sz1 = z0 + 10.5, H2 = 4, cw = sm('#8a857a', 0.95), steel = sm('#3a3c42', 0.45, 0.7), mid = (sx0 + sx1) / 2;
        bx(sx1 - sx0, 0.04, sz1 - sz0, sm('#6a6a66', 0.9), mid, 0.37, (sz0 + sz1) / 2, false);
        bx(sx1 - sx0, H2, 0.4, cw, mid, 0.3 + H2 / 2, sz0, true); bx(sx1 - sx0, H2, 0.4, cw, mid, 0.3 + H2 / 2, sz1, true);
        bx(0.4, H2, sz1 - sz0, cw, sx0, 0.3 + H2 / 2, (sz0 + sz1) / 2, true); bx(0.4, H2, sz1 - sz0, cw, sx1, 0.3 + H2 / 2, (sz0 + sz1) / 2, true); bx(0.3, H2, sz1 - sz0, cw, mid, 0.3 + H2 / 2, (sz0 + sz1) / 2, true);
        JUSTICE.holeCells = [];
        for (const cx2 of [(sx0 + mid) / 2, (mid + sx1) / 2]) {
          bx(1.3, 2.3, 0.08, steel, cx2, 1.45, sz1 + 0.24, false); bx(0.5, 0.12, 0.06, sm('#111', 0.3), cx2, 2.2, sz1 + 0.29, false); bx(0.3, 0.06, 0.1, steel, cx2 + 0.45, 1.4, sz1 + 0.3, false);
          bx(2.2, 0.35, 0.9, sm('#55575c', 0.8), cx2 - 1.6, 0.55, sz0 + 1, false); bx(0.5, 0.45, 0.5, sm('#d9d9d9', 0.4, 0.3), cx2 + 2.2, 0.55, sz0 + 0.7, false);
          JUSTICE.holeCells.push({ x: cx2, z: (sz0 + sz1) / 2 + 0.8 }); }
        const roofG = new THREE.Group(); scene.add(roofG); { const r = new THREE.Mesh(new THREE.BoxGeometry(sx1 - sx0 + 0.6, 0.3, sz1 - sz0 + 0.6), sm('#4a4b4f', 0.9)); r.position.set(mid, H2 + 0.45, (sz0 + sz1) / 2); r.castShadow = true; roofG.add(r); } JUSTICE.holeRoof = roofG;
        sign('SEGREGATION UNIT', mid, H2 - 0.4, sz1 + 0.24, 6, '#5a1010', '#ffffff', 0);
        JUSTICE.hall = { x0: x0 + 26.3, x1: x0 + 30.7, z0: z0 + 40.6, z1: z0 + S - 0.6 };
      }
      for (let k = 0; k < 4; k++) { const g = makePerson(GUARD_LOOK); scene.add(g.root); const t = tagSprite('C.O. ' + ['MARSH', 'OKAFOR', 'BELL', 'DIAZ'][k], '#3a3a30', '#ffffff', 2); t.position.y = 2.25; g.root.add(t); const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.55, 8), sm('#111', 0.4)); baton.position.set(0, -0.2, 0.05); holdItem(g, baton); JUSTICE.guardsP.push({ p: g, x: x0 + 10 + k * 11, z: z0 + 20, tx: x0 + 10, tz: z0 + 20 }); }
      const NMP = { m: ['ROCK', 'JUNIOR', 'SLIM', 'KNUCKLES'], f: ['RITA', 'BOOTS', 'QUEEN B', 'NIKKI'] };
      for (const pod of ['m', 'f']) for (let k = 0; k < 4; k++) { const fem = pod === 'f', p = makePerson(Object.assign({}, JUMPSUIT, { skin: (k * 2 + (fem ? 1 : 0)) % 6, hair: fem ? ['long', 'bun', 'ponytail', 'long'][k] : ['fade', 'twists', 'fade', 'twists'][k], body: fem ? 'female' : 'male' })); scene.add(p.root); const tg = tagSprite(NMP[pod][k], '#3a2a1a', '#ff9a3a', 1.6); tg.position.y = 2.2; p.root.add(tg); const x = x0 + 8 + k * 9 + (fem ? 4 : 0), z = z0 + 22 + (fem ? 8 : 0); JUSTICE.inmates.push({ p, pod, x, z, tx: x, tz: z, tag: NMP[pod][k] }); }
    }
  }
  function rulesTex() { const c = document.createElement('canvas'); c.width = 512; c.height = 308; const g = c.getContext('2d'); g.fillStyle = '#f4f0e6'; g.fillRect(0, 0, 512, 308); g.fillStyle = '#3a3a30'; g.fillRect(0, 0, 512, 56); g.fillStyle = '#fff'; g.font = '900 36px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('PRISON RULES', 256, 42); g.fillStyle = '#1a1a1a'; g.font = '700 22px Poppins, sans-serif'; g.textAlign = 'left';
    ['1. LOCKDOWN = be in your cell.', '2. No fighting guards or inmates.', '3. Stay off the walls and fences.', '4. Work a job = less time (board).', '5. Break a rule = more time.'].forEach((t, i) => g.fillText(t, 22, 96 + i * 44)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  
  /* ---------- charges, warrant ---------- */
  function addCharge(why, stars) { SAVE.pending.push({ why, stars, t: Date.now() }); if (SAVE.pending.length > 20) SAVE.pending.shift(); save(); }
  function issueWarrant(why) { if (!SAVE.warrant) toast(`⚠ WARRANT ISSUED: ${why}`, 2600); SAVE.warrant = { why, t: Date.now() }; save(); }
  function chargeSheet() { const L = SAVE.pending.map((c) => `<li>${c.why} <b>${'★'.repeat(c.stars)}</b></li>`).join(''); return L ? `<ul class="charges">${L}</ul>` : '<p class="dim">No charges.</p>'; }
  
  /* ---------- arrest + booking ---------- */
  function arrest() {
    if (ctx.inCar()) ctx.exitCar(); if (ctx.onArrest) ctx.onArrest();
    const found = ctx.onBookingSearch?.();
    if (found) addCharge(found.why, found.stars);
    police.clear(); big('BUSTED');
    if (!SAVE.pending.length) addCharge('Resisting arrest', 1);
    setTimeout(() => openPlace({ id: 'booking', name: 'BOOKING · ' + N.pd, kind: 'booking' }), 1200);
  }
  function wearJumpsuit(on) { ctx.wear(on ? JUMPSUIT : null); if (!on) holdGun(); }
  function startCustody(kind, secs) {
    FIGHT.foe = null; FIGHT.beefT = 45 + Math.random() * 30;
    if (ctx.inCar()) ctx.exitCar(); police.clear(); if (ctx.onArrest) ctx.onArrest(); K.service = null; mode = kind; SAVE.custody = { kind, left: secs, cut: (SAVE.custody && SAVE.custody.cut) || 0, jobs: (SAVE.custody && SAVE.custody.jobs) || 0, ...(ctx.creditBooks ? { facilityCalls: SAVE.custody?.facilityCalls || 0 } : {}) }; save(); JUSTICE.digT = 0; JUSTICE.pickT = 0; stopJob();
    wearJumpsuit(true);
    if (kind === 'jail') { const c = myJCell(); JUSTICE.jailCells.forEach((x) => setDoor(x, false)); setGate('m', false); setGate('f', false); JUSTICE.jphase = 'lockdown'; JUSTICE.jphaseT = 15; JUSTICE.gateT = 0; pl.x = c.cx; pl.z = c.cz + 0.5; fadeMsg(`Taken down to holding · ${N.pd} basement`); toast(`COUNTY JAIL · ${fmtT(secs)} · pick the gate, take the stairs`, 3200); }
    else { const c = myPCell(); fadeMsg(`${N.prison} · ${myPod() === 'f' ? 'POD B · WOMEN' : 'POD A · MEN'}`); JUSTICE.phase = 'lockdown'; JUSTICE.phaseT = 20; setDoor(c, false); JUSTICE.prisonCells.forEach((x) => setDoor(x, false)); pl.x = c.cx; pl.z = c.cz + 0.5; toast(`PRISON · ${fmtT(secs)} · work jobs to cut your time`, 3200); }
    K.hp = 100; K.dead = false; cam.init = false;
  }
  function release(how) {
    const was = mode, cutT = SAVE.custody ? SAVE.custody.cut || 0 : 0; mode = 'free'; SAVE.custody = null; save(); stopJob(); wearJumpsuit(false);
    if (how === 'served') { SAVE.pending = []; SAVE.warrant = null; SAVE.missedCourt = 0; SAVE.tickets = []; save(); const out = was === 'prison' ? JUSTICE.prison.out : JUSTICE.jailExit; pl.x = out.x; pl.z = out.z; toast(cutT ? `Released. Your work cut ${fmtT(cutT)} off your sentence. Clean record.` : 'Released. Time served. Clean record.', 3200); }
    JUSTICE.lockGrace = 0; lockHud(); JUSTICE.jailCells.forEach((c) => setDoor(c, false)); JUSTICE.prisonCells.forEach((c) => setDoor(c, false)); setGate('m', false); setGate('f', false); if (was === 'jail' && how === 'served') fadeMsg('Released · back up the stairs');
  }
  function escaped(kind) {
    stopJob(); mode = 'free'; SAVE.custody = null; SAVE.priors = (SAVE.priors || 0) + 1; addCharge(kind === 'prison' ? 'Prison break' : 'Escaped custody', kind === 'prison' ? 4 : 3); issueWarrant(kind === 'prison' ? 'Prison break' : 'Escaped custody'); save();
    police.crime(kind === 'prison' ? 4 : 3, kind === 'prison' ? 'PRISON BREAK!' : 'JAILBREAK!'); big('ESCAPED');
    wearJumpsuit(false);
  }
  const fmtT = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  
  /* ---------- court ---------- */
  /* ---------- THE LAW: what every charge is worth ----------
     FELONY (prison): anything against officers, taking someone down, explosions, armed robbery, stealing a cruiser, escapes.
     MISDEMEANOR (county jail): assault, carjacking, reckless driving, fleeing, resisting, failure to appear, 5 unpaid tickets.
     INFRACTION (fine / community service): speeding, a single ticket.
     Repeat offenders: 3+ misdemeanors with 2+ priors goes to prison. 2 missed court dates = mandatory jail. */
  const FELONY = /officer|cop car|police car|cruiser|took someone down|explosion|blew up|armored truck|robbery|prison break|escaped custody|fleeing arrest/i;
  const INFRACTION = /speeding|^ticket|disorderly|jaywalk/i;
  const lawClass = (why) => (FELONY.test(why) ? 'F' : INFRACTION.test(why) ? 'I' : 'M');
  function sentenceFor(S, guilty) {
    const k = guilty ? 0.6 : 1, cls = SAVE.pending.map((c) => lawClass(c.why)), fel = cls.filter((c) => c === 'F').length, mis = cls.filter((c) => c === 'M').length, missed = SAVE.missedCourt || 0, priors = SAVE.priors || 0;
    if (fel || (mis >= 3 && priors >= 2)) return { kind: 'prison', fine: 80 * S, secs: Math.round(Math.min(1200, Math.max(150, S * 75 + fel * 60)) * k) };
    if (mis || missed >= 2 || SAVE.warrant) return { kind: 'jail', fine: 60 * S, secs: Math.round(Math.max(missed >= 2 ? 120 : 45, S * 35) * k) };
    return { kind: 'service', fine: Math.max(75, 75 * S), secs: 0 };
  }
  function trial(plea) {
    const S = severity() + (SAVE.warrant ? 1 : 0), odds = clamp(0.45 - S * 0.05 + (JUSTICE.lawyer ? 0.3 : 0) - (SAVE.priors || 0) * 0.1, 0.05, 0.85);
    audio.blip(180, 90, 0.18, 'square', 0.12); setTimeout(() => audio.blip(180, 90, 0.18, 'square', 0.12), 260);
    if (plea === 'not' && Math.random() < odds) { SAVE.pending = []; SAVE.warrant = null; SAVE.court = null; JUSTICE.lawyer = false; save(); chatter.say(JUSTICE.court.clerk.p, 'Not guilty. You are free to go.'); toast('NOT GUILTY! Case dismissed.', 2600); closeShop(); if (mode === 'court') { mode = 'free'; } return; }
    const sen = sentenceFor(S, plea === 'guilty'); JUSTICE.lawyer = false; SAVE.court = null; SAVE.warrant = null;
    cash(-Math.min(SAVE.cash, sen.fine)); chatter.say(JUSTICE.court.clerk.p, sen.kind === 'service' ? 'Guilty. Community service.' : sen.kind === 'jail' ? `Guilty. ${fmtT(sen.secs)} in county jail.` : `Guilty. ${fmtT(sen.secs)} in Block State Prison.`);
    closeShop(); mode = 'free';
    if (sen.kind === 'service') { SAVE.pending = []; save(); startService(); toast(`GUILTY: fine ${money(sen.fine)} + community service (pick up 6 bags of trash)`, 3200); }
    else { SAVE.pending = []; save(); startCustody(sen.kind, sen.secs); }
  }
  function startService() { const bits = []; for (let k = 0; k < 6; k++) { const q = farSidewalk(JUSTICE.court, 20 + k * 10); const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.6 })); m.scale.y = 0.8; m.position.set(q.x, 0.6, q.z); scene.add(m); bits.push({ m, x: q.x, z: q.z }); } K.service = { bits, got: 0 }; }
  
  /* ---------- per frame ---------- */
  function justiceTick(dt) {
    reportTick();
    const custody = mode === 'jail' || mode === 'prison'; document.body.classList.toggle('custody', custody);
    // court date
    if (SAVE.court && !custody && Date.now() > SAVE.court.due) { SAVE.court = null; SAVE.missedCourt = (SAVE.missedCourt || 0) + 1; addCharge('Failure to appear in court', 2); issueWarrant(SAVE.missedCourt >= 2 ? '2 missed court dates: mandatory jail' : 'Failure to appear'); }
    // warrant: cops recognize you
    if (SAVE.warrant && !custody && !police.stars) for (const o of police.officers) { if (o.down > 0 || (o.wChk || 0) > T) continue; const d = Math.hypot(o.x - pl.x, o.z - pl.z); if (d < (ctx.inCar() ? 5 : 8) && !city.blocked(o.x, o.z, pl.x, pl.z)) { o.wChk = T + 30; if (Math.random() < 0.35) { police.crime(1, 'Officer recognized you: WARRANT'); chatter.say(o.p, 'Hey! You got a warrant!'); break; } } }
    for (const g of JUSTICE.guardsJ) { g.x += g.dir * 1.3 * dt; if (g.x > g.x1) g.dir = -1; if (g.x < g.x0) g.dir = 1; g.p.root.position.set(g.x, 0.3, g.z); g.p.root.rotation.y = g.dir > 0 ? Math.PI / 2 : -Math.PI / 2; animPerson(g.p, 1.3, dt); }
    const P = JUSTICE.prison;
    // walk with collision; returns false once stuck against a wall for a moment
    const walkC = (o, a, sp, dt) => { if (sp <= 0) return true; const q = city.collide({ x: o.x + Math.sin(a) * sp * dt, z: o.z + Math.cos(a) * sp * dt }, 0.35, 0.35), mv = Math.hypot(q.x - o.x, q.z - o.z); o.x = q.x; o.z = q.z; if (mv < sp * dt * 0.3) { o.stuck = (o.stuck || 0) + dt; if (o.stuck > 1.2) { o.stuck = 0; return false; } } else o.stuck = 0; return true; };
    if (!JUSTICE.gymSet && JUSTICE.inmates.length > 5) { JUSTICE.gymSet = true; const F = JUSTICE.fit.filter((f) => ['pullup', 'curl', 'bench'].includes(f.kind)); JUSTICE.inmates[1].gym = F.find((f) => f.kind === 'pullup'); JUSTICE.inmates[2].gym = F.filter((f) => f.kind === 'bench')[1]; JUSTICE.inmates[5].gym = F.find((f) => f.kind === 'curl'); }
    JUSTICE.visitCd = Math.max(0, (JUSTICE.visitCd || 0) - dt);
    if (P) guardAI(dt, P, walkC);
    for (const m of JUSTICE.inmates) {
      if (m.holeT > 0) { m.holeT -= dt; m.p.root.visible = false; continue; }
      if (JUSTICE.phase === 'lockdown' && mode === 'prison') { m.p.root.visible = false; m.fight = 0; m.brawl = null; continue; } m.p.root.visible = true;
      if (m.down > 0) { m.down -= dt; if (m.down <= 0) m.p.root.rotation.x = 0; else { m.p.root.position.set(m.x, 0.45, m.z); continue; } }
      if (m.brawl && mode === 'prison' && brawlStep(m, dt)) continue;
      const fighting = mode === 'prison' && foeTick(m, dt);
      if (!fighting && Math.hypot(m.tx - m.x, m.tz - m.z) < 1) { m.tx = P.x0 + 6 + Math.random() * (P.S - 12); m.tz = P.z0 + 10 + Math.random() * (P.S - 24); }
      if (!fighting && m.gym && mode === 'prison' && JUSTICE.phase === 'yard') { const G = m.gym, taken = Math.hypot(pl.x - G.x, pl.z - G.z) < 2.6;
        if (taken) { if (m.onGym) { m.onGym = false; m.p.root.rotation.set(0, 0, 0); m.x = G.x - 1.2; m.tx = P.x0 + 6 + Math.random() * (P.S - 12); m.tz = P.z0 + 10 + Math.random() * 20; } }
        else if (Math.hypot(G.x - m.x, G.z - m.z) < 0.6) { m.onGym = true; posePerson(m.p, G.kind, Math.sin(T * 2.1 + m.x) * 0.5 + 0.5, G, 0.3); continue; }
        else if (!(m.gymOff > 0)) { m.tx = G.x; m.tz = G.z; } m.gymOff = Math.max(0, (m.gymOff || 0) - dt); }
      if (m.onGym) { m.onGym = false; m.p.root.rotation.set(0, 0, 0); }
      const dd = Math.hypot(m.tx - m.x, m.tz - m.z), a = Math.atan2(m.tx - m.x, m.tz - m.z), sp = fighting ? (dd > 1.2 && !(m.flinch > 0) && !(m.wind > 0) ? 2.8 : 0) : 1;
      if (!walkC(m, a, sp, dt)) { m.tx = P.x0 + 6 + Math.random() * (P.S - 12); m.tz = P.z0 + 10 + Math.random() * (P.S - 24); m.gymOff = 8; } m.p.root.position.set(m.x, 0.3, m.z); m.p.root.rotation.y = a; animPerson(m.p, sp, dt); if (fighting || m.flinch > 0) foePose(m); }
    if (!custody) { JUSTICE.status = SAVE.warrant ? `⚠ WARRANT · ${SAVE.warrant.why}` : SAVE.court ? `⚖ COURT DATE · ${fmtT(Math.max(0, (SAVE.court.due - Date.now()) / 1000))} · ${N.court}` : ''; return; }
    // serving time (hold SERVE in your bunk to sleep it off 6x faster)
    const C = SAVE.custody, fast = JUSTICE.fast && inCell() ? 2 : 1; C.left -= dt * fast; if (Math.random() < dt) save();
    if (C.left <= 0) return release('served');
    if (mode === 'jail') {
      const c = myJCell(), g = JUSTICE.guardsJ[0], gate = myGate(), B = JUSTICE.base, pod = myPod();
      // dayroom / lockdown schedule: in the dayroom your pod's cells are open and you can mix with the others in your pod
      JUSTICE.jphaseT -= dt * fast;
      if (JUSTICE.jphaseT <= 0) { JUSTICE.jphase = JUSTICE.jphase === 'dayroom' ? 'lockdown' : 'dayroom'; JUSTICE.jphaseT = JUSTICE.jphase === 'dayroom' ? 40 : 25; audio.blip(660, 660, 0.5, 'square', 0.08);
        const open = JUSTICE.jphase === 'dayroom'; JUSTICE.jailCells.forEach((x) => setDoor(x, open));
        if (!open) { for (const m of JUSTICE.jInmates) { m.fight = 0; m.x = m.cell.cx; m.z = m.cell.cz; } if (!gate.open && !inCell()) { pl.x = c.cx; pl.z = c.cz + 0.5; } toast(gate.open ? 'LOCKDOWN · the gate is still open, RUN!' : 'LOCKDOWN · Officer Diaz walks everyone back to their cells', 2200); }
        else toast('DAYROOM · cell doors open', 1800); }
      // the jail inmates: wander their pod's dayroom, sit in their cells at lockdown, fight
      for (const m of JUSTICE.jInmates) {
        if (m.down > 0) { m.down -= dt; if (m.down <= 0) m.p.root.rotation.x = 0; else { m.p.root.position.set(m.x, 0.45, m.z); continue; } }
        const fighting = m.pod === pod && foeTick(m, dt);
        if (!fighting) { if (JUSTICE.jphase === 'lockdown') { m.tx = m.cell.cx; m.tz = m.cell.cz; } else if (Math.hypot(m.tx - m.x, m.tz - m.z) < 0.8) { const px0 = B.BX + (m.pod === 'f' ? B.W / 2 : 0); m.tx = px0 + 2 + Math.random() * (B.W / 2 - 4); m.tz = B.BZ + 10 + Math.random() * 16; } }
        const dd = Math.hypot(m.tx - m.x, m.tz - m.z), a = Math.atan2(m.tx - m.x, m.tz - m.z), sp = dd < 0.5 ? 0 : fighting ? (dd > 1.2 && !(m.flinch > 0) && !(m.wind > 0) ? 2.8 : 0) : 1.1;
        const q = { x: m.x + Math.sin(a) * sp * dt, z: m.z + Math.cos(a) * sp * dt }; city.collide(q, 0.35); m.x = q.x; m.z = q.z; m.p.root.position.set(m.x, 0.3, m.z); if (sp) m.p.root.rotation.y = a; animPerson(m.p, sp, dt); if (fighting || m.flinch > 0) foePose(m); }
      custodyFights(dt, JUSTICE.jInmates.filter((m) => m.pod === pod), JUSTICE.guardsJ, JUSTICE.jphase === 'dayroom');
      // escape: through your pod's gate and up the stairs
      if (gate.open) {
        if (Math.hypot(pl.x - B.stairs.x, pl.z - B.stairs.z) < 2.6) { const out = JUSTICE.jailExit; pl.x = out.x; pl.z = out.z; setGate(pod, false); fadeMsg('Up the stairs and out the back door'); if (ctx.moved) ctx.moved(); return escaped('jail'); }
        if (pl.z < B.BZ + 8 && Math.hypot(g.x - pl.x, g.z - pl.z) < 4.5) { chatter.say(g.p, 'Where do you think YOU are going?'); C.left += 30; setGate(pod, false); pl.x = c.cx; pl.z = c.cz + 0.5; toast('Caught in the corridor! +0:30', 2000); }
      }
      JUSTICE.status = `JAIL · ${pod === 'f' ? 'POD B' : 'POD A'} · ${fmtT(C.left)} left · ${JUSTICE.jphase === 'dayroom' ? 'DAYROOM ' : 'LOCKDOWN '}${fmtT(JUSTICE.jphaseT)}${gate.open ? ' · GATE OPEN, TAKE THE STAIRS!' : JUSTICE.gateT > 0 ? ` · picking gate ${Math.round(JUSTICE.gateT / 7 * 100)}%` : JUSTICE.pickT > 0 ? ` · picking cell ${Math.round(JUSTICE.pickT / 6 * 100)}%` : ''}`;
    } else {
      JUSTICE.phaseT -= dt * fast; const cell = myPCell();
      if (JUSTICE.phaseT <= 0) { JUSTICE.phase = JUSTICE.phase === 'yard' ? 'lockdown' : 'yard'; JUSTICE.phaseT = JUSTICE.phase === 'yard' ? 40 : 25; audio.blip(660, 660, 0.6, 'square', 0.08); JUSTICE.outside = 0;
        if (JUSTICE.phase === 'yard') { toast('YARD TIME: doors open', 2000); JUSTICE.prisonCells.forEach((x) => setDoor(x, true)); JUSTICE.lockGrace = 0; }
        else { JUSTICE.prisonCells.forEach((x) => setDoor(x, x === cell && !inCell())); JUSTICE.lockGrace = inCell() || JUSTICE.job ? 0 : 10; JUSTICE.lockWarn = false;
          if (JUSTICE.lockGrace) { toast('🚨 LOCKDOWN: 10 seconds to get in your cell!', 2600); lockArrowAt(cell); } else { setDoor(cell, false); toast('LOCKDOWN: you\'re in your cell', 1600); } } }
      if (JUSTICE.lockGrace > 0) { JUSTICE.lockGrace -= dt;
        if (inCell()) { JUSTICE.lockGrace = 0; setDoor(cell, false); audio.blip(220, 160, 0.25, 'square', 0.1); toast('🔒 Cell door locks behind you. Made it.', 1800); }
        else if (JUSTICE.lockGrace <= 0) { JUSTICE.lockGrace = 0; setDoor(cell, false); toast('⏰ Too late: the C.O.s are coming for you', 2200); }
        lockHud(); } else lockHud();
      const inside = pl.x > P.x0 && pl.x < P.x0 + P.S && pl.z > P.z0 && pl.z < P.z0 + P.S;
      if (!inside) return escaped('prison');
      if (!prisonLife(dt, cell)) { JUSTICE.status = JUSTICE.hole ? `PRISON · IN THE HOLE ${fmtT(Math.max(0, JUSTICE.hole.left))} · ${fmtT(C.left)} left` : 'PRISON · TASED'; return; }
      jobTick(dt);
      custodyFights(dt, JUSTICE.inmates.filter((m) => m.p.root.visible), JUSTICE.guardsP, JUSTICE.phase === 'yard');
      JUSTICE.status = `PRISON · ${myPod() === 'f' ? 'POD B' : 'POD A'} · ${fmtT(C.left)} left · ${JUSTICE.phase === 'yard' ? 'YARD ' + fmtT(JUSTICE.phaseT) : 'LOCKDOWN ' + fmtT(JUSTICE.phaseT)}${JUSTICE.digT > 0 ? ` · tunnel ${Math.round(JUSTICE.digT * 100)}%` : ''}${JUSTICE.craftT > 0 ? ` · crafting ${Math.round(JUSTICE.craftT / 3.5 * 100)}%` : ''}${toolLine() ? ' · ' + toolLine() : ''}${JUSTICE.job ? ` · ${PJOBS[JUSTICE.job.id].icon} ${JUSTICE.job.n}/${PJOBS[JUSTICE.job.id].need}` : ' · jobs at the WORK DETAIL board'}`;
    }
  }
  function lockArrowAt(c) {
    if (!JUSTICE.lockArrow) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#ffd60a' }); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.7, 4), m); cone.rotation.x = Math.PI; g.add(cone); const t = tagSprite('YOUR CELL', '#1a1400', '#ffd60a', 1.8); t.position.y = 0.8; g.add(t); scene.add(g); JUSTICE.lockArrow = g; }
    JUSTICE.lockArrow.position.set(c.cx, 3.1, c.cz - 2.6); JUSTICE.lockArrow.visible = true; }
  function lockHud() { let el = document.getElementById('lockCD'); const on = mode === 'prison' && JUSTICE.lockGrace > 0;
    if (!el) { el = document.createElement('div'); el.id = 'lockCD'; el.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:30;pointer-events:none;font:900 clamp(30px,8vw,56px)/1 Anton,Impact,sans-serif;color:#ff3b4e;text-shadow:0 3px 0 #000,0 0 22px rgba(255,40,60,.6);text-align:center;letter-spacing:2px;display:none'; document.body.appendChild(el); }
    el.style.display = on ? 'block' : 'none'; if (on) { el.innerHTML = `LOCKDOWN ${Math.ceil(JUSTICE.lockGrace)}<div style="font:700 14px system-ui,sans-serif;color:#fff;letter-spacing:1px">GET IN YOUR CELL</div>`; if (JUSTICE.lockArrow) JUSTICE.lockArrow.position.y = 3.1 + Math.sin(T * 6) * 0.15; } }
  function inCell() { const c = mode === 'jail' ? myJCell() : myPCell(); return Math.abs(pl.x - c.cx) < 2.8 && pl.z > c.cz - 2.4 && pl.z < c.cz + 2.6; }
  // hold-E actions in custody: pick lock (jail), dig tunnel (prison, lockdown, in cell), climb crates (yard)
  function custodyHold(dt, holding) {
    if (!holding) { JUSTICE.fast = false; return; }
    if (mode === 'jail') { const c = myJCell(), g = JUSTICE.guardsJ[0], gate = myGate();
      if (!c.open && Math.hypot(pl.x - c.cx, pl.z - (c.cz - 2.8)) < 1.8) { if (Math.hypot(g.x - c.cx, g.z - c.cz) < 9) { if (JUSTICE.pickT > 0) { chatter.say(g.p, 'What are you doing with that lock?'); SAVE.custody.left += 20; toast('Caught picking the lock! +0:20'); } JUSTICE.pickT = 0; return; } JUSTICE.pickT += dt; if (JUSTICE.pickT >= 6) { setDoor(c, true); audio.blip(1200, 600, 0.2, 'square', 0.08); toast('Cell open! Now the pod gate.', 2400); JUSTICE.pickT = 0; } return; }
      if (!gate.open && Math.hypot(pl.x - gate.x, pl.z - (gate.z + 1.4)) < 1.8) { if (Math.hypot(g.x - gate.x, g.z - gate.z) < 8) { if (JUSTICE.gateT > 0) { chatter.say(g.p, 'Step away from the gate!'); SAVE.custody.left += 20; toast('Caught at the gate! +0:20'); } JUSTICE.gateT = 0; return; } JUSTICE.gateT += dt; if (JUSTICE.gateT >= 7) { setGate(myPod(), true); audio.blip(1200, 600, 0.2, 'square', 0.08); toast('GATE OPEN! Get up the stairs before Diaz turns around', 2600); JUSTICE.gateT = 0; } return; }
      if (inCell()) JUSTICE.fast = true; return; }
    if (mode === 'prison') {
      if (jobHold(dt)) return;
      if (Math.hypot(pl.x - JUSTICE.climb.x, pl.z - JUSTICE.climb.z) < 2.2 && JUSTICE.phase === 'yard') { JUSTICE.climbT = (JUSTICE.climbT || 0) + dt; if (JUSTICE.climbT > 5) { JUSTICE.climbT = 0; pl.x = JUSTICE.climb.out.x; pl.z = JUSTICE.climb.out.z; toast('Over the wall!'); } return; }
      if (inCell()) { if (JUSTICE.phase === 'lockdown') { const I = inv(), tool = digTool();
          if (!tool) { if (canCraft()) { JUSTICE.craftT = (JUSTICE.craftT || 0) + dt; if (Math.random() < dt * 5) audio.blip(300, 260, 0.04, 'square', 0.03); if (JUSTICE.craftT >= 3.5) { JUSTICE.craftT = 0; I.scrap -= 2; I.tape -= 1; I.digger = 3; save(); toast('🔨 You made a MAKESHIFT DIGGER from scrap metal + tape', 2600); } } else if (!(JUSTICE.needT > 0)) { JUSTICE.needT = 4; toast('You need a tool to dig: find a SPOON in the mess hall, or make a digger (2 scrap metal + 1 tape)', 3800); } return; }
          const near = JUSTICE.guardsP.some((g) => !g.tower && Math.hypot(g.x - pl.x, g.z - pl.z) < 6); if (near) { if (JUSTICE.digT > 0.08) { SAVE.custody.left += 30; I[tool.id] = 0; save(); toast(`A guard caught you digging! Tunnel filled in and your ${tool.name} taken. +0:30`, 3200); JUSTICE.digT = 0; } return; }
          JUSTICE.digT += dt / tool.secs; if (Math.random() < dt * 4) audio.blip(140 + Math.random() * 60, 90, 0.05, 'triangle', 0.04);
          if (JUSTICE.digT >= 1) { JUSTICE.digT = 0; if (tool.id === 'spoon') I.spoon = 0; else if (tool.id === 'digger') { I.digger--; } save(); pl.x = JUSTICE.prison.tunnelOut.x; pl.z = JUSTICE.prison.tunnelOut.z; toast(tool.id === 'spoon' ? 'Through the tunnel! (the spoon snapped)' : 'Through the tunnel!', 1800); } } else JUSTICE.fast = true; return; }
    }
  }
  /* ===================== PRISON LIFE: rough yard, guards who enforce, the hole =====================
     - inmates pick fights with you and with each other; guards run in, swing batons, tase whoever started it
     - you CAN fight guards, but they never go down: backup comes running and you get tased and thrown in the hole
     - rules: in your cell at lockdown, stay out of the staff hallway, shakedowns for contraband */
  const GUARD_LINES = { warn: ['Back to your cell, NOW!', 'Inmate! Move it!', 'Last warning!'], tase: ['Stop resisting!', 'TASER, TASER!', 'Get on the ground!'], break: ['BREAK IT UP!', 'Hands where I can see them!', 'On the ground, both of you!'], frisk: ['Shakedown. Hands on the wall.', 'Spread em.', 'Random search, inmate.'], zone: ['Staff only. Turn around.', 'You lost? Out of my hallway.'] };
  const BRAWL_LINES = ['You owe me!', 'Snitch!', 'Get off me!', "That's my table!", 'Come on then!'];
  function wire(from, to) { const g = new THREE.BufferGeometry().setFromPoints([from, to]), l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#7fdcff' })); scene.add(l); setTimeout(() => { scene.remove(l); g.dispose(); }, 900); }
  function taseMe(g, why, holeSecs = 45) {
    if (JUSTICE.tased || JUSTICE.hole) return; police.stun = 2.6; JUSTICE.tased = { t: 2.6, why, holeSecs }; FIGHT.block = false;
    for (const m of JUSTICE.inmates) { m.fight = 0; m.hostile = false; }
    wire(new THREE.Vector3(g.x, 1.2, g.z), new THREE.Vector3(pl.x, 1.1, pl.z)); chatter.say(g.p, pick(GUARD_LINES.tase)); audio.blip(1800, 900, 0.5, 'sawtooth', 0.12); toast('⚡ TASED!', 1200); big('TASED');
  }
  function sendToHole(secs, why) {
    const C = SAVE.custody; if (!C) return; stopJob(); JUSTICE.alarm = 0; JUSTICE.outside = 0; JUSTICE.zoneT = 0; C.left += 30;
    const H = JUSTICE.holeCells[0]; pl.x = H.x; pl.z = H.z; if (ctx.moved) ctx.moved(); JUSTICE.hole = { left: secs, total: secs };
    fadeMsg(`THE HOLE · ${why}`); toast(`Segregation: ${fmtT(secs)} alone in the hole · +0:30 on your sentence`, 3200);
  }
  function inmateToHole(m, secs = 40) { m.holeT = secs; m.fight = 0; m.hostile = false; m.brawl = null; m.p.root.visible = false; }
  const guardFree = (g) => !g.tower && !(g.busyT > 0);
  function nearestGuard(x, z, free = true) { let best = null, bd = 1e9; for (const g of JUSTICE.guardsP) { if (g.tower || (free && !guardFree(g))) continue; const d = Math.hypot(g.x - x, g.z - z); if (d < bd) { bd = d; best = g; } } return best; }
  // the guard brain: pursue the player (alarm), break up brawls, frisk, or patrol
  function guardAI(dt, P, walkC) {
    const alarm = JUSTICE.alarm > 0 && !JUSTICE.hole && !JUSTICE.tased;
    const brawlers = JUSTICE.inmates.filter((m) => m.brawl && m.p.root.visible);
    for (const g of JUSTICE.guardsP) {
      if (g.tower) { g.p.root.rotation.y = Math.atan2(pl.x - g.x, pl.z - g.z); animPerson(g.p, 0, dt); continue; }
      g.busyT = Math.max(0, (g.busyT || 0) - dt); g.swing = Math.max(0, (g.swing || 0) - dt); g.stagger = Math.max(0, (g.stagger || 0) - dt);
      let tx = g.tx, tz = g.tz, sp = 1.2, face = null;
      if (alarm) { tx = pl.x; tz = pl.z; sp = 4.4; const d = Math.hypot(pl.x - g.x, pl.z - g.z); if (d < 2.2 && !(g.stagger > 0)) { taseMe(g, JUSTICE.alarmWhy || 'Assaulting staff', JUSTICE.alarmHole || 45); } }
      else if (g.frisk) { const d = Math.hypot(pl.x - g.x, pl.z - g.z); tx = pl.x; tz = pl.z; sp = 2.6; if (d < 1.6) { frisk(g); g.frisk = false; g.busyT = 3; } }
      else if (g.target && g.target.brawl && g.target.p.root.visible) { const m = g.target; tx = m.x; tz = m.z; sp = 3.6; const d = Math.hypot(m.x - g.x, m.z - g.z);
        if (d < 1.5) { const o = m.brawl; g.swing = 0.35; g.busyT = 5; chatter.say(g.p, pick(GUARD_LINES.break)); audio.blip(160, 90, 0.12, 'square', 0.12);
          const loser = Math.random() < 0.5 ? m : o; wire(new THREE.Vector3(g.x, 1.2, g.z), new THREE.Vector3(loser.x, 1.1, loser.z)); loser.down = 2.5; loser.p.root.rotation.x = -Math.PI / 2; setTimeout(() => inmateToHole(loser), 2500);
          for (const q of [m, o]) if (q) { q.brawl = null; q.brawlT = 0; } g.target = null; } }
      else { if (Math.hypot(g.tx - g.x, g.tz - g.z) < 1) { g.tx = P.x0 + 6 + Math.random() * (P.S - 12); g.tz = P.z0 + 6 + Math.random() * (P.S - 18); } tx = g.tx; tz = g.tz;
        if (!g.target && brawlers.length && guardFree(g)) { const b = brawlers.find((m) => !JUSTICE.guardsP.some((q) => q.target === m || q.target === m.brawl)); if (b) g.target = b; } }
      if (g.stagger > 0) sp = 0;
      const a = Math.atan2(tx - g.x, tz - g.z); if (!walkC(g, a, sp, dt)) { g.tx = g.x; g.tz = g.z; }
      g.p.root.position.set(g.x, 0.3, g.z); g.p.root.rotation.set(0, face ?? a, g.stagger > 0 ? Math.sin(T * 30) * 0.08 : 0); animPerson(g.p, sp, dt);
      if (g.swing > 0) { const A = g.p.arms[1]; A.up.rotation.x = -2.6 + (0.35 - g.swing) * 6; A.fore.rotation.x = -0.4; }
    }
  }
  function frisk(g) {
    const I = inv(), carry = ['trowel', 'digger', 'spoon', 'scrap', 'tape'].filter((k) => I[k] > 0); police.stun = Math.max(police.stun, 1.8); chatter.say(g.p, pick(GUARD_LINES.frisk));
    const extra = ctx.onPrisonSearch?.() || [];
    if (!carry.length && !extra.length) { toast('🖐 Shakedown: you were clean', 2000); return; }
    for (const k of carry) I[k] = 0;
    const big2 = carry.includes('trowel') || carry.includes('digger');
    if (!big2) SAVE.custody.left += 20;
    save();
    const found = carry.map(k => (LOOT_DEF[k] || TOOLS_DIG[k] || { name: k }).name).concat(extra);
    toast(`🖐 Shakedown: they found your ${found.join(', ')}! Confiscated${big2 ? ' · straight to the hole' : ' · +0:20'}`, 3400);
    if (big2) setTimeout(() => sendToHole(40, 'contraband'), 1800);
  }
  // an inmate-on-inmate brawl: they square up and trade punches until a guard gets there
  function brawlStep(m, dt) {
    const o = m.brawl; if (!o || !o.p.root.visible || o.down > 0) { m.brawl = null; return false; }
    m.brawlT -= dt; if (m.brawlT <= 0) { m.brawl = null; o.brawl = null; return false; }
    const d = Math.hypot(o.x - m.x, o.z - m.z), a = Math.atan2(o.x - m.x, o.z - m.z);
    if (d > 1.2) { m.x += Math.sin(a) * 2.6 * dt; m.z += Math.cos(a) * 2.6 * dt; animPerson(m.p, 2.6, dt); }
    else { animPerson(m.p, 0, dt); m.punchT = (m.punchT || Math.random()) - dt; const A = m.p.arms[(Math.floor(T * 3 + m.x) & 1)]; A.up.rotation.x = -1.4 - Math.max(0, Math.sin(T * 9 + m.z)) * 0.5; A.fore.rotation.x = -0.6;
      if (m.punchT <= 0) { m.punchT = 0.5 + Math.random() * 0.5; o.x += Math.sin(a) * 0.25; o.z += Math.cos(a) * 0.25; o.p.root.rotation.z = (Math.random() - 0.5) * 0.3; if (Math.hypot(pl.x - m.x, pl.z - m.z) < 25) audio.blip(140, 60, 0.07, 'square', 0.06); if (Math.random() < 0.18) chatter.bubble(m.p, pick(BRAWL_LINES), 1.2); } }
    m.p.root.position.set(m.x, 0.3, m.z); m.p.root.rotation.y = a; return true;
  }
  function prisonLife(dt, cell) {
    const C = SAVE.custody, P = JUSTICE.prison; if (!C) return true;
    // getting tased: drop, twitch, then the hole
    if (JUSTICE.tased) { const t = JUSTICE.tased; t.t -= dt; police.stun = Math.max(police.stun, 0.2); const r = me().root; r.rotation.x = -Math.min(1, (2.6 - t.t) * 3) * Math.PI / 2; r.rotation.z = Math.sin(T * 40) * 0.05; r.position.y = 0.45;
      if (t.t <= 0) { JUSTICE.tased = null; r.rotation.set(0, pl.yaw, 0); sendToHole(t.holeSecs, t.why); } return false; }
    // in the hole: locked in, dark, the clock runs
    if (JUSTICE.hole) { const H = JUSTICE.hole; H.left -= dt; $('holeFx').classList.add('on'); $('holeFx').querySelector('b').textContent = `THE HOLE · ${fmtT(Math.max(0, H.left))}`;
      if (JUSTICE.holeRoof) JUSTICE.holeRoof.visible = false;
      if (H.left <= 0) { JUSTICE.hole = null; $('holeFx').classList.remove('on'); if (JUSTICE.holeRoof) JUSTICE.holeRoof.visible = true; pl.x = cell.cx; pl.z = cell.cz + 0.5; if (ctx.moved) ctx.moved(); toast('Released from segregation. Keep your head down.', 2600); }
      return false; }
    $('holeFx').classList.remove('on');
    JUSTICE.alarm = Math.max(0, (JUSTICE.alarm || 0) - dt);
    // rule: staff-only hallway
    const inHall = JUSTICE.hall && pl.x > JUSTICE.hall.x0 && pl.x < JUSTICE.hall.x1 && pl.z > JUSTICE.hall.z0 && pl.z < JUSTICE.hall.z1;
    if (inHall) { JUSTICE.zoneT = (JUSTICE.zoneT || 0) + dt; if (JUSTICE.zoneT > 1 && !JUSTICE.zoneWarned) { JUSTICE.zoneWarned = true; const g = nearestGuard(pl.x, pl.z, false); if (g) chatter.say(g.p, pick(GUARD_LINES.zone)); toast('⚠ STAFF ONLY: get out of the hallway', 2400); } if (JUSTICE.zoneT > 7) { JUSTICE.alarm = 12; JUSTICE.alarmWhy = 'Restricted area'; JUSTICE.alarmHole = 30; } }
    else { JUSTICE.zoneT = 0; JUSTICE.zoneWarned = false; }
    // rule: in your cell at lockdown (warnings, then they come get you)
    if (JUSTICE.phase === 'lockdown' && !inCell() && !JUSTICE.job && !(JUSTICE.lockGrace > 0)) { JUSTICE.outside = Math.max(JUSTICE.outside, 10);
      if (!JUSTICE.lockWarn) { JUSTICE.lockWarn = true; const g = nearestGuard(pl.x, pl.z, false); if (g) chatter.say(g.p, pick(GUARD_LINES.warn)); toast('⚠ LOCKDOWN: get in your cell or the C.O.s drag you to the hole', 3000); }
      if (JUSTICE.outside > 10 && !(JUSTICE.alarm > 0)) { JUSTICE.alarm = 15; JUSTICE.alarmWhy = 'Out of cell at lockdown'; JUSTICE.alarmHole = 35; } }
    else { JUSTICE.outside = 0; JUSTICE.lockWarn = false; }
    if (JUSTICE.phase === 'yard') {
      // random shakedowns
      JUSTICE.friskT = (JUSTICE.friskT ?? 50) - dt; if (JUSTICE.friskT <= 0) { JUSTICE.friskT = 60 + Math.random() * 60; if (Math.random() < 0.45) { const g = nearestGuard(pl.x, pl.z); if (g) { g.frisk = true; toast('A C.O. is heading your way…', 1800); } } }
      // inmates square off with each other
      JUSTICE.brawlCD = (JUSTICE.brawlCD ?? 20) - dt; if (JUSTICE.brawlCD <= 0) { JUSTICE.brawlCD = 22 + Math.random() * 25; const pool = JUSTICE.inmates.filter((m) => m.p.root.visible && !(m.down > 0) && !(m.fight > 0) && !m.brawl && !m.onGym);
        for (const m of pool) { const o = pool.find((q) => q !== m && Math.hypot(q.x - m.x, q.z - m.z) < 14); if (o) { m.brawl = o; o.brawl = m; m.brawlT = o.brawlT = 18; chatter.say(m.p, pick(BRAWL_LINES)); if (Math.hypot(pl.x - m.x, pl.z - m.z) < 30) toast('🥊 Fight in the yard!', 1600); break; } } }
      // trash talk + shoves from inmates who walk past you
      for (const m of JUSTICE.inmates) { if (!m.p.root.visible || m.down > 0 || m.brawl || m.fight > 0 || m.onGym) continue; const d = Math.hypot(pl.x - m.x, pl.z - m.z);
        if (d < 1.1 && !(m.shoveCD > 0) && Math.random() < dt * 0.6) { m.shoveCD = 20; const a = Math.atan2(pl.x - m.x, pl.z - m.z), q = city.collide({ x: pl.x + Math.sin(a) * 0.7, z: pl.z + Math.cos(a) * 0.7 }, 0.4, 0.35); pl.x = q.x; pl.z = q.z; hurtMe(3); chatter.bubble(m.p, pick(['Watch where you walking.', 'Move, new fish.', 'You bumped me?', 'Outta my way.']), 1.6); if (Math.random() < ((SAVE.respect || 0) >= 3 ? 0.15 : 0.4)) { m.fight = 14; m.hostile = true; FIGHT.instigator = false; } }
        m.shoveCD = Math.max(0, (m.shoveCD || 0) - dt); }
    }
    return true;
  }

  /* ---------- contraband for the tunnel: find a spoon, or build a digger from scrap metal + tape (or get lucky and find a garden trowel) ---------- */
  const TOOLS_DIG = { trowel: { id: 'trowel', name: 'GARDEN TROWEL', secs: 12, icon: '🪏' }, digger: { id: 'digger', name: 'MAKESHIFT DIGGER', secs: 20, icon: '🔨' }, spoon: { id: 'spoon', name: 'SPOON', secs: 40, icon: '🥄' } };
  const inv = () => { const C = SAVE.custody || (SAVE.custody = {}); return (C.items = C.items || { spoon: 0, scrap: 0, tape: 0, digger: 0, trowel: 0 }); };
  const digTool = () => { const I = inv(); return I.trowel ? TOOLS_DIG.trowel : I.digger > 0 ? TOOLS_DIG.digger : I.spoon ? TOOLS_DIG.spoon : null; };
  const canCraft = () => { const I = inv(); return I.scrap >= 2 && I.tape >= 1; };
  const LOOT_DEF = { spoon: { name: 'SPOON', col: '#d9dde4' }, scrap: { name: 'SCRAP METAL', col: '#8d939b' }, tape: { name: 'DUCT TAPE', col: '#b9bfc8' }, trowel: { name: 'GARDEN TROWEL', col: '#2f8a3a' } };
  function lootMesh(kind) {
    const L = LOOT_DEF[kind], g = new THREE.Group(), M = new THREE.MeshStandardMaterial({ color: L.col, metalness: kind === 'tape' ? 0.1 : 0.85, roughness: kind === 'tape' ? 0.7 : 0.3, emissive: '#ffffff', emissiveIntensity: 0.12 });
    if (kind === 'spoon') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M); b.scale.set(0.8, 0.25, 1.1); g.add(b); const h = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.16), M); h.position.z = -0.12; g.add(h); }
    else if (kind === 'scrap') { const a = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.015, 0.1), M); a.rotation.y = 0.4; g.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.06), M); b.position.set(0.04, 0.015, 0.05); b.rotation.y = -0.5; g.add(b); }
    else if (kind === 'tape') { const t = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.03, 8, 16), M); t.rotation.x = Math.PI / 2; g.add(t); }
    else { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.01, 0.12), new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.9, roughness: 0.25 })); g.add(b); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), M); h.rotation.x = Math.PI / 2; h.position.z = -0.13; g.add(h); }
    const glint = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 16), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })); glint.rotation.x = -Math.PI / 2; glint.position.y = -0.02; g.add(glint); g.userData.glint = glint;
    g.traverse((o) => { o.userData.dynamic = true; }); return g;
  }
  function spawnLoot() {
    const P = JUSTICE.prison, I = inv(); if (JUSTICE.loot) for (const it of JUSTICE.loot) scene.remove(it.m); JUSTICE.loot = [];
    const put = (kind, x, z, y = 0.42) => { const m = lootMesh(kind); m.position.set(x, y, z); scene.add(m); JUSTICE.loot.push({ kind, m, x, z }); };
    const mt = JUSTICE.messTables || []; if (!I.spoon && !I.digger && mt.length) { const t = mt[Math.floor(Math.random() * mt.length)]; put('spoon', t.x + (Math.random() - 0.5) * 3, t.z + 1.9, 1.15); }
    if (I.scrap < 2 && !I.digger) { put('scrap', P.x0 + 46.5, P.z0 + 31.2); if (I.scrap < 1) put('scrap', P.x0 + 55.6, P.z0 + 38.8); }
    if (I.tape < 1 && !I.digger && JUSTICE.laundryDoor) put('tape', JUSTICE.laundryDoor.x - 0.9, JUSTICE.laundryDoor.z + 2.4);
    if (!I.trowel && Math.random() < 0.35) put('trowel', P.x0 + 2.2, P.z0 + 12 + Math.random() * 4);   // behind the kitchen, against the wall
  }
  const nearLoot = () => mode === 'prison' && JUSTICE.loot && JUSTICE.phase === 'yard' ? JUSTICE.loot.find((it) => Math.hypot(it.x - pl.x, it.z - pl.z) < 1.6) : null;
  function takeLoot() { const it = nearLoot(); if (!it) return false; const I = inv(); if (it.kind === 'scrap') I.scrap++; else if (it.kind === 'tape') I.tape++; else I[it.kind] = 1; scene.remove(it.m); JUSTICE.loot.splice(JUSTICE.loot.indexOf(it), 1); save(); audio.blip(700, 980, 0.08, 'triangle', 0.06);
    const watched = JUSTICE.guardsP.some((g) => !g.tower && Math.hypot(g.x - pl.x, g.z - pl.z) < 4);
    if (watched) { I[it.kind] = it.kind === 'scrap' || it.kind === 'tape' ? Math.max(0, I[it.kind] - 1) : 0; SAVE.custody.left += 20; toast(`A C.O. saw you pocket the ${LOOT_DEF[it.kind].name}. Confiscated · +0:20`, 2800); return true; }
    toast(`${it.kind === 'spoon' ? '🥄' : it.kind === 'scrap' ? '🔩' : it.kind === 'tape' ? '🩹' : '🪏'} Got ${LOOT_DEF[it.kind].name}${it.kind === 'scrap' || it.kind === 'tape' ? ` (${it.kind === 'scrap' ? I.scrap + '/2 scrap' : I.tape + '/1 tape'})` : ''}${canCraft() && !I.digger ? ' · craft a digger in your cell at lockdown' : ''}`, 2600); return true; }
  function lootTick(dt) {
    if (mode !== 'prison') { if (JUSTICE.loot && JUSTICE.loot.length) { for (const it of JUSTICE.loot) scene.remove(it.m); JUSTICE.loot = null; } return; }
    if (!JUSTICE.loot) spawnLoot(); JUSTICE.needT = Math.max(0, (JUSTICE.needT || 0) - dt);
    for (const it of JUSTICE.loot) { it.m.rotation.y += dt * 1.2; it.m.userData.glint.material.opacity = 0.35 + Math.sin(T * 4 + it.x) * 0.25; }
    if (JUSTICE.lastPhase !== JUSTICE.phase) { if (JUSTICE.phase === 'yard' && JUSTICE.lastPhase) spawnLoot(); JUSTICE.lastPhase = JUSTICE.phase; }
  }
  const toolLine = () => { const I = inv(), t = digTool(), parts = []; if (t) parts.push(`${t.icon} ${t.name}${t.id === 'digger' ? ' x' + I.digger : ''}`); if (!I.digger && (I.scrap || I.tape)) parts.push(`🔩${I.scrap}/2 🩹${I.tape}/1`); return parts.join(' · '); };

  /* ---------- prison jobs: pick one at the WORK DETAIL board, every unit of work cuts time off your sentence ---------- */
  const PJOBS = {
    laundry: { icon: '🧺', name: 'Laundry', desc: 'Carry dirty laundry from the blue bin to the laundry room.', need: 5, cut: 20, kind: 'carry', from: () => JUSTICE.laundryBin, to: () => JUSTICE.laundryDoor, col: '#e8e8f0', verb: 'bag' },
    kitchen: { icon: '🍲', name: 'Kitchen duty', desc: 'Grab trays at the kitchen window and serve the mess tables.', need: 6, cut: 18, kind: 'carry', from: () => JUSTICE.kitchenWin, to: (j) => JUSTICE.messTables[j.n % JUSTICE.messTables.length], col: '#c0c4cc', verb: 'tray' },
    plates: { icon: '🔧', name: 'License plates', desc: 'Stamp plates in the workshop. Hold at the press.', need: 6, cut: 24, kind: 'hold', at: () => JUSTICE.press, hold: 3.5, verb: 'plate', act: 'STAMP PLATE' },
    yard: { icon: '🗑️', name: 'Yard cleanup', desc: 'Pick up trash all over the yard.', need: 8, cut: 12, kind: 'pick', verb: 'trash' },
    mop: { icon: '🪣', name: 'Mop the cell block', desc: 'Grab a mop and clean the spills in front of the cells in your pod. Hold on each one.', need: 5, cut: 16, kind: 'spots', hold: 2.6, verb: 'spill', act: 'MOP', tool: 'mop' },
    tables: { icon: '🧽', name: 'Wipe the tables', desc: 'Scrub the grime off the mess hall and dayroom tables with a sponge. Hold on each one.', need: 6, cut: 14, kind: 'spots', hold: 2.8, verb: 'table', act: 'SCRUB', tool: 'sponge', surf: 'table' },
  };
  const nearBoard = () => mode === 'prison' && JUSTICE.board && Math.hypot(pl.x - JUSTICE.board.x, pl.z - JUSTICE.board.z) < 2.6;
  function jobMark() { if (!JUSTICE.mark) { JUSTICE.mark = placeRing(0, 0, '#7dff6a'); JUSTICE.mark.visible = false; } return JUSTICE.mark; }
  function jobItems(j) {
    const P = JUSTICE.prison, D = PJOBS[j.id], out = [];
    if (D.kind === 'pick') for (let k = 0; k < D.need; k++) { const x = P.x0 + 6 + Math.random() * 38, z = P.z0 + 20 + Math.random() * 24, m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshStandardMaterial({ color: ['#1a1a1a', '#e8e2d0', '#a8323a'][k % 3], roughness: 0.7 })); m.scale.y = 0.7; m.position.set(x, 0.5, z); scene.add(m); out.push({ m, x, z }); }
    if (D.kind === 'spots' && D.surf === 'table') { const L = JUSTICE.wipeTables.slice().sort(() => Math.random() - 0.5).slice(0, D.need);
      for (const tb of L) { const a = Math.random() * Math.PI * 2, x = tb.round ? tb.x + Math.sin(a) * tb.round : tb.x + (Math.random() - 0.5) * tb.long * 1.4, z = tb.round ? tb.z + Math.cos(a) * tb.round : tb.z + (Math.random() < 0.5 ? -1 : 1) * tb.deep * 0.6;
        const m = messDecal('grime', 0.75); m.position.set(x, tb.top + 0.008, z); scene.add(m); out.push({ m, x, z, top: tb.top, tb }); } return out; }
    if (D.kind === 'spots') for (let k = 0; k < D.need; k++) { const x = P.x0 + (myPod() === 'f' ? 33 : 7) + k * 3.6 + Math.random() * 1.2, z = P.z0 + P.S - 12.5 + Math.random() * 2, m = messDecal('spill', 2.2); m.position.set(x, 0.395, z); scene.add(m); out.push({ m, x, z }); }
    return out;
  }
  function carryProp(on, col) { const p = me(); if (JUSTICE.prop) { p.root.remove(JUSTICE.prop); JUSTICE.prop = null; } if (on) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.5), new THREE.MeshStandardMaterial({ color: col })); m.position.set(0, 1.15, 0.42); p.root.add(m); JUSTICE.prop = m; } }
  function startJob(id) { stopJob(); const j = { id, n: 0, carrying: false, holdT: 0 }; j.items = jobItems(j); JUSTICE.job = j; const D = PJOBS[id]; toast(`${D.icon} ${D.name}: ${D.need} ${D.verb}s · -${fmtT(D.cut)} each`, 2600); }
  function stopJob() { const j = JUSTICE.job; if (j) for (const it of j.items || []) if (!it.got) scene.remove(it.m); JUSTICE.job = null; toolProps(null); carryProp(false); K.goal = null; if (JUSTICE.mark) JUSTICE.mark.visible = false; }
  function workDone(sec) { const C = SAVE.custody; if (!C) return; C.left = Math.max(1, C.left - sec); C.cut = (C.cut || 0) + sec; audio.blip(880, 1320, 0.12, 'triangle', 0.08); }
  function jobUnit() {
    const j = JUSTICE.job, D = PJOBS[j.id]; j.n++; workDone(D.cut); toast(`${D.icon} ${D.name} ${j.n}/${D.need} · -${fmtT(D.cut)}`, 1300);
    if (j.n >= D.need) { const C = SAVE.custody; C.jobs = (C.jobs || 0) + 1; const bonus = 30; workDone(bonus); stopJob();
      toast(`✔ ${D.name} done · good behavior -${fmtT(bonus)} · ${fmtT(C.left)} left`, 3200);
      if (JUSTICE.phase === 'lockdown') { const c = myPCell(); pl.x = c.cx; pl.z = c.cz + 0.5; toast('A C.O. walks you back to your cell for lockdown', 2400); } }
  }
  function jobTick(dt) {
    const j = JUSTICE.job; if (!j) return; const D = PJOBS[j.id], mk = jobMark(); let goal = null;
    if (D.kind === 'carry') { goal = j.carrying ? D.to(j) : D.from(); if (Math.hypot(goal.x - pl.x, goal.z - pl.z) < 2.2) { if (j.carrying) { j.carrying = false; carryProp(false); jobUnit(); } else { j.carrying = true; carryProp(true, D.col); } } }
    else if (D.kind === 'pick') { let bd = 1e9; for (const it of j.items) { if (it.got) continue; const d = Math.hypot(it.x - pl.x, it.z - pl.z); if (d < 1.6) { it.got = true; scene.remove(it.m); jobUnit(); if (!JUSTICE.job) return; continue; } if (d < bd) { bd = d; goal = it; } } }
    else if (D.kind === 'hold') goal = D.at();
    else if (D.kind === 'spots') { let bd = 1e9; for (const it of j.items) { if (it.got) continue; const d = Math.hypot(it.x - pl.x, it.z - pl.z); if (d < bd) { bd = d; goal = it; } } }
    if (!JUSTICE.job) return;
    if (D.surf === 'table' && goal) { mk.visible = true; mk.position.set(goal.x, (goal.top || 0.36) + 0.01, goal.z); mk.scale.setScalar(0.3 + Math.sin(T * 5) * 0.04); K.goal = { x: goal.x, z: goal.z }; return; }
    K.goal = goal ? { x: goal.x, z: goal.z } : null;
    if (goal) { mk.visible = true; mk.position.set(goal.x, (pl.y || 0.35) + 0.04, goal.z); mk.scale.setScalar(1 + Math.sin(T * 5) * 0.12); } else mk.visible = false;
  }
  // the hold-E part of plates / mopping; returns true if it used the hold
  function jobHold(dt) {
    const j = JUSTICE.job; if (!j) return false; const D = PJOBS[j.id];
    if (D.kind === 'hold') { const a = D.at(); if (Math.hypot(a.x - pl.x, a.z - pl.z) > 2.2) return false; j.holdT += dt; if (Math.random() < dt * 6) audio.blip(240, 200, 0.04, 'square', 0.04); if (j.holdT >= D.hold) { j.holdT = 0; jobUnit(); } return true; }
    if (D.kind === 'spots') { const it = j.items.find((q) => !q.got && Math.hypot(q.x - pl.x, q.z - pl.z) < 1.8); if (!it) return false; j.holdT += dt; j.workT = T; j.workIt = it; it.m.material.opacity = 1 - j.holdT / D.hold; if (j.holdT >= D.hold) { j.holdT = 0; it.got = true; scene.remove(it.m); wetMark(it); jobUnit(); } return true; }
    return false;
  }
  /* ---- cleaning, for real: a mop that sweeps the floor, a sponge scrubbing circles on the table. Arms reach for the tool (simple IK). ---- */
  const TV1 = new THREE.Vector3(), TV2 = new THREE.Vector3(), TV3 = new THREE.Vector3(), TQ = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0);
  const TOOLS = {};
  // messes you can actually see: an irregular puddle with splashes (floor) or smeared grime with crumbs (tables)
  const MESS_TEX = {};
  function messTex(kind) {
    if (MESS_TEX[kind]) return MESS_TEX[kind]; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), R = (a, b) => a + Math.random() * (b - a);
    if (kind === 'spill') { g.fillStyle = 'rgba(150,96,24,.92)'; g.beginPath(); for (let k = 0; k <= 22; k++) { const a = k / 22 * Math.PI * 2, r = R(70, 112); g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill();
      for (let k = 0; k < 14; k++) { g.beginPath(); const a = R(0, 6.3), r = R(100, 124); g.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, R(4, 11), 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,240,200,.45)'; g.beginPath(); g.ellipse(100, 98, 34, 14, -.5, 0, 7); g.fill(); }
    else { for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(${R(60, 95) | 0},${R(40, 60) | 0},${R(20, 30) | 0},${R(.5, .8)})`; g.beginPath(); g.ellipse(128 + R(-50, 50), 128 + R(-50, 50), R(22, 55), R(12, 30), R(0, 3), 0, 7); g.fill(); }
      for (let k = 0; k < 40; k++) { g.fillStyle = Math.random() < .5 ? '#d9a94e' : '#7a4a1e'; g.fillRect(128 + R(-90, 90), 128 + R(-90, 90), R(3, 7), R(3, 7)); }
      g.fillStyle = 'rgba(200,30,20,.75)'; g.beginPath(); g.arc(128 + R(-40, 40), 128 + R(-40, 40), R(10, 18), 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (MESS_TEX[kind] = t);
  }
  function messDecal(kind, size) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: messTex(kind), transparent: true, opacity: 1, roughness: kind === 'spill' ? 0.05 : 0.8, metalness: kind === 'spill' ? 0.2 : 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6.28; m.renderOrder = 2; m.userData.dynamic = true; return m; }
  function toolProps(kind) {
    if (!TOOLS.mop) { const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: '#c8a26a', roughness: 0.7 }), strand = new THREE.MeshStandardMaterial({ color: '#e9e4d8', roughness: 1 });
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), wood); h.geometry.translate(0, 0.5, 0); g.add(h); g.userData.handle = h;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.1), new THREE.MeshStandardMaterial({ color: '#2a6ad8', roughness: 0.5 })); cap.position.y = 0.06; g.add(cap);
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.2, 5), strand); st.position.set(Math.cos(a) * 0.09, 0.0, Math.sin(a) * 0.06); st.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(st); }
      const bucket = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.36, 14), new THREE.MeshStandardMaterial({ color: '#f2c21a', roughness: 0.5 })); b.position.y = 0.18; bucket.add(b); const w = new THREE.Mesh(new THREE.CircleGeometry(0.21, 14), new THREE.MeshStandardMaterial({ color: '#7fa8b8', roughness: 0.1, metalness: 0.2 })); w.rotation.x = -Math.PI / 2; w.position.y = 0.33; bucket.add(w); const wh = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 10), new THREE.MeshStandardMaterial({ color: '#222' })); wh.position.set(0.18, 0.04, 0.1); wh.rotation.y = Math.PI / 2; bucket.add(wh); }
      const sp = new THREE.Group(); { const y = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.09), new THREE.MeshStandardMaterial({ color: '#ffd84a', roughness: 0.95 })); sp.add(y); const gr = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.09), new THREE.MeshStandardMaterial({ color: '#2f8a3a', roughness: 1 })); gr.position.y = -0.033; sp.add(gr); }
      const suds = []; for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, transparent: true, opacity: 0.85 })); b.visible = false; suds.push(b); }
      for (const o of [g, bucket, sp, ...suds]) { o.visible = false; o.traverse((m) => { m.userData.dynamic = true; }); scene.add(o); }
      Object.assign(TOOLS, { mop: g, bucket, sponge: sp, suds, sudI: 0 }); }
    TOOLS.mop.visible = kind === 'mop'; TOOLS.bucket.visible = kind === 'mop'; TOOLS.sponge.visible = kind === 'sponge'; if (!kind) for (const b of TOOLS.suds) b.visible = false;
  }
  function aimArm(p, k, target, bend = 0.15) {
    const a = p.arms[k]; a.up.rotation.set(0, 0, 0); a.fore.rotation.set(0, 0, 0); p.root.updateMatrixWorld(true);
    a.up.getWorldPosition(TV1); const v = TV2.copy(target).sub(TV1); a.up.parent.getWorldQuaternion(TQ); v.applyQuaternion(TQ.invert()); const len = v.length() || 1;
    a.up.rotation.z = Math.asin(clamp(v.x / len, -1, 1)); a.up.rotation.x = -Math.atan2(v.z, -v.y) + bend * 0.5; a.fore.rotation.x = -bend;
  }
  const handPos = (p, k, out) => { p.root.updateMatrixWorld(true); return p.arms[k].hand.getWorldPosition(out); };
  function placeHandle(g, from, to, len) { const d = TV3.copy(to).sub(from), L = d.length() || 1; g.position.copy(from); g.quaternion.setFromUnitVectors(UPV, d.multiplyScalar(1 / L)); g.userData.handle.scale.y = len; }
  function wetMark(it) {
    if (it.top) { for (let k = 0; k < 3; k++) puff(it.x, it.top, it.z); return; }
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20), new THREE.MeshStandardMaterial({ color: '#cfe6ee', transparent: true, opacity: 0.4, roughness: 0.02, metalness: 0.3, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(it.x, (it.y || 0.395) + 0.004, it.z); m.userData.dynamic = true; scene.add(m); JUSTICE.wet.push({ m, t: 5 });
    const s = sign('WET FLOOR', 0, 0, 0, 0.6, '#ffd60a', '#111', 0); s.position.set(it.x + 0.9, 0.75, it.z - 0.6); s.rotation.y = Math.PI; s.userData.dynamic = true; JUSTICE.wet.push({ m: s, t: 5 });
  }
  function puff(x, y, z) { const b = TOOLS.suds[TOOLS.sudI++ % TOOLS.suds.length]; b.visible = true; b.position.set(x + (Math.random() - 0.5) * 0.22, y + 0.03, z + (Math.random() - 0.5) * 0.22); b.scale.setScalar(0.6 + Math.random() * 0.8); b.userData.life = 1.2; b.material.opacity = 0.85; }
  function jobAnim(dt) {
    for (let i = JUSTICE.wet.length - 1; i >= 0; i--) { const w = JUSTICE.wet[i]; w.t -= dt; if (w.m.material) w.m.material.opacity = Math.min(w.m.material.opacity, Math.max(0, w.t / 5) * (w.m.geometry.type === 'CircleGeometry' ? 0.4 : 1)); if (w.t <= 0) { scene.remove(w.m); JUSTICE.wet.splice(i, 1); } }
    if (TOOLS.suds) for (const b of TOOLS.suds) if (b.visible) { b.userData.life -= dt; b.position.y += dt * 0.05; b.material.opacity = Math.max(0, b.userData.life / 1.2) * 0.85; if (b.userData.life <= 0) b.visible = false; }
    const pj = JUSTICE.job, PD = pj && PJOBS[pj.id], ext = mode === 'free' ? K.clean : null;
    const tool = PD && PD.tool && mode === 'prison' ? PD.tool : ext && ext.tool ? ext.tool : null, j = PD && PD.tool && mode === 'prison' ? pj : ext;
    if (!tool || ctx.inCar()) { if (TOOLS.mop && (TOOLS.mop.visible || TOOLS.sponge.visible)) toolProps(null); return; }
    const D = { tool }; toolProps(D.tool); const p = me(), working = j.workIt && !j.workIt.got && (j.working || T - (j.workT || -9) < 0.2), t = T, gy = pl.y || 0.35;
    if (D.tool === 'mop') {
      if (working) { const it = j.workIt, yaw = Math.atan2(it.x - pl.x, it.z - pl.z), fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx; pl.yaw = yaw; p.root.rotation.y = yaw;
        const sw = Math.sin(t * 5.2), fw = Math.cos(t * 2.6) * 0.18, reach = Math.min(1.05, Math.max(0.75, Math.hypot(it.x - pl.x, it.z - pl.z)));
        const head = new THREE.Vector3(pl.x + fx * (reach + fw) + rx * sw * 0.55, gy + 0.11, pl.z + fz * (reach + fw) + rz * sw * 0.55);
        const chest = new THREE.Vector3(pl.x + fx * 0.25 + rx * sw * 0.08, gy + 1.2, pl.z + fz * 0.25 + rz * sw * 0.08), dir = chest.clone().sub(head).normalize();
        aimArm(p, 0, head.clone().addScaledVector(dir, 0.95), 0.35); aimArm(p, 1, head.clone().addScaledVector(dir, 1.3), 0.5);
        p.hips.rotation.y = sw * 0.18; p.legs[0].thigh.rotation.x = -0.18; p.legs[1].thigh.rotation.x = 0.22; p.legs[1].shin.rotation.x = 0.25;
        placeHandle(TOOLS.mop, head, head.clone().addScaledVector(dir, 1), 1.5); TOOLS.mop.rotateY(sw * 0.4);
        if (Math.random() < dt * 5) puff(head.x, gy + 0.02, head.z); if (Math.random() < dt * 3) audio.blip(520 + Math.random() * 200, 380, 0.05, 'sawtooth', 0.012);
        TOOLS.bucket.position.set(pl.x - rx * 0.9 - fx * 0.2, gy, pl.z - rz * 0.9 - fz * 0.2);
      } else { const h = handPos(p, 0, new THREE.Vector3()), yaw = pl.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), foot = new THREE.Vector3(h.x + fx * 0.25, gy + 0.11, h.z + fz * 0.25);
        placeHandle(TOOLS.mop, foot, h.clone().add(new THREE.Vector3(0, 0.25, 0)), 1.5);
        TOOLS.bucket.position.set(h.x - fx * 0.1 + Math.cos(yaw) * 0.25, gy, h.z - fz * 0.1 - Math.sin(yaw) * 0.25); }
    } else {
      if (working) { const it = j.workIt, ph = t * 6.5, r = 0.17, S = new THREE.Vector3(it.x + Math.cos(ph) * r, it.top + 0.035, it.z + Math.sin(ph) * r);
        // step up to the table edge, face the grime, scrub circles; the other hand braces on the table
        const away = Math.atan2(pl.x - it.x, pl.z - it.z), stand = it.tb && it.tb.stand ? it.tb.stand : it.tb && it.tb.round ? 0.95 : 0.9; pl.x = it.x + Math.sin(away) * stand; pl.z = it.z + Math.cos(away) * stand;
        const yaw = away + Math.PI; pl.yaw = yaw; p.root.rotation.y = yaw; p.root.position.set(pl.x, gy, pl.z);
        aimArm(p, 0, S.clone().add(new THREE.Vector3(0, 0.05, 0)), 0.1); const bx2 = it.x + Math.cos(yaw) * 0.35 - Math.sin(yaw) * 0.1, bz2 = it.z - Math.sin(yaw) * 0.35 - Math.cos(yaw) * 0.1; aimArm(p, 1, new THREE.Vector3(bx2, it.top + 0.05, bz2), 0.2);
        handPos(p, 0, TV3); TOOLS.sponge.position.set(TV3.x, it.top + 0.035, TV3.z); TOOLS.sponge.rotation.set(0, yaw + ph * 0.15, 0);
        if (Math.random() < dt * 7) puff(TV3.x, it.top, TV3.z); if (Math.random() < dt * 4) audio.blip(900 + Math.random() * 300, 700, 0.04, 'sawtooth', 0.01);
      } else { handPos(p, 0, TV3); TOOLS.sponge.position.copy(TV3); TOOLS.sponge.rotation.set(0, pl.yaw, 0); }
    }
  }
  function jobLabel() { const j = JUSTICE.job; if (!j) return ''; const D = PJOBS[j.id];
    if (D.kind === 'hold' && Math.hypot(D.at().x - pl.x, D.at().z - pl.z) < 2.2) return `HOLD: ${D.act} ${Math.round(j.holdT / D.hold * 100)}%`;
    if (D.kind === 'spots' && j.items.some((q) => !q.got && Math.hypot(q.x - pl.x, q.z - pl.z) < 1.8)) return `HOLD: ${D.act} ${Math.round(j.holdT / D.hold * 100)}%`; return ''; }
  function jobsPanel() {
    const C = SAVE.custody || {}, j = JUSTICE.job;
    $('ckHi').textContent = `C.O. Marsh: "Work keeps you out of trouble. And it gets you home sooner." · ${fmtT(C.left || 0)} left${C.cut ? ` · ${fmtT(C.cut)} cut so far` : ''}`;
    let h = '<h4>JOBS</h4>';
    for (const [id, D] of Object.entries(PJOBS)) { const on = j && j.id === id;
      h += `<div class="sr"><div><b>${D.icon} ${D.name}${on ? ` · ${j.n}/${D.need}` : ''}</b><small>${D.desc} -${fmtT(D.cut)} per ${D.verb}, -${fmtT(D.cut * D.need + 30)} for the full shift.</small></div><button data-act="${on ? 'jobquit' : 'job:' + id}">${on ? 'QUIT' : j ? 'SWITCH' : 'START'}</button></div>`; }
    h += `<p class="dim" style="font-size:12px">Finish a shift for a 0:30 good-behavior bonus. On a work detail you're excused from lockdown. Sleeping in your bunk only runs the clock 2x.</p>`;
    return h;
  }
  function courtPanel(P) {
    const custody = P.kind === 'booking', S = severity();
    $('ckHi').textContent = custody ? 'Sgt. Reyes: "You are under arrest. Here are your charges."' : SAVE.pending.length || SAVE.warrant ? 'Judge Harmon: "This court is in session. How do you plead?"' : 'Judge Harmon: "No case against you today. Stay out of trouble."';
    let h = `<h4>CHARGES ${S ? '· severity ' + S : ''}</h4>${chargeSheet()}${SAVE.warrant ? `<p class="warn">⚠ Warrant: ${SAVE.warrant.why}</p>` : ''}`;
    if (custody) { h += row('Post bail and leave', `Court date in 4:00 at ${N.court}. Miss it = warrant.`, 150 + 100 * S, 'bail'); h += row('See the judge now', 'An officer takes you to court.', 0, 'tocourt', false, 'GO'); h += row('Call Attorney Lee', 'Better odds in court.', 300, 'hire', JUSTICE.lawyer, JUSTICE.lawyer ? 'HIRED' : null); }
    else if (S || SAVE.warrant) { const sen = sentenceFor(S + (SAVE.warrant ? 1 : 0), true), odds = clamp(0.45 - (S + (SAVE.warrant ? 1 : 0)) * 0.05 + (JUSTICE.lawyer ? 0.3 : 0) - (SAVE.priors || 0) * 0.1, 0.05, 0.85);
      h += row('Hire Attorney Lee', '+30% odds of not guilty.', 300, 'hire', JUSTICE.lawyer, JUSTICE.lawyer ? 'HIRED' : null);
      h += row('Plead GUILTY', `Lighter sentence: ${sen.kind === 'service' ? 'community service' : sen.kind + ' ' + fmtT(sen.secs)} + ${money(sen.fine)} fine.`, 0, 'guilty', false, 'GUILTY');
      h += row('Plead NOT GUILTY', `Go to trial. ${Math.round(odds * 100)}% chance you walk. Lose = full sentence.`, 0, 'notguilty', false, 'TRIAL');
      h += row('Hire Attorney Lee to recall your warrant', 'Warrant gone, charges stay.', 500, 'recall', !SAVE.warrant, SAVE.warrant ? null : 'NONE');
      if (mode !== 'court') h += row('Walk away', 'Leave with your warrant / court date.', 0, 'leave', false, 'LEAVE'); }
    return h;
  }
  
  function courtAct(a) {
    const S = severity();
    if (a === 'bail') { if (!pay(150 + 100 * S)) return true; SAVE.court = { due: Date.now() + 240000 }; save(); closeShop(); const pd = PLACES.find((p) => p.id === 'pd'); pl.x = pd.x; pl.z = pd.z - 3; if (ctx.moved) ctx.moved(); toast('Bailed out. Court date in 4:00 at ' + N.court + '.', 3000); return true; }
    if (a === 'tocourt') { closeShop(); mode = 'court'; pl.x = JUSTICE.court.x; pl.z = JUSTICE.court.z - 2; setTimeout(() => openPlace(JUSTICE.court), 900); toast('Escorted to ' + N.court, 1500); return true; }
    if (a === 'hire') { if (pay(300)) { JUSTICE.lawyer = true; toast('Attorney Lee is on your case'); } return false; }
    if (a === 'guilty') { trial('guilty'); return true; }
    if (a === 'notguilty') { trial('not'); return true; }
    if (a === 'leave') { closeShop(); return true; }
    if (a === 'recall') { if (pay(500)) { SAVE.warrant = null; save(); toast('Warrant recalled'); } return false; }
    return false;
  }
  /* ---------- COURT: the docket (wait your turn while other defendants go first) + a talk-it-out hearing ----------
     Walking up to Judge Harmon (or being escorted from booking / turning yourself in) puts you in the gallery. 2-4 other
     defendants are on the docket ahead of you: each one walks to the stand, pleads and gets a verdict. Then your name is
     called and the hearing plays out as a conversation with the judge, the prosecutor and (if you hired him) Attorney Lee. */
  const SPK = {
    judge: { n: 'JUDGE HARMON', c: '#ffd60a', a: '⚖' }, bailiff: { n: 'BAILIFF', c: '#c9a46a', a: 'B' }, pros: { n: 'PROSECUTOR', c: '#5aa0ff', a: 'P' },
    lee: { n: 'ATTORNEY LEE', c: '#2a9d8f', a: 'L' }, pd: { n: 'PUBLIC DEFENDER', c: '#c77dba', a: 'D' },
  };
  const DOCKET_NAMES = ['Marcus Bell', 'Tanya Ruiz', 'Dwayne "Biscuit" Cole', 'Kelly Nguyen', 'Ray Delgado', 'Shonda Price', 'Lou Moretti', 'Jasmine Hart', 'Tommy Two-Tone', 'Ava Brooks', 'Derrick Lane', 'Nina Patel', 'Pete "Rollerblade" Kim', 'Gloria Vance'];
  const CASES = [
    { ch: 'shoplifting at Dream Mart', plea: 'Not guilty, Your Honor! I was gonna pay!', pros: 'It was eleven bags of chips.', v: 'Guilty. Two hundred dollar fine.', out: 'free', re: 'Man...' },
    { ch: 'jaywalking on Ocean Dr', plea: 'Guilty. I was late for work.', v: 'Fifty dollar fine. Use the crosswalk.', out: 'free', re: 'Yes, Your Honor.' },
    { ch: 'street racing on Sunset Blvd', plea: 'Not guilty!', pros: 'We have dashcam of you doing one-twenty.', v: 'Guilty. Thirty days, county jail.', out: 'jail', re: 'This is so unfair!' },
    { ch: 'disturbing the peace', plea: 'Not guilty. My music was not that loud.', v: 'Case dismissed. Turn it down.', out: 'free', re: 'Thank you!' },
    { ch: 'possession of a stolen scooter', plea: 'Not guilty. I found it.', def: 'My client bought it in good faith, Your Honor.', v: 'Not guilty. Return the scooter.', out: 'free', re: 'Yes!' },
    { ch: 'assault at the Neon Lounge', plea: 'He swung first!', pros: 'Three witnesses say otherwise.', v: 'Guilty. Six months, state prison.', out: 'jail', re: 'Nooo!' },
    { ch: '47 unpaid parking tickets', plea: 'Guilty... all of them.', v: 'Pay the nine hundred forty dollars or lose the car.', out: 'free', re: 'Can I pay in installments?' },
    { ch: 'selling fake gun permits', plea: 'Not guilty.', pros: 'He sold one to an undercover officer.', v: 'Guilty. Ninety days.', out: 'jail', re: '...' },
    { ch: 'feeding the pigeons on Palm Ave', plea: 'Guilty, and I would do it again.', v: 'Ten dollar fine. The court is not amused.', out: 'free', re: 'They were hungry!' },
    { ch: 'driving without a license', plea: 'Not guilty. I left it at home.', v: 'Bring it in by Friday and this goes away.', out: 'free', re: 'Will do.' },
    { ch: 'spray painting a police cruiser', plea: 'Not guilty!', pros: 'You signed your name on the hood.', v: 'Guilty. Sixty days and you pay for the paint.', out: 'jail', re: 'Worth it.' },
    { ch: 'running a fake taxi service', plea: 'Guilty. Business was slow.', v: 'Five hundred dollar fine. Get a real license.', out: 'free', re: 'Okay, okay.' },
    { ch: 'breaking into the Dream Arms back room', plea: 'I was looking for the bathroom!', pros: 'With bolt cutters?', v: 'Guilty. Four months, state prison.', out: 'jail', re: 'Bathroom was locked...' },
  ];
  const CF = COURTFOLK;
  const CT = { on: false, tok: 0, speed: 1, skip: false, phase: 'wait', npcs: [], docket: [], idx: 0, escorted: false, mod: 0 };
  const CANCEL = { cancel: true };
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const ccss = document.createElement('style'); ccss.textContent = `
  #ckCourt{position:fixed;inset:0;z-index:46;display:none;pointer-events:none;font-family:Poppins,sans-serif;color:#fff}#ckCourt.on{display:block}
  #ckCourt .cdk{position:absolute;left:50%;transform:translateX(-50%);top:max(10px,env(safe-area-inset-top));width:min(560px,calc(100% - 20px));background:rgba(18,10,32,.9);border:2px solid #c9a227;border-radius:14px;padding:8px 10px;pointer-events:auto;box-shadow:0 6px 20px rgba(0,0,0,.45)}
  .cdk .ct{display:flex;align-items:center;gap:8px;font:16px Anton,Impact,sans-serif;letter-spacing:1px;color:#ffd60a}.cdk .ct small{margin-left:auto;font:800 11px Poppins,sans-serif;color:#fff;letter-spacing:0}
  .cdk .cq{display:flex;gap:5px;overflow-x:auto;margin-top:6px;scrollbar-width:none}.cdk .cq::-webkit-scrollbar{display:none}
  .cdk .cq span{flex:0 0 auto;font:700 11px Poppins,sans-serif;padding:4px 9px;border-radius:999px;background:rgba(255,255,255,.08);white-space:nowrap;border:2px solid transparent}
  .cq .done{opacity:.4;text-decoration:line-through}.cq .now{background:#ffd60a;color:#120a1c}.cq .you{border-color:#ff78c8}.cq .you.now{background:#ff78c8;color:#120a1c}
  .cdk .cb{display:flex;gap:6px;margin-top:7px}.cdk .cb button{flex:1;padding:7px 6px;border-radius:10px;border:2px solid #000;background:#2a1d40;color:#fff;font:800 11px Poppins,sans-serif;cursor:pointer}.cdk .cb button.y{background:#ffd60a;color:#120a1c}.cdk .cb button:disabled{opacity:.4}
  #ckCourt .cbox{position:absolute;left:50%;transform:translateX(-50%);bottom:max(10px,env(safe-area-inset-bottom));width:min(560px,calc(100% - 20px));max-height:58vh;overflow:auto;background:rgba(22,12,38,.96);border:3px solid #ffd60a;border-radius:18px;padding:12px 14px;pointer-events:auto;box-shadow:0 -6px 24px rgba(0,0,0,.45)}
  .cbox .chd{display:flex;align-items:center;gap:10px}.cbox .cav{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font:900 18px Poppins,sans-serif;color:#120a1c;flex:0 0 42px;border:3px solid #000}
  .cbox .cnm{font:19px Anton,Impact,sans-serif;letter-spacing:1px}.cbox .cnm small{display:block;font:700 10px Poppins,sans-serif;letter-spacing:0;opacity:.6}.cbox .ccash{margin-left:auto;font:20px Anton,Impact,sans-serif;color:#7dff6a}
  .cbox .clog{font-size:12px;margin:8px 0 0;border-left:3px solid rgba(255,255,255,.15);padding-left:8px}.cbox .clog div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.5}.cbox .clog div b{font-weight:800}
  .cbox .csay{font:600 16px/1.4 Poppins,sans-serif;margin:8px 0 2px;min-height:2.8em}.cbox .ctap{display:block;text-align:right;font:700 10px Poppins,sans-serif;opacity:.55}.cbox .ctap.off{visibility:hidden}
  .cbox .cx .charges{margin:2px 0 6px}.cchips{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}.cchips span{font:700 11px Poppins,sans-serif;padding:4px 8px;border-radius:8px;background:rgba(255,255,255,.08)}.cchips b{color:#ff78c8}.cchips i{font-style:normal;color:#ffd60a}.cbox .copts{display:grid;gap:7px;margin-top:6px}
  .copts button{display:flex;align-items:center;gap:10px;text-align:left;padding:10px 12px;border-radius:12px;border:2px solid #000;background:#ffd60a;color:#120a1c;font:800 14px Poppins,sans-serif;cursor:pointer}
  .copts button i{font-style:normal;font-size:20px}.copts button span{flex:1}.copts button small{display:block;font:600 11px Poppins,sans-serif;opacity:.8}.copts button em{font-style:normal;font:900 13px Poppins,sans-serif}
  .copts button.alt{background:#2a1d40;color:#fff;border-color:#4a3a66}.copts button.bad{background:#ff6b5e}.copts button.good{background:#7dff6a}.copts button:disabled{opacity:.4}
  .cjury{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0}.cjury span{padding:8px 4px;border-radius:8px;background:#1c1f2a;color:#8a90a0;font:700 11px/1.1 system-ui,sans-serif;text-align:center;letter-spacing:.5px;transition:background .2s}.cjury span.ng{background:#1d5a2a;color:#9dffa0}.cjury span.gu{background:#6a1a24;color:#ffb0b8}
  .cverd{font:clamp(42px,12vw,66px)/1 Anton,Impact,sans-serif;text-align:center;letter-spacing:3px;margin:8px 0 2px;text-shadow:0 4px 0 #000}.cverd.g{color:#7dff6a}.cverd.r{color:#ff4d5e}.cverd small{display:block;font:700 13px Poppins,sans-serif;letter-spacing:0;color:#fff;text-shadow:none;margin-top:6px}
  .codds{display:flex;align-items:center;gap:8px;font:800 11px Poppins,sans-serif;margin:6px 0}.codds div{flex:1;height:10px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden}.codds i{display:block;height:100%;background:linear-gradient(90deg,#ff4d5e,#ffd60a,#7dff6a);transition:width .5s}
  @media (max-height:520px){#ckCourt .cbox{max-height:62vh;padding:8px 12px}.cbox .csay{font-size:14px;min-height:2.4em}.cdk .cb{display:none}.copts button{padding:7px 10px}}`;
  document.head.appendChild(ccss);
  const cdiv = document.createElement('div'); cdiv.id = 'ckCourt'; cdiv.innerHTML = `<div class="cdk"><div class="ct">⚖ DOCKET · ${N.court}<small id="ccAhead"></small></div><div class="cq" id="ccQ"></div><div class="cb" id="ccB"></div></div>
    <div class="cbox" id="ccBox"><div class="chd"><div class="cav" id="ccAv"></div><div class="cnm" id="ccNm"></div><div class="ccash" id="ccCash"></div></div><div class="clog" id="ccLog"></div><div class="csay" id="ccSay"></div><span class="ctap" id="ccTap">TAP TO CONTINUE ▸</span><div class="cx" id="ccX"></div><div class="copts" id="ccOpts"></div></div>`;
  document.body.appendChild(cdiv);
  $('ccBox').addEventListener('click', (e) => { if (!e.target.closest('button')) CT.skip = true; });
  function chargeChips() { const G = new Map(); for (const c of SAVE.pending) { const g = G.get(c.why) || { n: 0, stars: c.stars }; g.n++; G.set(c.why, g); }
    const TAG = { F: '<b style="color:#ff4d5e">FELONY</b>', M: '<b style="color:#ffb347">MISD.</b>', I: '<b style="color:#9fd3ff">INFR.</b>' };
    return `<div class="cchips">${[...G].map(([why, g]) => `<span>${TAG[lawClass(why)]} ${why}${g.n > 1 ? ` <b>×${g.n}</b>` : ''} <i>${'★'.repeat(g.stars)}</i></span>`).join('')}</div>${SAVE.missedCourt ? `<p class="warn">Missed court dates: ${SAVE.missedCourt}${SAVE.missedCourt >= 2 ? ' · MANDATORY JAIL' : ''}</p>` : ''}`; }
  const meName = () => (ctx.playerName ? ctx.playerName() : SAVE.name) || 'Rider';
  const spk = (k) => SPK[k] || (k === 'you' ? { n: meName().toUpperCase(), c: '#ff78c8', a: meName()[0].toUpperCase(), sub: 'YOU' } : typeof k === 'object' ? k : { n: String(k).toUpperCase(), c: '#bbbbbb', a: String(k)[0] });
  const LOG = [];
  function check(tok) { if (tok !== CT.tok) throw CANCEL; }
  async function pause(ms, tok) { const t0 = performance.now(); for (;;) { check(tok); if (CT.skip) { CT.skip = false; return; } if ((performance.now() - t0) * CT.speed >= ms) return; await frame(); } }
  // one line of dialogue: speaker chip, typewriter text, speech bubble in the room, then a beat to read it (tap skips)
  async function line(who, text, person, hold) {
    const tok = CT.tok, S = spk(who); check(tok);
    $('ccAv').textContent = S.a; $('ccAv').style.background = S.c; $('ccNm').innerHTML = `<span style="color:${S.c}">${S.n}</span>${S.sub ? `<small>${S.sub}</small>` : ''}`; $('ccTap').classList.remove('off');
    $('ccLog').innerHTML = LOG.slice(-2).map((l) => `<div><b style="color:${l.c}">${l.n}:</b> ${l.t}</div>`).join('');
    if (person) chatter.say(person, text.length > 70 ? text.slice(0, 68) + '…' : text, { vol: 0.7 });
    CT.skip = false; let i = 0;
    while (i < text.length) { check(tok); if (CT.skip) { CT.skip = false; i = text.length; } else i = Math.min(text.length, i + Math.max(1, Math.round(CT.speed * 1.6))); $('ccSay').textContent = text.slice(0, i); await frame(); }
    await pause(hold ?? (900 + text.length * 30), tok);
    LOG.push({ n: S.n, c: S.c, t: text }); if (LOG.length > 8) LOG.shift();
  }
  // show a set of choices and wait for one: [{k, icon, label, sub, cls, right, off}]
  function choose(opts, tok) {
    $('ccTap').classList.add('off');
    return new Promise((res, rej) => {
      $('ccOpts').innerHTML = opts.map((o) => `<button data-k="${o.k}" class="${o.cls || ''}" ${o.off ? 'disabled' : ''}>${o.icon ? `<i>${o.icon}</i>` : ''}<span>${o.label}${o.sub ? `<small>${o.sub}</small>` : ''}</span>${o.right ? `<em>${o.right}</em>` : ''}</button>`).join('');
      $('ccOpts').querySelectorAll('button').forEach((b) => (b.onclick = () => { if (tok !== CT.tok) return rej(CANCEL); $('ccOpts').innerHTML = ''; audio.blip(660, 880, 0.06, 'square', 0.05); res(b.dataset.k); }));
      const watch = () => { if (tok !== CT.tok) { $('ccOpts').innerHTML = ''; rej(CANCEL); } else if ($('ccOpts').children.length) requestAnimationFrame(watch); }; requestAnimationFrame(watch);
    });
  }
  const gavel = (n = 2) => { for (let k = 0; k < n; k++) setTimeout(() => audio.blip(170, 80, 0.16, 'square', 0.14), k * 230); };
  function paintDocket() {
    const ahead = CT.docket.length - CT.idx;
    $('ccQ').innerHTML = CT.docket.map((d, k) => `<span class="${k < CT.idx ? 'done' : k === CT.idx && CT.phase === 'wait' ? 'now' : ''}">#${d.no} ${d.name.split(' ')[0]}</span>`).join('') + `<span class="you ${CT.phase === 'hear' ? 'now' : ''}">#${CT.myNo} YOU</span>`;
    $('ccAhead').textContent = CT.phase === 'hear' ? 'YOUR CASE' : ahead > 0 ? `${ahead} ahead of you` : 'You are next';
    $('ccB').innerHTML = CT.phase === 'wait' ? `<button id="ccFast" class="${CT.speed > 1 ? 'y' : ''}">⏩ ${CT.speed > 1 ? 'FAST' : 'SPEED UP'}</button><button id="ccLee" ${JUSTICE.lawyer ? 'disabled' : ''}>${JUSTICE.lawyer ? '✔ LEE HIRED' : '📞 HIRE LEE $300'}</button>${CT.escorted ? '' : '<button id="ccOut">🚪 LEAVE</button>'}` : '';
    $('ccCash').textContent = money(SAVE.cash);
    const f = $('ccFast'); if (f) f.onclick = () => { CT.speed = CT.speed > 1 ? 1 : 2.6; paintDocket(); };
    const l = $('ccLee'); if (l) l.onclick = () => { if (pay(300)) { JUSTICE.lawyer = true; toast('Attorney Lee is on his way'); } paintDocket(); };
    const o = $('ccOut'); if (o) o.onclick = () => { leaveCourt(); toast(SAVE.court ? 'You left. Your court date still stands.' : 'You left the courthouse.', 2200); };
  }
  /* --- docket NPCs: sit in the gallery pews, walk to the stand, walk out --- */
  function courtRoom() { return JUSTICE.court.room; }
  function spawnDefendant(k) {
    const R = courtRoom(), look = { skin: Math.floor(Math.random() * 6), hair: ['fade', 'twists', 'bun', 'long', 'ponytail'][Math.floor(Math.random() * 5)], hairCol: ['#1d1410', '#2a1a10', '#e8d070', '#b0302a', '#111111'][Math.floor(Math.random() * 5)], top: ['tank', 'jacket', 'hoodie', 'suit'][Math.floor(Math.random() * 4)], topCol: ['#e23a5a', '#2a6fd6', '#f2f2f2', '#1c1c22', '#ffb300', '#2a9d8f', '#9b59ff'][Math.floor(Math.random() * 7)], pants: ['#1c1c22', '#3a5a9a', '#3a2a20'][k % 3], shoes: '#f2f2f2', cap: Math.random() < 0.3, chain: Math.random() < 0.3, body: Math.random() < 0.45 ? 'female' : 'male' };
    const p = makePerson(look), side = k % 2 ? 1 : -1, row = Math.floor(k / 2), seat = { x: R.cx + side * (3 + (k % 3) * 1.2), z: R.bz - 15 - row * 3 };
    p.root.position.set(seat.x, 0.8 - 0.85, seat.z); scene.add(p.root);
    const n = { p, x: seat.x, z: seat.z, seat, sit: true, path: [], yaw: 0 }; CT.npcs.push(n); return n;
  }
  function walk(n, pts) { n.sit = false; n.path = pts.slice(); }
  function courtNpcTick(dt) {
    for (const n of CT.npcs) {
      if (n.path.length) { const t = n.path[0], dx = t.x - n.x, dz = t.z - n.z, d = Math.hypot(dx, dz), v = 1.7 * CT.speed; if (d < 0.15) { n.path.shift(); if (!n.path.length && n.gone) { scene.remove(n.p.root); n.dead = true; } continue; } const s = Math.min(d, v * dt); n.x += dx / d * s; n.z += dz / d * s; n.yaw = Math.atan2(dx, dz); animPerson(n.p, v, dt); }
      else { if (n.face !== undefined) n.yaw += wrapA(n.face - n.yaw) * Math.min(1, dt * 6); animPerson(n.p, 0, dt, false, false, n.sit); }
      n.p.root.position.set(n.x, n.sit ? 0.8 - 0.85 : 0.28, n.z); n.p.root.rotation.y = n.yaw;
    }
    CT.npcs = CT.npcs.filter((n) => !n.dead);
  }
  const arrived = async (n, tok, max = 9000) => { const t0 = performance.now(); while (n.path.length && (performance.now() - t0) * CT.speed < max) { check(tok); await frame(); } };
  /* --- one defendant's case, start to finish --- */
  async function npcCase(d, tok) {
    const R = courtRoom(), J = JUSTICE.court.clerk.p, n = d.npc, stand = { x: R.cx, z: R.bz - 6.2 }, aisle = { x: R.cx, z: R.bz - 13.6 };
    paintDocket();
    await line('bailiff', `Case number ${d.no}. The People versus ${d.name}. Step forward.`, CF.bailiff && CF.bailiff.p);
    walk(n, [{ x: n.x, z: aisle.z }, aisle, stand]); await arrived(n, tok); n.face = 0;
    await line('judge', `${d.name.split(' ')[0]}, you are charged with ${d.c.ch}. How do you plead?`, J);
    await line({ n: d.name.toUpperCase(), c: '#bbbbbb', a: d.name[0], sub: 'DEFENDANT' }, d.c.plea, n.p);
    if (d.c.pros) await line('pros', d.c.pros, CF.pros && CF.pros.p);
    if (d.c.def) await line('pd', d.c.def, CF.pd && CF.pd.p);
    gavel(); await line('judge', d.c.v, J, 1400);
    await line({ n: d.name.toUpperCase(), c: '#bbbbbb', a: d.name[0], sub: 'DEFENDANT' }, d.c.re, n.p, 700);
    n.gone = true; n.face = undefined;
    if (d.c.out === 'jail') walk(n, [{ x: R.cx - 4, z: R.bz - 7 }, { x: R.cx - 7.5, z: R.bz - 7.6 }]);   // the bailiff takes them through the side door
    else walk(n, [aisle, { x: R.cx, z: R.fz + 0.8 }]);
    await pause(900, tok);
  }
  /* --- your hearing --- */
  const baseOdds = () => { const S = severity() + (SAVE.warrant ? 1 : 0); return clamp(0.45 - S * 0.05 + (JUSTICE.lawyer ? 0.3 : 0) - (SAVE.priors || 0) * 0.1, 0.05, 0.85); };
  const oddsNow = () => clamp(baseOdds() + CT.mod, 0.03, 0.92);
  const oddsBar = () => `<div class="codds">TRIAL ODDS<div><i style="width:${Math.round(oddsNow() * 100)}%"></i></div>${Math.round(oddsNow() * 100)}%</div>`;
  const senTxt = (s) => (s.kind === 'service' ? 'community service' : `${s.kind === 'jail' ? 'county jail' : 'state prison'} ${fmtT(s.secs)}`) + ` + ${money(s.fine)} fine`;
  /* --- the jury (six townspeople in the box) and witnesses for serious cases --- */
  const JUROR_NAMES = ['Juror 1 · Mr. Okafor', 'Juror 2 · Ms. Reyes', 'Juror 3 · Mr. Lindqvist', 'Juror 4 · Mrs. Chen', 'Juror 5 · Ms. Duval', 'Juror 6 · Mr. Brooks'];
  const jurorSpk = (k) => ({ n: JUROR_NAMES[k].split(' · ')[1].toUpperCase(), c: '#e9c46a', a: String(k + 1), sub: 'JUROR ' + (k + 1) });
  async function standUp(j, up, tok) { if (!j) return; const y0 = 0.8 - 0.85, y1 = 0.28; for (let i = 0; i <= 8; i++) { j.p.root.position.y = up ? y0 + (y1 - y0) * i / 8 : y1 + (y0 - y1) * i / 8; await frame(); } }
  function jurorMurmur(good) {   // the jury reacts to what they just heard
    const JY = CF.jury || []; if (!JY.length) return; const j = JY[Math.floor(Math.random() * JY.length)];
    chatter.say(j.p, good ? ['Hm. Fair point.', 'That makes sense.', '*nods*'][Math.floor(Math.random() * 3)] : ['Oh, come on.', 'Yeah right.', '*shakes head*'][Math.floor(Math.random() * 3)], { vol: 0.4 });
  }
  // the jury votes one by one; the foreperson reads the result
  async function juryVerdict(tok) {
    const JY = CF.jury || [], odds = oddsNow();
    const win = Math.random() < odds, hung = Math.random() < 0.08;
    let ng = hung ? 3 : win ? 4 + Math.floor(Math.random() * 3) : Math.floor(Math.random() * 3);   // not-guilty votes out of 6
    const votes = Array.from({ length: 6 }, (_, k) => k < ng).sort(() => Math.random() - 0.5);
    await line('judge', 'Members of the jury, have you reached a verdict?', JUSTICE.court.clerk.p, 300);
    await standUp(JY[0], true, tok);
    await line(jurorSpk(0), 'We have, Your Honor. We will poll the jury.', JY[0] && JY[0].p, 500);
    const chips = []; const paint = () => { $('ccX').innerHTML = `<div class="cjury">${votes.map((v, k) => `<span class="${k < chips.length ? (chips[k] ? 'ng' : 'gu') : ''}">${k < chips.length ? (chips[k] ? 'NOT GUILTY' : 'GUILTY') : 'JUROR ' + (k + 1)}</span>`).join('')}</div>`; };
    paint(); $('ccTap').classList.add('off');
    for (let k = 0; k < 6; k++) {
      if (k) await standUp(JY[k], true, tok);
      audio.blip(votes[k] ? 520 : 160, votes[k] ? 620 : 120, 0.12, 'triangle', 0.12);
      chips.push(votes[k]); paint(); if (JY[k]) chatter.say(JY[k].p, votes[k] ? 'Not guilty.' : 'Guilty.', { vol: 0.6 });
      await pause(750, tok); if (k) await standUp(JY[k], false, tok);
    }
    await standUp(JY[0], false, tok);
    if (hung) { await line('judge', 'Three to three. The jury is hung. I am declaring a mistrial, and the People will not retry this case.', JUSTICE.court.clerk.p); return { win: true, sen: null, hung: true }; }
    return { win: ng >= 4, sen: ng >= 4 ? null : sentenceFor(severity() + (SAVE.warrant ? 1 : 0), false), votes: ng };
  }
  // what a witness saw, built from the charges you are actually facing
  function witnessFor(c) {
    const cop = /officer|cop|police/i.test(c.why), gun = /shot|shoot|gun|fired/i.test(c.why), boom = /explo|blew/i.test(c.why);
    if (cop) return { n: 'OFFICER DIAZ', look: { skin: 2, hair: 'fade', hairCol: '#111111', top: 'jacket', topCol: '#1b2a4a', pants: '#1b2a4a' }, cop: true,
      says: [`I was on patrol when the defendant ${/down|knock|ran/i.test(c.why) ? 'took my partner down' : 'came at us'}.`, 'I got a good look. It was the defendant, no question.'] };
    const who = [['MS. ALVAREZ', { skin: 3, hair: 'long', hairCol: '#2a1a10', top: 'tee', topCol: '#e76f51', pants: '#2a3a5a' }], ['MR. WASHINGTON', { skin: 5, hair: 'fade', top: 'jacket', topCol: '#3a5a40', pants: '#222222' }], ['MRS. KOWALSKI', { skin: 0, hair: 'bun', hairCol: '#bbbbbb', top: 'suit', topCol: '#6d597a', pants: '#333333' }]][Math.floor(Math.random() * 3)];
    return { n: who[0], look: who[1], says: [gun ? 'I heard shots and dove behind a car.' : boom ? 'There was a huge explosion. The windows shook.' : 'I was across the street when it happened.', 'When I looked up, I saw the defendant right there.'] };
  }
  async function witnessStand(c, tok) {
    const R = courtRoom(), W = witnessFor(c), p = makePerson(W.look); const n = { p, x: R.cx - 2, z: R.fz + 1.2, sit: false, path: [], yaw: 0 };
    p.root.position.set(n.x, 0.28, n.z); scene.add(p.root); CT.npcs.push(n);
    const S = { n: W.n, c: W.cop ? '#5aa0ff' : '#cfcfcf', a: W.n[0] === 'O' ? '👮' : W.n.split(' ')[1][0], sub: 'WITNESS FOR THE PROSECUTION' };
    await line('pros', `The People call ${W.n.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())} to the stand.`, CF.pros && CF.pros.p);
    walk(n, [{ x: R.cx, z: R.bz - 13.6 }, { x: R.cx + 4.6, z: R.bz - 8.6 }, { x: R.cx + 6.5, z: R.bz - 6.6 }]); await arrived(n, tok); n.face = Math.PI;
    await line('bailiff', 'Do you swear to tell the truth, the whole truth and nothing but the truth?', CF.bailiff && CF.bailiff.p, 600);
    await line(S, 'I do.', p, 400);
    await line('pros', `Tell the jury what you saw.`, CF.pros && CF.pros.p, 300);
    for (const t of W.says) await line(S, t, p);
    jurorMurmur(false); CT.mod -= W.cop ? 0.08 : 0.05;
    $('ccX').innerHTML = oddsBar();
    await line('judge', 'Cross-examination?', JUSTICE.court.clerk.p, 200);
    const opts = [
      { k: 'far', icon: '🔍', label: '"How far away were you?"', sub: 'Shake their memory', cls: 'alt' },
      { k: 'liar', icon: '😠', label: '"You\'re lying!"', sub: 'Attack them. Risky.', cls: 'bad' },
      { k: 'none', icon: '🤐', label: 'No questions', sub: 'Let it go' },
    ];
    if (JUSTICE.lawyer) opts.unshift({ k: 'lee', icon: '⚖️', label: 'Attorney Lee cross-examines', sub: 'He is good at this', cls: 'good' });
    const k = await choose(opts, tok);
    if (k === 'lee') { await line('lee', 'You said it was dark. And you were how far away? Fifty feet? A hundred?', null); await line(S, 'I... it happened fast.', p); CT.mod += 0.12; jurorMurmur(true); }
    else if (k === 'far') { await line('you', 'How far away were you, exactly?'); if (Math.random() < 0.55) { await line(S, 'Well... pretty far, I guess.', p); CT.mod += 0.08; jurorMurmur(true); } else { await line(S, 'Close enough to see your face.', p); CT.mod -= 0.03; jurorMurmur(false); } }
    else if (k === 'liar') { await line('you', 'You are lying! You were not even there!'); if (Math.random() < 0.25) { await line(S, 'I... I might have the wrong person.', p); CT.mod += 0.14; jurorMurmur(true); } else { gavel(2); await line('judge', 'Order! Badgering the witness will not help you.', JUSTICE.court.clerk.p); CT.mod -= 0.08; jurorMurmur(false); } }
    else await line('you', 'No questions, Your Honor.');
    await line('judge', 'The witness may step down.', JUSTICE.court.clerk.p, 300);
    n.face = undefined; walk(n, [{ x: R.cx + 4.6, z: R.bz - 8.6 }, { x: R.cx, z: R.bz - 13.6 }, { x: R.cx, z: R.fz + 0.8 }]); setTimeout(() => { n.dead = true; scene.remove(p.root); }, 7000);
    $('ccX').innerHTML = oddsBar();
  }
  async function hearing(tok) {
    const R = courtRoom(), J = JUSTICE.court.clerk.p, name = meName();
    CT.phase = 'hear'; paintDocket();
    await line('bailiff', `Case number ${CT.myNo}. The People versus ${name}. Step up to the stand.`, CF.bailiff && CF.bailiff.p);
    pl.x = JUSTICE.court.x; pl.z = JUSTICE.court.z; pl.yaw = 0; me().root.rotation.y = 0; if (ctx.moved) ctx.moved();
    await pause(700, tok);
    const S = severity();
    $('ccX').innerHTML = `<b style="font:15px Anton,Impact;color:#22e6ff;letter-spacing:1px">CHARGES · severity ${S}</b>${chargeChips()}${SAVE.warrant ? `<p class="warn">⚠ Warrant: ${SAVE.warrant.why}</p>` : ''}`;
    await line('judge', `${name}. You are charged with ${SAVE.pending.length} count${SAVE.pending.length === 1 ? '' : 's'}. Severity ${S}.${S >= 10 ? ' That is a long list.' : ''}`, J, 1700);
    if (SAVE.warrant) await line('judge', `And there is an active warrant: ${SAVE.warrant.why.toLowerCase()}.`, J);
    { const cls = SAVE.pending.map((c) => lawClass(c.why)); const fel = cls.filter((c) => c === 'F').length;
      if (fel) await line('judge', `${fel} of these ${fel === 1 ? 'is a felony' : 'are felonies'}. A guilty verdict means state prison.`, J);
      else if ((SAVE.missedCourt || 0) >= 2) await line('judge', 'You have missed this court twice. Jail time is mandatory.', J);
      else if (SAVE.pending.some((c) => /unpaid tickets/i.test(c.why))) await line('judge', 'A stack of unpaid tickets. This court does not take that lightly.', J); }
    if (SAVE.priors) await line('pros', `The defendant has ${SAVE.priors} prior${SAVE.priors > 1 ? 's' : ''}, Your Honor. The People ask for the maximum.`, CF.pros && CF.pros.p);
    else if (S >= 8) await line('pros', 'The People will be asking for prison time, Your Honor.', CF.pros && CF.pros.p);
    if (JUSTICE.lawyer) await line('lee', 'Attorney Lee for the defense. My client is ready, Your Honor.');
    // plea
    for (;;) {
      const sen = sentenceFor(S + (SAVE.warrant ? 1 : 0), true), full = sentenceFor(S + (SAVE.warrant ? 1 : 0), false);
      $('ccX').innerHTML = `${chargeChips()}${SAVE.warrant ? `<p class="warn">⚠ Warrant: ${SAVE.warrant.why}</p>` : ''}${oddsBar()}`;
      await line('judge', 'How do you plead?', J, 200);
      const k = await choose([
        { k: 'guilty', icon: '🙇', label: 'Plead GUILTY', sub: `Deal: ${senTxt(sen)}`, cls: 'alt' },
        { k: 'not', icon: '✊', label: 'Plead NOT GUILTY', sub: `Go to trial. Lose = ${senTxt(full)}`, right: `${Math.round(oddsNow() * 100)}%` },
        ...(JUSTICE.lawyer ? [] : [{ k: 'hire', icon: '📞', label: 'Call Attorney Lee', sub: '+30% trial odds', right: money(300), cls: 'good', off: SAVE.cash < 300 }]),
        ...(SAVE.warrant && JUSTICE.lawyer ? [{ k: 'recall', icon: '📄', label: 'Have Lee recall the warrant', sub: 'Warrant gone, charges stay', right: money(500), cls: 'alt', off: SAVE.cash < 500 }] : []),
      ], tok);
      if (k === 'hire') { if (pay(300)) { JUSTICE.lawyer = true; paintDocket(); await line('you', 'Your Honor, I want my lawyer.'); await line('lee', 'Sorry I am late, Your Honor. I represent the defendant.', null, 1200); } continue; }
      if (k === 'recall') { if (pay(500)) { SAVE.warrant = null; save(); await line('lee', 'Your Honor, we move to recall the warrant. It was a paperwork error.'); gavel(1); await line('judge', 'Granted. The warrant is recalled. The charges stand.', J); } continue; }
      if (k === 'guilty') {
        await line('you', 'Guilty, Your Honor.');
        await line('judge', 'The court appreciates your honesty. I will accept the deal.', J);
        return finish({ win: false, sen: sentenceFor(severity() + (SAVE.warrant ? 1 : 0), true) }, tok);
      }
      break;
    }
    // trial: say your piece
    await line('you', 'Not guilty, Your Honor.');
    await line('judge', 'Very well. We go to trial. The defendant may address the court.', J, 400);
    const heavy = SAVE.pending.some((c) => /officer|cop|shot|murder|prison/i.test(c.why));
    const opts = [
      { k: 'sorry', icon: '🙏', label: '"I\'m sorry. It won\'t happen again."', sub: 'Show remorse', cls: 'alt' },
      { k: 'self', icon: '🛡️', label: '"It was self-defense."', sub: heavy ? 'Risky with charges like these' : 'Could work', cls: 'alt' },
      { k: 'there', icon: '🤷', label: '"I wasn\'t even there."', sub: 'Big gamble', cls: 'alt' },
      { k: 'mouth', icon: '😤', label: '"This court is a joke!"', sub: 'Feels good. Probably a mistake.', cls: 'bad' },
    ];
    if (JUSTICE.lawyer) opts.unshift({ k: 'lee', icon: '⚖️', label: 'Let Attorney Lee do the talking', sub: 'Best move with a lawyer', cls: 'good' });
    $('ccX').innerHTML = oddsBar();
    const say = await choose(opts, tok);
    if (say === 'lee') { await line('lee', 'Your Honor, the evidence is thin and the witnesses contradict each other.'); CT.mod += 0.1; jurorMurmur(true); await line('judge', 'Noted, counselor.', J); }
    else if (say === 'sorry') { await line('you', 'I am sorry, Your Honor. It will not happen again.'); CT.mod += 0.06; await line('judge', 'Remorse is noted.', J); }
    else if (say === 'self') { await line('you', 'It was self-defense. I had no choice.'); if (heavy) { CT.mod -= 0.06; await line('pros', 'Self-defense? Against police officers?', CF.pros && CF.pros.p); } else { CT.mod += 0.1; await line('judge', 'The court will consider that.', J); } }
    else if (say === 'there') { await line('you', 'I was not even there, Your Honor!'); if (Math.random() < 0.4) { CT.mod += 0.14; await line('pros', 'Uh... the witness is not sure about the face, Your Honor.', CF.pros && CF.pros.p); } else { CT.mod -= 0.1; await line('pros', 'We have you on three different cameras.', CF.pros && CF.pros.p); } }
    else { await line('you', 'This whole court is a joke!'); gavel(3); CT.mod -= 0.2; jurorMurmur(false); addCharge('Contempt of court', 1); await line('judge', 'Order! That is contempt of court. One more charge.', J); }
    $('ccX').innerHTML = oddsBar();
    // serious cases: the prosecution puts witnesses on the stand
    const serious = SAVE.pending.filter((c) => c.stars >= 2 || /officer|cop|shot|explo|took someone/i.test(c.why));
    if (serious.length || severity() >= 8) { const picks = (serious.length ? serious : SAVE.pending).slice(-2); for (const c of picks.slice(0, severity() >= 10 ? 2 : 1)) await witnessStand(c, tok); }
    await line('pros', 'The People rest, Your Honor.', CF.pros && CF.pros.p, 700);
    if (JUSTICE.lawyer) await line('lee', 'The defense rests.', null, 600);
    // the verdict, with a beat of suspense
    await line('judge', 'The jury will now deliberate.', J, 300);
    $('ccX').innerHTML = `${oddsBar()}<div class="cverd" id="ccV">· · ·</div>`; $('ccTap').classList.add('off');
    for (let k = 0; k < 6; k++) { audio.blip(110 + k * 12, 100 + k * 12, 0.09, 'triangle', 0.08); await pause(260, tok); }
    return finish(await juryVerdict(tok), tok);
  }
  async function finish(v, tok) {
    const J = JUSTICE.court.clerk.p; gavel(2);
    const tally = v.votes !== undefined ? `<br>Jury ${v.win ? v.votes + '–' + (6 - v.votes) + ' not guilty' : (6 - v.votes) + '–' + v.votes + ' guilty'}` : '';
    $('ccX').innerHTML = v.hung ? `<div class="cverd g">MISTRIAL<small>Hung jury, 3–3. Charges dropped.</small></div>` : v.win ? `<div class="cverd g">NOT GUILTY<small>Case dismissed. Your record is clean.${tally}</small></div>` : `<div class="cverd r">GUILTY<small>${senTxt(v.sen)}${tally}</small></div>`;
    await line('judge', v.win ? 'Not guilty. You are free to go.' : v.sen.kind === 'service' ? `Guilty. ${money(v.sen.fine)} fine and community service.` : v.sen.kind === 'jail' ? `Guilty. ${fmtT(v.sen.secs)} in county jail.` : `Guilty. ${fmtT(v.sen.secs)} in ${N.prison.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}.`, J, 300);
    await choose([{ k: 'ok', icon: v.win ? '🎉' : '⛓️', label: v.win ? 'Walk out free' : v.sen.kind === 'service' ? 'Start community service' : 'Go with the bailiff', cls: v.win ? 'good' : '' }], tok);
    endCourt(); applyVerdict(v);
  }
  function applyVerdict(v) {
    JUSTICE.lawyer = false; SAVE.court = null; SAVE.warrant = null;
    if (v.win) { SAVE.pending = []; SAVE.missedCourt = 0; save(); toast('NOT GUILTY! Case dismissed.', 2600); mode = 'free'; return; }
    const sen = v.sen; cash(-Math.min(SAVE.cash, sen.fine)); mode = 'free';
    if (sen.kind === 'service') { SAVE.pending = []; save(); startService(); toast(`GUILTY: fine ${money(sen.fine)} + community service (pick up 6 bags of trash)`, 3200); }
    else { SAVE.pending = []; save(); startCustody(sen.kind, sen.secs); }
  }
  async function runCourt(tok) {
    try {
      for (CT.idx = 0; CT.idx < CT.docket.length; CT.idx++) await npcCase(CT.docket[CT.idx], tok);
      await hearing(tok);
    } catch (e) { if (e !== CANCEL) { console.error(e); endCourt(); } }
  }
  function enterCourt() {
    const R = courtRoom(); if (!R) return;
    if (!(SAVE.pending.length || SAVE.warrant)) { chatter.say(JUSTICE.court.clerk.p, 'No case against you today. Stay out of trouble.'); toast('Judge Harmon: "No case against you today."', 2200); return; }
    CT.escorted = mode === 'court'; CT.on = true; CT.tok++; CT.speed = 1; CT.mod = 0; CT.phase = 'wait'; LOG.length = 0;
    if (SAVE.court) { SAVE.court.due = Math.max(SAVE.court.due, Date.now() + 300000); save(); }   // checked in: the clock stops while you wait
    SHOP = JUSTICE.court; state = 'shop'; document.exitPointerLock?.(); document.body.classList.add('incourt');
    pl.x = R.cx + 1.4; pl.z = R.bz - 14.2; pl.yaw = 0; me().root.rotation.y = 0; if (ctx.moved) ctx.moved();
    // 2-4 people ahead of you on the docket
    const n = 2 + Math.floor(Math.random() * 3), names = DOCKET_NAMES.slice().sort(() => Math.random() - 0.5), cases = CASES.slice().sort(() => Math.random() - 0.5), base = 100 + Math.floor(Math.random() * 800);
    CT.docket = []; for (let k = 0; k < n; k++) { const d = { no: base + k, name: names[k], c: cases[k] }; d.npc = spawnDefendant(k); CT.docket.push(d); }
    CT.myNo = base + n; $('ccX').innerHTML = ''; $('ccOpts').innerHTML = ''; $('ccSay').textContent = ''; $('ccLog').innerHTML = '';
    cdiv.classList.add('on'); paintDocket(); gavel(1);
    toast(CT.escorted ? 'Escorted to court. Wait for your name to be called.' : `You're on the docket. ${n} cases ahead of you.`, 2600);
    runCourt(CT.tok);
  }
  function endCourt() { CT.tok++; CT.on = false; cdiv.classList.remove('on'); for (const n of CT.npcs) scene.remove(n.p.root); CT.npcs = []; $('ccOpts').innerHTML = ''; $('ccX').innerHTML = ''; closeShop(); }
  function leaveCourt() { if (CT.escorted) return; const R = courtRoom(); endCourt(); pl.x = R.cx; pl.z = R.fz - 2; if (ctx.moved) ctx.moved(); }
  /* ---------- the gun store + PD building ---------- */
  /* ---------- DREAM ARMS: a real walk-in gun store (door, window wall, shelves, wall racks, glass counter, clerk) ---------- */
  const MCACHE = new Map(); const mc = (c, r = 0.8, m = 0) => { const k = c + r + m; let x = MCACHE.get(k); if (!x) { x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); MCACHE.set(k, x); } return x; };
  function bxm(w, h, d, mat, x, y, z, sol, shadow = true) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof mat === 'string' ? mc(mat) : mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); if (sol) city.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, sol === true ? y + h / 2 + 0.2 : sol, 'wall'); return m; }
  const ck_lights = []; const COURTCAM = {}; const SPOTS = [], STORE_LIGHTS = []; let ARMS = null, INSP = null;
  function buildArmsStore(L) {
    const cx = L.x0 + 30, zf = L.z0 + 6, W = 28, D = 18, H = 9, CH = 4.6, zb = zf + D, T = 0.5, base = 0.27;
    const wall = mc('#4a3d36', 0.9), slat = mc('#3b3d46', 0.7), wood = mc('#6a4a2c', 0.8), red = mc('#b5121b', 0.6), steel = mc('#3a3d44', 0.5, 0.5);
    const glassM = new THREE.MeshPhysicalMaterial({ color: '#cfefff', transparent: true, opacity: 0.32, roughness: 0.05, side: THREE.DoubleSide, emissive: '#ffe9b0', emissiveIntensity: 0.12, depthWrite: false });
    // floor + runner + doormat
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mc('#7a7064', 0.95)); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, base, zf + D / 2); fl.receiveShadow = true; scene.add(fl);
    const run = new THREE.Mesh(new THREE.PlaneGeometry(4, D - 6), mc('#8a1f26', 1)); run.rotation.x = -Math.PI / 2; run.position.set(cx, base + 0.01, zf + 3 + (D - 6) / 2); scene.add(run);
    // front wall: low wall + big shop windows either side of a 6m open door, lintel over the door
    for (const s of [-1, 1]) {
      const x = cx + s * 8.5; bxm(11, 0.75, T, wall, x, base + 0.37, zf, false); bxm(11, H - 3.6, T, wall, x, 3.6 + (H - 3.6) / 2, zf, false);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.85), glassM); gl.position.set(x, 2.2, zf); scene.add(gl);
      for (let k = 0; k <= 4; k++) bxm(0.14, 2.9, 0.22, steel, x - 5.5 + k * 2.75, 2.2, zf, false, false);
      city.solid(x - 5.5, zf - T / 2, x + 5.5, zf + T / 2, H, 'bldg');
    }
    bxm(6, H - 4.2, T, wall, cx, 4.2 + (H - 4.2) / 2, zf, false);
    for (const sx of [-1, 1]) { bxm(T, H, D, wall, cx + sx * W / 2, H / 2, zf + D / 2, H); }
    bxm(W, H, T, wall, cx, H / 2, zb, H);
    bxm(W + 1, 0.5, D + 1, mc('#2a2624', 0.9), cx, H + 0.25, zf + D / 2, false);
    bxm(W + 0.6, 0.45, 0.3, red, cx, H - 0.5, zf - 0.2, false, false);
    const aw = bxm(W * 0.8, 0.22, 2.6, red, cx, 3.95, zf - 1.3, false); aw.rotation.x = -0.14;
    bxm(W, 0.15, D, mc('#d9d4c8', 0.9), cx, CH, zf + D / 2, false, false);
    const lamp = new THREE.MeshBasicMaterial({ color: '#fff4d6' });
    for (const x of [-8, 8]) for (const z of [4.5, 13]) bxm(7, 0.08, 0.5, lamp, cx + x, CH - 0.12, zf + z, false, false);
    for (const z of [5, 13]) { const pl = new THREE.PointLight('#ffe2b0', 1.6, 26, 1.6); pl.position.set(cx, CH - 0.8, zf + z); scene.add(pl); STORE_LIGHTS.push(pl); }   // only switched on while you are near (lights cost every pixel)
    // outside: signs, OPEN neon
    sign(N.arms, cx, 6.9, zf - 0.6, 18, '#b5121b', '#ffffff', Math.PI); sign('GUNS · AMMO · ARMOR', cx, 4.75, zf - 0.6, 8.5, '#14151a', '#ffd60a', Math.PI);
    sign('OPEN', cx + 9.5, 3.4, zf - 0.6, 3.2, '#10131c', '#7dff6a', Math.PI);
    for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), new THREE.MeshBasicMaterial({ map: textTex('◎', 128, 128, '#ffffff', '#b5121b', '900 120px sans-serif') })); t.position.set(cx + sx * 12.6, 6.4, zf - 0.6); t.rotation.y = Math.PI; scene.add(t); }
    const wp = (i) => WEAPONS.find((w) => w.id === i);
    const LONG = ['rifle', 'shotgun', 'sniper', 'minigun', 'glauncher', 'rpg'];
    const show = (id, x, y, z, ry, sc, tagPos) => { const w = wp(id), g = makeGun(id); { const out = Math.abs(z - zb) < 2 ? { x: 0, z: -1 } : x < cx ? { x: 1, z: 0 } : { x: -1, z: 0 }, at = new THREE.Vector3(x, y, z); SPOTS.push({ wall: out.z ? 'HEAVY HARDWARE' : out.x > 0 ? 'HANDGUNS + SMGs' : 'RIFLES + SHOTGUNS', i: WEAPONS.indexOf(w), id, name: w.name, price: w.price, long: LONG.includes(id), mesh: g, home: g.position, rot: ry, at, view: at.clone().add(new THREE.Vector3(out.x * 1.5, 0.12, out.z * 1.5)), x: x + out.x * 2.1, z: z + out.z * 2.1 }); } g.rotation.set(0, ry, 0); g.scale.setScalar(sc); g.position.set(x, y, z); scene.add(g); if (tagPos) { const t = tagSprite(`${w.name}  ${money(w.price)}`, '#120a1c', '#ffd60a', 2.9); t.position.set(tagPos[0], tagPos[1], tagPos[2]); scene.add(t); } return g; };
    const bracket = (x, y, z, sx, sz) => bxm(sx, 0.07, sz, steel, x, y, z, false, false);
    // back wall: heavy hardware
    bxm(W - 1, 3.6, 0.12, slat, cx, 2.9, zb - T / 2 - 0.08, false, false);
    sign('HEAVY HARDWARE', cx, 4.45, zb - T / 2 - 0.2, 9, '#b5121b', '#ffffff', Math.PI);
    show('minigun', cx - 7, 3.2, zb - T / 2 - 0.4, Math.PI / 2, 2.4, [cx - 7, 2.2, zb - T / 2 - 0.4]); bracket(cx - 7, 2.95, zb - T / 2 - 0.3, 2.4, 0.1);
    show('rpg', cx + 7, 3.2, zb - T / 2 - 0.4, Math.PI / 2, 2.2, [cx + 7, 2.2, zb - T / 2 - 0.4]); bracket(cx + 7, 2.95, zb - T / 2 - 0.3, 2.4, 0.1);
    // left wall: handguns, SMG, paintball (barrel points down the shop so you read them side-on)
    const lx = cx - W / 2 + T / 2 + 0.1; bxm(0.12, 3.2, 9.6, slat, lx, 2.5, zf + 5.2, false, false);
    ['pistol', 'revolver', 'smg', 'paint'].forEach((id, k) => { const z = zf + 2 + k * 2.3; show(id, lx + 0.35, 3.05, z, 0, 3.0, [lx + 0.5, 2.1, z]); bracket(lx + 0.3, 2.78, z + 0.15, 0.1, 1.2); });
    sign('HANDGUNS + SMGs', lx + 0.02, 4.45, zf + 5.2, 7, '#14151a', '#ffd60a', Math.PI / 2);
    // right wall: long guns + launchers
    const rx = cx + W / 2 - T / 2 - 0.1; bxm(0.12, 3.2, 9.6, slat, rx, 2.5, zf + 5.2, false, false);
    ['shotgun', 'rifle', 'sniper', 'glauncher'].forEach((id, k) => { const z = zf + 2 + k * 2.3; show(id, rx - 0.35, 3.05, z, 0, 2.8, [rx - 0.5, 2.1, z]); bracket(rx - 0.3, 2.78, z + 0.15, 0.1, 1.4); });
    sign('RIFLES + SHOTGUNS', rx - 0.02, 4.45, zf + 5.2, 7, '#14151a', '#ffd60a', -Math.PI / 2);
    // ammo shelves under both racks
    const AM = ['#c9a227', '#8a1f1f', '#2a5a3a', '#3a5a8a'];
    for (const [x, dir] of [[lx + 0.55, 1], [rx - 0.55, -1]]) for (const y of [1.45, 0.85]) { bxm(0.9, 0.07, 9.6, wood, x, y, zf + 5.2, false); for (let k = 0; k < 16; k++) bxm(0.4, 0.22, 0.32, AM[(k + (y > 1 ? 0 : 2)) % 4], x, y + 0.15, zf + 0.8 + k * 0.57, false, false); }
    city.solid(lx, zf + 0.4, lx + 1.0, zf + 10, 1.6, 'wall'); city.solid(rx - 1.0, zf + 0.4, rx, zf + 10, 1.6, 'wall');
    // two floor gondolas: ammo + optics, holsters + gear
    function gondola(x, z0, z1, title, kinds) {
      bxm(1.1, 0.9, z1 - z0, steel, x, 0.72, (z0 + z1) / 2, true);
      for (const sx of [-1, 1]) for (const [ty, tk] of [[1.2, 0], [1.6, 1]]) { bxm(0.45, 0.06, z1 - z0, wood, x + sx * 0.4, ty, (z0 + z1) / 2, false); for (let k = 0; k < Math.floor((z1 - z0) / 0.55); k++) { const z = z0 + 0.4 + k * 0.55, kind = kinds[(k + tk) % kinds.length]; if (kind === 'scope') { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 10), mc('#101114', 0.4, 0.7)); c.rotation.x = Math.PI / 2; c.position.set(x + sx * 0.4, ty + 0.1, z); scene.add(c); } else if (kind === 'holster') bxm(0.25, 0.3, 0.12, '#2a1e16', x + sx * 0.4, ty + 0.18, z, false, false); else bxm(0.34, 0.2, 0.3, kind, x + sx * 0.4, ty + 0.13, z, false, false); } }
      const t = tagSprite(title, '#b5121b', '#ffffff', 1.5); t.position.set(x, 2.9, (z0 + z1) / 2); scene.add(t);
    }
    gondola(cx - 6.2, zf + 2.6, zf + 6.8, 'AMMO + OPTICS', [AM[0], 'scope', AM[1], AM[2], 'scope', AM[3]]);
    gondola(cx + 6.2, zf + 2.6, zf + 6.8, 'HOLSTERS + GEAR', ['holster', '#2d3a2a', 'holster', '#1d1f24', '#2d3a2a']);
    // body armor mannequins by the door side of the right gondola
    for (const [x, z] of [[cx + 10.2, zf + 8.0], [cx - 10.2, zf + 8.0]]) {
      bxm(0.12, 1.5, 0.12, steel, x, 0.95, z, false, false); const v = bxm(0.8, 0.95, 0.42, '#1d1f24', x, 1.75, z, 0.9); bxm(0.5, 0.5, 0.06, '#3a3d44', x, 1.8, z - 0.24, false, false); bxm(1.0, 0.18, 0.4, '#1d1f24', x, 2.2, z, false, false);
      const t = tagSprite(`Body armor ${money(250)}`, '#120a1c', '#7dff6a', 2.6); t.position.set(x, 2.85, z); scene.add(t); }
    // glass display counter across the shop, handguns lying in the case, register, clerk behind
    const cz = zf + 9.6; bxm(W - 0.8, 1.1, 1.3, '#26262c', cx, 0.82, cz, 1.4); bxm(W - 0.8, 0.07, 1.4, '#e8e2d6', cx, 1.4, cz, false);
    const cs = bxm(13, 0.6, 1.1, glassM, cx - 6.5, 1.75, cz, false, false);
    ['pistol', 'revolver', 'smg', 'paint'].forEach((id, k) => { const g = makeGun(id); g.rotation.set(0, Math.PI / 2, 0); g.scale.setScalar(2.1); g.position.set(cx - 11.2 + k * 3.2, 1.62, cz); scene.add(g); });
    bxm(0.8, 0.5, 0.6, '#14151a', cx + 4, 1.7, cz, false); bxm(0.5, 0.3, 0.05, '#7dff6a', cx + 4, 1.95, cz - 0.3, false, false);
    sign('LOOK AROUND. ASK BIG DEE.', cx + 9, 2.8, zb - T / 2 - 0.2, 8, '#14151a', '#ffffff', Math.PI);
    const clerk = staff({ skin: 0, hair: 'fade', top: 'tank', topCol: '#2d3a2a', topCol2: '#b5121b', pants: '#2b2b26', cap: true, capCol: '#2d3a2a', chain: true }, cx + 2, zf + 11.2, Math.PI, 'GUNSMITH: BIG DEE');
    const pz = zf + 7.8, P = { id: 'arms', name: N.arms, kind: 'arms', x: cx, z: pz, clerk, ring: placeRing(cx, pz, '#b5121b') }; PLACES.push(P);
    // up-close inspect for every gun on the walls (walk up, LOOK, BUY / EQUIP / AMMO, ◀ ▶ along the shelf)
    for (const s of SPOTS) s.home = s.mesh.position.clone();
    SPOTS.sort((a, b) => (a.x - b.x) || (a.z - b.z));
    ARMS = { spots: SPOTS, inside: (x, z) => x > cx - W / 2 && x < cx + W / 2 && z > zf + 0.3 && z < zb, near: (x, z, r = 1.9) => { let b = null, bd = r; for (const s of SPOTS) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; } };
    INSP = new GunInspect(camera, ARMS, {
      info: (sp) => { const w = WEAPONS[sp.i], A = AMMO[w.id], rps = 1 / w.rate; return { owned: ownedG(sp.i), equipped: K.w === sp.i, canAfford: SAVE.cash >= w.price, desc: w.desc, ammo: `Ammo ${A.mag}/${A.res}`, ammoPrice: w.ammoP,
        stats: [['DAMAGE', (w.dmg * (w.pellets || 1)) / 160, String(w.dmg * (w.pellets || 1))], ['FIRE RATE', rps / 14, rps.toFixed(1) + '/s'], ['RANGE', w.range / 220, Math.round(w.range) + 'm'], ['MAG', w.mag / 120, String(w.mag)], ['ACCURACY', 1 - w.spread * 9, w.spread < 0.01 ? 'pin' : w.spread < 0.04 ? 'tight' : 'wide']] }; },
      buy: (sp) => { act('buyg:' + sp.i); chatter.say(clerk.p, ['Good pick.', 'That one hits hard.', 'Treat her right.', 'Pleasure doing business.'][Math.floor(Math.random() * 4)]); },
      equip: (sp) => act('arm:' + sp.i), ammo: (sp) => act('ammo:' + sp.i),
      close: () => { state = 'play'; me().root.visible = true; },
    }, '#b5121b');
    city.building(L.x0 + 30, L.z0 + 46, 50, 18, 13, ['#f6c27a', '#6ab0de', '#ffffff']);
  }
  function buildStores() {
    buildArmsStore(B_ARMS);
    { const L = B_PD; storefront(L.x0 + 30, L.z0 + 4, 30, 22, 11, '#d8dde6', N.pd, '#1b2a4a', { skin: 3, hair: 'bun', hairCol: '#1d1410', body: 'female', top: 'jacket', topCol: '#1b2a4a', pants: '#1b2a4a', cap: true, capCol: '#1b2a4a', chain: false }, 'DESK: SGT. REYES', 'pd', 'pd');
      for (const sx of [-12, 12]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 8), new THREE.MeshStandardMaterial({ color: '#ccc' })); pole.position.set(L.x0 + 30 + sx, 4, L.z0 + 1); scene.add(pole); }
  }
  }
  /* ---------- shop panel ---------- */
  let SHOP = null;
  function row(label, sub, price, act, disabled, btnText) { return `<div class="sr"><div><b>${label}</b><small>${sub}</small></div><button data-act="${act}" ${disabled ? 'disabled' : ''}>${btnText || money(price)}</button></div>`; }
  function openPlace(P, focus) { if (P.kind === 'court') { enterCourt(); return; } SHOP = P; state = 'shop'; document.exitPointerLock?.(); if (P.kind === 'court') { pl.yaw = 0; me().root.rotation.y = 0; } if (P.clerk) chatter.say(P.clerk.p, { arms: 'Best selection in the city.', pd: police.stars ? 'Hands where I can see them.' : 'How can I help you?', court: 'This court is in session.' }[P.kind] || 'Hey.'); $('ckShop').classList.toggle('court', P.kind === 'court'); document.body.classList.toggle('incourt', P.kind === 'court'); $('ckShop').classList.add('on'); draw(); }
  function closeShop() { $('ckShop').classList.remove('on'); document.body.classList.remove('incourt'); SHOP = null; state = 'play'; }
  function draw() {
    const P = SHOP; if (!P) return; let h = ''; $('ckTitle').textContent = P.name; $('ckCash').textContent = money(SAVE.cash);
    if (P.kind === 'arms') {
      $('ckHi').textContent = 'Big Dee: "Look, but buy."'; h += '<h4>GUNS</h4>';
      WEAPONS.forEach((w, i) => { const own = ownedG(i); h += `<div class="sr"><div><b>${w.icon} ${w.name}</b><small>${w.desc} · dmg ${w.dmg}${w.pellets ? 'x' + w.pellets : ''} · ${w.mag} rds${w.auto ? ' · auto' : ''}</small></div>${own ? `<button data-act="arm:${i}">${K.w === i ? 'EQUIPPED' : 'EQUIP'}</button><button data-act="ammo:${i}">AMMO ${money(w.ammoP)}</button>` : `<button data-act="buyg:${i}">${money(w.price)}</button>`}</div>`; });
      h += '<h4>GEAR</h4>' + row('Body armor', `Armor to ${armorLimit()}.`, ARMOR_PRICE, 'armor', K.sh >= armorLimit()) + row('Full ammo, every gun', 'Refills everything you own.', 300, 'ammoall') + row('First aid kit', 'Health back to 100.', 60, 'heal', K.hp >= 100);
    } else if (P.kind === 'pd') {
      $('ckHi').textContent = police.stars ? `Sgt. Reyes: "${police.stars} star${police.stars > 1 ? 's' : ''} on you. Pay up and we call it even."` : SAVE.warrant ? 'Sgt. Reyes: "You have a warrant. Take it up with the judge."' : 'Sgt. Reyes: "Clean record today. Keep it that way."';
      h += row('Pay off your wanted level', `${police.stars} ★ · $100 per star`, 100 * police.stars, 'payfine', !police.stars, police.stars ? null : 'CLEAN');
      { const T = SAVE.tickets || [], sum = T.reduce((a, t) => a + t.fine, 0); h += row('Pay your unpaid tickets', T.length ? `${T.length} ticket${T.length > 1 ? 's' : ''} · 5 unpaid = warrant + judge` : 'No unpaid tickets', sum, 'paytickets', !T.length, T.length ? null : 'NONE'); }
      h += row('Turn yourself in', 'Go before the judge now (clears a warrant if you win or serve).', 0, 'surrender', !(SAVE.pending.length || SAVE.warrant), 'SURRENDER');
      h += `<h4>THE LAW</h4><p class="dim" style="font-size:12px;line-height:1.5"><b style="color:#9fd3ff">INFRACTIONS</b> (speeding, small stuff): a ticket. Pay it, sign it, or fight it in court.<br><b style="color:#ffb347">MISDEMEANORS</b> (assault, carjacking, reckless driving, fleeing, resisting, missing court): county jail.<br><b style="color:#ff4d5e">FELONIES</b> (anything against officers, taking someone down, explosions, armed robbery, stealing a cruiser, escapes): state prison.<br>5 unpaid tickets = warrant and a judge (possible jail). 2 missed court dates = mandatory jail. 3+ misdemeanors with 2+ priors = prison.<br>Cops pull you over for speeding and small driving offences; stop and the officer walks up. Drive off and it's a chase.</p>`;
    } else if (P.kind === 'jobs') h += jobsPanel();
    else if (P.kind === 'court' || P.kind === 'booking') h += courtPanel(P);
    $('ckRows').innerHTML = h; $('ckRows').querySelectorAll('button[data-act]').forEach((b) => (b.onclick = () => act(b.dataset.act)));
  }
  function act(a) {
    if (SHOP && (SHOP.kind === 'court' || SHOP.kind === 'booking') && courtAct(a)) return;
    if (a.startsWith('job:')) { startJob(a.slice(4)); closeShop(); return; }
    if (a === 'jobquit') { stopJob(); toast('Quit the job'); draw(); return; }
    if (a.startsWith('buyg:')) { const i = +a.slice(5), w = WEAPONS[i]; if (SAVE.cash >= w.price) { SAVE.guns2[w.id] = true; refillAmmo(w); cash(-w.price); pickWeapon(i); toast(`${w.name} is yours`); } else toast('Not enough cash'); }
    else if (a.startsWith('arm:')) pickWeapon(+a.slice(4));
    else if (a.startsWith('ammo:') || a === 'armor') buySupply(a);
    else if (a === 'heal' && pay(60)) { K.hp = 100; toast('Patched up'); }
    else if (a === 'ammoall') {
      if (SAVE.cash >= 300) { refillOwnedAmmo(); cash(-300); toast('All guns loaded'); }
      else toast('Not enough cash');
    }
    else if (a === 'payfine' && pay(100 * police.stars)) { police.clear(); toast('Wanted level cleared'); }
    else if (a === 'paytickets') { const T = SAVE.tickets || [], sum = T.reduce((x, t) => x + t.fine, 0); if (T.length && pay(sum)) { SAVE.tickets = []; save(); toast(`Tickets paid · ${T.length} cleared`); } }
    else if (a === 'surrender') { closeShop(); police.clear(); mode = 'court'; pl.x = JUSTICE.court.x; pl.z = JUSTICE.court.z - 2; if (ctx.moved) ctx.moved(); setTimeout(() => openPlace(JUSTICE.court), 600); return; }
    draw();
  }
  function shopExit() { if (SHOP && SHOP.kind === 'booking') return courtAct('tocourt'); if (SHOP && SHOP.kind === 'court' && mode === 'court') { toast('Make your plea'); return; } closeShop(); }
  $('ckDone').onclick = shopExit;
  /* ---------- FISTS: punch combos (jab, cross, hook), block, knockdowns. People can fight back; inmates pick fights. ----------
     Punch: left click / PUNCH button with fists out (0 or the ✋ slot). Block: hold Q / BLOCK. A soft lock turns you to the closest
     person in front of you. Third hit of a quick combo is a heavy hook that knocks people back. */
  const FIGHT = { combo: 0, comboT: 0, cd: 0, punchT: 0, arm: 0, block: false, lastHitT: -99, instigator: false, breakT: 0, beefT: 70, wasFire: false };
  const fcss = document.createElement('style'); fcss.textContent = `
  #ckPunch,#ckBlock{position:fixed;z-index:31;border-radius:50%;display:none;align-items:center;justify-content:center;flex-direction:column;font:900 11px Poppins,sans-serif;color:#120a1c;border:3px solid #000;user-select:none;-webkit-user-select:none;touch-action:none}
  #ckPunch{right:max(14px,env(safe-area-inset-right));bottom:calc(max(12px,env(safe-area-inset-bottom)) + 290px);width:78px;height:78px;background:#ff6b5e}#ckPunch b,#ckBlock b{font-size:26px;line-height:1}
  #ckBlock{right:calc(max(14px,env(safe-area-inset-right)) + 90px);bottom:calc(max(12px,env(safe-area-inset-bottom)) + 300px);width:60px;height:60px;background:#22e6ff}#ckBlock b{font-size:20px}
  #ckPunch.hit{transform:scale(.9)}#ckBlock.on{transform:scale(.9);box-shadow:0 0 0 4px rgba(34,230,255,.5)}
  body.touch.playing.unarmed:not(.driving):not(.incourt) #ckPunch,body.touch.playing.unarmed:not(.driving):not(.incourt) #ckBlock{display:flex}
  #ckFoe{position:fixed;left:50%;top:calc(max(10px,env(safe-area-inset-top)) + 104px);transform:translateX(-50%);z-index:11;display:none;width:min(240px,60vw);font:800 11px Poppins,sans-serif;color:#fff;text-align:center;pointer-events:none;text-shadow:0 1px 2px #000}#ckFoe i{display:block;height:8px;border-radius:4px;background:rgba(0,0,0,.45);overflow:hidden;margin-top:3px}#ckFoe i b{display:block;height:100%;background:linear-gradient(90deg,#ff4d5e,#ffb300)}`;
  document.head.appendChild(fcss);
  const fdiv = document.createElement('div'); fdiv.innerHTML = '<div id="ckPunch"><b>👊</b>PUNCH</div><div id="ckBlock"><b>🛡️</b>BLOCK</div><div id="ckFoe"><span></span><i><b></b></i></div>'; document.body.appendChild(fdiv);
  { const pb = $('ckPunch'), bb = $('ckBlock');
    const on = (e) => { e.preventDefault(); e.stopPropagation(); pb.classList.add('hit'); punch(); }, off = () => pb.classList.remove('hit');
    pb.addEventListener('touchstart', on, { passive: false }); pb.addEventListener('touchend', off); pb.addEventListener('mousedown', on); pb.addEventListener('mouseup', off);
    const bon = (e) => { e.preventDefault(); e.stopPropagation(); FIGHT.touchBlock = true; bb.classList.add('on'); }, boff = () => { FIGHT.touchBlock = false; bb.classList.remove('on'); };
    bb.addEventListener('touchstart', bon, { passive: false }); bb.addEventListener('touchend', boff); bb.addEventListener('touchcancel', boff); bb.addEventListener('mousedown', bon); bb.addEventListener('mouseup', boff); }
  const FOE_LINES = { start: ['You looking at me?', "You're in my spot.", 'Square up!', 'Wrong yard, new fish.', 'Run me your commissary.'], hurt: ['Ugh!', 'Oof!', 'Hey!', 'Ow!'], ko: ['...', 'Okay okay!', 'I give!'], back: ['Oh, you wanna go?', 'Big mistake.', "Let's go then!"] };
  const pick = (L) => L[Math.floor(Math.random() * L.length)];
  function fightTargets() {
    let L = [];
    if (mode === 'free') L = [...ctx.peds(), ...police.officers, ...(ctx.targets ? ctx.targets() : [])];
    else if (mode === 'prison') L = [...JUSTICE.inmates.filter((m) => m.p.root.visible), ...JUSTICE.guardsP.filter((g) => !g.tower)];
    else if (mode === 'jail') L = (JUSTICE.jInmates || []).filter((m) => m.pod === myPod());
    return L.filter((t) => !(t.down > 0));
  }
  function punch() {
    if (K.w >= 0 || ctx.inCar() || ctx.aboveStreet?.() || (ctx.canFire && !ctx.canFire()) || K.dead || state !== 'play' || FIGHT.cd > 0 || FIGHT.block || police.stun > 0) return;
    FIGHT.combo = FIGHT.comboT > 0 ? (FIGHT.combo + 1) % 3 : 0; FIGHT.comboT = 0.75; FIGHT.cd = [0.26, 0.3, 0.55][FIGHT.combo]; FIGHT.punchT = FIGHT.combo === 2 ? 0.32 : 0.2; FIGHT.arm = FIGHT.combo === 1 ? 1 : 0;
    const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw); let best = null, bs = 1e9;
    for (const t of fightTargets()) { const dx = t.x - pl.x, dz = t.z - pl.z, d = Math.hypot(dx, dz); if (d > 2.3) continue; const facing = (dx * fx + dz * fz) / (d || 1), score = d - facing * 0.9; if ((facing > 0.25 || d < 1.4) && score < bs) { bs = score; best = t; } }
    audio.blip(260, 120, 0.07, 'triangle', 0.05);
    if (!best) return;
    pl.yaw = Math.atan2(best.x - pl.x, best.z - pl.z); me().root.rotation.y = pl.yaw;
    hitFoe(best, Math.round(([9, 11, 20][FIGHT.combo] + Math.round(Math.random() * 3)) * (K.punchMul ? K.punchMul() : 1)), FIGHT.combo === 2);
  }
  function hitFoe(t, dmg, heavy) {
    const at = new THREE.Vector3(t.x, 1.45, t.z); popDmg(at, dmg, heavy); burst(at, '#ffffff', heavy ? 6 : 3, 0.05); audio.blip(heavy ? 90 : 140, 50, 0.1, 'square', heavy ? 0.16 : 0.1);
    FIGHT.lastHitT = T; FIGHT.foe = t;
    if (t.gangHit) { t.gangHit(dmg); return; }
    if (mode === 'prison' && JUSTICE.guardsP.includes(t)) { t.stagger = heavy ? 0.6 : 0.3; const kb = heavy ? 0.6 : 0.2, a = Math.atan2(t.x - pl.x, t.z - pl.z), p = { x: t.x + Math.sin(a) * kb, z: t.z + Math.cos(a) * kb }; city.collide(p, 0.35); t.x = p.x; t.z = p.z;
      if (!(JUSTICE.alarm > 0)) { chatter.say(t.p, pick(['You just made a big mistake.', 'Code red! Inmate assault!', 'Backup to the yard!'])); toast('🚨 You hit a C.O. Every guard is coming for you.', 2600); SAVE.custody.left += 30; }
      JUSTICE.alarm = 14; JUSTICE.alarmWhy = 'Assaulted a C.O.'; JUSTICE.alarmHole = 60; return; }
    const cop = police.officers.includes(t), inmate = mode !== 'free', first = !(t.fight > 0);
    const defends = !cop && !inmate && ctx.pedAttacked?.(t);
    if (inmate && first && !(t.hostile)) FIGHT.instigator = true;
    t.maxhp = t.maxhp || (cop ? 60 : inmate ? 45 : 30); t.hp = (t.hp ?? t.maxhp) - dmg; t.flinch = heavy ? 0.5 : 0.25;
    const kb = heavy ? 1.1 : 0.35, a = Math.atan2(t.x - pl.x, t.z - pl.z), p = { x: t.x + Math.sin(a) * kb, z: t.z + Math.cos(a) * kb }; city.collide(p, 0.35); t.x = p.x; t.z = p.z;
    const ko = t.hp <= 0;
    if (ko) { t.hp = t.maxhp; t.fight = 0; t.hostile = false;
      if (cop) { police.knock(t); crime(2, 'Knocked out an officer', 'kocop' + Math.random()); }
      else if (inmate) { t.down = 9; t.p.root.rotation.x = -Math.PI / 2; chatter.bubble(t.p, pick(FOE_LINES.ko), 1.6); SAVE.respect = (SAVE.respect || 0) + 1; save(); cash(30 + Math.round(Math.random() * 30), `commissary · respect ${SAVE.respect}`); big('K.O.'); }
      else { knockPed(t); crime(1, 'Knocked someone out', 'ko' + Math.random()); big('K.O.'); }
      return; }
    if (Math.random() < 0.35) chatter.bubble(t.p, pick(FOE_LINES.hurt), 0.9);
    if (cop) { crime(2, 'Assaulted an officer', 'aoff'); return; }
    if (inmate) { if (first) chatter.bubble(t.p, pick(FOE_LINES.back), 1.6); t.fight = 14; return; }
    crime(1, 'Assault', 'assault');
    if (defends) counterPed(t);
    else if (first) { if (t.brave === undefined) t.brave = Math.random() < 0.5; if (t.brave) { t.fight = 10; t.flee = 0; chatter.bubble(t.p, pick(FOE_LINES.back), 1.6); } else { t.flee = 5; const r = Math.random() * 6.28; t.tx = t.x + Math.cos(r) * 30; t.tz = t.z + Math.sin(r) * 30; } }
    else if (t.fight > 0) t.fight = Math.max(t.fight, 6);
  }
  function counterPed(t) {
    if (!(t.fight > 0)) chatter.bubble(t.p, pick(FOE_LINES.back), 1.6);
    t.fight = 12; t.flee = 0; t.flinch = Math.max(t.flinch || 0, .24);
  }
  // fists up, swings and flinches drawn on top of the normal walk animation (call after animPerson)
  function fightPose(p, st) {
    const A = p.arms; if (!A) return;
    if (st.down) return;
    const guard = st.guard ? 1 : 0;
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; A[k].up.rotation.x = -1.15 * guard + A[k].up.rotation.x * (1 - guard); A[k].fore.rotation.x = -1.7 * guard + A[k].fore.rotation.x * (1 - guard); A[k].up.rotation.z = s * -0.28 * guard; }
    if (st.swing > 0) { const k = st.arm || 0, e = Math.sin(Math.min(1, st.swing) * Math.PI); A[k].up.rotation.x = -1.15 - 0.5 * e; A[k].fore.rotation.x = -1.7 * (1 - e); A[k].up.rotation.z = (k ? 1 : -1) * -0.1; if (st.hook) A[k].up.rotation.y = (k ? 1 : -1) * 0.6 * e; }
    if (st.block) for (let k = 0; k < 2; k++) { A[k].up.rotation.x = -1.6; A[k].fore.rotation.x = -2.1; A[k].up.rotation.z = (k ? 1 : -1) * 0.5; }
    if (st.flinch > 0) p.hips.rotation.x = -0.25 * Math.min(1, st.flinch * 3); else if (p.hips.rotation.x < 0) p.hips.rotation.x = 0;
  }
  // an NPC in a fight: close in, wind up (you can see it coming), swing. Block cuts the damage, stepping back makes it miss.
  function foeTick(t, dt) {
    if (!(t.fight > 0)) return false;
    t.fight -= dt; t.flinch = Math.max(0, (t.flinch || 0) - dt);
    const d = Math.hypot(pl.x - t.x, pl.z - t.z);
    if (d > 20 || ctx.inCar() || ctx.aboveStreet?.() || K.dead || state !== 'play') { t.fight = 0; t.hostile = false; return false; }
    t.tx = pl.x; t.tz = pl.z;
    if (t.wind > 0) { t.wind -= dt; if (t.wind <= 0) { t.swingT = 0.25; const dd = Math.hypot(pl.x - t.x, pl.z - t.z); if (dd < 1.7) { const blk = FIGHT.block, dmg = blk ? 3 : (mode === 'prison' ? 8 : 6) + Math.round(Math.random() * (mode === 'prison' ? 6 : 4)); hurtMe(dmg); popDmg(new THREE.Vector3(pl.x, 1.5, pl.z), dmg, false); audio.blip(blk ? 400 : 120, blk ? 300 : 60, 0.08, 'square', 0.12); if (blk) toast('Blocked!', 500); } else audio.blip(300, 200, 0.05, 'triangle', 0.04); } }
    else if (d < 1.5 && !(t.flinch > 0)) { t.atk = (t.atk ?? 0.6) - dt; if (t.atk <= 0) { t.atk = 0.9 + Math.random() * 0.7; t.wind = 0.42; t.sarm = Math.random() < 0.5 ? 0 : 1; } }
    t.swingT = Math.max(0, (t.swingT || 0) - dt);
    return true;
  }
  const foePose = (t) => fightPose(t.p, { guard: t.fight > 0, swing: t.wind > 0 ? 0.25 : t.swingT > 0 ? t.swingT / 0.25 : 0, arm: t.sarm, flinch: t.flinch, down: t.down > 0 });
  function fightTick(dt) {
    FIGHT.cd = Math.max(0, FIGHT.cd - dt); FIGHT.comboT = Math.max(0, FIGHT.comboT - dt); FIGHT.punchT = Math.max(0, FIGHT.punchT - dt); FIGHT.breakT = Math.max(0, FIGHT.breakT - dt);
    const unarmed = K.w < 0 && !ctx.inCar() && state === 'play';
    FIGHT.block = unarmed && (inp.k.has('KeyQ') || !!FIGHT.touchBlock);
    // desktop: left click punches with fists out (one punch per click)
    if (unarmed && !inp.touch) { if (inp.fire && !FIGHT.wasFire) punch(); FIGHT.wasFire = inp.fire; }
    // the player's arms
    if (unarmed) { const near = fightTargets().some((t) => t.fight > 0 && Math.hypot(t.x - pl.x, t.z - pl.z) < 6); fightPose(me(), { guard: near || FIGHT.comboT > 0 || FIGHT.block, swing: FIGHT.punchT > 0 ? FIGHT.punchT / (FIGHT.combo === 2 ? 0.32 : 0.2) : 0, arm: FIGHT.arm, hook: FIGHT.combo === 2, block: FIGHT.block }); }
    // foe health bar for whoever you're fighting
    const f = FIGHT.foe, show = f && !(f.down > 0) && T - FIGHT.lastHitT < 4 && f.maxhp && !f.gangHit;
    $('ckFoe').style.display = show ? 'block' : 'none'; if (show) { $('ckFoe').querySelector('span').textContent = f.tag || (mode !== 'free' ? 'INMATE' : police.officers.includes(f) ? 'OFFICER' : 'CIVILIAN'); $('ckFoe').querySelector('b').style.width = `${Math.max(0, f.hp / f.maxhp) * 100}%`; }
    // peds that fight back (moved by the game's ped loop toward tx/tz; we handle the swings)
    if (mode === 'free') for (const q of ctx.peds()) if (q.fight > 0) foeTick(q, dt);
  }
  // custody: someone picks a fight now and then; guards break up fights they see
  function custodyFights(dt, pool, guards, inYard) {
    const C = SAVE.custody; if (!C) return;
    FIGHT.beefT -= dt;
    if (FIGHT.beefT <= 0 && inYard) { FIGHT.beefT = 28 + Math.random() * 30; const cand = pool.filter((m) => !(m.down > 0) && !(m.fight > 0) && Math.hypot(m.x - pl.x, m.z - pl.z) < 28);
      if (cand.length && Math.random() < ((SAVE.respect || 0) >= 5 ? 0.35 : 0.9)) { const m = cand[Math.floor(Math.random() * cand.length)]; m.fight = 16; m.hostile = true; FIGHT.instigator = false; chatter.say(m.p, pick(FOE_LINES.start), { vol: 0.7 }); toast(`⚠ ${m.tag || 'An inmate'} wants to fight! Punch back, block, or find a guard.`, 3200); } }
    const fighting = pool.some((m) => m.fight > 0 && Math.hypot(m.x - pl.x, m.z - pl.z) < 4) || T - FIGHT.lastHitT < 1.5;
    if (fighting && !FIGHT.breakT) { const g = guards.find((g) => !g.tower && Math.hypot(g.x - pl.x, g.z - pl.z) < 10);
      if (g) { FIGHT.breakT = 6; for (const m of pool) { if (m.fight > 0 && !FIGHT.instigator) { m.down = 2.5; m.p.root.rotation.x = -Math.PI / 2; const mm = m; setTimeout(() => inmateToHole(mm), 2500); } m.fight = 0; m.hostile = false; } chatter.say(g.p, pick(GUARD_LINES.break));
        if (FIGHT.instigator) { JUSTICE.alarm = 10; JUSTICE.alarmWhy = 'Started a fight'; JUSTICE.alarmHole = 40; toast('The C.O.s saw you start it…', 2000); } else { C.left += 10; toast('Guards broke it up and dragged the other guy off · +0:10', 2600); } FIGHT.instigator = false; } }
  }
  /* ---------- prompts / interact ---------- */
  function nearPlace() { let best = null, bd = 3.2; for (const P of PLACES) { const d = Math.hypot(P.x - pl.x, P.z - pl.z); if (d < bd) { bd = d; best = P; } } return best; }
  function label() {
    if (state !== 'play') return '';
    if (mode === 'jail' || mode === 'prison') { if (mode === 'jail') { const c = myJCell(), gate = myGate(); if (!c.open && Math.hypot(pl.x - c.cx, pl.z - (c.cz - 2.8)) < 1.8) return 'HOLD: PICK CELL LOCK'; if (!gate.open && Math.hypot(pl.x - gate.x, pl.z - (gate.z + 1.4)) < 1.8) return 'HOLD: PICK GATE LOCK'; if (inCell()) return 'HOLD: SLEEP (SERVE TIME)'; return ''; } if (mode === 'prison') { const hl = ctx.prisonHustleLabel?.(); if (hl) return hl; } if (mode === 'prison' && K.fitLabel) { const fl = K.fitLabel(); if (fl) return fl; } const jl = jobLabel(); if (jl) return jl; if (JUSTICE.phase === 'yard' && Math.hypot(pl.x - JUSTICE.climb.x, pl.z - JUSTICE.climb.z) < 2.2) return 'HOLD: CLIMB THE WALL'; { const lt = nearLoot(); if (lt) return 'TAKE ' + LOOT_DEF[lt.kind].name; } if (inCell()) return JUSTICE.phase === 'lockdown' ? (digTool() ? `HOLD: DIG TUNNEL (${digTool().name})` : canCraft() ? 'HOLD: CRAFT DIGGER' : 'NEED A TOOL TO DIG') : 'HOLD: SLEEP (SERVE TIME)'; if (nearBoard()) return 'WORK DETAIL: PICK A JOB'; return jobLabel(); }
    if (ctx.inCar()) return ''; if (ARMS && ARMS.inside(pl.x, pl.z)) { const sp = ARMS.near(pl.x, pl.z); if (sp) return 'LOOK: ' + sp.name.toUpperCase(); } const P = nearPlace(); if (P) return P.label ? P.label : P.kind === 'arms' ? 'GUN STORE' : P.kind === 'pd' ? 'POLICE DESK' : (SAVE.pending.length || SAVE.warrant ? 'FACE THE JUDGE' : 'COURTHOUSE');
    return '';
  }
  function interact() { if (state === 'play' && mode === 'prison' && ctx.prisonHustleUse?.()) return true; if (state === 'play' && mode === 'prison' && takeLoot()) return true; if (state === 'play' && mode === 'prison' && K.fitUse && K.fitUse()) return true; if (state === 'play' && nearBoard()) { openPlace({ id: 'jobs', name: 'WORK DETAIL', kind: 'jobs' }); return true; } if (state !== 'play' || mode !== 'free' || ctx.inCar()) return false; if (ARMS && ARMS.inside(pl.x, pl.z)) { const sp = ARMS.near(pl.x, pl.z); if (sp && !nearPlace()) { if (police.stars) { toast('Big Dee: not with cops on you'); return true; } state = 'inspect'; me().root.visible = false; INSP.open(sp); return true; } } const P = nearPlace(); if (!P) return false; if (P.onOpen) { P.onOpen(P); return true; } if (police.stars && P.kind !== 'pd') { toast('Not while the cops are on you'); return true; } openPlace(P); return true; }
  { const b = $('ckAct'); let held = false; const on = (e) => { e.preventDefault(); e.stopPropagation(); held = true; if (!interact()) {} }, off = () => (held = false); b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off); b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); b.addEventListener('mouseleave', off); K.heldBtn = () => held; }
  /* ---------- TRAFFIC STOPS + CITATIONS ----------
     Speeding past a patrol car, or a small driving offence a cop sees, gets you pulled over: lights on, the cruiser
     follows you; stop and an officer walks up to your window. Clean record = a ticket. Warrant or serious charges = arrest.
     Drive off and it becomes a chase. On foot with only small stuff, the officer who catches you writes a citation. */
  let STOP = null, stopCD = 8;
  const FINES = { 'Speeding': 150, 'Reckless driving': 250, 'Hit a pedestrian': 400, 'Assault': 300, 'Knocked someone out': 350, 'Carjacking': 500, 'Shot at a civilian': 600 };
  const fineFor = (why) => FINES[why] || 200;
  const minorOnly = () => !SAVE.warrant && SAVE.pending.every((c) => c.stars <= 1) && SAVE.pending.length <= 2;
  const ticketable = () => police.stars <= 1 && minorOnly();
  function stopUI(html) { let el = $('stopUI'); if (!el) { el = document.createElement('div'); el.id = 'stopUI'; el.style.cssText = 'position:fixed;left:50%;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 150px);transform:translateX(-50%);z-index:40;width:min(92vw,420px);background:rgba(10,14,30,.94);border:2px solid #3a6df0;border-radius:16px;padding:12px 14px;color:#fff;font:600 13px Poppins,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5);display:none'; document.body.appendChild(el); }
    if (!html) { el.style.display = 'none'; return el; } el.innerHTML = html; el.style.display = 'block'; return el; }
  function stopButtons(lines, opts) { const el = stopUI(`<div style="font:18px Anton,Impact,sans-serif;letter-spacing:1px;color:#7fb2ff">🚓 OFFICER</div><div style="margin:6px 0 10px;line-height:1.4">${lines}</div><div id="stopBtns" style="display:grid;gap:7px"></div>`);
    const box = el.querySelector('#stopBtns'); for (const o of opts) { const b = document.createElement('button'); b.textContent = o.t; b.disabled = !!o.off; b.style.cssText = `padding:11px;border-radius:11px;border:2px solid #000;font:800 13px Poppins,system-ui;cursor:pointer;background:${o.c || '#ffd60a'};color:${o.fc || '#120a1c'};opacity:${o.off ? .45 : 1}`; const go = (e) => { e.preventDefault(); e.stopPropagation(); if (!o.off) o.go(); }; b.addEventListener('click', go); b.addEventListener('touchstart', go, { passive: false }); box.appendChild(b); } }
  function nearestCruiser(maxD) { let best = null, bd = maxD; for (const c of police.cars) { if (c.ctrl) continue; const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d < bd) { bd = d; best = c; } } return best; }
  function startStop(why, n) {
    if (immune()) return;
    if (stopCD > 0) { if (copSees(pl.x, pl.z)) { police.crime(n, why); addCharge(why, n); } return; }
    let c = nearestCruiser(70);
    if (!c) { let at = null; for (let k = 0; k < 20; k++) { const q = city.randomRoadPoint(); const d = Math.hypot(q.x - pl.x, q.z - pl.z); if (d > 30 && d < 90) { at = q; break; } } if (!at) { police.crime(n, why); addCharge(why, n); return; } c = police.addCar(at, false, true); }
    c.ctrl = true; c.lightsOn = true; STOP = { why, n, c, state: 'pull', t: 0, still: 0, fine: fineFor(why) };
    toast(`🚨 ${why}! Pull over: stop your car`, 2600);
  }
  function startTicketOnFoot(inCar) {
    const o = police.officers.filter((q) => !(q.down > 0)).sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0];
    const why = SAVE.pending.length ? SAVE.pending[SAVE.pending.length - 1].why : 'Disorderly conduct';
    STOP = { why, n: 1, c: null, o, state: 'talk', t: 0, foot: !inCar, fine: SAVE.pending.reduce((a, q) => a + fineFor(q.why), 0) || 200 };
    if (o) { o.ctrl = true; o.p.root.rotation.y = Math.atan2(pl.x - o.x, pl.z - o.z); chatter.say(o.p, 'Hold it right there.'); }
    talk();
  }
  const walkers = [];   // officers walking back to their cruiser after a stop
  function endStop(msg) { const S = STOP; STOP = null; stopUI(null); stopCD = 60; if (!S) return;
    if (S.o) { if (S.c) { S.o.walkBack = S.c; walkers.push(S.o); } else S.o.ctrl = false; }
    if (S.c) { const c = S.c; c.lightsOn = false; setTimeout(() => { c.ctrl = false; if (c.extra && police.stars === 0) { scene.remove(c.root); const i = police.cars.indexOf(c); if (i >= 0) police.cars.splice(i, 1); } }, 6000); }
    if (msg) toast(msg, 2200); }
  function flee(why, n) { const S = STOP; if (!S) return; if (S.o) chatter.say(S.o.p, 'Hey! Stop!'); if (S.o && !S.c) S.o.ctrl = false; if (S.o && S.c) { S.o.ctrl = false; } if (S.c) { S.c.ctrl = false; } STOP = null; stopUI(null); stopCD = 60; police.crime(n, why); addCharge(why, n); big('FLEEING'); }
  function talk() {
    const S = STOP; S.state = 'talk';
    if (!ticketable() || SAVE.warrant) {
      const reason = SAVE.warrant ? `There's a warrant out for you: ${SAVE.warrant.why.toLowerCase()}.` : 'Your record came back with some serious charges.';
      if (S.o) chatter.say(S.o.p, S.foot ? 'Hands where I can see them.' : 'Step out of the vehicle.');
      stopButtons(`${S.foot ? 'Hands where I can see them.' : 'License and registration...'} ${reason} <b>You're under arrest.</b>`, [
        { t: '🙌 Comply', go: () => { endStop(null); arrest(); } },
        { t: S.foot ? '🏃 Run for it' : '💨 Floor it', c: '#ff4d5e', fc: '#fff', go: () => flee(S.foot ? 'Resisting arrest' : 'Fleeing arrest', 3) },
      ]); return; }
    if (S.o) chatter.say(S.o.p, S.foot ? "I'm writing you a citation." : 'License and registration, please.');
    const canPay = SAVE.cash >= S.fine;
    stopButtons(`${S.foot ? `You're being cited for <b>${S.why.toLowerCase()}</b>.` : `Do you know why I pulled you over? <b>${S.why}.</b>`} The fine is <b style="color:#ffd60a">$${S.fine}</b>.`, [
      { t: `💵 Pay the ticket ($${S.fine})`, off: !canPay, go: () => { cash(-S.fine, 'ticket paid'); SAVE.pending = []; save(); police.stars = 0; police.unseen = 0; police.clear(); if (S.o) chatter.say(S.o.p, 'Have a good one. Slow down.'); endStop("✔ Ticket paid. You're free to go."); } },
      { t: `✍️ Sign it, pay later (${(SAVE.tickets || []).length}/5 unpaid)`, c: '#ffffff', go: () => { addTicket(S.why, S.fine); SAVE.pending = SAVE.pending.filter((c) => c.stars >= 2); save(); police.stars = 0; police.unseen = 0; police.clear(); endStop(`Ticket on your record. Pay it at ${N.pd}.`); } },
      { t: '⚖️ Fight it in court', c: '#cfe0ff', go: () => { addCharge(S.why, 1); SAVE.court = { due: Date.now() + 240000 }; save(); police.stars = 0; police.unseen = 0; police.clear(); endStop(`Court date in 4:00 at ${N.court}. Miss it = warrant.`); } },
      { t: S.foot ? '🏃 Run' : '💨 Drive off', c: '#ff4d5e', fc: '#fff', go: () => flee(S.foot ? 'Running from police' : 'Fleeing a traffic stop', 2) },
    ]);
  }
  function addTicket(why, fine) {
    SAVE.tickets = SAVE.tickets || []; SAVE.tickets.push({ why, fine, t: Date.now() }); save();
    if (SAVE.tickets.length >= 5) { const n = SAVE.tickets.length; addCharge(`Unpaid tickets (${n})`, 2); SAVE.tickets = []; save(); issueWarrant(`${n} unpaid tickets: see the judge`); toast(`⚠ ${n} unpaid tickets. A judge wants to see you (possible jail).`, 3600); }
    else if (SAVE.tickets.length >= 3) toast(`${SAVE.tickets.length} unpaid tickets. At 5 a judge issues a warrant.`, 2600);
  }
  // stop a car and keep it stopped (brake alone turns into reverse once it's still)
  function holdCar(c, dt) { if (c.speed > 0.5) driveCar(c, { gas: 0, brake: 1, steer: 0 }, dt, city); else if (c.speed < -0.5) driveCar(c, { gas: 1, brake: 0, steer: 0 }, dt, city); else c.speed = 0; }
  function stopTick(dt, inCar, car) {
    stopCD = Math.max(0, stopCD - dt);
    for (let i = walkers.length - 1; i >= 0; i--) { const o = walkers[i], c = o.walkBack; const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz); if (d < 1.2 || !police.cars.includes(c)) { scene.remove(o.p.root); const k = police.officers.indexOf(o); if (k >= 0) police.officers.splice(k, 1); walkers.splice(i, 1); continue; } o.ctrl = true; o.x += dx / d * 2.2 * dt; o.z += dz / d * 2.2 * dt; o.p.root.position.set(o.x, city.groundAt(o.x, o.z), o.z); o.p.root.rotation.y = Math.atan2(dx, dz); animPerson(o.p, 2.2, dt); }
    // speeding past a patrol car that can see you
    if (!STOP && inCar && car && !police.stars && stopCD <= 0 && Math.abs(car.speed) > 31 && !(ctx.noStops && ctx.noStops())) { const c = nearestCruiser(40); if (c && !city.blocked(c.x, c.z, car.x, car.z)) startStop('Speeding', 1); }
    const S = STOP; if (!S) return; S.t += dt;
    if (mode !== 'free' || K.dead) { endStop(null); return; }
    if (S.state === 'pull') {
      const c = S.c; if (!inCar) { flee('Running from a traffic stop', 2); return; }
      const by = car.yaw, bx = car.x - Math.sin(by) * 8, bz = car.z - Math.cos(by) * 8, d = Math.hypot(bx - c.x, bz - c.z), err = wrapA(Math.atan2(bx - c.x, bz - c.z) - c.yaw);
      const goal = d > 26 ? police.route(c, { x: car.x, z: car.z }) : { x: bx, z: bz }, ge = wrapA(Math.atan2(goal.x - c.x, goal.z - c.z) - c.yaw);
      driveCar(c, { gas: d > 4 ? Math.min(1, d / 18) * (Math.abs(c.speed) > 26 ? .6 : 1) : 0, brake: d < 3 && c.speed > 0.5 ? 1 : 0, steer: clamp((d > 26 ? ge : err) * 1.5, -1, 1) }, dt, city); if (d < 3 && c.speed <= 0.5) c.speed = 0;
      if (Math.abs(car.speed) < 1.5) S.still += dt; else S.still = Math.max(0, S.still - dt * .5);
      if (S.t > 4 && Math.abs(car.speed) > 20 && Math.hypot(car.x - c.x, car.z - c.z) > 45) { flee('Failure to yield', 2); return; }
      if (S.t > 35) { flee('Failure to yield', 2); return; }
      if (S.still > 1.6 && Math.hypot(car.x - c.x, car.z - c.z) < 16) { S.state = 'walk'; S.t = 0; const o = police.addOfficer({ x: c.x + Math.cos(c.yaw) * 1.5, z: c.z - Math.sin(c.yaw) * 1.5 }); o.extra = true; o.ctrl = true; S.o = o; toast('Stay in the car. The officer is walking up.', 2000); }
      return; }
    if (S.state === 'walk') {
      holdCar(S.c, dt);
      if (!inCar || Math.abs(car.speed) > 4) { flee(inCar ? 'Fleeing a traffic stop' : 'Running from a traffic stop', 2); return; }
      const o = S.o, wx = car.x + Math.cos(car.yaw) * 1.7, wz = car.z - Math.sin(car.yaw) * 1.7, dx = wx - o.x, dz = wz - o.z, d = Math.hypot(dx, dz);
      if (d > .4) { o.x += dx / d * 1.9 * dt; o.z += dz / d * 1.9 * dt; o.p.root.rotation.y = Math.atan2(dx, dz); animPerson(o.p, 1.9, dt); } o.p.root.position.set(o.x, city.groundAt(o.x, o.z), o.z);
      if (d <= .4 || S.t > 25) { o.p.root.rotation.y = Math.atan2(car.x - o.x, car.z - o.z); animPerson(o.p, 0, dt); talk(); }
      return; }
    if (S.state === 'talk') {
      if (S.c) holdCar(S.c, dt);
      if (S.o) { animPerson(S.o.p, 0, dt); S.o.p.root.position.set(S.o.x, city.groundAt(S.o.x, S.o.z), S.o.z); }
      if (!S.foot && inCar && car && Math.abs(car.speed) > 5) { flee('Fleeing a traffic stop', 2); return; }
      if (S.foot && S.o && Math.hypot(pl.x - S.o.x, pl.z - S.o.z) > 9) { flee('Running from police', 2); return; }
    }
  }

  /* ---------- per frame ---------- */
  let lastPlayerCar = null;
  let barT = 0;
  function tick(dt, playing) { try { jobAnim(dt); } catch (e) { console.warn('jobAnim', e); } barT -= dt; if (barT <= 0) { barT = 0.25; if (sigOf() !== barSig) buildBar(); }
    { const night = ctx.night ? clamp(ctx.night(), 0, 1) : 0;
      if (!ck_lights.length) for (let q = 0; q < 3; q++) { const l = new THREE.PointLight('#ffe0a8', 0, 30, 1.5); scene.add(l); ck_lights.push(l); }
      const ranked = INTERIORS.map((R) => ({ R, d: Math.hypot(pl.x - R.cx, pl.z - (R.fz + R.D / 2)) })).sort((a, b) => a.d - b.d);
      for (const { R, d } of ranked) { const inn = R.inside(pl.x, pl.z); const gl = night * (d < 120 ? 1 : 0); for (const m of R.glassMats || []) m.emissiveIntensity = lerp(m.emissiveIntensity, gl * 0.85, Math.min(1, dt * 2)); if (R.spill) { R.spill.visible = night > 0.05 && d < 120; R.spill.material.opacity = lerp(R.spill.material.opacity, night * 0.26, Math.min(1, dt * 2)); } }
      ck_lights.forEach((l, i) => { const e = ranked[i]; if (!e) { l.intensity = 0; return; } const R = e.R, inn = R.inside(pl.x, pl.z), want = inn ? 1.6 + night * 1.6 : e.d < 45 ? night * 1.8 : 0; l.position.set(R.cx, Math.min(R.h - 1, 4.2), R.fz + R.D / 2); l.distance = Math.max(22, R.D * 1.6); l.intensity = lerp(l.intensity, want, Math.min(1, dt * 3)); }); }
    T += dt; document.body.classList.toggle('custody', mode === 'jail' || mode === 'prison'); if (JUSTICE.base) { const inB = JUSTICE.base.inside(pl.x, pl.z); for (const l of JUSTICE.baseLights) l.intensity = inB ? 2.4 : 0; } for (const R of INTERIORS) { const inn = R.inside(pl.x, pl.z); if (R.roof.visible === inn) R.roof.visible = !inn; } for (const g of GLINT) { g.rotation.y += dt * 1.2; g.material.emissiveIntensity = 0.4 + Math.max(0, Math.sin(T * 3 + g.position.x * 5 + g.position.z)) * 0.8; } if (ARMS) { const near = Math.hypot(pl.x - (ARMS.spots[0] ? ARMS.spots[0].x : pl.x), pl.z - (ARMS.spots[0] ? ARMS.spots[0].z : pl.z)) < 45; for (const l of STORE_LIGHTS) l.visible = near; }
    if (JUSTICE.cellHouse) { const inn = JUSTICE.cellHouse.inside(pl.x, pl.z), night = ctx.night ? clamp(ctx.night(), 0, 1) : 0, k = Math.min(1, dt * 3);
      for (const l of JUSTICE.pLights) l.intensity = lerp(l.intensity, inn ? l.userData.on * (0.75 + night * 0.5) : 0, k);
      JUSTICE.pFill.intensity = lerp(JUSTICE.pFill.intensity, inn ? 0.35 + night * 0.9 : 0, k);
      if (JUSTICE.lockArrow) JUSTICE.lockArrow.visible = JUSTICE.lockGrace > 0; }
    if (CT.on || CT.npcs.length) courtNpcTick(dt);
    if (!playing || state !== 'play') { $('ckAct').style.display = 'none'; return; }
    const inCar = ctx.inCar(), car = ctx.car();
    // firing (mouse / FIRE stick / tap), reload, minigun spin
    K.cd -= dt; if (K.w >= 0) { const w = WEAPONS[K.w], A = AMMO[w.id]; if (K.reload > 0) { K.reload -= dt; if (K.reload <= 0) { const n = Math.min(w.mag - A.mag, A.res); A.mag += n; A.res -= n; } }
      const firing = !inCar && (!ctx.canFire || ctx.canFire()) && (inp.fire || !!inp.fs || inp.quick > 0); inp.quick = Math.max(0, inp.quick - dt); K.spin = clamp(K.spin + (w.spin && firing ? dt * 1.4 : -dt * 2), 0, 1); if (firing) { fire(); if (!w.auto && !inp.touch) inp.fire = false; } }
    gunFeel(dt, K.w >= 0 && mode === 'free' && !inCar);
    fightTick(dt);
    tickProj(dt);
  for (const s of STAFF) { s.t += dt;
      if (s.walk) { const W = s.walk; s.tx = s.tx ?? W.x1; const dx = s.tx - s.x; if (Math.abs(dx) < 0.3) { s.tx = s.tx === W.x1 ? W.x0 : W.x1; s.zz = W.z0 + Math.random() * (W.z1 - W.z0); } s.x += Math.sign(dx) * 1.2 * dt; s.z += ((s.zz ?? s.z) - s.z) * Math.min(1, dt); s.p.root.position.set(s.x, 0.3, s.z); s.p.root.rotation.y = Math.sign(dx) > 0 ? Math.PI / 2 : -Math.PI / 2; animPerson(s.p, 1.2, dt); }
      else { const d = Math.hypot(pl.x - s.x, pl.z - s.z); if (d < 14 && !s.fixed) s.p.root.rotation.y += wrapA(Math.atan2(pl.x - s.x, pl.z - s.z) - s.p.root.rotation.y) * Math.min(1, dt * 4); animPerson(s.p, 0, dt, false, false, !!s.sit); if (!s.sit) s.p.hips.rotation.y = Math.sin(s.t * 1.3) * 0.08; if (s.bub) s.bub.visible = d < 22; } }
    for (const P of PLACES) if (P.ring) P.ring.material.opacity = 0.55 + Math.sin(T * 4) * 0.3;
    for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t -= dt; f.m.material.opacity = Math.max(0, f.t / f.life); if (f.v) { f.v.y -= 14 * dt; f.m.position.addScaledVector(f.v, dt); } if (f.t <= 0) { scene.remove(f.m); f.m.geometry.dispose(); FX.splice(i, 1); } }
    // knocked-down people get back up
    for (const q of ctx.peds()) if (q.down > 0) { q.down -= dt; if (q.down <= 0) { q.p.root.rotation.x = 0; q.flee = 3; } }
    // driving crimes
    if (inCar && car) { const sp = Math.abs(car.speed);
      for (const q of ctx.peds()) if (!(q.down > 0) && Math.hypot(q.x - car.x, q.z - car.z) < 1.9 && sp > 6) { knockPed(q); ctx.onNpcLoot?.(q, 'street'); crime(1, 'Hit a pedestrian', 'hitped'); }
      const h = police.hitTest(car.x, car.z, 1.6); if (h && sp > 5) { if (h.kind === 'officer' && !(h.unit.down > 0)) { police.knock(h.unit); ctx.onNpcLoot?.(h.unit, 'officer'); } crime(h.kind === 'officer' ? 2 : 1, h.kind === 'officer' ? 'Ran down an officer' : 'Rammed a cop car', 'ram'); }
      for (const c of ctx.traffic()) if (Math.hypot(c.x - car.x, c.z - car.z) < 2.6 && sp > 14) crime(1, 'Reckless driving', 'reck'); }
    // police
    stopTick(dt, inCar, car);
    const ev = police.update(dt, { x: pl.x, z: pl.z, inCar, car, aboveStreet: ctx.aboveStreet?.(), ticketable: ticketable() });
    if (ev.ticket && !STOP) startTicketOnFoot(inCar);
    audio.siren(ev.siren); if (ev.dmg) hurtMe(ev.dmg); if (ev.tased) toast('TASED!', 700);
    if (ev.lost) { toast(police.stars ? 'Losing them…' : 'You lost the cops', 1400); if (!police.stars && severity() >= 2) issueWarrant('Fled from police'); }
    if (ev.busted) arrest();
    K.stun = police.stun;
    // justice + community service
    justiceTick(dt); lootTick(dt); if (mode === 'jail' || mode === 'prison') custodyHold(dt, inp.k.has('KeyE') || K.heldBtn());
    if (K.service) { const S = K.service; for (const b of S.bits) if (!b.got && Math.hypot(b.x - pl.x, b.z - pl.z) < 2.2) { b.got = true; scene.remove(b.m); S.got++; toast(`Trash ${S.got}/6`); } if (S.got >= 6) { K.service = null; toast('Community service done. Record clean.', 2400); } }
    // HUD
    const st = police.stars; $('ckStars').innerHTML = st ? '★'.repeat(st) + '<i>' + '★'.repeat(5 - st) + '</i>' : ''; $('ckStars').classList.toggle('flash', st > 0 && ev.seen); $('ckStars').classList.toggle('arrest', ev.arrest > 0.3);
    $('ckHp').style.width = K.hp + '%'; $('ckSh').style.width = (K.sh / armorLimit() * 100) + '%'; $('ckHpN').textContent = Math.ceil(K.hp); $('ckHurt').style.opacity = clamp(1 - (T - K.hurtT) * 2, 0, 0.7);
    $('ckBar').querySelectorAll('.slot').forEach((s) => { const i = +s.dataset.w, e = s.querySelector('em'); if (e && i >= 0) { const A = AMMO[WEAPONS[i].id]; e.textContent = `${A.mag}/${A.res}`; } });
    const line = (mode === 'jail' || mode === 'prison') ? JUSTICE.status : K.service ? `COMMUNITY SERVICE · trash ${K.service.got}/6` : JUSTICE.status; $('ckTask').style.display = line ? 'block' : 'none'; if (line) $('ckTask').textContent = line; $('ckTask').classList.toggle('warn', !!SAVE.warrant || mode !== 'free');
    const lab = label(); $('ckAct').style.display = lab ? 'block' : 'none'; $('ckAct').textContent = (inp.touch ? '' : 'E: ') + lab;
    if (Math.random() < dt * 0.2) { SAVE.ammo2 = AMMO; save(); }
  }
  function onKey(c) {
    if (CT.on) { if (c === 'Space' || c === 'Enter' || c === 'KeyE') CT.skip = true; else if (c === 'Escape' && CT.phase === 'wait') leaveCourt(); return true; }
    if (state === 'shop') { if (c === 'Escape' || c === 'KeyE') shopExit(); return true; }
    if (state === 'inspect') { if (c === 'Escape' || c === 'KeyE' || c === 'KeyS' || c === 'ArrowDown') INSP.close(); else if (c === 'KeyA' || c === 'ArrowLeft') INSP.go(-1); else if (c === 'KeyD' || c === 'ArrowRight') INSP.go(1); return true; }
    if (c === 'KeyE' && mode === 'prison' && state === 'play' && ctx.prisonHustleUse?.()) return true;
    if (c === 'KeyE' && nearBoard()) { interact(); return true; }
    if (c === 'KeyE' && nearLoot()) { interact(); return true; }
    if (mode !== 'free') return ['KeyE', 'KeyF', 'Space', 'KeyG'].includes(c);   // custody: no cars, no dash
    if (c === 'KeyE' && interact()) return true;
    if (/^Digit[0-9]$/.test(c)) { const n = +c.slice(-1); if (n === 0) pickWeapon(-1); else { useSlot(n); } return true; }
    if (c === 'KeyR' && K.w >= 0) { reload(); return true; }
    return false;
  }
  addEventListener('wheel', (e) => { if (state === 'play' && mode === 'free' && ctx.playing?.() && (!ctx.canFire || ctx.canFire())) cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });
  function dots() { const d = PLACES.filter((P) => P.kind !== 'booking' && !P.noDot).map((P) => P.icon ? { x: P.x, z: P.z, c: P.color || '#ffffff', r: 7, icon: P.icon, name: P.name } : ({ x: P.x, z: P.z, c: P.kind === 'arms' ? '#b5121b' : P.kind === 'pd' ? '#2a6aff' : '#d8c090', r: 7, icon: P.kind === 'arms' ? '🔫' : P.kind === 'pd' ? '🚓' : '⚖️', name: P.kind === 'arms' ? N.arms : P.kind === 'pd' ? N.pd : N.court })); d.push({ x: JUSTICE.prison.gx, z: JUSTICE.prison.z0 + 20, c: '#ff7a1a', r: 7, icon: '⛓️', name: N.prison }); if (police.stars) { for (const c of police.cars) d.push({ x: c.x, z: c.z, c: Math.sin(T * 12) > 0 ? '#ff2a3a' : '#2a6aff', r: 4 }); for (const o of police.officers) d.push({ x: o.x, z: o.z, c: '#2a6aff', r: 3 }); } if (K.goal) d.push({ x: K.goal.x, z: K.goal.z, c: '#7dff6a', r: 6 }); if (K.service) for (const b of K.service.bits) if (!b.got) d.push({ x: b.x, z: b.z, c: '#7dff6a', r: 4 }); return d; }
  /* ---------- build + resume ---------- */
  { const pre = new Set(scene.children); buildStores(); buildJustice();
    // merge the static walls / floors / props these buildings added (rings and cell doors stay live)
    const keep = new Set([...PLACES.map((P) => P.ring), ...(JUSTICE.jailCells || []).map((c) => c.door), ...(JUSTICE.prisonCells || []).map((c) => c.door)]);
    const g = new THREE.Group(); for (const o of scene.children.slice()) if (!pre.has(o) && o.isMesh && !o.isInstancedMesh && !keep.has(o)) g.add(o); scene.add(g); mergeStatic(g); }
  buildBar(); holdGun();
  function start() { buildBar(); holdGun(); if (SAVE.custody) setTimeout(() => startCustody(SAVE.custody.kind, SAVE.custody.left), 200); }
  function giveGun(id) { const i = WEAPONS.findIndex((w) => w.id === id); if (i < 0) return false; const w = WEAPONS[i]; SAVE.guns2[w.id] = true; refillAmmo(w); AMMO[w.id].res = Math.max(AMMO[w.id].res, w.reserve * 2); save(); buildBar(); return w; }
  return { get stop() { return STOP; }, startStop: (w, n) => { stopCD = 0; startStop(w || 'Speeding', n || 1); }, giveGun, supplyOffers, buySupply, label, refillOwnedAmmo, reserveLimit, armorLimit, storefront, sign, tagSprite, makeGun, witnessedCrime, tick, onKey, dots, start, fire, police, PLACES, JUSTICE, WEAPONS, AMMO, K, crime, immune, forgive, arrest, startCustody, trial, act, openPlace, closeShop, pickWeapon, severity, knockPed, hurtMe,
    floorAt, PFLOORS, indoors: () => INTERIORS.some((R) => R.inside(pl.x, pl.z)) || !!(ARMS && ARMS.inside(pl.x, pl.z)), INTERIORS,
    camOverride: (dt) => { if (INSP && INSP.on) { INSP.update(dt); return true; }
      if (SHOP && SHOP.kind === 'court' && SHOP.room && state === 'shop') { const R = SHOP.room, gal = CT.on && CT.phase === 'wait', tp = gal ? new THREE.Vector3(R.cx + 1.0, 3.0, R.bz - 20.5) : new THREE.Vector3(R.cx + 2.4, 2.3, R.bz - 8.2), lk = gal ? new THREE.Vector3(R.cx, 1.8, R.bz - 6) : new THREE.Vector3(R.cx - 0.1, 1.75, R.bz - 3.2); COURTCAM.p = COURTCAM.p || tp.clone(); COURTCAM.l = COURTCAM.l || lk.clone(); COURTCAM.p.lerp(tp, Math.min(1, dt * 2.5)); COURTCAM.l.lerp(lk, Math.min(1, dt * 3)); camera.position.copy(COURTCAM.p); camera.lookAt(COURTCAM.l); return true; }
      COURTCAM.p = null; COURTCAM.l = null; return false; }, inspector: () => INSP, armsStore: () => ARMS,
    aimTurn: () => (inp.fs && inp.fs.m > 0.15 && mode === 'free' ? Math.sign(inp.fs.dx) * Math.pow(Math.abs(inp.fs.dx), 1.3) * 2.6 : 0), armed: () => K.w >= 0 && mode === 'free',
    get mode() { return mode; }, foeTick, foePose, punch, enterCourt, inCourt: () => CT.on, get state() { return state; }, custody: () => mode !== 'free', taseMe, sendToHole, get prisonState() { return { alarm: JUSTICE.alarm, hole: JUSTICE.hole, tased: !!JUSTICE.tased }; }, inv, digTool, spawnLoot, takeLoot, messDecal, wetMark: (it) => { toolProps(K.clean && K.clean.tool); wetMark(it); }, startJob, get job() { return JUSTICE.job; }, jobHold, stunned: () => police.stun > 0, holdGun, interact };
}
