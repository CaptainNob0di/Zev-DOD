-- Cloud saves: a member's game progress follows their account to any device.
-- Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
-- Nothing is ever overwritten without keeping a copy: zev_save_history holds up to 12 earlier versions of each game.
create table if not exists public.zev_saves (
  user_id uuid not null references auth.users(id) on delete cascade,
  game text not null, rev int not null default 1, data jsonb not null, device text not null default '',
  saved_at timestamptz not null default now(), primary key (user_id, game)
);
create table if not exists public.zev_save_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  game text not null, data jsonb not null, device text not null default '', saved_at timestamptz not null
);
create index if not exists zev_save_history_i on public.zev_save_history(user_id, game, id desc);
alter table public.zev_saves enable row level security;
alter table public.zev_save_history enable row level security;
revoke all on public.zev_saves, public.zev_save_history from anon, authenticated;

create or replace function public.zev_save_check(p_game text, p_data jsonb) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from auth.users where id = uid and email <> '' and email_confirmed_at is not null and not coalesce(is_anonymous, false)) then raise exception 'Members only'; end if;
  if coalesce(p_game, '') not in ('dreamcity', 'beam', 'bubble', 'solitaire', 'blackjack', 'crutch', 'lasertag', 'moto', 'clash', 'higher') then raise exception 'Unknown game'; end if;
  if p_data is not null and (jsonb_typeof(p_data) <> 'object' or p_data = '{}'::jsonb or octet_length(p_data::text) > 400000) then raise exception 'Bad save'; end if;
  return uid;
end $$;
create or replace function public.zev_save_keep(p_user uuid, p_game text, p_data jsonb, p_device text, p_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from (select data from public.zev_save_history where user_id = p_user and game = p_game order by id desc limit 1) h where h.data = p_data) then return; end if;
  insert into public.zev_save_history (user_id, game, data, device, saved_at) values (p_user, p_game, p_data, p_device, p_at);
  delete from public.zev_save_history where user_id = p_user and game = p_game and id not in
    (select id from public.zev_save_history where user_id = p_user and game = p_game order by id desc limit 12);
end $$;
create or replace function public.zev_save_list() returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.zev_save_check('beam', null);
begin
  return coalesce((select json_agg(json_build_object('game', game, 'rev', rev, 'data', data, 'device', device, 'at', saved_at)) from public.zev_saves where user_id = uid), '[]'::json);
end $$;
-- p_rev is the version this device last saw. If another device saved since, nothing is written and the newer save is returned.
create or replace function public.zev_save_put(p_game text, p_data jsonb, p_rev int, p_device text, p_force boolean default false) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.zev_save_check(p_game, p_data); s public.zev_saves; dev text := left(coalesce(p_device, ''), 40);
begin
  if p_data is null then raise exception 'Bad save'; end if;
  insert into public.zev_saves (user_id, game, data, device) values (uid, p_game, p_data, dev) on conflict do nothing returning * into s;
  if found then return json_build_object('rev', s.rev); end if;
  select * into s from public.zev_saves where user_id = uid and game = p_game for update;
  if s.rev <> coalesce(p_rev, 0) and not coalesce(p_force, false) then
    return json_build_object('conflict', true, 'rev', s.rev, 'data', s.data, 'device', s.device, 'at', s.saved_at);
  end if;
  if coalesce(p_force, false) or not exists (select 1 from public.zev_save_history where user_id = uid and game = p_game and saved_at > now() - interval '30 minutes') then
    perform public.zev_save_keep(uid, p_game, s.data, s.device, s.saved_at);
  end if;
  update public.zev_saves set data = p_data, device = dev, rev = rev + 1, saved_at = now() where user_id = uid and game = p_game returning * into s;
  return json_build_object('rev', s.rev);
end $$;
-- Keep a copy of progress a player chose not to use.
create or replace function public.zev_save_stash(p_game text, p_data jsonb, p_device text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.zev_save_check(p_game, p_data);
begin
  if p_data is null then raise exception 'Bad save'; end if;
  perform public.zev_save_keep(uid, p_game, p_data, left(coalesce(p_device, ''), 40), now());
end $$;
create or replace function public.zev_save_versions() returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.zev_save_check('beam', null);
begin
  return json_build_object(
    'now', coalesce((select json_agg(json_build_object('game', game, 'device', device, 'at', saved_at) order by saved_at desc) from public.zev_saves where user_id = uid), '[]'::json),
    'old', coalesce((select json_agg(json_build_object('id', id, 'game', game, 'device', device, 'at', saved_at) order by id desc) from public.zev_save_history where user_id = uid), '[]'::json));
end $$;
create or replace function public.zev_save_restore(p_id bigint) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.zev_save_check('beam', null); h public.zev_save_history; s public.zev_saves;
begin
  select * into h from public.zev_save_history where id = p_id and user_id = uid;
  if not found then raise exception 'Not found'; end if;
  select * into s from public.zev_saves where user_id = uid and game = h.game for update;
  if found then perform public.zev_save_keep(uid, s.game, s.data, s.device, s.saved_at); end if;
  insert into public.zev_saves (user_id, game, data, device) values (uid, h.game, h.data, h.device)
    on conflict (user_id, game) do update set data = excluded.data, device = excluded.device, rev = public.zev_saves.rev + 1, saved_at = now() returning * into s;
  return json_build_object('game', s.game, 'rev', s.rev, 'data', s.data);
end $$;
revoke execute on function public.zev_save_check(text, jsonb), public.zev_save_keep(uuid, text, jsonb, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.zev_save_list(), public.zev_save_put(text, jsonb, int, text, boolean), public.zev_save_stash(text, jsonb, text), public.zev_save_versions(), public.zev_save_restore(bigint) from public, anon;
grant execute on function public.zev_save_list(), public.zev_save_put(text, jsonb, int, text, boolean), public.zev_save_stash(text, jsonb, text), public.zev_save_versions(), public.zev_save_restore(bigint) to authenticated;
