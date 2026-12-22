-- Higher Than Sense: store items + live leaderboard. Safe to run again.
-- Every item is a consumable: each one is used up when the player uses it.
insert into public.zev_items (id, coins, usd_cents, once, per_char, max_qty, game, consumable) values
  ('ht_brolly',  400,  99, false, false, null, 'higher', true),   -- 3 Storm Umbrellas
  ('ht_spring',  400,  99, false, false, null, 'higher', true),   -- 5 Spring Boots
  ('ht_clock',   400,  99, false, false, null, 'higher', true),   -- 3 Frozen Clocks
  ('ht_hook',    600, 149, false, false, null, 'higher', true),   -- 3 Grapple Shots
  ('ht_anchor',  600, 149, false, false, null, 'higher', true),   -- 2 Pocket Anchors
  ('ht_rescue',  800, 199, false, false, null, 'higher', true),   -- 2 Rescue Drones
  ('ht_ticket', 1500, 299, false, false, null, 'higher', true)    -- 1 Skip Ticket
on conflict (id) do update set coins = excluded.coins, usd_cents = excluded.usd_cents, once = excluded.once, per_char = excluded.per_char, max_qty = excluded.max_qty, game = excluded.game, consumable = excluded.consumable;

create table if not exists public.ht_scores (
  user_id uuid not null references auth.users(id) on delete cascade,
  board text not null check (board in ('pure', 'open')),
  name text not null check (name ~ '^[A-Z0-9 _.-]{2,14}$'),
  who smallint not null check (who between 0 and 9),
  height smallint not null check (height between 1 and 300),
  secs integer check (secs between 150 and 360000),
  items smallint not null default 0 check (items between 0 and 999),
  updated_at timestamptz not null default now(),
  primary key (user_id, board)
);
create index if not exists ht_scores_rank on public.ht_scores (board, secs, height desc, updated_at);
alter table public.ht_scores enable row level security;
revoke all on public.ht_scores from anon, authenticated;   -- only the two functions below can touch it

create or replace function public.ht_post(p_name text, p_who int, p_height int, p_secs int, p_items int, p_help boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); b text := case when coalesce(p_help, true) or coalesce(p_items, 1) > 0 then 'open' else 'pure' end; n text := upper(btrim(coalesce(p_name, '')));
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if n !~ '^[A-Z0-9 _.-]{2,14}$' then raise exception 'Names are 2 to 14 letters or numbers'; end if;
  if regexp_replace(translate(n, '013457', 'OIEAST'), '[^A-Z]', '', 'g') ~ '(FUCK|SHIT|CUNT|NIGG|FAGG|BITCH|RAPE|NAZI|PORN|WHORE|SLUT|DICK|PUSSY)' then raise exception 'Please pick another name'; end if;
  if p_secs is not null and p_height < 280 then raise exception 'Bad score'; end if;
  insert into public.ht_scores as s (user_id, board, name, who, height, secs, items) values (uid, b, n, p_who, p_height, p_secs, coalesce(p_items, 0))
  on conflict (user_id, board) do update set
    name = excluded.name, who = excluded.who,
    items = case when (excluded.secs is not null and (s.secs is null or excluded.secs < s.secs)) or (excluded.secs is null and s.secs is null and excluded.height > s.height) then excluded.items else s.items end,
    updated_at = case when (excluded.secs is not null and (s.secs is null or excluded.secs < s.secs)) or (excluded.secs is null and s.secs is null and excluded.height > s.height) then now() else s.updated_at end,
    height = greatest(s.height, excluded.height), secs = least(s.secs, excluded.secs);
  return json_build_object('board', b);
end $$;

create or replace function public.ht_top(p_board text) returns json
language sql stable security definer set search_path = '' as $$
  with r as (select name, who, height, secs, items, updated_at, user_id = auth.uid() as me, row_number() over (order by secs asc nulls last, height desc, updated_at asc) as rank
             from public.ht_scores where board = case when p_board = 'open' then 'open' else 'pure' end)
  select json_build_object('total', (select count(*) from r),
    'rows', coalesce((select json_agg(json_build_object('rank', rank, 'name', name, 'who', who, 'height', height, 'secs', secs, 'items', items, 'me', coalesce(me, false), 'fresh', updated_at > now() - interval '3 minutes') order by rank) from r where rank <= 50), '[]'::json),
    'mine', (select json_build_object('rank', rank, 'name', name, 'who', who, 'height', height, 'secs', secs, 'items', items) from r where me));
$$;
revoke all on function public.ht_post(text, int, int, int, int, boolean), public.ht_top(text) from public, anon, authenticated;
grant execute on function public.ht_post(text, int, int, int, int, boolean) to authenticated;
grant execute on function public.ht_top(text) to anon, authenticated;
