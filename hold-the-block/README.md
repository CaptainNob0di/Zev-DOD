# Perci Shorti: Hold the Block
Third-person cartoon blaster game (website only). Renamed from the working title "Hood Warfare" because that name belongs to another game.
- Play as Perci or ChatGPT; the other is an AI partner. BROKE-bots, drones and brutes come in waves; survive 3:00.
- 3 blasters, glitch bombs, snacks, drops, civilians who flee (hitting one costs 50 points). Results show a BROKE-pilot grade.
- Save: localStorage `htb_save_v1`. Test hook: `window.HTB`. City engine: `games/citykit/citykit.js`.
- **Online squads:** Supabase Realtime channel `htb-squad-1`, max 8. The oldest player is host: runs the clock, waves and bots and broadcasts bot state 10x/s; others send hits to the host. Host migrates to the next oldest player. Downed players respawn after 5 s online. Publishable key only.
- **Controls = Laser Tag:** twin sticks on phones (MOVE / AIM, red FIRE stick above AIM: drag = shoot that way with snap, hold middle = closest bot, tap = burst), aim assist Off/Light/Strong, FIRE STICK or AUTO fire mode (pause menu), Space / POWER button for the fighter's power, one steady move speed per fighter (no sprint), C jump.
- **Create a fighter:** third card on the character screen. Name, Male / Female body, every style option, and a power (LET'S GOOO! rapid fire or LOG OUT dash). Live 3D preview. Online squads see your custom look.
- **The Block (solo free roam):** PLAY opens the block. Shops are on reserved city blocks (`SHOP_BLOCKS`):
  - **ZAP SHACK** (clerk Nia): Zapper SMG $400, Beam Rifle $1200, ammo, glitch bombs, shield, Extended Mags (2 levels) and Overcharge (3 levels). Job: carry 4 crates from the truck ($120).
  - **BLOCK MOTORS** (salesmen Smooth Rick at the entrance, Tasha walking the lot): a full lot of 15 cars (every model in 3 paints) with price tags. Walk up to any car for its price, talk to Rick to buy, paint ($100), or take a free 60 s test drive. Your car rolls out to the street; E gets in / out. Cars can run down bots.
  - **BURGER BLAST** (Jo) / **TACO TOWER** (Manny): snacks, combos (+shield), speed drinks (+25% for 60 s), eat-in full heal. Job: delivery shift, 3 stops, $45 each + speed tips.
  - **BLOCK HQ** (Dez): missions. Hold the Block (3:00 waves, $150 + $15/bot), Bot Bounty ($300), Drone Swarm ($350), Brute Boss ($600). Knocked out on the block = -$50 and back at HQ.
  - Block Cash (`SAVE.cash`) also comes from zapping bots ($10 each). Solo players only use blasters they bought; online squads get all three.
