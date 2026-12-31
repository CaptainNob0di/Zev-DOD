// The self-playing climber: drives any Player along the route. Used by the livestream bot and by the bots in Don't Fall.
const { hypot, random, min, max } = Math, pick = a => a[random() * a.length | 0];
export function makeClimber(pl, ph, P, o = {}) { // o: slip (chance of a mistake per ledge), slow (how long it dawdles), tool(drop), window()
  pl.noCling = true; // it already knows where every ledge is
  // ---- the climber. b holds what it is doing on the current ledge.
  let b = {}, fell = false; const gait = () => random() < (o.walk || 0) ? { run: false, la: .1 } : pick([{ run: true, la: .1 }, { run: true, la: .1 }, { run: false, la: .1 }, { run: true, la: .3 }]);
  const plan = i => { const a = P[i], calm = a && !a.crumble && !a.bounce; b = { i, t: 0, off: false, stuck: 0, tries: 0, ...gait(), slip: random() < o.slip && i > (o.safe ?? 1) ? .45 : 0, wait: !calm ? 0 : (a.rest ? 2.2 + random() * 2 : random() < .12 ? .8 + random() : random() * .25) * (o.slow ?? 1) + (calm && !a.rest ? (o.dawdle || 0) * (.5 + random()) : 0) }; };
  const edgeAhead = (x, z) => { for (let y = pl.pos.y + .4; y > pl.pos.y - .45; y -= .05) if (ph.dist(x, y, z) < .05) return false; return true; };
  function step(dt, inp) { // runs before every physics step, so its timing is the same at any frame rate
    inp.x = inp.z = 0; inp.run = b.run; inp.jump = true; inp.press = false; inp.focus = false; if (pl.mantle) return; b.t += dt; ph.gather(pl.pos);
    const at = pl.lastProp ? pl.lastProp.i : -1; if ((pl.on || pl.lastProp?.bounce) && at !== b.i) plan(at);
    const a = P[b.i], n = P[b.i + 1]; let tx, tz, slow = false;
    const drop = pl.ledge - pl.pos.y;
    if (!pl.on && drop > 3.2 && pl.vel.y < 0) { // falling: open the umbrella and steer for the best ledge below
      if (!fell) { fell = true; b.panic = .25 + random() * .5; b.goal = null; b.tool = o.tool && random() < .3 ? .6 + random() * .8 : 0; }
      if ((b.panic -= dt) > 0) { inp.jump = false; return; } if (!pl.want) inp.press = true;
      if (b.tool && (b.tool -= dt) <= 0) { b.tool = 0; if (o.tool(drop)) { fell = false; b.i = -2; return; } }
      const left = max(0, pl.glideMax - pl.glide); if (!b.goal || b.goal.g.position.y > pl.pos.y - .3) { let g = null; for (const p of P) { const q = p.g.position, dy = pl.pos.y - q.y; if (dy < 1 || dy > 45 || p.crumble) continue; const s = min(dy / (pl.storm ? 1.5 : 2.3), left + .8); if (hypot(q.x - pl.pos.x, q.z - pl.pos.z) < s * 4.6 + p.half * .6 && (!g || q.y > g.g.position.y)) g = p; } b.goal = g; }
      if (!b.goal) return; tx = b.goal.g.position.x; tz = b.goal.g.position.z; slow = true;
    } else if (!n) { if (!o.window) return; const w = o.window(); if (!w) return; tx = w.x; tz = w.z; b.off = false; if (b.t > 5 && pl.on && b.t % 2 < dt) inp.press = true; }
    else {
      const d = n.dir, q = n.g.position, ex = q.x - d[0] * (n.half - .9), ez = q.z - d[1] * (n.half - .9);
      if (!a) { // on the ground: get in line with the first object, then take a run at it
        const sx = n.entry[0] - d[0] * 5, sz = n.entry[2] - d[1] * 5; if (!b.lined && hypot(sx - pl.pos.x, sz - pl.pos.z) > .9 && b.t < 60) { tx = sx; tz = sz; b.run = true; } else { b.lined = true; b.off = true; tx = ex; tz = ez; if (b.t - (b.lt ??= b.t) > 6) { b.lined = false; b.lt = undefined; b.t = 0; } }
      } else {
        const c = a.g.position, xx = c.x + a.dir[0] * (a.half - .3), xz = c.z + a.dir[1] * (a.half - .3);
        if (b.wait > 0 && pl.on) { b.wait -= dt; if (hypot(c.x - pl.pos.x, c.z - pl.pos.z) > a.half * .8) { tx = c.x; tz = c.z; slow = true; } else return; }
        else if (b.t > 9 + b.tries * 3 && pl.on && !a.bounce) { if (!b.home) b.home = 1.6; b.home -= dt; tx = c.x; tz = c.z; if (b.home <= .05) Object.assign(b, gait(), { t: 0, home: 0, off: false, slip: 0, tries: b.tries + 1 }); }
        else if (!b.off && !a.bounce && pl.on && hypot(xx - pl.pos.x, xz - pl.pos.z) > 1.1) { tx = xx; tz = xz; }
        else { b.off = true; tx = a.bounce ? q.x : ex; tz = a.bounce ? q.z : ez; }
      }
    }
    if (tx === undefined) return; const dx = tx - pl.pos.x, dz = tz - pl.pos.z, l = hypot(dx, dz), k = l < .5 && !pl.on ? 0 : slow ? min(1, l / 1.6) : 1; if (l > .05) { inp.x = dx / l * k; inp.z = dz / l * k; }
    if (pl.on && n && !(b.wait > 0)) { if (b.off && edgeAhead(pl.pos.x + inp.x * b.la, pl.pos.z + inp.z * b.la)) { if (b.slip > 0) b.slipping = true; else inp.press = true; } if (b.slipping && (b.slip -= dt) > 0) { inp.press = false; b.stuck = 0; } else b.slipping = false; if (hypot(pl.vel.x, pl.vel.z) < 1.2) b.stuck += dt; else b.stuck = 0; if (b.stuck > .12) { inp.press = true; b.stuck = 0; } }
  }
  return { step, plan, reset() { b = {}; fell = false; plan(-1); }, get b() { return b; }, get fell() { return fell; }, set fell(v) { fell = v; } };
}
