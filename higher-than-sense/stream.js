// Stream mode (open the game with ?stream): a bot climbs forever for a livestream.
// It never saves, never touches an account, never posts a score and never uses up anyone's items.
import { CAST } from './cast.js';
const $ = id => document.getElementById(id), { hypot, random, min, max, sin, atan2 } = Math, pick = a => a[random() * a.length | 0], SITE = 'zevsocialconnect.com/games';
const TALK = {
  start: ['New climber, same bad idea.', 'Today is the day. Probably.', 'Eight worlds up. Zero plans.', 'The bot has studied gravity. Gravity has studied the bot.'],
  fall: ['That was not in the code.', 'Beep. Boop. Aaaaah.', 'The bot would like everyone to clip that.', 'Recalculating everything.', 'Somebody unplug it.', 'It meant to do that.'],
  back: ['Back on the route. Nobody saw anything.', 'Caught a ledge. The bot is calm. The bot is lying.', 'Still in this.'],
  zone: ['New world. New ways to fall.', 'Look down. Actually, do not.', 'This is higher than it has any right to be.', 'One more world behind it.'],
  high: ['Highest climb of the stream so far.', 'New stream record, and it knows it.'],
  jump: ['Clean.', 'Textbook.', 'Okay, that one was nice.', 'Do not get cocky, robot.'],
};
export function makeStream(api) { // api: pl, ph, route, tools, begin, dress, zoneOf, ZONES, S, snd, fl, stats, sing
  const { pl, ph, route, ZONES, zoneOf } = api, P = route.props, W = P.length - 1;
  document.body.dataset.stream = 1; const el = document.createElement('div'); el.id = 'live';
  el.innerHTML = '<div id="lvtop"><b>Bot climbing live</b><span id="lvwho"></span></div><p id="lvsay" role="status"></p><div id="lvbar"><span>Climb <b id="lvrun">1</b></span><span>Falls <b id="lvfall">0</b></span><span>Stream best <b id="lvbest">0 m</b></span><span>Escapes <b id="lvwin">0</b></span><span id="lvurl">Play it free: <b></b></span></div><button id="lvsnd">Click for sound</button>';
  document.body.append(el); $('lvurl').lastChild.textContent = SITE;
  let runs = 0, falls = 0, wins = 0, best = 0, bag = [], quiet = 0, zone = 0, told = false, winT = 0, deck = {};
  const talk = (k, force) => { if (!force && quiet > 0) return; deck[k] = deck[k]?.length ? deck[k] : [...TALK[k]].sort(() => random() - .5); $('lvsay').textContent = deck[k].pop(); $('lvsay').classList.add('on'); quiet = 9; };
  const hud = () => { $('lvrun').textContent = runs; $('lvfall').textContent = falls; $('lvbest').textContent = Math.round(best) + ' m'; $('lvwin').textContent = wins; };
  // ---- the climber. b holds what it is doing on the current ledge.
  let b = {}, fell = false, orbit = 0; const gait = () => pick([{ run: true, la: .1 }, { run: true, la: .1 }, { run: false, la: .1 }, { run: true, la: .3 }]);
  const plan = i => { const a = P[i], calm = a && !a.crumble && !a.bounce; b = { i, t: 0, off: false, stuck: 0, tries: 0, ...gait(), slip: random() < .055 && i > 6 ? .45 : 0, wait: !calm ? 0 : a.rest ? 2.2 + random() * 2 : random() < .12 ? .8 + random() : random() * .25 }; };
  function next() { if (!bag.length) bag = CAST.map((_, i) => i).sort(() => random() - .5); api.S.who = bag.pop(); api.dress(); runs++; zone = 0; told = false; fell = false; winT = 0; api.begin('pure'); plan(-1); $('lvwho').textContent = `${CAST[api.S.who].name}, ${CAST[api.S.who].role}`; $('lvwho').style.setProperty('--c', '#' + CAST[api.S.who].color.toString(16).padStart(6, '0')); talk('start', true); hud(); }
  const edgeAhead = (x, z) => { for (let y = pl.pos.y + .4; y > pl.pos.y - .45; y -= .05) if (ph.dist(x, y, z) < .05) return false; return true; };
  function step(dt, inp) { // runs before every physics step, so its timing is the same at any frame rate
    inp.x = inp.z = 0; inp.run = b.run; inp.jump = true; inp.press = false; inp.focus = false; if (pl.mantle) return; b.t += dt; ph.gather(pl.pos);
    const at = pl.lastProp ? pl.lastProp.i : -1; if ((pl.on || pl.lastProp?.bounce) && at !== b.i) plan(at);
    const a = P[b.i], n = P[b.i + 1]; let tx, tz, slow = false;
    const drop = pl.ledge - pl.pos.y;
    if (!pl.on && drop > 3.2 && pl.vel.y < 0) { // falling: open the umbrella and steer for the best ledge below
      if (!fell) { fell = true; b.panic = .25 + random() * .5; b.goal = null; b.tool = random() < .3 ? .6 + random() * .8 : 0; }
      if ((b.panic -= dt) > 0) { inp.jump = false; return; } if (!pl.want) inp.press = true;
      if (b.tool && (b.tool -= dt) <= 0) { b.tool = 0; const id = drop > 9 && random() < .5 ? 'ht_rescue' : 'ht_brolly'; if (api.tools[id]() === true) { api.note(id === 'ht_rescue' ? 'The bot called a Rescue Drone' : 'The bot opened a Storm Umbrella'); if (id === 'ht_rescue') { fell = false; b.i = -2; return; } } }
      const left = max(0, pl.glideMax - pl.glide); if (!b.goal || b.goal.g.position.y > pl.pos.y - .3) { let g = null; for (const p of P) { const q = p.g.position, dy = pl.pos.y - q.y; if (dy < 1 || dy > 45 || p.crumble) continue; const s = min(dy / (pl.storm ? 1.5 : 2.3), left + .8); if (hypot(q.x - pl.pos.x, q.z - pl.pos.z) < s * 4.6 + p.half * .6 && (!g || q.y > g.g.position.y)) g = p; } b.goal = g; }
      if (!b.goal) return; tx = b.goal.g.position.x; tz = b.goal.g.position.z; slow = true;
    } else if (!n) { const w = api.window(); tx = w.x; tz = w.z; b.off = false; if (b.t > 5 && pl.on && b.t % 2 < dt) inp.press = true; }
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
  function frame(dt, st, cam) { // camera, commentary and the endless loop
    quiet -= dt; if (quiet < 3) $('lvsay').classList.remove('on'); if (st === 'win') { winT += dt; if (winT > 9) next(); return; } if (st !== 'play') return;
    const y = pl.pos.y; if (pl.on) { if (fell) { fell = false; talk('back'); } if (y > best + 8) { if (best > 25 && !told) { told = true; talk('high', true); } } best = max(best, y); const z = zoneOf(y); if (z > zone) { talk('zone', true); } zone = z; } else if (fell && quiet < 5) talk('fall');
    if (random() < dt * .02 && pl.on) talk('jump'); $('lvbest').textContent = Math.round(best) + ' m';
    const rest = pl.on && b.wait > .3; orbit += ((rest ? 1 : sin(api.now() * .13) * .45) - orbit) * (1 - Math.exp(-dt * .9)); const sp = hypot(pl.vel.x, pl.vel.z), n = P[b.i + 1], face = n ? atan2(n.g.position.x - pl.pos.x, n.g.position.z - pl.pos.z) : pl.yaw; cam.turn(face + orbit, pl.on || pl.vel.y > -8 ? .16 + (rest ? .1 : 0) : .6, rest ? 7.2 : 5.2 + min(2.4, sp * .2), dt);
  }
  const snd = async () => { await 0; const run = api.snd.running(); $('lvsnd').hidden = run; }; $('lvsnd').onclick = () => { api.snd.start(); setTimeout(snd, 400); }; setInterval(snd, 1500);
  return { next, step, frame, fall() { falls++; hud(); }, win() { wins++; best = max(best, route.topY); hud(); }, get b() { return b; }, get stats() { return { runs, falls, wins, best }; } };
}
