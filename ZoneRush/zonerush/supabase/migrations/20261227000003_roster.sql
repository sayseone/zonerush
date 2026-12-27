-- ============================================================
-- ZoneRush · Migration 0003 — public-safe roster projection
-- ============================================================

-- Players must be able to browse teams (and their guild affiliations) before
-- joining, but MUST NOT see other players' payment notes or private profile
-- data. This SECURITY DEFINER function returns exactly the safe projection.
create or replace function public.tournament_roster(p_tournament uuid)
returns table (
  team_id      uuid,
  team_name    text,
  captain_id   uuid,
  entry_id     uuid,
  user_id      uuid,
  ign          text,
  game_uid     text,
  status       public.entry_status,
  guild_id     uuid,
  guild_tag    text,
  guild_name   text,
  avatar_path  text,
  created_at   timestamptz
)
language plpgsql stable security definer set search_path = public as $$
declare
  uid      uuid := auth.uid();
  t        public.tournaments;
  elevated boolean;
begin
  select * into t from public.tournaments where id = p_tournament;
  if t.id is null then return; end if;

  -- UIDs are only revealed to the host and to players already in the bracket
  elevated := (t.creator_id = uid) or exists (
    select 1 from public.tournament_entries e
     where e.tournament_id = t.id and e.user_id = uid
  );

  return query
    select tm.id,
           tm.name,
           tm.captain_id,
           e.id,
           e.user_id,
           e.ign,
           case when elevated then e.game_uid else null end,
           e.status,
           p.guild_id,
           g.tag,
           g.name,
           p.avatar_path,
           e.created_at
      from public.tournament_entries e
      join public.teams tm on tm.id = e.team_id
      join public.profiles p on p.id = e.user_id
      left join public.guilds g on g.id = p.guild_id
     where e.tournament_id = t.id
     order by tm.created_at, e.created_at;
end $$;

revoke all on function public.tournament_roster(uuid) from public;
grant execute on function public.tournament_roster(uuid) to authenticated;

-- Small helper: how many slots a tournament has consumed (pending + approved).
create or replace function public.tournament_slot_usage(p_tournament uuid)
returns table (teams_used integer, players integer, pending integer)
language sql stable security definer set search_path = public as $$
  select
    (select count(distinct team_id)::int from public.tournament_entries
      where tournament_id = p_tournament and status in ('pending','approved')),
    (select count(*)::int from public.tournament_entries
      where tournament_id = p_tournament and status = 'approved'),
    (select count(*)::int from public.tournament_entries
      where tournament_id = p_tournament and status = 'pending');
$$;
