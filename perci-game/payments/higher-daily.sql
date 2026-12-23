-- Higher Than Sense: daily climb with its own leaderboard, streaks and a small Zev Coin reward. Safe to run again.
-- Days follow Chicago time. Coins are paid by the server, once per player per day, to confirmed members only.
create table if not exists public.ht_daily (
  day date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text check (name ~ '^[A-Z0-9 _.-]{2,14}$'),      -- null = played, but not shown on the board
  who smallint not null check (who between 0 and 9),
  secs numeric(7,1) not null check (secs between 8 and 36000),
  falls smallint not null default 0 check (falls between 0 and 9999),
  streak smallint not null default 1,
  coins smallint,                                        -- what was paid; null = nothing yet
  updated_at timestamptz not null default now(),
  primary key (day, user_id)
);
create index if not exists ht_daily_rank on public.ht_daily (day, secs, updated_at) where name is not null;
create index if not exists ht_daily_who on public.ht_daily (user_id, day desc);
alter table public.ht_daily enable row level security;
revoke all on public.ht_daily from anon, authenticated;   -- only the functions below can touch it

create or replace function public.ht_daily_today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Chicago')::date $$;
create or replace function public.ht_daily_pay(p_streak int) returns int language sql immutable set search_path = '' as $$ select (array[20, 30, 40, 50, 60, 80, 100])[least(greatest(p_streak, 1), 7)] $$;

create or replace function public.ht_daily_post(p_day date, p_name text, p_who int, p_secs numeric, p_falls int) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); today date := public.ht_daily_today(); n text := nullif(upper(btrim(coalesce(p_name, ''))), ''); r public.ht_daily; s int; pay int := 0; member boolean;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_day is null or not (p_day = today or (p_day = today - 1 and (now() at time zone 'America/Chicago')::time < '00:20')) then raise exception 'That daily climb is over. A new one is up'; end if;
  if n is not null and (n !~ '^[A-Z0-9 _.-]{2,14}$' or regexp_replace(translate(n, '013457', 'OIEAST'), '[^A-Z]', '', 'g') ~ '(FUCK|SHIT|CUNT|NIGG|FAGG|BITCH|RAPE|NAZI|PORN|WHORE|SLUT|DICK|PUSSY)') then raise exception 'Please pick another name'; end if;
  select coalesce((select streak from public.ht_daily where user_id = uid and day = p_day - 1), 0) + 1 into s;
  insert into public.ht_daily as d (day, user_id, name, who, secs, falls, streak) values (p_day, uid, n, p_who, round(p_secs, 1), coalesce(p_falls, 0), least(s, 9999))
  on conflict (day, user_id) do update set name = coalesce(excluded.name, d.name), who = excluded.who,
    falls = case when excluded.secs < d.secs then excluded.falls else d.falls end, updated_at = case when excluded.secs < d.secs then now() else d.updated_at end, secs = least(d.secs, excluded.secs);
  select * into r from public.ht_daily where day = p_day and user_id = uid for update;
  member := exists (select 1 from auth.users where id = uid and email <> '' and email_confirmed_at is not null and not coalesce(is_anonymous, false));
  if r.coins is null and member then
    pay := public.ht_daily_pay(r.streak); update public.ht_daily set coins = pay where day = p_day and user_id = uid; perform public.zev_credit(uid, pay);
  end if;
  return json_build_object('streak', r.streak, 'paid', pay, 'owed', case when member then 0 else public.ht_daily_pay(r.streak) end);
end $$;

create or replace function public.ht_daily_top() returns json language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); today date := public.ht_daily_today(); s int;
begin
  select streak into s from public.ht_daily where user_id = uid and day = today; if not found then select streak into s from public.ht_daily where user_id = uid and day = today - 1; end if;
  return (with r as (select name, who, secs, falls, user_id = uid as me, row_number() over (order by secs, updated_at) as rank from public.ht_daily where day = today and name is not null)
    select json_build_object('day', today, 'left', extract(epoch from ((today + 1)::timestamp at time zone 'America/Chicago') - now())::int, 'total', (select count(*) from r),
      'rows', coalesce((select json_agg(json_build_object('rank', rank, 'name', name, 'who', who, 'secs', secs, 'falls', falls, 'me', coalesce(me, false)) order by rank) from r where rank <= 50), '[]'::json),
      'rank', (select rank from r where me), 'streak', coalesce(s, 0), 'mine', (select json_build_object('secs', secs, 'coins', coins) from public.ht_daily where day = today and user_id = uid),
      'next', public.ht_daily_pay(coalesce(s, 0) + case when exists (select 1 from public.ht_daily where day = today and user_id = uid) then 0 else 1 end)));
end $$;
revoke all on function public.ht_daily_today(), public.ht_daily_pay(int), public.ht_daily_post(date, text, int, numeric, int), public.ht_daily_top() from public, anon, authenticated;
grant execute on function public.ht_daily_post(date, text, int, numeric, int) to authenticated;
grant execute on function public.ht_daily_top() to anon, authenticated;
