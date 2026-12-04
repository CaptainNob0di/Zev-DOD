/* ZEV walk-in gun store + weapon inspect.
   buildGunShop() builds a real store you can walk into: a front wall with a doorway and display windows, a
   pegboard of long guns on the back wall, handguns along the left wall, ammo shelves and an armor rack on the
   right, a glass case in the middle and a counter for the clerk. Every gun hangs at its own spot with a price tag.
   GunInspect is the close-up: the camera moves in on the gun, it lifts off the wall and turns, and a card shows
   stats with BUY / EQUIP / AMMO and ◀ ▶ to walk the shelf. Used by Dream City (DREAM ARMS) and Hold the Block (BLOCK ARMS). */
import { THREE, textTex } from './citykit.js';

const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// opts: { cx, z0 (front wall line; the door faces -z), w, d, h, name, accent, guns: [{ i, id, name, price, long }], makeGun(id) }
export function buildGunShop(scene, city, opts) {
  const o = Object.assign({ w: 24, d: 18, h: 6, accent: '#b5121b', name: 'GUN STORE' }, opts), { cx, z0, w, d, h } = o, A = o.accent;
  const g = new THREE.Group(); scene.add(g);
  const x0 = cx - w / 2, x1 = cx + w / 2, z1 = z0 + d, T = 0.4, DOOR = 3.4;
  const M = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const box = (sx, sy, sz, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  // --- shell: brick outside, dark green concrete inside ---
  const brick = new THREE.MeshStandardMaterial({ map: tex(256, 256, (x, W, H) => { x.fillStyle = '#5a2e26'; x.fillRect(0, 0, W, H); for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { x.fillStyle = ['#7a3a2e', '#6e3428', '#84402f'][(r * 3 + c) % 3]; x.fillRect(c * 32 + (r % 2) * 16 - 16 + 1, r * 16 + 1, 30, 14); } }), roughness: 0.9 });
  brick.map.wrapS = brick.map.wrapT = THREE.RepeatWrapping; brick.map.repeat.set(4, 2);
  const inner = M('#2c3a33', 0.9);
  const wallMats = [brick, brick, brick, brick, inner, brick];   // +x -x +y -y +z(inside of front wall) -z(outside)
  // front wall: two halves around the door + a header over it
  const fw = (w - DOOR) / 2;
  const FH = h + 4;   // front facade rises above the roof line (signs live on it)
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(fw, FH, T), wallMats); m.position.set(cx + s * (DOOR / 2 + fw / 2), FH / 2, z0); m.castShadow = true; g.add(m); }
  city.solid(x0, z0 - T / 2, cx - DOOR / 2, z0 + T / 2, FH, 'bldg'); city.solid(cx + DOOR / 2, z0 - T / 2, x1, z0 + T / 2, FH, 'bldg');
  box(DOOR, FH - 3.3, T, brick, cx, 3.3 + (FH - 3.3) / 2, z0);
  // side + back walls (outside brick, inside green)
  const sideM = [inner, brick, brick, brick, brick, brick], sideM2 = [brick, inner, brick, brick, brick, brick], backM = [brick, brick, brick, brick, brick, inner];
  { const m = new THREE.Mesh(new THREE.BoxGeometry(T, h + 1, d), sideM); m.position.set(x0, (h + 1) / 2, z0 + d / 2); g.add(m); city.solid(x0 - T / 2, z0, x0 + T / 2, z1, h + 1, 'bldg'); }
  { const m = new THREE.Mesh(new THREE.BoxGeometry(T, h + 1, d), sideM2); m.position.set(x1, (h + 1) / 2, z0 + d / 2); g.add(m); city.solid(x1 - T / 2, z0, x1 + T / 2, z1, h + 1, 'bldg'); }
  { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h + 1, T), backM); m.position.set(cx, (h + 1) / 2, z1); g.add(m); city.solid(x0, z1 - T / 2, x1, z1 + T / 2, h + 1, 'bldg'); }
  // display windows in the front wall
  for (const s of [-1, 1]) { const win = new THREE.Mesh(new THREE.PlaneGeometry(fw - 2, 2.2), new THREE.MeshPhysicalMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.35, roughness: 0.05 })); win.position.set(cx + s * (DOOR / 2 + fw / 2), 2.1, z0 - T / 2 - 0.02); win.rotation.y = Math.PI; g.add(win);
    box(fw - 1.8, 0.15, 0.2, M('#222', 0.4, 0.6), cx + s * (DOOR / 2 + fw / 2), 0.95, z0 - 0.3); }
  // door frame + open steel door swung inward
  box(0.2, 3.3, 0.5, M('#222', 0.4, 0.7), cx - DOOR / 2, 1.65, z0); box(0.2, 3.3, 0.5, M('#222', 0.4, 0.7), cx + DOOR / 2, 1.65, z0);
  const door = box(0.08, 3.1, 1.5, M('#3a3f46', 0.4, 0.7), cx - DOOR / 2 + 0.1, 1.6, z0 + 0.8); door.rotation.y = 0;
  box(DOOR, 0.03, 1.6, M('#1a1a1a', 1), cx, 0.31, z0 - 1.0);
  // floor: checker tiles
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - T, d - T), new THREE.MeshStandardMaterial({ map: tex(256, 256, (x, W, H) => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { x.fillStyle = (r + c) % 2 ? '#d9d4c8' : '#2a2a2e'; x.fillRect(c * 32, r * 32, 32, 32); } }), roughness: 0.55 }));
  floor.material.map.wrapS = floor.material.map.wrapT = THREE.RepeatWrapping; floor.material.map.repeat.set(w / 4, d / 4); floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0.32, z0 + d / 2); floor.receiveShadow = true; g.add(floor);
  // roof (hidden while you are inside so the camera can see in)
  const roof = new THREE.Group(); g.add(roof);
  box(w + 0.4, 0.4, d + 0.4, M('#3a3a40', 0.9), cx, h + 1.2, z0 + d / 2, roof);
  box(w, 0.08, d, M('#e8e6e0', 0.9), cx, h - 0.05, z0 + d / 2, roof);
  // light strips (visible inside)
  for (const lz of [z0 + 4, z0 + 9, z0 + 14]) { const l = new THREE.Mesh(new THREE.BoxGeometry(w - 4, 0.08, 0.35), new THREE.MeshBasicMaterial({ color: '#fff8e8' })); l.position.set(cx, h - 0.3, lz); g.add(l); }
  const lamp = new THREE.PointLight('#fff2dc', 70, 26, 1.6); lamp.position.set(cx, h - 0.8, z0 + d / 2); g.add(lamp);
  // pegboard on the back wall + left wall
  const peg = new THREE.MeshStandardMaterial({ map: tex(128, 128, (x, W, H) => { x.fillStyle = '#b89462'; x.fillRect(0, 0, W, H); x.fillStyle = '#6a5030'; for (let a = 8; a < W; a += 16) for (let b = 8; b < H; b += 16) { x.beginPath(); x.arc(a, b, 2.2, 0, 7); x.fill(); } }), roughness: 0.85 });
  peg.map.wrapS = peg.map.wrapT = THREE.RepeatWrapping; peg.map.repeat.set(6, 2);
  const pb = new THREE.Mesh(new THREE.PlaneGeometry(w - 3, 3.6), peg); pb.position.set(cx, 2.3, z1 - T / 2 - 0.03); pb.rotation.y = Math.PI; g.add(pb);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(d - 6, 3.2), peg.clone()); pl.material.map = peg.map.clone(); pl.material.map.repeat.set(4, 2); pl.material.map.needsUpdate = true; pl.position.set(x0 + T / 2 + 0.03, 2.2, z0 + d / 2 + 1.5); pl.rotation.y = Math.PI / 2; g.add(pl);
  // banner over the back rack
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.1), new THREE.MeshBasicMaterial({ map: textTex(o.name, 1024, 112, A, '#ffffff', '900 80px Anton, Impact, sans-serif') })); ban.position.set(cx, h - 1.1, z1 - T / 2 - 0.05); ban.rotation.y = Math.PI; g.add(ban);
  const rule = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), new THREE.MeshBasicMaterial({ map: tex(512, 224, (x, W, H) => { x.fillStyle = '#f4f0e6'; x.fillRect(0, 0, W, H); x.fillStyle = '#b5121b'; x.font = '900 46px Anton, Impact, sans-serif'; x.textAlign = 'center'; x.fillText('LOOK. ASK. BUY.', W / 2, 62); x.fillStyle = '#222'; x.font = '700 26px Poppins, sans-serif'; x.fillText('Walk up to any piece to look closer', W / 2, 120); x.fillText('Big Dee rings you up at the counter', W / 2, 162); }) }));
  rule.position.set(x1 - T / 2 - 0.04, 3.9, z0 + 4); rule.rotation.y = -Math.PI / 2; g.add(rule);
  // counter (glass front, wood top) on the right, clerk stands behind it
  const ctrX = cx + w / 2 - 6.5, ctrZ = z0 + 6.5;
  box(7, 1.0, 1.1, M('#2a1c14', 0.6), ctrX, 0.82, ctrZ); box(7.2, 0.1, 1.3, M('#6a4024', 0.4), ctrX, 1.37, ctrZ);
  const cglass = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.7), new THREE.MeshPhysicalMaterial({ color: '#cfefff', transparent: true, opacity: 0.4, roughness: 0.05 })); cglass.position.set(ctrX, 0.95, ctrZ - 0.56); cglass.rotation.y = Math.PI; g.add(cglass);
  city.solid(ctrX - 3.5, ctrZ - 0.55, ctrX + 3.5, ctrZ + 0.55, 1.4, 'wall');
  const reg = box(0.6, 0.35, 0.45, M('#1b1c20', 0.4, 0.6), ctrX + 2, 1.6, ctrZ); box(0.5, 0.3, 0.05, new THREE.MeshBasicMaterial({ color: '#22e67a' }), ctrX + 2, 1.85, ctrZ - 0.2);
  // ammo shelves on the right wall
  const shelfX = x1 - T / 2 - 0.5;
  for (let k = 0; k < 4; k++) { box(0.9, 0.08, 5, M('#4a4a50', 0.5, 0.6), shelfX, 0.9 + k * 0.75, z0 + 12); for (let b = 0; b < 9; b++) box(0.4, 0.4, 0.42, M(['#c8a040', '#3a6a3a', '#b5121b', '#2a4a8a'][(b + k) % 4], 0.7), shelfX, 1.15 + k * 0.75, z0 + 9.7 + b * 0.55); }
  city.solid(shelfX - 0.5, z0 + 9.4, shelfX + 0.5, z0 + 14.6, 3.6, 'wall');
  const ammoSign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.7), new THREE.MeshBasicMaterial({ map: textTex('AMMO · ARMOR', 512, 84, '#111', '#ffd60a', '900 54px Anton, Impact, sans-serif') })); ammoSign.position.set(x1 - T / 2 - 0.05, 4.2, z0 + 12); ammoSign.rotation.y = -Math.PI / 2; g.add(ammoSign);
  // armor mannequin
  { const s = new THREE.Group(); s.position.set(x1 - 1.6, 0.32, z0 + 16); g.add(s); box(0.12, 1.2, 0.12, M('#888', 0.4, 0.7), 0, 0.6, 0, s); const vest = box(0.8, 0.9, 0.42, M('#2d3a2a', 0.8), 0, 1.6, 0, s); box(0.5, 0.3, 0.44, M('#3a4a36', 0.8), 0, 1.5, 0, s); box(0.3, 0.3, 0.3, M('#d8b48a', 0.7), 0, 2.2, 0, s); city.solid(x1 - 2.1, z0 + 15.5, x1 - 1.1, z0 + 16.5, 2.4, 'wall'); }
  // glass display case in the middle (decor pieces lying inside)
  const caseX = cx - 1.5, caseZ = z0 + 10.5;
  box(5, 0.9, 1.6, M('#1e1e22', 0.5), caseX, 0.77, caseZ); const cg = new THREE.Mesh(new THREE.BoxGeometry(5, 0.55, 1.6), new THREE.MeshPhysicalMaterial({ color: '#d8f2ff', transparent: true, opacity: 0.3, roughness: 0.05 })); cg.position.set(caseX, 1.5, caseZ); g.add(cg);
  city.solid(caseX - 2.5, caseZ - 0.8, caseX + 2.5, caseZ + 0.8, 1.8, 'wall');
  // gun spots: long guns on the back pegboard, handguns on the left wall
  const spots = [], longs = o.guns.filter((q) => q.long), shorts = o.guns.filter((q) => !q.long);
  const tagFor = (q) => new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.32), new THREE.MeshBasicMaterial({ map: tex(256, 68, (x, W, H) => { x.fillStyle = '#fff8e0'; x.fillRect(0, 0, W, H); x.fillStyle = '#b5121b'; x.fillRect(0, 0, 10, H); x.fillStyle = '#111'; x.font = '800 22px Poppins, sans-serif'; x.textAlign = 'center'; x.fillText(q.name.toUpperCase().slice(0, 18), W / 2 + 4, 28); x.fillStyle = '#b5121b'; x.font = '900 26px Anton, Impact, sans-serif'; x.fillText('$' + q.price.toLocaleString(), W / 2 + 4, 58); }) }));
  longs.forEach((q, k) => { const n = longs.length, gx = cx - (w - 6) / 2 + (k + 0.5) * (w - 6) / n, gz = z1 - T / 2 - 0.25, gy = 2.4;
    const m = o.makeGun(q.id); m.scale.setScalar(1.9); m.rotation.set(0, Math.PI / 2, 0); m.position.set(gx, gy, gz); g.add(m);
    for (const hx of [-0.5, 0.5]) box(0.05, 0.05, 0.3, M('#999', 0.3, 0.8), gx + hx, gy - 0.25, gz + 0.1);
    const t = tagFor(q); t.position.set(gx, gy - 0.75, gz + 0.12); t.rotation.y = Math.PI; g.add(t);
    spots.push({ ...q, mesh: m, home: m.position.clone(), rot: m.rotation.y, x: gx, z: gz - 2.1, view: new THREE.Vector3(gx, gy + 0.15, gz - 1.6), at: new THREE.Vector3(gx, gy, gz), face: Math.PI }); });
  shorts.forEach((q, k) => { const n = shorts.length, gz = z0 + 6.5 + (k + 0.5) * (d - 9) / n, gx = x0 + T / 2 + 0.25, gy = 2.1;
    const m = o.makeGun(q.id); m.scale.setScalar(2.8); m.rotation.set(0, Math.PI, 0); m.position.set(gx, gy, gz); g.add(m);
    const t = tagFor(q); t.position.set(gx + 0.12, gy - 0.6, gz); t.rotation.y = Math.PI / 2; g.add(t);
    spots.push({ ...q, mesh: m, home: m.position.clone(), rot: m.rotation.y, x: gx + 2.1, z: gz, view: new THREE.Vector3(gx + 1.3, gy + 0.12, gz), at: new THREE.Vector3(gx, gy, gz), face: -Math.PI / 2 }); });
  // a couple of handguns lying in the glass case
  shorts.slice(0, 3).forEach((q, k) => { const m = o.makeGun(q.id); m.scale.setScalar(2.2); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(caseX - 1.6 + k * 1.6, 1.32, caseZ); g.add(m); });
  // order the spots so ◀ ▶ walks the store left wall -> back wall
  spots.sort((a, b) => (a.long - b.long) || (a.long ? a.x - b.x : b.z - a.z));
  const inside = (x, z) => x > x0 + 0.2 && x < x1 - 0.2 && z > z0 + 0.2 && z < z1 - 0.2;
  let wasIn = null;
  return {
    group: g, roof, spots, inside, door: { x: cx, z: z0 - 1.4 }, clerk: { x: ctrX, z: ctrZ + 1.1, face: Math.PI }, counter: { x: ctrX, z: ctrZ - 1.4 },
    update(px, pz, t) { const inn = inside(px, pz); if (inn !== wasIn) { roof.visible = !inn; wasIn = inn; } door.rotation.y = -1.3; lamp.intensity = 70 + Math.sin(t * 50) * (Math.random() < 0.003 ? 30 : 0); },
    near(px, pz, r = 1.7) { let best = null, bd = r; for (const s of spots) { const dd = Math.hypot(s.x - px, s.z - pz); if (dd < bd) { bd = dd; best = s; } } return best; },
  };
}

/* ---------- close-up inspect ----------
   hooks: { info(spot) -> { owned, equipped, canAfford, stats: [[label, 0..1, text]], desc, ammo }, buy(spot), equip(spot), ammo(spot), close() } */
export const INSPECT_CSS = `
#gInsp{position:fixed;inset:0;z-index:45;display:none;pointer-events:none;font-family:Poppins,sans-serif;color:#fff}
#gInsp.on{display:block}
body.inspecting .hud,body.inspecting .ck-stick,body.inspecting .tbtn,body.inspecting #ckHud,body.inspecting #ckBar,body.inspecting #ckAct,body.inspecting #ckTask,body.inspecting #ckCross,body.inspecting #gpsBar,body.inspecting #chHud,body.inspecting #phNote,body.inspecting #hPhone,body.inspecting #feed,body.inspecting #weap,body.inspecting #hpW,body.inspecting #bar{display:none!important}
#gInsp:before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 38% 45%,transparent 30%,rgba(8,4,16,.65) 75%);pointer-events:none}
#gInsp .gi-card{position:absolute;right:max(18px,env(safe-area-inset-right));top:50%;transform:translateY(-50%);width:min(340px,40vw);padding:16px 18px;border-radius:18px;background:rgba(16,9,28,.86);border:2px solid var(--gi,#b5121b);box-shadow:0 12px 40px rgba(0,0,0,.5);pointer-events:auto;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#gInsp .gi-k{font:800 11px Poppins;letter-spacing:3px;color:var(--gi,#b5121b)}
#gInsp h3{margin:2px 0 2px;font:34px/1 Anton,Impact,sans-serif;letter-spacing:1px}
#gInsp .gi-p{font:26px Anton,Impact,sans-serif;color:#7dff6a;margin:2px 0 6px}
#gInsp .gi-d{font:600 12px Poppins;opacity:.85;margin-bottom:10px}
#gInsp .gi-s{display:grid;grid-template-columns:74px 1fr 46px;gap:6px 8px;align-items:center;font:700 11px Poppins;margin-bottom:12px}
#gInsp .gi-s i{display:block;height:8px;border-radius:5px;background:rgba(255,255,255,.12);overflow:hidden}#gInsp .gi-s i b{display:block;height:100%;background:linear-gradient(90deg,#ffd60a,#ff7a1a)}
#gInsp .gi-s em{font-style:normal;text-align:right;opacity:.8}
#gInsp .gi-b{display:flex;gap:8px;flex-wrap:wrap}
#gInsp button{border:2px solid #000;border-radius:12px;padding:11px 14px;font:18px Anton,Impact,sans-serif;letter-spacing:1px;cursor:pointer;background:#ffd60a;color:#120a1c;flex:1}
#gInsp button.sec{background:rgba(255,255,255,.14);color:#fff;border-color:rgba(255,255,255,.25)}#gInsp button:disabled{opacity:.45}
#gInsp .gi-nav{position:absolute;left:50%;bottom:max(22px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:10px;pointer-events:auto}
#gInsp .gi-nav button{flex:none;width:58px;height:52px;font-size:24px;background:rgba(16,9,28,.8);color:#fff;border-color:rgba(255,255,255,.3)}#gInsp .gi-nav button.x{width:auto;padding:0 18px;font-size:16px}
#gInsp .gi-n{position:absolute;left:max(18px,env(safe-area-inset-left));top:max(18px,env(safe-area-inset-top));font:800 12px Poppins;letter-spacing:2px;background:rgba(16,9,28,.7);padding:7px 12px;border-radius:999px}
@media (max-aspect-ratio:1/1){#gInsp .gi-card{left:12px;right:12px;width:auto;top:auto;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 66px);transform:none;padding:12px 14px}#gInsp h3{font-size:26px}#gInsp .gi-d{display:none}#gInsp .gi-s{margin-bottom:8px;gap:4px 8px}#gInsp button{padding:9px 10px;font-size:15px}#gInsp .gi-nav{bottom:max(10px,env(safe-area-inset-bottom))}}
@media (max-height:460px){#gInsp .gi-card{padding:10px 12px;width:min(300px,42vw)}#gInsp h3{font-size:24px}#gInsp .gi-d{display:none}#gInsp .gi-s{gap:3px 8px;margin-bottom:6px}#gInsp .gi-p{font-size:20px;margin:0 0 4px}#gInsp button{padding:7px 8px;font-size:14px}#gInsp .gi-nav button{height:42px;width:48px}}
`;
export class GunInspect {
  constructor(camera, shop, hooks, accent = '#b5121b') {
    this.cam = camera; this.shop = shop; this.h = hooks; this.on = false; this.k = 0; this.t = 0;
    const s = document.createElement('style'); s.textContent = INSPECT_CSS; document.head.appendChild(s);
    const el = (this.el = document.createElement('div')); el.id = 'gInsp'; el.style.setProperty('--gi', accent);
    el.innerHTML = `<div class="gi-n" id="giN"></div><div class="gi-card"><div class="gi-k" id="giK"></div><h3 id="giT"></h3><div class="gi-p" id="giP"></div><div class="gi-d" id="giD"></div><div class="gi-s" id="giS"></div><div class="gi-b" id="giB"></div></div>
      <div class="gi-nav"><button id="giL" aria-label="Previous">◀</button><button class="x" id="giX">STEP BACK</button><button id="giR" aria-label="Next">▶</button></div>`;
    document.body.appendChild(el);
    const tap = (id, f) => { const b = el.querySelector('#' + id); b.addEventListener('click', (e) => { e.stopPropagation(); f(); }); };
    tap('giL', () => this.go(-1)); tap('giR', () => this.go(1)); tap('giX', () => this.close());
    this.p = new THREE.Vector3(); this.l = new THREE.Vector3();
    this.key = new THREE.PointLight('#fff4e0', 28, 7, 1.4);   // showcase light that rides with the camera
  }
  open(spot) { this.on = true; document.body.classList.add('inspecting'); this.k = this.shop.spots.indexOf(spot); this.el.classList.add('on'); this.p.copy(this.cam.position); const d = new THREE.Vector3(); this.cam.getWorldDirection(d); this.l.copy(this.cam.position).addScaledVector(d, 4); this.paint(); document.exitPointerLock?.(); }
  close() { if (!this.on) return; this.on = false; if (this.key.parent) this.key.parent.remove(this.key); document.body.classList.remove('inspecting'); this.el.classList.remove('on'); for (const s of this.shop.spots) { s.mesh.position.copy(s.home); s.mesh.rotation.set(0, s.rot, 0); } if (this.h.close) this.h.close(this.shop.spots[this.k]); }
  go(dir) { const S = this.shop.spots; const s = S[this.k]; s.mesh.position.copy(s.home); s.mesh.rotation.set(0, s.rot, 0); this.k = (this.k + dir + S.length) % S.length; this.paint(); }
  get spot() { return this.shop.spots[this.k]; }
  paint() {
    const s = this.spot, I = this.h.info(s), $ = (id) => this.el.querySelector('#' + id);
    $('giN').textContent = `${this.k + 1} / ${this.shop.spots.length} · ${s.wall || (s.long ? 'BACK WALL' : 'HANDGUN WALL')}`;
    $('giK').textContent = I.owned ? (I.equipped ? 'YOURS · EQUIPPED' : 'YOURS') : s.long ? 'LONG GUN' : 'SIDEARM';
    $('giT').textContent = s.name; $('giP').textContent = I.owned ? (I.ammo || 'Owned') : '$' + s.price.toLocaleString(); $('giD').textContent = I.desc || '';
    $('giS').innerHTML = I.stats.map(([l, v, t]) => `<span>${l}</span><i><b style="width:${Math.round(Math.max(0.04, Math.min(1, v)) * 100)}%"></b></i><em>${t}</em>`).join('');
    const B = $('giB'); B.innerHTML = I.owned ? `<button id="giE">${I.equipped ? 'EQUIPPED' : 'EQUIP'}</button><button class="sec" id="giA">AMMO ${I.ammoPrice ? '$' + I.ammoPrice : ''}</button>` : `<button id="giY" ${I.canAfford ? '' : 'disabled'}>BUY $${s.price.toLocaleString()}</button>`;
    const on = (id, f) => { const b = B.querySelector('#' + id); if (b) b.onclick = (e) => { e.stopPropagation(); f(); this.paint(); }; };
    on('giY', () => this.h.buy(s)); on('giE', () => this.h.equip(s)); on('giA', () => this.h.ammo(s));
  }
  // call instead of the normal camera update while open
  update(dt) {
    if (!this.on) return; this.t += dt; const s = this.spot, k = 1 - Math.exp(-dt * 6);
    // gun floats off the wall toward you and turns slowly
    const out = new THREE.Vector3().subVectors(s.view, s.at).normalize();
    const want = s.at.clone().addScaledVector(out, s.long ? 0.55 : 0.45); want.y += Math.sin(this.t * 2) * 0.03;
    s.mesh.position.lerp(want, k); s.mesh.rotation.y = s.rot + Math.sin(this.t * 0.8) * 0.9; s.mesh.rotation.z = Math.sin(this.t * 0.6) * 0.08;
    const wide = innerWidth / innerHeight > 1, side = new THREE.Vector3(-out.z, 0, out.x);   // shift the view so the gun sits left of the card
    const back = (s.long ? 1.4 : 0.75) + (wide ? 0 : s.long ? 1.6 : 0.9);
    const camWant = s.view.clone().addScaledVector(out, back).addScaledVector(side, wide ? -0.45 : 0); if (!wide) camWant.y += 0.2;
    const lookWant = s.at.clone().addScaledVector(out, 0.5).addScaledVector(side, wide ? -0.45 : 0); if (!wide) lookWant.y -= s.long ? 0.75 : 0.45;
    this.p.lerp(camWant, k); this.l.lerp(lookWant, k); this.cam.position.copy(this.p); this.cam.lookAt(this.l);
    if (this.key.parent !== s.mesh.parent && s.mesh.parent) s.mesh.parent.add(this.key); this.key.position.copy(this.p).add(new THREE.Vector3(0, 0.6, 0));
  }
}
