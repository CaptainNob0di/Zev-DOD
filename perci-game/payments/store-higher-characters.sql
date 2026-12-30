-- Higher Than Sense: characters, outfits and the character maker. Safe to run again. Run before the site update goes live.
-- once = true: bought one time, owned for good. None of these change how anyone climbs. Prices here are what players are charged.
insert into public.zev_items (id, coins, usd_cents, once, per_char, max_qty, game, consumable) values
  ('ht_char_zev',      800, 199, true, false, 1, 'higher', false),  -- Zev
  ('ht_char_brass',   1500, 299, true, false, 1, 'higher', false),  -- Old Brass
  ('ht_char_glitch',  1500, 299, true, false, 1, 'higher', false),  -- Glitch
  ('ht_char_frost',   1500, 299, true, false, 1, 'higher', false),  -- Frostwarden
  ('ht_char_vertigo', 1500, 299, true, false, 1, 'higher', false),  -- Madame Vertigo
  ('ht_char_eclipse', 1500, 299, true, false, 1, 'higher', false),  -- Eclipse
  ('ht_char_own',     2500, 499, true, false, 1, 'higher', false)   -- the character maker
on conflict (id) do update set coins = excluded.coins, usd_cents = excluded.usd_cents, once = excluded.once, per_char = excluded.per_char, max_qty = excluded.max_qty, game = excluded.game, consumable = excluded.consumable;

-- two outfits for each of the ten students: ht_skin_<student 0 to 9>_<1 or 2>
insert into public.zev_items (id, coins, usd_cents, once, per_char, max_qty, game, consumable)
  select 'ht_skin_' || w || '_' || n, 400, 99, true, false, 1, 'higher', false from generate_series(0, 9) w, generate_series(1, 2) n
on conflict (id) do update set coins = excluded.coins, usd_cents = excluded.usd_cents, once = excluded.once, per_char = excluded.per_char, max_qty = excluded.max_qty, game = excluded.game, consumable = excluded.consumable;

-- leaderboards: climbers used to be numbered 0 to 9. 10 is Zev, 11 is a player's own climber, 12 and up are the epics.
alter table public.ht_scores drop constraint if exists ht_scores_who_check, add constraint ht_scores_who_check check (who between 0 and 31);
alter table public.ht_daily drop constraint if exists ht_daily_who_check, add constraint ht_daily_who_check check (who between 0 and 31);
