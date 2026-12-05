/* ZEV gun inspect: the close-up view for a walk-in gun store. The camera moves in on the gun under a showcase light,
   the gun lifts off the rack and turns, and a card shows stats with BUY / EQUIP / AMMO and ◀ ▶ to walk the shelf.
   The store passes { spots: [{ i, name, price, long, wall, mesh, home, rot, at, view }] }. Used by Dream City (DREAM ARMS). */
import { THREE } from './citykit.js?v=33';


/* ---------- close-up inspect ----------
   hooks: { info(spot) -> { owned, equipped, canAfford, stats: [[label, 0..1, text]], desc, ammo }, buy(spot), equip(spot), ammo(spot), close() } */
export const INSPECT_CSS = `
#gInsp{position:fixed;inset:0;z-index:45;display:none;pointer-events:none;font-family:Poppins,sans-serif;color:#fff}
#gInsp.on{display:block}
body.inspecting .hud,body.inspecting .ck-stick,body.inspecting .tbtn,body.inspecting #ckHud,body.inspecting #ckBar,body.inspecting #ckAct,body.inspecting #ckTask,body.inspecting #ckCross,body.inspecting #gpsBar,body.inspecting #chHud,body.inspecting #phNote,body.inspecting #hPhone,body.inspecting #feed,body.inspecting #weap,body.inspecting #hpW,body.inspecting #bar{display:none!important}
#gInsp:before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 38% 45%,transparent 30%,rgba(8,4,16,.65) 75%);pointer-events:none}
#gInsp .gi-card{position:absolute;right:max(18px,env(safe-area-inset-right));top:50%;transform:translateY(-50%);width:min(340px,40vw);padding:16px 18px;border-radius:18px;background:rgba(16,9,28,.86);border:2px solid var(--gi,#b5121b);box-shadow:0 12px 40px rgba(0,0,0,.5);pointer-events:auto;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#gInsp .gi-k{font:800 11px Poppins;letter-spacing:3px;color:var(--gi,#b5121b)}
#gInsp h3{margin:2px 0 2px;font:34px/1 Anton,Impact,sans-serif;letter-spacing:1px}
#gInsp .gi-p{font:26px Anton,Impact,sans-serif;color:#7dff6a;margin:2px 0 6px}
#gInsp .gi-d{font:600 12px Poppins;opacity:.85;margin-bottom:10px}
#gInsp .gi-s{display:grid;grid-template-columns:74px 1fr 46px;gap:6px 8px;align-items:center;font:700 11px Poppins;margin-bottom:12px}
#gInsp .gi-s i{display:block;height:8px;border-radius:5px;background:rgba(255,255,255,.12);overflow:hidden}#gInsp .gi-s i b{display:block;height:100%;background:linear-gradient(90deg,#ffd60a,#ff7a1a)}
#gInsp .gi-s em{font-style:normal;text-align:right;opacity:.8}
#gInsp .gi-b{display:flex;gap:8px;flex-wrap:wrap}
#gInsp button{border:2px solid #000;border-radius:12px;padding:11px 14px;font:18px Anton,Impact,sans-serif;letter-spacing:1px;cursor:pointer;background:#ffd60a;color:#120a1c;flex:1}
#gInsp button.sec{background:rgba(255,255,255,.14);color:#fff;border-color:rgba(255,255,255,.25)}#gInsp button:disabled{opacity:.45}
#gInsp .gi-nav{position:absolute;left:50%;bottom:max(22px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:10px;pointer-events:auto}
#gInsp .gi-nav button{flex:none;width:58px;height:52px;font-size:24px;background:rgba(16,9,28,.8);color:#fff;border-color:rgba(255,255,255,.3)}#gInsp .gi-nav button.x{width:auto;padding:0 18px;font-size:16px}
#gInsp .gi-n{position:absolute;left:max(18px,env(safe-area-inset-left));top:max(18px,env(safe-area-inset-top));font:800 12px Poppins;letter-spacing:2px;background:rgba(16,9,28,.7);padding:7px 12px;border-radius:999px}
@media (max-aspect-ratio:1/1){#gInsp .gi-card{left:12px;right:12px;width:auto;top:auto;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 66px);transform:none;padding:12px 14px}#gInsp h3{font-size:26px}#gInsp .gi-d{display:none}#gInsp .gi-s{margin-bottom:8px;gap:4px 8px}#gInsp button{padding:9px 10px;font-size:15px}#gInsp .gi-nav{bottom:max(10px,env(safe-area-inset-bottom))}}
@media (max-height:460px){#gInsp .gi-card{padding:10px 12px;width:min(300px,42vw)}#gInsp h3{font-size:24px}#gInsp .gi-d{display:none}#gInsp .gi-s{gap:3px 8px;margin-bottom:6px}#gInsp .gi-p{font-size:20px;margin:0 0 4px}#gInsp button{padding:7px 8px;font-size:14px}#gInsp .gi-nav button{height:42px;width:48px}}
`;
export class GunInspect {
  constructor(camera, shop, hooks, accent = '#b5121b') {
    this.cam = camera; this.shop = shop; this.h = hooks; this.on = false; this.k = 0; this.t = 0;
    const s = document.createElement('style'); s.textContent = INSPECT_CSS; document.head.appendChild(s);
    const el = (this.el = document.createElement('div')); el.id = 'gInsp'; el.style.setProperty('--gi', accent);
    el.innerHTML = `<div class="gi-n" id="giN"></div><div class="gi-card"><div class="gi-k" id="giK"></div><h3 id="giT"></h3><div class="gi-p" id="giP"></div><div class="gi-d" id="giD"></div><div class="gi-s" id="giS"></div><div class="gi-b" id="giB"></div></div>
      <div class="gi-nav"><button id="giL" aria-label="Previous">◀</button><button class="x" id="giX">STEP BACK</button><button id="giR" aria-label="Next">▶</button></div>`;
    document.body.appendChild(el);
    const tap = (id, f) => { const b = el.querySelector('#' + id); b.addEventListener('click', (e) => { e.stopPropagation(); f(); }); };
    tap('giL', () => this.go(-1)); tap('giR', () => this.go(1)); tap('giX', () => this.close());
    this.p = new THREE.Vector3(); this.l = new THREE.Vector3();
    this.key = new THREE.PointLight('#fff4e0', 28, 7, 1.4);   // showcase light that rides with the camera
  }
  open(spot) { this.on = true; document.body.classList.add('inspecting'); this.k = this.shop.spots.indexOf(spot); this.el.classList.add('on'); this.p.copy(this.cam.position); const d = new THREE.Vector3(); this.cam.getWorldDirection(d); this.l.copy(this.cam.position).addScaledVector(d, 4); this.paint(); document.exitPointerLock?.(); }
  close() { if (!this.on) return; this.on = false; if (this.key.parent) this.key.parent.remove(this.key); document.body.classList.remove('inspecting'); this.el.classList.remove('on'); for (const s of this.shop.spots) { s.mesh.position.copy(s.home); s.mesh.rotation.set(0, s.rot, 0); } if (this.h.close) this.h.close(this.shop.spots[this.k]); }
  go(dir) { const S = this.shop.spots; const s = S[this.k]; s.mesh.position.copy(s.home); s.mesh.rotation.set(0, s.rot, 0); this.k = (this.k + dir + S.length) % S.length; this.paint(); }
  get spot() { return this.shop.spots[this.k]; }
  paint() {
    const s = this.spot, I = this.h.info(s), $ = (id) => this.el.querySelector('#' + id);
    $('giN').textContent = `${this.k + 1} / ${this.shop.spots.length} · ${s.wall || (s.long ? 'BACK WALL' : 'HANDGUN WALL')}`;
    $('giK').textContent = I.owned ? (I.equipped ? 'YOURS · EQUIPPED' : 'YOURS') : s.long ? 'LONG GUN' : 'SIDEARM';
    $('giT').textContent = s.name; $('giP').textContent = I.owned ? (I.ammo || 'Owned') : '$' + s.price.toLocaleString(); $('giD').textContent = I.desc || '';
    $('giS').innerHTML = I.stats.map(([l, v, t]) => `<span>${l}</span><i><b style="width:${Math.round(Math.max(0.04, Math.min(1, v)) * 100)}%"></b></i><em>${t}</em>`).join('');
    const B = $('giB'); B.innerHTML = I.owned ? `<button id="giE">${I.equipped ? 'EQUIPPED' : 'EQUIP'}</button><button class="sec" id="giA">AMMO ${I.ammoPrice ? '$' + I.ammoPrice : ''}</button>` : `<button id="giY" ${I.canAfford ? '' : 'disabled'}>BUY $${s.price.toLocaleString()}</button>`;
    const on = (id, f) => { const b = B.querySelector('#' + id); if (b) b.onclick = (e) => { e.stopPropagation(); f(); this.paint(); }; };
    on('giY', () => this.h.buy(s)); on('giE', () => this.h.equip(s)); on('giA', () => this.h.ammo(s));
  }
  // call instead of the normal camera update while open
  update(dt) {
    if (!this.on) return; this.t += dt; const s = this.spot, k = 1 - Math.exp(-dt * 6);
    // gun floats off the wall toward you and turns slowly
    const out = new THREE.Vector3().subVectors(s.view, s.at).normalize();
    const want = s.at.clone().addScaledVector(out, s.long ? 0.55 : 0.45); want.y += Math.sin(this.t * 2) * 0.03;
    s.mesh.position.lerp(want, k); s.mesh.rotation.y = s.rot + Math.sin(this.t * 0.8) * 0.9; s.mesh.rotation.z = Math.sin(this.t * 0.6) * 0.08;
    const wide = innerWidth / innerHeight > 1, side = new THREE.Vector3(-out.z, 0, out.x);   // shift the view so the gun sits left of the card
    const back = (s.long ? 1.4 : 0.75) + (wide ? 0 : s.long ? 1.6 : 0.9);
    const camWant = s.view.clone().addScaledVector(out, back).addScaledVector(side, wide ? -0.45 : 0); if (!wide) camWant.y += 0.2;
    const lookWant = s.at.clone().addScaledVector(out, 0.5).addScaledVector(side, wide ? -0.45 : 0); if (!wide) lookWant.y -= s.long ? 0.75 : 0.45;
    this.p.lerp(camWant, k); this.l.lerp(lookWant, k); this.cam.position.copy(this.p); this.cam.lookAt(this.l);
    if (this.key.parent !== s.mesh.parent && s.mesh.parent) s.mesh.parent.add(this.key); this.key.position.copy(this.p).add(new THREE.Vector3(0, 0.6, 0));
  }
}
