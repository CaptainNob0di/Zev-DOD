/* Dream City lobby uses an in-world street and the player's saved character and car. */
import { THREE, makePerson, animPerson, holdItem } from './citykit.js?v=45';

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
