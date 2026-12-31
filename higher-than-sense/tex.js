// Surfaces. The textures are modelled and rendered in Blender (blender/textures.py); the recipes below are the stand-ins if one cannot be fetched.
import * as THREE from 'three';
const PI2 = Math.PI, N = self.__opts?.n || (self.matchMedia?.('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 8 ? 512 : 1024), perm = new Uint8Array(65536);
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
// noise with separate tiling per axis (for grain, brushing, streaks)
function n2(u, v, pu, pv, o = 0) { const x = u * pu, y = v * pv, xi = Math.floor(x), yi = Math.floor(y); let a = x - xi, b = y - yi; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const L = (i, j) => perm[(((i % pu) + pu) % pu) * 131 + (((j % pv) + pv) % pv) * 257 + o * 7919 & 65535] / 255, t = L(xi, yi), r = L(xi + 1, yi), l = L(xi, yi + 1), q = L(xi + 1, yi + 1); return t + (r - t) * a + (l - t) * b + (t - r - l + q) * a * b; }
function f2(u, v, pu, pv, n = 4, o = 0) { let a = .5, t = 0, w = 0; for (let i = 0; i < n; i++) { t += a * n2(u, v, pu, pv, o + i); w += a; a *= .5; pu *= 2; pv *= 2; } return t / w; }
// tileable cell noise: nearest and second nearest distance, plus a random id
const W = [0, 0, 0]; function cell(u, v, p, o = 0) { const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9, id = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = xi + i, cy = yi + j, r = lat(cx, cy, p, o), q = lat(cx, cy, p, o + 1), d = Math.hypot(cx + r - x, cy + q - y); if (d < a) { b = a; a = d; id = r; } else if (d < b) b = d; } W[0] = a; W[1] = b; W[2] = id; return W; }
const scratch = (u, v, o) => { const w = noise(u, v, 5, o) * .05, a = n2(u + v * 2 + w, v, 3, 240, o), b = n2(u, v + u * 3 + w, 3, 240, o + 3); return Math.max(sm(.93, .97, a), sm(.94, .98, b)) * sm(.45, .7, noise(u, v, 9, o + 5)); };
// each recipe returns [height, shade r, g, b, roughness]
const R = {
  conc(u, v) { const f = fbm(u, v, 5, 7), g = noise(u, v, 256, 3), [d] = cell(u, v, 60, 5), hole = (1 - sm(.1, .2, d)) * sm(.6, .75, noise(u, v, 24, 8)), st = f2(u, v, 14, 2, 4, 6), cr = (1 - sm(0, .012, Math.abs(fbm(u, v, 3, 6, 9) - .5))) * sm(.55, .7, noise(u, v, 4, 4)), c = .74 + (f - .5) * .34 + (g - .5) * .1 - (st - .5) * .16 - hole * .28 - cr * .3; return [f * .35 + g * .1 - hole * .6 - cr * .5, c, c * .985, c * .955, .82 + g * .12]; },
  rust(u, v) { const m = fbm(u, v, 3, 3, 8), f = fbm(u, v, 14, 6), chip = sm(.6, .63, f * .62 + m * .38), halo = sm(.52, .62, f * .62 + m * .38), sc = scratch(u, v, 20), pe = noise(u, v, 200, 2), st = f2(u, v, 40, 3, 4, 4), g = fbm(u, v, 60, 3, 3), dirt = sm(.5, .8, st) * .13 + (1 - m) * .1, p = .93 - dirt + (pe - .5) * .03 + sc * .05, k = chip; return [pe * .03 + (1 - k) * .34 + k * g * .3 - sc * .12, mix(p * (1 - halo * .1), .4 + g * .22, k), mix(p * (1 - halo * .24), .23 + g * .13, k), mix(p * (1 - halo * .36), .15 + g * .07, k), mix(.36 + st * .16 + sc * .2, .95, k)]; },
  wood(u, v) { const pl = Math.floor(v * 5), e = Math.abs((v * 5) % 1 - .5), gap = sm(.475, .497, e), off = lat(pl, 3, 5, 9), U = u + off, w = f2(U, v, 3, 10, 3, pl), ring = Math.sin((v * 26 + w * 5 + off * 9) * 6.28) * .5 + .5, fib = f2(U, v, 6, 180, 3, 11), pore = sm(.74, .86, n2(U, v, 22, 256, 15)), [d] = cell(U, v * 2.5, 2, pl + 20), kn = 1 - sm(.02, .13, d), wear = fbm(u, v, 8, 4, 30), c = (.74 + (fib - .5) * .34 - ring * ring * .13 - pore * .2 + (off - .5) * .22) * (1 - kn * .5) * (1 - gap * .85) * (.86 + wear * .28); return [fib * .3 - pore * .25 - gap * 1.4 + ring * .08, c, c * (.83 - ring * .05), c * (.66 - ring * .08), .62 + fib * .28 + gap * .1]; },
  brush(u, v) { const g = f2(u, v, 3, 220, 2, 1), h = f2(u, v, 8, 256, 1, 7), f = fbm(u, v, 6, 5, 3), sc = scratch(u, v, 40), sp = sm(.7, .8, fbm(u, v, 28, 4, 12)), c = .84 + (g - .5) * .14 + (f - .5) * .14 - sp * .12 + sc * .1; return [g * .1 + h * .05 - sc * .2 - sp * .08, c, c, c, .5 + (f - .5) * .55 + h * .14 + sp * .3]; },
  toast(u, v) { const [d] = cell(u, v, 34, 7), a = d, [e] = cell(u, v, 90, 8), b = e, f = fbm(u, v, 5, 6), g = noise(u, v, 256, 2), p1 = (1 - sm(.12, .42, a)) * sm(.35, .7, noise(u, v, 20, 4)), p2 = 1 - sm(.1, .4, b), br = sm(.42, .72, f), c = 1 - p1 * .36 - p2 * .14 - br * .2 + (g - .5) * .12; return [-p1 * 1.1 - p2 * .4 + f * .3 + g * .1, c, c * (.93 - br * .13), c * (.82 - br * .2), .9 + p1 * .1 - br * .12]; },
  paper(u, v) { const fb = Math.max(f2(u, v, 50, 9, 3, 2), f2(u, v, 9, 50, 3, 5)), f = fbm(u, v, 4, 6, 3), l = n2(u, v, 2, 230, 5), fox = sm(.68, .8, fbm(u, v, 10, 4, 14)), c = .95 + (fb - .5) * .08 - l * .1 - (1 - f) * .08 - fox * .08; return [l * .3 + fb * .2, c, c * (.97 - fox * .05), c * (.9 - fox * .14), .9]; },
  stone(u, v) { const f = fbm(u, v, 4, 7), g = fbm(u, v, 70, 3, 6), r = Math.abs(fbm(u, v, 4, 6, 9) - .5), mk = sm(.42, .62, noise(u, v, 5, 3)), k = (1 - sm(0, .014, r)) * mk, soft = (1 - sm(0, .07, r)) * mk, [d, , id] = cell(u, v, 120, 12), sp = id > .82 ? (1 - sm(.2, .4, d)) : 0, c = .66 + (f - .5) * .5 + (g - .5) * .24 - k * .26 - soft * .07 - sp * .16; return [f * .9 + g * .28 - k * .6, c, c * .985, c * (.95 + f * .02), .8 + g * .16]; },
  ice(u, v) { const f = fbm(u, v, 3, 7), r = Math.abs(fbm(u, v, 3, 7, 11) - .5), k = 1 - sm(0, .011, r), h = (1 - sm(0, .06, r)) * f, [d] = cell(u, v, 44, 17), bub = (1 - sm(.08, .16, d)) * sm(.6, .75, noise(u, v, 8, 2)), fr = sm(.5, .75, fbm(u, v, 9, 6, 21)), c = .74 + f * .16 + k * .2 + h * .16 + bub * .14 + fr * .16; return [f * .35 + k * .2 - bub * .15 + fr * .12, c * (.86 + fr * .1), c * (.96 + fr * .02), c, .1 + fr * .5 + k * .25 + f * .08]; },
  coral(u, v) { const [d, e] = cell(u, v, 46, 6), rim = sm(.0, .22, e - d), cup = 1 - sm(.1, .34, d), f = fbm(u, v, 5, 6), g = noise(u, v, 256, 2), c = .82 + (f - .5) * .34 - cup * .28 + (1 - rim) * .14 + (g - .5) * .1; return [(1 - rim) * .7 - cup * .7 + g * .12 + f * .3, c, c * (1 - cup * .08), c * (1 - cup * .05), .62 + g * .2]; },
  cloth(u, v) { const T = 150, x = u * T, y = v * T, tw = (Math.floor(x) + Math.floor(y)) % 3 === 0 ? 0 : 1, wx = Math.sin((x % 1) * PI2), wy = Math.sin((y % 1) * PI2), t = tw ? wx * .9 + wy * .1 : wy * .75, fz = noise(u, v, 256, 3), f = fbm(u, v, 4, 6), slub = n2(u, v, 9, T, 5) * .5 + n2(u, v, T, 9, 6) * .5, c = .74 + t * .13 + (fz - .5) * .12 + (f - .5) * .26 + (slub - .5) * .16; return [t * .34 + fz * .12 + f * .3, c, c, c, .88 + fz * .1]; },
  drape(u, v) { const a = Math.abs(fbm(u, v, 3, 5, 4) - .5) * 2, b = Math.abs(f2(u, v, 3, 9, 4, 9) - .5) * 2, f = fbm(u, v, 6, 5, 2), w = noise(u, v, 256, 6), c = .9 + (f - .5) * .14 + (w - .5) * .1 - (1 - a) ** 6 * .12; return [(1 - a) ** 3 * -1.5 - (1 - b) ** 4 * .9 + w * .12, c, c, c, .9 + w * .1]; },
  brick(u, v) { const row = Math.floor(v * 12), w = (noise(u, v, 40, 3) - .5) * .05, x = u * 5 + (row % 2) * .5, y = (v * 12) % 1, fx = x % 1, m = Math.max(sm(.455, .485, Math.abs(fx - .5) + w * .3), sm(.4, .455, Math.abs(y - .5) + w)), g = fbm(u, v, 24, 5), h = noise(u, v, 256, 7), id = Math.floor(x) % 5 + row * 31, t = perm[id & 65535] / 255, pit = sm(.68, .78, fbm(u, v, 50, 3, 9)), ef = sm(.6, .8, fbm(u, v, 5, 5, 15)) * .16, c = .54 + t * .26 + (g - .5) * .34 - pit * .14 + ef, mo = .62 + (g - .5) * .3 + h * .06; return [(1 - m) * .9 + g * .4 - pit * .3 + h * .08, mix(c, mo, m), mix(c * .52 + ef, mo * .97, m), mix(c * .4 + ef, mo * .92, m), .86 + h * .1]; },
  skin(u, v) { const f = fbm(u, v, 3, 7), wr = f2(u, v, 5, 60, 4, 3), g = fbm(u, v, 70, 3, 5), sc = scratch(u, v, 60), [d, , id] = cell(u, v, 74, 9), pat = sm(.64, .74, noise(u, v, 6, 7)), bar = id > .55 ? (1 - sm(.12, .3, d)) * pat : 0, c = .74 + (f - .5) * .42 + (g - .5) * .1 + sc * .2 + bar * .22; return [wr * .35 + g * .1 + bar * .7 - sc * .1, c, c * (1.0 + bar * .02), c * (1 - bar * .08), .34 + f * .22 + bar * .4]; },
  sugar(u, v) { const [d, e, id] = cell(u, v, 110, 4), f = fbm(u, v, 6, 5), n = noise(u, v, 256, 6), c = .9 + (id - .5) * .13 + (f - .5) * .12 - (1 - sm(0, .2, e - d)) * .1; return [id * .8 + n * .2 + f * .5 - (1 - sm(0, .2, e - d)) * .3, c, c * .99, c * .965, .3 + n * .55]; },
  salt(u, v) { const w = (fbm(u, v, 12, 4, 3) - .5) * .05, [d, e] = cell(u + w, v + w, 7, 5), rg = 1 - sm(.0, .09, e - d), rg2 = 1 - sm(0, .3, e - d), g = fbm(u, v, 40, 4, 8), f = fbm(u, v, 3, 5, 2), wet = 1 - sm(.47, .6, f + rg2 * .16), c = .82 + rg * .14 + (g - .5) * .2 - wet * .2; return [(rg * .9 + rg2 * .3 + g * .35) * (1 - wet * .92), c, c * .97, c * .94, mix(.55 + g * .3, .04, wet)]; },
};
const NS = 2.2 * N / 512, texs = {};
function surf(k) {
  if (texs[k]) return texs[k];
  const f = R[k], H = new Float32Array(N * N), a = new Uint8ClampedArray(N * N * 4), r = new Uint8ClampedArray(N * N * 4), n = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, o = f(x / N, y / N); H[i] = o[0]; a.set([o[1] * 255, o[2] * 255, o[3] * 255, 255], i * 4); r.set([255, o[4] * 255, 0, 255], i * 4); }
  const q = N >> 7, I = (x, y) => H[((y + N) % N) * N + (x + N) % N]; // baked cavity shading: anything lower than its surroundings gets darker
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, e = (I(x + q, y) + I(x - q, y) + I(x, y + q) + I(x, y - q) + I(x + 3, y + 3) + I(x - 3, y - 3)) / 6 - H[i], k = cl(1 - Math.max(0, e) * 1.5); r[i * 4] = k * 255; for (let c = 0; c < 3; c++) a[i * 4 + c] *= .55 + .45 * k; }
 
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * NS, dy = (H[(y + 1) % N * N + x] - H[(y + N - 1) % N * N + x]) * NS, l = 1 / Math.hypot(dx, dy, 1); n.set([(-dx * l * .5 + .5) * 255, (-dy * l * .5 + .5) * 255, (l * .5 + .5) * 255, 255], i * 4); }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const rt = mk(r); return texs[k] = { map: mk(a, true), roughnessMap: rt, aoMap: rt, normalMap: mk(n) };
}
const FINE = { denim: 'cloth', knit: 'cloth', leather: 'stone', pores: 'conc', hair: 'brush', coils: 'coral' }; // close-up surfaces for climbers, and what stands in for them
export const surfaces = [...Object.keys(R), ...Object.keys(FINE)], warm = async k => { // fetch one set: colour, relief, and occlusion with roughness
  if (texs[k]) return; const dir = N > 512 && !FINE[k] ? '1k' : '512', get = (t, srgb) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const q = new THREE.Texture(i); q.flipY = false; q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 8; if (k === 'denim') q.repeat.set(2, 2); if (srgb) q.colorSpace = THREE.SRGBColorSpace; q.needsUpdate = true; ok(q); }; i.onerror = no; i.src = new URL(`tex/${dir}/${k}_${t}.webp?v=1`, import.meta.url); });
  try { const [a, n, r] = await Promise.all([get('a', true), get('n'), get('r')]); texs[k] = { map: a, normalMap: n, roughnessMap: r, aoMap: r }; } catch { texs[k] = surf(FINE[k] || k); }
};
// Large-scale weathering so no two spots match: uneven colour, grime underneath, smudged shine
function weather(sh) {
  sh.vertexShader = 'attribute float occ;varying float vOc;varying vec3 vO,vN0;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOc=occ;\n#ifdef USE_INSTANCING\nvO=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvO=position;\n#endif\nvN0=normal;');
  sh.fragmentShader = `varying float vOc;varying vec3 vO,vN0;float wh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n` + sh.fragmentShader
    .replace('#include <map_fragment>', '#include <map_fragment>\nfloat w1=wn(vO*.7+3.),w2=wn(vO*2.9+9.),w3=wn(vO*vec3(9.,1.6,9.));float gr=w1*.5+w2*.3+w3*.2;diffuseColor.rgb*=mix(.74,1.14,gr);diffuseColor.rgb*=mix(vec3(.7,.66,.62),vec3(1.),smoothstep(-1.,.25,vN0.y+(gr-.5)*.7));diffuseColor.rgb*=1.-.72*vOc;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*mix(.8,1.25,w2)+smoothstep(.55,.85,wn(vO*5.+vec3(2.,7.,1.)))*.09,.04,1.);');
}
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
  if (o.flat) m.flatShading = true; if (!o.glow && !o.op) m.onBeforeCompile = weather; if (k === 'cloth' || k === 'salt') m.normalScale?.set(.7, .7);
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
