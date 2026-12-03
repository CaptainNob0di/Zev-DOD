# Dream City Takeover
Open-world multiplayer city game (website only: desktop and phone browsers). Uses the shared city engine in `games/citykit/citykit.js` (three.js from `perci-moto/vendor`).
- **Lobby:** Supabase Realtime channel `dream-city-1`, max 20 players. Presence carries name, crew, crew color, look and car. Broadcast carries positions (8/s), turf claims and chat. Uses the publishable key only.
- **Crews:** same crew name = same crew. Turf takeovers paint a district flag in the crew color for everyone online (shared through broadcast and saved locally).
- **Challenges:** Turf Takeover, Street Race, Delivery Rush, Coin Hunt. Money is Dream Cash (localStorage `dct_save_v1`).
- **Cars:** 5 models at Dream Motors (center block), plus paint in the garage. E / CAR button gets in and out, or calls your car over.
- Test hook: `window.DCT`.
- Cover art: `games/dream-art.jpg` (all three covers come from `games/art/make_new_art.py`).
- **Controls = Laser Tag:** twin sticks on phones (MOVE / LOOK), one steady move speed, Space / DASH button (LOG OUT-style blink, 6 s cooldown), C jump, ← → turn.
- **Character creator:** new players build their character (Male / Female body + every style option, live 3D preview) before entering the city; Menu → Edit your character reopens it. Creator code is shared in `games/citykit/citykit.js` (`styleEditor`, `PreviewStage`, `STYLE_OPTS`).
- **Dream Motors:** fully stocked lot (every model in 3 paints, 15 cars, price tags) with salespeople Big Mike and Keisha. Walk up to either and press E / CAR to buy, swap or paint cars.
- **City sound + talking people:** shared `CityAudio` / `Chatter`. Peds and salespeople talk, E / CAR near someone makes them answer, traffic honks when stopped near you. Menu: CITY SOUND, NPC VOICES.
- **Dream Motors (real dealership):** built by the shared `buildDealership()` in the city kit. Glass showroom with mullions, roof overhang and fascia sign, polished floor, reception desk, plants, two display cars turning on turntables, a pylon sign at the corner, an asphalt lot with striped stalls, light poles and feather flags. 15 lot cars, Big Mike at the showroom door, Keisha on the lot.
- **Real-looking cars (all games using the city kit):** each model has its own side profile (hood, windshield, roof, rear glass, trunk) with wheel arches, tinted glass with A/B pillars, grille, headlights, taillights, bumpers, plates, mirrors, door handles, exhausts and 5-spoke rims. Hatch, sedan, SUV, muscle coupe and sports car each have a different shape.
