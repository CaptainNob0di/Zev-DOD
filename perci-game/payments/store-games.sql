-- ZEV Store for Bubble Blast, Solitaire and Blackjack (adds to payments.sql; run payments.sql first if it never ran).
-- Run once in Supabase: SQL Editor > New query > paste this file > Run. Safe to run again.
-- Same wallet as laser tag: one Zev Coin balance per player across every Perci Shorti game.

-- each item now says which game it belongs to, and whether it's used up (consumable) instead of owned forever
alter table public.zev_items add column if not exists game text not null default 'lasertag';
alter table public.zev_items add column if not exists consumable boolean not null default false;
update public.zev_items set consumable = true where id in ('xp2', 'lvl');

insert into public.zev_items (id, coins, usd_cents, once, per_char, max_qty, game, consumable) values
  -- Bubble Blast
  ('bb_sight',   1500, 299, true,  false, 1,    'bubble', false),   -- long aim guide with wall bounces
  ('bb_charge',  1200, 249, true,  false, 1,    'bubble', false),   -- LET'S GOOO! charges in 12 pops instead of 20
  ('bb_bomb',     400,  99, false, false, null, 'bubble', true),    -- 5 A+ bombs
  ('bb_gold',     600, 149, false, false, null, 'bubble', true),    -- 3 gold stars
  -- Solitaire
  ('sol_double', 1500, 299, true,  false, 1,    'solitaire', false), -- foundation cards score 20 instead of 10
  ('sol_recycle', 800, 199, true,  false, 1,    'solitaire', false), -- recycling the deck costs no points
  ('sol_xray',    400,  99, false, false, null, 'solitaire', true),  -- 5 x-ray peeks at the hidden cards
  -- Blackjack (table chips; they stay at the table and never turn back into Zev Coins)
  ('bj_500k',     500,  99, false, false, null, 'blackjack', true),
  ('bj_3m',      2800, 499, false, false, null, 'blackjack', true),
  ('bj_7m',      6000, 999, false, false, null, 'blackjack', true),
  ('bj_20m',    13500, 1999, false, false, null, 'blackjack', true)
on conflict (id) do update set coins = excluded.coins, usd_cents = excluded.usd_cents, once = excluded.once,
  per_char = excluded.per_char, max_qty = excluded.max_qty, game = excluded.game, consumable = excluded.consumable;

-- wallet: pending gifts now say which game they're for
create or replace function public.zev_wallet() returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  insert into zev_wallets (user_id) values (uid) on conflict do nothing;
  return json_build_object(
    'coins', (select coins from zev_wallets where user_id = uid),
    'owned', coalesce((select json_agg(json_build_object('item', o.item, 'char', o.char, 'qty', o.qty, 'game', i.game))
                       from zev_owned o join zev_items i on i.id = o.item where o.user_id = uid), '[]'::json),
    'pending', coalesce((select json_agg(json_build_object('id', p.id, 'item', p.item, 'char', p.char, 'game', i.game))
                         from zev_pending p join zev_items i on i.id = p.item where p.user_id = uid and not p.claimed), '[]'::json));
end $$;

-- laser tag's claim only takes laser tag gifts, so it can't swallow another game's purchases
create or replace function public.zev_claim() returns void
language sql security definer set search_path = public as $$
  update zev_pending p set claimed = true from zev_items i
  where p.item = i.id and i.game = 'lasertag' and p.user_id = auth.uid() and not p.claimed;
$$;
create or replace function public.zev_claim_game(p_game text) returns void
language sql security definer set search_path = public as $$
  update zev_pending p set claimed = true from zev_items i
  where p.item = i.id and i.game = p_game and p.user_id = auth.uid() and not p.claimed;
$$;

-- spend Zev Coins: consumables are used on the device, everything else is recorded as owned
create or replace function public.zev_spend(p_item text, p_char text default '') returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it zev_items; bal int; have int; ch text := case when coalesce(p_char, '') in ('perci','miracle','chatgpt','jessica','mixi') then p_char else '' end;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into it from zev_items where id = p_item;
  if not found then raise exception 'No such item'; end if;
  if it.per_char and ch = '' then raise exception 'Pick a fighter first'; end if;
  select qty into have from zev_owned where user_id = uid and item = it.id and char = (case when it.per_char then ch else '' end);
  if it.once and have is not null then raise exception 'You already own that'; end if;
  if it.max_qty is not null and coalesce(have, 0) >= it.max_qty then raise exception 'That one is maxed out'; end if;
  insert into zev_wallets (user_id) values (uid) on conflict do nothing;
  select coins into bal from zev_wallets where user_id = uid for update;
  if bal < it.coins then raise exception 'Not enough coins'; end if;
  update zev_wallets set coins = coins - it.coins, updated_at = now() where user_id = uid returning coins into bal;
  if not it.consumable then
    insert into zev_owned (user_id, item, char, qty) values (uid, it.id, case when it.per_char then ch else '' end, 1)
    on conflict (user_id, item, char) do update set qty = zev_owned.qty + 1;
  end if;
  return json_build_object('coins', bal);
end $$;

-- money purchases (webhook only): consumables wait in pending until the game picks them up
create or replace function public.zev_grant(p_user uuid, p_item text, p_char text default '') returns void
language plpgsql security definer set search_path = public as $$
declare it zev_items; ch text := coalesce(p_char, '');
begin
  select * into it from zev_items where id = p_item;
  if not found then return; end if;
  insert into zev_wallets (user_id) values (p_user) on conflict do nothing;
  if it.consumable then
    insert into zev_pending (user_id, item, char) values (p_user, it.id, nullif(ch, ''));
  else
    insert into zev_owned (user_id, item, char, qty) values (p_user, it.id, case when it.per_char then ch else '' end, 1)
    on conflict (user_id, item, char) do update set qty = least(coalesce(it.max_qty, 99), zev_owned.qty + 1);
  end if;
end $$;

revoke all on function public.zev_grant(uuid, text, text) from public, anon, authenticated;
grant execute on function public.zev_grant(uuid, text, text) to service_role;
revoke all on function public.zev_claim_game(text) from public, anon;
grant execute on function public.zev_claim_game(text) to authenticated;
revoke all on function public.zev_wallet() from public, anon;
revoke all on function public.zev_claim() from public, anon;
revoke all on function public.zev_spend(text, text) from public, anon;
grant execute on function public.zev_wallet() to authenticated;
grant execute on function public.zev_claim() to authenticated;
grant execute on function public.zev_spend(text, text) to authenticated;

-- Crutch Dash (added 2026-12-02)
insert into public.zev_items (id, coins, usd_cents, once, per_char, max_qty, game, consumable) values
  ('cd_shield', 1500, 299, true,  false, 1,    'crutch', false),   -- start every run with a ChatGPT shield
  ('cd_double', 2500, 499, true,  false, 1,    'crutch', false),   -- every bill is worth double
  ('cd_power',  1800, 349, true,  false, 1,    'crutch', false),   -- power-ups last 50% longer
  ('cd_revive',  400,  99, false, false, null, 'crutch', true),    -- 3 revive tokens
  ('cd_boost',   500,  99, false, false, null, 'crutch', true),    -- 3 head starts (start at 500m with Fresh Kicks)
  ('cd_cash',    600, 149, false, false, null, 'crutch', true)     -- 10,000 run cash
on conflict (id) do update set coins = excluded.coins, usd_cents = excluded.usd_cents, once = excluded.once,
  per_char = excluded.per_char, max_qty = excluded.max_qty, game = excluded.game, consumable = excluded.consumable;
