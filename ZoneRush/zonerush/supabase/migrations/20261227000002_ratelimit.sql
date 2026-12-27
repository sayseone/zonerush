-- ============================================================
-- ZoneRush · Migration 0002 — rate limiting + small conveniences
-- ============================================================

create table if not exists public.rate_limits (
  key          text primary key,
  count        integer not null default 0,
  window_start timestamptz not null default now()
);

alter table public.rate_limits enable row level security;
-- service_role only; no client policies on purpose
drop policy if exists rate_limits_none on public.rate_limits;
create policy rate_limits_none on public.rate_limits for select to authenticated using (false);

create or replace function public.rpc_rate_limit(
  p_bucket text,
  p_limit  integer,
  p_window integer,
  p_actor  text default null
)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  k        text;
  r        public.rate_limits;
  cur      integer;
begin
  k := p_bucket || ':' || coalesce(p_actor, coalesce(auth.uid()::text, 'anon'));

  insert into public.rate_limits (key, count, window_start)
  values (k, 1, now())
  on conflict (key) do update
    set count = case
                  when public.rate_limits.window_start < now() - make_interval(secs => p_window)
                  then 1 else public.rate_limits.count + 1
                end,
        window_start = case
                  when public.rate_limits.window_start < now() - make_interval(secs => p_window)
                  then now() else public.rate_limits.window_start
                end
  returning * into r;

  cur := r.count;
  return query
    select cur <= p_limit,
           greatest(0, p_limit - cur),
           r.window_start + make_interval(secs => p_window);
end $$;

-- opportunistic cleanup of stale buckets
create or replace function public.prune_rate_limits()
returns void language sql security definer set search_path = public as $$
  delete from public.rate_limits where window_start < now() - interval '1 day';
$$;

-- ------------------------------------------------------------
-- Convenience: participant id list for a tournament (used by notifications)
-- ------------------------------------------------------------
create or replace function public.tournament_participant_ids(p_tournament uuid, p_only_approved boolean default true)
returns setof uuid language sql stable security definer set search_path = public as $$
  select e.user_id
    from public.tournament_entries e
   where e.tournament_id = p_tournament
     and (not p_only_approved or e.status = 'approved');
$$;

-- ------------------------------------------------------------
-- Approval lock: creator can only flip pending -> approved/rejected, and a
-- rejected/withdrawn entry frees its slot automatically (status filter does it)
-- ------------------------------------------------------------
create or replace function public.rpc_entry_counts(p_tournament uuid)
returns table (approved integer, pending integer, teams integer)
language sql stable security definer set search_path = public as $$
  select
    (select count(*)::int from public.tournament_entries where tournament_id = p_tournament and status = 'approved'),
    (select count(*)::int from public.tournament_entries where tournament_id = p_tournament and status = 'pending'),
    (select count(distinct team_id)::int from public.tournament_entries where tournament_id = p_tournament and status in ('pending','approved'));
$$;
