# Perci Shorti Kids: Dirt Bike Crew

Kids game (website). Clean content only: no weed words or items, ever.

- **Riders:** Trex, Revi, Tunka (portraits `trex.png`, `revi.png`, `tunka.png`) + CREATE (skin, hair, hair color, normal or cyborg eye, top, bottoms, shoes, robot arms/legs, helmet colors, name). Everyone wears a helmet.
- **Rides:** Mini Bike (free), Trail 125, Quad 90 (ATV), Moto 250, Beast ATV, Neon Cyber-X (`VEH` in game.js).
- **Garage:** 5 upgrades x 5 levels (engine, tires, suspension, nitro, air control), paint (body, design color, 9 designs, rims, number plate).
- **Races:** 5 tracks vs Trex/Revi/Tunka + ROBO-RIDER AI (`TRACKS`). Top 3 unlocks the next track.
- **Jobs:** Pizza Delivery, Mail Run, Stunt Show, Light Delivery (`JOBS`). **Free Ride** in every world.
- **Money:** Bike Bucks, pretend only, saved on the device (`localStorage` key `moto_save_v1`). Nothing costs real money.
- **Voice chat (`voice.js`):** private 5-character room codes only, max 6 people, parent PIN (stored hashed on the device) unlocks voice for 12 hours. Audio is peer-to-peer WebRTC (STUN only, no TURN server yet, so some cellular networks may not connect); Supabase Realtime only relays setup messages on channel `moto-voice-<CODE>`. Nothing is recorded.
- Terrain is procedural from a seed (`buildTerrain`); physics is a rigid body with two wheel contacts (`step`).
