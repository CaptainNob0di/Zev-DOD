# Perci Shorti Kids: Dirt Bike Crew (website)

Kids game, open-city 3D (three.js, vendored in `vendor/`). Clean content only: no weed words or items, ever.

- **City (`buildCity` in game.js):** blocky Roblox-style world. Neighborhood with Perci's house (garage pad) on the west,
  downtown in the middle (Pizza shop, Post Office, Hardware store), shops, a green park with the mega ramp, the MX dirt
  park (east), and the hills north of the city (Grandma's house). Street humps, MX tabletops and kickers (`addRamp`),
  coins everywhere (respawn after 90 s).
- **Riding (`physics`):** arcade bike physics. Stick or GAS/BRAKE, HOP, NITRO (upgrade). In the air GAS flips forward,
  BRAKE flips back. Landing tilted too far = wipeout and respawn on the spot. Flips pay $20 ($45 in the Stunt Show).
- **Races (`RACES`):** glowing yellow pads. Ring checkpoints, 3 AI riders (Trex, Revi and Tunka; whoever you are not riding as). Top 3 unlocks the next race.
- **Jobs (`JOBS`):** blue pads. Pizza Delivery, Mail Run, Stunt Show, Light Delivery (to Grandma's). Pizza/lights break on hard landings.
- **Garage:** green pad at Perci's house, or from the pause menu. 6 rides (mini bike, 3 dirt bikes, 2 ATVs), 5 upgrades, paint + 9 designs.
- **Riders:** Trex, Revi, Tunka (portraits `trex.png`, `revi.png`, `tunka.png`) or CREATE your own. Everyone wears a helmet.
- **Money:** Bike Bucks, pretend only, saved on the device (`localStorage` `moto_save_v1`). Nothing costs real money.
- **Crew rooms (`crew.js`):** private 5-character codes, up to 8 riders, parent PIN (hashed on the device) unlocks for 12 h.
  Friends appear in your city with name tags (positions over Supabase Realtime channel `moto-crew-<CODE>`). Voice is
  proximity chat (full volume within 18 m, fades to silent at 70 m, set by NEAR/FAR in crew.js), opt-in per person, peer-to-peer WebRTC (STUN only, no TURN yet, so some cell networks may not connect). No text chat. Nothing recorded.
- **Look:** golden-hour sky dome, sun + light glows, palm-lined downtown, neon on the towers, street lights, soft shadows,
  glossy roads, chrome/metal bike parts, knobby tires + spoked rims, dust and nitro particles. GRAPHICS: HIGH / FAST toggle
  on the title screen (`moto_gfx`); HIGH auto-lightens (lower resolution, then no shadows) if a phone drops under 30 fps.
- **Loading screen:** poster with the kids' art (`trex-full.jpg`, `revi-full.jpg`, `tunka-full.jpg`, `load-bg.jpg`) + tips.
- **Speed:** mini 45 mph up to Neon Cyber-X 80 mph; each ENGINE level adds 10% top speed. HUD shows MPH.
- Debug handle for tests: `window.__moto`.

## Realistic graphics (v5)
- Natural blue sky with painted clouds, soft daylight, haze.
- Procedural world-space asphalt (cracks, patches), concrete sidewalks with joints, grassy hills with rocks, rutted MX dirt.
- Office towers with reflective glass, mullions, blinds and a few lit windows.
- Round leafy trees, real palm fronds, soft 3D clouds.
- Smooth bikes/ATVs (extruded tanks, fenders, tube frames, exhaust, silencer) and capsule riders with full-face helmets and goggles.
- GRAPHICS toggle still switches to a lighter mode for older phones.

## Online city lobby (v6)
- One public lobby (Realtime channel `moto-lobby-1`), max 15 riders. PLAY joins automatically; quitting to the title leaves.
- Membership = Supabase presence (oldest 15 by join time). A 16th rider sees LOBBY FULL, rides solo and retries every 30 s.
- Positions broadcast ~6/s while moving, every 2 s when parked (keeps Realtime traffic down).
- Voice: optional, parent PIN, proximity only. Peer connections open only with riders within ~85 m and close past ~115 m. Any rider can be muted from the LOBBY list.
- Private crew codes were removed (one lobby for now).

## Tricks, gears and jump (v7)
- **Tricks:** in the air tap TRICK (key F). Steer left = WHIP, right = TABLETOP, BRAKE = 360 SPIN, GAS = SCRUB, nothing = BAR HOP. Chain different tricks in one jump for a combo (pay = trick points x number of tricks; a repeat counts half). Land mid-trick past halfway and it still counts; earlier is a SKETCHY LANDING (speed drops, no wipeout). Landing a trick gives a short speed boost and a little nitro.
- **Jump:** tap HOP for a normal hop, hold it (up to 0.4 s) for a bigger jump. In the air the bike now eases level with the ground below unless you are mid-flip, so landings are more forgiving.
- **Gears:** 5-speed box. AUTO is the default (shifts for you). Tap the gear box (or press G) for MANUAL: use the up/down arrows (keys X / Z) and watch the rev bar. Shift up in the top part of the bar for a PERFECT SHIFT boost; too early bogs the engine; hitting the red rev limiter cuts power. Stopping always drops to 1st, so you are never stuck in a high gear.
- **Parent PIN:** hashing now has a built-in SHA-256 fallback, because plain `http://` pages have no `crypto.subtle` and saving the PIN failed there. The stored value is identical either way.

## v9: website controls, realistic handling, detailed rides
- Computers play with keyboard or a game controller; touch buttons only show on touch screens. Key help bar bottom-left (H hides it).
- CONTROLS menu (title + pause): every action has 2 remappable keys, saved per browser (moto_keys_v1). BACKSPACE clears; one key = one action.
- Realistic handling: bikes steer by leaning (you ask for a lean, the bike rolls into it, the lean sets the turn: g*tan(lean)/v); handlebar steering at walking speed. Max lean depends on surface (asphalt > dirt > grass). Grabbing the brake at full lean washes the front. ATVs use real steering geometry, grip-limited, body rolls outward, understeer scrubs speed. Wheelspin on loose ground, aero drag, engine braking. Camera tilts with lean.
- Glossy clearcoat paint; chains, sprockets, coil shocks, radiators, A-arms, bumpers; riders with chest protector, knee/elbow pads, boot buckles, goggle strap and name on the back. Grass tufts + wildflowers.

## v10: town life
- West side stores along the x=-240 road: GAS N GO, FRESH MART, BURGER BLAST, ZEV MOTORS (showroom + garage), SUNNY SCOOPS, FUEL STOP. All on the MAP list.
- Get off your ride (C / OFF button; the rider leaves the bike), walk (W A S D, SHIFT runs, SPACE jumps), walk into a store (ENTER) and start a shift. Gas stations also refill nitro for $15.
- Shifts are physical work in the world (v11), using ENTER (or the action button) to grab / drop / hold: PUMP ATTENDANT (grab nozzle, walk to the car, hold to fill to the exact $, hang it up), BAG BOY/GIRL (carry 6 boxes from the delivery truck to the door), GRILL COOK (carry trays from the window to the right car), SCOOPER (carry cones to the right customer), BIKE DETAILER (hold to scrub 4 muddy bikes). 75 s; finishing all tasks adds a $15 bonus. Walking 75 m away or hopping on your ride ends the shift and pays what you earned.
- Traffic: 18 cars (10 on LOW) drive the road grid in lanes, stop for you, people and each other, honk, and knock you down if you hit them fast.
- People: ~42 pedestrians walk the sidewalks and in front of stores, and jump out of the way of fast riders.
- v12: the rider is hidden every frame while you are on foot. `perci-moto/ver.txt` holds the live build number; index.html checks it on load (no-store) and jumps to the newest build, so phones never stay on a cached version. Bump ver.txt together with the ?v= numbers in index.html.

## v13: ZEV SPORTS, parking-stall spawns, realistic controls
- Two ZEV SPORTS repair shops on the east side (z 60 PARK SIDE, z 180 HILL SIDE) with the real ZEV SPORTS logo (`assets/zev-sports.webp`) on a rooftop billboard, the wall and a roadside pylon. Walk in for a free fix + tune (nitro refill), upgrades + paint, or to set it as your spawn.
- Spawn points: both gas stations, ZEV MOTORS and both ZEV SPORTS shops. You come in parked in a painted MOTORCYCLE stall. Pick one from PAUSE > SPAWN POINTS or inside the store; it is saved (S.spawn, default GAS N GO).
- In-game HUD and touch controls restyled to look like a real racing game: dark glass buttons with thin edges, pedal-style GAS and BRAKE, metal thumbstick, digital gear display.
- index.html: `BUILD` var + ver.txt auto-update (only jumps to a HIGHER build, so no reload loops).

## v14: walk-in stores
- Every store and both ZEV SPORTS shops are real hollow buildings (shell() in game.js): tiled floor, ceiling lights, see-through glass storefront, open doorway (bikes are stopped at the door, people walk in). Camera moves closer and stays inside the walls indoors.
- Inside: shelves and coolers stocked with items, counters with registers, tables, a grill/fryer/fridge kitchen at BURGER BLAST, an ice cream case at SUNNY SCOOPS, bikes on display at ZEV MOTORS, a lift, tool wall, tire rack and bikes on stands at ZEV SPORTS. Shoppers walk the aisles.
- Employees in store colors with name tags turn to face you. Walk up and press ENTER to talk: pick a shift, order food (food places), set your spawn, upgrades, free fix + tune (ZEV SPORTS).
- Shopping: pick an item off a shelf, carry it to the register and pay (saved in S.bag). Leaving without paying puts it back. ENERGY DRINK / NITRO CANISTER refill nitro. Food you order is handed to you: press ENTER to eat.
- Indoor shifts: SHELF STOCKER, STOCK THE COOLERS, MOVE PARTS BOXES, MOVE TIRES (carry), MOP / SWEEP spills, CLEAN THE TABLES, MECHANIC (hold), GRILL COOK (fridge > grill, take it off when brown, not burnt > prep > pickup window). Outdoor shifts are still there (pumps, truck, car hop, cone runner, bike detailer).
- v15 store fixes: indoor camera stays behind you and inside the walls (shortens + lifts in tight spots, snaps in when you walk in, looks in through the glass at the doorway); no see-through gaps beside the door; floor raised above the lot (no flicker); walking slides along shelves and walls; far-away store interiors, display bikes and staff are hidden (faster on phones); on foot the touch controls are just WALK / BACK / JUMP / RIDE.

## v16: parts, repairs, deliveries, job offers, driving assist
- ZEV PARTS (east side, z 120, between the ZEV SPORTS shops): buy engine parts (air filter, race pipe, big carb, race cam, big bore kit, mini turbo), race chain, race tires, pro shocks, big brakes. They go in your bag (S.partsBag).
- ZEV SPORTS service: install bagged parts on your current ride ($50 labor), engine swaps (Stage 1 / Stage 2 / Race), repairs and free nitro top-up. Parts, stage and condition all feed vehStats (partMods).
- Wear: crashes -7%, hard bonks -2%. Under 60% the ride loses up to 25% power until repaired. Condition shows next to MPH under 90%.
- Delivery places: every house has an address (e.g. 134 PINE AVE), plus Grandma, MX park gate, hilltop lookout and every store. Pizza and Light Delivery now go to many addresses (Grandma sometimes).
- Job offers slide in at the top every 35-65 s while riding: food, package routes (2-4 stops), parts runs, Grandma groceries, ice cream (melts). ACCEPT (Y) / DECLINE (N), 15 s to decide. Pickup first, then each stop pays as you drop off; finishing adds speed/care bonuses.
- DRIVING ASSIST (pause menu, on by default): sharper, grippier turns, slows you into tight corners, keeps you straight in your lane, levels the bike in the air and forgives rough landings.

## v17: real time + real Omaha weather
- The sky follows the clock on the player's device. Sunrise, sunset and how high the sun gets come from today's date for OMAHA, NE (41.26 N, 95.94 W) (sunTimes). Night: stars, moon, lit office windows, street lamps with light pools on the road, a headlight on your ride, darker clouds. Dawn and dusk turn orange/pink.
- Live weather from Open-Meteo (free, no key) for Omaha, refreshed every 15 min: clouds grey the sky and dim the sun, fog pulls the fog in, rain/storm add falling rain (storms flash lightning with thunder), snow adds drifting flakes and snow on the grass and dirt (also when there is snow on the ground).
- HUD clock (top right): date, time, day/night, temperature, weather, OMAHA.
- Preview links: ?hour=13.5 and ?wx=clear|cloudy|fog|rain|storm|snow. The update redirect in index.html now keeps these extra settings (withV).

## v18: riding fixes (found with a frame-by-frame ride test)
- Holding gas over a jump no longer front-flips you into a crash: gas only flips you if you let go and press it again in the air (P.gasLock). Brake / stick back still backflips.
- Flip assist: once a flip is past ~1/3, letting go finishes the rotation so you land wheels-down. Flips spin a bit faster.
- Crisper steering (less input lag, faster lean-in).
- Lane keep only nudges you when you are already within ~7 degrees of straight, so riding at an angle is not fought.
- Hitting a wall, curb, tree or car at an angle slides you along it and keeps your heading; only a head-on hit bounces you back.
- Test lab: __moto.physics(dt) steps one physics frame (used for scripted ride tests).

## v19: the phone
- 📱 button (top right) or TAB / O: an in-game phone slides up. The HUD no longer shows the clock, the lobby bar or the offer banner.
- Home: big time, date, Omaha weather, a notification card for a new offer, apps: JOBS, FRIENDS, MAP, SPAWN, SETTINGS, GARAGE.
- JOBS: the current job + the waiting offer (pickup, every stop, distance, time, pay, 25 s timer) with ACCEPT / DECLINE (Y / N still work without opening the phone). New offers buzz the phone and show a small notification pill at the top.
- FRIENDS: everyone in the city lobby with distance, voice on/off, mute mic, CALL / ANSWER / HANG UP and per-rider MUTE. Calls (crew.js call/answer/hangup, messages ring/pickup/endcall/busy) connect at full volume anywhere in the city; incoming calls pop the phone open with ANSWER / DECLINE. Voice still needs the parent PIN.
- SETTINGS: driving assist, auto/manual gears, sound, controls.

## v20: reverse gear + transmission option
- REVERSE: R button (touch, next to BRAKE; turns red and shows D while in reverse), V on the keyboard, D-pad left on a controller. Only shifts at (almost) a stop. In reverse, gas backs you up (max ~15 mph) and brake stops you. Braking no longer rolls you backwards on its own.
- Manual: shifting down from 1st at a stop goes into R; shifting up from R goes back to 1st. The gear display shows R.
- TRANSMISSION: AUTOMATIC / MANUAL in the pause menu and in the phone Settings app (also tap the gear display, or G). Manual shows the ▲ ▼ shift buttons on touch screens (X / Z on the keyboard).

## v21
- Create a Rider: new **BOY / GIRL** option (`CUSTOM0.body`). Girl riders have narrower shoulders, a slimmer torso and hips; the on-foot walker matches.
