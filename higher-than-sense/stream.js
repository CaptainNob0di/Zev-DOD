// Stream mode (open the game with ?stream): a bot climbs forever for a livestream.
// It never saves, never touches an account, never posts a score and never uses up anyone's items.
import { CAST } from './cast.js';
import { makeClimber } from './climber.js';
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
  let orbit = 0; const C = makeClimber(pl, ph, P, { slip: .055, safe: 6, window: api.window, tool: drop => { const id = drop > 9 && random() < .5 ? 'ht_rescue' : 'ht_brolly'; if (api.tools[id]() !== true) return false; api.note(id === 'ht_rescue' ? 'The bot called a Rescue Drone' : 'The bot opened a Storm Umbrella'); return id === 'ht_rescue'; } }), step = C.step;
  function next() { if (!bag.length) bag = CAST.map((_, i) => i).sort(() => random() - .5); api.S.who = bag.pop(); api.dress(); runs++; zone = 0; told = false; winT = 0; api.begin(runs); C.reset(); $('lvwho').textContent = `${CAST[api.S.who].name}, ${CAST[api.S.who].role}`; $('lvwho').style.setProperty('--c', '#' + CAST[api.S.who].color.toString(16).padStart(6, '0')); talk('start', true); hud(); }
  function frame(dt, st, cam) { // camera, commentary and the endless loop
    quiet -= dt; if (quiet < 3) $('lvsay').classList.remove('on'); if (st === 'win') { winT += dt; if (winT > 9) next(); return; } if (st !== 'play') return;
    const y = pl.pos.y - api.low(); if (pl.on) { const b = C.b, fell = C.fell; if (fell) { C.fell = false; talk('back'); } if (y > best + 8) { if (best > 25 && !told) { told = true; talk('high', true); } } best = max(best, y); const z = api.LV() ? zone : zoneOf(y); if (z > zone) { talk('zone', true); } zone = z; } else if (C.fell && quiet < 5) talk('fall');
    if (random() < dt * .02 && pl.on) talk('jump'); $('lvbest').textContent = Math.round(best) + ' m';
    const b = C.b, rest = pl.on && b.wait > .3; orbit += ((rest ? 1 : sin(api.now() * .13) * .45) - orbit) * (1 - Math.exp(-dt * .9)); const sp = hypot(pl.vel.x, pl.vel.z), n = P[b.i + 1], face = n ? atan2(n.g.position.x - pl.pos.x, n.g.position.z - pl.pos.z) : pl.yaw; cam.turn(face + orbit, pl.on || pl.vel.y > -8 ? .16 + (rest ? .1 : 0) : .6, rest ? 7.2 : 5.2 + min(2.4, sp * .2), dt);
  }
  const snd = async () => { await 0; const run = api.snd.running(); $('lvsnd').hidden = run; }; $('lvsnd').onclick = () => { api.snd.start(); setTimeout(snd, 400); }; setInterval(snd, 1500);
  return { next, step, frame, fall() { falls++; hud(); }, win() { wins++; best = max(best, 0); hud(); }, get b() { return C.b; }, get stats() { return { runs, falls, wins, best }; } };
}
