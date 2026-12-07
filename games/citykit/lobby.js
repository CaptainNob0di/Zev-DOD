/* Dream City lobby uses an in-world street and the player's saved character and car. */
import { THREE, makePerson, animPerson, holdItem } from './citykit.js?v=44';

export class MenuLobby {
  constructor(scene, camera, { at, y = 0, makeActor = makePerson, effects = true }) {
    this.camera = camera;
    this.makeActor = makeActor;
    this.g = new THREE.Group();
    this.g.name = 'Street lobby';
    this.g.position.set(at.x, y, at.z);
    this.g.visible = false;
    scene.add(this.g);
    this.t = 0;
    this.cast = [];
    this.car = null;
    this.eye = new THREE.Vector3();
    this.target = new THREE.Vector3();
    const key = new THREE.PointLight('#d6e9ff', 21, 11);
    key.position.set(2, 3.2, 3.9);
    this.g.add(key);
    const rim = new THREE.PointLight(effects ? '#ff60ce' : '#ffd6ae', 14, 10);
    rim.position.set(-2.2, 2.35, -2.8);
    this.g.add(rim);
    this.rim = rim;
    this.beams = [];
    if (effects) {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(.95, .022, 6, 50),
        new THREE.MeshBasicMaterial({ color: '#ffd60a' }),
      );
      halo.name = 'Neon stage rings';
      halo.position.y = .045;
      halo.rotation.x = -Math.PI / 2;
      this.g.add(halo);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.46, .014, 6, 50, Math.PI * 1.63),
        new THREE.MeshBasicMaterial({ color: '#eb70ef', transparent: true, opacity: .62, depthWrite: false }),
      );
      ring.position.y = .046;
      ring.rotation.x = -Math.PI / 2;
      this.g.add(ring);
      this.ring = ring;

      const cone = new THREE.ConeGeometry(1.9, 10, 22, 1, true);
      cone.rotateX(Math.PI);
      cone.translate(0, 5, 0);
      for (const [x, z, color] of [[-4.6, -6.9, '#e66edf'], [5.3, -6.2, '#78bfff']]) {
        const light = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({
          color, transparent: true, opacity: .085, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        }));
        light.position.set(x, .08, z);
        light.name = 'Street searchlight';
        this.g.add(light);
        this.beams.push(light);
      }
    }
  }

  setCast(hero, crew = [], car = null) {
    for (const { p } of this.cast) this.g.remove(p.root);
    this.cast = [];
    if (this.car) this.g.remove(this.car.root);
    const spots = [[0, 0, 0], [-1.65, -1.55, .24], [1.55, -1.95, -.29], [-3.3, -4.2, .32], [2.9, -4.6, -.26]];
    [hero, ...crew].slice(0, spots.length).forEach((actor, i) => {
      const [x, z, yaw] = spots[i];
      const p = this.makeActor(actor.look, actor.opts);
      if (actor.item) holdItem(p, actor.item);
      p.root.position.set(x, 0, z);
      p.root.rotation.y = yaw;
      this.g.add(p.root);
      this.cast.push({ p, i, yaw, aim: Boolean(actor.aim) });
    });
    this.car = car;
    if (car) {
      car.root.position.set(3.8, 0, -5.0);
      car.root.rotation.y = -.78;
      this.g.add(car.root);
    }
  }

  show() { this.g.visible = true; }
  hide() { this.g.visible = false; }
  get on() { return this.g.visible; }

  update(dt) {
    if (!this.on) return;
    this.t += dt;
    for (const { p, i, yaw, aim } of this.cast) {
      animPerson(p, 0, dt, aim && Math.sin(this.t * .55 + i) > .5);
      p.hips.rotation.y = Math.sin(this.t * .9 + i) * .09;
      p.root.rotation.y = yaw + Math.sin(this.t * .24 + i) * .14;
    }
    if (this.ring) {
      this.ring.rotation.z = this.t * .17;
      this.ring.material.opacity = .58 + Math.sin(this.t * 2) * .14;
      this.rim.intensity = 14 + Math.sin(this.t * 1.8) * 4;
      this.beams.forEach((light, i) => {
        light.rotation.x = -.17 + Math.cos(this.t * .33 + i) * .22;
        light.rotation.z = (i ? .29 : -.32) + Math.sin(this.t * .42 + i * 2) * .37;
      });
    }
    const wide = innerWidth / innerHeight > 1.15;
    const orbit = Math.sin(this.t * .27) * .6;
    this.eye.set((wide ? -.8 : -.1) + orbit, wide ? 1.58 : 1.72, wide ? 4.45 : 4.95);
    this.target.set(wide ? -1.62 : .12, wide ? 1.2 : .54, 0);
    this.camera.position.copy(this.g.localToWorld(this.eye));
    this.camera.lookAt(this.g.localToWorld(this.target));
  }
}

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
