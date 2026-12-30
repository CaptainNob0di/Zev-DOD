// 180 gold stars, scattered over the eight worlds of the main climb. Separate from the 1 to 3 star ratings on the 60 levels.
// Each star has a permanent id and is pinned to one ledge, so it is in the same place for everyone and rides along if the ledge moves.
import * as THREE from 'three';
import { STARS } from './starmap.js';
const { sin, cos, PI, min, max, hypot, exp } = Math, REACH = 1.25, NEAR = 42, CAP = 72;
export const TOTAL = STARS.length;
// refs: a number is a ledge on the main climb, 'd4' is piece 4 of that world's detour, 'n0' is one of its hidden ledges
export const pin = (s, route, worlds) => typeof s.on === 'number' ? route[s.on] : worlds[s.w][s.on[0]][+s.on.slice(1)];
const shape = (R, r) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q); } s.closePath(); return s; };
export function makeStars({ scene, route, worlds, S, store, say, fx, ui, zoneName, low }) {
  const ids = new Set(STARS.map(s => s.id)), all = STARS.map(s => ({ ...s, prop: pin(s, route, worlds), local: new THREE.Vector3(...s.at), pos: new THREE.Vector3(), t: 0 }));
  const clean = v => new Set((Array.isArray(v) ? v : []).filter(i => ids.has(i))); let got = clean(S.stars);
  const size = Array(8).fill(0); for (const s of all) size[s.w]++; const world = w => [all.reduce((n, s) => n + (s.w === w && got.has(s.id) ? 1 : 0), 0), size[w]];
  // two shared shapes, drawn as instances: solid gold for stars still out there, a faint outline for ones already found
  const geo = new THREE.ExtrudeGeometry(shape(.4, .185), { depth: .1, bevelEnabled: true, bevelSize: .035, bevelThickness: .05, bevelSegments: low ? 1 : 2 }); geo.translate(0, 0, -.05);
  const edge = shape(.42, .195); edge.holes.push(new THREE.Path(shape(.35, .16).getPoints())); const ghost = new THREE.ShapeGeometry(edge);
  const gold = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffc21f, metalness: .55, roughness: .24, emissive: 0xff9a08, emissiveIntensity: .95 }), CAP), faint = new THREE.InstancedMesh(ghost, new THREE.MeshBasicMaterial({ color: 0xffe7a8, transparent: true, opacity: .34, side: 2, depthWrite: false }), CAP);
  const hg = new THREE.BufferGeometry(), hp = new Float32Array(CAP * 3); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); const time = { value: 0 }, halo = new THREE.Points(hg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, h: { value: 800 } }, vertexShader: 'uniform float t,h;varying float k;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;k=.8+.2*sin(t*2.4+position.x*3.);gl_PointSize=min(190.,1.55*h/-m.z);}', fragmentShader: 'varying float k;void main(){vec2 p=gl_PointCoord-.5;float r=length(p),g=smoothstep(.5,.0,r);float ray=max(0.,1.-abs(p.x*p.y)*220.)*smoothstep(.5,.05,r);gl_FragColor=vec4(1.,.72,.2,1.)*(g*g*.34+ray*.2)*k;}' }));
  for (const m of [gold, faint, halo]) { m.frustumCulled = false; scene.add(m); } gold.count = faint.count = 0; hg.setDrawRange(0, 0);
  // sparkles: three bursts are enough, because nobody can grab a fourth before the first has faded
  const N = low ? 18 : 34, dirs = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const u = 1 - 2 * (i + .5) / N, a = i * 2.39996, r = Math.sqrt(1 - u * u), k = .6 + (i * 7 % 10) / 16; dirs.set([cos(a) * r * k, u * k, sin(a) * r * k], i * 3); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(dirs, 3)); const bursts = [0, 1, 2].map(() => { const m = new THREE.Points(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 1 } }, vertexShader: 'uniform float a;void main(){float e=1.-pow(1.-a,3.);vec4 m=modelViewMatrix*vec4(position*e*1.9-vec3(0.,a*a*.9,0.),1.);gl_Position=projectionMatrix*m;gl_PointSize=min(40.,90.*(1.-a)/-m.z);}', fragmentShader: 'uniform float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.8,.35,1.)*smoothstep(.5,.0,r)*(1.-a)*1.5;}' })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; }); let bi = 0;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), a = new THREE.Vector3(), b = new THREE.Vector3(), was = new THREE.Vector3(0, -1e4, 0);
  const save = () => { S.stars = STARS.filter(s => got.has(s.id)).map(s => s.id); store(); };
  function take(s) {
    got.add(s.id); save(); const n = got.size, [w, of] = world(s.w), m = bursts[bi++ % 3]; m.position.copy(s.pos); m.material.uniforms.a.value = 0; m.visible = true; fx(w === of);
    if (n === TOTAL) say(`All ${TOTAL} stars. There is nothing up here you have not found.`, 7000); else if (n === 1) say(`Your first star. ${n} of ${TOTAL}.`, 4200); else if (w === of) say(`Every star in ${zoneName(s.w)}. ${w} of ${of}.`, 5000); ui(true);
  }
  return {
    get total() { return got.size; }, world, all, has: id => got.has(id), sync() { got = clean(S.stars); ui(); }, reset() { got = new Set(); save(); ui(); },
    list: () => size.map((of, w) => ({ w, got: world(w)[0], of })),
    // on: the main climb is on screen. pick: this player can collect right now.
    frame(dt, now, y, on, pick, pos, px) {
      gold.visible = faint.visible = halo.visible = on; for (const m of bursts) if (m.visible) { const u = m.material.uniforms.a; u.value = min(1, u.value + dt * 1.5); if (u.value >= 1 || !on) m.visible = false; } if (!on) { was.y = -1e4; return; }
      time.value = now % 600; halo.material.uniforms.h.value = px; let g = 0, f = 0; if (pick) { b.copy(pos); b.y += .85; if (was.distanceToSquared(b) > 150) was.copy(b); }
      for (const s of all) { const p = s.prop; if (Math.abs(p.g.position.y - y) > NEAR || !p.M) continue; s.pos.copy(s.local).applyMatrix4(p.M); const mine = got.has(s.id);
        if (pick && !mine) { a.copy(b).sub(was); const L = a.lengthSq(), k = L ? max(0, min(1, (s.pos.x - was.x) * a.x / L + (s.pos.y - was.y) * a.y / L + (s.pos.z - was.z) * a.z / L)) : 1; a.multiplyScalar(k).add(was); if (a.distanceTo(s.pos) < REACH) { take(s); continue; } }
        const m = mine ? faint : gold, i = mine ? f : g; if (i >= CAP) continue; q.setFromAxisAngle(Y, now * 1.15 + s.pos.x); a.copy(s.pos); if (!mine) { a.y += sin(now * 1.7 + s.pos.z) * .07; hp.set([a.x, a.y, a.z], g * 3); } m.setMatrixAt(i, M.compose(a, q, one)); mine ? f++ : g++; }
      if (pick) was.copy(b); else was.y = -1e4; gold.count = g; faint.count = f; gold.instanceMatrix.needsUpdate = faint.instanceMatrix.needsUpdate = true; hg.attributes.position.needsUpdate = true; hg.setDrawRange(0, g);
    }
  };
}
