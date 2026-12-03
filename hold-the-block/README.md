# Perci Shorti: Hold the Block
Third-person cartoon blaster game (website only). Renamed from the working title "Hood Warfare" because that name belongs to another game.
- Play as Perci or ChatGPT; the other is an AI partner. BROKE-bots, drones and brutes come in waves; survive 3:00.
- 3 blasters, glitch bombs, snacks, drops, civilians who flee (hitting one costs 50 points). Results show a BROKE-pilot grade.
- Save: localStorage `htb_save_v1`. Test hook: `window.HTB`. City engine: `games/citykit/citykit.js`.
- **Online squads:** Supabase Realtime channel `htb-squad-1`, max 8. The oldest player is host: runs the clock, waves and bots and broadcasts bot state 10x/s; others send hits to the host. Host migrates to the next oldest player. Downed players respawn after 5 s online. Publishable key only.
