/* ZEV main-menu lobby: a rooftop stage floating above the real city (the skyline is the backdrop).
   Your character stands in a neon ring with the crew around them and a car on the roof, searchlights sweep,
   sparks drift, and the camera does a slow cinematic orbit. The DOM half (LOBBY_CSS + markup in each game)
   puts the logo and menu on the left and a player card on the right (stacked on phones).
   Used by Dream City Takeover and Hold the Block. */
import { THREE, makePerson, animPerson, holdItem, textTex } from './citykit.js';

export class MenuLobby {
  // opts: { at: {x,z}, y, yaw (direction the cast faces), title, kicker, accent, accent2 }
  constructor(scene, camera, opts = {}) {
    this.scene = scene; this.camera = camera; this.o = Object.assign({ at: { x: 0, z: 0 }, y: 46, yaw: 0, title: 'GAME', kicker: '', accent: '#ffd60a', accent2: '#ff4fd8' }, opts);
    const g = (this.g = new THREE.Group()); g.position.set(this.o.at.x, this.o.y, this.o.at.z); g.rotation.y = this.o.yaw; g.visible = false; scene.add(g);
    this.t = 0; this.cast = []; this.car = null;
    const A = this.o.accent, A2 = this.o.accent2;
    // roof deck + parapet
    const deck = new THREE.Mesh(new THREE.BoxGeometry(34, 1.2, 26), new THREE.MeshStandardMaterial({ color: '#25222e', roughness: 0.85 })); deck.position.set(0, -0.6, -4); deck.receiveShadow = true; g.add(deck);
    const tiles = new THREE.Mesh(new THREE.PlaneGeometry(33, 25), new THREE.MeshStandardMaterial({ color: '#2f2b3a', roughness: 0.55, metalness: 0.2 })); tiles.rotation.x = -Math.PI / 2; tiles.position.set(0, 0.01, -4); tiles.receiveShadow = true; g.add(tiles);
    const wallM = new THREE.MeshStandardMaterial({ color: '#3a3646', roughness: 0.7 });
    for (const [w, d, x, z] of [[34, 0.4, 0, -17], [0.4, 26, -17, -4], [0.4, 26, 17, -4]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), wallM); m.position.set(x, 0.55, z); g.add(m); }
    // neon trim along the deck edges
    for (const [w, x, z, ry] of [[34, 0, 9, 0], [26, -17, -4, Math.PI / 2], [26, 17, -4, Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: A2 })); m.position.set(x, 0.05, z); m.rotation.y = ry; g.add(m); }
    // helipad with an H
    const pad = new THREE.Mesh(new THREE.CircleGeometry(5.5, 48), new THREE.MeshStandardMaterial({ color: '#1d1b25', roughness: 0.6 })); pad.rotation.x = -Math.PI / 2; pad.position.set(-8, 0.02, -8); g.add(pad);
    const padRing = new THREE.Mesh(new THREE.RingGeometry(5, 5.4, 48), new THREE.MeshBasicMaterial({ color: '#f2f2f2' })); padRing.rotation.x = -Math.PI / 2; padRing.position.set(-8, 0.03, -8); g.add(padRing);
    const H = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: textTex('H', 256, 256, 'rgba(0,0,0,0)', '#f2f2f2', '900 220px Anton, Impact, sans-serif'), transparent: true })); H.rotation.x = -Math.PI / 2; H.position.set(-8, 0.04, -8); g.add(H);
    // the hero ring: glowing floor ring + soft disc
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: A })); this.ring.rotation.x = Math.PI / 2; this.ring.position.y = 0.06; g.add(this.ring);
    this.ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.025, 6, 64), new THREE.MeshBasicMaterial({ color: A2, transparent: true, opacity: 0.8 })); this.ring2.rotation.x = Math.PI / 2; this.ring2.position.y = 0.05; g.add(this.ring2);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ map: radial(A), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; g.add(glow);
    // giant neon sign behind the cast: the game title
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.5), new THREE.MeshBasicMaterial({ map: logoTex(this.o.title, this.o.kicker, A, A2), transparent: true, depthWrite: false })); sign.position.set(2, 7.5, -14); g.add(sign); this.sign = sign;
    for (const sx of [-6, 10]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.25, 6, 0.25), new THREE.MeshStandardMaterial({ color: '#555', metalness: 0.8, roughness: 0.4 })); leg.position.set(sx, 3, -14.3); g.add(leg); }
    // water tower + AC units so it reads as a real roof
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 3.4, 20), new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.9 })); tank.position.set(13, 5, -13); g.add(tank);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.4, 20), new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: 0.9 })); cone.position.set(13, 7.4, -13); g.add(cone);
    for (const [x, z] of [[13, -13], [11.5, -11.5], [14.5, -11.5], [11.5, -14.5], [14.5, -14.5]].slice(1)) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.3, 6), new THREE.MeshStandardMaterial({ color: '#333' })); l.position.set(x, 1.65, z); g.add(l); }
    for (const [x, z] of [[-14, 4], [-14, 1], [14, 5]]) { const ac = new THREE.Mesh(new THREE.BoxGeometry(2, 1.3, 2), new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: 0.5, roughness: 0.5 })); ac.position.set(x, 0.65, z); g.add(ac); const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.05, 20), new THREE.MeshStandardMaterial({ color: '#333' })); fan.position.set(x, 1.33, z); g.add(fan); }
    // searchlights: two beams sweeping the sky
    this.beams = [];
    for (const [x, col] of [[-12, A], [12, A2]]) { const base = new THREE.Group(); base.position.set(x, 0, -12); g.add(base);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1, 16), new THREE.MeshStandardMaterial({ color: '#222', metalness: 0.7 })); can.position.y = 0.5; base.add(can);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 90, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.geometry.translate(0, -45, 0); beam.rotation.x = Math.PI; beam.position.y = 1;
      const piv = new THREE.Group(); piv.position.y = 1; piv.add(beam); beam.position.y = 0; base.add(piv); this.beams.push(piv); }
    // drifting sparks
    const N = 160, pos = new Float32Array(N * 3); this.sp = []; for (let i = 0; i < N; i++) { const s = { x: (Math.random() - 0.5) * 24, y: Math.random() * 9, z: (Math.random() - 0.5) * 16 - 3, v: 0.3 + Math.random() * 0.8 }; this.sp.push(s); }
    this.pg = new THREE.BufferGeometry(); this.pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.pts = new THREE.Points(this.pg, new THREE.PointsMaterial({ color: A, size: 0.16, map: radial('#ffffff'), alphaTest: 0.01, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(this.pts);
    // stage lights
    const key = new THREE.PointLight('#fff2dc', 60, 20); key.position.set(3, 5, 5); g.add(key);
    const rimA = new THREE.PointLight(A2, 45, 16); rimA.position.set(-4, 3, -3); g.add(rimA);
    const rimB = new THREE.PointLight(A, 40, 16); rimB.position.set(5, 2.5, -3); g.add(rimB); this.rims = [rimA, rimB];
  }
  // hero: { look, opts, item }, crew: [{ look, opts, item, aim }], car: a makeCar() result or null
  setCast(hero, crew = [], car = null) {
    for (const c of this.cast) this.g.remove(c.p.root); this.cast = [];
    if (this.car) this.g.remove(this.car.root); this.car = null;
    const spots = [[0, 0, 0], [-2.6, -1.4, 0.35], [2.6, -1.4, -0.35], [-4.6, -3, 0.5], [4.6, -3, -0.5]];
    [hero, ...crew].slice(0, 5).forEach((c, k) => { if (!c) return; const p = makePerson(c.look, c.opts || {}); if (c.item) holdItem(p, c.item); const [x, z, ry] = spots[k]; p.root.position.set(x, 0, z); p.root.rotation.y = ry; this.g.add(p.root); this.cast.push({ p, k, ry, aim: !!c.aim, ph: Math.random() * 6 }); });
    if (car) { this.car = car; car.root.position.set(6.8, 0, -6.5); car.root.rotation.y = -0.7; this.g.add(car.root); }
  }
  show() { this.g.visible = true; }
  hide() { this.g.visible = false; }
  get on() { return this.g.visible; }
  update(dt) {
    if (!this.g.visible) return; this.t += dt; const t = this.t;
    for (const c of this.cast) { animPerson(c.p, 0, dt, c.aim && Math.sin(t * 0.5 + c.ph) > 0.3); c.p.hips.rotation.y = Math.sin(t * 1.1 + c.ph) * 0.12; c.p.root.rotation.y = c.ry + (c.k === 0 ? Math.sin(t * 0.4) * 0.35 : Math.sin(t * 0.3 + c.ph) * 0.12); }
    this.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.04); this.ring2.rotation.z = t * 0.6; this.ring2.material.opacity = 0.5 + Math.sin(t * 2) * 0.3;
    this.beams.forEach((b, k) => { b.rotation.z = Math.sin(t * 0.35 + k * 2) * 0.55; b.rotation.x = -0.35 + Math.cos(t * 0.27 + k) * 0.2; });
    this.rims[0].intensity = 40 + Math.sin(t * 2.2) * 12; this.rims[1].intensity = 36 + Math.cos(t * 1.7) * 10;
    this.sign.material.opacity = Math.random() < 0.01 ? 0.55 : 1; this.sign.visible = innerWidth / innerHeight > 1.15;
    const a = this.pg.attributes.position.array; this.sp.forEach((s, i) => { s.y += s.v * dt; if (s.y > 9) s.y = 0; a[i * 3] = s.x + Math.sin(t + i) * 0.3; a[i * 3 + 1] = s.y; a[i * 3 + 2] = s.z; }); this.pg.attributes.position.needsUpdate = true;
    // cinematic orbit: slow arc in front of the cast, hero framed right of centre on wide screens, centre-top on phones
    const wide = innerWidth / innerHeight > 1.15, ang = Math.sin(t * 0.12) * 0.42, R = wide ? 7.4 : 9.2, h = wide ? 1.55 : 1.9;
    const lp = new THREE.Vector3(Math.sin(ang) * R, h, Math.cos(ang) * R), look = new THREE.Vector3(wide ? -2.1 : 0, wide ? 1.75 : 1.2, 0);
    // shift the look point toward the camera's left so the hero sits on the right third
    const right = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang)); if (wide) look.copy(new THREE.Vector3(0, 1.75, 0).addScaledVector(right, -2.3));
    this.g.localToWorld(lp); this.g.localToWorld(look); this.camera.position.copy(lp); this.camera.lookAt(look);
  }
}
function radial(col) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = 0.55; x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function logoTex(title, kicker, A, A2) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d');
  x.fillStyle = 'rgba(14,8,26,.82)'; roundRect(x, 20, 20, 2008, 472, 40); x.fill();
  x.lineWidth = 10; x.strokeStyle = A2; x.shadowColor = A2; x.shadowBlur = 40; roundRect(x, 20, 20, 2008, 472, 40); x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (kicker) { x.shadowColor = A2; x.shadowBlur = 24; x.fillStyle = '#ffffff'; x.font = '900 70px Anton, Impact, sans-serif'; x.fillText(kicker.toUpperCase(), 1024, 110); }
  x.font = `900 ${kicker ? 250 : 290}px Anton, Impact, sans-serif`; x.shadowColor = A; x.shadowBlur = 50; x.fillStyle = A; x.fillText(title.toUpperCase(), 1024, kicker ? 315 : 265);
  x.shadowBlur = 0; x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.strokeText(title.toUpperCase(), 1024, kicker ? 315 : 265);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

/* rotating news ticker for the lobby */
export function lobbyTicker(el, lines) { let i = 0; const go = () => { el.classList.remove('in'); setTimeout(() => { el.innerHTML = lines[i++ % lines.length]; el.classList.add('in'); }, 250); }; go(); return setInterval(go, 4200); }

export const LOBBY_CSS = `
.lb{position:fixed;inset:0;z-index:40;display:none;pointer-events:none;font-family:Poppins,sans-serif;color:#fff}
.lb.on{display:block}
body:has(.scr.on) .lb,body:has(.creator.on) .lb{display:none!important}
.lb:before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,4,20,.86) 0%,rgba(10,4,20,.55) 34%,rgba(10,4,20,0) 58%),linear-gradient(0deg,rgba(10,4,20,.75) 0%,rgba(10,4,20,0) 26%);pointer-events:none}
.lb-l{position:absolute;left:max(28px,env(safe-area-inset-left));top:0;bottom:0;width:min(440px,44vw);display:flex;flex-direction:column;justify-content:center;gap:10px;padding:52px 0 46px;pointer-events:auto}
.lb-kick{font:800 13px Poppins;letter-spacing:5px;color:var(--a2);text-shadow:0 0 12px var(--a2)}
.lb-logo{font:clamp(54px,7.4vw,104px)/.86 Anton,Impact,sans-serif;letter-spacing:1px;margin:2px 0 4px;background:linear-gradient(180deg,#fff 0%,var(--a) 55%,var(--a3) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 5px 0 #000) drop-shadow(0 0 22px rgba(0,0,0,.4));position:relative}
.lb-logo i{display:block;font-style:normal}
.lb-tag{font:600 13px Poppins;opacity:.88;max-width:380px;margin-bottom:6px}
.lb-menu{display:flex;flex-direction:column;gap:7px;margin-top:4px}
.lbb{position:relative;display:flex;align-items:center;gap:12px;width:100%;padding:12px 16px;border:0;border-left:4px solid transparent;border-radius:6px 14px 14px 6px;background:linear-gradient(90deg,rgba(255,255,255,.12),rgba(255,255,255,.02));color:#fff;font:22px Anton,Impact,sans-serif;letter-spacing:1.5px;text-align:left;cursor:pointer;transition:transform .15s,background .15s,border-color .15s;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.lbb small{display:block;font:600 11px Poppins;letter-spacing:.3px;opacity:.72}
.lbb .ic{width:34px;height:34px;flex:0 0 34px;border-radius:10px;display:grid;place-items:center;font-size:18px;background:rgba(0,0,0,.35)}
.lbb:hover,.lbb:focus-visible{transform:translateX(8px);border-left-color:var(--a);background:linear-gradient(90deg,rgba(255,255,255,.22),rgba(255,255,255,.03));outline:none}
.lbb.main{background:linear-gradient(90deg,var(--a),var(--a3));color:#120a1c;border-left-color:#fff;font-size:30px;padding:14px 18px;box-shadow:0 8px 28px rgba(0,0,0,.45),0 0 30px var(--glow)}
.lbb.main small{color:#120a1c;opacity:.75}.lbb.main .ic{background:rgba(0,0,0,.18)}
.lbb.main:after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%);background-size:250% 100%;animation:lbshine 3.2s infinite;pointer-events:none}
@keyframes lbshine{0%{background-position:150% 0}60%,100%{background-position:-60% 0}}
.lb-r{position:absolute;right:max(24px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:flex-end;gap:10px;pointer-events:auto}
.lb-live{display:inline-flex;align-items:center;gap:8px;font:800 12px Poppins;letter-spacing:1px;padding:7px 12px;border-radius:999px;background:rgba(14,8,26,.7);border:1px solid rgba(255,255,255,.18)}
.lb-live i{width:9px;height:9px;border-radius:50%;background:#7dff6a;box-shadow:0 0 10px #7dff6a;animation:lbpulse 1.4s infinite}.lb-live.off i{background:#888;box-shadow:none;animation:none}
@keyframes lbpulse{50%{opacity:.35}}
.lb-card{min-width:250px;max-width:300px;padding:14px 16px;border-radius:16px;background:rgba(14,8,26,.72);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.lb-card .nm{font:30px/1 Anton,Impact,sans-serif;letter-spacing:1px}.lb-card .sb{font:700 12px Poppins;opacity:.8;margin:3px 0 8px}
.lb-card .st{display:grid;grid-template-columns:1fr 1fr;gap:6px}.lb-card .st div{background:rgba(255,255,255,.07);border-radius:10px;padding:6px 8px;font:600 10px Poppins;opacity:.95}.lb-card .st b{display:block;font:20px Anton,Impact,sans-serif;letter-spacing:.5px;color:var(--a)}
.lb-tick{position:absolute;left:0;right:0;bottom:0;height:34px;display:flex;align-items:center;gap:12px;padding:0 max(20px,env(safe-area-inset-left));background:rgba(0,0,0,.55);border-top:1px solid rgba(255,255,255,.12);font:600 12px Poppins;pointer-events:none}
.lb-tick b{white-space:nowrap;font:14px Anton,Impact,sans-serif;letter-spacing:1px;color:#120a1c;background:var(--a);padding:2px 8px;border-radius:4px}
.lb-tick span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;opacity:0;transform:translateY(6px);transition:.25s}.lb-tick span.in{opacity:1;transform:none}
.lb-top{position:absolute;right:max(20px,env(safe-area-inset-right));top:max(16px,env(safe-area-inset-top));display:flex;gap:8px;pointer-events:auto}
.lb-top button,.lb-top a{border:1px solid rgba(255,255,255,.22);background:rgba(14,8,26,.6);color:#fff;border-radius:12px;padding:8px 12px;font:800 12px Poppins;cursor:pointer;text-decoration:none}
.lb input{width:100%;padding:11px 14px;border-radius:12px;border:2px solid rgba(255,255,255,.25);background:rgba(0,0,0,.45);color:#fff;font:700 15px Poppins;user-select:text;-webkit-user-select:text}
.lb .lbin{opacity:0;transform:translateX(-24px);animation:lbin .55s cubic-bezier(.2,1,.3,1) forwards}
@keyframes lbin{to{opacity:1;transform:none}}
@media (max-aspect-ratio:23/20){
  .lb:before{background:linear-gradient(0deg,rgba(10,4,20,.92) 0%,rgba(10,4,20,.6) 46%,rgba(10,4,20,0) 66%),linear-gradient(180deg,rgba(10,4,20,.6) 0%,rgba(10,4,20,0) 20%)}
  .lb-l{left:16px;right:16px;width:auto;top:auto;bottom:calc(env(safe-area-inset-bottom) + 44px);justify-content:flex-end;gap:6px}
  .lb-logo{font-size:clamp(44px,13vw,70px);position:fixed;top:calc(env(safe-area-inset-top) + 84px);left:16px;right:16px;text-align:center}
  .lb-kick{display:none}
  .lb-tag{display:none}.lbb{padding:9px 12px;font-size:18px}.lbb.main{font-size:24px;padding:11px 14px}.lbb small{display:none}.lbb .ic{width:28px;height:28px;flex-basis:28px;font-size:15px}
  .lb-r{left:0;right:0;top:calc(env(safe-area-inset-top) + 48px);bottom:auto;align-items:center;flex-direction:row;justify-content:center}.lb-card{display:none}
  .lb-top{top:calc(env(safe-area-inset-top) + 12px)}
}
@media (max-height:460px) and (min-aspect-ratio:23/20){.lb-l{gap:5px;padding:40px 0 34px}.lb-kick{display:none}.lb input{padding:6px 12px;font-size:13px}.lb-logo{font-size:46px}.lb-tag{display:none}.lbb{padding:6px 12px;font-size:17px}.lbb small{display:none}.lbb.main{font-size:21px;padding:8px 14px}.lbb .ic{width:26px;height:26px;flex-basis:26px}.lb-card{display:none}.lb-tick{height:28px}}
@media (max-height:780px) and (min-height:461px) and (min-aspect-ratio:23/20){.lb-logo{font-size:clamp(50px,6.4vw,86px)}.lbb{padding:9px 14px}.lbb.main{padding:11px 16px}.lb-l{gap:8px}}
`;
