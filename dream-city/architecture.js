/* Dream City architecture pass: modern-urban buildings built from original procedural materials.
   Three building types picked per lot: brick walk-ups (stone sills + lintels, fire escapes, water towers),
   concrete mid-rises (ribbon windows, balconies) and glass towers (curtain wall, mullions, antennas).
   Every building gets a street-level storefront band with glass, a recessed door, an awning, a lit shop sign and
   wall lights, plus a cornice and rooftop clutter (AC units, vents, access hut). Windows light up at night from an
   emissive map, so the skyline glows after dark. Textures are shared and UVs are baked per building, so the static
   merger can still collapse the city into a handful of draw calls. */
import { THREE, rng } from '../games/citykit/citykit.js?v=36';
import { buildShop } from './shops.js?v=10';

const BAYW = 12.8, BAYH = 13.6;          // one facade texture tile = 4 window bays x 4 floors
const SHOP_H = 4.4;                      // street-level storefront height
const TX = {};
function canvasTex(key, w, h, draw, color = true) {
  if (TX[key]) return TX[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return (TX[key] = t);
}
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };

/* ---------- facade painters: each returns { map, bump, glow } for a 512x512 tile ---------- */
function windowGlass(g, x, y, w, h, r, tint) {
  const gr = g.createLinearGradient(x, y, x + w * .6, y + h);
  gr.addColorStop(0, tint || '#a9c3d3'); gr.addColorStop(.45, '#5f7d90'); gr.addColorStop(1, '#2d3f4c');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x, y + h * .7); g.lineTo(x + w * .45, y); g.lineTo(x + w * .6, y); g.lineTo(x, y + h * .9); g.fill();
  const k = r();
  if (k < .25) { g.fillStyle = 'rgba(232,214,180,.55)'; g.fillRect(x, y, w * .32, h); g.fillRect(x + w * .68, y, w * .32, h); }
  else if (k < .45) { g.fillStyle = 'rgba(210,214,216,.5)'; for (let i = 4; i < h; i += 6) g.fillRect(x, y + i, w, 2); }
}
function brickTile(wall) {
  const key = 'brick' + wall, r = rng(wall.length * 977 + 13);
  const lit = [];
  const map = canvasTex(key, 512, 512, (g) => {
    g.fillStyle = shade(wall, .62); g.fillRect(0, 0, 512, 512);           // mortar
    for (let y = 0, row = 0; y < 512; y += 9, row++) for (let x = (row % 2) * -13; x < 512; x += 27) {
      const v = .84 + r() * .3; g.fillStyle = shade(wall, v); g.fillRect(x + 1, y + 1, 25, 7);
      if (r() < .08) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x + 1, y + 1, 25, 7); }
    }
    for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) {
      const x = b * 128 + 34, y = f * 128 + 24;
      g.fillStyle = '#d9d0bf'; g.fillRect(x - 6, y - 10, 72, 10);                 // lintel
      g.fillStyle = '#cfc6b4'; g.fillRect(x - 8, y + 80, 76, 7);                  // sill
      g.fillStyle = '#2a2c2f'; g.fillRect(x - 3, y - 3, 66, 86);                  // frame
      windowGlass(g, x, y, 60, 80, r);
      g.fillStyle = '#2a2c2f'; g.fillRect(x + 28, y, 4, 80); g.fillRect(x, y + 38, 60, 4);
      lit.push([x, y, 60, 80, r() < .42 ? (r() < .8 ? '#ffc874' : '#a9c8ff') : null]);
    }
  });
  const glow = canvasTex(key + 'g', 512, 512, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); for (const [x, y, w, h, c] of lit) if (c) { const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, c); gr.addColorStop(1, shade(c, .55)); g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x + 28, y, 4, h); g.fillRect(x, y + 38, w, 4); } });
  const bump = canvasTex(key + 'b', 512, 512, (g) => {
    g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, 512, 512);
    for (let y = 0, row = 0; y < 512; y += 9, row++) for (let x = (row % 2) * -13; x < 512; x += 27) { g.fillStyle = '#9a9a9a'; g.fillRect(x + 1, y + 1, 25, 7); }
    for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) { const x = b * 128 + 34, y = f * 128 + 24; g.fillStyle = '#c8c8c8'; g.fillRect(x - 6, y - 10, 72, 10); g.fillRect(x - 8, y + 80, 76, 7); g.fillStyle = '#1a1a1a'; g.fillRect(x, y, 60, 80); }
  }, false);
  return { map, glow, bump };
}
function concreteTile(wall) {
  const key = 'conc' + wall, r = rng(wall.length * 431 + 7);
  const lit = [];
  const map = canvasTex(key, 512, 512, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(0,0,0,${r() * .05})`; g.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2); }
    for (let f = 0; f < 4; f++) {
      const y = f * 128;
      g.fillStyle = shade(wall, .82); g.fillRect(0, y + 122, 512, 6);                   // floor joint
      g.fillStyle = '#26292c'; g.fillRect(0, y + 34, 512, 66);                          // ribbon window frame
      for (let b = 0; b < 16; b++) { const x = b * 32 + 2; windowGlass(g, x, y + 37, 28, 60, r, '#b6cbd6'); lit.push([x, y + 37, 28, 60, r() < .5 ? (r() < .75 ? '#ffd28c' : '#c4d8ff') : null]); }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 100, 512, 3);
    }
    g.fillStyle = shade(wall, .9); for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 3, 512);
  });
  const glow = canvasTex(key + 'g', 512, 512, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); for (const [x, y, w, h, c] of lit) if (c) { g.fillStyle = c; g.fillRect(x, y, w, h); } });
  const bump = canvasTex(key + 'b', 512, 512, (g) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 512, 512); for (let f = 0; f < 4; f++) { g.fillStyle = '#3a3a3a'; g.fillRect(0, f * 128 + 34, 512, 66); g.fillStyle = '#707070'; g.fillRect(0, f * 128 + 122, 512, 6); } }, false);
  return { map, glow, bump };
}
function glassTile(tint) {
  const key = 'glass' + tint, r = rng(tint.length * 211 + 3);
  const lit = [];
  const map = canvasTex(key, 512, 512, (g) => {
    for (let f = 0; f < 4; f++) for (let p = 0; p < 16; p++) {
      const x = p * 32, y = f * 128, v = .85 + r() * .3;
      const gr = g.createLinearGradient(x, y, x + 32, y + 112); gr.addColorStop(0, shade(tint, v * 1.35)); gr.addColorStop(1, shade(tint, v * .75));
      g.fillStyle = gr; g.fillRect(x, y, 32, 112);
      lit.push([x, y, 32, 112, null]);
    }
    for (let f = 0; f < 4; f++) {
      const on = r() < .55, warm = r() < .5;
      for (let p = 0; p < 16; p++) if (on && r() < .85) lit[f * 16 + p][4] = warm ? '#ffe2b0' : '#dfeaff';
      g.fillStyle = '#1d2227'; g.fillRect(0, f * 128 + 112, 512, 16);                    // spandrel
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, f * 128 + 112, 512, 2);
    }
    g.fillStyle = '#c9ced3'; for (let x = 0; x < 512; x += 32) g.fillRect(x, 0, 2, 512);  // mullions
  });
  const glow = canvasTex(key + 'g', 512, 512, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); for (const [x, y, w, h, c] of lit) if (c) { g.fillStyle = c; g.fillRect(x + 2, y, w - 2, h); } });
  const bump = canvasTex(key + 'b', 512, 512, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#d0d0d0'; for (let x = 0; x < 512; x += 32) g.fillRect(x, 0, 3, 512); for (let f = 0; f < 4; f++) g.fillRect(0, f * 128 + 112, 512, 16); }, false);
  return { map, glow, bump };
}
function storefrontTile() {
  const r = rng(91), lit = [];
  const map = canvasTex('store', 512, 256, (g) => {
    g.fillStyle = '#2a2d31'; g.fillRect(0, 0, 512, 256);
    for (let b = 0; b < 4; b++) {
      const x = b * 128 + 8, door = b === 1;
      g.fillStyle = '#1b1d20'; g.fillRect(x - 4, 26, 120, 230);
      const gr = g.createLinearGradient(x, 30, x + 60, 256); gr.addColorStop(0, '#9fb7c4'); gr.addColorStop(.5, '#4d6472'); gr.addColorStop(1, '#2b3a44');
      g.fillStyle = gr; g.fillRect(x, 30, 112, 226);
      g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.moveTo(x, 200); g.lineTo(x + 60, 30); g.lineTo(x + 80, 30); g.lineTo(x, 236); g.fill();
      for (let s = 0; s < 3; s++) { g.fillStyle = `rgba(${120 + r() * 120},${90 + r() * 90},${60 + r() * 90},.35)`; g.fillRect(x + 8 + r() * 40, 140 + s * 30, 30 + r() * 40, 18); }
      if (door) { g.fillStyle = '#16181a'; g.fillRect(x + 34, 84, 46, 172); g.fillStyle = '#5c7180'; g.fillRect(x + 38, 90, 38, 160); g.fillStyle = '#d6d6d6'; g.fillRect(x + 70, 168, 4, 20); }
      g.fillStyle = '#1b1d20'; g.fillRect(x, 120, 112, 5);
      lit.push([x, 30, 112, 226, door]);
    }
    g.fillStyle = '#3a3e43'; g.fillRect(0, 0, 512, 26);
  });
  const glow = canvasTex('storeg', 512, 256, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); for (const [x, y, w, h, door] of lit) { const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, '#f6dcae'); gr.addColorStop(.6, '#d9934a'); gr.addColorStop(1, '#8a5a2c'); g.fillStyle = gr; g.fillRect(x, y, w, h); if (door) { g.fillStyle = '#7a5a30'; g.fillRect(x + 34, 84, 46, 172); } g.fillStyle = '#000'; g.fillRect(x, 120, w, 5); } });
  return { map, glow };
}
const SHOPS = ['DREAM MART', 'NEON NOODLES', 'PALM PHARMACY', 'CORAL CAFE', 'SUNSET LAUNDRY', 'HARBOR DELI', 'BAY BARBER', 'LOTUS NAILS', 'MANGO JUICE', 'PEARL PAWN', 'VINE BOOKS', 'GULF SHOES', 'CORNER LIQUOR', 'PIZZA PALACE', 'TACO TOWN', 'GAME VAULT', 'DREAM FITNESS', 'OCEAN SUSHI', 'CITY BANK', 'PHONE FIX', 'HOT WINGS', 'VINYL CITY', 'SCOOP SHOP', 'INK STUDIO', 'BURGER BARN', 'DONUT DEPOT', 'FRESH MARKET', 'CHECK CASHING', 'SPORTS ZONE', 'WING STOP 24', 'NIGHT OWL DINER', 'MIDWEST HARDWARE'];
const SIGN_COLS = [['#ff3d6e', '#1a0710'], ['#22e6ff', '#041218'], ['#ffd60a', '#1a1404'], ['#7dff6a', '#061404'], ['#ff8a3d', '#1a0b04'], ['#c77dff', '#10061a'], ['#ffffff', '#c1121f'], ['#ffffff', '#1d4ed8']];
let signAtlas;
function signTex() {
  if (signAtlas) return signAtlas;
  const cells = 32, cols = 4, cw = 256, ch = 64;
  const map = canvasTex('signs', cw * cols, ch * (cells / cols), (g) => {
    SHOPS.forEach((name, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch, [fg, bg] = SIGN_COLS[i % SIGN_COLS.length];
      g.fillStyle = bg; g.fillRect(x, y, cw, ch); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, cw - 8, ch - 8);
      g.fillStyle = fg; g.font = '900 30px Impact, Anton, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = fg; g.shadowBlur = 8; g.fillText(name, x + cw / 2, y + ch / 2 + 2, cw - 24); g.shadowBlur = 0;
    });
  });
  return (signAtlas = { map, cols, rows: cells / cols });
}
const roofTex = () => canvasTex('roof', 256, 256, (g) => { const r = rng(5); g.fillStyle = '#5d5e60'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 70 + r() * 60; g.fillStyle = `rgba(${v},${v},${v},.6)`; g.fillRect(r() * 256, r() * 256, 2, 2); } g.fillStyle = 'rgba(30,30,30,.3)'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 2, 256); });

/* ---------- shared materials (night glow scales emissiveIntensity) ---------- */
const MAT = {};
function M(key, make) { return MAT[key] || (MAT[key] = make()); }
function facadeMat(kind, color) {
  return M(kind + color, () => {
    const t = kind === 'brick' ? brickTile(color) : kind === 'conc' ? concreteTile(color) : glassTile(color);
    const m = new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: kind === 'glass' ? .6 : 1.4, roughness: kind === 'glass' ? .18 : kind === 'brick' ? .88 : .78,
      metalness: kind === 'glass' ? .55 : 0, emissive: '#ffffff', emissiveMap: t.glow, emissiveIntensity: 0 });
    m.userData.archNight = kind === 'glass' ? .75 : .85; return m;
  });
}
const storeMat = () => M('store', () => { const t = storefrontTile(); const m = new THREE.MeshStandardMaterial({ map: t.map, roughness: .25, metalness: .35, emissive: '#ffffff', emissiveMap: t.glow, emissiveIntensity: .15 }); m.userData.archNight = .7; m.userData.archDay = .08; return m; });
const signMat = () => M('sign', () => { const s = signTex(); const m = new THREE.MeshStandardMaterial({ map: s.map, roughness: .5, emissive: '#ffffff', emissiveMap: s.map, emissiveIntensity: .35 }); m.userData.archNight = 1.8; m.userData.archDay = .35; return m; });
const lightMat = () => M('sconce', () => { const m = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffd79a', emissiveIntensity: .2 }); m.userData.archNight = 3; m.userData.archDay = .2; return m; });
const roofMat = () => M('roof', () => new THREE.MeshStandardMaterial({ map: roofTex(), roughness: .95 }));
const std = (key, o) => M(key, () => new THREE.MeshStandardMaterial(o));
const metal = () => std('metal', { color: '#2b2e33', roughness: .55, metalness: .7 });
const stone = () => std('stone', { color: '#d8d0c0', roughness: .8 });
const unitMat = () => std('unit', { color: '#b9bcc0', roughness: .6, metalness: .4 });
const woodMat = () => std('wood', { color: '#6b4a2e', roughness: .9 });
const railGlass = () => M('railglass', () => new THREE.MeshStandardMaterial({ color: '#9fc4d6', roughness: .1, metalness: .3, transparent: true, opacity: .45 }));
const AWN = ['#c1121f', '#1d4ed8', '#2a9d8f', '#264653', '#e76f51', '#3a5a40', '#6d597a', '#111827'].map((c, i) => () => std('awn' + i, { color: c, roughness: .85 }));

/* ---------- geometry helpers ---------- */
const BOX = new THREE.BoxGeometry(1, 1, 1);
function box(group, mat, sx, sy, sz, x, y, z, ry = 0, cast = true) { const m = new THREE.Mesh(BOX, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; }
// a box whose UVs tile the facade texture in real-world metres (so all buildings share one material)
function facadeBox(w, h, d, sx, sy, roofScale = 8, vOff = 0) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const faceSize = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) { const [a, b] = faceSize[f], top = f === 2 || f === 3; for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * a / (top ? roofScale : sx), uv.getY(i) * b / (top ? roofScale : sy) + (top ? 0 : vOff)); } }
  return g;
}

/* ---------- the building ---------- */
const BRICKS = ['#8e3b2e', '#a0522d', '#7a3b2e', '#b5704f', '#6e4b3a', '#9c6b4e'];
const CONCS = ['#cfc8bb', '#b9b2a6', '#e2ddd3', '#a9a49b', '#d6c7ad'];
const GLASSES = ['#2f5d73', '#3b6b7d', '#33506b', '#4a5d4f', '#5a4e3c', '#2e4a63'];
export function building(cx, cz, w, d, h, pal, ctx) {
  const { city, solid } = ctx;
  const r = rng(Math.floor(cx * 73.1 + cz * 31.7 + h * 7));
  const kind = h > 30 ? (r() < .72 ? 'glass' : 'conc') : h > 18 ? (r() < .55 ? 'conc' : 'brick') : (r() < .8 ? 'brick' : 'conc');
  const color = kind === 'brick' ? BRICKS[Math.floor(r() * BRICKS.length)] : kind === 'conc' ? CONCS[Math.floor(r() * CONCS.length)] : GLASSES[Math.floor(r() * GLASSES.length)];
  const grp = new THREE.Group(); grp.position.set(cx, 0, cz); city.group.add(grp);
  // main mass (upper floors start above the storefront band)
  const fm = facadeMat(kind, color);
  const body = new THREE.Mesh(facadeBox(w, h - SHOP_H, d, BAYW, BAYH), [fm, fm, roofMat(), roofMat(), fm, fm]);
  body.position.set(0, SHOP_H + (h - SHOP_H) / 2, 0); body.castShadow = body.receiveShadow = true; grp.add(body);
  // glass towers taper: a setback crown on top
  let topH = h;
  if (kind === 'glass' && h > 36 && r() < .6) {
    const cw = w * .72, cd = d * .72, ch = 6 + Math.floor(r() * 3) * 3.4;
    const crown = new THREE.Mesh(facadeBox(cw, ch, cd, BAYW, BAYH), [fm, fm, roofMat(), roofMat(), fm, fm]); crown.position.set(0, h + ch / 2, 0); crown.castShadow = true; grp.add(crown);
    box(grp, metal(), w + .3, .5, d + .3, 0, h + .25, 0); topH = h + ch;
  }
  // storefront band all the way round, slightly outset, with a stone/metal band above it
  // a real walk-in shop on the ground floor: glass all round, a doorway on every side, its own interior
  const shopCell = Math.floor(r() * SHOPS.length);
  buildShop(grp, w, d, cx, cz, SHOPS[shopCell], r, solid);
  { const bm = kind === 'glass' ? metal() : stone(); for (const sg of [-1, 1]) { box(grp, bm, w + .7, .55, .7, 0, SHOP_H + .1, sg * (d / 2)); box(grp, bm, .7, .55, d + .7, sg * (w / 2), SHOP_H + .1, 0); } }   // a ring, so the shop ceiling shows inside
  // cornice + parapet
  box(grp, kind === 'brick' ? stone() : kind === 'glass' ? metal() : stone(), w + .8, .7, d + .8, 0, topH + .35, 0);
  if (kind !== 'glass') { for (const s of [-1, 1]) { box(grp, stone(), w + .2, 1.1, .3, 0, topH + 1.2, s * (d / 2 - .05)); box(grp, stone(), .3, 1.1, d + .2, s * (w / 2 - .05), topH + 1.2, 0); } }
  else { box(grp, metal(), w * .9, .1, d * .9, 0, topH + .76, 0, 0, false); }
  // signs, awnings and wall lights on every street face
  const s = signTex();
  const faces = [[0, d / 2 + .16, 0, w], [0, -d / 2 - .16, Math.PI, w], [w / 2 + .16, 0, Math.PI / 2, d], [-w / 2 - .16, 0, -Math.PI / 2, d]];
  for (const [fx, fz, ry, len] of faces) {
    const cell = shopCell;
    const sg = new THREE.PlaneGeometry(Math.min(len * .55, 9), 1.15), u0 = (cell % s.cols) / s.cols, v1 = 1 - Math.floor(cell / s.cols) / s.rows, v0 = v1 - 1 / s.rows, uvA = sg.attributes.uv;
    uvA.setXY(0, u0, v1); uvA.setXY(1, u0 + 1 / s.cols, v1); uvA.setXY(2, u0, v0); uvA.setXY(3, u0 + 1 / s.cols, v0);
    const sign = new THREE.Mesh(sg, signMat()); sign.position.set(fx + Math.sin(ry) * .12, SHOP_H - .45 + .01, fz + Math.cos(ry) * .12); sign.rotation.y = ry; grp.add(sign);
    if (r() < .75) { const a = box(grp, AWN[Math.floor(r() * AWN.length)](), Math.min(len * .7, 11), .18, 1.9, fx + Math.sin(ry) * .9, SHOP_H - 1.35, fz + Math.cos(ry) * .9, ry); a.rotation.x = 0; a.rotateX(.28); }
    for (const off of [-1, 1]) { const lx = off * Math.min(len * .32, 5); box(grp, lightMat(), .25, .35, .2, fx + Math.cos(ry) * lx + Math.sin(ry) * .12, 3.0, fz - Math.sin(ry) * lx + Math.cos(ry) * .12, ry, false); }
  }
  // fire escape (brick) on the front face
  if (kind === 'brick' && h > 12 && r() < .7) {
    const fz = d / 2 + .75, fw = Math.min(w * .45, 5.2), fx = (r() - .5) * (w - fw) * .6;
    for (let y = SHOP_H + 3.4 + 1.1; y < h - 1; y += 3.4) {
      box(grp, metal(), fw, .1, 1.3, fx, y, fz);
      box(grp, metal(), fw, .06, .06, fx, y + 1, fz + .62, 0, false);
      for (const sx of [-1, 1]) box(grp, metal(), .06, 1, .06, fx + sx * fw / 2, y + .5, fz + .62, 0, false);
      const lad = box(grp, metal(), .5, 3.6, .06, fx + fw / 2 - .4, y - 1.7, fz + .1, 0, false); lad.rotation.x = .38;
    }
  }
  // balconies (concrete)
  if (kind === 'conc' && r() < .65) {
    for (let y = SHOP_H + 3.4; y < h - 2; y += 3.4) for (let bx = -w / 2 + 3.2; bx < w / 2 - 2; bx += 6.4) {
      box(grp, stone(), 2.6, .16, 1.2, bx, y, d / 2 + .6);
      box(grp, railGlass(), 2.6, .9, .05, bx, y + .5, d / 2 + 1.18, 0, false);
    }
  }
  // rooftop: AC units, vents, an access hut, water tower (brick) or antenna (glass)
  const ry0 = topH + .7;
  for (let i = 0, n = 1 + Math.floor(r() * 3); i < n; i++) { const ux = (r() - .5) * w * .6, uz = (r() - .5) * d * .6; box(grp, unitMat(), 2.2, 1.2, 1.6, ux, ry0 + .6, uz); box(grp, metal(), 1.2, .1, 1.2, ux, ry0 + 1.25, uz, 0, false); }
  if (r() < .6) box(grp, stone(), 3, 2.6, 3, (r() - .5) * w * .4, ry0 + 1.3, (r() - .5) * d * .4);
  for (let i = 0; i < 2; i++) { const v = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 1.4, 8), metal()); v.position.set((r() - .5) * w * .7, ry0 + .7, (r() - .5) * d * .7); grp.add(v); }
  if (kind === 'brick' && r() < .45) {
    const tx = (r() - .5) * w * .4, tz = (r() - .5) * d * .4;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3, 14), woodMat()); tank.position.set(tx, ry0 + 3.6, tz); tank.castShadow = true; grp.add(tank);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.2, 14), metal()); cap.position.set(tx, ry0 + 5.7, tz); grp.add(cap);
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(grp, metal(), .14, 2.2, .14, tx + lx * 1.05, ry0 + 1.1, tz + lz * 1.05, 0, false);
  }
  if (kind === 'glass' && r() < .55) { const ant = new THREE.Mesh(new THREE.CylinderGeometry(.08, .14, 9, 6), metal()); ant.position.set(0, ry0 + 4.5, 0); grp.add(ant); box(grp, lightMat(), .3, .3, .3, 0, ry0 + 9.1, 0, 0, false); }
  solid(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, topH, 'bldg').minY = SHOP_H;   // upper floors only: walk in under them
  return body;
}

/* ---------- night: windows, storefronts, signs and wall lights glow (call every frame with 0..1) ---------- */
let nightList = null, lastK = -1;
export function archNight(scene, k) {
  if (!nightList || nightList.dirty) { nightList = []; scene.traverse((o) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.userData && m.userData.archNight !== undefined && !nightList.includes(m)) nightList.push(m); }); }
  if (Math.abs(k - lastK) < .01) return;
  lastK = k;
  for (const m of nightList) m.emissiveIntensity = (m.userData.archDay || 0) + k * m.userData.archNight;
}
export function archRefresh() { if (nightList) nightList.dirty = true; lastK = -1; }
