// The tear in the sky behind the falling climber on the title screen and menus, with rubble drifting past it.
import * as THREE from 'three';
export function makeRift(scene, low) {
  const u = { t: { value: 0 }, k: { value: 0 }, b: { value: 0 }, a: { value: 0 }, c: { value: new THREE.Color(0xff7a30) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: 2, vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float t,k,b,a;uniform vec3 c;
float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float bolt(vec2 q,float s,float sd){float w=(n(vec2(q.y*5.+sd,sd))-.5)*.34+(n(vec2(q.y*17.+sd,sd*2.))-.5)*.12+s*q.y*.55;return .0045/(abs(q.x-w)+.004)*smoothstep(1.,.1,abs(q.y));}
void main(){float r=length(p),g=atan(p.x,p.y),y=abs(p.y);
float jag=(n(vec2(p.y*7.,t*.25))-.5)*.16+(n(vec2(p.y*21.,3.+t*.4))-.5)*.05;
float w=.085*pow(max(0.,1.-y*1.25),.7)*(1.+k*.25),d=abs(p.x+jag*.7)-w;
float core=smoothstep(.012,-.02,d),glow=exp(-max(d,0.)*9.)*smoothstep(1.,.25,y),halo=exp(-r*3.1);
float ray=pow(n(vec2(g*5.,t*.18))*.6+n(vec2(g*13.,7.-t*.3))*.4,3.)*exp(-r*1.7)*1.9;
float sw=n(vec2(p.x*9.+t*.6,p.y*5.-t*1.3))*.55+.45;
float seed=floor(t*.45);float L=b*(bolt(p,h(vec2(seed,1.))-.5,seed)+bolt(p.yx,h(vec2(seed,4.))-.5,seed+5.)*.6);
vec3 v=mix(vec3(1.,.55,.2),vec3(1.,.82,.5),sw)*core*(.55+sw*.5)+mix(c,vec3(1.,.55,.2),.35)*glow*.62*sw+c*halo*.2+mix(c,vec3(.55,.35,1.),smoothstep(.1,.9,r))*ray*.8+vec3(.75,.85,1.)*L*1.5;
gl_FragColor=vec4(v*a*smoothstep(1.,.72,r),1.);}` });
  const g = new THREE.Group(), sky = new THREE.Mesh(new THREE.PlaneGeometry(78, 78), m); sky.renderOrder = 3; sky.frustumCulled = false; g.add(sky);
  const N = low ? 26 : 54, rock = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x2a2430, roughness: .9, flatShading: true }), N), R = []; rock.frustumCulled = false; g.add(rock);
  for (let i = 0; i < N; i++) { const a = i * 2.39996, near = i % 9 === 0; R.push({ a, r: near ? 5.5 : 9 + (i * 7.3 % 17), y: (i * 13.7) % 44, s: near ? .1 + (i % 4) * .05 : .22 + (i * .37 % 1) ** 2 * 1.3, v: near ? 7 : 1.5 + (i * .61 % 1) * 4, q: i }); }
  g.visible = false; scene.add(g); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), F = new THREE.Vector3(); let next = 3;
  return { group: g, step(dt, t, on, at, cam, kick, col) {
    g.visible = on; if (!on) { u.a.value = 0; return; } u.t.value = t % 600; u.k.value = kick; u.a.value += (1 - u.a.value) * (1 - Math.exp(-dt * 1.6)); u.c.value.lerp(col, 1 - Math.exp(-dt * 1.5)); if ((next -= dt) < 0) { next = 2.6 + Math.random() * 4; u.b.value = 1; } u.b.value *= Math.exp(-dt * 4.5);
    F.copy(at).sub(cam.position).setY(0).normalize(); sky.position.copy(at).addScaledVector(F, 30); sky.position.y += 4; sky.quaternion.copy(cam.quaternion);
    for (let i = 0; i < N; i++) { const o = R[i]; o.y = (o.y + o.v * dt) % 44; const e = Math.min(1, o.y / 5, (44 - o.y) / 5); P.set(at.x + Math.cos(o.a) * o.r, at.y - 22 + o.y, at.z + Math.sin(o.a) * o.r); E.set(t * .3 + o.q, t * .22 + o.q * 2, o.q); S.set(o.s, o.s * 1.5, o.s * .8).multiplyScalar(Math.max(.001, e)); rock.setMatrixAt(i, M.compose(P, Q.setFromEuler(E), S)); } rock.instanceMatrix.needsUpdate = true;
  } };
}
