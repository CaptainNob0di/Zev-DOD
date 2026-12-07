# Crutch Dash (Perci Shorti runner)

Perci broke his left leg and runs anyway: small-town Nebraska by day, the 1987 Chicago dream (Building 8) by night.

- **Controls:** tap = jump, tap again in the air = double jump. Swipe down or SLIDE = slide (in the air it slams down first). Keyboard: Space/Up, Down, P to pause.
- **Modes** (each has its own leaderboard mode): Endless (`endless`), 60-Second Rush (`time`), Dream Run (`dark`), Cash Dash (`high`, score = cash).
- **Power-ups:** ChatGPT shield (one hit), The Algorithm (cash magnet), Fresh Kicks (rocket dash).
- **Upgrades & jackets** are bought with run cash, which is saved on the device (`zev_cd_*` keys). One free revive per day in Endless, $150 after that.
- **5-minute rule:** leaving pauses the run and saves it. Come back within 5 minutes (even after a reload) and it resumes; after that the run resets and its cash is banked.
- **Leaderboard:** posts to `perci_arcade_scores` with `game='crutch'`. The table's `game` check must allow `'crutch'`. Until it does, scores save on the device.
- **Shipping:** bump `BUILD` in index.html, `build` in version.json and `game.js?v=` together.
- Cover art: `games/crutch-art.jpg` from `games/art/make_crutch_art.py`.
- **ZEV Store (pay-to-win):** STORE on the main menu, shared Zev Coin wallet + Stripe checkout (`zev-store/zev-store.js`, game `crutch`).
  Forever: GPT Shield Start (`cd_shield`), Double Cash (`cd_double`), Power Up+ (`cd_power`). Consumables: Revive Tokens x3 (`cd_revive`),
  Head Start x3 (`cd_boost`, toggle on the menu), 10,000 Run Cash (`cd_cash`). Prices live in `zev_items` (see perci-game/payments/store-games.sql).
- **Graphics (build 3):** four parallax layers painted once per screen size (far hills/skyline, farm or Building 8 + the L,
  cornfield or brick wall, road), a painted sky (sunset god rays and lit clouds / moon and storm clouds), live atmosphere
  (pollen and sun bloom by day; rain, splashes, streetlight cones and lightning in the dream), a blurred foreground,
  speed streaks, soft shadows, a vignette, and a shaded Perci (jacket gradient, metal crutches, signed cast, landing squash,
  rocket afterimages). Big screens render at 1.5x pixel density to keep the frame rate up.
- **Daddy Time (build 4, leaderboard mode `twist`):** Perci's house (kids' room: bunk bed, toy shelf, crayon drawings, foam ABC mat).
  Obstacles are his two youngest boys, Revi and Tunka (drawn from the creator's art: Revi in the red "you've got this" tee with robot arms,
  Tunka in the puffer jacket and dino shorts, both with the cyborg eye) and their stuff: blocks, toy dino, laundry, a bouncing ball,
  a toy truck rolling at you, Legos, a cushion fort (double jump), thrown teddy bears and a blanket fort (slide). 3 hearts of patience.
  The boys never get knocked over: hit one and he laughs ("AGAIN!"). Face crops for their speech bubbles: kid1.png, kid2.png.
- **Report card (build 6):** every run ends with a BROKE-pilot report card (same look as laser tag): Distance (Cash Grabbed in
  Cash Dash), Dodging (Toy Dodging in Daddy Time), Cash Hustle, Style, Staying Up (Patience in Daddy Time), plus an overall
  grade, GPA and a joke. Run stats live in `G.st` and survive the 5-minute resume. SAVE REPORT CARD shares or downloads a
  1080x1350 PNG (`cardPNG`). Grade targets are in `DIST_A` and `reportCard()`.
- **Worlds (build 7):** each mode travels through scenes (`PLAY` in game.js). Endless: Nebraska, the 1987 Chicago dream,
  Tornado Alley (live tornado, flying cows, lightning), Chicago rooftops at sunset, a Nebraska whiteout with northern lights,
  and the glitching dream (giant ChatGPT face, neon grid). 60-Second Rush flips worlds every 220m, Dream Run goes
  dream → rooftops → glitch, Daddy Time goes house → backyard, Cash Dash goes Nebraska → rooftops → whiteout → tornado.
  Each scene has its own obstacles (`SC_OBS`), weather (`ATM`) and foreground (`FG`). Only the current and previous
  scene's tiles are kept in memory (`evict`), and the next one is painted just before you reach it (`warm`).
  The menu background cycles through all of them.
- **Touch buttons:** JUMP (left) and SLIDE (right). Tapping anywhere else still jumps.

## Build 9: playable crew, online race, fairer difficulty
- RUNNER picker on the title screen (saved as zev_cd_char): PERCI (on crutches, canon), MIRACLE, JESSICA, MIXI, TREX, CHATGPT. The crew run on two legs with their portrait heads. Same hitbox for everyone. The old guest "turfs" (crew as obstacle givers) were removed.
- Difficulty: every run starts gentler (lower speed, wider gaps, mostly low obstacles) and ramps up over ~1500 m (diffAt / baseSpeed). Combos only after 300 m.
- ONLINE RACE (mode `online`, title button or MODES): one Supabase Realtime lobby `crutch-race-1` (presence). Tap READY; when 2+ are ready the host starts a race for up to 6 with a shared seed, so every obstacle and bill is in the same place (spawn uses RNG = mulberry32(seed) and positions, not frame timing). Opponents appear as see-through ghosts with names; live standing at the top. One life, no revives, no head start, no shield. Farthest wins +$100. Online runs are not posted to the leaderboards and are not resumable.

## Build 10: CHASE 3D (Temple Run style)
- New headline mode on the title screen (`run3d.js`, three.js from `perci-moto/vendor`). Third-person 3D runner: BROKE-pilot chases you down a
  3-lane path through Nebraska farm roads (day) and the 1987 Chicago dream (night, brick + neon), switching every ~900m.
- Swipe left/right (arrows/A-D) = change lanes, and TURN at corners (an arrow shows which way; miss it and you hit the wall).
  Swipe up / tap / Space = jump (hay bales, barriers, gaps). Swipe down / S = slide (banners, logs).
- Head-on hit, missed corner or gap = caught. Clipping the side of a tractor/car = stumble: BROKE-pilot gets right behind you; stumble again
  before you shake him (8 s) and he grabs you. Power-ups: ChatGPT shield (one save), The Algorithm (magnet), Fresh Kicks (boost, invincible).
- Shares cash, runner, jacket and sound with the 2D game through `window.CD3` (game.js). Best distance saved as `SAVE.best.chase`.
  Second chance costs $150 (once per run). Scores post to `perci_arcade_scores` with mode `chase` (falls back to a local note).
- The old modes are still there as CLASSIC.
