/* CRUTCH DASH 3D: how it looks. Surfaces (tex/), sky, props and the runner. run3d.js holds the game itself.
   Everything that never moves is merged by material, so the extra detail costs phones very few extra draws. */
import * as THREE from '../perci-moto/vendor/three.module.js';

const V = 1;   // bump when a picture in tex/ changes
export function makeLook(renderer, scene, TOUCH, LW, WIDTH) {
  const pics = [], ld = new THREE.TextureLoader(new THREE.LoadingManager(() => { for (const t of pics) renderer.initTexture(t); })), aniso = Math.min(TOUCH ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const T = (n, srgb, rx = 1, ry = rx) => { const t = ld.load(new URL(`tex/${n}.webp?v=${V}`, import.meta.url).href); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = aniso; pics.push(t); return t; };
  const draw = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .85 }, o)), N = (v) => new THREE.Vector2(v, v);
  const FONT = 'Anton, Impact, "Arial Narrow", sans-serif';

  /* ---------- materials ---------- */
  const metal = T('metal', 1, .5), metalR = T('metal_r', 0, .5), paint = (c, o = {}) => M(c, Object.assign({ map: metal, roughnessMap: metalR, roughness: 1, metalness: .15, envMapIntensity: .9 }, o));
  const hay = T('hay', 1, .8), hayN = T('hay_n', 0, .8), wood = T('wood', 1, 1.4, .5), woodN = T('wood_n', 0, 1.4, .5), clothN = T('cloth_n', 0, 2.2), cloth = T('cloth', 1, 2.2);
  const m = {
    roadFarm: M('#ffffff', { map: T('road_farm', 1), normalMap: T('road_farm_n'), normalScale: N(1.1), roughness: 1, envMapIntensity: .25 }),
    roadDream: M('#ffffff', { map: T('road_dream', 1), normalMap: T('road_dream_n'), normalScale: N(.8), roughnessMap: T('road_dream_r'), roughness: 1, metalness: .1, envMapIntensity: 1.6 }),
    corn: M('#ffffff', { map: T('corn', 1), alphaTest: .45, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .2 }),
    building: M('#ffffff', { map: T('wall_dream', 1), normalMap: T('wall_dream_n'), normalScale: N(1), emissive: '#ffffff', emissiveMap: T('wall_dream_e', 1), emissiveIntensity: 1.15, roughness: .8 }),
    hay: M('#ffffff', { map: hay, normalMap: hayN, normalScale: N(.9), roughness: 1, envMapIntensity: .3 }), twine: M('#7a4a24', { roughness: 1 }),
    wood: M('#ffffff', { map: wood, normalMap: woodN, normalScale: N(.8), roughness: .9, envMapIntensity: .3 }),
    concrete: M('#ffffff', { map: T('concrete', 1, .5) }), grass: M('#ffffff', { map: T('grass', 1, 40), roughness: 1, envMapIntensity: .2 }),
    red: paint('#c8322b'), cream: paint('#f0e2b8'), dark: paint('#33343a', { metalness: .4 }), chrome: M('#dfe4ea', { metalness: 1, roughness: .16, envMapIntensity: 1.4 }),
    glass: M('#16202c', { metalness: .6, roughness: .06, envMapIntensity: 1.8 }), tyre: M('#ffffff', { map: T('tyre', 1, 1, 6), normalMap: T('tyre_n', 0, 1, 6), roughness: .95 }), rubber: M('#1b1b1e', { roughness: .9 }),
    tail: M('#ff2a2a', { emissive: '#ff1a1a', emissiveIntensity: 1.7, roughness: .3 }), amber: M('#ffb020', { emissive: '#ff9a10', emissiveIntensity: 1.9, roughness: .3 }), head: M('#fff6da', { emissive: '#ffe9b0', emissiveIntensity: 1.2 }),
    pink: M('#ff3af0', { emissive: '#ff3af0', emissiveIntensity: 1.5 }), cyan: M('#22e6ff', { emissive: '#22e6ff', emissiveIntensity: 1.5 }), warn: M('#e63946', { map: metal, roughness: .6 }),
  };
  m.pitWall = m.roadFarm.clone(); m.pitWall.color.set('#7c6656');
  m.pit = new THREE.MeshBasicMaterial({ color: '#150c07', side: THREE.DoubleSide });
  const cars = ['#d62a35', '#e8a917', '#2f6fd0', '#1fa07a', '#7b3fd0'].map((c) => paint(c, { metalness: .55, envMapIntensity: 1.5, roughness: .55 }));
  const stripes = draw(256, 64, (g, w, h) => { g.fillStyle = '#f4efe4'; g.fillRect(0, 0, w, h); g.fillStyle = '#dd2f3c'; for (let x = -64; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(40,30,30,${Math.random() * .22})`; g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 12, 1 + Math.random() * 2); } });
  stripes.wrapS = THREE.RepeatWrapping; m.stripes = M('#ffffff', { map: stripes, roughness: .55 });
  const words = (list, W, H, bg) => draw(W, H * list.length, (g, w) => { g.textAlign = 'center'; g.textBaseline = 'middle'; list.forEach(([t, c], i) => bg(g, w, H, i * H, t, c)); });
  // a painted plank sign for the farm, a neon one for the dream
  m.duck = M('#ffffff', { map: draw(1024, 128, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#ffd84a'); k.addColorStop(1, '#e8a917'); g.fillStyle = k; g.fillRect(0, 0, w, h); g.fillStyle = '#1c130a'; for (let x = -120; x < w + 120; x += 74) if (x < 250 || x > w - 330) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 36, h); g.lineTo(x + 80, 0); g.lineTo(x + 44, 0); g.fill(); } g.fillStyle = '#e8b01f'; g.fillRect(300, 0, w - 600, h); g.fillStyle = '#1c130a'; g.font = `108px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DUCK!', w / 2, h / 2 + 6); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,60,30,${Math.random() * .25})`; g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 22, 1 + Math.random() * 2); } }), roughness: .8 });
  const neon = (g, t, x, y, c, s) => { g.font = `${s}px ${FONT}`; g.lineJoin = 'round'; g.shadowColor = c; g.strokeStyle = c; g.lineWidth = s * .07; for (const b of [s * .5, s * .22]) { g.shadowBlur = b; g.strokeText(t, x, y); } g.shadowBlur = 0; g.lineWidth = s * .025; g.strokeStyle = '#fff'; g.strokeText(t, x, y); };
  m.slide = new THREE.MeshBasicMaterial({ map: draw(1024, 128, (g, w, h) => { g.fillStyle = '#120a1e'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; neon(g, 'SLIDE', w / 2, h / 2 + 6, '#ff3af0', 96); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { g.beginPath(); const x = w / 2 + s * (230 + k * 62); g.strokeStyle = '#22e6ff'; g.shadowColor = '#22e6ff'; g.shadowBlur = 20; g.lineWidth = 9; g.moveTo(x - 20, 40); g.lineTo(x, 84); g.lineTo(x + 20, 40); g.stroke(); } }) });
  const SIGNS = [['ARCADE', '#22e6ff'], ['PIZZA', '#ff5a4a'], ['RECORDS', '#ffd60a'], ['OPEN 24 HR', '#7dff6a'], ['DINER', '#ff3af0'], ['BLDG 8', '#ffa53a']];
  m.signs = new THREE.MeshBasicMaterial({ map: words(SIGNS, 512, 160, (g, w, h, y, t, c) => { g.save(); g.beginPath(); g.rect(0, y, w, h); g.clip(); g.fillStyle = '#0f0a1a'; g.fillRect(0, y, w, h); g.strokeStyle = c; g.shadowColor = c; g.shadowBlur = 14; g.lineWidth = 6; g.strokeRect(14, y + 14, w - 28, h - 28); neon(g, t, w / 2, y + h / 2 + 6, c, t.length > 7 ? 74 : 96); g.restore(); }) });
  // soft dark patch under things: phones run without real shadows
  m.blob = new THREE.MeshBasicMaterial({ map: draw(64, 64, (g) => { const k = g.createRadialGradient(32, 32, 4, 32, 32, 32); k.addColorStop(0, 'rgba(0,0,0,.75)'); k.addColorStop(.55, 'rgba(0,0,0,.45)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, opacity: .8 });
  m.pool = new THREE.MeshBasicMaterial({ map: draw(64, 64, (g) => { const k = g.createRadialGradient(32, 32, 2, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,.55)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true });
  m.arrow = new THREE.MeshBasicMaterial({ map: draw(256, 256, (g) => { g.translate(128, 128); g.fillStyle = '#17120a'; g.strokeStyle = '#17120a'; g.lineJoin = 'round'; const p = () => { g.beginPath(); g.moveTo(-96, 0); g.lineTo(6, -86); g.lineTo(6, -36); g.lineTo(96, -36); g.lineTo(96, 36); g.lineTo(6, 36); g.lineTo(6, 86); g.closePath(); }; p(); g.lineWidth = 26; g.stroke(); const k = g.createLinearGradient(0, -86, 0, 86); k.addColorStop(0, '#fff07a'); k.addColorStop(1, '#ffb800'); g.fillStyle = k; p(); g.fill(); }), transparent: true, side: THREE.DoubleSide, fog: false });

  /* ---------- merging ---------- */
  const X = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Eu = new THREE.Euler(), P1 = new THREE.Vector3(), S1 = new THREE.Vector3(), Nm = new THREE.Matrix3(), v3 = new THREE.Vector3();
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(P1.set(x, y, z), Qn.setFromEuler(Eu.set(rx, ry, rz)), S1.set(sx, sy, sz));
  class Batch {
    constructor() { this.b = new Map(); }
    put(mat, geo, mtx, col) {
      const g = geo.index ? (geo.userData.flat || (geo.userData.flat = geo.toNonIndexed())) : geo; let o = this.b.get(mat); if (!o) this.b.set(mat, o = { p: [], n: [], u: [], c: [] });
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; Nm.getNormalMatrix(mtx);
      for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(mtx); o.p.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(n, i).applyMatrix3(Nm).normalize(); o.n.push(v3.x, v3.y, v3.z); o.u.push(u.getX(i), u.getY(i)); if (col) o.c.push(col.r, col.g, col.b); }
      return this;
    }
    // four corners, counter-clockwise from the side you look at: a(bottom left) b(bottom right) c(top right) d(top left)
    quad(mat, a, b, c, d, u0, v0, u1, v1, n) {
      let o = this.b.get(mat); if (!o) this.b.set(mat, o = { p: [], n: [], u: [], c: [] });
      o.p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) o.n.push(...n); o.u.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); return this;
    }
    build() {
      const out = []; for (const [mat, o] of this.b) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); if (o.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.computeBoundingSphere(); out.push([g, mat]); }
      return out;
    }
  }
  const meshes = (list, own) => { const g = new THREE.Group(); for (const [geo, mat] of list) { if (own) geo.userData.own = true; const o = new THREE.Mesh(geo, mat), glow = mat.transparent; o.castShadow = !glow; o.receiveShadow = !glow; if (glow) o.renderOrder = 2; g.add(o); } return g; };

  /* ---------- shapes ---------- */
  // box with softened edges; its texture runs in metres
  const boxes = {}; function rbox(w, h, d, r = .06) {
    const k = [w, h, d, r].map((x) => x.toFixed(2)).join(); if (boxes[k]) return boxes[k]; const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r, q = Math.min(r, a, b);
    s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b); s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 3 }); g.translate(0, 0, -(d - 2 * r) / 2); return boxes[k] = g;
  }
  const slab = (pts, w, r) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2 }); g.translate(0, 0, -(w - 2 * r) / 2); g.rotateY(-Math.PI / 2); return g; };   // a side view (x = forward, y = up) pulled out to a width
  const cyl = (r, h, n = 14, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n), box = new THREE.BoxGeometry(1, 1, 1), plane = new THREE.PlaneGeometry(1, 1), HP = Math.PI / 2;
  const post = cyl(.09, 1.35, 8, .075), pole = cyl(.17, 3.5, 10, .14);
  const flat = (x, z, w, d, y = .015) => at(x, y, z, -HP, 0, 0, w, d, 1);
  function wheel(b, x, y, z, r, w, hub) { b.put(m.tyre, tyreG(r, w), at(x, y, z, 0, 0, HP)); for (const s of [-1, 1]) { b.put(m.rubber, ringG(r), at(x + s * w * .5, y, z, 0, s * HP, 0)); b.put(hub, hubG(r), at(x + s * (w * .5 - .01), y, z, 0, 0, HP)); b.put(m.dark, boltG(r), at(x + s * (w * .5 + .05), y, z, 0, 0, HP)); } }
  const memo = (f) => { const c = {}; return (...a) => c[a] || (c[a] = f(...a)); };
  const tyreG = memo((r, w) => new THREE.CylinderGeometry(r, r, w, 22, 1, true)), ringG = memo((r) => new THREE.RingGeometry(r * .55, r, 22)), hubG = memo((r) => cyl(r * .58, .07, 18)), boltG = memo((r) => cyl(r * .16, .06, 8));
  const hoodG = slab([[.1, .75], [1.45, .75], [1.5, 1.25], [1.36, 1.4], [.1, 1.46]], .92, .06), fender = slab([[-1.25, .85], [-1.12, 1.4], [-.8, 1.62], [-.3, 1.62], [.02, 1.35], [.08, .85], [-.1, .85], [-.2, 1.3], [-.5, 1.47], [-.78, 1.45], [-1, 1.22], [-1.1, .85]], .5, .03);
  const carBody = slab([[-1.72, .42], [-1.78, .72], [-1.7, .95], [-.95, 1.0], [.85, .98], [1.6, .84], [1.74, .62], [1.7, .4]], LW - .42, .08), carTop = slab([[-1.12, .98], [-.72, 1.46], [.34, 1.46], [.92, .98]], LW - .74, .06), carGlass = slab([[-1.0, 1.02], [-.69, 1.4], [.31, 1.4], [.78, 1.02]], LW - .6, .03), rearGlass = slab([[-1.17, 1.06], [-.83, 1.42], [-.77, 1.42], [-1.05, 1.04]], LW - 1.0, .02);

  /* ---------- obstacles, facing the runner (who comes from -z) ---------- */
  const props = {
    hay(b, x) { const w = LW - .38; b.put(m.hay, rbox(w, .84, 1.08, .09), at(x, .43, 0)); for (const s of [-.45, .45]) b.put(m.twine, rbox(.045, .865, 1.105, .02), at(x + s, .43, 0)); for (let k = 0; k < 7; k++) b.put(m.hay, box, at(x + (k - 3) * .3, .03, -.62 - (k % 3) * .09, 0, k, 0, .34, .02, .025)); b.put(m.blob, plane, flat(x, 0, w + .7, 1.9)); },
    tractor(b, x) {
      b.put(m.blob, plane, flat(x, .1, LW + .5, 4)); b.put(m.dark, rbox(.7, .5, 2.6, .05), at(x, .7, .1)); b.put(m.red, hoodG, at(x, 0, 0)); b.put(m.cream, rbox(.72, .42, .08, .03), at(x, 1.05, 1.53));
      for (const s of [-1, 1]) { b.put(m.red, fender, at(x + s * .68, 0, 0)); wheel(b, x + s * .72, .78, -.6, .78, .44, m.cream); wheel(b, x + s * .62, .45, 1.05, .45, .28, m.cream); b.put(m.tail, rbox(.16, .12, .08, .03), at(x + s * .72, 1.38, -1.27)); for (const z of [-1.0, .05]) b.put(m.dark, rbox(.07, 1.05, .07, .02), at(x + s * .5, 1.95, z)); }
      b.put(m.glass, rbox(.98, .72, .04, .015), at(x, 1.95, .05)); b.put(m.cream, rbox(1.24, .1, 1.36, .045), at(x, 2.5, -.48)); b.put(m.dark, rbox(.6, .14, .5, .05), at(x, 1.38, -.72)); b.put(m.dark, rbox(.6, .52, .12, .05), at(x, 1.66, -.98)); b.put(m.dark, cyl(.045, .8, 8), at(x + .2, 1.8, .9)); b.put(m.chrome, cyl(.06, .16, 8), at(x + .2, 2.24, .9));
      b.put(m.dark, rbox(.9, .1, .14, .03), at(x, .52, -1.3)); b.put(m.amber, G.tri, at(x, 1.02, -1.16, 0, Math.PI, 0)); b.put(m.warn, G.tri, at(x, 1.02, -1.175, 0, Math.PI, 0, .66));
    },
    car(b, x, k) {
      const c = cars[k % cars.length]; b.put(m.blob, plane, flat(x, 0, LW + .5, 4.7)); b.put(c, carBody, at(x, 0, 0)); b.put(c, carTop, at(x, .02, 0)); b.put(m.glass, carGlass, at(x, 0, 0)); b.put(m.glass, rearGlass, at(x, 0, -.02)); b.put(m.dark, rbox(LW - .55, .2, 3.3, .04), at(x, .36, 0));
      for (const s of [-1, 1]) { for (const z of [-1.08, 1.08]) wheel(b, x + s * (LW / 2 - .3), .36, z, .36, .24, m.chrome); b.put(m.tail, rbox(.44, .17, .07, .03), at(x + s * .62, .8, -1.82)); b.put(m.amber, rbox(.12, .17, .07, .03), at(x + s * .32, .8, -1.82)); b.put(m.head, rbox(.34, .16, .07, .03), at(x + s * .62, .68, 1.78)); b.put(m.chrome, rbox(.07, .1, .16, .03), at(x + s * (LW / 2 - .16), 1.08, .62)); }
      b.put(m.chrome, rbox(LW - .5, .15, .16, .05), at(x, .5, -1.84)); b.put(m.chrome, rbox(LW - .5, .15, .16, .05), at(x, .46, 1.8)); b.put(m.cream, rbox(.42, .18, .03, .012), at(x, .66, -1.85)); b.put(m.pool, plane, flat(x, -2.6, 2.3, 2.6, .03), G.redLight);
    },
    barrier(b, x, w) { b.put(m.blob, plane, flat(x, 0, w + .4, 1.4)); for (const y of [.72, .36]) { const g = rbox(w, .26, .1, .03); b.put(m.stripes, G.uvScale(g, .55, 1 / .26, .5), at(x, y, -.04)); } const n = Math.max(2, Math.round(w / 2.2) + 1); for (let i = 0; i < n; i++) { const px = x - w / 2 + .22 + i * (w - .44) / (n - 1); b.put(m.concrete, rbox(.3, .16, .62, .04), at(px, .08, 0)); b.put(m.dark, rbox(.08, .86, .08, .02), at(px, .48, .06)); b.put(m.amber, cyl(.1, .16, 10), at(px, .97, .0)); b.put(m.dark, cyl(.11, .05, 10), at(px, .88, 0)); } },
    beam(b, night) {
      for (const s of [-1, 1]) { const x = s * (WIDTH / 2 - .3); b.put(night ? m.dark : m.wood, night ? rbox(.24, 3.3, .24, .05) : pole, at(x, 1.65, 0)); if (night) b.put(s < 0 ? m.pink : m.cyan, rbox(.05, 2.9, .05, .02), at(x, 1.6, -.15)); else b.put(m.twine, cyl(.2, .22, 10), at(x, 1.5, 0)); b.put(m.blob, plane, flat(x, 0, 1.1, 1.1)); }
      const W = WIDTH - .5; if (night) { b.put(m.dark, rbox(W, .84, .2, .05), at(0, 1.78, 0)); b.put(m.slide, plane, at(0, 1.78, -.115, 0, Math.PI, 0, W - .16, .72, 1)); b.put(m.cyan, rbox(W, .05, .05, .02), at(0, 1.33, -.05)); b.put(m.pool, plane, flat(0, -.7, W, 3, .03), G.pinkLight); }
      else { b.put(m.wood, rbox(.86, W, .14, .04), at(0, 1.8, 0, 0, 0, HP)); b.put(m.duck, plane, at(0, 1.8, -.085, 0, Math.PI, 0, W - .2, .74, 1)); b.put(m.wood, cyl(.13, WIDTH - .2, 10), at(0, 1.27, 0, 0, 0, HP)); }
    },
    gap(b) { for (const s of [-1, 1]) for (const z of [-1.75]) { const x = s * (WIDTH / 2 - .3); b.put(m.warn, cyl(.24, .72, 14, .05), at(x, .4, z)); b.put(m.cream, cyl(.165, .16, 14, .125), at(x, .46, z)); b.put(m.warn, rbox(.56, .07, .56, .025), at(x, .05, z)); b.put(m.blob, plane, flat(x, z, .9, .9)); } },
  };
  const G = {
    tri: new THREE.CircleGeometry(.26, 3, HP), redLight: new THREE.Color('#ff2a2a'), pinkLight: new THREE.Color('#d030ff'),
    uvScale: (() => { const c = new Map(); return (g, su, sv, ov) => { if (c.has(g)) return c.get(g); const k = g.clone(), u = k.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, u.getY(i) * sv + ov); c.set(g, k); return k; }; })(),
  };
  const made = {}; let carN = 0;
  function obstacle(type, lanes, night) {
    const k = night && type === 'block' ? carN++ % cars.length : 0, id = [type, lanes, night, k].join('|'); if (made[id]) return meshes(made[id]); const b = new Batch(), LX = (l) => -l * LW;
    if (type === 'low') { if (night) props.barrier(b, -((lanes[0] + lanes[lanes.length - 1]) / 2) * LW, lanes.length * LW - .3); else for (const l of lanes) props.hay(b, LX(l)); }
    else if (type === 'high') props.beam(b, night); else if (type === 'block') lanes.forEach((l, i) => (night ? props.car(b, LX(l), k + i) : props.tractor(b, LX(l)))); else if (type === 'gap') props.gap(b);
    return meshes(made[id] = b.build());
  }

  /* ---------- the road and what stands beside it ---------- */
  // s: { len, turn }, cuts: road pieces [from, to, from, to ...], first: the opening stretch, which also runs back behind the camera
  function stretch(s, cuts, night, first) {
    const b = new Batch(), W2 = WIDTH / 2, road = night ? m.roadDream : m.roadFarm, side = night ? m.concrete : m.pitWall, D = 3, up = [0, 1, 0], uo = Math.floor(Math.random() * 8) / 8;
    const top = (z0, z1, y = 0) => b.quad(road, [W2, y, z0], [-W2, y, z0], [-W2, y, z1], [W2, y, z1], 0, z0 / 8, 1, z1 / 8, up);
    for (let i = 0; i < cuts.length; i += 2) { const a = cuts[i], z = cuts[i + 1]; top(a, z); if (i) b.quad(side, [W2, -D, a], [-W2, -D, a], [-W2, 0, a], [W2, 0, a], 0, 0, 1, .35, [0, 0, -1]); if (i + 2 < cuts.length) b.quad(side, [-W2, -D, z], [W2, -D, z], [W2, 0, z], [-W2, 0, z], 0, 0, 1, .35, [0, 0, 1]);
      if (i + 2 < cuts.length) {   // the hole: dark floor and sides, with a lip you can see coming
        const y = -D + .05, q = cuts[i + 2]; b.quad(m.pit, [W2, y, z], [-W2, y, z], [-W2, y, q], [W2, y, q], 0, 0, 1, 1, up); for (const sd of [-1, 1]) { const x = sd * (W2 + .02); if (sd > 0) b.quad(m.pit, [x, -D, z], [x, -D, q], [x, .02, q], [x, .02, z], 0, 0, 1, 1, [-1, 0, 0]); else b.quad(m.pit, [x, -D, q], [x, -D, z], [x, .02, z], [x, .02, q], 0, 0, 1, 1, [1, 0, 0]); }
        for (const [e, o] of [[z, -.09], [q, .09]]) if (night) b.put(o < 0 ? m.pink : m.cyan, box, at(0, .02, e + o, 0, 0, 0, WIDTH, .07, .1)); else b.put(m.wood, rbox(WIDTH, .12, .24, .04), at(0, .01, e + o)); } }
    // the corner square, drawn along the way out so its ruts meet the next stretch
    { const c = s.len, t = s.turn; b.quad(road, [W2, 0, c - W2], [-W2, 0, c - W2], [-W2, 0, c + W2], [W2, 0, c + W2], 0, 0, 1, WIDTH / 8, up); if (night) b.put(m.pool, plane, flat(0, c, WIDTH, WIDTH, .02), G.pinkLight); void t; }
    const z0 = first ? -14 : W2 + .2, z1 = s.len - W2 - .2, hW = night ? 9 : 3.9;
    // one wall panel between two points on the ground; "in" points at the road
    const panel = (ax, az, bx, bz, inx, inz, u0) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 8)), u1 = u0 + (night ? n : L / 8);
      const q = (off, h, du, y0, nn) => b.quad(night ? m.building : m.corn, [ax - inx * off, y0, az - inz * off], [bx - inx * off, y0, bz - inz * off], [bx - inx * off, y0 + h, bz - inz * off], [ax - inx * off, y0 + h, az - inz * off], u0 + du, 0, u1 + du, 1, nn);
      if (night) q(0, hW, 0, -.05, [inx, 0, inz]); else { const nn = [inx * .75, .66, inz * .75]; q(0, 3.5, 0, -.25, nn); q(.9, 4.0, .37, -.2, nn); q(2.1, 4.35, .71, 0, nn); }
    };
    for (const sd of [-1, 1]) {
      const x = sd * (W2 + (night ? .75 : .7)), e = sd * (W2 + .12); // seen from the road, left to right runs +z on the -x side and -z on the +x side
      if (sd > 0) panel(x, z0, x, z1, -1, 0, uo); else panel(x, z1, x, z0, 1, 0, uo);
      const L = z1 - z0, mid = (z0 + z1) / 2;
      if (night) {
        b.put(m.concrete, rbox(.8, .24, 8, .05), at(e + sd * .22, .06, mid, 0, 0, 0, 1, 1, L / 8)); b.put(sd < 0 ? m.pink : m.cyan, box, at(e - sd * .2, .09, mid, 0, 0, 0, .05, .06, L));
        for (let k = z0 + 8; k < z1 - 6; k += 15 + Math.random() * 6) { const i = Math.floor(Math.random() * SIGNS.length), v0 = 1 - (i + 1) / SIGNS.length, v1 = 1 - i / SIGNS.length, y = 3.0 + Math.random() * 1.6, sx = x - sd * .95, h = .5, w = .8; b.put(m.dark, rbox(1.66, 1.06, .16, .04), at(x - sd * .92, y, k)); b.put(m.dark, rbox(.3, .06, .06, .02), at(x - sd * .1, y, k)); b.quad(m.signs, [sx + w, y - h, k - .09], [sx - w, y - h, k - .09], [sx - w, y + h, k - .09], [sx + w, y + h, k - .09], 0, v0, 1, v1, [0, 0, -1]); }
        for (let k = z0 + 5; k < z1 - 4; k += 22) { const lx = x - sd * .36; b.put(m.dark, cyl4, at(lx, 2.3, k)); b.put(m.dark, rbox(.9, .08, .08, .03), at(lx - sd * .4, 4.55, k)); b.put(m.head, rbox(.42, .1, .22, .04), at(lx - sd * .75, 4.5, k)); if (!cuts.some((c, i) => i % 2 && i < cuts.length - 1 && k > c - 3 && k < cuts[i + 1] + 3)) b.put(m.pool, plane, flat(e - sd * 1.6, k, 4.2, 5, .025), G.lamp); }
      } else {
        for (let k = z0 + .3; k < z1; k += 3) { b.put(m.wood, post, at(e, .5, k, 0, k, (Math.random() - .5) * .09)); if (k + 3 < z1 + .5) for (const y of [.92, .5]) b.put(m.wood, rail, at(e - sd * .07, y + (Math.random() - .5) * .05, k + 1.5, HP, 0, 0)); }
        b.quad(m.grassM, sd > 0 ? [e + 3.4, -.02, z0] : [e + .3, -.02, z0], sd > 0 ? [e - .3, -.02, z0] : [e - 3.4, -.02, z0], sd > 0 ? [e - .3, -.02, z1] : [e - 3.4, -.02, z1], sd > 0 ? [e + 3.4, -.02, z1] : [e + .3, -.02, z1], 0, 0, 1, L / 4, up);
      }
    }
    // the outside of the corner: straight ahead, and the side you must not take
    { const o = W2 + (night ? .75 : .7), c = s.len, sd = s.turn > 0 ? 1 : -1; panel(o, c + o, -o, c + o, 0, -1, uo); if (sd > 0) panel(o, c - o, o, c + o, -1, 0, uo); else panel(-o, c + o, -o, c - o, 1, 0, uo);
      const rl = (x, z, turned) => { if (night) { b.put(m.concrete, rbox(.8, .24, 8, .05), at(x, .06, z, 0, turned ? HP : 0, 0, 1, 1, WIDTH / 8 + .1)); } else for (const y of [.92, .5]) for (let q = -1; q <= 1; q++) b.put(m.wood, rail, at(x + (turned ? q * 2.8 : 0), y, z + (turned ? 0 : q * 2.8), turned ? 0 : HP, 0, turned ? HP : 0)); };
      rl(0, c + W2 + .3, true); rl(sd * (W2 + .3), c, false);
      const w = s.turn > 0 ? [1, 0] : [0, 1]; b.quad(m.arrow, [1.7, 1.5, c + W2 - .1], [-1.7, 1.5, c + W2 - .1], [-1.7, 4.4, c + W2 - .1], [1.7, 4.4, c + W2 - .1], w[0], 0, w[1], 1, [0, 0, -1]); }
    return meshes(b.build(), true);
  }
  const cyl4 = cyl(.07, 4.6, 8, .05), rail = cyl(.055, 3.05, 6, .05); G.lamp = new THREE.Color('#ffb060'); m.grassM = M('#ffffff', { map: T('grass', 1), roughness: 1, envMapIntensity: .2 });

  /* ---------- sky, far ground, light ---------- */
  const skyG = new THREE.SphereGeometry(300, 40, 20, 0, Math.PI * 2, 0, Math.PI * .56), SK = {};
  { const u = skyG.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, (u.getY(i) - .085) / .915); }   // the picture wraps twice around and ends just under the horizon
  for (const [k, n] of [['farm', 'sky_day'], ['dream', 'sky_night']]) { const t = T(n, 1); t.wrapT = THREE.ClampToEdgeWrapping; SK[k] = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }); }
  const sky = new THREE.Mesh(skyG, SK.farm); sky.renderOrder = -5; sky.frustumCulled = false; scene.add(sky);
  const land = new THREE.Mesh(new THREE.PlaneGeometry(640, 640), m.grass); land.rotation.x = -HP; land.position.y = -3; scene.add(land); const nightLand = M('#0c0818', { roughness: 1 });
  const pm = new THREE.PMREMGenerator(renderer), envs = {};
  function env(k) {   // a small painted room to reflect in puddles, paint and chrome
    if (envs[k]) return envs[k]; const r = new THREE.Scene(), day = k === 'farm', ball = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: draw(256, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); (day ? [[0, '#5f9fdc'], [.45, '#e8f0f2'], [.52, '#a99a6a'], [1, '#4e3b22']] : [[0, '#0d0824'], [.4, '#4a2088'], [.5, '#c04a9a'], [.54, '#1a1028'], [1, '#08060e']]).forEach((s) => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, w, h); if (!day) for (let i = 0; i < 46; i++) { g.fillStyle = ['#ff3af0', '#22e6ff', '#ffc060', '#ff7a4a'][i % 4]; g.fillRect(Math.random() * w, h * (.3 + Math.random() * .2), 3 + Math.random() * 9, 2 + Math.random() * 6); } }) })); r.add(ball);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(day ? 1.4 : .8, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(day ? '#fff4d8' : '#ffd0ff').multiplyScalar(day ? 14 : 7) })); lamp.position.set(4, 7, 3); r.add(lamp); const t = pm.fromScene(r, .02).texture; ball.geometry.dispose(); lamp.geometry.dispose(); return envs[k] = t;
  }
  function setSky(k) { sky.material = SK[k]; land.material = k === 'farm' ? m.grass : nightLand; scene.environment = env(k); }
  function follow(x, z) { sky.position.set(x, -6, z); land.position.x = Math.round(x / 16) * 16; land.position.z = Math.round(z / 16) * 16; }

  /* ---------- cash and power-ups ---------- */
  const face = draw(256, 256, (g) => { const k = g.createRadialGradient(100, 90, 10, 128, 128, 130); k.addColorStop(0, '#fff3a0'); k.addColorStop(.5, '#ffd028'); k.addColorStop(1, '#c98a08'); g.fillStyle = k; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#9a6404'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.strokeStyle = '#fff2a8'; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 96, 0, 7); g.stroke(); g.font = `170px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8a5803'; g.fillText('$', 133, 143); g.fillStyle = '#fff0a0'; g.fillText('$', 126, 135); g.fillStyle = '#efb414'; g.fillText('$', 129, 138); });
  const gold = { metalness: .75, roughness: .3, emissive: '#a87400', emissiveIntensity: .5, envMapIntensity: 1.2 };
  const coinG = new THREE.CylinderGeometry(.34, .34, .09, 26), coinM = M('#ffffff', { map: face, ...gold });
  { const u = coinG.attributes.uv; for (let i = 0; i < 54; i++) { const a = u.getX(i) * Math.PI * 2, r = .43 + (i % 2) * .05; u.setXY(i, .5 + Math.cos(a) * r, .5 + Math.sin(a) * r); } coinG.clearGroups(); }   // the rim borrows the edge of the face, so a coin is one draw
  const powM = {}; for (const [k, c, t] of [['shield', '#00c8ff', 'GPT'], ['magnet', '#ff3b5c', 'ALGO'], ['boots', '#3fd84a', 'KICKS']]) powM[k] = M('#ffffff', { map: draw(128, 128, (g) => { g.fillStyle = c; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ffffffcc'; g.lineWidth = 8; g.strokeRect(8, 8, 112, 112); g.fillStyle = '#fff'; g.font = `${t.length > 3 ? 40 : 54}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 68); }), emissive: c, emissiveIntensity: .45, roughness: .25 });
  const powG = new THREE.BoxGeometry(.72, .72, .72);
  function pickup(kind) { const o = kind ? new THREE.Mesh(powG, powM[kind]) : new THREE.Mesh(coinG, coinM); o.castShadow = true; return o; }

  /* ---------- the runner ---------- */
  const skins = {}, locs = [];
  function runner(id, rn, jk) {
    const perci = id === 'perci', bot = id === 'chatgpt', top = perci ? jk.c : rn.top || rn.col, body = new THREE.Group(), out = { body };
    const add = (geo, mat, mtx, p = body) => { const o = new THREE.Mesh(geo, mat); o.applyMatrix4(mtx); o.castShadow = true; p.add(o); return o; }, cap = (r, l, n = 10) => new THREE.CapsuleGeometry(r, l, 5, n);
    const jacket = M(top, { map: cloth, normalMap: clothN, normalScale: N(1.1), roughness: perci ? .55 : .85, envMapIntensity: .7 }), trim = M(perci ? jk.s : '#f2efe8', { map: cloth, roughness: .8 }), pants = M(rn.legs || '#28324e', { map: cloth, normalMap: clothN, normalScale: N(1.4), roughness: 1 }), skin = skins[id] || (skins[id] = bot ? M('#dfe8ee', { metalness: .5, roughness: .25 }) : M('#74492d', { roughness: .62, envMapIntensity: .5 })), shoe = M(rn.shoe || '#f5f3ee', { map: metal, roughness: .55 }), sole = M('#26222a'), cast = M('#f6f2e8', { map: cloth, normalMap: clothN, normalScale: N(2.2), roughness: 1 });
    // chest, shoulders, waistband, collar, back stripe
    const tor = new THREE.LatheGeometry([[.0, -.4], [.27, -.4], [.31, -.33], [.315, -.1], [.36, .14], [.345, .28], [.24, .37], [.11, .4], [0, .4]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
    add(tor, jacket, at(0, 1.33, 0, 0, 0, 0, 1, 1, .68)); add(new THREE.TorusGeometry(.285, .045, 8, 22), trim, at(0, .97, 0, HP, 0, 0, 1, .7, 1)); add(new THREE.TorusGeometry(.125, .05, 8, 16), trim, at(0, 1.71, 0, HP, 0, 0)); add(new THREE.CylinderGeometry(.345, .325, .1, 20, 1, true), trim, at(0, 1.3, 0, 0, 0, 0, 1.0, 1, .69)); add(cyl(.085, .16, 10), skin, at(0, 1.76, 0));
    add(new THREE.SphereGeometry(.225, 22, 16), skin, at(0, 1.96, .01, 0, 0, 0, .95, 1.08, 1));
    const hairM = bot ? M('#00d8ff', { emissive: '#00d8ff', emissiveIntensity: .6, roughness: .3 }) : M('#1a1418', { normalMap: clothN, normalScale: N(2), roughness: .9 }); if (!bot) for (const s of [-1, 1]) add(new THREE.SphereGeometry(.05, 8, 6), skin, at(s * .215, 1.95, 0, 0, 0, 0, .5, 1, .8));
    if (bot) { add(new THREE.SphereGeometry(.24, 20, 12, 0, 7, 0, 1.25), hairM, at(0, 1.97, -.01)); add(cyl(.015, .22, 6), m.chrome, at(0, 2.28, 0)); add(new THREE.SphereGeometry(.045, 10, 8), hairM, at(0, 2.41, 0)); }
    else {
      add(new THREE.SphereGeometry(.238, 22, 14, 0, 7, 0, 1.75), hairM, at(0, 1.985, -.022, -.32, 0, 0));
      if (perci) {   // his locs stand up and fan out, purple at the tips
        const tip = M('#43258a', { roughness: .85 }), b = new Batch(), a1 = cyl(.05, .36, 7, .044), a2 = new THREE.CapsuleGeometry(.047, .05, 3, 7);
        for (let r = 0, k = 0; r < 3; r++) { const n = [4, 8, 11][r], lean = [.2, .66, 1.12][r]; for (let i = 0; i < n; i++, k++) { const an = i / n * Math.PI * 2 + r * .4, le = lean + ((k * 37) % 10 - 5) * .018, L = 1 + ((k * 53) % 10) * .025, q = new THREE.Matrix4().makeRotationY(an).multiply(new THREE.Matrix4().makeRotationX(le)); const base = at(0, 2.03, -.03).multiply(q); b.put(hairM, a1, base.clone().multiply(at(0, .29 * L, 0))); b.put(tip, a2, base.clone().multiply(at(0, .47 * L, 0))); } }
        for (const [g, mm] of b.build()) { const o = new THREE.Mesh(g, mm); o.castShadow = true; body.add(o); }
      } else for (const s of [-1, 1]) { add(new THREE.SphereGeometry(.12, 14, 10), hairM, at(s * .2, 2.13, -.05)); add(new THREE.TorusGeometry(.06, .022, 6, 12), trim, at(s * .15, 2.08, -.04, 0, 0, s * .8)); }
    }
    out.legs = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * .16, .97, 0); body.add(g); const c = perci && s < 0; add(cap(.115, .3), pants, at(0, -.16, 0, 0, 0, 0, 1, 1, 1.05), g); add(c ? cap(.125, .36) : cap(.095, .36), c ? cast : pants, at(0, -.56, 0), g); if (c) { for (const [y, cl] of [[-.44, '#ff3b5c'], [-.6, '#22a6ff']]) add(rbox(.1, .035, .02, .008), M(cl), at(0, y, -.128), g); add(rbox(.21, .15, .34, .06), cast, at(0, -.87, .06), g); add(rbox(.11, .07, .08, .03), skin, at(0, -.86, .235), g); } else { add(rbox(.19, .15, .36, .06), shoe, at(0, -.87, .06), g); add(rbox(.205, .05, .39, .02), sole, at(0, -.945, .06), g); } return g; });
    out.arms = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * .37, 1.6, 0); body.add(g); add(cap(.095, .2), jacket, at(0, -.13, 0, 0, 0, s * .06), g); add(cap(.08, .22), jacket, at(s * .015, -.4, .02, -.1, 0, 0), g); add(new THREE.TorusGeometry(.068, .024, 6, 12), trim, at(s * .015, -.55, .035, HP, 0, 0), g); add(new THREE.SphereGeometry(.078, 10, 8), skin, at(s * .015, -.63, .045), g); return g; });
    if (perci) { out.legs[0].rotation.x = -.5; const tube = M('#c9d1d8', { metalness: .95, roughness: .25, envMapIntensity: 1.3 });
      out.crutches = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * .5, 1.5, 0); body.add(g); for (const z of [-.07, .07]) add(cyl(.02, .85, 8), tube, at(0, -.44, z, z * .55, 0, 0), g); add(cyl(.024, .62, 8), tube, at(0, -1.12, 0), g); add(rbox(.1, .09, .3, .04), M('#4a3a34', { map: cloth }), at(0, .0, 0), g); add(cyl(.026, .2, 8), M('#ffd60a'), at(0, -.55, 0, HP, 0, 0), g); add(cyl(.045, .09, 10, .035), sole, at(0, -1.45, 0), g); return g; }); }
    return out;
  }
  function dropRunner(g) { g.traverse((o) => { if (o.isMesh && !Object.values(boxes).includes(o.geometry)) o.geometry.dispose(); }); }
  // get both worlds ready up front, so the switch to the dream city doesn't stutter mid-run
  function warm(camera) { env('dream'); scene.environment = env('farm'); const g = new THREE.Group(), q = new THREE.PlaneGeometry(.01, .01); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); for (const x of [...Object.values(m), ...cars, ...Object.values(powM), coinM]) g.add(new THREE.Mesh(q, x)); scene.add(g); renderer.compile(scene, camera); scene.remove(g); q.dispose(); }
  return { warm, obstacle, stretch, setSky, follow, pickup, runner, dropRunner, m, blobMat: m.blob };
}
