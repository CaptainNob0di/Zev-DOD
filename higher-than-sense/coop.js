// Roped Up: 2 to 4 window cleaners share one safety line. Everyone simulates their own climber and
// treats neighbours on the line as moving anchors, so the rope stays smooth on an ordinary connection.
import * as THREE from 'three';
import { Hero } from './player.js';
import { mat, canvasTex } from './tex.js';
import { CAST } from './cast.js';
const URL_ = 'https://gfxtobocpqagikouxqmp.supabase.co', KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev'; // publishable key, public by design (same as the other Zev games)
const { min, max, abs, sin, cos, PI } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), num = (x, m = 1e4) => Number.isFinite(x) ? max(-m, min(m, x)) : 0;
export const TEAM = [{ name: 'Orange', css: '#ff8a4a', hex: 0xf2592a }, { name: 'Aqua', css: '#4fd6e4', hex: 0x22b8cc }, { name: 'Lime', css: '#a6e34a', hex: 0x86c92e }, { name: 'Violet', css: '#b48aff', hex: 0x8a5cf0 }];
export const CALLS = ['Jump!', 'Brace!', 'Wait...', 'Sorry!'], ROPE = 7.2;

async function connect(code, onMsg, opts) {
  if (opts.test) { const b = new BroadcastChannel('hts-' + code); b.onmessage = e => onMsg(e.data); return { send: m => b.postMessage(m), close: () => b.close() }; }
  if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const sb = connect.sb = connect.sb || window.supabase.createClient(URL_, KEY, { auth: { persistSession: false, storageKey: 'hts-rt' }, realtime: { params: { eventsPerSecond: 12 } } }), ch = sb.channel('hts-rope-' + code, { config: { broadcast: { self: false, ack: false } } });
  ch.on('broadcast', { event: 'm' }, e => onMsg(e.payload)); await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 9000); ch.subscribe(s => { if (s === 'SUBSCRIBED') { clearTimeout(t); ok(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { clearTimeout(t); no(new Error(s)); } }); });
  return { send: m => ch.send({ type: 'broadcast', event: 'm', payload: m }), close: () => sb.removeChannel(ch) };
}
class Line { // a round rope with slack that sags and glows when it is about to snap you off your feet
  constructor(scene) { const N = this.N = 20, K = 6, ix = []; this.K = K; const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * K * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * K * 2).map((_, i) => i % 2 ? (i / 2 / K | 0) * .3 : ((i / 2 | 0) % K) / K * .1), 2)); for (let i = 0; i < N - 1; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; ix.push(a, b, a + K, b, b + K, a + K); } g.setIndex(ix); this.m = new THREE.Mesh(g, mat('cloth', 0xf07a3a).clone()); this.m.material.emissive = new THREE.Color(0xff3010); this.m.material.emissiveIntensity = 0; this.m.frustumCulled = false; this.m.castShadow = true; scene.add(this.m); }
  set(a, b, L, t) { const P = this.g.attributes.position, d = a.distanceTo(b), sag = max(0, L - d) * .42, tight = max(0, min(1, (d - L) / 2)), q = V(), u = V().copy(b).sub(a).normalize(), s = V(0, 1, 0).cross(u); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize(); const w = V().copy(u).cross(s); for (let i = 0; i < this.N; i++) { const k = i / (this.N - 1); q.copy(a).lerp(b, k); q.y -= sin(k * PI) * sag; q.y = max(.05, q.y); if (tight > .1) q.addScaledVector(s, sin(k * PI * 3 + t * 46) * .035 * tight * sin(k * PI)); for (let j = 0; j < this.K; j++) { const A = j / this.K * PI * 2, r = .034 - tight * .008; P.setXYZ(i * this.K + j, q.x + (s.x * cos(A) + w.x * sin(A)) * r, q.y + (s.y * cos(A) + w.y * sin(A)) * r, q.z + (s.z * cos(A) + w.z * sin(A)) * r); } } P.needsUpdate = true; this.g.computeVertexNormals(); this.m.material.emissiveIntensity = tight * 1.6; }
  gone() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}
const tag = (text, col, big) => { const t = canvasTex(512, 128, (g, w, h) => { g.font = `600 ${big ? 66 : 50}px "Barlow Semi Condensed", sans-serif`; const W = min(w - 8, g.measureText(text).width + 60); g.fillStyle = big ? '#fff' : 'rgba(16,32,44,.72)'; g.beginPath(); g.roundRect((w - W) / 2, 14, W, 100, 24); g.fill(); g.fillStyle = big ? '#10202c' : col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 66); }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false, toneMapped: false })); s.scale.set(big ? 1.9 : 1.3, big ? .475 : .325, 1); s.renderOrder = 20; return s; };

export function makeCoop(api) { // api: scene, pl, ph, props, opts, ui(), go(mode, cp), reset(cp), win(), say(), hero(slot), playing()
  const peers = new Map(), me = { id: '', j: 0 }; let net = null, code = '', live = false, mode = 'pure', beatT = null, sendT = 0, seen = [], lines = [], far = 0, drop = false, bubble = null, now = 0;
  const order = () => [{ id: me.id, j: me.j, me: true }, ...[...peers].map(([id, p]) => ({ id, j: p.j, p }))].sort((a, b) => a.j - b.j || (a.id < b.id ? -1 : 1)), slot = () => order().findIndex(o => o.me), host = () => slot() === 0;
  const send = m => { try { net?.send({ ...m, id: me.id }); } catch { } }, hello = () => send({ k: 'h', j: me.j, live: live && api.playing(), w: api.who(), mode, cp: api.cp() });
  function drops(id) { const p = peers.get(id); if (!p) return; p.hero && [p.hero.root, p.hero.scarf].forEach(o => o.removeFromParent()); p.tag?.removeFromParent(); p.bub?.removeFromParent(); peers.delete(id); dress(); api.ui(); }
  function dress() { // colours follow the order on the line
    if (!live) return; order().forEach((o, i) => { if (o.me) { if (me.slot !== i) { me.slot = i; api.hero(TEAM[i].hex); } return; } const p = o.p; if (p.slot === i && p.hero) return; if (p.hero) { p.hero.root.removeFromParent(); p.hero.scarf.removeFromParent(); p.tag.removeFromParent(); } p.slot = i; p.hero = new Hero(p.who, TEAM[i].hex); p.tag = tag(CAST[p.who].name.split(' ')[0], TEAM[i].css); api.scene.add(p.hero.root, p.hero.scarf, p.tag); });
  }
  function onMsg(m) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string' || m.id.length > 24 || m.id === me.id) return; let p = peers.get(m.id);
    if (m.k === 'b') return drops(m.id);
    if (m.k === 'h') { const fresh = !p; const who = CAST[m.w | 0] ? m.w | 0 : 0; if (p && p.who !== who) { p.who = who; p.slot = -1; if (live) setTimeout(dress); } if (!p) { if (peers.size >= 7) return; p = { who, j: num(m.j, 1e15), at: now, got: 0, pos: V(), vel: V(), to: V(), yaw: 0, on: false, gliding: false, mantle: null, roll: 0, links: 0 }; peers.set(m.id, p); } p.at = now; if (slot() > 3) { leave(); return api.ui('That room already has four climbers.'); } if (order().findIndex(o => o.id === m.id) > 3) { peers.delete(m.id); return; } if (fresh) { hello(); if (live) { dress(); api.say(`${CAST[p.who].name} clipped onto the line.`); } } if (m.live && !live && order()[0].id !== me.id) start(m.mode === 'soft' ? 'soft' : 'pure', num(m.cp, 200) | 0, true); if (order()[0].id === m.id) mode = m.mode === 'soft' ? 'soft' : 'pure'; api.ui(); return; }
    if (!p) return hello(); p.at = now;
    if (m.k === 's' && Array.isArray(m.p) && Array.isArray(m.v)) { p.to.set(num(m.p[0], 200), num(m.p[1], 900), num(m.p[2], 200)); p.vel.set(num(m.v[0], 80), num(m.v[1], 80), num(m.v[2], 80)); p.yaw = num(m.y, 1e3); const f = m.f | 0; p.on = !!(f & 1); p.gliding = !!(f & 2); p.mantle = f & 4 ? { t: .5 } : null; p.brace = !!(f & 8); p.roll = f & 16 ? .5 : 0; if (!p.got || p.pos.distanceTo(p.to) > 12) p.pos.copy(p.to); p.got = now; p.age = 0; if (order()[0].id === m.id && live) { const T = num(m.T, 1e7) + .07, d = T - api.ph.t; api.ph.t += abs(d) > .8 ? d : d * .08; } }
    else if (m.k === 'g' && !live) start(m.mode === 'soft' ? 'soft' : 'pure', 0); else if (m.k === 'x' && live) { const q = api.props[m.i | 0]; if (q?.crumble && !q.touch) { q.touch = api.ph.t - .07; seen[m.i | 0] = q.touch; } } else if (m.k === 'c' && live) api.reset(max(0, min(api.props.length - 1, m.i | 0)), slot()); else if (m.k === 'w' && live) api.win(); else if (m.k === 'e' && live) shout(p, m.n | 0);
  }
  function shout(p, n) { const t = CALLS[n]; if (!t) return; p.bub?.removeFromParent(); p.bub = tag(t, '#fff', true); p.bubT = now + 2.2; api.scene.add(p.bub); }
  function start(md, cp, late) { mode = md; live = true; seen = []; drop = !!late; me.slot = -1; api.go(md, cp, slot()); dress(); hello(); }
  function leave() { if (net) { send({ k: 'b' }); const n = net; setTimeout(() => n.close(), 150); } net = null; clearInterval(beatT); for (const id of [...peers.keys()]) drops(id); lines.forEach(l => l.gone()); lines = []; if (live) api.hero(); live = false; code = ''; api.pl.links = null; api.pl.brace = false; bubble?.bub?.removeFromParent(); }
  async function join(c) { leave(); code = c; me.id = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6); me.j = Date.now(); try { net = await connect(c, onMsg, api.opts); } catch (e) { code = ''; net = null; throw e; } hello(); setTimeout(hello, 500); beatT = setInterval(() => { now += .001; hello(); }, 1500); api.ui(); }
  addEventListener('pagehide', () => send({ k: 'b' }));
  return {
    join, leave, order, host, slot, get code() { return code; }, get live() { return live; }, get on() { return !!net; }, get mode() { return mode; }, setMode: m => { mode = m; hello(); }, peers,
    create: () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; let c = ''; for (const n of crypto.getRandomValues(new Uint8Array(5))) c += A[n % A.length]; return join(c); },
    start: () => { send({ k: 'g', mode }); start(mode, 0); }, back: i => { send({ k: 'c', i }); api.reset(i, slot()); }, won: () => send({ k: 'w' }), call: n => { if (!live) return; send({ k: 'e', n }); bubble = bubble || {}; shout(bubble, n); },
    links: dt => { // called before my physics step: who am I tied to?
      const o = order(), i = slot(), pl = api.pl; pl.links = [o[i - 1], o[i + 1]].filter(q => q?.p?.got && now - q.p.got < 4 && q.p.pos.distanceTo(pl.pos) < 40).map(q => q.p); const a = o[i - 1]?.p || o[i + 1]?.p; if (a?.got && a.on && a.pos.distanceTo(pl.pos) > 16) { far += dt; if (drop || far > 2) { drop = false; far = 0; pl.reset(a.pos.clone().add(V(0, .4, 0))); api.cam(); } } else { far = 0; if (a?.got) drop = false; }
    },
    frame: (dt, t) => {
      now += dt; if (!net) return; for (const [id, p] of peers) if (now - p.at > 9) { if (live) api.say(`${CAST[p.who].name} unclipped.`); drops(id); } if (!live) return; const pl = api.pl, o = order();
      for (const c of api.crumblers) if (c.touch && c.touch !== seen[c.i] && !(seen[c.i] && abs(seen[c.i] - c.touch) < .5)) { seen[c.i] = c.touch; send({ k: 'x', i: c.i }); }
      if ((sendT -= dt) < 0) { sendT = [.12, .12, .125, .16, .2][o.length] || .2; const r = v => Math.round(v * 100) / 100, c = pl.on ? pl.carry : null; send({ k: 's', p: pl.pos.toArray().map(r), v: [r(pl.vel.x + (c?.x || 0)), r(pl.vel.y), r(pl.vel.z + (c?.z || 0))], y: r(pl.yaw), f: (pl.on ? 1 : 0) | (pl.gliding ? 2 : 0) | (pl.mantle ? 4 : 0) | (pl.brace ? 8 : 0) | (pl.roll > 0 ? 16 : 0), T: Math.round(api.ph.t * 1000) / 1000 }); }
      for (const p of peers.values()) { if (!p.got || !p.hero) continue; p.age = min(.3, (p.age || 0) + dt); const x = V().copy(p.to).addScaledVector(p.vel, p.age * .9); if (!p.on && !p.gliding && !p.mantle) x.y -= 10 * p.age * p.age; p.pos.lerp(x, 1 - Math.exp(-dt * 14)); if (p.brace) p.hero.sq = max(p.hero.sq, .75); p.hero.update(p, dt, t, false); p.tag.position.copy(p.pos).y += 2.15; p.tag.material.opacity = now - p.got > 4 ? .3 : 1; if (p.bub) { p.bub.position.copy(p.pos).y += 2.65; if (now > p.bubT) { p.bub.removeFromParent(); p.bub = null; } } }
      if (bubble?.bub) { bubble.bub.position.copy(pl.pos).y += 2.4; if (now > bubble.bubT) { bubble.bub.removeFromParent(); bubble.bub = null; } }
      while (lines.length < o.length - 1) lines.push(new Line(api.scene)); while (lines.length > max(0, o.length - 1)) lines.pop().gone(); const at = q => { const s = q.me ? pl : q.p; return V(s.pos.x, s.pos.y + .92, s.pos.z); }; lines.forEach((l, i) => { const a = o[i], b = o[i + 1], ok = [a, b].every(q => q.me || q.p.got); l.m.visible = ok && at(a).distanceTo(at(b)) < 40; if (l.m.visible) l.set(at(a), at(b), (a.me || b.me) && pl.ropeL ? pl.ropeL : ROPE, t); });
    },
  };
}
