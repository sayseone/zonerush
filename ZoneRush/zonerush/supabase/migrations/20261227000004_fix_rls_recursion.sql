-- ============================================================
-- ZoneRush · Migration 0004 — fix RLS self-recursion
--
-- The original tournament_entries SELECT policy referenced
-- tournament_entries inside its own USING clause, which Postgres
-- rejects with "infinite recursion detected in policy".
--
-- Resolution: the membership checks move into SECURITY DEFINER
-- helpers that are evaluated with the table owner's rights, so the
-- policy never re-enters itself.
-- ============================================================

create or replace function public.is_tournament_creator(p_tournament uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.tournaments t
     where t.id = p_tournament and t.creator_id = p_user
  );
$$;

create or replace function public.is_tournament_participant(p_tournament uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.tournament_entries e
     where e.tournament_id = p_tournament and e.user_id = p_user
  );
$$;

revoke all on function public.is_tournament_creator(uuid, uuid) from public;
revoke all on function public.is_tournament_participant(uuid, uuid) from public;
grant execute on function public.is_tournament_creator(uuid, uuid) to authenticated;
grant execute on function public.is_tournament_participant(uuid, uuid) to authenticated;

-- rebuild the three policies that referenced tournament_entries / tournaments
drop policy if exists entries_select on public.tournament_entries;
create policy entries_select on public.tournament_entries
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_tournament_creator(tournament_id)
    or public.is_tournament_participant(tournament_id)
  );

drop policy if exists entries_update_self_or_creator on public.tournament_entries;
create policy entries_update_self_or_creator on public.tournament_entries
  for update to authenticated
  using (user_id = auth.uid() or public.is_tournament_creator(tournament_id));

drop policy if exists results_write on public.tournament_results;
create policy results_write on public.tournament_results
  for all to authenticated
  using (public.is_tournament_creator(tournament_id))
  with check (public.is_tournament_creator(tournament_id));

-- same treatment for tournament update/delete (no recursion there, but keeps
-- the authorisation logic in one place)
drop policy if exists tournaments_update_creator on public.tournaments;
create policy tournaments_update_creator on public.tournaments
  for update to authenticated
  using (creator_id = auth.uid())
  with check (creator_id = auth.uid());

drop policy if exists tournaments_delete_creator on public.tournaments;
create policy tournaments_delete_creator on public.tournaments
  for delete to authenticated
  using (creator_id = auth.uid() and status = 'open');

-- rooms: nothing to change (rpc only), but make sure the helper is granted
grant execute on function public.room_details(uuid) to authenticated;
grant execute on function public.tournament_roster(uuid) to authenticated;
grant execute on function public.tournament_slot_usage(uuid) to authenticated;
grant execute on function public.rpc_create_team(uuid, text) to authenticated;
grant execute on function public.rpc_join_team(uuid, uuid) to authenticated;
grant execute on function public.rpc_set_entry_status(uuid, public.entry_status) to authenticated;
grant execute on function public.rpc_set_room(uuid, text, text) to authenticated;
grant execute on function public.rpc_set_results(uuid, uuid, uuid, uuid) to authenticated;
grant execute on function public.rpc_create_guild(text, text, text) to authenticated;
grant execute on function public.rpc_invite_to_guild(uuid, uuid) to authenticated;
grant execute on function public.rpc_respond_invite(uuid, boolean) to authenticated;
grant execute on function public.rpc_leave_guild() to authenticated;
grant execute on function public.rpc_set_member_role(uuid, public.guild_role) to authenticated;
grant execute on function public.rpc_rate_limit(text, integer, integer, text) to authenticated, service_role;
