/* ZEV City Kit: shared 3D city for Dream City Takeover.
   Website-only (desktop browsers and phone browsers). three.js r188 from perci-moto/vendor.
   Exports: THREE, makeRenderer, makeCity, makePerson, animPerson, makeCar, Input, ThirdCam, Minimap, hud helpers. */
import * as THREE from '../../perci-moto/vendor/three.module.js';
export { THREE };
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------------- reflections: what car paint, glass and chrome mirror ----------------
   Every device gets a city-shaped environment (sky, sun, a ring of buildings with lit windows at night, street, lamps).
   On High/Ultra, a live probe re-captures the real surroundings around the camera every couple of seconds.
   Materials registered with REFL.add get that map explicitly, so they can reflect harder than the rest of the world. */
export const REFL = { mats: new Set(), tex: null, level: 1, add(m, k = 1) { if (!m || !m.isMeshStandardMaterial) return m; m.userData.reflK = k; this.mats.add(m); if (this.tex) { const was = m.envMap; m.envMap = this.tex; if (!was) m.needsUpdate = true; } m.envMapIntensity = k * this.level; return m; },
  _set(tex) { this.tex = tex; for (const m of this.mats) { const was = m.envMap; m.envMap = tex; if (!!was !== !!tex) m.needsUpdate = true; } },
  setLevel(l) { this.level = l; for (const m of this.mats) m.envMapIntensity = (m.userData.reflK || 1) * l; } };
function windowTex(night) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = night ? '#0d1016' : '#8e9aa6'; g.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 10) for (let x = 4; x < 64; x += 10) { const lit = Math.random(); g.fillStyle = night ? (lit < .45 ? '#ffd88a' : lit < .55 ? '#9fd4ff' : '#161a22') : (lit < .5 ? '#cfe3f2' : '#5b6b7a'); g.fillRect(x, y, 6, 7); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function cityEnvScene(night) {
  const es = new THREE.Scene(), n = Math.max(0, Math.min(1, night));
  const skyTop = new THREE.Color('#2f6fc4').lerp(new THREE.Color('#05070d'), n), skyHor = new THREE.Color('#dbeef8').lerp(new THREE.Color('#1a2233'), n);
  es.add(new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: skyTop }, hor: { value: skyHor }, sun: { value: new THREE.Vector3(.5, .75, .25).normalize() }, sk: { value: (1 - n) * 3.5 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, hor, sun; uniform float sk; varying vec3 vP; void main(){ float h = clamp(vP.y,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.5)); c += vec3(1.0,0.92,0.78)*pow(max(dot(vP,sun),0.0),400.0)*sk*6.0 + vec3(1.0,0.9,0.7)*pow(max(dot(vP,sun),0.0),12.0)*sk*0.15; gl_FragColor = vec4(c,1.0); }' })));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color('#3a3c40').lerp(new THREE.Color('#0b0c0f'), n) })); ground.rotation.x = -Math.PI / 2; ground.position.y = -1.2; es.add(ground);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(.4, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8c21a').multiplyScalar(1 - n * .6) })); lane.rotation.x = -Math.PI / 2; lane.position.y = -1.15; es.add(lane);
  const wt = windowTex(n > .5), bm = new THREE.MeshBasicMaterial({ map: wt, color: new THREE.Color(1, 1, 1).multiplyScalar(n > .5 ? 1.6 : 1) });
  for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2 + (k % 3) * .05, r = 26 + (k % 4) * 6, h = 10 + ((k * 37) % 30), w = 8 + (k % 3) * 3;
    const geo = new THREE.BoxGeometry(w, h, w); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 8, uv.getY(i) * h / 12);
    const b = new THREE.Mesh(geo, bm); b.position.set(Math.cos(a) * r, h / 2 - 1.2, Math.sin(a) * r); b.rotation.y = -a; es.add(b); }
  if (n > .2) { const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(6 * n) }); for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, s2 = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), lm); s2.position.set(Math.cos(a) * 12, 5, Math.sin(a) * 12); es.add(s2); } }
  // big soft "studio" panels: the long highlights you see sliding over a glossy car
  const pm2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(n > .5 ? .6 : 2.2), side: THREE.DoubleSide });
  for (const [x, y, z, w, h] of [[0, 30, 0, 40, 8], [-35, 14, 10, 4, 20], [30, 10, -25, 18, 3]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pm2); p.position.set(x, y, z); p.lookAt(0, 0, 0); es.add(p); }
  return es;
}
export function makeReflections(renderer, scene) {
  const pm = new THREE.PMREMGenerator(renderer); let rt = null, bucket = -1, liveT = 0, lastPos = new THREE.Vector3(1e9, 0, 0);
  const use = (target) => { const old = rt; rt = target; scene.environment = target.texture; REFL._set(target.texture); if (old) old.dispose(); };
  const R = {
    live: false,
    dispose() {
      rt?.dispose();
      pm.dispose();
      scene.environment = null;
      REFL._set(null);
    },
    city(night) { const b = Math.round(Math.max(0, Math.min(1, night)) * 4); if (b === bucket && !R.live) return; bucket = b; const es = cityEnvScene(b / 4); use(pm.fromScene(es, .02, .1, 200, { size: 256 })); es.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); },
    // live probe: capture the actual surroundings (hide things that would block the probe, like your own car)
    tick(dt, pos, night, hide = []) {
      if (!R.live || R.slow > 3) { R.city(night); return; }
      liveT -= dt; if (liveT > 0 && pos.distanceTo(lastPos) < 18) return; liveT = 2.2; lastPos.copy(pos);
      const vis = hide.map((o) => o && o.visible); hide.forEach((o) => { if (o) o.visible = false; });
      // cheap capture: no shadow-map re-renders, no fog, only what's within ~110 m
      const au = renderer.shadowMap.autoUpdate, fog = scene.fog; renderer.shadowMap.autoUpdate = false; scene.fog = null; const t0 = performance.now();
      try { use(pm.fromScene(scene, 0, .5, 110, { size: 128, position: pos })); } catch (e) { R.live = false; }
      renderer.shadowMap.autoUpdate = au; scene.fog = fog; R.ms = performance.now() - t0; if (R.ms > 45) R.slow = (R.slow || 0) + 1; if (R.slow > 3) R.live = false;   // too slow on this device: fall back to the city map
      hide.forEach((o, i) => { if (o) o.visible = vis[i]; }); bucket = -1;
    },
  };
  return R;
}

/* ---------------- renderer / scene ---------------- */
export function makeRenderer(canvas, { environment = true, antialias, maxPixelRatio } = {}) {
  const lowEnd = /iPhone|Android/i.test(navigator.userAgent) && Math.min(screen.width, screen.height) < 500;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: antialias ?? !lowEnd, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, maxPixelRatio ?? (lowEnd ? 1.5 : 2)));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !lowEnd; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe3f5'); scene.fog = new THREE.Fog('#cfe6f2', 120, 520);
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1400);
  const hemi = new THREE.HemisphereLight('#e8f6ff', '#8a7a62', 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff2dc', 2.4); sun.position.set(120, 180, 60); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -90; sc.right = sc.top = 90; sc.far = 500; sun.shadow.bias = -0.0004;
  scene.add(sun); scene.add(sun.target);
  // sky dome with soft gradient + sun glow
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#4f9ee0') }, hor: { value: new THREE.Color('#dff0f8') }, sunDir: { value: new THREE.Vector3(0.5, 0.75, 0.25).normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, hor, sunDir; varying vec3 vP; void main(){ float h = clamp(vP.y,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.55)); float s = max(dot(vP, sunDir),0.0); c += vec3(1.0,0.9,0.7)*pow(s,180.0)*1.2 + vec3(1.0,0.85,0.6)*pow(s,8.0)*0.18; gl_FragColor = vec4(c,1.0); }' }));
  scene.add(sky);
  // image-based lighting: a small procedural sky/ground environment so glass, paint and skin pick up real-looking reflections and soft ambient fill
  if (environment) try {
    const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ vec3 c = vP.y > 0.0 ? mix(vec3(0.82,0.9,0.95), vec3(0.28,0.5,0.85), pow(vP.y,0.5)) : mix(vec3(0.5,0.47,0.42), vec3(0.18,0.17,0.16), clamp(-vP.y*2.0,0.0,1.0)); c += vec3(2.2,1.9,1.4) * pow(max(dot(vP, normalize(vec3(0.5,0.75,0.25))),0.0), 60.0); gl_FragColor = vec4(c,1.0); }' })));
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0.03).texture; REFL._set(scene.environment); scene.environmentIntensity = 0.4; pm.dispose();
  } catch (e) { }
  function follow(x, z) { sun.position.set(x + 120, 180, z + 60); sun.target.position.set(x, 0, z); sky.position.set(x, 0, z); }
  function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 74 : 62; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  return { renderer, scene, camera, sun, follow, lowEnd };
}


/* ---------------- performance: merge static meshes ----------------
   Collapses thousands of static boxes (buildings, trims, props) into a few big meshes per area + material, so the GPU
   gets ~100 draw calls instead of ~2,500. Per-face texture repeats are baked into the UVs so the facades can share one
   texture. Anything with userData.dynamic, instanced meshes, sprites and shader materials are left alone. */
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
// plain coloured materials get their colour baked into the vertices, so every colour of the same surface type shares ONE draw call
const hasEm = (m) => m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0;
const bakeable = (m) => !m.map && !m.vertexColors && !m.transparent && !m.envMap && !m.isMeshPhysicalMaterial && !m.userData.noBake && m.color && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial);
let BAKE = false;
// per-vertex emissive colour (the stock materials only have one emissive colour per material)
function vertexEmissive(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 emis; varying vec3 vEmis;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmis = emis;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEmis;').replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vEmis;');
  };
  mat.customProgramCacheKey = () => 'vemis';
}
function matKey(m) {
  const t = m.map, bk = BAKE && bakeable(m); return [m.type, bk ? 'baked' : m.color && m.color.getHexString(), m.roughness, m.metalness, bk ? (hasEm(m) ? 'em' + (m.userData.archNight !== undefined ? 'n' + m.userData.archNight + ':' + (m.userData.archDay || 0) : m.emissiveIntensity) : '-') : (m.emissive && m.emissive.getHexString()), bk ? '-' : m.emissiveIntensity, m.transparent, m.opacity, m.side, m.depthWrite, m.alphaTest, m.vertexColors, m.flatShading, m.fog,
    t ? t.source.uuid + ':' + t.wrapS + ':' + t.wrapT : '-'].join('|');
}
function freeArr() { this.array = null; }
let recoverableStaticMeshes = false;
export function keepStaticMeshesForRecovery() { recoverableStaticMeshes = true; }

function packedPositions(geometry, positions, mesh) {
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  box.getCenter(mesh.position);
  const size = box.getSize(_v);
  // Uniform scale preserves normal directions and shadow bias.
  const half = Math.max(size.x, size.y, size.z) / 2 || 1;
  mesh.scale.setScalar(half);
  mesh.updateMatrix();
  const packed = new Int16Array(positions.length);
  const scale = 32767 / half;
  for (let i = 0; i < packed.length; i += 3) {
    packed[i] = Math.round((positions[i] - mesh.position.x) * scale);
    packed[i + 1] = Math.round((positions[i + 1] - mesh.position.y) * scale);
    packed[i + 2] = Math.round((positions[i + 2] - mesh.position.z) * scale);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(packed, 3, true));
}

function packedColor(values) {
  if (!recoverableStaticMeshes) return new THREE.BufferAttribute(values, 3);
  const packed = new Uint8Array(values.length);
  for (let i = 0; i < values.length; i++) {
    if (values[i] < 0 || values[i] > 1) return new THREE.BufferAttribute(values, 3);
    packed[i] = Math.round(values[i] * 255);
  }
  return new THREE.BufferAttribute(packed, 3, true);
}

export function mergeStatic(root, cell = 90, opts = {}) {
  root.updateMatrixWorld(true); BAKE = !!opts.bake;
  const buckets = new Map(), done = [];
  const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.dynamic || !visible(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.some((m) => !m || m.isShaderMaterial || (m.map && (m.map.rotation || m.map.matrixAutoUpdate === false)))) return;
    const geo = o.geometry, pos = geo.attributes.position; if (!pos || !geo.attributes.normal) return;
    const groups = Array.isArray(o.material) && geo.groups.length ? geo.groups : [{ start: 0, count: geo.index ? geo.index.count : pos.count, materialIndex: 0 }];
    o.getWorldPosition(_v); const ck = Math.floor(_v.x / cell) + ',' + Math.floor(_v.z / cell);
    for (const gr of groups) { const m = mats[gr.materialIndex] || mats[0]; const key = ck + '#' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '#' + matKey(m);
      let b = buckets.get(key); if (!b) buckets.set(key, (b = { m, items: [], cast: o.castShadow, recv: o.receiveShadow, n: 0, bake: BAKE && bakeable(m), em: BAKE && bakeable(m) && hasEm(m) })); b.items.push({ o, gr, c: m.color, e: m.emissive }); b.n += gr.count; }
    done.push(o);
  });
  const out = new THREE.Group(); out.name = 'merged-static';
  for (const b of buckets.values()) {
    const P = new Float32Array(b.n * 3), N = recoverableStaticMeshes ? new Int8Array(b.n * 3) : new Float32Array(b.n * 3), U = new Float32Array(b.n * 2), C = b.bake ? new Float32Array(b.n * 3) : null, E = b.em ? new Float32Array(b.n * 3) : null; let k = 0;
    const map = b.m.map; 
    for (const { o, gr, c, e } of b.items) {
      const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, idx = g.index, mw = o.matrixWorld; _nm.getNormalMatrix(mw);
      const mm = Array.isArray(o.material) ? o.material[gr.materialIndex] : o.material, t = mm.map, rx = t ? t.repeat.x : 1, ry = t ? t.repeat.y : 1, ox = t ? t.offset.x : 0, oy = t ? t.offset.y : 0;
      for (let i = gr.start; i < gr.start + gr.count; i++) { const vi = idx ? idx.getX(i) : i;
        _v.fromBufferAttribute(pos, vi).applyMatrix4(mw); P[k * 3] = _v.x; P[k * 3 + 1] = _v.y; P[k * 3 + 2] = _v.z;
        _n.fromBufferAttribute(nor, vi).applyMatrix3(_nm).normalize();
        if (recoverableStaticMeshes) {
          N[k * 3] = Math.round(_n.x * 127); N[k * 3 + 1] = Math.round(_n.y * 127); N[k * 3 + 2] = Math.round(_n.z * 127);
        } else { N[k * 3] = _n.x; N[k * 3 + 1] = _n.y; N[k * 3 + 2] = _n.z; }
        if (uv) { U[k * 2] = uv.getX(vi) * rx + ox; U[k * 2 + 1] = uv.getY(vi) * ry + oy; }
        if (C) { C[k * 3] = c.r; C[k * 3 + 1] = c.g; C[k * 3 + 2] = c.b; } if (E) { E[k * 3] = e.r; E[k * 3 + 1] = e.g; E[k * 3 + 2] = e.b; } k++; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('normal', new THREE.BufferAttribute(N, 3, recoverableStaticMeshes));
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (C) geo.setAttribute('color', packedColor(C));
    if (E) geo.setAttribute('emis', packedColor(E));
    let mat = b.m; if (C) { mat = b.m.clone(); mat.color.setRGB(1, 1, 1); mat.vertexColors = true; if (E) { mat.emissive.setRGB(1, 1, 1); vertexEmissive(mat); } }
    else if (map) { mat = b.m.clone(); const t = map.clone(); t.repeat.set(1, 1); t.offset.set(0, 0); t.needsUpdate = true; mat.map = t; }
    const mesh = new THREE.Mesh(geo, mat);
    if (recoverableStaticMeshes) packedPositions(geo, P, mesh);
    else {
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
      for (const attribute of Object.values(geo.attributes)) attribute.onUpload(freeArr);
    }
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.matrixAutoUpdate = false; out.add(mesh);
  }
  for (const o of done) o.parent && o.parent.remove(o);
  root.add(out); return { before: done.length, after: out.children.length };
}

/* ---------------- performance: graphics quality (AUTO watches the frame rate and steps down / up) ---------------- */
export class Quality {
  // levels: 3 high, 2 medium, 1 low, 0 potato
  constructor(R, opts = {}) { this.R = R; this.mode = opts.mode || 'auto'; this.level = 2; this.dpr = 1; this.acc = 0; this.n = 0; this.slow = 0; this.fast = 0; this.onChange = opts.onChange; this.fps = 60; this.apply(this.mode === 'auto' ? (opts.start ?? 2) : { high: 3, medium: 2, low: 1, potato: 0 }[this.mode]); }
  apply(level) {
    this.level = Math.max(0, Math.min(4, level)); const { renderer, scene, camera, sun } = this.R, L = this.level;
    this.maxDpr = [0.6, 0.85, 1, Math.min(devicePixelRatio, 2), Math.min(devicePixelRatio, 3)][L]; this.dpr = Math.min(this.maxDpr, Math.max(this.dpr, L >= 2 ? 1 : 0.6)); renderer.setPixelRatio(this.dpr);
    const sh = L >= 2; if (renderer.shadowMap.enabled !== sh) { renderer.shadowMap.enabled = sh; scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => (m.needsUpdate = true)); }); }
    renderer.shadowMap.type = L >= 3 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; const ms = L >= 4 ? 4096 : L >= 3 ? 2048 : 1024; if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    { const sc = sun.shadow.camera, ext = [40, 45, 55, 72, 90][L]; if (sc.right !== ext) { sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.updateProjectionMatrix(); } }   // tighter shadow box = fewer shadow draws + sharper shadows
    const far = [220, 300, 420, 560, 720][L] * (this.farMul || 1); scene.fog.near = far * 0.35; scene.fog.far = far; camera.far = far + 40; camera.updateProjectionMatrix();
    this.viewDist = [70, 95, 130, 170, 220][L] * Math.min(1.4, this.farMul || 1); if (this.onChange) this.onChange(this);
  }
  set(mode) { this.mode = mode; this.slow = this.fast = 0; if (mode !== 'auto') this.apply({ ultra: 4, high: 3, medium: 2, low: 1, potato: 0 }[mode]); }
  get label() { return this.mode === 'auto' ? `AUTO (${['POTATO', 'LOW', 'MEDIUM', 'HIGH', 'ULTRA'][this.level]})` : this.mode.toUpperCase(); }
  // call every frame with the real frame time (seconds, unclamped)
  tick(rawDt) {
    if (!(rawDt > 0) || rawDt > 0.5) return; this.acc += rawDt; this.n++; if (this.acc < 1.5) return;
    const fps = this.n / this.acc; this.fps = fps; this.acc = 0; this.n = 0; if (this.mode !== 'auto' && fps > 30) return;
    const R = this.R.renderer;
    if (fps < 52) { this.slow++; this.fast = 0;
      if (this.dpr > 0.62) { this.dpr = Math.max(0.6, this.dpr - 0.15); R.setPixelRatio(this.dpr); }
      else if (this.slow >= 2 && this.level > 0 && this.mode === 'auto') { this.slow = 0; this.apply(this.level - 1); } }
    else if (fps > 57) { this.fast++; this.slow = 0; if (this.fast >= 3 && this.dpr < this.maxDpr) { this.fast = 0; this.dpr = Math.min(this.maxDpr, this.dpr + 0.1); R.setPixelRatio(this.dpr); } }
    else { this.slow = 0; this.fast = 0; }
  }
}

/* ---------------- textures ---------------- */
function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
export function textTex(text, w, h, bg, fg, font) { return canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = font || `900 ${h * 0.62}px Impact, Anton, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); }); }
const TEX = {};
function facadeTex(wall, glass, frame, detailed = false) {
  const k = wall + glass + detailed; if (TEX[k]) return TEX[k];
  return (TEX[k] = canvasTex(256, 256, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, 256, 256);
    if (detailed) {
      g.fillStyle = 'rgba(31,26,23,.23)';
      for (let y = 0; y < 256; y += 8) {
        g.fillRect(0, y, 256, 1);
        for (let x = (y % 16 ? 8 : 0); x < 256; x += 16) g.fillRect(x, y, 1, 8);
      }
    }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const gx = 14 + x * 62, gy = 16 + y * 62; g.fillStyle = frame; g.fillRect(gx - 3, gy - 3, 46, 40);
      const gr = g.createLinearGradient(gx, gy, gx + 40, gy + 34); gr.addColorStop(0, glass); gr.addColorStop(0.55, '#e9f6ff'); gr.addColorStop(1, glass); g.fillStyle = gr; g.fillRect(gx, gy, 40, 34);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(gx, gy + 17, 40, 2);
      if (detailed) {
        g.fillStyle = '#444e52';
        g.fillRect(gx + 19, gy, 2, 34);
        g.fillRect(gx - 4, gy + 34, 48, 4);
        g.fillStyle = 'rgba(34,45,54,.28)';
        if ((x * 3 + y) % 4 === 2) for (let i = 2; i < 30; i += 4) g.fillRect(gx, gy + i, 40, 2);
      }
    }
  }));
}
const pavers = () => TEX.pav || (TEX.pav = canvasTex(256, 256, (g) => { g.fillStyle = '#b9ada0'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const o = y % 2 ? 16 : 0; const v = 165 + ((x * 7 + y * 13) % 5) * 9; g.fillStyle = `rgb(${v},${v - 10},${v - 22})`; g.fillRect(x * 32 + o + 1, y * 32 + 1, 30, 30); } }, [1, 1]));
const asphalt = () => TEX.asp || (TEX.asp = canvasTex(256, 256, (g) => { g.fillStyle = '#4b4d52'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 60 + Math.random() * 50; g.fillStyle = `rgba(${v},${v},${v + 4},.5)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } }, [1, 1]));
const sand = () => TEX.sand || (TEX.sand = canvasTex(128, 128, (g) => { g.fillStyle = '#e9d6a8'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(160,130,80,${Math.random() * 0.25})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); } }, [1, 1]));

/* ---------------- city ---------------- */
// Grid city: N x N blocks. Roads between blocks. West edge = beach + ocean boardwalk (like a coastal promenade).
export function makeCity(scene, opts = {}) {
  const N = opts.blocks || 6, B = opts.block || 64, RW = opts.road || 16, R = rng(opts.seed || 7);
  const SIZE = N * B + (N + 1) * RW, H0 = -SIZE / 2;
  const city = { N, B, RW, SIZE, solids: [], spots: [], lots: [], roadsX: [], roadsZ: [], props: [], group: new THREE.Group(), named: [] };
  const MW = !!opts.midwest, east = opts.eastExtension, eastEdge = H0 + SIZE;
  const lampBulb = new THREE.MeshStandardMaterial({ color: '#fff7df', emissive: '#ffe7a8', emissiveIntensity: 0.4 });
  const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,204,128,1)'); gr.addColorStop(0.3, 'rgba(255,184,100,.6)'); gr.addColorStop(0.65, 'rgba(240,160,80,.22)'); gr.addColorStop(1, 'rgba(230,150,70,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const lampPool = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }); lampPool.userData.lampPool = true;
  // each lamp's pool of light follows the ground: flat on the road, up the curb and across the sidewalk
  const POOL = 18, PSEG = opts.lampSegments ?? 18;
  function poolGeoAt(x, z) { const g = new THREE.PlaneGeometry(POOL, POOL, PSEG, PSEG); g.rotateX(-Math.PI / 2); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const wx = x + P.getX(i), wz = z + P.getZ(i); let road = false; for (let k = 0; k <= N; k++) { const c = H0 + k * (B + RW) + RW / 2; if (Math.abs(wx - c) < RW / 2 || Math.abs(wz - c) < RW / 2) { road = true; break; } } P.setY(i, (road ? 0.035 : 0.285) - 0.32); }
    return g; }
  // night level for every pool, including the copies the static merger makes
  let poolMats = null; city.setLampLevel = (k) => { if (!poolMats) { poolMats = new Set([lampPool]); scene.traverse((o) => { if (o.material?.userData?.lampPool) poolMats.add(o.material); }); } for (const m of poolMats) { m.opacity = k; m.visible = k > .015; } };
  city.refreshLamps = () => { poolMats = null; };
  lampBulb.userData.noBake = true; city.lampBulb = lampBulb; city.lampPool = lampPool;
  scene.add(city.group);
  const roadC = (i) => H0 + i * (B + RW) + RW / 2;           // centre line of road i (0..N)
  const blockLo = (i) => H0 + RW + i * (B + RW);
  for (let i = 0; i <= N; i++) { city.roadsX.push(roadC(i)); city.roadsZ.push(roadC(i)); }
  city.roadC = roadC; city.blockLo = blockLo;
  // ground: asphalt everywhere, sidewalks raised per block
  const roadSurface = opts.roadSurface ? opts.roadSurface() : { map: asphalt(), roughness: .95 };
  const g = new THREE.Mesh(new THREE.PlaneGeometry(SIZE + 400, SIZE + 400), new THREE.MeshStandardMaterial(roadSurface));
  city.roadMaterial = g.material;
  if (roadSurface.bumpMap) {
    roadSurface.bumpMap.repeat.set((SIZE + 400) / 8, (SIZE + 400) / 8);
  }
  g.userData.dynamic = !!(roadSurface.bumpMap || opts.liveRoadMaterial); // Retain the live weather material.
  g.material.map.repeat.set((SIZE + 400) / 8, (SIZE + 400) / 8); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; city.group.add(g);
  // lane markings
  const lineMat = new THREE.MeshBasicMaterial({ color: '#f2d45a' }), whiteMat = new THREE.MeshBasicMaterial({ color: '#eeeeee' });
  const dash = new THREE.PlaneGeometry(0.35, 3); const dashes = [];
  for (let i = 0; i <= N; i++) for (let s = H0; s < H0 + SIZE; s += 7) { dashes.push([roadC(i), s, 0]); dashes.push([s, roadC(i), Math.PI / 2]); }
  const dm = new THREE.InstancedMesh(dash, lineMat, dashes.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  dashes.forEach((d, k) => { e.set(-Math.PI / 2, 0, d[2]); q.setFromEuler(e); m4.compose(new THREE.Vector3(d[0], 0.02, d[1]), q, new THREE.Vector3(1, 1, 1)); dm.setMatrixAt(k, m4); }); city.group.add(dm);
  // crosswalks
  const cw = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (let s = -6; s <= 6; s += 1.6) { cw.push([roadC(i) + s, roadC(j) - RW / 2 - 1.4, 0]); cw.push([roadC(i) - RW / 2 - 1.4, roadC(j) + s, Math.PI / 2]); }
  const cwm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 2.4), whiteMat, cw.length); cw.forEach((d, k) => { e.set(-Math.PI / 2, 0, d[2]); q.setFromEuler(e); m4.compose(new THREE.Vector3(d[0], 0.021, d[1]), q, new THREE.Vector3(1, 1, 1)); cwm.setMatrixAt(k, m4); }); city.group.add(cwm);
  const sideMat = new THREE.MeshStandardMaterial({ map: pavers(), roughness: 0.9 });
  const palette = opts.palette || [['#f48fb1', '#6fc3e8', '#ffffff'], ['#7fd6c8', '#5aa9d6', '#f4f4f4'], ['#f6c27a', '#6ab0de', '#ffffff'], ['#b39ddb', '#7cc4ec', '#fafafa'], ['#ef7d7d', '#8bd0f0', '#ffffff'], ['#f3efe6', '#5f9fd0', '#d9d2c4'], ['#4f8fd6', '#a7dbf7', '#ffffff']];
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  function solid(x0, z0, x1, z1, h, tag) { const s = { x0, z0, x1, z1, h, tag }; city.solids.push(s); return s; }
  function building(cx, cz, w, d, h, pal) {
    if (opts.building) return opts.building(cx, cz, w, d, h, pal, { city, solid, R });
    const [wall, glass, frame] = pal; const t = facadeTex(wall, glass, frame, opts.detailedFacades);
    const mk = (rx, ry) => { const tt = t.clone(); tt.needsUpdate = true; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: tt, roughness: 0.55, metalness: 0.05 }); };
    const top = new THREE.MeshStandardMaterial({ color: '#d8d2c8', roughness: 0.9 });
    const mats = [mk(d / 12, h / 12), mk(d / 12, h / 12), top, top, mk(w / 12, h / 12), mk(w / 12, h / 12)];
    const m = new THREE.Mesh(boxGeo, mats); m.scale.set(w, h, d); m.position.set(cx, h / 2, cz); m.castShadow = m.receiveShadow = true; city.group.add(m);
    // roof trim + rooftop units
    const trim = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: frame, roughness: 0.6 })); trim.scale.set(w + 0.6, 0.8, d + 0.6); trim.position.set(cx, h + 0.4, cz); city.group.add(trim);
    if (R() < 0.7) { const u = new THREE.Mesh(boxGeo, top); u.scale.set(3, 2, 3); u.position.set(cx + (R() - 0.5) * w * 0.5, h + 1.8, cz + (R() - 0.5) * d * 0.5); u.castShadow = true; city.group.add(u); }
    // ground-floor awning
    if (R() < 0.6) { const a = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: ['#e74c3c', '#2a9d8f', '#f4a261', '#264653'][Math.floor(R() * 4)] })); a.scale.set(w * 0.8, 0.25, 2.2); a.position.set(cx, 3.6, cz + d / 2 + 1.1); a.rotation.x = 0.18; city.group.add(a); }
    solid(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, h, 'bldg');
    return m;
  }
  city.building = building; city.palm = palm; city.lamp = lamp; city.bench = bench; city.solid = solid;
  const beachCols = opts.beach !== false ? 1 : 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = blockLo(i), z0 = blockLo(j), cx = x0 + B / 2, cz = z0 + B / 2;
    const side = new THREE.Mesh(boxGeo, sideMat.clone()); side.material.map = pavers().clone(); side.material.map.needsUpdate = true; side.material.map.wrapS = side.material.map.wrapT = THREE.RepeatWrapping; side.material.map.repeat.set(B / 8, B / 8);
    side.scale.set(B, 0.25, B); side.position.set(cx, 0.125, cz); side.receiveShadow = true; city.group.add(side);
    city.lots.push({ i, j, x0, z0, x1: x0 + B, z1: z0 + B, cx, cz });
    if (i < beachCols) { beachBlock(x0, z0); continue; }
    for (const t of [B / 3, 2 * B / 3]) for (const [lx, lz] of [[x0 + t, z0 + 1.5], [x0 + t, z0 + B - 1.5], [x0 + 1.5, z0 + t], [x0 + B - 1.5, z0 + t]]) lamp(lx, lz);
    const special = opts.special && opts.special(i, j, x0, z0, B, city);
    if (special) continue;
    // 2x2 buildings with a plaza gap
    const pad = 6, half = (B - pad * 3) / 2;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      if (R() < 0.18) { plaza(x0 + pad + a * (half + pad), z0 + pad + b * (half + pad), half); continue; }
      const w = half * (0.8 + R() * 0.2), d = half * (0.8 + R() * 0.2), h = 10 + Math.floor(R() * 6) * (R() < 0.3 ? 9 : 5);
      building(x0 + pad + a * (half + pad) + half / 2, z0 + pad + b * (half + pad) + half / 2, w, d, h, palette[Math.floor(R() * palette.length)]);
    }
    // lamps at corners
    for (const [lx, lz] of [[x0 + 1.5, z0 + 1.5], [x0 + B - 1.5, z0 + 1.5], [x0 + 1.5, z0 + B - 1.5], [x0 + B - 1.5, z0 + B - 1.5]]) lamp(lx, lz);
  }
  function plaza(x, z, s) { for (let k = 0; k < 3; k++) palm(x + s * (0.2 + R() * 0.6), z + s * (0.2 + R() * 0.6)); bench(x + s / 2, z + s / 2, R() * Math.PI); city.spots.push({ x: x + s / 2, z: z + s / 2, kind: 'plaza' }); }
  function beachBlock(x0, z0) {
    if (MW) {   // town green on the west edge instead of a beach
      const gm = new THREE.MeshStandardMaterial({ color: '#5d9a43', roughness: 1 }); const gr = new THREE.Mesh(boxGeo, gm); gr.scale.set(B * 0.82, 0.3, B * 0.94); gr.position.set(x0 + B * 0.45, 0.15, z0 + B / 2); gr.receiveShadow = true; city.group.add(gr);
      for (let k = 0; k < 9; k++) palm(x0 + 6 + R() * (B - 14), z0 + 6 + R() * (B - 12));
      bench(x0 + B * 0.5, z0 + B * 0.3, Math.PI / 2); bench(x0 + B * 0.5, z0 + B * 0.7, Math.PI / 2);
      city.spots.push({ x: x0 + B * 0.75, z: z0 + B / 2, kind: 'boardwalk' }); return;
    }
    const s = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ map: sand(), roughness: 1 })); s.material.map = sand().clone(); s.material.map.needsUpdate = true; s.material.map.wrapS = s.material.map.wrapT = THREE.RepeatWrapping; s.material.map.repeat.set(6, 6);
    s.scale.set(B * 0.55, 0.3, B); s.position.set(x0 + B * 0.275, 0.15, z0 + B / 2); s.receiveShadow = true; city.group.add(s);
    for (let k = 0; k < 4; k++) { palm(x0 + B * 0.7 + R() * B * 0.25, z0 + 6 + R() * (B - 12)); }
    bench(x0 + B * 0.62, z0 + B * 0.3, Math.PI / 2); bench(x0 + B * 0.62, z0 + B * 0.7, Math.PI / 2);
    for (let z = z0 + 2; z < z0 + B; z += 4) lowWall(x0 + B * 0.56, z);
    city.spots.push({ x: x0 + B * 0.75, z: z0 + B / 2, kind: 'boardwalk' });
  }
  if (!MW) {
  // ocean beyond the west edge
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, SIZE + 900), new THREE.MeshStandardMaterial({ color: '#2f8fc4', roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.94 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(H0 - 450 + RW, 0.05, 0); city.group.add(sea); city.sea = sea;
  solid(H0 - 900, H0 - 900, H0 + RW * 0.4, H0 + SIZE + 900, 2, 'sea');
  // distant bridge silhouette for skyline depth
  const brMat = new THREE.MeshStandardMaterial({ color: '#b8463a', roughness: 0.7 });
  for (const tz of [-140, 140]) { const tw = new THREE.Mesh(boxGeo, brMat); tw.scale.set(6, 90, 10); tw.position.set(H0 - 260, 45, tz); city.group.add(tw); }
  const deck = new THREE.Mesh(boxGeo, brMat); deck.scale.set(8, 3, 520); deck.position.set(H0 - 260, 22, 0); city.group.add(deck);
  } else cornBorder();
  // world edge walls (invisible)
  solid(H0 - 20, H0 - 20, eastEdge + 20, H0, 9, 'edge');
  solid(H0 - 20, eastEdge, eastEdge + 20, eastEdge + 20, 9, 'edge');
  if (east) {
    solid(eastEdge, H0 - 20, eastEdge + 20, east.gateZ - east.gateHalf, 9, 'edge');
    solid(eastEdge, east.gateZ + east.gateHalf, eastEdge + 20, eastEdge + 20, 9, 'edge');
    solid(eastEdge + 20, east.z0 - 20, east.x1 + 20, east.z0, 9, 'edge');
    solid(eastEdge + 20, east.z1, east.x1 + 20, east.z1 + 20, 9, 'edge');
    solid(east.x1, east.z0, east.x1 + 20, east.z1, 9, 'edge');
  } else solid(eastEdge, H0 - 20, eastEdge + 20, eastEdge + 20, 9, 'edge');
  function cornBorder() {
    // farmland all the way round the city: dirt ground, thousands of corn rows (instanced), a fence line, barns and silos
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const cx = cv.getContext('2d'); cx.fillStyle = '#2f5a1e'; cx.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 90; k++) { cx.strokeStyle = ['#4f8a2c', '#6aa83a', '#3c6f24', '#86b84a'][k % 4]; cx.lineWidth = 2 + (k % 3); const x0 = Math.random() * 128; cx.beginPath(); cx.moveTo(x0, 128); cx.quadraticCurveTo(x0 + (Math.random() - 0.5) * 30, 70, x0 + (Math.random() - 0.5) * 40, Math.random() * 40); cx.stroke(); }
    for (let k = 0; k < 14; k++) { cx.fillStyle = '#d8c25a'; cx.fillRect(Math.random() * 124, Math.random() * 14, 3, 10); }
    const ct = new THREE.CanvasTexture(cv); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(6, 1); ct.colorSpace = THREE.SRGBColorSpace;
    const dirt = new THREE.MeshStandardMaterial({ color: '#6b5236', roughness: 1 }), cornM = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.9 });
    const lo = H0, hi = H0 + SIZE, W = 170, FAR = 900, GAP = 16;
    const slab = (x0, z0, x1, z1) => { const m = new THREE.Mesh(boxGeo, dirt); m.scale.set(x1 - x0, 0.1, z1 - z0); m.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); m.receiveShadow = true; city.group.add(m); };
    slab(lo - FAR, lo - FAR, hi + FAR, lo); slab(lo - FAR, hi, hi + FAR, hi + FAR); slab(lo - FAR, lo, lo, hi); slab(hi, lo, hi + FAR, hi);
    const rows = [], LEN = 26;
    const strip = (alongX, a0, a1, b0, b1, clearEast = false) => { for (let b = b0; b < b1; b += 2.4) for (let a = a0; a < a1; a += LEN) {
      if (clearEast && east && b < east.x1 + 1 && a < east.z1 && a + LEN > east.z0) continue;
      rows.push([alongX ? a + LEN / 2 : b, alongX ? b : a + LEN / 2, alongX]);
    } };
    strip(true, lo - W, hi + W, lo - W, lo - GAP); strip(true, lo - W, hi + W, hi + GAP, hi + W); strip(false, lo, hi, lo - W, lo - GAP); strip(false, lo, hi, hi + GAP, hi + W, true);
    const cm = new THREE.InstancedMesh(boxGeo, cornM, rows.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ax = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
    rows.forEach((r, k) => { const h = 2.3 + R() * 0.7; q.setFromAxisAngle(ax, r[2] ? 0 : Math.PI / 2); v.set(r[0] + (R() - 0.5) * 0.3, h / 2, r[1]); sc.set(LEN, h, 1.5); if (!r[2]) sc.set(LEN, h, 1.5); m4.compose(v, q, sc); cm.setMatrixAt(k, m4); });
    cm.frustumCulled = false; cm.castShadow = false; cm.receiveShadow = true; city.group.add(cm);
    // wood rail fence just outside the road edge
    const wood = new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 1 });
    const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), r = new THREE.Mesh(boxGeo, wood); r.scale.set(Math.abs(x1 - x0) || 0.12, 0.1, Math.abs(z1 - z0) || 0.12); r.position.set((x0 + x1) / 2, 1.0, (z0 + z1) / 2); city.group.add(r); const r2 = r.clone(); r2.position.y = 0.6; city.group.add(r2); for (let t = 0; t <= L; t += 8) { const p = new THREE.Mesh(boxGeo, wood); p.scale.set(0.16, 1.3, 0.16); p.position.set(x0 + (x1 - x0) * t / L, 0.65, z0 + (z1 - z0) * t / L); city.group.add(p); } };
    const o = 6; fence(lo - o, lo - o, hi + o, lo - o); fence(lo - o, hi + o, hi + o, hi + o); fence(lo - o, lo - o, lo - o, hi + o);
    if (east) {
      fence(hi + o, lo - o, hi + o, east.gateZ - east.gateHalf);
      fence(hi + o, east.gateZ + east.gateHalf, hi + o, hi + o);
    } else fence(hi + o, lo - o, hi + o, hi + o);
    // farmsteads: red barn + silo, scattered in the fields
    const barn = (x, z, ry) => { const g = new THREE.Group(); const body = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: '#a8321f', roughness: 0.9 })); body.scale.set(14, 8, 20); body.position.y = 4; g.add(body); const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 9.2, 5, 4, 1), new THREE.MeshStandardMaterial({ color: '#7d8187', roughness: 0.7 })); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 1.45); roof.position.y = 10; g.add(roof); const door = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: '#f1ece0' })); door.scale.set(5, 5.5, 0.2); door.position.set(0, 2.8, 10.05); g.add(door); const silo = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 17, 14), new THREE.MeshStandardMaterial({ color: '#c9ccd1', metalness: 0.4, roughness: 0.5 })); silo.position.set(11, 8.5, -4); g.add(silo); const cap = new THREE.Mesh(new THREE.SphereGeometry(3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9aa0a8' })); cap.position.set(11, 17, -4); g.add(cap); g.position.set(x, 0.1, z); g.rotation.y = ry; city.group.add(g); };
    barn(lo - 100, lo + SIZE * 0.3, Math.PI / 2); barn(east ? east.x1 + 30 : hi + 110, lo + SIZE * 0.7, -Math.PI / 2); barn(lo + SIZE * 0.55, lo - 110, 0); barn(lo + SIZE * 0.2, hi + 110, Math.PI);
  }
  function palm(x, z) {
    if (MW) {   // Midwest shade tree: oak / maple with a rounded crown of leaf clumps
      const grp = new THREE.Group(), hgt = 3.4 + R() * 1.8, lean = (R() - 0.5) * 0.1;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, hgt, 9), new THREE.MeshStandardMaterial({ color: '#5a4430', roughness: 1 })); trunk.position.y = hgt / 2; trunk.rotation.z = lean; trunk.castShadow = true; grp.add(trunk);
      const cols = R() < 0.25 ? ['#9a8a2a', '#b8962e', '#a07a22'] : ['#3d7a30', '#4f9440', '#2f6a2a'];
      for (let k = 0; k < 6; k++) { const rr = 2.0 + R() * 1.3, l = new THREE.Mesh(new THREE.IcosahedronGeometry(rr, 1), new THREE.MeshStandardMaterial({ color: cols[k % 3], roughness: 0.9, flatShading: true })); l.position.set((R() - 0.5) * 3.4, hgt + 1.4 + R() * 2.2, (R() - 0.5) * 3.4); l.castShadow = true; grp.add(l); }
      grp.position.set(x, 0.25, z); city.group.add(grp); solid(x - 0.5, z - 0.5, x + 0.5, z + 0.5, hgt + 4, 'tree'); return;
    }
    const grp = new THREE.Group(); const hgt = 7 + R() * 4, lean = (R() - 0.5) * 0.3;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, hgt, 8), new THREE.MeshStandardMaterial({ color: '#8b6b4a', roughness: 1 })); trunk.position.y = hgt / 2; trunk.rotation.z = lean; trunk.castShadow = true; grp.add(trunk);
    const fm = new THREE.MeshStandardMaterial({ color: R() < 0.5 ? '#c9c43a' : '#5fae3c', roughness: 0.8, side: THREE.DoubleSide });
    for (let k = 0; k < 7; k++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.4), fm); f.geometry.translate(0, 2.1, 0); f.position.set(-Math.sin(lean) * hgt, hgt, 0); f.rotation.set(1.05 + R() * 0.3, k * Math.PI * 2 / 7, 0, 'YXZ'); f.castShadow = true; grp.add(f); }
    grp.position.set(x, 0.25, z); city.group.add(grp); solid(x - 0.45, z - 0.45, x + 0.45, z + 0.45, hgt, 'tree');
  }
  function lamp(x, z) {
    const m = new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 0.6, roughness: 0.4 });
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6, 8), m); p.position.set(x, 3.2, z); p.castShadow = true; city.group.add(p);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), lampBulb); b.position.set(x + s * 0.6, 6.1, z); city.group.add(b); }
    const pool = new THREE.Mesh(poolGeoAt(x, z), lampPool); pool.position.set(x, 0.32, z); pool.renderOrder = 2; city.group.add(pool);
    const arm = new THREE.Mesh(boxGeo, m); arm.scale.set(1.4, 0.08, 0.08); arm.position.set(x, 6.0, z); city.group.add(arm);
    solid(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 6, 'pole');
  }
  function bench(x, z, r) { const m = new THREE.MeshStandardMaterial({ color: '#7a5636', roughness: 0.9 }); const b = new THREE.Mesh(boxGeo, m); b.scale.set(2.6, 0.18, 0.7); b.position.set(x, 0.75, z); b.rotation.y = r; b.castShadow = true; city.group.add(b); const bk = b.clone(); bk.scale.set(2.6, 0.7, 0.12); bk.position.set(x - Math.sin(r) * 0.3, 1.1, z - Math.cos(r) * 0.3); city.group.add(bk); }
  function lowWall(x, z) { const w = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: '#e8e2d6', roughness: 0.9 })); w.scale.set(1.2, 1, 3.8); w.position.set(x, 0.75, z); w.castShadow = w.receiveShadow = true; city.group.add(w); solid(x - 0.6, z - 1.9, x + 0.6, z + 1.9, 1.25, 'wall'); }
  // collision: push a circle (x,z,r) out of solids taller than footY+0.6
  city.collide = (p, r, footY = 0) => {
    for (const s of city.solids) {
      if (s.disabled || s.h <= footY + 0.6 || (s.minY !== undefined && s.minY > footY + 1.68) ||
          p.x + r <= s.x0 || p.x - r >= s.x1 || p.z + r <= s.z0 || p.z - r >= s.z1) continue;
      const nx = clamp(p.x, s.x0, s.x1), nz = clamp(p.z, s.z0, s.z1), dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else { const l = p.x - s.x0, rr = s.x1 - p.x, t = p.z - s.z0, b = s.z1 - p.z, m = Math.min(l, rr, t, b); if (m === l) p.x = s.x0 - r; else if (m === rr) p.x = s.x1 + r; else if (m === t) p.z = s.z0 - r; else p.z = s.z1 + r; }
        p.hit = s;
      }
    }
    return p;
  };
  city.groundAt = (x, z) => { for (const s of city.solids) if (s.tag === 'wall' && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.h; const inRoad = city.roadsX.some((c) => Math.abs(x - c) < RW / 2) || city.roadsZ.some((c) => Math.abs(z - c) < RW / 2); return inRoad ? 0 : 0.25; };
  // line of sight test for blasters (2D segment vs buildings)
  city.blocked = (ax, az, bx, bz, y = 1.4) => {
    const minX = Math.min(ax, bx), maxX = Math.max(ax, bx), minZ = Math.min(az, bz), maxZ = Math.max(az, bz);
    for (const s of city.solids) { if (s.x0 > maxX || s.x1 < minX || s.z0 > maxZ || s.z1 < minZ ||
      s.disabled || s.h < y || (s.minY !== undefined && s.minY > y) || s.tag === 'edge' || s.tag === 'sea') continue; let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
      for (const [p, dd, lo, hi] of [[ax, dx, s.x0, s.x1], [az, dz, s.z0, s.z1]]) { if (Math.abs(dd) < 1e-9) { if (p < lo || p > hi) { t0 = 2; break; } } else { let a = (lo - p) / dd, b = (hi - p) / dd; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) break; } }
      if (t0 <= t1 && t0 <= 1) return true; }
    return false;
  };
  city.randomRoadPoint = (r = Math.random) => { const i = Math.floor(r() * (N + 1)), s = H0 + RW + r() * (SIZE - RW * 2); return r() < 0.5 ? { x: roadC(i), z: s } : { x: s, z: roadC(i) }; };
  city.randomSidewalk = (r = Math.random) => { const L = city.lots[Math.floor(r() * city.lots.length)]; const e = Math.floor(r() * 4), t = r(); const pts = [[L.x0 + 2, L.z0 + t * (L.z1 - L.z0)], [L.x1 - 2, L.z0 + t * (L.z1 - L.z0)], [L.x0 + t * (L.x1 - L.x0), L.z0 + 2], [L.x0 + t * (L.x1 - L.x0), L.z1 - 2]][e]; return { x: pts[0], z: pts[1] }; };
  return city;
}

/* ---------------- people (capsule rig, stylised realistic) ---------------- */
const SKIN = ['#3b2414', '#5a3620', '#8a5a3a', '#c68a5e', '#e8b894', '#f3d2b4'];
export const LOOK0 = { skin: 1, hair: 'twists', hairCol: '#1d1410', hl: '#9b59ff', top: 'tank', topCol: '#1b1b1f', topCol2: '#e23a5a', pants: '#2b3445', shoes: '#f4f4f4', cap: true, capCol: '#121212' };
// materials are shared between everyone who wears the same colour (fewer shader switches, less memory)
const MATS = new Map();
function smat(c, r = 0.75, m = 0, fab = null) { const k = `${c}|${r}|${m}|${fab}`; let M = MATS.get(k); if (M) return M;
  M = fab === 'skin' ? new THREE.MeshPhysicalMaterial({ color: c, roughness: Math.max(.45, r - .05), metalness: 0, sheen: .55, sheenRoughness: .5, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#ff9f86'), .55) }) : new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); if (fab) { const t = fabricTex(fab); M.map = t.map; M.bumpMap = t.bump; M.bumpScale = fab === 'denim' ? 1.4 : 0.9; } MATS.set(k, M); return M; }
// procedural cloth: 'denim' twill for pants, 'knit' cotton for tops, 'skin' soft pores
const FAB = {};
function fabricTex(kind) { if (FAB[kind]) return FAB[kind]; const S = 128, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const cm = mk(), cb = mk(), g = cm.getContext('2d'), b = cb.getContext('2d'); g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, S, S); b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);
  let seed = kind.length * 977; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (kind === 'denim') { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const tw = ((x + y) % 4) < 2; const n = rnd() * 22; const v = (tw ? 236 : 206) - n | 0; g.fillStyle = `rgb(${v},${v},${v + 6})`; g.fillRect(x, y, 1, 1); b.fillStyle = tw ? '#9a9a9a' : '#5e5e5e'; b.fillRect(x, y, 1, 1); } }
  else if (kind === 'knit') { for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) { const v = 228 + (rnd() * 22 | 0); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2); b.fillStyle = (x + (y >> 1)) % 4 < 2 ? '#959595' : '#6a6a6a'; b.fillRect(x, y, 2, 2); } }
  else { for (let k = 0; k < 900; k++) { const v = 230 + (rnd() * 25 | 0); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); b.fillStyle = rnd() < .5 ? '#747474' : '#8a8a8a'; b.fillRect(rnd() * S, rnd() * S, 1, 1); } }
  const wrap = (c) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(kind === 'skin' ? 1 : 3, kind === 'skin' ? 1 : 3); t.anisotropy = 4; return t; };
  const map = wrap(cm); map.colorSpace = THREE.SRGBColorSpace; return (FAB[kind] = { map, bump: wrap(cb) }); }
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
// painted face (eyes with a glint, brows, small mouth) on a patch of the head sphere
const FACE_GEO = new THREE.SphereGeometry(0.1622, 24, 16, Math.PI / 2 - 0.7, 1.4, 0.9, 1.3); FACE_GEO.userData.shared = true;
const FACES = new Map();
function faceMat(eye = '#3a2010', fem = false, skinHex = '#5a3620') { const k = eye + fem + skinHex; if (FACES.has(k)) return FACES.get(k);
  const W = 256, H = 192, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.lineCap = 'round';
  const dark = new THREE.Color(skinHex).getHSL({}).l < 0.3, ink = '#120c0a';
  for (const s of [-1, 1]) { const x = W / 2 + s * 44, y = 92;
    g.strokeStyle = ink; g.lineWidth = fem ? 6 : 9; g.beginPath(); g.moveTo(x - s * 20, y - 30); g.quadraticCurveTo(x, y - (fem ? 42 : 38), x + s * 22, y - 32); g.stroke();
    g.fillStyle = '#f6f2ea'; g.beginPath(); g.ellipse(x, y, 21, 18, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = eye; g.beginPath(); g.ellipse(x, y + 1, 14, 16, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, y + 1, 8, 9.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 5, y - 5, 4.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ink; g.lineWidth = fem ? 4 : 3; g.beginPath(); g.ellipse(x, y, 21, 18, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    if (fem) { g.lineWidth = 3; g.beginPath(); g.moveTo(x + s * 19, y - 7); g.lineTo(x + s * 28, y - 15); g.stroke(); } }
  g.strokeStyle = dark ? 'rgba(0,0,0,.35)' : 'rgba(90,40,30,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2 - 5, 128); g.quadraticCurveTo(W / 2, 135, W / 2 + 6, 128); g.stroke();
  if (fem) { g.fillStyle = '#a3384c'; g.beginPath(); g.ellipse(W / 2, 160, 18, 7, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#5a1a26'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 - 17, 160); g.lineTo(W / 2 + 17, 160); g.stroke(); }
  else { g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2 - 18, 162); g.quadraticCurveTo(W / 2, 155, W / 2 + 18, 162); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const M = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); FACES.set(k, M); return M; }
// original beanie badge (a little star)
let BADGE = null;
function badgeTex() { if (BADGE) return BADGE; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#f4f6fa'; g.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 13 : 29; g.lineTo(32 + Math.cos(a) * r, 34 + Math.sin(a) * r); } g.closePath(); g.fill();
  BADGE = new THREE.CanvasTexture(c); BADGE.colorSpace = THREE.SRGBColorSpace; return BADGE; }
// sculpted torso silhouette (radius, height) — waist, chest and shoulders instead of a plain capsule
const TORSO_GEO = (() => { const pts = [[0, -0.38], [0.17, -0.37], [0.2, -0.3], [0.19, -0.2], [0.178, -0.1], [0.195, 0.02], [0.222, 0.14], [0.228, 0.22], [0.208, 0.3], [0.15, 0.355], [0.08, 0.38], [0, 0.385]].map(([r, y]) => new THREE.Vector2(r, y)); const g = new THREE.LatheGeometry(pts, 20); g.computeVertexNormals(); g.userData.shared = true; return g; })();
// merge each body part's same-material pieces into one mesh: a detailed person costs ~20 draw calls, not ~90
function bakeParts(root, keep) {
  const nodes = []; root.traverse((o) => { if (o.children.length) nodes.push(o); });
  for (const n of nodes) {
    const by = new Map();
    for (const c of n.children) { if (!c.isMesh || keep.has(c) || c.children.length || Array.isArray(c.material)) continue; let l = by.get(c.material); if (!l) by.set(c.material, (l = [])); l.push(c); }
    for (const [mat, list] of by) { if (list.length < 2) continue;
      const P = [], N = [], U = []; let cast = false;
      for (const c of list) { c.updateMatrix(); const g = c.geometry.clone().applyMatrix4(c.matrix); const ng = g.index ? g.toNonIndexed() : g; P.push(ng.attributes.position.array); N.push(ng.attributes.normal.array); U.push(ng.attributes.uv ? ng.attributes.uv.array : new Float32Array(ng.attributes.position.count * 2)); cast = cast || c.castShadow; g.dispose(); if (ng !== g) ng.dispose(); n.remove(c); }
      const cat = (arrs) => { const out = new Float32Array(arrs.reduce((t, a) => t + a.length, 0)); let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; } return out; };
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(cat(P), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(cat(N), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(cat(U), 2)); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.castShadow = cast; n.add(m); }
  }
}
/* ---- sculpted body parts (shared geometry): tapered limbs with real muscle shape, hands with fingers, a head with a jaw ---- */
const LIMB_PROFILES = {
  thigh: [[0, -0.5], [0.07, -0.49], [0.1, -0.46], [0.108, -0.38], [0.116, -0.24], [0.124, -0.1], [0.128, 0], [0.11, 0.05], [0.06, 0.075], [0, 0.08]],
  shin: [[0, -0.43], [0.112, -0.425], [0.122, -0.4], [0.118, -0.3], [0.112, -0.15], [0.11, -0.02], [0.1, 0.04], [0.05, 0.065], [0, 0.07]],
  upper: [[0, -0.37], [0.045, -0.365], [0.062, -0.34], [0.066, -0.28], [0.076, -0.15], [0.08, -0.06], [0.082, 0], [0.07, 0.05], [0.04, 0.075], [0, 0.08]],
  fore: [[0, -0.33], [0.035, -0.325], [0.046, -0.3], [0.05, -0.24], [0.062, -0.12], [0.068, -0.05], [0.066, 0], [0.05, 0.04], [0, 0.05]],
};
const LIMB_GEO = {};
function limbGeo(kind) { if (LIMB_GEO[kind]) return LIMB_GEO[kind]; const g = new THREE.LatheGeometry(LIMB_PROFILES[kind].map(([r, y]) => new THREE.Vector2(r, y)), 16); g.computeVertexNormals(); g.userData.shared = true; return (LIMB_GEO[kind] = g); }
function mergeGeos(list) { const P = [], N = [], U = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; P.push(g.attributes.position.array); N.push(g.attributes.normal.array); U.push(g.attributes.uv ? g.attributes.uv.array : new Float32Array(g.attributes.position.count * 2)); }
  const cat = (arrs) => { const out = new Float32Array(arrs.reduce((t, a) => t + a.length, 0)); let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; } return out; };
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(cat(P), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(cat(N), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(cat(U), 2)); geo.computeBoundingSphere(); geo.userData.shared = true; return geo; }
const HAND_GEO = {};
function handGeo(s) {   // palm + four slightly curled fingers + thumb, merged into one mesh (s = side)
  if (HAND_GEO[s]) return HAND_GEO[s]; const parts = [];
  const palm = new THREE.SphereGeometry(1, 12, 10); palm.scale(0.046, 0.054, 0.024); palm.translate(0, 0.005, 0); parts.push(palm);
  for (let k = 0; k < 4; k++) { const len = [0.04, 0.046, 0.044, 0.036][k], f = new THREE.CapsuleGeometry(0.0105, len, 3, 6); f.translate(0, -len / 2, 0); f.rotateX(0.35 + k * 0.04); f.translate((k - 1.5) * 0.022 * -s, -0.045, 0.004); parts.push(f); }
  const th = new THREE.CapsuleGeometry(0.012, 0.036, 3, 6); th.translate(0, -0.018, 0); th.rotateZ(s * 0.75); th.rotateX(0.3); th.translate(-s * 0.04, -0.005, 0.014); parts.push(th);
  return (HAND_GEO[s] = mergeGeos(parts));
}
function headDeform(g, R) {   // narrower jaw + chin, fuller back of the skull, a hint of cheekbones
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const yn = y / R;
    if (yn < 0) { const k = Math.pow(-yn, 1.4); x *= 1 - 0.17 * k; if (z < 0) z *= 1 - 0.1 * k; if (yn < -0.55 && z > 0) z += 0.012 * (-yn - 0.55) / 0.45; }
    if (Math.abs(yn + 0.05) < 0.25 && z > 0) x *= 1.02;
    if (z < 0 && yn > -0.2) z *= 1.06;
    p.setXYZ(i, x, y, z); }
  g.computeVertexNormals(); g.userData.shared = true; return g;
}
const HEAD_GEO = headDeform(new THREE.SphereGeometry(0.16, 28, 20), 0.16);
const FACE_GEO2 = headDeform(new THREE.SphereGeometry(0.1622, 24, 16, Math.PI / 2 - 0.7, 1.4, 0.9, 1.3), 0.1622);
const NOSE_GEO = (() => { const g = new THREE.SphereGeometry(1, 10, 8); g.scale(0.022, 0.03, 0.022); g.translate(0, -0.005, 0); g.userData.shared = true; return g; })();
// every person used to build its own copy of the same shoes, collars, ears, locs... (~1 MB each). Identical shapes now share one copy.
const GEO_POOL = new Map();
function geoKey(g) {
  const p = g.attributes.position; if (!p || !p.array) return null; const a = p.array; let s1 = 0, s2 = 0;
  for (let i = 0; i < a.length; i++) { s1 += a[i]; s2 += a[i] * ((i % 13) + 1); }
  return g.type + '|' + p.count + '|' + (g.index ? g.index.count : -1) + '|' + Object.keys(g.attributes).join(',') + '|' + s1.toFixed(5) + '|' + s2.toFixed(5);
}
function dedupeGeo(root) {
  root.traverse((o) => { if (!o.isMesh || !o.geometry || o.geometry.userData.shared) return; const k = geoKey(o.geometry); if (!k) return;
    const hit = GEO_POOL.get(k); if (hit) { o.geometry.dispose(); o.geometry = hit; } else { o.geometry.userData.shared = true; GEO_POOL.set(k, o.geometry); } });
}
export const PEOPLE = new Set();   // every character root, so the game can cull far-away people cheaply
// Saves and older multiplayer clients can still supply retired appearance fields.
export function withoutJewelry(look) {
  const { chain, cuban, watch, ears, rings, grill, ...outfit } = look || {};
  return outfit;
}
export function makePerson(look = LOOK0, opts = {}) {
  const L = withoutJewelry(Object.assign({}, LOOK0, look)); const root = new THREE.Group(); const fem = L.body === 'female'; const skinHex = SKIN[L.skin] || L.skin, skin = smat(skinHex, 0.55, 0, 'skin');
  const limb = (r, len, mat) => { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2 - r * 0.4, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; };
  const part = (kind, mat, sx = 1) => { const m = new THREE.Mesh(limbGeo(kind), mat); m.scale.set(sx, 1, sx); m.castShadow = true; return m; };
  const hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
  const pantsM = smat(L.pants, 0.9, 0, 'denim'), shoeM = smat(L.shoes, 0.5), topM = smat(L.topCol, 0.85, 0, L.top === 'suit' ? null : 'knit'), soleM = smat('#f1efe8', 0.6), accM = smat(L.shoeAcc || '#d22b3a', 0.5);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const thigh = new THREE.Group(); thigh.position.set(s * (fem ? 0.115 : 0.13), 0, 0); hips.add(thigh); thigh.add(part('thigh', pantsM, fem ? 1.04 : 1));
    const shin = new THREE.Group(); shin.position.y = -0.46; thigh.add(shin); shin.add(part('shin', pantsM));
    for (const [sy, sr] of [[-0.31, 0.119], [-0.35, 0.123]]) { const st = new THREE.Mesh(new THREE.TorusGeometry(sr, 0.011, 5, 16), pantsM); st.rotation.x = Math.PI / 2 + (sy < -0.32 ? 0.12 : -0.08); st.position.y = sy; shin.add(st); }   // baggy denim stacking at the ankle
    const soG = new THREE.CapsuleGeometry(0.085, 0.17, 4, 10); soG.rotateX(Math.PI / 2); const sole = new THREE.Mesh(soG, soleM); sole.scale.set(1.05, 0.44, 1); sole.position.set(0, -0.503, 0.065); shin.add(sole);
    const upG = new THREE.CapsuleGeometry(0.072, 0.17, 4, 10); upG.rotateX(Math.PI / 2); const shoe = new THREE.Mesh(upG, shoeM); shoe.scale.set(1.2, 0.95, 1.05); shoe.position.set(0, -0.43, 0.055); shin.add(shoe);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), soleM); toe.rotation.x = Math.PI / 2; toe.scale.set(1.2, 1.1, 0.6); toe.position.set(0, -0.455, 0.175); shin.add(toe);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.162, 0.028, 0.18), accM); stripe.position.set(0, -0.455, 0.03); stripe.scale.set(1.16, 1, 1.1); shin.add(stripe);
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.11), soleM); lace.position.set(0, -0.37, 0.09); lace.rotation.x = -0.25; shin.add(lace);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.112, 0.08, 12), smat(shade(L.pants, 0.86), 0.9, 0, 'denim')); cuff.position.y = -0.37; shin.add(cuff);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.112, 10, 8), pantsM); knee.scale.set(1, 0.8, 1); shin.add(knee);
    legs.push({ thigh, shin });
  }
  const torso = new THREE.Mesh(TORSO_GEO, topM); torso.scale.set(fem ? 1.0 : 1.2, fem ? 0.96 : 1, 0.76); torso.position.y = 0.36;
  if (fem) { const hipM = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), pantsM); hipM.scale.set(1.12, 0.62, 0.78); hipM.position.y = 0.04; hips.add(hipM); const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.16, 14), topM); waist.scale.z = 0.75; waist.position.y = 0.16; hips.add(waist); } torso.castShadow = true; hips.add(torso);
  if (L.top !== 'puffer' && L.top !== 'hoodie') { const col = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 18), smat(shade(L.topCol, 0.7), 0.85, 0, 'knit')); col.rotation.x = Math.PI / 2; col.scale.set(1.15, 1, 0.9); col.position.y = 0.705; hips.add(col); }
  if (L.top !== 'hoodie' && L.top !== 'puffer') { const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 18), smat('#1a1a1e', 0.5)); belt.scale.set(fem ? 1.02 : 1.22, 1, 0.8); belt.position.y = 0.17; hips.add(belt); const bk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.012), smat('#c9a227', 0.3, 0.8)); bk.position.set(0, 0.17, 0.166); hips.add(bk); }
  if (L.top === 'tank') { const print = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), smat(L.topCol2)); print.position.set(0, 0.42, 0.155); hips.add(print); }
  if (L.top === 'jacket') { for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.02), smat('#ffffff')); st.position.set(s * 0.2, 0.36, 0.13); hips.add(st); } }
  if (L.top === 'suit') { const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.02), smat('#00d0f0', 0.4)); tie.position.set(0, 0.4, 0.155); hips.add(tie); const sh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.02), smat('#f4f4f4')); sh.position.set(0, 0.48, 0.15); hips.add(sh); }
  // ---- clothes from DRIP CITY THREADS: hoodie, tee, puffer ----
  if (L.top === 'hoodie') { const hood = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.06, 8, 18, Math.PI * 1.3), topM); hood.rotation.set(-0.3, 0, Math.PI * 1.15); hood.position.set(0, 0.62, -0.08); hips.add(hood); const pk = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.03), smat(shade(L.topCol, 0.86), 0.85, 0, 'knit')); pk.position.set(0, 0.2, 0.17); hips.add(pk); for (const s2 of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), smat('#f4f4f4')); st.position.set(s2 * 0.05, 0.5, 0.16); hips.add(st); } }
  if (L.top === 'hoodie') { const gp = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.11), smat(L.topCol2 && L.topCol2 !== '#111' && L.topCol2 !== '#111111' ? L.topCol2 : '#eef2f8', 0.8)); gp.position.set(0, 0.33, 0.176); hips.add(gp); }
  if (L.top === 'tee') { const lg = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), smat(L.topCol2 || '#ffffff', 0.7)); lg.position.set(0, 0.44, 0.158); hips.add(lg); }
  if (L.top === 'puffer') { torso.scale.set(fem ? 1.12 : 1.3, 1.04, 0.95); for (let b = 0; b < 3; b++) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.022, 6, 22), smat(L.topCol2 || '#111111', 0.6)); band.rotation.x = Math.PI / 2; band.scale.set(fem ? 1.05 : 1.2, 0.86, 1); band.position.y = 0.24 + b * 0.14; hips.add(band); } const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.1, 14), topM); col.position.y = 0.64; hips.add(col); }
  if (L.bag) { const bm = smat(L.bagCol || '#d9dde4', 0.7, 0, 'knit'), dk = smat('#3a3f48', 0.7); const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.14), bm); pack.position.set(0, 0.38, -0.21); hips.add(pack); const pk2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.05), dk); pk2.position.set(0, 0.28, -0.29); hips.add(pk2);
    for (const s2 of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.46, 0.03), bm); st.position.set(s2 * 0.15, 0.42, 0.17); st.rotation.x = 0.06; hips.add(st); const top2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.36), bm); top2.position.set(s2 * 0.15, 0.68, 0); hips.add(top2); for (let q = 0; q < 4; q++) { const ln = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), dk); ln.position.set(s2 * 0.15, 0.27 + q * 0.1, 0.188); hips.add(ln); } } }
  const armM = L.top === 'tank' ? skin : topM;
  for (const s of [-1, 1]) {
    const up = new THREE.Group(); up.position.set(s * (fem ? 0.245 : 0.29) * (L.top === 'puffer' ? 1.12 : 1), 0.6, 0); hips.add(up); up.add(part('upper', armM, L.top === 'puffer' ? 1.25 : L.top === 'tank' ? 0.95 : 1.08)); { const sh = new THREE.Mesh(new THREE.SphereGeometry(L.top === 'puffer' ? 0.1 : 0.085, 12, 10), armM); sh.scale.set(1, 0.9, 0.95); up.add(sh); }   // shoulder cap fills the joint
    if (L.top === 'tee') { const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.082, 0.05, 12), smat(shade(L.topCol, 0.8), 0.85, 0, 'knit')); sl.position.y = -0.17; up.add(sl); }
    const fore = new THREE.Group(); fore.position.y = -0.36; up.add(fore); const longSl = L.top === 'suit' || L.top === 'hoodie' || L.top === 'jacket' || L.top === 'puffer'; fore.add(part('fore', longSl ? topM : skin, longSl && L.top !== 'suit' ? 1.12 : 1)); { const el = new THREE.Mesh(new THREE.SphereGeometry(longSl ? 0.07 : 0.062, 10, 8), longSl ? topM : skin); fore.add(el); }   // elbow
    if (longSl && L.top !== 'suit') { const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.07, 12), smat(L.top === 'jacket' ? '#ffffff' : shade(L.topCol, 0.82), 0.85, 0, 'knit')); cf.position.y = -0.3; fore.add(cf); }
    const hand = new THREE.Mesh(handGeo(s), skin); hand.scale.setScalar(1.15); hand.position.y = -0.37; hand.castShadow = true; fore.add(hand);
    arms.push({ up, fore, hand });
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 10), skin); neck.position.y = 0.68; hips.add(neck);
  const head = new THREE.Group(); head.position.y = 0.87; head.scale.setScalar(1.08); hips.add(head);
  let face;
  if (opts.screenHead) {   // ChatGPT-style original screen-head (not any real logo)
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.3), smat('#15151c', 0.3, 0.4)); box.castShadow = true; head.add(box);
    face = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.22), new THREE.MeshBasicMaterial({ map: textTex('• •', 128, 96, '#0b1a22', '#22e6ff', '900 54px sans-serif') })); face.position.z = 0.152; head.add(face);
  } else {
    const sk = new THREE.Mesh(HEAD_GEO, skin); sk.scale.set(0.95, 1.08, 1); sk.castShadow = true; head.add(sk);
    face = new THREE.Mesh(FACE_GEO2, faceMat(L.eye, fem, skinHex)); face.scale.set(0.95, 1.08, 1); head.add(face);
    { const nose = new THREE.Mesh(NOSE_GEO, skin); nose.position.set(0, -0.022, 0.154); nose.scale.set(fem ? 0.85 : 1, 1, 1); head.add(nose); }
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), skin); ear.scale.set(0.5, 1, 0.8); ear.position.set(s * 0.152, 0, 0); head.add(ear); }
    const hm = smat(L.hairCol, 0.9);
    if (L.hair === 'twists' || L.hair === 'locs') { const base = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hm); base.position.y = 0.03; head.add(base); const hlM = smat(L.hl || '#9b59ff', 0.8);
      const locG = (len) => { const g = new THREE.CylinderGeometry(0.019, 0.015, len, 6); g.translate(0, -len / 2, 0); return g; }, longG = locG(0.27), midG = locG(0.17), shortG = locG(0.07);
      for (let k = 0; k < 46; k++) { const layer = k % 2, a = (k / 46) * Math.PI * 2 + layer * 0.07, front = Math.cos(a), side = Math.sin(a), g = front > 0.75 ? shortG : front > 0.25 ? midG : longG;
        const lc = new THREE.Mesh(g, k % 5 === 1 ? hlM : hm); const r = 0.152 + layer * 0.012; lc.position.set(side * r, (front > 0.75 ? 0.115 : 0.07) + layer * 0.03, front * r - 0.005); lc.rotation.set(-front * (0.3 + layer * 0.08), 0, side * (0.3 + layer * 0.1)); lc.scale.set(1, 0.92 + ((k * 7) % 5) * 0.04, 1); head.add(lc); } }
    else if (L.hair === 'long') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hm); h.position.y = 0.02; head.add(h); const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.3, 4, 10), hm); back.position.set(0, -0.2, -0.08); back.scale.z = 0.5; head.add(back); }
    else if (L.hair === 'bun') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hm); h.position.y = 0.02; head.add(h); const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), hm); b.position.set(0, 0.17, -0.06); head.add(b); }
    else if (L.hair === 'ponytail') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.172, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hm); h.position.y = 0.02; head.add(h); const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.26, 4, 8), hm); tail.position.set(0, -0.02, -0.19); tail.rotation.x = 0.5; head.add(tail); }
    else if (L.hair === 'fade') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.166, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), hm); h.position.y = 0.02; head.add(h); }
    if (L.shades) { const sm = new THREE.MeshStandardMaterial({ color: '#0b0b10', metalness: 0.6, roughness: 0.15 }); for (const s2 of [-1, 1]) { const ln = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.02), sm); ln.position.set(s2 * 0.058, 0.025, 0.16); head.add(ln); } const br = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.015), smat('#23252d', 0.42, 0.15)); br.position.set(0, 0.045, 0.162); head.add(br); }
    if (L.cap && L.capStyle === 'beanie') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.178, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), smat(L.capCol, 0.95, 0, 'knit')); b.scale.set(1.04, 1.08, 1.04); b.position.y = 0.035; head.add(b); const badge = new THREE.Mesh(new THREE.CircleGeometry(0.04, 10), new THREE.MeshStandardMaterial({ map: badgeTex(), transparent: true, roughness: 0.7, depthWrite: false })); badge.position.set(0.05, 0.13, 0.155); badge.rotation.set(-0.7, 0.3, 0); head.add(badge); const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.178, 0.06, 18), smat(L.capCol, 0.95)); fold.position.y = 0.05; head.add(fold); }
    else if (L.cap) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.172, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), smat(L.capCol, 0.7)); c.position.y = 0.04; head.add(c); const br = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 16, 1, false, 0, Math.PI), smat(L.capCol, 0.7)); br.position.set(0, 0.05, 0.05); br.rotation.y = Math.PI / 2 + (L.capBack ? Math.PI : 0); head.add(br); }
  }
  if (fem) root.scale.setScalar(0.96);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; root.add(shadow);
  root.traverse((o) => { if (!o.isMesh || o === shadow) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.castShadow = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 0.085; });
  bakeParts(root, new Set([torso, face, shadow, ...arms.map((x) => x.hand)]));
  dedupeGeo(root); PEOPLE.add(root);
  return { root, hips, legs, arms, head, torso, face, phase: Math.random() * 6, look: L };
}
export function holdItem(p, mesh) { p.arms[1].hand.add(mesh); p.held = mesh; }
export function makeBlaster(col = '#22e6ff', big = false) {
  const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, big ? 0.7 : 0.42), smat('#22252c', 0.35, 0.6)); body.position.z = 0.12; g.add(body);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, big ? 0.5 : 0.3), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4 })); glow.position.set(0, 0.06, 0.14); g.add(glow);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.08), smat('#15161a')); grip.position.set(0, -0.1, 0); g.add(grip);
  g.rotation.x = -Math.PI / 2; g.position.y = -0.04; return g;
}
// pose: speed (m/s), aim (bool), air (bool), dt
export function animPerson(p, speed, dt, aim = false, air = false, sit = false, aimPitch = 0) {
  const run = clamp(speed / 6, 0, 1.4); p.phase += dt * (3 + speed * 1.6);
  const stride = clamp(speed / 1.8, 0, 1);
  const sw = Math.sin(p.phase) * (.25 + run * .55) * stride;
  if (sit) { p.legs.forEach((l) => { l.thigh.rotation.x = -1.4; l.shin.rotation.x = 1.4; }); p.arms.forEach((a) => { a.up.rotation.x = -0.9; a.fore.rotation.x = -0.4; }); p.hips.position.y = 0.95; return; }
  p.legs[0].thigh.rotation.x = air ? -0.6 : sw; p.legs[1].thigh.rotation.x = air ? 0.3 : -sw;
  p.legs[0].shin.rotation.x = air ? 0.9 : Math.max(0, Math.sin(p.phase + 1.2)) * (.3 + run * .9) * stride; p.legs[1].shin.rotation.x = air ? 0.5 : Math.max(0, Math.sin(p.phase + 1.2 + Math.PI)) * (.3 + run * .9) * stride;
  p.arms[0].up.rotation.x = -sw * 0.8; p.arms[0].fore.rotation.x = -0.3 - run * 0.5;
  if (aim) { const ap = clamp(aimPitch, -0.7, 0.7), A = p.aimArm ?? 1, S = A === 1 ? 1 : -1, ga = p.arms[A], sa = p.arms[1 - A]; ga.up.rotation.x = -1.45 + ap; ga.up.rotation.z = 0.12 * S; ga.fore.rotation.x = -0.1; sa.up.rotation.x = -1.3 + ap; sa.up.rotation.z = -0.55 * S; sa.fore.rotation.x = -0.5; p.hips.rotation.y = -0.18 * S; p.legs[0].thigh.rotation.x *= 0.6; p.legs[1].thigh.rotation.x *= 0.6; }
  else { p.arms[1].up.rotation.x = sw * 0.8; p.arms[1].up.rotation.z = 0; p.arms[1].fore.rotation.x = -0.3 - run * 0.5; p.arms[0].up.rotation.z = 0; }
  p.hips.position.y = 0.95 + (speed > 0.3 && !air ? Math.abs(Math.sin(p.phase)) * 0.05 * (0.5 + run) : 0);
  p.hips.rotation.x = run * 0.12; if (!aim) p.hips.rotation.y = 0; p.head.rotation.x = -run * 0.08 + (aim ? clamp(aimPitch, -0.7, 0.7) * 0.6 : 0);
}

/* ---------------- cars ---------------- */
export const CAR_MODELS = {
  hatch: { name: 'Zippy Hatch', price: 0, len: 3.95, wid: 1.78, hgt: 1.47, top: 0.55, speed: 26, accel: 9, grip: 2.4, col: '#e23a5a' },
  sedan: { name: 'Cruiser Sedan', price: 1500, len: 4.75, wid: 1.85, hgt: 1.42, top: 0.5, speed: 31, accel: 11, grip: 2.6, col: '#2a6fd6' },
  muscle: { name: 'Thunder Muscle', price: 4000, len: 4.9, wid: 1.95, hgt: 1.3, top: 0.42, speed: 38, accel: 15, grip: 2.4, col: '#ffb300' },
  suv: { name: 'Block SUV', price: 3000, len: 4.8, wid: 2.0, hgt: 1.84, top: 0.6, speed: 30, accel: 10, grip: 2.9, col: '#2d2d34' },
  sport: { name: 'Neon GT', price: 9000, len: 4.5, wid: 1.98, hgt: 1.18, top: 0.36, speed: 46, accel: 19, grip: 3.2, col: '#9b59ff' },
  // powersports: open rides, you sit on them (kind + seat tell the game where the rider goes; lean / turn shape the handling)
  dirt: { name: 'Trail 250 Dirt Bike', kind: 'bike', price: 2200, len: 2.1, wid: 0.8, hgt: 1.2, top: 0, speed: 33, accel: 17, grip: 2.2, col: '#ff6a1a', lean: 0.42, turn: 1.4, seat: { y: 0.98, z: -0.2 } },
  mx: { name: 'Pro 450 Motocross', kind: 'bike', price: 5200, len: 2.2, wid: 0.82, hgt: 1.25, top: 0, speed: 41, accel: 22, grip: 2.4, col: '#22c55e', lean: 0.48, turn: 1.45, seat: { y: 1.02, z: -0.22 } },
  atv: { name: 'Mudcat 400 ATV', kind: 'atv', price: 2800, len: 2.05, wid: 1.2, hgt: 1.15, top: 0, speed: 29, accel: 14, grip: 3, col: '#2a6fd6', lean: 0.08, turn: 1.25, seat: { y: 0.92, z: -0.25 } },
  atvx: { name: 'Rhino 700 Sport ATV', kind: 'atv', price: 4800, len: 2.15, wid: 1.25, hgt: 1.15, top: 0, speed: 35, accel: 18, grip: 3.2, col: '#e23a5a', lean: 0.1, turn: 1.3, seat: { y: 0.94, z: -0.25 } },
};
/* ---- dirt bikes + ATVs: same interface as makeCar (root, body, wheels, M, model ...) ---- */
function knobTire(R, w) { const g = new THREE.Group(), tm = cmat('knob', () => new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.95 })), rm = cmat('rimAlu', () => new THREE.MeshStandardMaterial({ color: '#c9ccd2', metalness: 0.9, roughness: 0.3 }));
  const t = new THREE.Mesh(new THREE.TorusGeometry(R - w * 0.45, w * 0.45, 8, 22), tm); t.rotation.y = Math.PI / 2; g.add(t);
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, n = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, 0.05, 0.07), tm); n.position.set(0, Math.cos(a) * R, Math.sin(a) * R); n.rotation.x = -a; g.add(n); }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.62, 0.025, 6, 20), rm); rim.rotation.y = Math.PI / 2; g.add(rim);
  for (let k = 0; k < 8; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.012, R * 1.2, 0.012), rm); sp.rotation.x = k / 8 * Math.PI; g.add(sp); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, w * 0.9, 10), rm); hub.rotation.z = Math.PI / 2; g.add(hub); return g; }
function makeBike(model, M, col) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = REFL.add(new THREE.MeshPhysicalMaterial({ color: col || M.col, roughness: 0.3, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.05 }), 1.2), blk = cmat('bikeBlk', () => new THREE.MeshStandardMaterial({ color: '#1a1b1f', roughness: 0.6 })), metal = cmat('bikeMetal', () => new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: 0.9, roughness: 0.3 })), white = cmat('bikeWhite', () => new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.4 }));
  const add = (geo, mat, x, y, z, rx = 0, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; parent.add(m); return m; };
  const R = 0.36, fz = 0.74, rz = -0.72;
  // frame, engine, swingarm
  add(new THREE.BoxGeometry(0.12, 0.08, 1.05), metal, 0, 0.78, 0.0, -0.35); add(new THREE.BoxGeometry(0.1, 0.5, 0.08), metal, 0, 0.58, 0.26, 0.5);
  add(new THREE.BoxGeometry(0.3, 0.34, 0.42), blk, 0, 0.5, 0.02); add(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 12), metal, 0, 0.72, 0.12, 0.6);
  add(new THREE.BoxGeometry(0.08, 0.07, 0.8), metal, 0.1, 0.4, -0.38, 0.12); add(new THREE.BoxGeometry(0.08, 0.07, 0.8), metal, -0.1, 0.4, -0.38, 0.12);
  // tank + shrouds, long flat seat, rear fender with number plate, front fender, side number plates
  add(new THREE.BoxGeometry(0.34, 0.24, 0.5), paint, 0, 0.92, 0.28, -0.12); for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.3, 0.42), paint, sx * 0.19, 0.84, 0.32, -0.2);
  add(new THREE.BoxGeometry(0.28, 0.1, 0.9), blk, 0, 0.98, -0.25, 0.04); add(new THREE.BoxGeometry(0.26, 0.04, 0.62), paint, 0, 0.98, -0.82, -0.32);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.02, 0.22, 0.3), white, sx * 0.15, 0.82, -0.6, 0);
  add(new THREE.BoxGeometry(0.2, 0.03, 0.5), paint, 0, 0.84, 0.94, 0.25);
  // exhaust
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 10), metal, 0.17, 0.72, -0.55, Math.PI / 2 - 0.25);
  // steering: fork + bars + number plate, turns with the front wheel
  const steer = new THREE.Group(); steer.position.set(0, 0, fz); body.add(steer);
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), metal, sx * 0.09, 0.76, -0.12, -0.32, steer);
  add(new THREE.BoxGeometry(0.62, 0.035, 0.035), blk, 0, 1.2, -0.28, 0, steer); for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.05, 0.05), blk, sx * 0.3, 1.2, -0.28, 0, steer);
  add(new THREE.BoxGeometry(0.28, 0.24, 0.03), white, 0, 1.04, -0.05, -0.32, steer); add(new THREE.BoxGeometry(0.14, 0.06, 0.04), cmat('head', () => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d6', emissiveIntensity: 0.9 })), 0, 0.98, -0.02, -0.32, steer);
  const mkW = (z) => { const w = new THREE.Group(), spin = knobTire(R, 0.16); w.add(spin); w.position.set(0, R, z); return w; };
  const front = mkW(0); front.position.set(0, R, 0); steer.add(front); const rear = mkW(rz); body.add(rear);
  // driveCar: wheels[k<2] steer (front assembly + a dummy), every wheel's child[0] spins
  const dummy = new THREE.Group(); dummy.add(new THREE.Group());
  const steerProxy = { children: [front.children[0]], rotation: steer.rotation };
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.1), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; root.add(sh);
  return { root, body, wheels: [steerProxy, dummy, rear], M, model, x: 0, z: 0, yaw: 0, speed: 0, steer: 0, spin: 0, paint, open: true };
}
function makeATV(model, M, col) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = REFL.add(new THREE.MeshPhysicalMaterial({ color: col || M.col, roughness: 0.32, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.05 }), 1.2), blk = cmat('bikeBlk', () => new THREE.MeshStandardMaterial({ color: '#1a1b1f', roughness: 0.6 })), metal = cmat('bikeMetal', () => new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: 0.9, roughness: 0.3 }));
  const add = (geo, mat, x, y, z, rx = 0, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; parent.add(m); return m; };
  const R = 0.32, W = M.wid, fz = 0.68, rz = -0.62;
  add(new THREE.BoxGeometry(0.5, 0.3, 1.5), blk, 0, 0.5, 0);                        // chassis + engine
  add(new THREE.BoxGeometry(W * 0.95, 0.1, 0.62), paint, 0, 0.8, 0.72, -0.08); add(new THREE.BoxGeometry(W * 0.95, 0.1, 0.6), paint, 0, 0.8, -0.72, 0.06);   // fenders
  add(new THREE.BoxGeometry(0.46, 0.3, 0.55), paint, 0, 0.82, 0.3, -0.1);            // tank / nose
  add(new THREE.BoxGeometry(0.4, 0.12, 0.75), blk, 0, 0.9, -0.28);                   // seat
  for (const z of [0.82, -0.82]) { add(new THREE.BoxGeometry(W * 0.8, 0.03, 0.04), metal, 0, 0.92, z); for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.03, 0.03, 0.42), metal, sx * W * 0.4, 0.92, z * 0.85); }  // racks
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.12, 0.06, 0.05), cmat('head', () => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d6', emissiveIntensity: 0.9 })), sx * 0.14, 0.82, 1.02);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 10), metal, 0.18, 0.62, -0.75, Math.PI / 2);
  const bars = new THREE.Group(); bars.position.set(0, 0, 0.12); body.add(bars); add(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), metal, 0, 1.0, 0, -0.3, bars); add(new THREE.BoxGeometry(0.72, 0.035, 0.035), blk, 0, 1.2, -0.08, 0, bars);
  const wheels = [];
  for (const [sx, wz] of [[-1, fz], [1, fz], [-1, rz], [1, rz]]) { const w = new THREE.Group(), spin = new THREE.Group(); w.add(spin); const t = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.3, 18), cmat('knob', () => new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.95 }))); t.rotation.z = Math.PI / 2; spin.add(t); for (let k = 0; k < 10; k++) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.08), t.material); const a = k / 10 * Math.PI * 2; n.position.set(0, Math.cos(a) * R, Math.sin(a) * R); n.rotation.x = -a; spin.add(n); } const rim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.55, 0.31, 12), metal); rim.rotation.z = Math.PI / 2; spin.add(rim); w.position.set(sx * (W / 2 - 0.12), R, wz); root.add(w); wheels.push(w); }
  const fw = wheels.slice(0, 2), bp = { children: [new THREE.Group()], rotation: { set y(v) { bars.rotation.y = v; for (const w of fw) w.rotation.y = v; } } };
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.1, 2.1), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; root.add(sh);
  return { root, body, wheels: [bp, ...wheels], M, model, x: 0, z: 0, yaw: 0, speed: 0, steer: 0, spin: 0, paint, open: true };
}
/* Realistic car bodies: each model has a side profile (hood, windshield, roof, rear glass, trunk) with wheel arches cut in,
   extruded across the width with rounded edges. Tinted glass greenhouse, painted roof + A/B pillars, grille, headlights,
   taillights, bumpers, mirrors, door handles, plates, and 5-spoke rims. Same interface as before (root, body, wheels, M). */
const PROFILES = {
  //        L     W    R    fz    rz    yb   belt noseY tailY cowl  roofF roofR rear  deck  roofY
  hatch:  [3.95, 1.78, .33, 1.25, -1.3, .30, .95, .80, .98, .78, -.02, -1.5, -1.86, -1.84, 1.47],
  sedan:  [4.75, 1.85, .35, 1.45, -1.45, .30, .92, .78, .90, .85, .05, -0.95, -1.5, -1.55, 1.42],
  suv:    [4.80, 2.00, .40, 1.50, -1.5, .42, 1.15, 1.02, 1.15, 1.15, .45, -2.0, -2.25, -2.22, 1.84],
  muscle: [4.90, 1.95, .37, 1.60, -1.45, .30, .90, .80, .88, .38, -.42, -1.1, -1.8, -1.85, 1.30],
  sport:  [4.50, 1.98, .35, 1.40, -1.35, .26, .82, .62, .92, .72, -.12, -1.02, -1.85, -1.9, 1.18],
};
const CAR_GEO = {};
function extrudeSide(shape, width, bevel = 0.07) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.02, width - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 14 });
  g.rotateY(-Math.PI / 2); g.translate(width / 2 - bevel, 0, 0); g.computeVertexNormals(); return g;
}
function carGeos(model) {
  if (CAR_GEO[model]) return CAR_GEO[model];
  const [L, W, R, fz, rz, yb, belt, noseY, tailY, cowl, roofF, roofR, rear, deck, roofY] = PROFILES[model], AR = R + 0.1, h = L / 2;
  const body = new THREE.Shape();
  body.moveTo(-h + 0.12, yb); body.lineTo(rz - AR, yb); body.absarc(rz, R + 0.02, AR, Math.PI, 0, true); body.lineTo(fz - AR, yb); body.absarc(fz, R + 0.02, AR, Math.PI, 0, true);
  body.lineTo(h - 0.14, yb); body.quadraticCurveTo(h + 0.02, yb, h + 0.02, yb + 0.18); body.lineTo(h, noseY - 0.1); body.quadraticCurveTo(h - 0.04, noseY, h - 0.32, noseY + 0.02);
  body.quadraticCurveTo((h + cowl) / 2, belt - 0.02, cowl, belt); body.lineTo(deck, belt); body.quadraticCurveTo(-h + 0.1, tailY + 0.02, -h + 0.02, tailY - 0.1); body.lineTo(-h, yb + 0.16); body.quadraticCurveTo(-h, yb, -h + 0.12, yb);
  const cab = new THREE.Shape(); cab.moveTo(cowl + 0.02, belt - 0.03); cab.quadraticCurveTo(cowl - (cowl - roofF) * 0.55, roofY - 0.1, roofF, roofY); cab.lineTo(roofR, roofY); cab.quadraticCurveTo(rear + (roofR - rear) * 0.25, roofY - 0.08, rear, belt - 0.03); cab.closePath();
  const roof = new THREE.Shape(); roof.moveTo(roofF - 0.05, roofY - 0.05); roof.lineTo(roofR + 0.05, roofY - 0.05); roof.lineTo(roofR + 0.02, roofY + 0.025); roof.lineTo(roofF - 0.02, roofY + 0.025); roof.closePath();
  return (CAR_GEO[model] = { body: extrudeSide(body, W, 0.08), cab: extrudeSide(cab, W * 0.84, 0.05), roof: extrudeSide(roof, W * 0.86, 0.03), P: { L, W, R, fz, rz, yb, belt, noseY, tailY, cowl, roofF, roofR, rear, roofY } });
}
const CMAT = {};
function cmat(k, mk) { return CMAT[k] || (CMAT[k] = mk()); }
export function makeCar(model = 'hatch', col) {
  const M = CAR_MODELS[model] || CAR_MODELS.hatch; model = CAR_MODELS[model] ? model : 'hatch';
  if (M.kind === 'bike') return makeBike(model, M, col); if (M.kind === 'atv') return makeATV(model, M, col);
  const G = carGeos(model), P = G.P, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = REFL.add(new THREE.MeshPhysicalMaterial({ color: col || M.col, roughness: 0.32, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.04 }), 1.25);
  const glass = cmat('glass', () => REFL.add(new THREE.MeshPhysicalMaterial({ color: '#0c141c', roughness: 0.04, metalness: 0.6, clearcoat: 1, transparent: true, opacity: 0.9 }), 1.4));
  const trim = cmat('trim', () => new THREE.MeshStandardMaterial({ color: '#16171b', roughness: 0.6 })), chrome = cmat('chrome', () => new THREE.MeshStandardMaterial({ color: '#d8dce2', metalness: 1, roughness: 0.18 }));
  const head = cmat('head', () => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d6', emissiveIntensity: 0.9, roughness: 0.1 })), tail = cmat('tail', () => new THREE.MeshStandardMaterial({ color: '#b0101c', emissive: '#ff1030', emissiveIntensity: 0.7, roughness: 0.2 }));
  const plate = cmat('plate', () => new THREE.MeshStandardMaterial({ color: '#f4f4ee', roughness: 0.5 }));
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; body.add(m); return m; };
  add(G.body, paint); add(G.cab, glass); add(G.roof, paint);
  const box = (w, hh, d) => new THREE.BoxGeometry(w, hh, d), W = P.W, h = P.L / 2;
  // B-pillar + A-pillars (painted) split the glass into real windows
  add(box(W * 0.855, P.roofY - P.belt, 0.1), paint, 0, (P.roofY + P.belt) / 2, (P.roofF + P.roofR) / 2 + 0.05);
  for (const sx of [-1, 1]) { const len = Math.hypot(P.cowl - P.roofF, P.roofY - P.belt), a = new THREE.Mesh(box(0.07, len, 0.09), paint); a.position.set(sx * W * 0.415, (P.roofY + P.belt) / 2, (P.cowl + P.roofF) / 2); a.rotation.x = -Math.atan2(P.cowl - P.roofF, P.roofY - P.belt); body.add(a); }
  // front: grille, headlights, bumper, plate
  const fy = (P.noseY + P.yb) / 2 + 0.06;
  const F = h + 0.09; add(box(W * 0.46, 0.17, 0.05), trim, 0, fy, F); for (let k = -2; k <= 2; k++) add(box(W * 0.44, 0.012, 0.055), chrome, 0, fy - 0.06 + (k + 2) * 0.03, F + 0.005);
  for (const sx of [-1, 1]) { add(box(W * 0.2, 0.09, 0.05), head, sx * W * 0.34, fy + 0.07, F - 0.01); add(box(W * 0.24, 0.035, 0.06), trim, sx * W * 0.34, fy + 0.13, F - 0.02); }
  add(box(W * 0.96, 0.13, 0.14), trim, 0, P.yb + 0.08, F - 0.02); add(box(0.42, 0.11, 0.02), plate, 0, P.yb + 0.2, F + 0.06);
  // rear: taillights, bumper, plate, exhaust
  const ty = (P.tailY + P.yb) / 2 + 0.08;
  for (const sx of [-1, 1]) { add(box(W * 0.26, 0.09, 0.05), tail, sx * W * 0.33, ty + 0.06, -h - 0.09); add(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10), chrome, sx * W * 0.25, P.yb + 0.06, -h - 0.1).rotation.x = Math.PI / 2; }
  add(box(W * 0.96, 0.13, 0.14), trim, 0, P.yb + 0.08, -h - 0.06); add(box(0.42, 0.11, 0.02), plate, 0, ty - 0.08, -h - 0.11);
  // mirrors, door handles, side skirts
  for (const sx of [-1, 1]) { add(box(0.18, 0.1, 0.12), paint, sx * (W / 2 + 0.06), P.belt + 0.08, P.cowl - 0.15); add(box(0.02, 0.03, 0.14), chrome, sx * (W / 2 + 0.005), P.belt - 0.12, (P.cowl + P.roofF) / 2 - 0.25); add(box(0.02, 0.03, 0.14), chrome, sx * (W / 2 + 0.005), P.belt - 0.12, (P.roofF + P.roofR) / 2 - 0.15); add(box(0.04, 0.08, (P.fz - P.rz) - (P.R + 0.1) * 2), trim, sx * (W / 2 - 0.02), P.yb + 0.06, (P.fz + P.rz) / 2); }
  // wheels: tire + rim + 5 spokes + hub (children spin around x)
  const wheels = [], tireG = cmat('tireG' + P.R, () => new THREE.CylinderGeometry(P.R, P.R, 0.26, 26)), rimG = cmat('rimG' + P.R, () => new THREE.CylinderGeometry(P.R * 0.66, P.R * 0.66, 0.27, 20)), tireM = cmat('tire', () => new THREE.MeshStandardMaterial({ color: '#101012', roughness: 0.9 })), rimM = cmat('rimM', () => new THREE.MeshStandardMaterial({ color: '#2a2c31', roughness: 0.4, metalness: 0.6 }));
  for (const [sx, wz] of [[-1, P.fz], [1, P.fz], [-1, P.rz], [1, P.rz]]) {
    const w = new THREE.Group(), spin = new THREE.Group(); w.add(spin);
    const t = new THREE.Mesh(tireG, tireM); t.rotation.z = Math.PI / 2; spin.add(t); const r = new THREE.Mesh(rimG, rimM); r.rotation.z = Math.PI / 2; spin.add(r);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(box(0.03, P.R * 1.2, 0.07), chrome); sp.position.x = sx * 0.14; sp.rotation.x = (k / 5) * Math.PI * 2; spin.add(sp); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.29, 12), chrome); hub.rotation.z = Math.PI / 2; spin.add(hub);
    w.position.set(sx * (W / 2 - 0.13), P.R, wz); root.add(w); wheels.push(w);
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.1, P.L * 1.04), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.32, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; root.add(sh);
  return { root, body, wheels, M, model, x: 0, z: 0, yaw: 0, speed: 0, steer: 0, spin: 0, paint };
}
export function driveCar(c, inp, dt, city) {
  const M = c.M; const fwd = inp.gas - inp.brake, grip = inp.grip ?? 1;
  if (fwd > 0) c.speed += M.accel * grip * fwd * dt * (c.speed < 0 ? 2 : 1);
  else if (fwd < 0) c.speed += M.accel * 1.4 * fwd * dt * (c.speed > 0 ? 1.6 * (M.brakeMul || 1) : 0.5);
  else c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), 4 * dt);
  const limit = M.speed * (inp.speedFactor ?? 1);
  if (c.speed > limit) c.speed = Math.max(limit, c.speed - 12 * dt);
  c.speed = clamp(c.speed, -M.speed * 0.35, M.speed);
  c.steer = lerp(c.steer, inp.steer, 1 - Math.exp(-dt * 8));
  const turn = c.steer * clamp(Math.abs(c.speed) / 6, 0, 1) * (1.9 - clamp(Math.abs(c.speed) / M.speed, 0, 1) * 0.9) * Math.sign(c.speed || 1) * (M.turn || 1);
  c.yaw += turn * dt * grip * (inp.hand ? 1.6 : 1);
  if (inp.assist && Math.abs(inp.steer) < 0.05 && Math.abs(c.speed) > 6) { const q = Math.round(c.yaw / (Math.PI / 2)) * (Math.PI / 2), e = wrapA(q - c.yaw); if (Math.abs(e) < 0.22) c.yaw += e * Math.min(1, dt * 2.2); }
  const p = { x: c.x + Math.sin(c.yaw) * c.speed * dt, z: c.z + Math.cos(c.yaw) * c.speed * dt }, want = Math.abs(c.speed * dt);
  city.collide(p, Math.max(M.wid, 1.8) * 0.6, 0);
  if (p.hit && p.hit.tag !== 'tree') { const got = Math.hypot(p.x - c.x, p.z - c.z), lost = Math.abs(c.speed);
    if (want > 0.001 && got > want * 0.45) { c.speed *= 0.93; c.bump = 0; }   // scraping along a wall: slide, don't stop dead
    else { c.speed *= -0.25; c.bump = lost; } } else c.bump = 0;
  c.x = p.x; c.z = p.z; c.spin += c.speed * dt / 0.38;
  c.root.position.set(c.x, 0, c.z); c.root.rotation.y = c.yaw; c.body.rotation.z = -c.steer * clamp(c.speed / M.speed, -1, 1) * (M.lean || 0.06); c.body.rotation.x = -fwd * (M.kind === 'bike' ? 0.05 : 0.02);
  c.wheels.forEach((w, k) => { w.children[0].rotation.x = c.spin; if (k < 2) w.rotation.y = c.steer * 0.45; });
}

/* ---------------- input: keyboard + mouse + touch (website on desktop and phones) ---------------- */
export class Input {
  constructor(el, opts = {}) {
    this.k = new Set(); this.mx = 0; this.my = 0; this.look = { dx: 0, dy: 0 }; this.fire = false; this.touch = matchMedia('(pointer:coarse)').matches; this.btn = {};
    // this.map (optional) turns a pressed key into the default key of the action it is bound to ('' = unbound). this.capture grabs the next key (for rebinding).
    this.map = null; this.capture = null; const tr = (code) => (this.map && code in this.map ? this.map[code] : code);
    addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || opts.ignoreKey?.(e)) return; if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; } const c = tr(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code) || c !== e.code) e.preventDefault(); if (!c) return; this.k.add(c); if (opts.onKey) opts.onKey(c); });
    addEventListener('keyup', (e) => { const c = tr(e.code); if (c) this.k.delete(c); });
    addEventListener('blur', () => this.k.clear());
    // mouse look: pointer lock on click (desktop)
    el.addEventListener('mousedown', (e) => { if (this.touch) return; if (document.pointerLockElement !== el && opts.lock !== false) el.requestPointerLock?.(); if (e.button === 0) this.fire = true; if (e.button === 2) this.btn.aim = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2) this.btn.aim = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (document.pointerLockElement === el) { this.look.dx += e.movementX; this.look.dy += e.movementY; } else if (e.buttons & 1 && opts.dragLook) { this.look.dx += e.movementX; this.look.dy += e.movementY; } });
    // touch: Laser Tag twin sticks. MOVE (left) and AIM/LOOK (right) sit at fixed home spots and follow your thumb if you
    // press away from them; the FIRE joystick sits right above the aim stick (drag = turn + shoot that way, hold the middle =
    // closest target, quick tap = short burst). Radial dead zone rescaled so the stick answers as soon as you leave it.
    this.twin = true; this.fireStick = !!opts.fire; this.st = {}; this.mv = null; this.aim = null; this.fs = null; this.quick = 0; this.ftap = { t0: 0, max: 0 };
    const R = 56, FIRE_R = 46, GAP = 128;
    const LIFT = opts.lift || 0;   // games with a bottom item bar raise the right-hand sticks above it
    const home = (side) => side === 'move' ? { x: 96, y: innerHeight - 110 } : side === 'fire' ? { x: innerWidth - 96, y: innerHeight - 110 - GAP - LIFT } : { x: innerWidth - 96, y: innerHeight - 110 - LIFT };
    this.home = home;
    const from = (t, o) => { const dx = t.clientX - o.x, dy = t.clientY - o.y, raw = Math.min(1, Math.hypot(dx, dy) / R), m = raw < 0.14 ? 0 : (raw - 0.14) / 0.86, a = Math.atan2(dy, dx); return { dx: Math.cos(a) * m, dy: Math.sin(a) * m, m }; };
    const fireZone = (x, y) => { if (!this.fireStick) return false; const f = home('fire'), a = home('aim'), df = Math.hypot(x - f.x, y - f.y); return df < FIRE_R + 26 && df < Math.hypot(x - a.x, y - a.y); };
    el.addEventListener('touchstart', (e) => { e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.clientX >= innerWidth / 2 && !this.st.fire && fireZone(t.clientX, t.clientY)) { const f = home('fire'); this.st.fire = { id: t.identifier, x: f.x, y: f.y, cx: t.clientX, cy: t.clientY }; this.fs = from(t, this.st.fire); this.ftap.t0 = performance.now(); this.ftap.max = this.fs.m; continue; }
        const side = t.clientX < innerWidth / 2 ? 'move' : 'aim';
        // swipe look: a drag anywhere on the right half turns the camera directly (only the stick's own spot acts as a stick)
        if (side === 'aim' && opts.swipeLook && !this.st.aim && Math.hypot(t.clientX - home('aim').x, t.clientY - home('aim').y) > 70) { this.st.aim = { id: t.identifier, swipe: true, lx: t.clientX, ly: t.clientY, x: t.clientX, y: t.clientY, cx: t.clientX, cy: t.clientY }; continue; }
        if (!this.st[side]) { const h = home(side), near = Math.hypot(t.clientX - h.x, t.clientY - h.y) < 90, o = near ? h : { x: t.clientX, y: t.clientY }; this.st[side] = { id: t.identifier, x: o.x, y: o.y, cx: t.clientX, cy: t.clientY }; const v = from(t, this.st[side]); if (side === 'move') this.mv = v; else this.aim = v; }
      } this.drawSticks(); }, { passive: false });
    el.addEventListener('touchmove', (e) => { e.preventDefault();
      for (const t of e.changedTouches) for (const side of ['move', 'aim', 'fire']) { const s = this.st[side]; if (s && s.id === t.identifier && s.swipe) { const k = opts.swipeLook; this.look.dx += (t.clientX - s.lx) * k; this.look.dy += (t.clientY - s.ly) * k * 0.8; s.lx = t.clientX; s.ly = t.clientY; continue; } if (s && s.id === t.identifier) { s.cx = t.clientX; s.cy = t.clientY; const v = from(t, s); if (side === 'move') this.mv = v; else if (side === 'aim') this.aim = v; else { this.fs = v; this.ftap.max = Math.max(this.ftap.max, v.m); } } }
      this.drawSticks(); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) for (const side of ['move', 'aim', 'fire']) { const s = this.st[side]; if (s && s.id === t.identifier) { delete this.st[side]; if (side === 'move') this.mv = null; else if (side === 'aim') this.aim = null; else { this.fs = null; if (performance.now() - this.ftap.t0 < 220 && this.ftap.max < 0.4) this.quick = Math.max(this.quick, 0.28); } } } this.drawSticks(); };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    this.dom = {}; for (const side of ['move', 'aim', 'fire']) { if (side === 'fire' && !this.fireStick) continue; const d = document.createElement('div'); d.className = 'ck-stick ' + side; d.innerHTML = `<i>${side === 'fire' ? 'FIRE' : ''}</i><b>${side === 'move' ? 'MOVE' : side === 'aim' ? (opts.aimLabel || 'AIM') : ''}</b>`; document.body.appendChild(d); this.dom[side] = d; }
    addEventListener('resize', () => this.drawSticks()); this.drawSticks();
  }
  drawSticks() {
    for (const side in this.dom) { const d = this.dom[side], s0 = this.st[side], s = s0 && s0.swipe ? null : s0, h = s || this.home(side), r = side === 'fire' ? 46 : 58, lim = r - 4;
      d.style.left = h.x - r + 'px'; d.style.top = h.y - r + 'px'; d.classList.toggle('on', !!s);
      const dx = s ? clamp(s.cx - s.x, -lim, lim) : 0, dy = s ? clamp(s.cy - s.y, -lim, lim) : 0; d.firstChild.style.transform = `translate(${dx}px,${dy}px)`; }
  }
  // Laser Tag first-person turn curve: sign * |x|^1.3 * 3.4 rad/s. Returns turn rates from the AIM stick and the FIRE stick.
  stickTurn() { let yaw = 0, pitch = 0; for (const v of [this.aim, this.fs]) { if (v && v.m > 0.12) { yaw += Math.sign(v.dx) * Math.pow(Math.abs(v.dx), 1.3) * 3.4; pitch += Math.sign(v.dy) * Math.pow(Math.abs(v.dy), 1.3) * 1.3; } } return { yaw, pitch }; }
  // bind an on-screen button (hold or tap)
  hold(el, name) { const on = (e) => { this.btn[name] = true; e.preventDefault(); e.stopPropagation(); }, off = (e) => { this.btn[name] = false; e.preventDefault(); }; el.addEventListener('touchstart', on, { passive: false }); el.addEventListener('touchend', off); el.addEventListener('touchcancel', off); el.addEventListener('mousedown', on); el.addEventListener('mouseup', off); el.addEventListener('mouseleave', off); }
  tap(el, fn) { const h = (e) => { e.preventDefault(); e.stopPropagation(); fn(); }; el.addEventListener('touchstart', h, { passive: false }); el.addEventListener('click', (e) => { if (!this.touch) h(e); }); }
  // analog move: stick magnitude scales speed (Laser Tag style), keyboard is full speed; normalised to length <= 1
  move() { let x = this.mv ? this.mv.dx : 0, y = this.mv ? this.mv.dy : 0; const k = this.k; if (k.has('KeyA')) x -= 1; if (k.has('KeyD')) x += 1; if (k.has('KeyW') || k.has('ArrowUp')) y -= 1; if (k.has('KeyS') || k.has('ArrowDown')) y += 1; if (!this.keyTurn) { if (k.has('ArrowLeft')) x -= 1; if (k.has('ArrowRight')) x += 1; } const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } return { x, y }; }
  // keyboard turning (Laser Tag: Q / E and the arrow keys turn)
  keyYaw() { const k = this.k; let t = 0; if (k.has('KeyQ') && this.qTurn !== false) t -= 2.4; if (k.has('KeyE') && this.eTurn !== false) t += 2.4; if (this.keyTurn) { if (k.has('ArrowLeft')) t -= 2.4; if (k.has('ArrowRight')) t += 2.4; } return t; }
  takeLook() { const l = { dx: this.look.dx, dy: this.look.dy }; this.look.dx = this.look.dy = 0; return l; }
}

/* ---------------- third person camera ---------------- */
export class ThirdCam {
  constructor(camera, city) { this.c = camera; this.city = city; this.yaw = 0; this.pitch = 0.22; this.dist = 4.6; this.pos = new THREE.Vector3(); this.side = 0.75; this.init = false; }
  update(tx, ty, tz, dt, look, opts = {}) {
    const sens = opts.sens || 0.0032; this.yaw -= look.dx * sens; this.pitch = clamp(this.pitch + look.dy * sens, -0.5, 1.1);
    const dist = opts.dist || this.dist, side = opts.side ?? this.side, h = opts.h || 1.7;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let want = new THREE.Vector3(tx - fx * dist * Math.cos(this.pitch) - rx * side, ty + h + dist * Math.sin(this.pitch), tz - fz * dist * Math.cos(this.pitch) - rz * side);
    // pull in if a building is between player and camera
    if (this.city && this.city.blocked(tx, tz, want.x, want.z, want.y)) { for (let k = 0.9; k > 0.15; k -= 0.1) { const p = new THREE.Vector3(tx + (want.x - tx) * k, want.y, tz + (want.z - tz) * k); if (!this.city.blocked(tx, tz, p.x, p.z, p.y)) { want = p; break; } } }
    if (!this.init) { this.pos.copy(want); this.init = true; } else this.pos.lerp(want, 1 - Math.exp(-dt * (opts.snap || 14)));
    this.c.position.copy(this.pos);
    const a = this.pitch - (opts.level ?? 0.13), at = new THREE.Vector3(this.pos.x + fx * Math.cos(a) * 10, this.pos.y - Math.sin(a) * 10, this.pos.z + fz * Math.cos(a) * 10);
    this.c.lookAt(at);
  }
  forward() { return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; }
}

/* ---------------- minimap (canvas) ---------------- */
export class Minimap {
  constructor(canvas, city, scale = 0.55) { this.cv = canvas; this.g = canvas.getContext('2d'); this.city = city; this.s = scale; }
  // opts: { route(g, s) draws in world space (GPS line), labels: [{x,z,t}] }. Dots with edge:true stick to the rim when off-map.
  draw(px, pz, yaw, dots = [], opts = {}) {
    const g = this.g, W = this.cv.width, H = this.cv.height, s = this.s, c = this.city, Rr = W / 2 - 10;
    g.save(); g.clearRect(0, 0, W, H); g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, W, H);
    g.translate(W / 2, H / 2); g.rotate(yaw + Math.PI); g.translate(-px * s, -pz * s);
    g.fillStyle = '#2f8fc4'; g.fillRect((c.roadC(0) - 900) * s, (c.roadC(0) - 900) * s, 900 * s + c.RW * 0.4 * s, (c.SIZE + 1800) * s);
    g.fillStyle = '#5f6268'; for (const x of c.roadsX) g.fillRect((x - c.RW / 2) * s, c.roadC(0) * s - 50, c.RW * s, c.SIZE * s + 100); for (const z of c.roadsZ) g.fillRect(c.roadC(0) * s - 50, (z - c.RW / 2) * s, c.SIZE * s + 100, c.RW * s);
    g.fillStyle = '#ffffff'; for (const b of c.solids) if (b.tag === 'bldg') g.fillRect(b.x0 * s, b.z0 * s, (b.x1 - b.x0) * s, (b.z1 - b.z0) * s);
    if (opts.zone) { const Z = opts.zone; g.fillStyle = `rgba(255,40,60,${.16 + .08 * Math.sin(performance.now() / 260)})`; g.strokeStyle = 'rgba(255,40,60,.85)'; g.lineWidth = 2; g.beginPath(); g.arc(Z.x * s, Z.z * s, Z.r * s, 0, Math.PI * 2); g.fill(); g.stroke(); }   // police search zone
    if (opts.route) opts.route(g, s);
    for (const d of dots) { let x = d.x * s, z = d.z * s; const dx = x - px * s, dz = z - pz * s, L = Math.hypot(dx, dz); if (d.edge && L > Rr) { x = px * s + dx / L * Rr; z = pz * s + dz / L * Rr; } else if (!d.edge && L > W) continue;
      g.fillStyle = d.c; g.beginPath(); g.arc(x, z, d.r || 3, 0, Math.PI * 2); g.fill(); if (d.ring) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      if (d.icon) { g.save(); g.translate(x, z); g.rotate(-(yaw + Math.PI)); g.font = `${(d.r || 3) * 1.7}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.icon, 0, 1); g.restore(); } }
    g.restore();
    g.fillStyle = '#ffd60a'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, H / 2 - 8); g.lineTo(W / 2 + 6, H / 2 + 6); g.lineTo(W / 2 - 6, H / 2 + 6); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); g.stroke();
    // north marker rides the rim
    const na = yaw + Math.PI - Math.PI / 2, nx = W / 2 + Math.cos(na) * (W / 2 - 12), nz = H / 2 + Math.sin(na) * (W / 2 - 12);
    g.fillStyle = '#120a1c'; g.beginPath(); g.arc(nx, nz, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '900 14px Poppins, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, nz + 1);
  }
}

/* ---------------- shared CSS for HUD bits ---------------- */
export const KIT_CSS = `.ck-stick{position:fixed;width:116px;height:116px;border-radius:50%;background:rgba(10,6,20,.45);border:3px solid rgba(0,230,255,.7);z-index:30;pointer-events:none;opacity:.5;display:none}.ck-stick.on{opacity:.9}body.touch.playing .ck-stick{display:block}.ck-stick i{position:absolute;left:31px;top:31px;width:48px;height:48px;border-radius:50%;background:rgba(0,230,255,.75);font:15px Anton,Impact,sans-serif;color:#fff;display:flex;align-items:center;justify-content:center;font-style:normal}.ck-stick b{position:absolute;left:0;right:0;top:122px;text-align:center;font:700 11px Poppins,sans-serif;color:#fff}.ck-stick.aim{border-color:rgba(255,214,10,.7)}.ck-stick.aim i{background:rgba(255,214,10,.85)}.ck-stick.fire{width:92px;height:92px;border-color:rgba(255,59,85,.9)}.ck-stick.fire i{left:23px;top:23px;width:42px;height:42px;background:rgba(255,59,85,.92)}.ck-stick.fire.on{background:rgba(255,59,85,.35)}.ck-stick.fire.on i{background:#fff;color:#c81e32}body.driving .ck-stick.aim b{display:none}`;
export function injectCss(css) { const s = document.createElement('style'); s.textContent = KIT_CSS + css; document.head.appendChild(s); }

/* ---------------- character creator (used by Dream City) ----------------
   styleEditor(el, look, onChange) draws the option rows; PreviewStage shows the character turning on a lit pad. */
export const STYLE_OPTS = { body: ['male', 'female'], skin: [0, 1, 2, 3, 4, 5], hair: ['twists', 'locs', 'fade', 'long', 'bun', 'ponytail'], hairCol: ['#1d1410', '#5a3218', '#b0302a', '#e8d070', '#38c6c0', '#e8e2d0'], hl: ['#9b59ff', '#ff78c8', '#22e6ff', '#ffd60a', '#1d1410'], eye: ['#3a2010', '#e0a020', '#2a7ad6', '#2a9a5a', '#7a3ae0'], top: ['hoodie', 'tee', 'jacket', 'tank'], topCol: ['#d22b3a', '#2a6fd6', '#111111', '#ffffff', '#2a9d8f', '#9b59ff', '#ffb300', '#ff78c8'], topCol2: ['#e23a5a', '#ffffff', '#ffd60a', '#22e6ff', '#111111'], pants: ['#25304a', '#111111', '#3a2a20', '#7a7a80', '#e8e2d0', '#2a5a3a'], shoes: ['#f4f4f4', '#111111', '#d22b3a', '#ffd60a'], cap: [true, false], capCol: ['#121212', '#d22b3a', '#2a6fd6', '#ffd60a', '#ffffff'], capStyle: ['cap', 'beanie'], capBack: [false, true], bag: [false, true] };
export const STYLE_NAMES = { body: 'Body', skin: 'Skin', hair: 'Hair', hairCol: 'Hair color', hl: 'Highlights', eye: 'Eyes', top: 'Top', topCol: 'Top color', topCol2: 'Logo color', pants: 'Pants', shoes: 'Shoes', cap: 'Cap', capCol: 'Cap color', capStyle: 'Hat style', capBack: 'Cap backwards', bag: 'Backpack' };
const SKIN_SW = ['#3b2414', '#5a3620', '#8a5a3a', '#c68a5e', '#e8b894', '#f3d2b4'];
export function randomLook() { const o = {}; for (const [k, v] of Object.entries(STYLE_OPTS)) o[k] = v[Math.floor(Math.random() * v.length)]; return o; }
export function styleEditor(el, look, onChange) {
  const draw = () => {
    el.innerHTML = Object.entries(STYLE_OPTS).map(([k, opts]) => `<div class="srow"><span>${STYLE_NAMES[k]}</span><div>${opts.map((v) => { const on = look[k] === v; const sw = k === 'skin' ? SKIN_SW[v] : typeof v === 'string' && v[0] === '#' ? v : null; return `<button class="opt ${on ? 'on' : ''} ${k === 'body' ? 'big' : ''}" data-k="${k}" data-v='${JSON.stringify(v)}' ${sw ? `style="background:${sw}"` : ''} aria-label="${STYLE_NAMES[k]} ${v}">${sw ? '' : k === 'body' ? (v === 'male' ? '♂ MALE' : '♀ FEMALE') : v === true ? 'ON' : v === false ? 'OFF' : v}</button>`; }).join('')}</div></div>`).join('') + '<div class="srow"><span></span><div><button class="opt" data-rand="1">🎲 RANDOM</button></div></div>';
    el.querySelectorAll('.opt').forEach((b) => (b.onclick = () => { if (b.dataset.rand) Object.assign(look, randomLook()); else { const k = b.dataset.k, v = JSON.parse(b.dataset.v); if (k === 'body' && look.body !== v) { look.hair = v === 'female' ? 'long' : 'twists'; look.cap = v === 'male' ? look.cap : false; } look[k] = v; } draw(); onChange(look); }));
  };
  draw(); return draw;
}
export const CREATOR_CSS = `.srow{display:flex;align-items:center;gap:8px;margin:5px 0;text-align:left}.srow>span{width:96px;font:700 12px Poppins,sans-serif;opacity:.85;flex:none}.srow>div{flex:1;display:flex;flex-wrap:wrap;gap:4px}.opt{min-width:32px;height:30px;border-radius:8px;border:2px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;font:700 11px Poppins,sans-serif;cursor:pointer;padding:0 8px}.opt.on{border-color:#ffd60a;box-shadow:0 0 0 2px #ffd60a}.opt.big{flex:1;height:44px;font:18px Anton,Impact,sans-serif;letter-spacing:1px}
.creator{position:fixed;inset:0;z-index:45;display:none;pointer-events:none}.creator.on{display:flex}.creator .cpanel{pointer-events:auto;margin-left:auto;width:min(440px,100%);height:100%;overflow:auto;background:rgba(14,8,26,.9);padding:18px 16px calc(18px + env(safe-area-inset-bottom));box-sizing:border-box}
.creator h2{font:34px Anton,Impact,sans-serif;color:#ffd60a;margin:0 0 8px;letter-spacing:1px}.creator .cbtn{display:block;width:100%;margin:10px 0 0;padding:13px;border-radius:14px;border:3px solid #000;background:#ffd60a;color:#120a1c;font:20px Anton,Impact,sans-serif;letter-spacing:1px;cursor:pointer}
.creator input{width:100%;box-sizing:border-box;padding:11px 13px;border-radius:12px;border:2px solid rgba(255,255,255,.3);background:rgba(0,0,0,.35);color:#fff;font:700 15px Poppins,sans-serif;margin:4px 0 8px;user-select:text;-webkit-user-select:text}
@media (max-width:700px){.creator .cpanel{height:56%;margin-top:auto;border-radius:20px 20px 0 0}}`;
export class PreviewStage {
  constructor(scene, camera) { this.scene = scene; this.camera = camera; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.p = null; this.t = 0;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.18, 40), new THREE.MeshStandardMaterial({ color: '#1c1430', metalness: 0.4, roughness: 0.4 })); pad.position.y = 0.09; this.g.add(pad);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.04, 8, 48), new THREE.MeshStandardMaterial({ color: '#ffd60a', emissive: '#ffd60a', emissiveIntensity: 1.2 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.19; this.g.add(ring);
    this.key = new THREE.PointLight('#fff2dc', 25, 12); this.key.position.set(1.5, 3, 2.5); this.g.add(this.key); const rim = new THREE.PointLight('#22e6ff', 18, 10); rim.position.set(-1.8, 2.4, -1.5); this.g.add(rim); }
  show(look, opts = {}, at = { x: 0, z: 0 }) { this.g.position.set(at.x, 40, at.z); if (this.p) this.g.remove(this.p.root); this.p = makePerson(look, opts); this.p.root.position.y = 0.18; if (opts.blaster) holdItem(this.p, opts.blaster); this.g.add(this.p.root); this.g.visible = true; }
  hide() { this.g.visible = false; }
  update(dt) { if (!this.g.visible) return; this.t += dt; this.p.root.rotation.y = Math.sin(this.t * 0.6) * 0.9; animPerson(this.p, 0, dt, false, false);
    const wide = innerWidth > 700, c = this.g.position; this.camera.position.set(c.x + (wide ? 0.85 : 0), c.y + 1.35, c.z + 3.0); this.camera.lookAt(c.x + (wide ? 0.85 : 0), c.y + (wide ? 1.0 : 0.5), c.z); }
}

/* ---------------- traffic: cars follow lanes, turn at intersections, stop for people and cars, honk when stuck ---------------- */
export class Traffic {
  constructor(scene, city, n = 14, seed = 3) {
    this.city = city; this.cars = []; const R = rng(seed), models = Object.keys(CAR_MODELS), cols = ['#e23a5a', '#2a6fd6', '#f2f2f2', '#1c1c22', '#ffb300', '#2a9d8f', '#9b59ff', '#c0c4cc', '#ff78c8'];
    for (let i = 0; i < n; i++) {
      const c = makeCar(models[i % models.length], cols[Math.floor(R() * cols.length)]); scene.add(c.root);
      c.ax = R() < 0.5 ? 'x' : 'z'; c.road = 1 + Math.floor(R() * (city.N - 1)); c.dir = R() < 0.5 ? 1 : -1; c.s = city.roadC(0) + 30 + R() * (city.SIZE - 60);
      c.cruise = 8 + R() * 5; c.speed = c.cruise; c.stuck = 0; c.lastX = null; this.place(c, 0); this.cars.push(c);
    }
  }
  lane(c) { return this.city.roadC(c.road) + (c.ax === 'x' ? 1 : -1) * c.dir * 3.6; }
  place(c, dt) {
    const want = c.ax === 'x' ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI);
    c.yaw = dt ? c.yaw + wrapA(want - c.yaw) * Math.min(1, dt * 6) : want;
    if (c.ax === 'x') { c.x = c.s; c.z = dt ? lerp(c.z, this.lane(c), Math.min(1, dt * 3)) : this.lane(c); } else { c.z = c.s; c.x = dt ? lerp(c.x, this.lane(c), Math.min(1, dt * 3)) : this.lane(c); }
    c.root.position.set(c.x, 0, c.z); c.root.rotation.y = c.yaw;
  }
  // obstacles: [{x,z}] (players on foot, the player's car, NPCs on the road). Returns cars that honked this frame.
  update(dt, obstacles = []) {
    const C = this.city, lo = C.roadC(0) + 10, hi = C.roadC(C.N) - 10, honks = [];
    for (const c of this.cars) {
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      const ahead = (x, z, len = 11, wid = 2.3) => { const dx = x - c.x, dz = z - c.z, f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); return f > 0.5 && f < len && side < wid; };
      let want = c.cruise; for (const o of obstacles) if (ahead(o.x, o.z)) want = 0;
      for (const o of this.cars) if (o !== c && ahead(o.x, o.z, 9)) want = Math.min(want, Math.max(0, o.speed - 1));
      c.speed = lerp(c.speed, want, 1 - Math.exp(-dt * (want < c.speed ? 5 : 1.2)));
      c.stuck = want < 0.5 && obstacles.some((o) => ahead(o.x, o.z)) ? c.stuck + dt : 0;
      if (c.stuck > 1.6) { c.stuck = -2.5; honks.push(c); }
      const prev = c.s; c.s += c.dir * c.speed * dt;
      // crossing an intersection: maybe turn onto the cross street
      for (let k = 0; k <= C.N; k++) { const rc = C.roadC(k), lanePos = rc + (c.ax === 'x' ? 1 : -1) * 0; if ((prev - rc) * (c.s - rc) <= 0 && prev !== c.s) {
        if (Math.random() < 0.35 && k > 0 && k < C.N) { const cross = this.lane(c); c.ax = c.ax === 'x' ? 'z' : 'x'; c.road = k; c.s = cross; c.dir = Math.random() < 0.5 ? 1 : -1; if (c.s < lo + 5 || c.s > hi - 5) c.dir = c.s < 0 ? 1 : -1; break; } } }
      if (c.s > hi) { c.dir = -1; c.s = hi; } if (c.s < lo) { c.dir = 1; c.s = lo; }
      this.place(c, dt); c.spin += c.speed * dt / 0.38; c.wheels.forEach((w) => w.children.forEach((m) => (m.rotation.x = c.spin)));
    }
    return honks;
  }
}

/* ---------------- city sound: synthesized ambience (no audio files) ----------------
   City hum, nearby engine drone that follows the closest car, honks, footsteps on the street, gulls + waves near the beach,
   distant crowd murmur. start() must run from a tap or click. */
export class CityAudio {
  constructor() { this.on = localStorage.getItem('ck_sound') !== '0'; this.ac = null; this.t = 0; }
  start() {
    if (this.ac || !this.on) return; try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const ac = this.ac, master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination); this.master = master;
    const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = 0.98 * b + 0.02 * (Math.random() * 2 - 1); d[i] = b * 6; }
    const loop = (f, q, g) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; const gg = ac.createGain(); gg.gain.value = g; s.connect(fl); fl.connect(gg); gg.connect(master); s.start(); return gg; };
    this.hum = loop(180, 0.6, 0.18); this.crowd = loop(900, 1.2, 0.0); this.waves = loop(420, 0.4, 0.0);
    const so = ac.createOscillator(), sg = ac.createGain(); so.type = 'triangle'; so.frequency.value = 700; sg.gain.value = 0; so.connect(sg); sg.connect(master); so.start(); this.sir = so; this.sirG = sg; this.sirV = 0;
    const o = ac.createOscillator(), og = ac.createGain(), of = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 48; of.type = 'lowpass'; of.frequency.value = 260; og.gain.value = 0; o.connect(of); of.connect(og); og.connect(master); o.start(); this.eng = o; this.engG = og;
  }
  toggle() { this.on = !this.on; localStorage.setItem('ck_sound', this.on ? '1' : '0'); if (this.ac) this.master.gain.value = this.on ? 0.55 : 0; else if (this.on) this.start(); return this.on; }
  blip(f0, f1, dur, type = 'square', vol = 0.06, delay = 0) { if (!this.ac || !this.on) return; const ac = this.ac, t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02); }
  siren(v) { this.sirV = v; }
  honk(dist = 10) { const v = Math.max(0.01, 0.09 * (1 - Math.min(1, dist / 60))); this.blip(392, 392, 0.32, 'square', v); this.blip(330, 330, 0.32, 'square', v * 0.8); }
  step() { this.blip(140 + Math.random() * 40, 60, 0.05, 'triangle', 0.035); }
  gull() { const f = 1400 + Math.random() * 500; this.blip(f, f * 0.6, 0.25, 'sine', 0.03); this.blip(f * 0.9, f * 0.5, 0.3, 'sine', 0.025, 0.3); }
  // listener: {x,z}; carDist: distance to the closest moving car; carSpeed; beach: 0..1; people: count nearby; mySpeed: player car speed (m/s) or 0
  update(dt, o) {
    if (!this.ac || !this.on) return; this.t += dt; const k = Math.min(1, dt * 3);
    const near = Math.max(0, 1 - o.carDist / 30), mine = o.mySpeed || 0;
    this.engG.gain.value += ((mine > 0.5 ? 0.12 : near * 0.07) - this.engG.gain.value) * k;
    this.eng.frequency.value += ((mine > 0.5 ? 45 + mine * 3.2 : 40 + o.carSpeed * 2.5) - this.eng.frequency.value) * k;
    this.crowd.gain.value += (Math.min(0.08, o.people * 0.012) - this.crowd.gain.value) * k;
    this.waves.gain.value += (o.beach * 0.22 - this.waves.gain.value) * k;
    if (o.beach > 0.3 && Math.random() < dt * 0.25) this.gull();
    if (this.sir) { this.sirG.gain.value += (this.sirV * 0.07 - this.sirG.gain.value) * k; this.sir.frequency.value = 760 + Math.sin(this.t * Math.PI * 1.3) * 300; }
    if (Math.random() < dt * 0.05) this.honk(40 + Math.random() * 60);   // distant city honks
    if (o.walking) { this.stepT = (this.stepT || 0) + dt * o.walking; if (this.stepT > 0.34) { this.stepT = 0; this.step(); } }
  }
}

/* ---------------- talking NPCs: speech bubbles + optional browser voices ----------------
   People near you say things on their own, pairs chat with each other, and you can talk to someone (E / TALK).
   Voices use the browser's speech synthesis when the player turns NPC VOICES on (off by default). */
export class Chatter {
  constructor(lines) { this.lines = lines; this.voices = localStorage.getItem('ck_voices') === '1'; this.cool = 0; this.active = []; }
  toggleVoices() { this.voices = !this.voices; localStorage.setItem('ck_voices', this.voices ? '1' : '0'); if (!this.voices) try { speechSynthesis.cancel(); } catch (e) {} return this.voices; }
  bubble(person, text, secs = 3.2) {
    if (person._bub) { person.root.remove(person._bub); }
    const cw = Math.min(1100, Math.max(420, text.length * 22 + 60)), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(text, cw, 110, '#ffffff', '#120a1c', '700 38px Poppins, sans-serif'), depthTest: false }));
    s.scale.set(cw / 260, 110 / 260, 1); s.position.y = 2.45; s.renderOrder = 9; person.root.add(s); person._bub = s; this.active.push({ person, t: secs });
  }
  say(person, text, opts = {}) {
    this.bubble(person, text, opts.secs || Math.max(2.4, text.length * 0.07));
    if (this.voices && 'speechSynthesis' in window) try { const u = new SpeechSynthesisUtterance(text); u.rate = 1 + ((person.phase || 0) % 0.4) - 0.2; u.pitch = person.look && person.look.body === 'female' ? 1.35 : 0.85 + ((person.phase || 0) % 0.3); u.volume = opts.vol ?? 0.8; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
  }
  pick(kind) { const L = this.lines[kind] || this.lines.idle; return L[Math.floor(Math.random() * L.length)]; }
  // people: [{p (person), x, z}] ; player {x,z}
  update(dt, people, player, ctx = 'idle') {
    for (let i = this.active.length - 1; i >= 0; i--) { const a = this.active[i]; a.t -= dt; if (a.t <= 0) { if (a.person._bub) { a.person.root.remove(a.person._bub); a.person._bub = null; } this.active.splice(i, 1); } }
    this.cool -= dt; if (this.cool > 0) return;
    // someone close to you says something
    let best = null, bd = 9; for (const q of people) { const d = Math.hypot(q.x - player.x, q.z - player.z); if (d < bd && !q.p._bub) { bd = d; best = q; } }
    if (best && Math.random() < 0.5) { this.say(best.p, this.pick(ctx === 'danger' ? 'danger' : 'greet'), { vol: 0.6 }); this.cool = 5 + Math.random() * 4; return; }
    // two people near each other chat
    for (let t = 0; t < 6; t++) { const a = people[Math.floor(Math.random() * people.length)]; if (!a || Math.hypot(a.x - player.x, a.z - player.z) > 40) continue;
      const b = people.find((q) => q !== a && Math.hypot(q.x - a.x, q.z - a.z) < 6); if (b) { const conv = this.lines.convo[Math.floor(Math.random() * this.lines.convo.length)]; this.bubble(a.p, conv[0]); setTimeout(() => this.bubble(b.p, conv[1]), 1800); this.cool = 4 + Math.random() * 3; return; } }
    this.cool = 2;
  }
  nearest(people, player, r = 3) { let best = null, bd = r; for (const q of people) { const d = Math.hypot(q.x - player.x, q.z - player.z); if (d < bd) { bd = d; best = q; } } return best; }
}

/* ---------------- car dealership: glass showroom with display cars, pylon sign, asphalt lot, stalls, lights, flags ----------------
   Fills a city block (x0,z0,B). Showroom sits at the back; returns stall spots for the lot cars, the showroom door and the exit. */
export function buildDealership(scene, city, x0, z0, B, opts = {}) {
  const name = opts.name || 'DREAM MOTORS', accent = opts.accent || '#ffd60a', g = new THREE.Group(); scene.add(g);
  const M = (c, r = 0.6, m = 0, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, extra));
  const box = (w, h, d, mat, x, y, z, solid) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); if (solid) city.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h + y - h / 2, 'bldg'); return m; };
  const cx = x0 + B / 2;
  // asphalt lot + curb
  box(B - 1, 0.08, B - 1, M('#2f3137', 0.92), cx, 0.29, z0 + B / 2);
  const line = M('#f2f2f2', 0.8);
  // stalls: 3 rows x 5
  const stalls = [];
  for (let row = 0; row < 3; row++) for (let c = 0; c < 5; c++) {
    const x = x0 + 7 + c * ((B - 14) / 4), z = z0 + 9 + row * 11; stalls.push({ x, z, yaw: row === 1 ? Math.PI : 0 });
    for (const sx of [-1, 1]) box(0.14, 0.02, 5.6, line, x + sx * 1.55, 0.34, z);
    if (row < 2) box(3.2, 0.02, 0.14, line, x, 0.34, z + 5.5);
  }
  // showroom: polished floor, glass curtain walls with mullions, solid back wall, roof + overhang, fascia sign
  const sw = Math.min(36, B - 10), sd = 14, sh = 6.5, sz0 = z0 + B - sd - 5, sz1 = sz0 + sd;
  box(sw, 0.2, sd, M('#e9eaee', 0.15, 0.2), cx, 0.38, sz0 + sd / 2);
  box(sw, sh, 0.4, M('#f4f4f2', 0.8), cx, sh / 2 + 0.3, sz1, true);                       // back wall
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe8f5', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  const frame = M('#e8e8ea', 0.35, 0.6);
  const pane = (w, x, z, rotY) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, sh - 0.6), glass); p.position.set(x, sh / 2, z); p.rotation.y = rotY; g.add(p); };
  // front glass wall with a 5 m door gap in the middle
  for (let x = -sw / 2; x < sw / 2 - 0.1; x += 3) { const xc = cx + x + 1.5; if (Math.abs(xc - cx) < 2.5) continue; pane(3, xc, sz0, 0); }
  for (let x = -sw / 2; x <= sw / 2 + 0.01; x += 3) box(0.18, sh - 0.4, 0.18, frame, cx + x, sh / 2 + 0.1, sz0);
  city.solid(cx - sw / 2, sz0 - 0.2, cx - 2.5, sz0 + 0.2, sh, 'bldg'); city.solid(cx + 2.5, sz0 - 0.2, cx + sw / 2, sz0 + 0.2, sh, 'bldg');
  for (const sx of [-1, 1]) { for (let z = 0; z < sd; z += 3.5) pane(3.5, cx + sx * sw / 2, sz0 + z + 1.75, Math.PI / 2); for (let z = 0; z <= sd; z += 3.5) box(0.18, sh - 0.4, 0.18, frame, cx + sx * sw / 2, sh / 2 + 0.1, sz0 + z); city.solid(cx + sx * sw / 2 - 0.2, sz0, cx + sx * sw / 2 + 0.2, sz1, sh, 'bldg'); }
  box(sw + 0.4, 0.22, sd + 0.4, frame, cx, 0.42, sz0 + sd / 2);
  box(sw + 3, 0.5, sd + 3, M('#ffffff', 0.5), cx, sh + 0.55, sz0 + sd / 2 - 1.2);           // roof slab with front overhang
  box(sw + 3, 1.4, 0.3, M('#15151b', 0.4), cx, sh + 0.3, sz0 - 2.6);                         // fascia
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(22, sw - 4), 1.15), new THREE.MeshBasicMaterial({ map: textTex(name, 1024, 128, '#15151b', accent) })); sign.position.set(cx, sh + 0.3, sz0 - 2.77); sign.rotation.y = Math.PI; g.add(sign);
  for (const sx of [-1, 1]) box(0.35, sh, 0.35, frame, cx + sx * 2.6, sh / 2 + 0.3, sz0 - 2.3);   // entrance columns
  // ceiling light panels, reception desk, plants
  for (let k = -1; k <= 1; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(6, 1), new THREE.MeshBasicMaterial({ color: '#fffbe8' })); l.rotation.x = Math.PI / 2; l.position.set(cx + k * 9, sh + 0.28, sz0 + sd / 2); g.add(l); }
  box(4, 1.1, 1, M('#ffffff', 0.3), cx, 0.85, sz1 - 2.5); box(4.2, 0.08, 1.2, M(accent, 0.4), cx, 1.44, sz1 - 2.5);
  const brand = new THREE.Mesh(new THREE.PlaneGeometry(8, 1), new THREE.MeshBasicMaterial({ map: textTex(name, 1024, 128, '#f4f4f2', '#15151b') })); brand.position.set(cx, 3.8, sz1 - 0.22); brand.rotation.y = Math.PI; g.add(brand);
  for (const sx of [-1, 1]) { box(0.7, 0.8, 0.7, M('#d9d4c8', 0.8), cx + sx * (sw / 2 - 1.2), 0.8, sz1 - 1.2); const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), M('#3f8f3a', 0.9)); leaf.position.set(cx + sx * (sw / 2 - 1.2), 1.8, sz1 - 1.2); g.add(leaf); }
  // two display cars on turntables inside the showroom
  const display = [];
  for (const [k, dx] of [[0, -8], [1, 8]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.12, 40), M('#cfd3da', 0.2, 0.6)); t.position.set(cx + dx, 0.54, sz0 + sd / 2 - 0.5); g.add(t); display.push({ x: cx + dx, z: sz0 + sd / 2 - 0.5, turntable: t }); }
  // pylon sign at the front corner
  const px = x0 + 2.5, pz = z0 + 2.5;
  box(0.9, 9, 0.9, M('#15151b', 0.4), px, 4.8, pz, true);
  const pan = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 0.5), M('#15151b', 0.4)); pan.position.set(px, 8.6, pz); g.add(pan);
  for (const r of [0, Math.PI]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.9), new THREE.MeshBasicMaterial({ map: textTex(name, 512, 224, '#15151b', accent, '900 72px Impact, Anton, sans-serif') })); f.position.set(px, 8.6, pz + (r ? 0.26 : -0.26)); f.rotation.y = r ? 0 : Math.PI; g.add(f); }
  const sub = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.8), new THREE.MeshBasicMaterial({ map: textTex(opts.tagline || 'NEW · CERTIFIED PRE-OWNED', 512, 96, accent, '#15151b', '800 34px Poppins, sans-serif'), side: THREE.DoubleSide })); sub.position.set(px, 7.05, pz - 0.26); sub.rotation.y = Math.PI; g.add(sub);
  // lot light poles + feather flags along the street
  for (const [lx, lz] of [[x0 + 2, z0 + 20], [x0 + B - 2, z0 + 20], [x0 + 2, z0 + 36], [x0 + B - 2, z0 + 36], [cx, z0 + 3]]) { box(0.16, 7.5, 0.16, M('#3a3d44', 0.5, 0.6), lx, 4, lz); box(1.6, 0.18, 0.5, M('#2a2c31', 0.4, 0.5), lx, 7.8, lz); const led = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.4), new THREE.MeshBasicMaterial({ color: '#fffbe8' })); led.rotation.x = Math.PI / 2; led.position.set(lx, 7.69, lz); g.add(led); }
  const fc = [accent, '#e23a5a', '#22c6ff', '#ffffff'];
  for (let k = 0; k < 7; k++) { const fx = x0 + 6 + k * ((B - 12) / 6), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4), M('#cccccc')); pole.position.set(fx, 2.3, z0 + 1); g.add(pole);
    const fsh = new THREE.Shape(); fsh.moveTo(0, 0); fsh.quadraticCurveTo(0.9, 0.2, 0.75, 2.6); fsh.quadraticCurveTo(0.2, 2.9, 0, 2.8); fsh.closePath(); const fl = new THREE.Mesh(new THREE.ShapeGeometry(fsh), M(fc[k % 4], 0.7, 0, { side: THREE.DoubleSide })); fl.position.set(fx, 1.4, z0 + 1); fl.rotation.y = Math.PI / 2; g.add(fl); }
  return { group: g, stalls, display, door: { x: cx, z: sz0 - 1.5 }, front: { x: cx, z: z0 - 4 }, showroom: { x0: cx - sw / 2, x1: cx + sw / 2, z0: sz0, z1: sz1 } };
}

/* ---------------- police + wanted level (shared) ----------------
   Officers patrol sidewalks, patrol cars drive with light bars. Crimes add stars (0-5). While wanted, officers run you down
   and patrol cars chase (more units at higher stars, extra cars spawn at 3+). From 2 stars officers fire stun-tasers
   (you freeze for a moment). Caught = BUSTED (onBusted callback). Stars drop one at a time when no cop has seen you
   for a while (longer at higher stars). Officers only ever arrest. */
const PD_LOOK = { skin: 1, hair: 'fade', top: 'jacket', topCol: '#1b2a4a', pants: '#1b2a4a', shoes: '#0b0b0d', cap: true, capCol: '#1b2a4a', chain: false };
export function makeCopCar(label = 'POLICE') {
  const c = makeCar('sedan', '#f4f4f4');
  // black lower doors + hood stripe, light bar, POLICE text on the doors
  const P = PROFILES.sedan, W = P[1], belt = P[6];
  const black = new THREE.MeshStandardMaterial({ color: '#111216', roughness: 0.4, metalness: 0.4 });
  for (const sx of [-1, 1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 2.1), black); d.position.set(sx * (W / 2 + 0.035), 0.62, -0.05); c.body.add(d);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.32), new THREE.MeshBasicMaterial({ map: textTex(label, 512, 96, 'rgba(0,0,0,0)', '#111216', '900 70px Impact, Anton, sans-serif'), transparent: true })); t.position.set(sx * (W / 2 + 0.05), 0.83, -0.05); t.rotation.y = sx * Math.PI / 2; c.body.add(t); }
  const bar = new THREE.Group(); bar.position.set(0, P[14] + 0.1, -0.35); c.body.add(bar);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.32), black); bar.add(base);
  const red = new THREE.MeshStandardMaterial({ color: '#ff1a2a', emissive: '#ff1a2a', emissiveIntensity: 0.2 }), blue = new THREE.MeshStandardMaterial({ color: '#1a5aff', emissive: '#1a5aff', emissiveIntensity: 0.2 });
  const L = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.13, 0.3), red); L.position.set(-0.3, 0.1, 0); bar.add(L); const Rr = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.13, 0.3), blue); Rr.position.set(0.3, 0.1, 0); bar.add(Rr);
  c.lights = { red, blue }; c.isCop = true; return c;
}
export class Police {
  constructor(scene, city, opts = {}) {
    this.scene = scene; this.city = city; this.opts = opts; this.stars = 0; this.heat = 0; this.unseen = 0; this.cool = 0; this.officers = []; this.cars = []; this.t = 0; this.taser = []; this.stun = 0; this.arrestT = 0; this.label = opts.label || 'POLICE';
    for (let i = 0; i < (opts.foot ?? 6); i++) this.addOfficer(city.randomSidewalk());
    for (let i = 0; i < (opts.cars ?? 3); i++) this.addCar(city.randomRoadPoint(), true);
  }
  addOfficer(at) { const p = makePerson(PD_LOOK); const badge = new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), new THREE.MeshStandardMaterial({ color: '#e8c14a', metalness: 1, roughness: 0.3 })); badge.position.set(-0.09, 0.5, 0.155); p.hips.add(badge); p.root.position.set(at.x, 0.25, at.z); this.scene.add(p.root); const o = { p, x: at.x, z: at.z, tx: at.x, tz: at.z, cd: 1 + Math.random() * 2, extra: false }; this.officers.push(o); return o; }
  // street routing: follow the road grid intersection to intersection; drive straight only with a clear short line
  route(c, T) {
    const C = this.city, N = C.N, RW = C.RW, rc = C.roadC, B = C.B + RW, lo = rc(0), hi = rc(N);
    const idx = (v) => Math.max(0, Math.min(N, Math.round((v - lo) / B))), clampR = (v) => Math.max(lo, Math.min(hi, v));
    if (Math.hypot(T.x - c.x, T.z - c.z) < 28 && !C.blocked(c.x, c.z, T.x, T.z, 0.5)) return T;
    // goal = the road point nearest the target (the target may be on a sidewalk or inside a block)
    const gi = idx(T.x), gj = idx(T.z), gx = clampR(T.x), gz = clampR(T.z);
    const G = Math.abs(T.x - rc(gi)) < Math.abs(T.z - rc(gj)) ? { x: rc(gi), z: gz, v: true } : { x: gx, z: rc(gj), v: false };
    const i = idx(c.x), j = idx(c.z), onV = Math.abs(c.x - rc(i)) < RW * 0.6, onH = Math.abs(c.z - rc(j)) < RW * 0.6;
    if (!onV && !onH) return Math.abs(c.x - rc(i)) < Math.abs(c.z - rc(j)) ? { x: rc(i), z: c.z } : { x: c.x, z: rc(j) };   // off-road: back to the street
    const node = (a, b) => ({ x: rc(a), z: rc(b) }), sg = (v) => (v > 0 ? 1 : -1);
    if (onV && onH) {   // at an intersection: go straight down the goal's street, or step toward it
      if (G.v && Math.abs(G.x - rc(i)) < 1) return Math.abs(G.z - rc(j)) < B ? G : node(i, j + sg(G.z - rc(j)));
      if (!G.v && Math.abs(G.z - rc(j)) < 1) return Math.abs(G.x - rc(i)) < B ? G : node(i + sg(G.x - rc(i)), j);
      const ti = idx(G.x), tj = idx(G.z), di = ti - i, dj = tj - j;
      if (!di && !dj) return G;
      const alongX = Math.abs(di) > Math.abs(dj) || (Math.abs(di) === Math.abs(dj) && Math.abs(Math.sin(c.yaw)) > Math.abs(Math.cos(c.yaw)));
      return alongX && di ? node(i + sg(di), j) : dj ? node(i, j + sg(dj)) : node(i + sg(di), j);
    }
    if (onV) {   // on a north-south street between two intersections
      const j0 = Math.floor((c.z - lo) / B), j1 = Math.min(N, j0 + 1);
      if (G.v && Math.abs(G.x - rc(i)) < 1 && G.z >= rc(j0) - 1 && G.z <= rc(j1) + 1) return G;
      const cost = (jj) => Math.abs(idx(G.x) - i) + Math.abs(idx(G.z) - jj) + (Math.cos(c.yaw) * (rc(jj) - c.z) < 0 ? 0.6 : 0);
      return cost(j0) <= cost(j1) ? node(i, Math.max(0, j0)) : node(i, j1);
    }
    const i0 = Math.floor((c.x - lo) / B), i1 = Math.min(N, i0 + 1);   // on an east-west street
    if (!G.v && Math.abs(G.z - rc(j)) < 1 && G.x >= rc(i0) - 1 && G.x <= rc(i1) + 1) return G;
    const cost = (ii) => Math.abs(idx(G.x) - ii) + Math.abs(idx(G.z) - j) + (Math.sin(c.yaw) * (rc(ii) - c.x) < 0 ? 0.6 : 0);
    return cost(i0) <= cost(i1) ? node(Math.max(0, i0), j) : node(i1, j);
  }
  addCar(at, patrol, extra = false) { const c = makeCopCar(this.label); c.x = at.x; c.z = at.z; c.yaw = Math.random() * 6.28; this.scene.add(c.root); c.patrol = patrol; c.extra = extra; c.wp = this.city.randomRoadPoint(); this.cars.push(c); driveCar(c, { gas: 0, brake: 0, steer: 0 }, 0.001, this.city); return c; }
  knock(o) { if (o.down > 0) return; o.down = 9; o.p.root.rotation.x = -Math.PI / 2; o.p.root.position.y = 0.45; }
  crime(stars, why) { const before = this.stars; this.stars = Math.min(5, Math.max(this.stars, 0) + stars); this.unseen = 0; this.lastKnown = null; if (this.stars > before && this.opts.onCrime) this.opts.onCrime(this.stars, why); }
  clear() { this.stars = 0; this.unseen = 0; for (const c of this.cars.filter((x) => x.extra)) this.scene.remove(c.root); this.cars = this.cars.filter((x) => !x.extra); for (const o of this.officers.filter((x) => x.extra)) this.scene.remove(o.p.root); this.officers = this.officers.filter((x) => !x.extra); }
  // anything a player hits: returns {kind:'officer'|'car', unit} when x,z is within r of a police unit
  hitTest(x, z, r = 0.8) { for (const o of this.officers) if (!(o.down > 0) && Math.hypot(o.x - x, o.z - z) < r) return { kind: 'officer', unit: o }; for (const c of this.cars) if (Math.hypot(c.x - x, c.z - z) < r + 1.4) return { kind: 'car', unit: c }; return null; }
  // player: {x, z, inCar, car}; returns events {busted, tased, siren}
  update(dt, player) {
    this.t += dt; const C = this.city, ev = { siren: 0 }, W = this.stars;
    this.stun = Math.max(0, this.stun - dt); this.cool = Math.max(0, this.cool - dt);
    // light bars flash when chasing
    for (const c of this.cars) { const on = (W > 0 && (c.chasing || c.extra || c.parked > 0)) || c.lightsOn, ph = Math.sin(this.t * 14) > 0; c.lights.red.emissiveIntensity = on ? (ph ? 2.5 : 0.1) : 0.15; c.lights.blue.emissiveIntensity = on ? (ph ? 0.1 : 2.5) : 0.15; }
    // reinforcements at 3+ stars
    if (W >= 4 && this.cars.filter((c) => c.extra).length < Math.max(1, W - 4) && Math.random() < dt * 0.12) { let at; do at = C.randomRoadPoint(); while (Math.hypot(at.x - player.x, at.z - player.z) < 70); this.addCar(at, false, true); }
    if (W >= 3 && this.officers.filter((o) => o.extra).length < Math.max(1, W - 2) && Math.random() < dt * 0.15) { let at; do at = C.randomSidewalk(); while (Math.hypot(at.x - player.x, at.z - player.z) < 45 || Math.hypot(at.x - player.x, at.z - player.z) > 90); const o = this.addOfficer(at); o.extra = true; }
    let seen = false, near = 1e9;
    // police only know where you are while someone can see you; otherwise they search around your last known position
    if (W > 0 && !this.lastKnown) this.lastKnown = { x: player.x, z: player.z };
    const LK = this.lastKnown || { x: player.x, z: player.z }, hot = (this.unseen || 0) < 2, searchR = 30 + 8 * W;
    // they notice what's in front of them: a vision cone, not eyes in the back of the head
    const inView = (x, z, yaw, range, fov) => { const dx = player.x - x, dz = player.z - z, d = Math.hypot(dx, dz); if (d > range) return false; if (d < 6) return true; return Math.abs(wrapA(Math.atan2(dx, dz) - yaw)) < fov / 2; };
    const searchPt = (o) => { if (!o.sp || Math.hypot(o.sp.x - o.x, o.sp.z - o.z) < 6) { const a = Math.random() * 6.28, r = Math.random() * searchR * .7; o.sp = { x: LK.x + Math.cos(a) * r, z: LK.z + Math.sin(a) * r }; } return o.sp; };
    // officers on foot
    for (const o of this.officers) {
      if (o.down > 0) { o.down -= dt; if (o.down <= 0) { if (o.extra) { this.scene.remove(o.p.root); o.gone = true; } else { o.p.root.rotation.x = 0; } } continue; }
      if (o.ctrl) continue;   // walking up for a traffic stop: the stop script drives this officer
      const dx = player.x - o.x, dz = player.z - o.z, d = Math.hypot(dx, dz), sees = W > 0 && !player.aboveStreet && inView(o.x, o.z, o.p.root.rotation.y, 35, 2.0) && !C.blocked(o.x, o.z, player.x, player.z);
      if (sees) { seen = true; near = Math.min(near, d); }
      let tx, tz, sp;
      if (W > 0 && (sees || (hot && d < 60))) { tx = player.x; tz = player.z; sp = 5.2; }
      else if (W > 0 && Math.hypot(LK.x - o.x, LK.z - o.z) < 110) { const q = searchPt(o); tx = q.x; tz = q.z; sp = 3.4; }
      else { if (Math.hypot(o.tx - o.x, o.tz - o.z) < 1) { const s = C.randomSidewalk(); if (Math.hypot(s.x - o.x, s.z - o.z) < 60) { o.tx = s.x; o.tz = s.z; } } tx = o.tx; tz = o.tz; sp = 1.4; }
      const mx = tx - o.x, mz = tz - o.z, md = Math.hypot(mx, mz) || 1, stop = W > 0 && d < 1.2;
      if (!stop) { const p = { x: o.x + (mx / md) * sp * dt, z: o.z + (mz / md) * sp * dt }; C.collide(p, 0.35); o.x = p.x; o.z = p.z; }
      o.p.root.position.set(o.x, C.groundAt(o.x, o.z), o.z); o.p.root.rotation.y = Math.atan2(mx, mz); animPerson(o.p, stop ? 0 : sp, dt, W >= 2 && sees && d < 14);
      // stun-taser from 2 stars
      o.cd -= dt;
      if (W >= 4 && sees && d < 30 && o.cd <= 0) { o.cd = (W >= 5 ? 0.9 : W >= 4 ? 1.25 : 1.7) + Math.random() * 0.8; const from = new THREE.Vector3(o.x, 1.3, o.z), v = new THREE.Vector3(dx + (Math.random() - 0.5) * 1.1, 0, dz + (Math.random() - 0.5) * 1.1).normalize().multiplyScalar(34); const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? '#ff2a3a' : '#2a6aff' })); m.position.copy(from); this.scene.add(m); this.taser.push({ m, v, t: 1.6, dmg: 6 + W * 2 }); ev.shots = (ev.shots || 0) + 1; }
      else if (W >= 1 && W < 3 && sees && d < 14 && d > 2 && o.cd <= 0 && !player.inCar) { o.cd = 2.2 + Math.random(); const from = new THREE.Vector3(o.x, 1.3, o.z), v = new THREE.Vector3(dx, 0, dz).normalize().multiplyScalar(30); const m = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffe23a' })); m.position.copy(from); this.scene.add(m); this.taser.push({ m, v, t: 1 }); }
    }
    this.officers = this.officers.filter((o) => !o.gone);
    for (let i = this.taser.length - 1; i >= 0; i--) { const b = this.taser[i]; b.t -= dt; b.m.position.addScaledVector(b.v, dt); const p = b.m.position; if (!player.aboveStreet && Math.hypot(p.x - player.x, p.z - player.z) < (player.inCar ? 1.6 : 0.75) && (b.dmg || !player.inCar)) { if (b.dmg) ev.dmg = (ev.dmg || 0) + b.dmg; else { this.stun = 1.3; ev.tased = true; } b.t = 0; } else if (C.blocked(p.x - b.v.x * dt, p.z - b.v.z * dt, p.x, p.z, 1.3)) b.t = 0; if (b.t <= 0) { this.scene.remove(b.m); this.taser.splice(i, 1); } }
    // patrol cars: wander between road points; chase when wanted
    for (const c of this.cars) {
      if (c.ctrl) continue;
      const dP0 = Math.hypot(player.x - c.x, player.z - c.z);
      // on foot and they caught up: pull over, two officers jump out and chase you on foot
      if (W > 0 && !player.inCar && !player.aboveStreet && dP0 < 16 && !(c.parked > 0) && !c.deployed && (c.chasing || c.extra)) { c.parked = 18; c.deployed = true; for (const sd of [-1, 1]) { const o = this.addOfficer({ x: c.x + Math.cos(c.yaw) * sd * 1.6, z: c.z - Math.sin(c.yaw) * sd * 1.6 }); o.extra = true; o.fromCar = c; } }
      if (c.parked > 0) { c.parked -= dt; if (c.speed > 0.5) driveCar(c, { gas: 0, brake: 1, steer: 0 }, dt, C); else c.speed = 0; if (dP0 > 70 || W === 0) c.parked = 0; continue; }
      if (W === 0) c.deployed = false;
      const dP = Math.hypot(player.x - c.x, player.z - c.z), target = W > 0 && hot && dP < 140 ? player : W > 0 && (c.extra || Math.hypot(LK.x - c.x, LK.z - c.z) < 220) ? searchPt(c) : c.wp; c.chasing = W > 0 && target !== c.wp;
      if (!c.chasing && Math.hypot(c.wp.x - c.x, c.wp.z - c.z) < 8) c.wp = C.randomRoadPoint();
      const goal = this.route(c, target), want = Math.atan2(goal.x - c.x, goal.z - c.z), err = wrapA(want - c.yaw), d = Math.hypot(target.x - c.x, target.z - c.z);
      const turning = Math.abs(err) > 0.5 && Math.abs(c.speed) > 11;   // ease off for corners instead of sliding into buildings
      const gas = turning ? 0 : c.chasing ? (d > 7 ? 1 : 0.2) : 0.45, brake = turning ? 0.6 : c.chasing && d < 5 ? 1 : 0;
      c.stuck = (c.stuck || 0) + (Math.abs(c.speed) < 1 && gas > 0.3 ? dt : -dt); c.stuck = Math.max(0, c.stuck);
      if (c.stuck > 1.5) { c.rev = 1.2; c.stuck = 0; } if (c.rev > 0) { c.rev -= dt; driveCar(c, { gas: 0, brake: 1, steer: -Math.sign(err) }, dt, C); }
      else driveCar(c, { gas: c.chasing ? gas * (Math.abs(c.speed) > 22 ? .55 : .9) : Math.min(gas, Math.abs(c.speed) < 9 ? 1 : 0), brake, steer: clamp(err * 1.5, -1, 1) }, dt, C);
      if (c.chasing) { const sees = !player.aboveStreet && inView(c.x, c.z, c.yaw, 50, 2.1) && !C.blocked(c.x, c.z, player.x, player.z); if (sees) { seen = true; near = Math.min(near, dP); } ev.siren = Math.max(ev.siren, 1 - Math.min(1, d / 90)); }
      if (player.inCar && player.car && dP < 3.6) { const a = Math.atan2(player.car.x - c.x, player.car.z - c.z); player.car.x += Math.sin(a) * (3.6 - dP) * 0.5; player.car.z += Math.cos(a) * (3.6 - dP) * 0.5; player.car.speed *= 0.85; }
    }
    // arrest: an officer next to you on foot, or a cop car boxing in your stopped car
    if (W > 0) {
      // a cop has to stay on you for a few seconds (longer at 1 star) — a brush past is not an arrest
      const foot = !player.inCar && !player.aboveStreet && this.officers.some((o) => !(o.down > 0) && Math.hypot(o.x - player.x, o.z - player.z) < 1.3);
      const boxed = player.inCar && Math.abs(player.car.speed) < 1.5 && this.cars.some((c) => Math.hypot(c.x - player.x, c.z - player.z) < 4.5);
      this.arrestT = foot || boxed ? this.arrestT + dt : Math.max(0, this.arrestT - dt * 2);
      if (this.arrestT > (foot ? (W <= 1 ? 2.2 : 2) : (W <= 1 ? 3 : 3))) { this.arrestT = 0; if (player.ticketable && W <= 1) ev.ticket = true; else ev.busted = true; }
      // losing them: stars drop when no cop has seen you for a while
      if (seen) this.lastKnown = { x: player.x, z: player.z };
      this.unseen = seen ? 0 : this.unseen + dt;
      // out of the search zone and unseen for a bit: they lose you completely; hiding inside it still sheds a star now and then
      const outside = Math.hypot(player.x - LK.x, player.z - LK.z) > searchR;
      if (outside && this.unseen > 3.5 + W * 1.7) { this.stars = 0; this.unseen = 0; this.clear(); ev.lost = true; ev.escaped = true; }
      else if (this.unseen > 9 + W * 3.6) { this.stars--; this.unseen = 0; if (!this.stars) this.clear(); ev.lost = true; }
      ev.searchR = searchR; ev.lastKnown = LK;
    }
    ev.seen = seen; ev.near = near; ev.arrest = this.arrestT; return ev;
  }
}
