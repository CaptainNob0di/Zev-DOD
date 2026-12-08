// Short, invite-only visits run over the existing game lobby, not over the inmate's cell phone.
export const REQUEST_MS = 20000;
export const VISIT_MS = 45000;
const HANDOFF_MS = 5000;
const PING_MS = 2700;
const clean = value => typeof value === 'string' ? value.trim().slice(0,180) : '';

export function createPrisonVisits(ctx) {
  const now = ctx.now || Date.now;
  const token = ctx.token || (() => crypto.randomUUID());
  let pending = null, active = null;
  const recent = new Map();
  const matches = (s, m) => s && s.peer === m.from && s.id === m.id;
  const packet = (s, action, extra) => ctx.send({t:'prison-visit',to:s.peer,id:s.id,action,...extra});
  const validBooth = n => Number.isInteger(n) && n >= 0 && n < ctx.boothCount;
  function finish(s, message, notifyPeer = false) {
    if (!s) return false;
    if (s === active) { active = null; ctx.exit(s); }
    else if (s === pending) pending = null;
    else return false;
    if (notifyPeer) packet(s, 'end');
    ctx.changed(message);
    return true;
  }
  function enter(s) {
    if (!ctx.enter(s)) { finish(s, 'The booth is no longer available.', true); return false; }
    pending = null;
    const t = now();
    active = {...s, ends:t+VISIT_MS, sentPing:t, heard:t, lastSent:-Infinity, lastText:-Infinity, lines:[]};
    ctx.changed();
    return true;
  }
  function request(peer) {
    if (pending || active || !ctx.online() || !ctx.visitorReady() || !ctx.canVisit(peer)) return false;
    pending = {peer, id:token(), role:'visitor', phase:'waiting', expires:now()+REQUEST_MS};
    packet(pending,'request');
    ctx.changed();
    return true;
  }
  function answer(accept) {
    if (pending?.phase !== 'incoming') return false;
    if (!accept || !ctx.inmateReady() || !ctx.visitorAtDesk(pending.peer) || pending.expires <= now()) {
      return finish(pending, accept ? 'That request is no longer available.' : 'Visit declined.', true);
    }
    const booth = ctx.chooseBooth();
    if (!validBooth(booth)) return finish(pending,'All visitation booths are busy.',true);
    Object.assign(pending,{phase:'offered',booth,expires:now()+HANDOFF_MS});
    packet(pending,'offer',{booth});
    ctx.changed();
    return true;
  }
  function receive(m) {
    if (!m || m.to !== ctx.self || m.from === ctx.self || !ctx.online() || !ctx.peer(m.from) ||
        typeof m.id !== 'string' || !/^[a-z0-9-]{12,64}$/i.test(m.id)) return;
    const t = now();
    if (m.action === 'request') {
      if (matches(pending,m) || matches(active,m)) return;
      if (t - (recent.get(m.from) ?? -Infinity) < REQUEST_MS) return;
      recent.set(m.from,t);
      if (pending || active || !ctx.inmateReady() || !ctx.visitorAtDesk(m.from)) {
        packet({peer:m.from,id:m.id},'end');
        return;
      }
      pending = {peer:m.from,id:m.id,role:'inmate',phase:'incoming',expires:t+REQUEST_MS};
      ctx.changed();
      return;
    }
    if (m.action === 'end') {
      if (matches(active,m)) finish(active,'Visit ended.');
      else if (matches(pending,m)) finish(pending,'Visit request closed.');
      return;
    }
    if (matches(pending,m) && pending.expires > t) {
      const s = pending;
      if (m.action === 'offer' && s.phase === 'waiting' && validBooth(m.booth)) {
        if (!ctx.visitorReady()) { finish(s,'You left visitor check-in.',true); return; }
        Object.assign(s,{phase:'joining',booth:m.booth,expires:t+HANDOFF_MS});
        packet(s,'join',{booth:s.booth});
        ctx.changed();
      } else if (m.action === 'join' && s.phase === 'offered' && s.booth === m.booth) {
        if (!ctx.inmateReady() || !ctx.visitorAtDesk(s.peer)) finish(s,'The visit is no longer available.',true);
        else if (enter(s)) packet(active,'ready',{booth:s.booth});
      } else if (m.action === 'ready' && s.phase === 'joining' && s.booth === m.booth) {
        if (!ctx.visitorReady()) finish(s,'You left visitor check-in.',true);
        else enter(s);
      }
      return;
    }
    if (!matches(active,m)) return;
    if (m.action === 'ping') active.heard = t;
    if (m.action === 'text' && t - active.lastText >= 500) {
      const line = clean(m.text);
      if (!line) return;
      active.heard = active.lastText = t;
      log(active,false,line);
    }
  }
  function log(s, own, line) {
    s.lines.push({own,line});
    if (s.lines.length > 12) s.lines.shift();
    ctx.changed();
  }
  function say(value) {
    const t = now(), line = clean(value);
    if (!active || !line || t - active.lastSent < 650 || !ctx.activeReady(active)) return false;
    active.lastSent = t;
    packet(active,'text',{text:line});
    log(active,true,line);
    return true;
  }
  function tick() {
    const t = now();
    for (const [peer, stamp] of recent) if (!ctx.peer(peer) || t-stamp > 2*REQUEST_MS) recent.delete(peer);
    if (pending && (pending.expires <= t || !ctx.online() || !ctx.peer(pending.peer) ||
        !(pending.role === 'visitor' ? ctx.visitorReady() : ctx.inmateReady() && ctx.visitorAtDesk(pending.peer)))) {
      finish(pending,'Visit request closed.',true);
    }
    if (!active) return;
    if (t >= active.ends || !ctx.online() || !ctx.peer(active.peer) ||
        t-active.heard > 3*PING_MS || !ctx.activeReady(active)) {
      finish(active,'Visit ended.',true);
    } else if (t-active.sentPing >= PING_MS) {
      active.sentPing = t;
      packet(active,'ping');
    }
  }
  return {request,answer,receive,say,tick,leave:()=>finish(active || pending,'Visit ended.',true),
    get pending(){return pending;},get active(){return active;}};
}
