# Perci Clash

Base-building strategy game in the Perci Shorti world (website only). Vanilla canvas, no build step.

- **Village:** isometric 30x30 map. Buildings: Perci HQ (town hall, levels 1-5 gate everything), Side Hustle (makes Zev Coins per hour, tap to collect), The Crib (army room), Group Chat (unlocks troops), Gold Blaster, Pop Quiz Tower, Wi-Fi Zapper (chain lightning), Fire Drill (splash mortar), walls. Two builders, upgrade timers, FINISH NOW for coins.
- **Army:** Perci, Mixi (goes for Side Hustles), Miracle (ranged), Jessica (blows walls open), TRex (tank, targets defenses), and the hero ChatGPT from HQ 2 (tap his card in battle for LOG OUT).
- **Battle:** drop troops outside the base (not next to buildings), hold to drop more. A* pathing with walls as costly tiles; troops attack walls in their way. Stars: 50%, HQ destroyed, 100%. 3 minutes.
- **Campaign:** 10 generated BROKE-pilot bases (`genBase`), first clear pays a bonus.
- **Coins:** Zev Coins only. Signed-in players use their account wallet: `clash_spend` to pay, `zev_earn` to collect (server caps: 300 per call, 20 s cooldown, 4000 per day; whatever doesn't fit stays in the Side Hustle). Guests play with coins stored on the device (`zev_clash_v1`).
- **Online:** signed-in bases are saved with `clash_save` every 20 s when changed. `clash_find` picks an opponent near your trophies (no shielded bases), `clash_result` moves trophies and logs the raid (raids never take the defender's coins), `clash_me` = trophies + defense log, `clash_top` = leaderboard. Tables `clash_bases` and `clash_raids` have RLS on and no direct access.
- Save sync across devices goes through `/zev-save.js` (game key `clash`).
- Test hook: `window.__clash`.
