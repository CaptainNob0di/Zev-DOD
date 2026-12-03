# Perci Shorti: Glitch Beam
Mirror puzzle game (website only, 2D canvas). Flip mirrors so ChatGPT's beam lights every phone without hitting BROKE-pilot.
- 60 seeded levels plus a daily puzzle (seeded by date). Each level is built by walking a solution path first, then scrambling, so every level is solvable (checked for all 60).
- Grade vs par: A+ at par. Save: localStorage `gb_save_v1`. Test hook: `window.GB`.
- **Online races:** 2-minute rounds seeded by the clock (no host). Supabase Realtime channel `gb-race-1`: presence lists racers, broadcast shares live progress and finish times.
