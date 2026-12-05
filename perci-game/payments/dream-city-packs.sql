-- Apply after store-games.sql. Each bundle is a permanent account entitlement.
insert into public.zev_items (id, coins, usd_cents, once, per_char, max_qty, game, consumable) values
  ('dc_city_start',  1500,  299, true, false, 1, 'dream-city', false),
  ('dc_torque',      4000,  699, true, false, 1, 'dream-city', false),
  ('dc_penthouse',   8000, 1299, true, false, 1, 'dream-city', false)
on conflict (id) do update set coins = excluded.coins, usd_cents = excluded.usd_cents,
  once = excluded.once, per_char = excluded.per_char, max_qty = excluded.max_qty,
  game = excluded.game, consumable = excluded.consumable;
