-- Dream City Takeover starter packs (run once in the Supabase SQL editor, after store-games.sql).
-- Consumable, repeatable; the game hands the contents out through ZevStore onGrant.
insert into zev_items (id, coins, usd_cents, once, per_char, max_qty, game, consumable) values
  ('dct_street',  1000,  199, false, false, null, 'dreamcity', true),   -- $5,000 + 9mm Pistol
  ('dct_hustler', 2800,  499, false, false, null, 'dreamcity', true),   -- $15,000 + Compact SMG
  ('dct_boss',    6000,  999, false, false, null, 'dreamcity', true),   -- $40,000 + Assault Rifle
  ('dct_kingpin', 13500, 1999, false, false, null, 'dreamcity', true)   -- $100,000 + Minigun + gold Neon GT, fully upgraded
on conflict (id) do update set coins = excluded.coins, usd_cents = excluded.usd_cents, game = excluded.game, consumable = excluded.consumable;
