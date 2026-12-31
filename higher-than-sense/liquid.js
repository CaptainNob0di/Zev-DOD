// Everything wet, sticky, molten or wobbly. One shader, many recipes: the surface moves by itself, gives way under your feet, drips over edges and catches the sky.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, PI, max, min, abs, hypot } = Math, LOW = self.matchMedia?.('(pointer:coarse)').matches, V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), NE = 6;
const T = { value: 0 }, PX = { value: 800 }, FEET = { value: new THREE.Vector4(0, -999, 0, 0) }, EV = { value: Array.from({ length: NE }, () => new THREE.Vector4(0, -999, 0, -99)) }, ES = { value: new Array(NE).fill(0) };
// thin and deep: colour where it is shallow and where it is thick. amp, freq, speed: idle swell. goo: 0 rings like water, 1 dents like honey.
// flow: how fast and how lumpy it runs down. bub: rising bubbles. sun: light dancing underneath. heat: glows. jig: wobble above height jb. bob: floats up and down
const KINDS = {
  syrup: { thin: 0xc65c0a, deep: 0x421303, amp: .011, freq: 3.1, speed: .55, goo: 1, flow: [.9, 5, .02], bub: .05, lit: .32 },
  honey: { thin: 0xffc02e, deep: 0xd07a06, amp: .011, freq: 2.6, speed: .5, goo: 1, flow: [.7, 5, .022], bub: .2, lit: .5 },
  butter: { thin: 0xf2c850, deep: 0xe0a828, amp: .006, freq: 3, speed: .4, goo: 1, flow: [.6, 6, .015], bub: 0, lit: .12 },
  wax: { thin: 0xfff2cc, deep: 0xf0d79a, amp: .006, freq: 4, speed: .5, goo: 1, flow: [.6, 6, .015], bub: 0, lit: .35 },
  oil: { thin: 0xf0d060, deep: 0xb08a18, amp: .008, freq: 3, speed: .9, goo: .5, flow: [1, 5, .01], bub: .1, lit: .4 },
  tea: { thin: 0xd8742a, deep: 0x5a1f08, amp: .012, freq: 3.2, speed: 1.5, goo: 0, flow: [3, 5, .015], bub: .04, lit: .35 },
  broth: { thin: 0xe08a30, deep: 0x8a3c0c, amp: .012, freq: 3.4, speed: 1.4, goo: .1, flow: [3, 5, .015], bub: .5, lit: .35 },
  pour: { thin: 0xd8742a, deep: 0x8a340c, amp: 0, freq: 1, speed: 1, goo: 0, flow: [13, .75, .2], bub: 0, lit: .7 },
  water: { thin: 0xc4eef2, deep: 0x1f7f9c, amp: .015, freq: 3.4, speed: 1.9, goo: 0, flow: [5, 6, .012], bub: 0, sun: .5, lit: .15 },
  lava: { thin: 0xff6a14, deep: 0xff3a06, amp: .02, freq: 2.2, speed: .5, goo: .8, flow: [.8, 4, .03], bub: .35, heat: 1 },
  foam: { thin: 0xffffff, deep: 0xeef6ff, amp: 0, freq: 1, speed: 1, goo: 0, flow: [0, 1, 0], bob: .035, lit: .1, rough: .35 },
};
const VERT = `attribute vec4 wet;varying vec4 vWet;varying vec3 vL,vWp,vWn;uniform float kJig,kJb,kBob;uniform vec3 kFlow;`, COMMON = `uniform float wT,wS[${NE}];uniform vec4 wE[${NE}],wF,kP;
float idle(vec2 q){q*=kP.y;float t=wT*kP.z;float a=sin(q.x+1.7*sin(q.y*.8+t*.7)+t)*.5+sin(q.y*1.3-1.4*sin(q.x*.9-t*.5)+t*.8)*.5;a+=(1.-kP.w)*.4*sin(q.x*2.3+q.y*1.9+sin(q.y*2.9-t)+t*2.2);return a*kP.x;}
float touch(vec3 p){float h=0.;for(int i=0;i<${NE};i++){float a=wT-wE[i].w,s=wS[i];if(a<0.||a>4.||abs(p.y-wE[i].y)>.8)continue;float d=length(p.xz-wE[i].xz);
float ring=.045*sin(d*13.-a*19.)*exp(-pow(d-a*1.35,2.)*2.4)*exp(-a*1.3)*min(1.,a*8.);float dent=.075*(-exp(-d*d*20.)*exp(-a*1.05)+.55*exp(-pow(d-.27-a*.1,2.)*55.)*exp(-a*1.5));h+=s*mix(ring,dent,kP.w);}
if(wF.w>0.&&abs(p.y-wF.y)<.8){float d=length(p.xz-wF.xz);h+=wF.w*mix(.006*sin(d*22.-wT*7.)*exp(-d*2.6),-.03*exp(-d*d*16.)+.016*exp(-pow(d-.36,2.)*60.),kP.w);}return h;}
`;
function wetten(sh, u) {
  Object.assign(sh.uniforms, u); sh.vertexShader = VERT + COMMON + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vWet=wet;vL=position;mat4 wM=modelMatrix;
#ifdef USE_INSTANCING
wM=modelMatrix*instanceMatrix;
#endif
vec3 w0=(wM*vec4(position,1.)).xyz;
if(kJig>0.){float hh=max(0.,position.y-kJb),x=0.;for(int i=0;i<${NE};i++){float a=wT-wE[i].w;if(a>=0.&&a<3.&&distance(w0,wE[i].xyz)<4.)x+=wS[i]*exp(-a*2.1)*sin(a*17.);}float ph=wM[3].x+wM[3].z+position.x*.3;transformed.x+=hh*kJig*(sin(wT*3.3+ph)*.4+x);transformed.z+=hh*kJig*(sin(wT*2.7+ph*1.3)*.4-x*.7);transformed.y+=hh*kJig*.35*sin(wT*5.1+ph);}
transformed.y+=kBob*sin(wT*1.7+position.x*2.3+position.z*3.1);
if(wet.y>0.){float cy=fract(wT*.27+wet.z),go=step(.8,cy),tt=(cy-.8)*3.7*go;if(wet.y<1.5){transformed+=objectNormal*kFlow.z*wet.x*sin(position.y*kFlow.y+wT*kFlow.x+wet.z*20.);transformed.y-=pow(wet.y,6.)*.15*smoothstep(.15,.8,cy)*mix(1.,exp(-tt*9.),go);}else{transformed-=objectNormal*wet.x*smoothstep(.95,1.,cy);transformed.y-=.15*smoothstep(.15,.8,cy)+4.9*tt*tt;}}
else if(kJig==0.)transformed.y+=(1.-wet.w)*(idle(position.xz)+touch(w0));
vWp=(wM*vec4(transformed,1.)).xyz;vWn=normalize(mat3(wM)*objectNormal);`);
  sh.fragmentShader = 'uniform mat4 modelMatrix;uniform vec3 kThin,kDeep;uniform vec4 kQ;uniform vec3 kFlow;varying vec4 vWet;varying vec3 vL,vWp,vWn;\n' + COMMON + 'float wh2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5453);}\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 lit=vec3(0.);{float mob=1.-vWet.w*.6;vec3 wn3=normalize(vWn);vec2 e=vec2(.025,0.);float pool=step(vWet.y,.0001);
float h0=idle(vL.xz);vec3 gl=vec3(idle(vL.xz+e.xy)-h0,0.,idle(vL.xz+e.yx)-h0)/e.x;float t0=touch(vWp);vec3 g=(mat3(modelMatrix)*gl+vec3(touch(vWp+e.xyy)-t0,0.,touch(vWp+e.yyx)-t0)/e.x)*pool*mob*1.5;
g.y+=(1.-pool)*cos(vL.y*kFlow.y+wT*kFlow.x+vWet.z*20.+sin(vL.x*3.+vL.z*4.))*kFlow.z*kFlow.y*1.4;
float th=vWet.y>1.5?.35:clamp(vWet.x*(.8+.35*sin(vL.x*2.1+sin(vL.z*2.7+wT*kP.z*.35)*1.6+wT*kP.z*.2))+(h0+t0)*5.,0.,1.);
float ring=0.;if(kQ.x>0.&&pool>.5){vec2 c=vL.xz*4.2,id=floor(c);float ra=wh2(id);if(ra<kQ.x){float life=fract(wT*(.1+.12*ra)+ra*9.);vec2 q=fract(c)-.5-.2*(vec2(wh2(id+3.),wh2(id+7.))-.5);float d=length(q),r=.05+.17*smoothstep(0.,.85,life),on=step(life,.9);float in_=smoothstep(r,r-.05,d)*on;g.xz-=q/r*in_*.55;ring=smoothstep(.05,0.,abs(d-r))*on;}}
wn3=normalize(wn3-(g-dot(g,wn3)*wn3));normal=normalize((viewMatrix*vec4(wn3,0.)).xyz);
float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.);th=1.-exp(-2.6*th*(.6+.5*nv));vec3 col=mix(kThin,kDeep,th);
if(kQ.y>0.&&pool>.5){vec2 q=vL.xz*3.4;float v=0.,t=wT*.9;for(int i=0;i<3;i++){q=mat2(.8,.6,-.6,.8)*q*1.25+vec2(t*.31,-t*.23);v+=abs(sin(q.x+1.3*sin(q.y+t*.7)));}col+=kQ.y*pow(max(0.,1.-v/2.4),3.)*vec3(.9,1.1,1.);}
col=mix(col,min(vec3(1.),col*1.5+kThin*.25),ring*.6);
if(kQ.z>0.){vec2 q=vL.xz*1.9+vL.y*2.6;float t=wT*.22;float a=sin(q.x+1.9*sin(q.y*1.2+t)+t)*sin(q.y*1.1+1.6*sin(q.x*1.4-t*.8));float hot=mix(.75+.25*a,smoothstep(.06,.4,abs(a)),pool);hot=max(hot,ring);lit=mix(vec3(.35,.02,0.),mix(vec3(1.5,.2,.012),vec3(2.5,.8,.1),hot*hot),hot)*(.85+.15*sin(wT*2.3+q.x));col=mix(vec3(.05,.03,.03),col*.4,hot);roughnessFactor=mix(.85,.3,hot);}
else lit=kThin*kThin*(1.-th)*kQ.w*(.35+.65*pow(1.-nv,2.));
diffuseColor.rgb=col;}`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90=mix(1.,.22,kP.w);') // thick liquids do not turn white when seen side-on
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lit;');
}
const made = {};
export function wet(k, o = {}) { // the material for one kind of liquid
  const key = k + JSON.stringify(o); if (made[key]) return made[key]; const q = { ...KINDS[k] || KINDS.honey, ...o };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: q.rough ?? .07 }), u = { wT: T, wE: EV, wS: ES, wF: FEET, kThin: { value: C(q.thin) }, kDeep: { value: C(q.deep) }, kP: { value: new THREE.Vector4(q.amp, q.freq, q.speed, q.goo) }, kQ: { value: new THREE.Vector4(q.bub || 0, q.sun || 0, q.heat || 0, q.lit || 0) }, kFlow: { value: V(...q.flow) }, kJig: { value: q.jig || 0 }, kJb: { value: q.jb || 0 }, kBob: { value: q.bob || 0 } };
  if (q.op) { m.transparent = true; m.opacity = q.op; } if (q.glow) { m.emissive = C(q.thin); m.emissiveIntensity = q.glow; } m.onBeforeCompile = s => wetten(s, u); m.customProgramCacheKey = () => 'wet'; return made[key] = m;
}
export const jelly = c => { const a = C(c); return wet('jelly', { thin: a.getHex(), deep: a.clone().multiplyScalar(.55).getHex(), amp: 0, freq: 1, speed: 1, goo: 1, flow: [0, 1, 0], bub: 0, lit: .3, jig: .055, jb: -1.55, op: .8, rough: .04 }); }, flame = (c, jb) => wet('flame', { thin: c, deep: c, amp: 0, freq: 1, speed: 3, goo: 1, flow: [0, 1, 0], jig: .55, jb, glow: 6 });
// ---- shapes. wet = (thickness, 0 pool / 0..1 along a drip / 2 falling drop, phase, 1 = held still)
function geo(pos, w, ix, up) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('wet', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix); g.computeVertexNormals(); if (!up(g)) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); } return g; }
export function pool(rx, rz, y, o = {}) { // o.dome: a puddle standing proud. Otherwise it fills a container and climbs its wall a little. o.sq: rounded rectangle
  const R = o.rings || (LOW ? 9 : 13), A = o.seg || (LOW ? 36 : 52), pos = [], w = [], ix = [], X = o.x || 0, Z = o.z || 0;
  for (let i = 0; i <= R; i++) for (let j = 0; j < A; j++) { const f = (i / R) ** .85, a = j / A * PI * 2, c = cos(a), s = sin(a), k = f * (o.sq ? (abs(c) ** o.sq + abs(s) ** o.sq) ** (-1 / o.sq) : 1) * (o.out ? o.out(a) : 1); pos.push(X + c * rx * k, y + (o.dome ? o.dome * Math.sqrt(max(0, 1 - f ** 5)) : .03 * f ** 14), Z + s * rz * k); w.push(o.dome ? (1 - f * f) ** .6 : .3 + .7 * (1 - f ** 4), 0, 0, o.dome ? f ** 5 : f ** 8 * .7); if (i < R) { const n = (j + 1) % A, p = i * A + j, q = i * A + n; ix.push(p, q, p + A, q, q + A, p + A); } }
  return geo(pos, w, ix, g => g.attributes.normal.getY(A * 3) > 0);
}
export function drip(path, W, o = {}) { // a run of liquid over an edge, fat at the end, letting go of a drop now and then. o.a: the way it faces
  const cv = new THREE.CatmullRomCurve3(path.map(p => V(...p))), N = LOW ? 16 : 24, K = LOW ? 7 : 10, pos = [], w = [], ix = [], a = o.a ?? Math.atan2(path.at(-1)[2], path.at(-1)[0]), B = V(-sin(a), 0, cos(a)), out = V(cos(a), .6, sin(a)), ph = o.ph ?? abs(sin(a * 7.3 + path[0][0] * 3)), n = V(0, 0, 0);
  for (let i = 0; i <= N; i++) { const s = i / N, p = cv.getPointAt(s), t = cv.getTangentAt(s); n.crossVectors(B, t).normalize(); if (n.dot(out) < 0) n.negate(); const end = s > .94 ? Math.sqrt(max(0, 1 - ((s - .94) / .06) ** 2)) : 1, q = W * (o.even ? 1 : 1 + .75 * max(0, 1 - s * 4) - .3 * sin(min(1, s * 1.25) * PI) + .4 * Math.exp(-(((s - .9) * 9) ** 2))) * end, H = q * (o.fat || .62) * min(1, .02 + s * 5), sink = W * .16 * max(0, 1 - s * 5); for (let k = 0; k < K; k++) { const b = k / K * PI * 2, u = sin(b); pos.push(p.x + B.x * cos(b) * q + n.x * u * H * (u < 0 ? .5 : 1), p.y - sink + n.y * u * H * (u < 0 ? .5 : 1), p.z + B.z * cos(b) * q + n.z * u * H * (u < 0 ? .5 : 1)); w.push((o.th ?? 1) * (.45 + .3 * max(0, u) + .35 * max(0, 1 - s * 4)), max(.001, s), ph, 1); if (i < N) { const m = (k + 1) % K, c = i * K + k, d = i * K + m; ix.push(c, d, c + K, d, d + K, c + K); } } }
  const g = geo(pos, w, ix, g => { const i = 3 * K + (K / 4 | 0), q = cv.getPointAt(3 / N), v = V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).sub(q); return v.x * g.attributes.normal.getX(i) + v.y * g.attributes.normal.getY(i) + v.z * g.attributes.normal.getZ(i) > 0; }); if (o.drop === 0) return g;
  const e = cv.getPointAt(.97), r = W * (o.drop || .62); return mergeGeometries([g, drop(e.x, e.y, e.z, r, ph)]);
}
export function stream(path, r) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(p => V(...p))), LOW ? 110 : 170, r, LOW ? 9 : 14), c = g.attributes.position.count, w = new Float32Array(c * 4); g.deleteAttribute('uv'); for (let i = 0; i < c; i++) w.set([.55, .3, .4, 1], i * 4); g.setAttribute('wet', new THREE.BufferAttribute(w, 4)); return g; }
export function drop(x, y, z, r, ph) { const g = new THREE.SphereGeometry(r, 8, 6), c = g.attributes.position.count, w = new Float32Array(c * 4); g.scale(1, 1.25, 1); g.translate(x, y, z); g.deleteAttribute('uv'); for (let i = 0; i < c; i++) w.set([r, 2, ph, 1], i * 4); g.setAttribute('wet', new THREE.BufferAttribute(w, 4)); return g; }
export const over = (a, r0, r1, y, len, W, o = {}) => { const c = cos(a), s = sin(a), X = o.x || 0, Z = o.z || 0, P = (r, v) => [X + c * r, v, Z + s * r], l = o.lip || 0; return drip([P(r0, y - .015), P((r0 + r1) / 2, y + .012 + l * .5), P(r1 - .1, y + .012 + l), P(r1, y - .07 + l), P(r1 + (o.in || 0) * .3, y - .3), P(r1 + (o.in || 0), y - len)], W, { ...o, a }); };
export const mesh = (list, m, cast) => { const h = new THREE.Mesh(list.length > 1 ? mergeGeometries(list) : list[0], m); h.receiveShadow = true; h.castShadow = !!cast; return h; };
// ---- steam, or sparks over hot metal
const vap = {};
export function steam(r, y, n = 10, o = {}) {
  const c = o.c ?? 0xffffff, key = c + ':' + (o.s || 1), g = new THREE.BufferGeometry(), a = [], b = []; for (let i = 0; i < n; i++) { const q = i * 2.4, d = Math.sqrt((i + .5) / n) * r; a.push((o.x || 0) + cos(q) * d, y, (o.z || 0) + sin(q) * d); b.push(i / n, (i * .618) % 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(b, 2));
  const spark = !!o.spark, m = vap[key] = vap[key] || new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: spark ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { t: T, px: PX, c: { value: C(c) }, z: { value: o.s || 1 } }, vertexShader: `attribute vec2 k;uniform float t,px,z;varying float f;varying float r;void main(){float l=fract(t*${spark ? '.45' : '.17'}+k.x);vec3 p=position;p.y+=l*${spark ? '1.7' : '2.3'}*z;p.x+=sin(l*5.+k.y*20.+t*.4)*.24*l*z;p.z+=cos(l*4.+k.y*30.)*.24*l*z;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(190.,px*z*${spark ? '.045*(1.-l*.6)' : '(.35+l*.9)'}/-m.z);f=smoothstep(0.,.2,l)*(1.-l)*smoothstep(.8,2.2,-m.z);r=k.y*6.3+l;}`, fragmentShader: `uniform vec3 c;varying float f,r;void main(){vec2 q=gl_PointCoord-.5;${spark ? 'float a=smoothstep(.5,.0,length(q))*2.2;' : 'q=mat2(cos(r),-sin(r),sin(r),cos(r))*q;q.x+=sin(q.y*9.+r*4.)*.07;float a=smoothstep(.46,.05,length(q*vec2(1.25,1.)))*.3;'}gl_FragColor=vec4(c,a*f);}` });
  return new THREE.Points(g, m);
}
// ---- standing water and lava on the ground far below
export function shimmer(m) { const b = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { b?.call(m, s, r); s.uniforms.wT = T; s.vertexShader = 'varying vec3 vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = 'uniform float wT;varying vec3 vQ;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float k=(1.-smoothstep(.12,.42,roughnessFactor))*exp(-length(vViewPosition)*.018);vec2 q=vQ.xz*1.7;float t=wT*1.3;normal=normalize(normal+(viewMatrix*vec4(cos(q.x*1.7+sin(q.y*1.3+t)*1.4+t)+.6*cos(q.x*3.1-q.y*2.3+t*1.7),0.,cos(q.y*1.9-sin(q.x*1.1-t)*1.3+t*.8)+.6*cos(q.y*3.7+q.x*1.9-t*1.4),0.)).xyz*.05*k);}'); }; m.customProgramCacheKey = () => 'shimmer'; return m; }
export const clockIn = s => { s.uniforms.wT = T; s.fragmentShader = 'uniform float wT;\n' + s.fragmentShader; };
// ---- feet, landings and flying drops
let next = 0, sp = null, live = [], lastX = 0, lastZ = 0, was = null; const loc = V(0, 0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), SC = V(1, 1, 1), HOT = { lava: 0xff7a20 };
export const poke = (x, y, z, s) => { EV.value[next].set(x, y, z, T.value); ES.value[next] = s; next = (next + 1) % NE; };
export const inPool = pl => { const p = pl.on && pl.ground; if (!p || !p.pool || !p.M) return null; loc.copy(pl.pos).applyMatrix4(M.copy(p.M).invert()); const q = p.pool, d = hypot((loc.x - (q.x || 0)) / q.r, (loc.z - (q.z || 0)) / (q.rz || q.r)); return d < 1 && d > (q.r0 || 0) / q.r ? q : null; };
export function splash(scene, pos, k, s) { // drops thrown up by a landing: many and quick for water, few and heavy for syrup
  if (!sp) { sp = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ roughness: .08 }), 80); sp.count = 0; sp.frustumCulled = false; scene.add(sp); } const q = KINDS[k], g = q.goo > .4, n = min(g ? 20 : 34, 4 + s * (g ? 16 : 30) | 0), c = C(HOT[k] || q.thin).lerp(C(q.deep), g ? .6 : 0);
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random() * .5, v = (g ? 1.1 : 1.7) * (.4 + Math.random() * .8) * (.6 + s); live.push({ x: pos.x + cos(a) * .2, y: pos.y + .04, z: pos.z + sin(a) * .2, vx: cos(a) * v, vz: sin(a) * v, vy: (g ? 2.5 : 3.6) * (.45 + Math.random() * .7) * (.55 + s * .7), r: (g ? .06 : .04) * (.4 + Math.random() * .9), l: .85, c }); } if (live.length > 80) live.splice(0, live.length - 80);
}
export function flow(now, dt, px, pl, playing) { // once a frame
  T.value = now % 3600; PX.value = px; const q = playing ? inPool(pl) : null; FEET.value.w += ((q ? 1 : 0) - FEET.value.w) * (1 - Math.exp(-dt * 9)); if (q) { FEET.value.x = pl.pos.x; FEET.value.y = pl.pos.y; FEET.value.z = pl.pos.z; if (was !== q || hypot(pl.pos.x - lastX, pl.pos.z - lastZ) > .55) { poke(pl.pos.x, pl.pos.y, pl.pos.z, .55); lastX = pl.pos.x; lastZ = pl.pos.z; } } was = q;
  if (!sp || !live.length && !sp.count) return; live = live.filter(d => (d.l -= dt) > 0); live.forEach((d, i) => { d.vy -= 12 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const r = d.r * min(1, d.l * 6), e = 1 + min(1.2, abs(d.vy) * .12); sp.setMatrixAt(i, M.compose(loc.set(d.x, d.y, d.z), Q.identity(), SC.set(r, r * e, r))); sp.setColorAt(i, d.c); }); sp.count = live.length; sp.instanceMatrix.needsUpdate = true; if (sp.instanceColor) sp.instanceColor.needsUpdate = true;
}
