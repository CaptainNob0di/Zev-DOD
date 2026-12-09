/* Dream City post-processing: bloom so neon signs, lit windows, headlights and street lamps glow.
   The scene renders into an HDR target, the bright parts are blurred at quarter resolution, then everything is
   composited with the renderer's own tone mapping + colour space. Only runs on MEDIUM/HIGH graphics. */
import { THREE } from '../games/citykit/citykit.js?v=46';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export function createBloom(renderer, { samples = 4 } = {}) {
  const size = new THREE.Vector2();
  const opts = { type: THREE.HalfFloatType, depthBuffer: false };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
  const rtA = new THREE.WebGLRenderTarget(4, 4, opts), rtB = new THREE.WebGLRenderTarget(4, 4, opts);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const qScene = new THREE.Scene(); qScene.add(quad);
  const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bright = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, th: { value: 1.0 } }, vertexShader: VERT, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D t; uniform float th; varying vec2 vUv; void main() { vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(th, th + 0.6, l), 1.0); }' });
  const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: VERT, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D t; uniform vec2 dir; varying vec2 vUv; void main() {
      vec3 c = texture2D(t, vUv).rgb * 0.227;
      c += (texture2D(t, vUv + dir * 1.385).rgb + texture2D(t, vUv - dir * 1.385).rgb) * 0.316;
      c += (texture2D(t, vUv + dir * 3.231).rgb + texture2D(t, vUv - dir * 3.231).rgb) * 0.070;
      gl_FragColor = vec4(c, 1.0); }` });
  const comp = new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tBloom: { value: null }, strength: { value: .6 } }, vertexShader: VERT, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tScene; uniform sampler2D tBloom; uniform float strength; varying vec2 vUv;
      void main() { vec3 c = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * strength; gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  comp.toneMapped = true;
  function resize() {
    renderer.getDrawingBufferSize(size);
    if (rtScene.width !== size.x || rtScene.height !== size.y) {
      rtScene.setSize(size.x, size.y);
      const qw = Math.max(2, Math.floor(size.x / 4)), qh = Math.max(2, Math.floor(size.y / 4));
      rtA.setSize(qw, qh); rtB.setSize(qw, qh);
    }
  }
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qScene, qCam); }
  return {
    enabled: true,
    dispose() {
      for (const resource of [rtScene, rtA, rtB, quad.geometry, bright, blur, comp]) resource.dispose();
    },
    // night 0..1: lower threshold + stronger glow after dark, subtle in daylight
    render(scene, camera, night = 0) {
      resize();
      renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
      bright.uniforms.th.value = 1.05 - night * .45; bright.uniforms.t.value = rtScene.texture; pass(bright, rtA);
      for (let i = 0; i < 2; i++) {
        blur.uniforms.t.value = rtA.texture; blur.uniforms.dir.value.set((1 + i) / rtA.width, 0); pass(blur, rtB);
        blur.uniforms.t.value = rtB.texture; blur.uniforms.dir.value.set(0, (1 + i) / rtA.height); pass(blur, rtA);
      }
      comp.uniforms.tScene.value = rtScene.texture; comp.uniforms.tBloom.value = rtA.texture; comp.uniforms.strength.value = .35 + night * .55;
      pass(comp, null);
    },
  };
}

/* Light budget: every lit pixel pays for every light in the scene, even lights switched off in interiors far away.
   All point/spot lights in the main scene become "virtual" (hidden); a fixed pool of real lights (2 point, 1 spot)
   copies the nearest active ones each frame. The light count never changes, so shaders never recompile mid-game. */
export function createLightBudget(scene, camera, { points = 2, spots = 1 } = {}) {
  const pool = { point: [], spot: [] }, virt = new Set(), wp = new THREE.Vector3(), wt = new THREE.Vector3();
  for (let i = 0; i < points; i++) { const l = new THREE.PointLight('#ffffff', 0, 10, 2); l.userData.pool = true; scene.add(l); pool.point.push(l); }
  for (let i = 0; i < spots; i++) { const l = new THREE.SpotLight('#ffffff', 0, 10, 0.6, 0.4, 2); l.userData.pool = true; scene.add(l); scene.add(l.target); pool.spot.push(l); }
  let dirty = true;
  const add0 = THREE.Object3D.prototype.add;
  THREE.Object3D.prototype.add = function (...objs) { for (const o of objs) if (o && (o.isPointLight || o.isSpotLight || (o.children && o.children.length))) dirty = true; return add0.apply(this, objs); };
  function scan() { dirty = false; scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight) && !o.userData.pool) { virt.add(o); o.visible = false; } }); }
  function rootOf(o) { while (o.parent) o = o.parent; return o; }
  const cand = [];
  return {
    get count() { return virt.size; },
    update() {
      if (dirty) scan();
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z; cand.length = 0;
      for (const l of virt) { if (rootOf(l) !== scene) { virt.delete(l); l.visible = true; continue; } l.visible = false; if (!(l.intensity > 0)) continue;
        l.getWorldPosition(wp); const d = Math.hypot(wp.x - cx, wp.y - cy, wp.z - cz), range = l.distance || 60; if (d > range + 45) continue; cand.push({ l, s: d - range * 0.5, x: wp.x, y: wp.y, z: wp.z }); }
      cand.sort((a, b) => a.s - b.s);
      for (const kind of ['point', 'spot']) { const P = pool[kind]; let k = 0;
        for (const c of cand) { if (k >= P.length) break; const l = c.l; if (kind === 'point' ? !l.isPointLight : !l.isSpotLight) continue; const p = P[k++];
          p.position.set(c.x, c.y, c.z); p.color.copy(l.color); p.intensity = l.intensity; p.distance = l.distance; p.decay = l.decay;
          if (kind === 'spot') { p.angle = l.angle; p.penumbra = l.penumbra; l.target.getWorldPosition(wt); p.target.position.copy(wt); p.target.updateMatrixWorld(); } }
        for (; k < P.length; k++) P[k].intensity = 0; }
    },
  };
}
