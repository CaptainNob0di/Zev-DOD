/* CRUTCH DASH 3D: the Temple Run style mode.
   BROKE-pilot is chasing Perci down an endless path: Nebraska farm roads by day, the 1987 Chicago dream at night.
   Swipe left/right (or arrows/A-D) to change lanes, and to TURN at corners. Swipe up / Space = jump, swipe down / S = slide.
   Hit a barrier head-on, miss a corner or fall in a gap = caught. Clip something = stumble: BROKE-pilot gets right behind you,
   stumble again before you shake him and he grabs you. Grab cash, ChatGPT shields, Algorithm magnets and Fresh Kicks boosts.
   Shares cash, runner and jacket with the 2D game through window.CD3 (set up in game.js). */
import * as THREE from '../perci-moto/vendor/three.module.js';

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
  renderer.setPixelRatio(Math.min(TOUCH ? 1.5 : 2, devicePixelRatio || 1)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !TOUCH; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, 0.1, 400);
  const hemi = new THREE.HemisphereLight('#cfe8ff', '#5a4a2a', 1.1), sun = new THREE.DirectionalLight('#fff1d6', 2.2); sun.position.set(20, 40, 10); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 120 });
  scene.add(hemi, sun, sun.target);
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 78 : 66; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);
  const tex = (url) => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const canvasTex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
  function boxUV(w, h, d, ru, rv) { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv); g.userData.own = true; return g; }
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .85 }, o));

  /* ---------- themes ---------- */
  const T_ROAD_FARM = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${60 + Math.random() * 60},${40 + Math.random() * 40},20,.25)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.fillStyle = 'rgba(255,240,200,.25)'; for (const x of [w / 3, 2 * w / 3]) g.fillRect(x - 2, 0, 4, h); }, [1, 1]);
  const T_ROAD_DREAM = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2a2633'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = (x + y) % 64 ? '#332e3e' : '#2c2836'; g.fillRect(x + 1, y + 1, 30, 30); } g.fillStyle = 'rgba(255,58,240,.55)'; for (const x of [w / 3, 2 * w / 3]) g.fillRect(x - 2, 0, 4, h); }, [1, 1]);
  const T_CORN = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#3f6a22'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const x = Math.random() * w; g.strokeStyle = Math.random() < .5 ? '#5a8a2a' : '#7aa83a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, h); g.lineTo(x + rnd(-8, 8), rnd(0, h * .4)); g.stroke(); if (Math.random() < .2) { g.fillStyle = '#e8c048'; g.fillRect(x - 2, rnd(h * .3, h * .6), 4, 10); } } }, [1, 1]);
  const T_BRICK = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3a1e1a'; g.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = -1; c < 5; c++) { const s = 90 + Math.random() * 50; g.fillStyle = `rgb(${s},${s * .45 | 0},${s * .38 | 0})`; g.fillRect(c * 64 + (r % 2 ? 32 : 0) + 2, r * 16 + 2, 60, 12); } for (let k = 0; k < 6; k++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,214,10,.9)' : 'rgba(255,58,240,.8)'; g.fillRect(rnd(10, w - 40), rnd(20, h - 40), 26, 30); } }, [1, 1]);
  const THEMES = {
    farm: { sky: '#8fc7f0', fog: '#cfe3ef', fogN: 40, fogF: 170, hemi: 1.15, sun: 2.3, road: M('#ffffff', { map: T_ROAD_FARM }), wall: M('#ffffff', { map: T_CORN, roughness: 1 }), edge: M('#7a5a36'), wallH: 3.2, name: 'NEBRASKA' },
    dream: { sky: '#170c2e', fog: '#2a1450', fogN: 25, fogF: 140, hemi: .55, sun: .6, road: M('#ffffff', { map: T_ROAD_DREAM, roughness: .5 }), wall: M('#ffffff', { map: T_BRICK }), edge: M('#ff3af0', { emissive: '#ff3af0', emissiveIntensity: .8 }), wallH: 9, name: '1987 CHICAGO DREAM' },
  };
  let theme = THEMES.farm, themeName = 'farm';
  function applyTheme(n) { themeName = n; theme = THEMES[n]; }
  let skyName = '';
  function applySky(n) { if (skyName === n) return; const first = !skyName; skyName = n; const t = THEMES[n]; scene.background = new THREE.Color(t.sky); scene.fog = new THREE.Fog(t.fog, t.fogN, t.fogF); hemi.intensity = t.hemi; sun.intensity = t.sun; if (!first) msg(t.name, 1400); }

  /* ---------- obstacle meshes (shared geometry) ---------- */
  const G = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(.5, .5, 1, 14), coin: new THREE.CylinderGeometry(.32, .32, .08, 18), pow: new THREE.IcosahedronGeometry(.42, 0) };
  const OM = { hay: M('#d9b45a', { roughness: 1 }), barrier: M('#f2f2f2'), stripe: M('#e63946'), wood: M('#6b4a2a'), banner: M('#ffd60a'), tractor: M('#2f8a3a'), car: M('#d62a35', { roughness: .4, metalness: .4 }), crate: M('#9a7a4a'), neon: M('#22e6ff', { emissive: '#22e6ff', emissiveIntensity: 1.2 }), coin: M('#ffd60a', { metalness: .8, roughness: .25, emissive: '#7a5a00', emissiveIntensity: .4 }), shield: M('#00e6ff', { emissive: '#00e6ff', emissiveIntensity: 1 }), magnet: M('#ff3b5c', { emissive: '#ff3b5c', emissiveIntensity: .8 }), boots: M('#7dff6a', { emissive: '#7dff6a', emissiveIntensity: .9 }), tire: M('#222222'), glass: M('#1a1a22', { roughness: .2 }) };
  const mk = (geo, m, sx, sy, sz, x, y, z, parent) => { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
  function obstacleMesh(type, lanes) {
    const g = new THREE.Group(), w = lanes.length * LW - .3, cx = -((lanes[0] + lanes[lanes.length - 1]) / 2) * LW, dream = themeName === 'dream', LX = (l) => -l * LW;
    if (type === 'low') { if (dream) { mk(G.box, OM.barrier, w, .9, .35, cx, .45, 0, g); for (let k = 0; k < lanes.length * 2; k++) mk(G.box, OM.stripe, .4, .92, .37, cx - w / 2 + .5 + k * (w - 1) / Math.max(1, lanes.length * 2 - 1), .45, 0, g); } else for (const l of lanes) mk(G.box, OM.hay, LW - .4, .85, 1.1, LX(l), .43, 0, g); }
    else if (type === 'high') { for (const s of [-1, 1]) mk(G.box, OM.wood, .3, 3.2, .3, s * (WIDTH / 2 - .3), 1.6, 0, g); mk(G.box, dream ? OM.neon : OM.banner, WIDTH - .4, .7, .25, 0, 1.75, 0, g); if (!dream) mk(G.cyl, OM.wood, .6, WIDTH - .4, .6, 0, 1.25, 0, g).rotation.z = Math.PI / 2; }
    else if (type === 'block') { for (const l of lanes) { if (dream) { mk(G.box, OM.car, LW - .3, 1.3, 3.6, LX(l), .75, 0, g); mk(G.box, OM.glass, LW - .5, .6, 1.8, LX(l), 1.65, -.2, g); } else { mk(G.box, OM.tractor, LW - .4, 1.6, 2.8, LX(l), 1, 0, g); mk(G.cyl, OM.tire, 1.5, .5, 1.5, LX(l) + (LW / 2 - .3), .75, -.7, g).rotation.z = Math.PI / 2; mk(G.cyl, OM.tire, 1.5, .5, 1.5, LX(l) - (LW / 2 - .3), .75, -.7, g).rotation.z = Math.PI / 2; } } }
    else if (type === 'gap') { /* the hole itself is cut into the road; add warning posts */ for (const s of [-1, 1]) mk(G.box, OM.stripe, .25, 1, .25, s * (WIDTH / 2 - .2), .5, -1.8, g); }
    return g;
  }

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
    // build the road in pieces between gaps
    const cuts = [-WIDTH / 2, ...gaps.flatMap((g) => [g - 1.3, g + 1.3]), len + WIDTH / 2];
    for (let i = 0; i < cuts.length; i += 2) { const a = cuts[i], b = cuts[i + 1], L = b - a; const road = new THREE.Mesh(boxUV(WIDTH, .6, L, 1, L / 8), theme.road); road.position.set(0, -.3, a + L / 2); road.receiveShadow = true; s.group.add(road); }
    // walls / edges along both sides, broken only where corners open up
    for (const side of [-1, 1]) { const x = side * (WIDTH / 2 + .35); const e = new THREE.Mesh(G.box, theme.edge); e.scale.set(.4, .35, len + WIDTH); e.position.set(side * (WIDTH / 2 + .05), .1, len / 2); s.group.add(e);
      const wl = theme.wallH, w = new THREE.Mesh(boxUV(.6, wl, len - WIDTH, (len - WIDTH) / 8, 1), theme.wall); w.position.set(x + side * .3, wl / 2 - .2, (len - WIDTH) / 2); s.group.add(w);
      if (themeName === 'dream') for (let k = 10; k < len - 10; k += 22) { const sign = new THREE.Mesh(G.box, OM.neon); sign.scale.set(.15, .5, 2.5); sign.position.set(x - side * .05, 4 + Math.random() * 3, k); s.group.add(sign); }
      else for (let k = 6; k < len - 6; k += 12) { const p = new THREE.Mesh(G.box, OM.wood); p.scale.set(.18, 1.3, .18); p.position.set(side * (WIDTH / 2 + .1), .55, k); s.group.add(p); }
    }
    // the corner: a pad and a wall straight ahead (you HAVE to turn); open on the turning side
    { const pad = new THREE.Mesh(G.box, theme.road); pad.scale.set(WIDTH, .6, WIDTH); pad.position.set(0, -.3, len); s.group.add(pad);
      const wl = theme.wallH, ahead = new THREE.Mesh(boxUV(WIDTH + 1.8, wl, .6, WIDTH / 8, 1), theme.wall); ahead.position.set(0, wl / 2 - .2, len + WIDTH / 2 + .3); s.group.add(ahead);
      const cw = new THREE.Mesh(boxUV(.6, wl, WIDTH, WIDTH / 8, 1), theme.wall); cw.position.set((s.turn > 0 ? 1 : -1) * (WIDTH / 2 + .65), wl / 2 - .2, len); s.group.add(cw);
      const arrow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = '#ffd60a'; g.beginPath(); g.moveTo(20, 64); g.lineTo(70, 20); g.lineTo(70, 46); g.lineTo(112, 46); g.lineTo(112, 82); g.lineTo(70, 82); g.lineTo(70, 108); g.closePath(); g.fill(); }), transparent: true, side: THREE.DoubleSide }));
      arrow.position.set(0, 3, len + WIDTH / 2); arrow.rotation.y = Math.PI; if (s.turn > 0) arrow.scale.x = -1; s.group.add(arrow); }
    for (const o of s.obs) { const m = obstacleMesh(o.type, o.lanes); m.position.z = o.s; s.group.add(m); o.mesh = m; }
    for (const c of s.coins) { const m = new THREE.Mesh(c.pow ? G.pow : G.coin, c.pow ? OM[c.pow] : OM.coin); m.rotation.x = c.pow ? 0 : Math.PI / 2; m.position.set(-c.lane * LW, c.y, c.s); s.group.add(m); c.mesh = m; }
    // place the segment in the world
    s.group.position.set(start.x, 0, start.z); s.group.rotation.y = yaw; scene.add(s.group);
    // the side wall on the closed side of the corner is placed by local x; fix it explicitly (turn +1 = right = local -x side open)
    return s;
  }
  const dream = () => themeName === 'dream';
  function dropSeg(s) { scene.remove(s.group); s.group.traverse((o) => { if (o.geometry && o.geometry.userData.own) o.geometry.dispose(); }); }
  function ensure() { while (SEGS.length < 4) { if (distAll + SEGS.reduce((a, s) => a + s.len, 0) > nextTheme) { applyTheme(themeName === 'farm' ? 'dream' : 'farm'); nextTheme += 900; } SEGS.push(makeSeg(SEGS[SEGS.length - 1])); } }

  /* ---------- the runner ---------- */
  const P = { group: new THREE.Group() };
  const skin = M('#6b4a32'), hair = M('#141414');
  function buildRunner() {
    P.group.clear(); const id = B.char(), rn = B.runner(), jk = B.jacket(), perci = id === 'perci', top = perci ? jk.c : rn.top || rn.col, small = rn.small ? .82 : 1;
    const body = new THREE.Group(); P.body = body; P.group.add(body);
    const torso = mk(G.box, M(top, { roughness: .7 }), .62, .72, .36, 0, 1.3, 0, body); P.torso = torso;
    if (perci) mk(G.box, M(jk.s), .64, .08, .38, 0, 1.18, 0, body);
    const head = mk(new THREE.SphereGeometry(.24, 18, 14), skin, 1, 1, 1, 0, 1.92, 0, body); mk(new THREE.SphereGeometry(.255, 18, 14, 0, Math.PI * 2, 0, 1.6), id === 'chatgpt' ? M('#00e6ff', { emissive: '#00e6ff', emissiveIntensity: .5 }) : hair, 1, 1, 1, 0, 1.97, -.02, body);
    if (perci) for (let k = 0; k < 7; k++) mk(G.cyl, hair, .05, .35, .05, Math.cos(k) * .18, 1.78, -.12 - Math.sin(k) * .05, body);
    P.legs = [-1, 1].map((sd) => { const g = new THREE.Group(); g.position.set(sd * .17, .95, 0); body.add(g); mk(G.box, perci && sd < 0 ? M('#f4f1ea') : M(rn.legs || '#1d2233'), .2, .9, .22, 0, -.45, 0, g); mk(G.box, M(perci && sd < 0 ? '#f4f1ea' : rn.shoe || '#f2f2f2'), .24, .14, .34, 0, -.92, .06, g); return g; });
    if (perci) { P.legs[0].rotation.x = -.5;   // the cast leg stays bent up
      P.crutches = [-1, 1].map((sd) => { const g = new THREE.Group(); g.position.set(sd * .42, 1.55, 0); body.add(g); mk(G.cyl, M('#b9c2c8', { metalness: .7, roughness: .3 }), .07, 1.55, .07, 0, -.75, 0, g); mk(G.box, M('#333'), .1, .1, .32, 0, 0, 0, g); return g; }); }
    P.arms = [-1, 1].map((sd) => { const g = new THREE.Group(); g.position.set(sd * .38, 1.6, 0); body.add(g); mk(G.box, M(top), .16, .62, .18, 0, -.3, 0, g); mk(G.box, skin, .14, .14, .14, 0, -.66, 0, g); return g; });
    body.scale.setScalar(small);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(.55, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .3, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .02; P.group.add(sh); P.shadow = sh;
    P.perci = perci;
  }
  scene.add(P.group);
  // BROKE-pilot, chasing
  const chaser = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('../perci-game/assets/brokepilot.png') })); chaser.scale.set(2.4, 2.4, 1); scene.add(chaser);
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
    const cd = S.chase, cyaw = sg.yaw, cf = fwd(cyaw); chaser.position.set(px - cf.x * cd, 1.2 + Math.abs(Math.sin(ph * 1.1)) * .25, pz - cf.z * cd); chaser.visible = cd < 12; chaser.material.opacity = Math.min(1, (12 - cd) / 4); chaser.material.transparent = true;
    shieldFx.visible = S.pow.shield > 0 || S.pow.boots > 0; shieldFx.position.set(px, S.y + 1.1, pz); shieldFx.material.color.set(S.pow.boots > 0 ? '#7dff6a' : '#00e6ff'); shieldFx.material.opacity = .18 + .08 * Math.sin(performance.now() / 120);
    // camera behind and above
    const cyw = S.camYaw, cfw = fwd(cyw); camPos.set(px - cfw.x * 6.2, 3.6 + S.y * .5, pz - cfw.z * 6.2); camera.position.lerp(camPos, Math.min(1, dt * 10)); camLook.set(px + cfw.x * 7, 1.1 + S.y * .3, pz + cfw.z * 7); camera.lookAt(camLook);
    sun.position.set(px + 20, 40, pz + 10); sun.target.position.set(px, 0, pz);
    for (const s of SEGS) for (const c of s.coins) if (!c.got) c.mesh.rotation.z += dt * 4;
    // HUD
    $('r3dist').textContent = Math.round(S.dist) + 'm'; $('r3cash').textContent = '$' + Math.round(S.cash);
    $('r3pw').innerHTML = Object.entries(S.pow).filter(([, t]) => t > 0).map(([k, t]) => `<span>${k === 'shield' ? '🛡️ ' : k === 'magnet' ? '🧲 ' : '👟 '}${Math.ceil(t)}s</span>`).join('');
    if (S.on && sg.len - S.s < TURN_WIN && sg.len - S.s > 0 && !S.turnQ && S.dist < 600) msg(sg.turn > 0 ? 'SWIPE ➡️ TO TURN' : '⬅️ SWIPE TO TURN', 300);
  }
  window.__r3 = { S, act, SEGS, get sky() { return skyName; } };
  return { start };
}
