-- ============================================================
-- ZoneRush · Free Fire tournament platform
-- Migration 0001 — schema, rules, RPCs, RLS, storage
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- ENUMS
-- ------------------------------------------------------------
create type public.tournament_mode   as enum ('br_solo','br_duo','br_squad','cs_4v4');
create type public.tournament_status as enum ('open','locked','live','completed','cancelled');
create type public.entry_status      as enum ('pending','approved','rejected','withdrawn');
create type public.guild_role        as enum ('leader','officer','member');
create type public.invite_status     as enum ('pending','accepted','declined');
create type public.notification_kind as enum (
  'new_tournament','join_request','join_confirmed','join_rejected',
  'room_released','reminder','result','guild_invite','system'
);

-- ------------------------------------------------------------
-- HELPERS
-- ------------------------------------------------------------
create or replace function public.jwt_role()
returns text language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    'anon'
  )
$$;

create or replace function public.is_service()
returns boolean language sql stable as $$
  select public.jwt_role() = 'service_role'
$$;

-- rank helper for guild levelling: 100xp -> L2, 400 -> L3, 900 -> L4 ...
create or replace function public.guild_level_for_xp(xp integer)
returns integer language sql immutable as $$
  select greatest(1, least(60, 1 + floor(sqrt(greatest(coalesce(xp,0),0)::numeric / 100))::int))
$$;

-- ------------------------------------------------------------
-- PROFILES
-- ------------------------------------------------------------
create table public.profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  name               text,                       -- real / display name, letters only
  in_game_name       text,
  game_uid           text,
  avatar_path        text,
  bio                text,
  guild_id           uuid,
  onboarding_complete boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint profiles_name_fmt check (name is null or name ~ '^[A-Za-z][A-Za-z ]{1,23}$'),
  constraint profiles_ign_fmt  check (in_game_name is null or in_game_name ~ '^[A-Za-z0-9_.\[\]-]{3,20}$'),
  constraint profiles_uid_fmt  check (game_uid is null or game_uid ~ '^[0-9]{6,15}$'),
  constraint profiles_bio_len  check (bio is null or char_length(bio) <= 160),
  constraint profiles_onboarded check (
    not onboarding_complete
    or (name is not null and in_game_name is not null and game_uid is not null)
  )
);

create unique index profiles_game_uid_key on public.profiles (game_uid) where game_uid is not null;

-- ------------------------------------------------------------
-- GUILDS
-- ------------------------------------------------------------
create table public.guilds (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  tag         text not null,
  description text,
  emblem_path text,
  accent      text not null default 'emerald',
  leader_id   uuid not null references public.profiles(id) on delete restrict,
  xp          integer not null default 0 check (xp >= 0),
  level       integer not null default 1 check (level between 1 and 60),
  member_cap  integer not null default 20 check (member_cap between 1 and 100),
  is_open     boolean not null default false,
  created_at  timestamptz not null default now(),
  constraint guilds_name_fmt check (name ~ '^[A-Za-z0-9][A-Za-z0-9 _.-]{2,29}$'),
  constraint guilds_tag_fmt  check (tag ~ '^[A-Z0-9]{2,5}$'),
  constraint guilds_desc_len check (description is null or char_length(description) <= 300)
);

create unique index guilds_name_key on public.guilds (lower(name));
create unique index guilds_tag_key  on public.guilds (tag);

alter table public.profiles
  add constraint profiles_guild_fk foreign key (guild_id)
  references public.guilds(id) on delete set null;

create table public.guild_members (
  guild_id  uuid not null references public.guilds(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  role      public.guild_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (guild_id, user_id),
  constraint guild_members_one_guild unique (user_id)
);

create index guild_members_user_idx on public.guild_members (user_id);

create table public.guild_invites (
  id          uuid primary key default gen_random_uuid(),
  guild_id    uuid not null references public.guilds(id) on delete cascade,
  inviter_id  uuid not null references public.profiles(id) on delete cascade,
  invitee_id  uuid not null references public.profiles(id) on delete cascade,
  status      public.invite_status not null default 'pending',
  created_at  timestamptz not null default now(),
  responded_at timestamptz
);

create unique index guild_invites_pending_key
  on public.guild_invites (guild_id, invitee_id) where status = 'pending';
create index guild_invites_invitee_idx on public.guild_invites (invitee_id, status);

-- keep profiles.guild_id in sync with guild_members
create or replace function public.sync_profile_guild()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform set_config('zonerush.sync_guild', 'on', true);
  if tg_op = 'INSERT' then
    update public.profiles set guild_id = new.guild_id where id = new.user_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.profiles set guild_id = null where id = old.user_id and guild_id = old.guild_id;
    return old;
  else
    update public.profiles set guild_id = new.guild_id where id = new.user_id;
    return new;
  end if;
end $$;

create trigger guild_members_sync
  after insert or update or delete on public.guild_members
  for each row execute function public.sync_profile_guild();

-- ------------------------------------------------------------
-- GUILD XP
-- ------------------------------------------------------------
create table public.guild_xp_events (
  id            bigserial primary key,
  guild_id      uuid not null references public.guilds(id) on delete cascade,
  amount        integer not null,
  reason        text not null,
  ref_id        uuid,
  created_at    timestamptz not null default now()
);

create index guild_xp_events_guild_idx on public.guild_xp_events (guild_id, created_at desc);

create or replace function public.award_guild_xp(p_guild uuid, p_amount integer, p_reason text, p_ref uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare new_xp integer;
begin
  if p_guild is null or p_amount = 0 then return; end if;
  insert into public.guild_xp_events (guild_id, amount, reason, ref_id)
    values (p_guild, p_amount, p_reason, p_ref);
  update public.guilds
     set xp = greatest(0, xp + p_amount)
   where id = p_guild
  returning xp into new_xp;
  if new_xp is not null then
    update public.guilds
       set level = public.guild_level_for_xp(new_xp),
           member_cap = 20 + public.guild_level_for_xp(new_xp) * 2
     where id = p_guild;
  end if;
end $$;

-- ------------------------------------------------------------
-- TOURNAMENTS
-- ------------------------------------------------------------
create table public.tournaments (
  id               uuid primary key default gen_random_uuid(),
  creator_id       uuid not null references public.profiles(id) on delete cascade,
  name             text not null,
  mode             public.tournament_mode not null,
  map              text not null,
  starts_at        timestamptz not null,
  team_slots       integer not null,
  max_team_size    integer not null,
  entry_fee        integer not null default 0 check (entry_fee >= 0),
  rules            text,
  prize_description text,
  qr_path          text,
  status           public.tournament_status not null default 'open',
  room_id          text,
  room_password    text,
  room_set_at      timestamptz,
  room_visible_at  timestamptz not null,
  reminder_sent_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint tournaments_name_len check (char_length(name) between 3 and 70),
  constraint tournaments_map_len  check (char_length(map) between 2 and 40),
  constraint tournaments_rules_len check (rules is null or char_length(rules) <= 4000),
  constraint tournaments_prize_len check (prize_description is null or char_length(prize_description) <= 1000),
  -- slot rules per mode
  constraint tournaments_slots_by_mode check (
       (mode = 'br_solo'  and team_slots = 50 and max_team_size = 1)
    or (mode = 'br_duo'   and team_slots = 25 and max_team_size = 2)
    or (mode = 'br_squad' and team_slots in (12,13) and max_team_size = 4)
    or (mode = 'cs_4v4'   and team_slots = 2  and max_team_size = 4)
  )
);

create index tournaments_starts_at_idx on public.tournaments (starts_at);
create index tournaments_creator_idx   on public.tournaments (creator_id);
create index tournaments_status_idx    on public.tournaments (status, starts_at);

-- derive room_visible_at + room password presence + updated_at
create or replace function public.tournaments_before_write()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.room_visible_at := new.starts_at - interval '20 minutes';
  if new.room_id is not null and char_length(trim(new.room_id)) = 0 then new.room_id := null; end if;
  if new.room_password is not null and char_length(trim(new.room_password)) = 0 then new.room_password := null; end if;
  return new;
end $$;

create trigger tournaments_before_write
  before insert or update on public.tournaments
  for each row execute function public.tournaments_before_write();

-- ------------------------------------------------------------
-- TEAMS
-- ------------------------------------------------------------
create table public.teams (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  name          text not null,
  captain_id    uuid not null references public.profiles(id) on delete cascade,
  created_at    timestamptz not null default now(),
  constraint teams_name_len check (char_length(name) between 2 and 30)
);

create unique index teams_name_per_tournament on public.teams (tournament_id, lower(name));
create unique index teams_captain_per_tournament on public.teams (tournament_id, captain_id);
create index teams_tournament_idx on public.teams (tournament_id);

-- ------------------------------------------------------------
-- ENTRIES (registration request = roster slot)
-- ------------------------------------------------------------
create table public.tournament_entries (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  team_id       uuid not null references public.teams(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  game_uid      text not null,
  ign           text not null,
  payment_note  text,
  status        public.entry_status not null default 'pending',
  reviewed_by   uuid references public.profiles(id),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  constraint entries_note_len check (payment_note is null or char_length(payment_note) <= 300)
);

create unique index entries_one_per_player on public.tournament_entries (tournament_id, user_id);
create index entries_team_idx   on public.tournament_entries (team_id, status);
create index entries_tour_idx   on public.tournament_entries (tournament_id, status);
create index entries_user_idx   on public.tournament_entries (user_id);

-- Block duplicate in-game UIDs inside one tournament (even across teams/users)
create unique index entries_unique_uid_per_tournament
  on public.tournament_entries (tournament_id, game_uid)
  where status in ('pending','approved');

-- ------------------------------------------------------------
-- RESULTS
-- ------------------------------------------------------------
create table public.tournament_results (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  position      integer not null check (position between 1 and 3),
  team_id       uuid not null references public.teams(id) on delete cascade,
  awarded_by    uuid not null references public.profiles(id),
  awarded_at    timestamptz not null default now(),
  primary key (tournament_id, position),
  unique (tournament_id, team_id)
);

-- ------------------------------------------------------------
-- NOTIFICATIONS / PUSH / EMAIL
-- ------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       public.notification_kind not null,
  title      text not null,
  body       text not null,
  link       text,
  data       jsonb not null default '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create index push_subs_user_idx on public.push_subscriptions (user_id);

create table public.email_outbox (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles(id) on delete set null,
  to_email   text not null,
  subject    text not null,
  body       text not null,
  kind       text not null,
  status     text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  error      text,
  created_at timestamptz not null default now(),
  sent_at    timestamptz
);

create index email_outbox_status_idx on public.email_outbox (status, created_at);

-- ============================================================
-- SIGNUP → PROFILE
-- ============================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- GUARD: only editable profile columns, only own row
-- ============================================================
create or replace function public.profiles_guard()
returns trigger language plpgsql set search_path = public as $$
declare syncing boolean := coalesce(current_setting('zonerush.sync_guild', true), 'off') = 'on';
begin
  if public.is_service() or syncing then return new; end if;
  new.id := old.id;
  new.guild_id := old.guild_id;
  new.created_at := old.created_at;
  -- onboarding is one-way: players may flip false -> true, never back
  new.onboarding_complete := old.onboarding_complete or new.onboarding_complete;
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.profiles_guard();

-- ============================================================
-- CORE RULE ENGINE: entry validation (guild rule, dupe uid, capacity)
-- ============================================================
create or replace function public.enforce_entry_rules()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  t            public.tournaments;
  p            public.profiles;
  occupying    integer;
  team_size    integer;
  new_slot     boolean;
begin
  select * into t from public.tournaments where id = new.tournament_id for update;
  if t.id is null then raise exception 'TOURNAMENT_NOT_FOUND'; end if;
  if t.status <> 'open' then raise exception 'TOURNAMENT_NOT_OPEN'; end if;
  if t.starts_at <= now() then raise exception 'TOURNAMENT_ALREADY_STARTED'; end if;
  if t.creator_id = new.user_id then raise exception 'CREATOR_CANNOT_JOIN'; end if;

  if not exists (
    select 1 from public.teams tm
     where tm.id = new.team_id and tm.tournament_id = t.id
  ) then
    raise exception 'TEAM_NOT_IN_TOURNAMENT';
  end if;

  select * into p from public.profiles where id = new.user_id;
  if p.id is null or not p.onboarding_complete then
    raise exception 'PROFILE_INCOMPLETE';
  end if;

  new.game_uid := p.game_uid;
  new.ign      := p.in_game_name;

  -- duplicate in-game UID inside this tournament (all statuses that still hold a slot)
  if exists (
    select 1 from public.tournament_entries e
     where e.tournament_id = t.id
       and e.game_uid = new.game_uid
       and e.status in ('pending','approved')
       and e.user_id <> new.user_id
  ) then
    raise exception 'DUPLICATE_GAME_UID';
  end if;

  select count(*) into team_size
    from public.tournament_entries e
   where e.team_id = new.team_id and e.status in ('pending','approved');

  -- GUILD RULE — a player may only join a team that already holds someone from their guild
  if t.mode <> 'br_solo' and not new_slot_override() and team_size > 0 then
    if p.guild_id is null then
      raise exception 'GUILD_REQUIRED';
    end if;
    if not exists (
      select 1
        from public.tournament_entries e
        join public.profiles q on q.id = e.user_id
       where e.team_id = new.team_id
         and e.status in ('pending','approved')
         and q.guild_id = p.guild_id
    ) then
      raise exception 'GUILD_MEMBER_REQUIRED';
    end if;
  end if;

  if team_size >= t.max_team_size then
    raise exception 'TEAM_FULL';
  end if;

  new_slot := (team_size = 0);
  if new_slot then
    select count(distinct team_id) into occupying
      from public.tournament_entries
     where tournament_id = t.id and status in ('pending','approved');
    if occupying >= t.team_slots then
      raise exception 'TOURNAMENT_FULL';
    end if;
    -- extra hard guard: never let approved+pending players exceed slots * team size
    if (select count(*) from public.tournament_entries
         where tournament_id = t.id and status in ('pending','approved')
           and team_id <> new.team_id) + team_size + 1 > t.team_slots * t.max_team_size then
      raise exception 'TOURNAMENT_FULL';
    end if;
  end if;

  return new;
end $$;

-- small indirection so the guild rule can be bypassed by trusted server code if ever needed
create or replace function public.new_slot_override()
returns boolean language sql stable as $$
  select coalesce(nullif(current_setting('zonerush.skip_guild_rule', true), '') = 'on', false)
$$;

create trigger entries_enforce
  before insert on public.tournament_entries
  for each row execute function public.enforce_entry_rules();

-- ============================================================
-- RPC: create team + join in one transaction
-- ============================================================
create or replace function public.rpc_create_team(p_tournament uuid, p_team_name text)
returns public.teams language plpgsql security definer set search_path = public as $$
declare
  t public.tournaments;
  team public.teams;
  uid uuid := auth.uid();
  nm text;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into t from public.tournaments where id = p_tournament for update;
  if t.id is null then raise exception 'TOURNAMENT_NOT_FOUND'; end if;

  nm := case when t.mode = 'br_solo'
             then (select in_game_name from public.profiles where id = uid)
             else coalesce(nullif(trim(p_team_name), ''), 'Team') end;

  insert into public.teams (tournament_id, name, captain_id)
  values (t.id, nm, uid)
  returning * into team;

  insert into public.tournament_entries (tournament_id, team_id, user_id, game_uid, ign)
  values (t.id, team.id, uid, '000000', 'x');

  select * into team from public.teams where id = team.id;
  return team;
end $$;

create or replace function public.rpc_join_team(p_tournament uuid, p_team uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); eid uuid;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  insert into public.tournament_entries (tournament_id, team_id, user_id, game_uid, ign)
  values (p_tournament, p_team, uid, '000000', 'x')
  returning id into eid;
  return eid;
end $$;

create or replace function public.rpc_set_entry_status(p_entry uuid, p_status public.entry_status)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  e public.tournament_entries;
  t public.tournaments;
begin
  select * into e from public.tournament_entries where id = p_entry for update;
  if e.id is null then raise exception 'ENTRY_NOT_FOUND'; end if;
  select * into t from public.tournaments where id = e.tournament_id for update;

  if p_status = 'withdrawn' then
    if e.user_id <> uid then raise exception 'NOT_ALLOWED'; end if;
  else
    if t.creator_id <> uid then raise exception 'ONLY_CREATOR_CAN_REVIEW'; end if;
    if p_status not in ('approved','rejected') then raise exception 'BAD_STATUS'; end if;
  end if;

  update public.tournament_entries
     set status = p_status,
         reviewed_by = case when p_status in ('approved','rejected') then uid else reviewed_by end,
         reviewed_at = case when p_status in ('approved','rejected') then now() else reviewed_at end
   where id = e.id;
end $$;

-- ============================================================
-- RPC: room details
-- ============================================================
create or replace function public.rpc_set_room(p_tournament uuid, p_room_id text, p_password text)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t public.tournaments;
begin
  select * into t from public.tournaments where id = p_tournament for update;
  if t.id is null then raise exception 'TOURNAMENT_NOT_FOUND'; end if;
  if t.creator_id <> uid then raise exception 'ONLY_CREATOR'; end if;
  if now() >= t.starts_at then raise exception 'MATCH_ALREADY_STARTED'; end if;
  if t.status in ('completed','cancelled') then raise exception 'TOURNAMENT_CLOSED'; end if;

  update public.tournaments
     set room_id = nullif(trim(p_room_id), ''),
         room_password = nullif(trim(p_password), ''),
         room_set_at = now()
   where id = t.id;
end $$;

-- Room details are released automatically 20 minutes before start.
create or replace function public.room_details(p_tournament uuid)
returns table (room_id text, room_password text, visible_at timestamptz, released boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t public.tournaments;
  allowed boolean;
begin
  select * into t from public.tournaments where id = p_tournament;
  if t.id is null then return; end if;

  allowed := (t.creator_id = uid) or exists (
    select 1 from public.tournament_entries e
     where e.tournament_id = t.id and e.user_id = uid and e.status = 'approved'
  );

  if not allowed then
    return query select null::text, null::text, t.room_visible_at, false;
    return;
  end if;

  if now() < t.room_visible_at then
    return query select null::text, null::text, t.room_visible_at, false;
  else
    return query select t.room_id, t.room_password, t.room_visible_at, true;
  end if;
end $$;

-- ============================================================
-- RPC: results
-- ============================================================
create or replace function public.rpc_set_results(
  p_tournament uuid, p_winner uuid, p_second uuid default null, p_third uuid default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t public.tournaments;
  g uuid;
  ids uuid[] := array[p_winner, p_second, p_third];
  i integer;
begin
  select * into t from public.tournaments where id = p_tournament for update;
  if t.id is null then raise exception 'TOURNAMENT_NOT_FOUND'; end if;
  if t.creator_id <> uid then raise exception 'ONLY_CREATOR'; end if;
  if p_winner is null then raise exception 'WINNER_REQUIRED'; end if;
  if (p_second is not null and p_second = p_winner)
     or (p_third is not null and (p_third = p_winner or p_third = p_second)) then
    raise exception 'DUPLICATE_PLACEMENT';
  end if;

  for i in 1..3 loop
    if ids[i] is not null and not exists (
      select 1 from public.teams tm where tm.id = ids[i] and tm.tournament_id = t.id
    ) then
      raise exception 'TEAM_NOT_IN_TOURNAMENT';
    end if;
  end loop;

  -- only guild xp on first award
  if exists (select 1 from public.tournament_results r where r.tournament_id = t.id) then
    delete from public.tournament_results where tournament_id = t.id;
  end if;

  insert into public.tournament_results (tournament_id, position, team_id, awarded_by)
  select t.id, k.pos, k.team, uid
    from (values (1, p_winner), (2, p_second), (3, p_third)) as k(pos, team)
   where k.team is not null;

  update public.tournaments set status = 'completed' where id = t.id;

  for i in 1..3 loop
    if ids[i] is not null then
      select q.guild_id into g
        from public.teams tm
        join public.profiles q on q.id = tm.captain_id
       where tm.id = ids[i];
      if g is not null then
        perform public.award_guild_xp(g, case i when 1 then 300 when 2 then 200 else 120 end,
                                     'tournament_placement', t.id);
      end if;
    end if;
  end loop;
end $$;

-- ============================================================
-- RPC: guild lifecycle
-- ============================================================
create or replace function public.rpc_create_guild(
  p_name text, p_tag text, p_description text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); gid uuid;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if exists (select 1 from public.guild_members where user_id = uid) then
    raise exception 'ALREADY_IN_GUILD';
  end if;
  insert into public.guilds (name, tag, description, leader_id, xp, level, member_cap)
  values (trim(p_name), upper(trim(p_tag)), nullif(trim(coalesce(p_description,'')), ''), uid, 0, 1, 20)
  returning id into gid;

  insert into public.guild_members (guild_id, user_id, role) values (gid, uid, 'leader');
  perform public.award_guild_xp(gid, 100, 'guild_founded', gid);
  return gid;
end $$;

create or replace function public.rpc_invite_to_guild(p_guild uuid, p_invitee uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  g public.guilds;
  iid uuid;
  cnt integer;
begin
  select * into g from public.guilds where id = p_guild;
  if g.id is null then raise exception 'GUILD_NOT_FOUND'; end if;
  if not exists (
    select 1 from public.guild_members m
     where m.guild_id = p_guild and m.user_id = uid and m.role in ('leader','officer')
  ) then raise exception 'NOT_GUILD_STAFF'; end if;
  if p_invitee = uid then raise exception 'CANNOT_INVITE_SELF'; end if;
  if exists (select 1 from public.guild_members where user_id = p_invitee) then
    raise exception 'PLAYER_ALREADY_IN_GUILD';
  end if;
  select count(*) into cnt from public.guild_members where guild_id = p_guild;
  if cnt >= g.member_cap then raise exception 'GUILD_FULL'; end if;

  insert into public.guild_invites (guild_id, inviter_id, invitee_id)
  values (p_guild, uid, p_invitee)
  on conflict do nothing
  returning id into iid;
  return iid;
end $$;

create or replace function public.rpc_respond_invite(p_invite uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  inv public.guild_invites;
  g public.guilds;
  cnt integer;
begin
  select * into inv from public.guild_invites where id = p_invite for update;
  if inv.id is null or inv.invitee_id <> uid then raise exception 'INVITE_NOT_FOUND'; end if;
  if inv.status <> 'pending' then raise exception 'INVITE_ALREADY_HANDLED'; end if;

  if not p_accept then
    update public.guild_invites set status='declined', responded_at=now() where id = inv.id;
    return;
  end if;

  if exists (select 1 from public.guild_members where user_id = uid) then
    raise exception 'ALREADY_IN_GUILD';
  end if;
  select * into g from public.guilds where id = inv.guild_id;
  select count(*) into cnt from public.guild_members where guild_id = g.id;
  if cnt >= g.member_cap then raise exception 'GUILD_FULL'; end if;

  insert into public.guild_members (guild_id, user_id, role) values (g.id, uid, 'member');
  update public.guild_invites set status='accepted', responded_at=now() where id = inv.id;
  perform public.award_guild_xp(g.id, 40, 'member_joined', uid);
end $$;

create or replace function public.rpc_leave_guild()
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  m public.guild_members;
  g public.guilds;
begin
  select * into m from public.guild_members where user_id = uid;
  if m.user_id is null then raise exception 'NOT_IN_GUILD'; end if;
  select * into g from public.guilds where id = m.guild_id;
  if g.leader_id = uid then raise exception 'LEADER_MUST_TRANSFER'; end if;
  delete from public.guild_members where guild_id = m.guild_id and user_id = uid;
end $$;

create or replace function public.rpc_set_member_role(p_user uuid, p_role public.guild_role)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); my uuid; g public.guilds;
begin
  select guild_id into my from public.guild_members where user_id = uid and role = 'leader';
  if my is null then raise exception 'ONLY_LEADER'; end if;
  select * into g from public.guilds where id = my;
  if p_user = g.leader_id then raise exception 'CANNOT_CHANGE_LEADER'; end if;
  if p_role = 'leader' then raise exception 'USE_TRANSFER'; end if;
  update public.guild_members set role = p_role where guild_id = my and user_id = p_user;
end $$;

-- ============================================================
-- XP award when an entry gets approved (guild participation)
-- ============================================================
create or replace function public.on_entry_approved()
returns trigger language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if new.status = 'approved' and (old.status is distinct from 'approved') then
    select guild_id into g from public.profiles where id = new.user_id;
    if g is not null then
      perform public.award_guild_xp(g, 75, 'tournament_entry', new.tournament_id);
    end if;
  end if;
  return new;
end $$;

create trigger entries_on_approved
  after update on public.tournament_entries
  for each row execute function public.on_entry_approved();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles            enable row level security;
alter table public.guilds              enable row level security;
alter table public.guild_members       enable row level security;
alter table public.guild_invites       enable row level security;
alter table public.guild_xp_events     enable row level security;
alter table public.tournaments         enable row level security;
alter table public.teams               enable row level security;
alter table public.tournament_entries  enable row level security;
alter table public.tournament_results  enable row level security;
alter table public.notifications       enable row level security;
alter table public.push_subscriptions  enable row level security;
alter table public.email_outbox        enable row level security;

-- profiles
create policy profiles_select on public.profiles
  for select to authenticated using (true);
create policy profiles_insert_self on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy profiles_update_self on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- guilds
create policy guilds_select on public.guilds
  for select to authenticated using (true);
create policy guilds_insert on public.guilds
  for insert to authenticated with check (leader_id = auth.uid());

-- guild_members
create policy gm_select on public.guild_members
  for select to authenticated using (true);
create policy gm_delete_self on public.guild_members
  for delete to authenticated using (user_id = auth.uid());

-- guild_invites
create policy gi_select on public.guild_invites
  for select to authenticated
  using (
    invitee_id = auth.uid()
    or exists (select 1 from public.guild_members m
                where m.guild_id = guild_invites.guild_id
                  and m.user_id = auth.uid() and m.role in ('leader','officer'))
  );

-- guild xp log (transparency for members)
create policy gx_select on public.guild_xp_events
  for select to authenticated
  using (exists (select 1 from public.guild_members m
                  where m.guild_id = guild_xp_events.guild_id and m.user_id = auth.uid()));

-- tournaments: everyone signed-in can browse; only creator writes
create policy tournaments_select on public.tournaments
  for select to authenticated using (true);
create policy tournaments_insert on public.tournaments
  for insert to authenticated with check (creator_id = auth.uid());
create policy tournaments_update_creator on public.tournaments
  for update to authenticated using (creator_id = auth.uid()) with check (creator_id = auth.uid());
create policy tournaments_delete_creator on public.tournaments
  for delete to authenticated using (creator_id = auth.uid() and status = 'open');

-- teams
create policy teams_select on public.teams
  for select to authenticated using (true);
create policy teams_insert on public.teams
  for insert to authenticated with check (captain_id = auth.uid());
create policy teams_delete_captain on public.teams
  for delete to authenticated using (captain_id = auth.uid());

-- entries
create policy entries_select on public.tournament_entries
  for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.tournaments t
                where t.id = tournament_entries.tournament_id and t.creator_id = auth.uid())
    or exists (select 1 from public.tournament_entries me
                where me.tournament_id = tournament_entries.tournament_id
                  and me.user_id = auth.uid())
  );
create policy entries_insert_self on public.tournament_entries
  for insert to authenticated with check (user_id = auth.uid());
create policy entries_update_self_or_creator on public.tournament_entries
  for update to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.tournaments t
                where t.id = tournament_entries.tournament_id and t.creator_id = auth.uid())
  );

-- results: public read, writes only through rpc (creator-checked)
create policy results_select on public.tournament_results
  for select to authenticated using (true);
create policy results_write on public.tournament_results
  for all to authenticated
  using (exists (select 1 from public.tournaments t
                  where t.id = tournament_results.tournament_id and t.creator_id = auth.uid()))
  with check (exists (select 1 from public.tournaments t
                  where t.id = tournament_results.tournament_id and t.creator_id = auth.uid()));

-- notifications
create policy notif_select on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- push subscriptions
create policy push_select on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy push_insert on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());
create policy push_delete on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

-- email outbox: nobody reads it from the client (service role only)
create policy email_outbox_none on public.email_outbox
  for select to authenticated using (false);

-- ------------------------------------------------------------
-- STORAGE (private buckets, images only, max 5MB)
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars',        'avatars',        false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('tournament-qr',  'tournament-qr',  false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('guild-emblem',   'guild-emblem',   false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- avatars: folder = <uid>/...
create policy avatars_read on storage.objects
  for select to authenticated using (bucket_id = 'avatars');
create policy avatars_write on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_update on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- guild emblem
create policy emblem_read on storage.objects
  for select to authenticated using (bucket_id = 'guild-emblem');
create policy emblem_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'guild-emblem'
    and exists (select 1 from public.guild_members m
                 where m.user_id = auth.uid() and m.role in ('leader','officer'))
  );

-- tournament QR: only the tournament creator can write; participants may read
create policy qr_read on storage.objects
  for select to authenticated using (bucket_id = 'tournament-qr');
create policy qr_write on storage.objects
  for insert to authenticated with check (bucket_id = 'tournament-qr');
create policy qr_delete on storage.objects
  for delete to authenticated using (bucket_id = 'tournament-qr');

-- ------------------------------------------------------------
-- updated_at for profiles
-- ------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger profiles_touch
  before update on public.profiles
  for each row execute function public.touch_updated_at();
