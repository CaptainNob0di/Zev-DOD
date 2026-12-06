# Perci Shorti: Glitch Beam
Mirror puzzle game (website only, 2D canvas). Flip mirrors so ChatGPT's beam lights every phone without hitting BROKE-pilot.
- 120 seeded levels plus a daily puzzle (seeded by date). Each level is built by walking a solution path first, then scrambling; the solution is traced before the level is accepted, so every level is solvable.
- Pieces: mirrors (flip), locked gold mirrors, walls, BROKE-pilots, splitters (from L12, fork the beam in two), glitch portals (from L22, teleport the beam).
- Modes: Campaign, Daily, Time Attack (3 min), Survival (per-board countdown), Glitch Storm (mirrors flip themselves), Zen (endless, no clock), Online Race. Best scores in `SAVE.hi`.
- Grade vs par: A+ at par. Save: localStorage `gb_save_v1`. Test hook: `window.GB`.
- **Online races:** 2-minute rounds seeded by the clock (no host). Supabase Realtime channel `gb-race-1`: presence lists racers, broadcast shares live progress and finish times.
