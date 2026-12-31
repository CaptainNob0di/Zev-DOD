/* CRUTCH DASH 3D: the Temple Run style mode.
   BROKE-pilot is chasing Perci down an endless path: Nebraska farm roads by day, the 1987 Chicago dream at night.
   Swipe left/right (or arrows/A-D) to change lanes, and to TURN at corners. Swipe up / Space = jump, swipe down / S = slide.
   Hit a barrier head-on, miss a corner or fall in a gap = caught. Clip something = stumble: BROKE-pilot gets right behind you,
   stumble again before you shake him and he grabs you. Grab cash, ChatGPT shields, Algorithm magnets and Fresh Kicks boosts.
   Shares cash, runner and jacket with the 2D game through window.CD3 (set up in game.js). */
import * as THREE from '../perci-moto/vendor/three.module.js';
import { makeLook } from './look3d.js?v=1';

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const LW = 2.3, WIDTH = LW * 3 + 1.2, TURN_WIN = 11;
const LB = { url: 'https://gfxtobocpqagikouxqmp.supabase.co', key: 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev', table: 'perci_arcade_scores', game: 'crutch', mode: 'chase' };

let R = null;   // the whole runtime, built once on first play
export function open3D() { if (!R) R = build(); R.start(); }
window.CD3_OPEN = open3D;

function build() {
  const B = window.CD3 || { addCash() {}, cash: () => 0, char: () => 'perci', runner: () => ({ col: '#d62a35' }), jacket: () => ({ c: '#d62a35', s: '#fff' }), best: () => 0, setBest() {}, sound: () => true, back() {} };
  /* ---------- DOM ---------- */
  const root = document.createElement('div'); root.id = 'r3d';
  root.innerHTML = `<canvas id="r3c"></canvas>
  <div id="r3hud"><div class="r3b" id="r3dist">0m</div><div class="r3b" id="r3cash">$0</div><button id="r3pause" class="r3b">II</button></div>
  <div id="r3pw"></div><div id="r3msg"></div>
  <div class="r3ov" id="r3over"><div class="r3card"><img src="../perci-game/assets/brokepilot.png" alt="" style="width:84px;height:84px;border-radius:50%;object-fit:cover;border:3px solid #ff3b5c"><h2 id="r3why">CAUGHT!</h2>
    <div class="r3stats"><div><b id="r3dv">0m</b><small>DISTANCE</small></div><div><b id="r3c2">$0</b><small>CASH</small></div><div><b id="r3best">0m</b><small>BEST</small></div></div>
    <button class="r3btn" id="r3rev">SECOND CHANCE ($150)</button><button class="r3btn" id="r3again">RUN AGAIN</button>
    <div class="r3post"><input id="r3name" maxlength="14" placeholder="YOUR NAME"><button class="r3btn sm" id="r3postb">POST SCORE</button><p id="r3pm"></p></div>
    <button class="r3btn alt" id="r3menu">MENU</button></div></div>
  <div class="r3ov" id="r3paused"><div class="r3card"><h2>PAUSED</h2><button class="r3btn" id="r3res">RESUME</button><button class="r3btn alt" id="r3quit">QUIT</button></div></div>
  <div class="r3ov" id="r3intro"><div class="r3card"><h2>CRUTCH DASH 3D</h2><p>BROKE-pilot is right behind you. RUN.</p>
    <p class="r3how">⬅️ ➡️ swipe: change lanes, <b>turn at corners</b><br>⬆️ swipe: jump · ⬇️ swipe: slide<br>Clip something = stumble. Twice and he's got you.</p><button class="r3btn" id="r3go">GO!</button><button class="r3btn alt" id="r3back">BACK</button></div></div>`;
  const css = document.createElement('style'); css.textContent = `#r3d{position:fixed;inset:0;z-index:50;display:none;background:#000;touch-action:none;user-select:none;-webkit-user-select:none}#r3d.on{display:block}
  #r3c{position:absolute;inset:0;width:100%;height:100%;display:block}
  #r3hud{position:absolute;top:max(10px,env(safe-area-inset-top));left:10px;right:10px;display:flex;gap:8px;align-items:center;pointer-events:none}
  .r3b{background:rgba(10,8,20,.72);color:#fff;border:2px solid rgba(255,214,10,.6);border-radius:12px;padding:6px 12px;font:900 20px Anton,Impact,sans-serif;letter-spacing:1px}
  #r3cash{color:#7dff6a}#r3pause{margin-left:auto;pointer-events:auto;cursor:pointer;width:46px}
  #r3pw{position:absolute;top:calc(max(10px,env(safe-area-inset-top)) + 52px);left:10px;display:flex;gap:6px;pointer-events:none}#r3pw span{background:rgba(10,8,20,.72);color:#fff;border-radius:10px;padding:4px 8px;font:800 12px Poppins,sans-serif}
  #r3msg{position:absolute;left:0;right:0;top:30%;text-align:center;font:900 clamp(26px,7vw,48px) Anton,Impact,sans-serif;color:#ffd60a;text-shadow:0 3px 0 #000,0 0 18px rgba(0,0,0,.6);pointer-events:none;opacity:0;transition:opacity .2s}
  .r3ov{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(5,3,12,.62);padding:16px}.r3ov.on{display:flex}
  .r3card{background:linear-gradient(160deg,#1f1438,#0d0a1a);border:3px solid #ffd60a;border-radius:20px;padding:18px;width:min(380px,100%);text-align:center;color:#fff;font:600 14px Poppins,sans-serif}
  .r3card h2{font:900 38px Anton,Impact,sans-serif;margin:8px 0;color:#ffd60a;letter-spacing:2px}.r3how{font-size:13px;line-height:1.6;opacity:.9}
  .r3stats{display:flex;justify-content:space-around;margin:10px 0}.r3stats b{display:block;font:900 24px Anton,Impact,sans-serif}.r3stats small{opacity:.7;font-size:10px;letter-spacing:1px}
  .r3btn{display:block;width:100%;margin:7px 0;padding:12px;border-radius:14px;border:3px solid #000;background:#ffd60a;color:#120a1c;font:900 18px Anton,Impact,sans-serif;letter-spacing:1px;cursor:pointer}.r3btn.alt{background:#2a2244;color:#fff;border-color:#4a3d77}.r3btn.sm{font-size:14px;padding:9px;margin:0}
  .r3post{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.r3post input{flex:1;min-width:0;padding:9px;border-radius:10px;border:2px solid #4a3d77;background:#120c22;color:#fff;font:700 14px Poppins}.r3post p{width:100%;margin:2px 0 0;font-size:12px;opacity:.8}`;
  document.head.appendChild(css); document.body.appendChild(root);
  const cv = $('r3c');

  /* ---------- three ---------- */
  const TOUCH = matchMedia('(pointer:coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !TOUCH, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(TOUCH ? 1.5 : 2, devicePixelRatio || 1)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .98;
  renderer.shadowMap.enabled = !TOUCH; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, 0.1, 400);
  const hemi = new THREE.HemisphereLight('#cfe8ff', '#5a4a2a', 1.1), sun = new THREE.DirectionalLight('#fff1d6', 2.2); sun.position.set(20, 40, 10); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 120 });
  scene.add(hemi, sun, sun.target);
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 78 : 66; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);
  const tex = (url) => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const L = makeLook(renderer, scene, TOUCH, LW, WIDTH);   // surfaces, props, sky and runner: look3d.js

  /* ---------- themes ---------- */
  const THEMES = {
    farm: { fog: '#cfdfe2', fogN: 45, fogF: 210, hemi: .8, hemiC: ['#d8ecff', '#7a6238'], sun: 2.35, sunC: '#ffe7bd', name: 'NEBRASKA' },
    dream: { fog: '#33165c', fogN: 28, fogF: 165, hemi: 1.9, hemiC: ['#a48cff', '#5a2a68'], sun: 1.7, sunC: '#b9a4ff', name: '1987 CHICAGO DREAM' },
  };
  let themeName = 'farm';
  function applyTheme(n) { themeName = n; }
  scene.fog = new THREE.Fog('#fff', 1, 100); L.warm(camera);
  let skyName = '';
  function applySky(n) { if (skyName === n) return; const first = !skyName; skyName = n; const t = THEMES[n]; L.setSky(n); scene.fog = new THREE.Fog(t.fog, t.fogN, t.fogF); hemi.intensity = t.hemi; hemi.color.set(t.hemiC[0]); hemi.groundColor.set(t.hemiC[1]); sun.intensity = t.sun; sun.color.set(t.sunC); if (!first) msg(t.name, 1400); }

  /* ---------- the path ---------- */
  const SEGS = []; let segId = 0, distAll = 0, nextTheme = 900;
  const fwd = (yaw) => ({ x: Math.sin(yaw), z: Math.cos(yaw) }), right = (yaw) => ({ x: -Math.cos(yaw), z: Math.sin(yaw) });
  function makeSeg(prev) {
    const yaw = prev ? prev.yaw + prev.turn * -Math.PI / 2 : 0, start = prev ? prev.end : { x: 0, z: 0 };
    const len = prev ? Math.round(rnd(70, 140)) : 120, f = fwd(yaw), end = { x: start.x + f.x * len, z: start.z + f.z * len };
    const turn = Math.random() < .5 ? -1 : 1;   // +1 = right, -1 = left (yaw goes - for right)
    const s = { id: segId++, yaw, start, end, len, turn, obs: [], coins: [], group: new THREE.Group(), theme: themeName };
    // geometry: road (with holes for gaps), walls or edges, a corner pad at the end
    const gaps = [];
    const lv = Math.min(1, distAll / 3000);
    let at = prev ? 16 : 40;
    while (at < len - 16) {
      const r = Math.random(), sp = rnd(12, 20) - lv * 4;
      if (r < .2) { gaps.push(at); s.obs.push({ s: at, type: 'gap', lanes: [-1, 0, 1], len: 2.6 }); }
      else if (r < .42) { const lanes = Math.random() < .5 ? [-1, 0, 1] : [pick([-1, 0, 1])]; s.obs.push({ s: at, type: 'low', lanes, len: 1.1 }); }
      else if (r < .6) s.obs.push({ s: at, type: 'high', lanes: [-1, 0, 1], len: .6 });
      else { const free = pick([-1, 0, 1]), lanes = [-1, 0, 1].filter((l) => l !== free && (Math.random() < .75)); if (lanes.length) s.obs.push({ s: at, type: 'block', lanes, len: dream() ? 3.6 : 2.8 }); }
      // coins along the way
      const lane = pick([-1, 0, 1]); for (let k = 1; k < 6; k++) { const cs = at + k * (sp / 6); if (cs < len - 14) s.coins.push({ s: cs, lane, y: .9, got: false }); }
      if (Math.random() < .07) s.coins.push({ s: at + sp / 2, lane: pick([-1, 0, 1]), y: 1, pow: pick(['shield', 'magnet', 'boots']), got: false });
      at += sp;
    }
    // jumping a low barrier: an arc of coins above it
    for (const o of s.obs) if (o.type === 'low' && o.lanes.length === 1) for (let k = -2; k <= 2; k++) s.coins.push({ s: o.s + k * 1.1, lane: o.lanes[0], y: 1.9 - Math.abs(k) * .35, got: false });
    // the road in pieces between gaps, then everything beside it. The corner square belongs to the stretch that leads into it
    const cuts = [prev ? WIDTH / 2 : -14, ...gaps.flatMap((g) => [g - 1.3, g + 1.3]), len - WIDTH / 2];
    s.group.add(L.stretch(s, cuts, dream(), !prev));
    for (const o of s.obs) { const m = L.obstacle(o.type, o.lanes, dream()); m.position.z = o.s; s.group.add(m); o.mesh = m; }
    for (const c of s.coins) { const m = L.pickup(c.pow); m.rotation.x = c.pow ? 0 : Math.PI / 2; m.position.set(-c.lane * LW, c.y, c.s); s.group.add(m); c.mesh = m; }
    // place the segment in the world
    s.group.position.set(start.x, 0, start.z); s.group.rotation.y = yaw; scene.add(s.group);
    return s;
  }
  const dream = () => themeName === 'dream';
  function dropSeg(s) { scene.remove(s.group); s.group.traverse((o) => { if (o.geometry && o.geometry.userData.own) o.geometry.dispose(); }); }
  function ensure() { while (SEGS.length < 4) { if (distAll + SEGS.reduce((a, s) => a + s.len, 0) > nextTheme) { applyTheme(themeName === 'farm' ? 'dream' : 'farm'); nextTheme += 900; } SEGS.push(makeSeg(SEGS[SEGS.length - 1])); } }

  /* ---------- the runner ---------- */
  const P = { group: new THREE.Group() };
  function buildRunner() {
    L.dropRunner(P.group); P.group.clear(); const id = B.char(), rn = B.runner(), perci = id === 'perci', small = rn.small ? .82 : 1;
    const w = L.runner(id, rn, B.jacket()), body = w.body; Object.assign(P, { body, legs: w.legs, arms: w.arms, crutches: w.crutches }); P.group.add(body);
    body.scale.setScalar(small);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), L.blobMat); sh.rotation.x = -Math.PI / 2; sh.position.y = .03; sh.renderOrder = 2; P.group.add(sh); P.shadow = sh;
    P.perci = perci;
  }
  scene.add(P.group);
  // BROKE-pilot, chasing
  const chaser = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('../perci-game/assets/brokepilot.png') })); chaser.scale.set(1.9, 1.9, 1); chaser.material.toneMapped = false; scene.add(chaser);
  const shieldFx = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshBasicMaterial({ color: '#00e6ff', transparent: true, opacity: .25, depthWrite: false })); scene.add(shieldFx);

  /* ---------- state ---------- */
  const S = { on: false, paused: false, seg: 0, s: 0, lane: 0, lat: 0, y: 0, vy: 0, slide: 0, speed: 11, dist: 0, cash: 0, chase: 2.5, stumbleT: 0, turnQ: 0, turnQT: 0, camYaw: 0, pow: { shield: 0, magnet: 0, boots: 0 }, dead: false, revived: false, t: 0 };
  function start() {
    root.classList.add('on'); resize(); for (const s of SEGS) dropSeg(s); SEGS.length = 0; segId = 0; distAll = 0; nextTheme = 900; applyTheme('farm'); skyName = ''; applySky('farm'); ensure(); buildRunner();
    Object.assign(S, { on: false, paused: false, seg: 0, s: 2, lane: 0, lat: 0, y: 0, vy: 0, slide: 0, speed: 11, dist: 0, cash: 0, chase: 2.2, stumbleT: 0, turnQ: 0, camYaw: 0, pow: { shield: 0, magnet: 0, boots: 0 }, dead: false, revived: false, t: 0 });
    show('r3intro'); loop.last = 0; if (!loop.running) { loop.running = true; requestAnimationFrame(loop); }
  }
  function show(id) { for (const o of root.querySelectorAll('.r3ov')) o.classList.toggle('on', o.id === id); }
  function msg(t, ms = 900) { const m = $('r3msg'); m.textContent = t; m.style.opacity = 1; clearTimeout(msg.h); msg.h = setTimeout(() => (m.style.opacity = 0), ms); }
  let AC = null; function tone(f, d, type = 'square', v = .05) { if (!B.sound()) return; try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.value = f; o.connect(g); g.connect(AC.destination); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.start(t); o.stop(t + d); } catch (e) {} }

  /* ---------- input ---------- */
  function act(a) {
    if (!S.on || S.paused || S.dead) return;
    if (a === 'left' || a === 'right') { const d = a === 'right' ? 1 : -1, sg = SEGS[S.seg];
      if (sg.len - S.s < TURN_WIN && sg.len - S.s > -3) { if (d === sg.turn) { S.turnQ = d; return; } }
      S.lane = Math.max(-1, Math.min(1, S.lane + d)); tone(660, .05, 'triangle', .03); }
    else if (a === 'jump' && S.y <= .01) { S.vy = 9.2; S.slide = 0; tone(520, .08, 'triangle', .04); }
    else if (a === 'slide') { if (S.y > .05) S.vy = -14; S.slide = .75; tone(220, .1, 'sawtooth', .03); }
  }
  addEventListener('keydown', (e) => { if (!root.classList.contains('on')) return; const k = e.code; if (k === 'ArrowLeft' || k === 'KeyA') act('left'); else if (k === 'ArrowRight' || k === 'KeyD') act('right'); else if (k === 'ArrowUp' || k === 'KeyW' || k === 'Space') act('jump'); else if (k === 'ArrowDown' || k === 'KeyS') act('slide'); else if (k === 'KeyP' || k === 'Escape') pause(); else return; e.preventDefault(); });
  let tx = 0, ty = 0, tt = 0, used = false;
  cv.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; tx = t.clientX; ty = t.clientY; tt = performance.now(); used = false; e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchmove', (e) => { if (used) return; const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; if (Math.hypot(dx, dy) > 28) { used = true; act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'jump' : 'slide'); } e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchend', (e) => { if (!used && performance.now() - tt < 250) act('jump'); e.preventDefault(); }, { passive: false });
  let md = null; cv.addEventListener('mousedown', (e) => (md = { x: e.clientX, y: e.clientY })); cv.addEventListener('mouseup', (e) => { if (!md) return; const dx = e.clientX - md.x, dy = e.clientY - md.y; md = null; if (Math.hypot(dx, dy) < 20) act('jump'); else act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'jump' : 'slide'); });

  function pause() { if (!S.on || S.dead) return; S.paused = !S.paused; show(S.paused ? 'r3paused' : null); }
  $('r3pause').onclick = pause; $('r3res').onclick = pause; $('r3quit').onclick = () => { S.paused = false; end('QUIT'); };
  $('r3go').onclick = () => { show(null); S.on = true; msg('RUN!', 900); tone(440, .15); setTimeout(() => tone(660, .2), 150); };
  $('r3back').onclick = $('r3menu').onclick = () => { root.classList.remove('on'); show(null); S.on = false; B.back(); };
  $('r3again').onclick = () => start();
  $('r3rev').onclick = () => { if (S.revived || B.cash() < 150) return; B.addCash(-150); S.revived = true; S.dead = false; S.on = true; S.chase = 12; S.stumbleT = 0; S.y = 0; S.vy = 0; S.pow.shield = 3; const sg = SEGS[S.seg]; if (S.s > sg.len - 1) { S.s = sg.len - 8; } for (const o of sg.obs) if (Math.abs(o.s - S.s) < 6) o.cleared = true; show(null); msg('SECOND CHANCE!', 1200); };
  $('r3postb').onclick = async () => { const name = String($('r3name').value || '').toUpperCase().replace(/[^A-Z0-9 _.-]/g, '').trim(); if (name.length < 2) { $('r3pm').textContent = 'Name: 2-14 letters or numbers.'; return; } $('r3postb').disabled = true; try { localStorage.setItem('ps_name', name); } catch (e) {}
    try { const r = await fetch(LB.url + '/rest/v1/' + LB.table, { method: 'POST', headers: { apikey: LB.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ name, game: LB.game, mode: LB.mode, score: Math.round(S.dist) }) }); $('r3pm').textContent = r.ok ? 'Posted!' : 'Saved on this device (board not open yet).'; } catch (e) { $('r3pm').textContent = "Couldn't reach the server."; } };

  /* ---------- run over ---------- */
  function end(why) {
    if (S.dead) return; S.dead = true; S.on = false; tone(140, .5, 'sawtooth', .07);
    const earned = Math.round(S.cash); B.addCash(earned); S.cash = 0; const best = Math.max(B.best(), Math.round(S.dist)); B.setBest(best);
    $('r3why').textContent = why; $('r3dv').textContent = Math.round(S.dist) + 'm'; $('r3c2').textContent = '+$' + earned; $('r3best').textContent = best + 'm';
    $('r3rev').style.display = why !== 'QUIT' && !S.revived ? '' : 'none'; $('r3rev').disabled = B.cash() < 150; $('r3rev').textContent = B.cash() < 150 ? 'SECOND CHANCE · NEED $150' : 'SECOND CHANCE ($150)'; $('r3rev').style.opacity = B.cash() < 150 ? .45 : 1;
    $('r3name').value = (() => { try { return localStorage.getItem('ps_name') || ''; } catch (e) { return ''; } })(); $('r3pm').textContent = ''; $('r3postb').disabled = false;
    setTimeout(() => show('r3over'), why === 'QUIT' ? 0 : 700);
  }
  function stumble() { if (S.pow.shield > 0) { S.pow.shield = 0; msg('SHIELD SAVED YOU', 900); tone(880, .15, 'sine'); return; } if (S.chase < 6 && S.stumbleT > 0) return end('CAUGHT!'); S.chase = 2.2; S.stumbleT = 8; S.speed *= .85; msg('STUMBLE!', 700); tone(180, .2, 'square', .06); }
  function crash(why) { if (S.pow.boots > 0) return; if (S.pow.shield > 0) { S.pow.shield = 0; msg('SHIELD SAVED YOU', 900); tone(880, .15, 'sine'); return true; } end(why); return false; }

  /* ---------- per frame ---------- */
  const tmp = new THREE.Vector3();
  function loop(now) {
    requestAnimationFrame(loop); if (!root.classList.contains('on')) { loop.running = false; return; }
    const dt = Math.min(.05, loop.last ? (now - loop.last) / 1000 : .016); loop.last = now;
    if (S.on && !S.paused) step(dt);
    draw(dt); renderer.render(scene, camera);
  }
  function step(dt) {
    S.t += dt; const sg = SEGS[S.seg];
    S.speed = Math.min(27, S.speed + dt * .22) * (1) ; const v = S.speed * (S.pow.boots > 0 ? 1.45 : 1);
    S.s += v * dt; S.dist += v * dt; distAll = S.dist;
    for (const k in S.pow) S.pow[k] = Math.max(0, S.pow[k] - dt);
    S.stumbleT = Math.max(0, S.stumbleT - dt); S.chase = Math.min(14, S.chase + dt * (S.stumbleT > 0 ? .2 : 1.6));
    // vertical
    if (S.y > 0 || S.vy > 0) { S.vy -= 26 * dt; S.y += S.vy * dt; if (S.y <= 0) { S.y = 0; S.vy = 0; } }
    S.slide = Math.max(0, S.slide - dt);
    S.lat += (S.lane * LW - S.lat) * Math.min(1, dt * 12);
    // corners
    if (S.turnQ && S.s >= sg.len - 1.2) { S.s -= sg.len; S.seg++; S.turnQ = 0; tone(760, .07, 'triangle', .04); msg(pick(['NICE TURN', 'SMOOTH', '']), 500); }
    else if (S.s > sg.len + WIDTH / 2 - .6) { if (S.pow.boots > 0) { S.s -= sg.len; S.seg++; } else return end('YOU HIT THE WALL'); }
    if (S.seg > 1) { const old = SEGS.shift(); dropSeg(old); S.seg--; ensure(); }
    const cur = SEGS[S.seg]; applySky(cur.theme);
    // obstacles
    for (const o of cur.obs) { if (o.cleared || Math.abs(o.s - S.s) > o.len / 2 + .35) continue; const hitLane = o.lanes.some((l) => Math.abs(S.lat - l * LW) < LW * .62); if (!hitLane) continue;
      if (o.type === 'gap') { if (S.y < .25 && S.pow.boots <= 0) { o.cleared = true; return end('FELL IN!'); } continue; }
      if (o.type === 'low' && S.y > .95) continue; if (o.type === 'high' && S.slide > 0) continue;
      if (o.type === 'block') { const edge = o.lanes.every((l) => Math.abs(S.lat - l * LW) > LW * .38); if (edge && S.pow.boots <= 0) { o.cleared = true; const free = [-1, 0, 1].filter((l) => !o.lanes.includes(l)).sort((a, b) => Math.abs(a * LW - S.lat) - Math.abs(b * LW - S.lat))[0]; if (free !== undefined) S.lane = free; stumble(); continue; } }
      o.cleared = true; if (crash(o.type === 'gap' ? 'FELL IN!' : o.type === 'high' ? 'CLOTHESLINED!' : o.type === 'low' ? 'TRIPPED!' : 'BONK!') === false) return; }
    // cash + power-ups
    const mag = S.pow.magnet > 0 || S.pow.boots > 0;
    for (const c of cur.coins) { if (c.got) continue; const ds = c.s - S.s; if (ds < -1 || ds > (mag ? 9 : 1.1)) continue;
      if (mag && !c.pow) c.mesh.position.x += (-S.lat - c.mesh.position.x) * Math.min(1, dt * 10);
      if (Math.abs(ds) < .9 && Math.abs(-c.mesh.position.x - S.lat) < 1 && Math.abs(c.y - (S.y + .9)) < 1.3) { c.got = true; c.mesh.visible = false;
        if (c.pow) { S.pow[c.pow] = c.pow === 'shield' ? 30 : c.pow === 'magnet' ? 10 : 5; msg(c.pow === 'shield' ? 'CHATGPT SHIELD' : c.pow === 'magnet' ? 'THE ALGORITHM' : 'FRESH KICKS!', 900); tone(990, .18, 'sine'); }
        else { S.cash += 1; tone(1320, .04, 'sine', .025); } } }
    if (S.stumbleT <= 0 && S.chase >= 13.9 && S.t < 4) {}
  }
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  function draw(dt) {
    if (!SEGS.length) return;
    const sg = SEGS[S.seg], f = fwd(sg.yaw), r = right(sg.yaw);
    const px = sg.start.x + f.x * S.s + r.x * S.lat, pz = sg.start.z + f.z * S.s + r.z * S.lat;
    P.group.position.set(px, 0, pz);
    S.camYaw += (((sg.yaw - S.camYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 7);
    P.group.rotation.y = S.camYaw;
    // run cycle
    const ph = performance.now() / 1000 * (S.speed * .9), b = P.body; b.position.y = S.y + (S.y > 0 ? 0 : Math.abs(Math.sin(ph)) * .12);
    if (S.slide > 0) { b.rotation.x = -1.25; b.position.y = S.y + .35; } else { b.rotation.x = -.12; }
    if (P.perci) { for (const [k, c] of P.crutches.entries()) c.rotation.x = Math.sin(ph) * .7; P.legs[1].rotation.x = -Math.sin(ph) * .6; }
    else { P.legs[0].rotation.x = Math.sin(ph) * .9; P.legs[1].rotation.x = -Math.sin(ph) * .9; }
    P.arms[0].rotation.x = -Math.sin(ph) * .8; P.arms[1].rotation.x = Math.sin(ph) * .8;
    P.shadow.scale.setScalar(Math.max(.4, 1 - S.y * .25));
    // chaser right behind you when you stumble (and at the start)
    const cd = S.chase, cyaw = sg.yaw, cf = fwd(cyaw); const cr = right(cyaw), co = Math.max(0, 1 - cd / 9) * (S.lane > 0 ? -1.5 : 1.5); chaser.position.set(px - cf.x * cd + cr.x * co, 1.35 + Math.abs(Math.sin(ph * 1.1)) * .25, pz - cf.z * cd + cr.z * co); chaser.visible = cd < 12; chaser.material.opacity = Math.min(1, (12 - cd) / 4); chaser.material.transparent = true;
    shieldFx.visible = S.pow.shield > 0 || S.pow.boots > 0; shieldFx.position.set(px, S.y + 1.1, pz); shieldFx.material.color.set(S.pow.boots > 0 ? '#7dff6a' : '#00e6ff'); shieldFx.material.opacity = .18 + .08 * Math.sin(performance.now() / 120);
    // camera behind and above
    const cyw = S.camYaw, cfw = fwd(cyw); camPos.set(px - cfw.x * 6.2, 3.6 + S.y * .5, pz - cfw.z * 6.2); camera.position.lerp(camPos, Math.min(1, dt * 10)); camLook.set(px + cfw.x * 7, 1.1 + S.y * .3, pz + cfw.z * 7); camera.lookAt(camLook);
    L.follow(px, pz); sun.position.set(px + 20, 40, pz + 10); sun.target.position.set(px, 0, pz);
    for (const s of SEGS) for (const c of s.coins) if (!c.got) { if (c.pow) { c.mesh.rotation.y += dt * 2.2; c.mesh.position.y = c.y + Math.sin(S.t * 3 + c.s) * .12; } else c.mesh.rotation.z += dt * 4; }
    // HUD
    $('r3dist').textContent = Math.round(S.dist) + 'm'; $('r3cash').textContent = '$' + Math.round(S.cash);
    $('r3pw').innerHTML = Object.entries(S.pow).filter(([, t]) => t > 0).map(([k, t]) => `<span>${k === 'shield' ? '🛡️ ' : k === 'magnet' ? '🧲 ' : '👟 '}${Math.ceil(t)}s</span>`).join('');
    if (S.on && sg.len - S.s < TURN_WIN && sg.len - S.s > 0 && !S.turnQ && S.dist < 600) msg(sg.turn > 0 ? 'SWIPE ➡️ TO TURN' : '⬅️ SWIPE TO TURN', 300);
  }
  window.__r3 = { S, look: buildRunner, act, SEGS, get sky() { return skyName; }, info: () => renderer.info, jump(n) { for (const q of SEGS) dropSeg(q); SEGS.length = 0; applyTheme(n); ensure(); applySky(n); } };
  return { start };
}
