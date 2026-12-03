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
