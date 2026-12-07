-- Welcome bonus and Perci shout-outs. Run once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
--   Email sign-up: 500 ZEV Coins.   Facebook login, or a typed Facebook, Instagram or Threads name: 300 ZEV Coins and an optional shout-out.
--   One bonus per person, for accounts confirmed after launch.
-- To pause the coins: revoke execute on function public.zev_welcome() from authenticated;

-- One row per bonus paid. The email is stored only as a hash, and outlives the account,
-- so deleting an account and signing up again can't collect twice.
create table if not exists public.zev_welcome_bonus (
  email_hash text primary key,
  user_id uuid unique references auth.users(id) on delete set null,
  coins int not null,
  via text not null default 'email',
  created_at timestamptz not null default now()
);
-- Who may open the private shout-out log.
create table if not exists public.zev_admins (user_id uuid primary key references auth.users(id) on delete cascade);
insert into public.zev_admins select id from auth.users
  where lower(email) = 'zevdod.design@gmail.com' and email_confirmed_at is not null on conflict do nothing;

create table if not exists public.zev_shoutouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  via text not null,   -- facebook = real login; fbname, instagram, threads = typed and not checked
  name text not null check (char_length(name) between 1 and 60),        -- what they want Perci to call them
  account text not null default '',                                     -- Facebook name (from Facebook) or Instagram name (typed)
  note text not null default '' check (char_length(note) <= 140),
  status text not null default 'waiting' check (status in ('waiting', 'done', 'skipped')),
  asked_at timestamptz not null default now(), done_at timestamptz
);
alter table public.zev_welcome_bonus enable row level security;
alter table public.zev_admins enable row level security;
alter table public.zev_shoutouts enable row level security;
revoke all on public.zev_welcome_bonus, public.zev_admins, public.zev_shoutouts from anon, authenticated;

alter table public.zev_shoutouts drop constraint if exists zev_shoutouts_via_check;
alter table public.zev_shoutouts add constraint zev_shoutouts_via_check check (via in ('facebook', 'fbname', 'instagram', 'threads'));

-- How this person signed up. Internal.
create or replace function public.zev_via(p_user uuid, out via text, out account text)
language plpgsql stable security definer set search_path = '' as $$
begin
  select 'facebook', left(coalesce(i.identity_data->>'full_name', i.identity_data->>'name', ''), 80) into via, account
    from auth.identities i where i.user_id = p_user and i.provider = 'facebook' limit 1;
  if via is not null then return; end if;
  select case when u.raw_user_meta_data->>'zev_via' in ('instagram', 'threads', 'fbname') then u.raw_user_meta_data->>'zev_via' else 'email' end,
         case when u.raw_user_meta_data->>'zev_via' = 'fbname' then left(regexp_replace(coalesce(u.raw_user_meta_data->>'zev_handle', ''), '[[:cntrl:]]', '', 'g'), 60)
              else left(regexp_replace(coalesce(u.raw_user_meta_data->>'zev_handle', ''), '[^A-Za-z0-9._]', '', 'g'), 30) end
    into via, account from auth.users u where u.id = p_user;
end $$;

create or replace function public.zev_welcome() returns json
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); u record; v record; addr text; box text; host text; paid boolean;
  bonus int; launch constant timestamptz := '2026-12-07 03:10:00+00';
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select email, email_confirmed_at, is_anonymous into u from auth.users where id = uid;
  if u.email is null or u.email = '' or u.email_confirmed_at is null or coalesce(u.is_anonymous, false) then
    return json_build_object('status', 'confirm');
  end if;
  if u.email_confirmed_at < launch then return json_build_object('status', 'existing'); end if;
  select * into v from public.zev_via(uid);
  bonus := case when v.via = 'email' then 500 else 300 end;
  -- me+2@x.com, and dots in Gmail, all reach the same inbox: count them as one person
  addr := lower(u.email);
  box := split_part(split_part(addr, '@', 1), '+', 1); host := split_part(addr, '@', 2);
  if host in ('gmail.com', 'googlemail.com') then box := replace(box, '.', ''); host := 'gmail.com'; end if;
  insert into public.zev_welcome_bonus (email_hash, user_id, coins, via)
    values (encode(sha256(convert_to(box || '@' || host, 'UTF8')), 'hex'), uid, bonus, v.via)
    on conflict do nothing returning true into paid;
  if not coalesce(paid, false) then return json_build_object('status', 'already'); end if;
  perform public.zev_credit(uid, bonus);
  return json_build_object('status', 'granted', 'added', bonus, 'via', v.via, 'coins', (select coins from public.zev_wallets where user_id = uid));
end $$;

-- A player's own shout-out: look, ask or change, cancel.
create or replace function public.zev_shoutout() returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v record; s record;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into v from public.zev_via(uid);
  select name, note, status into s from public.zev_shoutouts where user_id = uid;
  return json_build_object('eligible', coalesce(v.via, 'email') <> 'email', 'via', v.via, 'account', v.account, 'name', s.name, 'note', s.note, 'status', s.status);
end $$;
create or replace function public.zev_shoutout_ask(p_name text, p_note text, p_agree boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); u record; v record; nm text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 60);
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select email_confirmed_at, is_anonymous into u from auth.users where id = uid;
  select * into v from public.zev_via(uid);
  if u.email_confirmed_at is null or coalesce(u.is_anonymous, false) or coalesce(v.via, 'email') = 'email' then raise exception 'Shout-outs are for Facebook, Instagram and Threads sign-ups'; end if;
  if p_agree is not true then raise exception 'Tick the box so Perci can post your name'; end if;
  if nm = '' then raise exception 'Type the name Perci should say'; end if;
  insert into public.zev_shoutouts (user_id, via, name, account, note)
    values (uid, v.via, nm, coalesce(v.account, ''), left(btrim(regexp_replace(coalesce(p_note, ''), '\s+', ' ', 'g')), 140))
    on conflict (user_id) do update set name = excluded.name, note = excluded.note, account = excluded.account, via = excluded.via where public.zev_shoutouts.status = 'waiting';
  return public.zev_shoutout();
end $$;
create or replace function public.zev_shoutout_cancel() returns json
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from public.zev_shoutouts where user_id = auth.uid() and status = 'waiting';
  return public.zev_shoutout();
end $$;

-- The owner's private log. Anyone else is refused.
create or replace function public.zev_shoutout_log() returns json
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.zev_admins where user_id = auth.uid()) then raise exception 'Owner only'; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'via', via, 'name', name, 'account', account, 'note', note, 'status', status, 'asked', asked_at, 'done', done_at) order by asked_at) from public.zev_shoutouts), '[]'::json);
end $$;
create or replace function public.zev_shoutout_mark(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.zev_admins where user_id = auth.uid()) then raise exception 'Owner only'; end if;
  update public.zev_shoutouts set status = p_status, done_at = case when p_status = 'done' then now() end where id = p_id;
end $$;

revoke execute on function public.zev_via(uuid) from public, anon, authenticated;
revoke execute on function public.zev_welcome(), public.zev_shoutout(), public.zev_shoutout_ask(text, text, boolean), public.zev_shoutout_cancel(), public.zev_shoutout_log(), public.zev_shoutout_mark(uuid, text) from public, anon;
grant execute on function public.zev_welcome(), public.zev_shoutout(), public.zev_shoutout_ask(text, text, boolean), public.zev_shoutout_cancel(), public.zev_shoutout_log(), public.zev_shoutout_mark(uuid, text) to authenticated;

-- ---------- weekly newsletter (opt-in) ----------
-- left_at keeps the record of a person who unsubscribed, so they are never re-added by accident.
create table if not exists public.zev_news (
  user_id uuid primary key references auth.users(id) on delete cascade,
  zip text not null check (zip ~ '^[0-9]{5}$'),
  events boolean not null, promos boolean not null,
  token uuid not null unique default gen_random_uuid(),   -- for the unsubscribe link
  joined_at timestamptz not null default now(), left_at timestamptz
);
alter table public.zev_news enable row level security;
revoke all on public.zev_news from anon, authenticated;

-- A box ticked at sign-up counts once the email is confirmed. Runs once, when the bonus is first paid.
create or replace function public.zev_news_from_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare z text;
begin
  select raw_user_meta_data->>'zev_news' into z from auth.users where id = new.user_id;
  if z ~ '^[0-9]{5}$' then insert into public.zev_news (user_id, zip, events, promos) values (new.user_id, z, true, true) on conflict do nothing; end if;
  return new;
end $$;
drop trigger if exists zev_news_signup on public.zev_welcome_bonus;
create trigger zev_news_signup after insert on public.zev_welcome_bonus for each row execute function public.zev_news_from_signup();

create or replace function public.zev_news_get() returns json
language plpgsql security definer set search_path = '' as $$
declare n record;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select zip, events, promos, left_at is null as active into n from public.zev_news where user_id = auth.uid();
  return json_build_object('on', coalesce(n.active, false), 'zip', n.zip, 'events', n.events, 'promos', n.promos);
end $$;
create or replace function public.zev_news_set(p_on boolean, p_zip text, p_events boolean, p_promos boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_on is not true then
    update public.zev_news set left_at = now() where user_id = uid and left_at is null;
    return public.zev_news_get();
  end if;
  if not exists (select 1 from auth.users where id = uid and email <> '' and email_confirmed_at is not null and not coalesce(is_anonymous, false)) then raise exception 'Confirm your email first'; end if;
  if coalesce(p_zip, '') !~ '^[0-9]{5}$' then raise exception 'Enter a 5-digit ZIP code'; end if;
  if not (coalesce(p_events, false) or coalesce(p_promos, false)) then raise exception 'Pick at least one'; end if;
  insert into public.zev_news (user_id, zip, events, promos) values (uid, p_zip, coalesce(p_events, false), coalesce(p_promos, false))
    on conflict (user_id) do update set zip = excluded.zip, events = excluded.events, promos = excluded.promos,
      joined_at = case when public.zev_news.left_at is null then public.zev_news.joined_at else now() end, left_at = null;
  return public.zev_news_get();
end $$;
-- Unsubscribe link: works without signing in, and gives the same answer whether or not the link is real.
create or replace function public.zev_news_stop(p_token uuid) returns void
language sql security definer set search_path = '' as $$ update public.zev_news set left_at = now() where token = p_token and left_at is null $$;
-- The owner's private list: people who are subscribed right now.
create or replace function public.zev_news_list() returns json
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.zev_admins where user_id = auth.uid()) then raise exception 'Owner only'; end if;
  return coalesce((select json_agg(json_build_object('email', u.email, 'zip', n.zip, 'events', n.events, 'promos', n.promos, 'joined', n.joined_at, 'token', n.token) order by n.zip, n.joined_at)
    from public.zev_news n join auth.users u on u.id = n.user_id where n.left_at is null and u.email_confirmed_at is not null), '[]'::json);
end $$;
revoke execute on function public.zev_news_from_signup() from public, anon, authenticated;
revoke execute on function public.zev_news_get(), public.zev_news_set(boolean, text, boolean, boolean), public.zev_news_list(), public.zev_news_stop(uuid) from public, anon;
grant execute on function public.zev_news_get(), public.zev_news_set(boolean, text, boolean, boolean), public.zev_news_list(), public.zev_news_stop(uuid) to authenticated;
grant execute on function public.zev_news_stop(uuid) to anon;
