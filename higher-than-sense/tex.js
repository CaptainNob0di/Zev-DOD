// Procedural PBR surfaces: every texture in the game is generated here at load.
import * as THREE from 'three';
const N = 512, perm = new Uint8Array(65536);
let s = 1337;
for (let i = 0; i < 65536; i++) { s = (s * 1664525 + 1013904223) >>> 0; perm[i] = s >>> 24; }
const lat = (x, y, p, o) => perm[(((x % p) + p) % p) + (((y % p) + p) % p) * 256 + o * 7919 & 65535] / 255;
export function noise(u, v, p, o = 0) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y); let a = x - xi, b = y - yi;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  const t = lat(xi, yi, p, o), r = lat(xi + 1, yi, p, o), l = lat(xi, yi + 1, p, o), q = lat(xi + 1, yi + 1, p, o);
  return t + (r - t) * a + (l - t) * b + (t - r - l + q) * a * b;
}
export function fbm(u, v, p, n = 5, o = 0) { let a = .5, t = 0, w = 0; for (let i = 0; i < n; i++) { t += a * noise(u, v, p, o + i); w += a; a *= .5; p *= 2; } return t / w; }
const cl = x => x < 0 ? 0 : x > 1 ? 1 : x, sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
// each recipe returns [height, shade r, g, b, roughness]
const R = {
  conc(u, v) { const f = fbm(u, v, 6), g = noise(u, v, 128, 3), pit = sm(.72, .8, noise(u, v, 40, 5)), c = .62 + f * .4 - pit * .25 + g * .06; return [f * .3 + g * .12 - pit * .5, c, c * .98, c * .95, .85]; },
  rust(u, v) { const f = fbm(u, v, 4), k = sm(.62, .8, f) * .85, g = noise(u, v, 100, 2), st = noise(u, 0, 60, 4) * .12; const p = .95 - st - g * .05; return [k * -.35 + k * g * .5, mix(p, .5 + g * .2, k), mix(p, .33 + g * .1, k), mix(p, .22, k), mix(.42, .95, k)]; },
  wood(u, v) { const pl = Math.floor(v * 4), e = Math.abs((v * 4) % 1 - .5), gap = sm(.47, .5, e), w = fbm(u * 1, v * 1 + pl * .13, 4), gr = noise(u * .5, v, 110, pl) * .6 + .4 * Math.sin((v * 60 + w * 14 + pl * 3) * 2) * .5 + .2, c = .62 + gr * .28 + (perm[pl * 17] / 255 - .5) * .2; return [gr * .25 - gap, c * (1 - gap * .8), c * .8 * (1 - gap * .8), c * .6 * (1 - gap * .8), .78]; },
  brush(u, v) { const g = noise(u * .06, v, 200, 1), f = fbm(u, v, 5); const c = .78 + g * .15 + f * .1; return [g * .1, c, c, c, .5 + f * .5]; },
  toast(u, v) { const f = fbm(u, v, 5), h = noise(u, v, 34, 7), h2 = noise(u, v, 90, 8), k = sm(.6, .85, h) * .7 + sm(.65, .9, h2) * .4, c = 1 - k * .4 - f * .3; return [-k + f * .3, c, c * (.88 - f * .15), c * (.72 - f * .2), .95]; },
  paper(u, v) { const f = noise(u, v, 128, 2), l = noise(.1, v, 180, 5), c = .9 + f * .06 - l * .12; return [l * .4, c, c * .97, c * .9, .92]; },
  stone(u, v) { const f = fbm(u, v, 4, 6), r = Math.abs(fbm(u, v, 5, 4, 9) - .5) * 2, k = 1 - sm(0, .06, r), c = .5 + f * .55 - k * .22; return [f * .9 - k * .5, c, c * .98, c * .95, .88]; },
  ice(u, v) { const f = fbm(u, v, 4), r = Math.abs(fbm(u, v, 4, 5, 11) - .5) * 2, k = 1 - sm(0, .05, r), c = .8 + f * .15 + k * .2; return [f * .3 + k * .25, c * .9, c * .97, c, .22 + k * .5 + f * .2]; },
  coral(u, v) { const h = noise(u, v, 48, 6), k = sm(.45, .7, h), f = fbm(u, v, 6), c = .7 + k * .3 + f * .15; return [k * .8, c, c, c, .7]; },
  cloth(u, v) { const a = Math.sin(u * 402) * .5 + .5, b = Math.sin(v * 402) * .5 + .5, f = fbm(u, v, 5), c = .78 + (a * b) * .15 + f * .15; return [(a + b) * .3 + f * .2, c, c, c, .95]; },
  brick(u, v) { const row = Math.floor(v * 12), x = u * 5 + (row % 2) * .5, y = (v * 12) % 1, fx = x % 1, m = Math.max(sm(.44, .48, Math.abs(fx - .5)), sm(.38, .46, Math.abs(y - .5))), g = fbm(u, v, 20, 4), t = perm[(Math.floor(x) % 5 + row * 31) & 65535] / 255, c = .6 + t * .3 + g * .2; return [(1 - m) * .8 + g * .2, mix(c, .72, m), mix(c * .55, .7, m), mix(c * .42, .66, m), .9]; },
};
const texs = {};
function surf(k) {
  if (texs[k]) return texs[k];
  const f = R[k], H = new Float32Array(N * N), a = new Uint8ClampedArray(N * N * 4), r = new Uint8ClampedArray(N * N * 4), n = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, o = f(x / N, y / N); H[i] = o[0]; a.set([o[1] * 255, o[2] * 255, o[3] * 255, 255], i * 4); r.set([255, o[4] * 255, 0, 255], i * 4); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * 2.2, dy = (H[(y + 1) % N * N + x] - H[(y + N - 1) % N * N + x]) * 2.2, l = 1 / Math.hypot(dx, dy, 1); n.set([(-dx * l * .5 + .5) * 255, (-dy * l * .5 + .5) * 255, (l * .5 + .5) * 255, 255], i * 4); }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return texs[k] = { map: mk(a, true), roughnessMap: mk(r), normalMap: mk(n) };
}
export const surfaces = Object.keys(R), warm = surf;
const mats = {};
// mat('rust', 0xff0000, {rough, metal, clear, glow, op, ds, flat})
export function mat(k, color = 0xffffff, o = {}) {
  const key = k + color + JSON.stringify(o); if (mats[key]) return mats[key];
  const C = o.clear || o.sheen ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new C({ color, roughness: o.rough ?? (k === 'plain' ? .5 : 1), metalness: o.metal || 0, ...(k === 'plain' ? {} : surf(k)) });
  if (o.clear) { m.clearcoat = o.clear; m.clearcoatRoughness = .08; }
  if (o.sheen) { m.sheen = o.sheen; m.sheenRoughness = .5; m.sheenColor = new THREE.Color(color).lerp(new THREE.Color(0xffffff), .5); }
  if (o.glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = o.glow; }
  if (o.op) { m.transparent = true; m.opacity = o.op; m.depthWrite = false; }
  if (o.ds) m.side = THREE.DoubleSide;
  if (o.flat) m.flatShading = true;
  return mats[key] = m;
}
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function sign(text, col, bg = '#120a1c', glow = 2.2) {
  const key = 'sign' + text + col + bg; if (mats[key]) return mats[key];
  const t = canvasTex(512, 180, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = col; g.lineWidth = 7; g.strokeRect(14, 14, w - 28, h - 28); g.font = '700 104px "Dela Gothic One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 18; g.fillText(text, w / 2, h / 2 + 6, w - 60); });
  return mats[key] = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: glow, roughness: .3 });
}
export function windowsTex() { // lit skyscraper facade
  return canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#07080f'; g.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 16) for (let x = 4; x < w; x += 16) { const r = Math.random(); g.fillStyle = r < .42 ? '#10131f' : ['#ffd79a', '#ffb765', '#9fd8ff', '#ff8fd0'][r * 40 % 4 | 0]; g.fillRect(x, y, 10, 9); } });
}
