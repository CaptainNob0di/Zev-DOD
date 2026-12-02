# Crutch Dash (Perci Shorti runner)

Perci broke his left leg and runs anyway: small-town Nebraska by day, the 1987 Chicago dream (Building 8) by night.

- **Controls:** tap = jump, tap again in the air = double jump. Swipe down or SLIDE = slide (in the air it slams down first). Keyboard: Space/Up, Down, P to pause.
- **Modes** (each has its own leaderboard mode): Endless (`endless`), 60-Second Rush (`time`), Dream Run (`dark`), Cash Dash (`high`, score = cash).
- **Power-ups:** ChatGPT shield (one hit), The Algorithm (cash magnet), Fresh Kicks (rocket dash).
- **Upgrades & jackets** are bought with run cash, which is saved on the device (`zev_cd_*` keys). One free revive per day in Endless, $150 after that.
- **5-minute rule:** leaving pauses the run and saves it. Come back within 5 minutes (even after a reload) and it resumes; after that the run resets and its cash is banked.
- **Leaderboard:** posts to `perci_arcade_scores` with `game='crutch'`. The table's `game` check must allow `'crutch'`. Until it does, scores save on the device.
- **Shipping:** bump `BUILD` in index.html, `build` in version.json and `game.js?v=` together.
- Cover art: `games/crutch-art.jpg` from `games/art/make_crutch_art.py`.
