-- Higher Than Sense: purchases and progress belong to the player's Zev account. Safe to run again.
-- Run after store-higher.sql and cloud-saves.sql.

-- 1. The server now records every pack bought in zev_owned (qty = packs), for coins and for money alike.
--    max_qty is only a ceiling so a payment is never taken for something that can't be delivered.
update public.zev_items set consumable = false, once = false, max_qty = 100000 where game = 'higher';

-- 2. Every use is recorded once. What a player has left = packs bought x pack size - uses.
create table if not exists public.ht_uses (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  item text not null references public.zev_items(id),
  used_at timestamptz not null default now()
);
create index if not exists ht_uses_who on public.ht_uses (user_id, item);
create index if not exists ht_uses_item on public.ht_uses (item);
alter table public.ht_uses enable row level security;
revoke all on public.ht_uses from anon, authenticated;   -- only the function below can touch it

-- Send any uses this device hasn't reported yet ([{"id": uuid, "item": text}]) and get back what is left.
create or replace function public.ht_stock(p_uses jsonb default '[]'::jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); u record; size constant jsonb := '{"ht_brolly":3,"ht_spring":5,"ht_clock":3,"ht_hook":3,"ht_anchor":2,"ht_rescue":2,"ht_ticket":1}'; r json;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if jsonb_typeof(coalesce(p_uses, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_uses, '[]'::jsonb)) > 100 then raise exception 'Bad request'; end if;
  if jsonb_array_length(coalesce(p_uses, '[]'::jsonb)) > 0 then
    perform pg_advisory_xact_lock(hashtextextended('ht_stock' || uid::text, 0));   -- one at a time per player
    for u in select (x->>'id')::uuid as id, x->>'item' as item from jsonb_array_elements(p_uses) x where size ? (x->>'item') loop
      insert into public.ht_uses (id, user_id, item) select u.id, uid, u.item
        where (select coalesce(sum(qty), 0) from public.zev_owned where user_id = uid and item = u.item) * (size->>u.item)::int
            > (select count(*) from public.ht_uses where user_id = uid and item = u.item)
        on conflict (id) do nothing;
    end loop;
  end if;
  select coalesce(json_object_agg(o.item, o.n), '{}'::json) into r from (
    select w.item, greatest(0, sum(w.qty) * (size->>w.item)::int - (select count(*) from public.ht_uses h where h.user_id = uid and h.item = w.item)) as n
    from public.zev_owned w where w.user_id = uid and size ? w.item group by w.item) o;
  return r;
end $$;
revoke all on function public.ht_stock(jsonb) from public, anon, authenticated;
grant execute on function public.ht_stock(jsonb) to authenticated;

-- 3. Cloud saves accept this game, and Perci Clash, which the site already tries to save but the server refused.
create or replace function public.zev_save_check(p_game text, p_data jsonb) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from auth.users where id = uid and email <> '' and email_confirmed_at is not null and not coalesce(is_anonymous, false)) then raise exception 'Members only'; end if;
  if coalesce(p_game, '') not in ('dreamcity', 'beam', 'bubble', 'solitaire', 'blackjack', 'crutch', 'lasertag', 'moto', 'clash', 'higher') then raise exception 'Unknown game'; end if;
  if p_data is not null and (jsonb_typeof(p_data) <> 'object' or p_data = '{}'::jsonb or octet_length(p_data::text) > 400000) then raise exception 'Bad save'; end if;
  return uid;
end $$;
revoke execute on function public.zev_save_check(text, jsonb) from public, anon, authenticated;
