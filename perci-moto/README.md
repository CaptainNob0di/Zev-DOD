# Perci Shorti Kids: Dirt Bike Crew (website)

Kids game, open-city 3D (three.js, vendored in `vendor/`). Clean content only: no weed words or items, ever.

- **City (`buildCity` in game.js):** blocky Roblox-style world. Neighborhood with Perci's house (garage pad) on the west,
  downtown in the middle (Pizza shop, Post Office, Hardware store), shops, a green park with the mega ramp, the MX dirt
  park (east), and the hills north of the city (Grandma's house). Street humps, MX tabletops and kickers (`addRamp`),
  coins everywhere (respawn after 90 s).
- **Riding (`physics`):** arcade bike physics. Stick or GAS/BRAKE, HOP, NITRO (upgrade). In the air GAS flips forward,
  BRAKE flips back. Landing tilted too far = wipeout and respawn on the spot. Flips pay $20 ($45 in the Stunt Show).
- **Races (`RACES`):** glowing yellow pads. Ring checkpoints, 3 AI riders (the other two kids + ROBO-RIDER). Top 3 unlocks the next race.
- **Jobs (`JOBS`):** blue pads. Pizza Delivery, Mail Run, Stunt Show, Light Delivery (to Grandma's). Pizza/lights break on hard landings.
- **Garage:** green pad at Perci's house, or from the pause menu. 6 rides (mini bike, 3 dirt bikes, 2 ATVs), 5 upgrades, paint + 9 designs.
- **Riders:** Trex, Revi, Tunka (portraits `trex.png`, `revi.png`, `tunka.png`) or CREATE your own. Everyone wears a helmet.
- **Money:** Bike Bucks, pretend only, saved on the device (`localStorage` `moto_save_v1`). Nothing costs real money.
- **Crew rooms (`crew.js`):** private 5-character codes, up to 8 riders, parent PIN (hashed on the device) unlocks for 12 h.
  Friends appear in your city with name tags (positions over Supabase Realtime channel `moto-crew-<CODE>`). Voice is
  opt-in per person, peer-to-peer WebRTC (STUN only, no TURN yet, so some cell networks may not connect). No text chat. Nothing recorded.
- Debug handle for tests: `window.__moto`.
