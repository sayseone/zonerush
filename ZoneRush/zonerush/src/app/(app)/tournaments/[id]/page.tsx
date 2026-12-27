import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Crown,
  IndianRupee,
  Info,
  MapPin,
  Shield,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { signedUrl } from '@/lib/storage';
import { Avatar, Badge, Card, CardHeader } from '@/components/ui';
import { Countdown } from '@/components/Countdown';
import { QueryAlert } from '@/components/QueryAlert';
import { SubmitButton } from '@/components/SubmitButton';
import { createTeamAction, withdrawEntryAction } from '@/app/actions/tournaments';
import { cn, formatDateTime, inr, modeMeta, statusChip } from '@/lib/utils';
import type { TournamentMode, TournamentStatus } from '@/lib/types';
import {
  groupTeams,
  HostControls,
  MyEntryCard,
  PendingEntriesPanel,
  ResultsPanel,
  RoomPanel,
  SlotMeter,
  TeamsPanel,
  type ResultRow,
  type RosterRow,
} from './panels';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const { data } = await supabase.from('tournaments').select('name').eq('id', params.id).maybeSingle();
  return { title: data?.name ?? 'Tournament' };
}

export default async function TournamentPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { err?: string; ok?: string };
}) {
  const { user, profile } = await requireSession();
  const supabase = createClient();

  const { data: t } = await supabase
    .from('tournaments')
    .select(
      `*,
       creator:profiles!tournaments_creator_id_fkey ( id, name, in_game_name, avatar_path )`
    )
    .eq('id', params.id)
    .maybeSingle();

  if (!t) notFound();

  const [{ data: rosterRaw }, { data: usageRaw }, { data: roomRaw }, { data: resultsRaw }, qrUrl] = await Promise.all([
    supabase.rpc('tournament_roster', { p_tournament: params.id }),
    supabase.rpc('tournament_slot_usage', { p_tournament: params.id }),
    supabase.rpc('room_details', { p_tournament: params.id }),
    supabase
      .from('tournament_results')
      .select('position, team_id, teams(name)')
      .eq('tournament_id', params.id)
      .order('position'),
    t.qr_path ? signedUrl('tournament-qr', t.qr_path) : Promise.resolve(null),
  ]);

  const roster = (rosterRaw ?? []) as RosterRow[];
  const usage = (Array.isArray(usageRaw) ? usageRaw[0] : usageRaw) as
    | { teams_used: number; players: number; pending: number }
    | undefined;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as
    | { room_id: string | null; room_password: string | null; visible_at: string; released: boolean }
    | undefined;

  const results = ((resultsRaw ?? []) as unknown[]).map((r) => {
    const row = r as { position: number; team_id: string; teams: { name: string } | null };
    return { position: row.position, team_id: row.team_id, team_name: row.teams?.name ?? 'Team' } as ResultRow;
  });

  const meta = modeMeta(t.mode as TournamentMode);
  const chip = statusChip(t.status as TournamentStatus);
  const creator = t.creator as unknown as { id: string; name: string | null; in_game_name: string | null; avatar_path: string | null } | null;
  const creatorAvatar = creator?.avatar_path ? await signedUrl('avatars', creator.avatar_path) : null;

  const isCreator = t.creator_id === user.id;
  const myRow = roster.find((r) => r.user_id === user.id) ?? null;
  const teams = groupTeams(roster);
  const pending = roster.filter((r) => r.status === 'pending');
  const teamsUsed = usage?.teams_used ?? teams.length;
  const players = usage?.players ?? 0;

  const started = new Date(t.starts_at).getTime() <= Date.now();
  const canJoin = t.status === 'open' && !isCreator && !myRow && !started;
  const isTeamMode = meta.teamSize > 1;

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href="/tournaments"
        className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-ember"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All tournaments
      </Link>

      {/* --------------------------------------------------------- hero --- */}
      <div className={cn('relative mt-3 overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br p-5 sm:p-6', meta.gradient)}>
        <div className="relative">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={t.mode === 'br_solo' ? 'volt' : t.mode === 'br_duo' ? 'ice' : t.mode === 'cs_4v4' ? 'fuchsia' : 'ember'}>
              {meta.label}
            </Badge>
            <Badge tone={chip.tone}>{chip.label}</Badge>
            {t.entry_fee === 0 && <Badge tone="volt">Free entry</Badge>}
          </div>

          <h1 className="mt-3 text-2xl font-black leading-tight tracking-tight text-white sm:text-[32px]">{t.name}</h1>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-slate-400" /> {formatDateTime(t.starts_at)} IST
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" /> {t.map}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-slate-400" /> {meta.slotsLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <IndianRupee className="h-3.5 w-3.5 text-slate-400" /> {inr(t.entry_fee)}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-ink/50 px-3 py-1.5 backdrop-blur">
              <Clock className="h-3.5 w-3.5 text-ember" />
              <Countdown target={t.starts_at} />
            </div>

            <Link
              href={`/players/${creator?.id ?? t.creator_id}`}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-ink/40 px-2.5 py-1.5 text-[12px] backdrop-blur transition hover:bg-ink/70"
            >
              <Avatar src={creatorAvatar} name={creator?.name} size={20} />
              <span className="text-slate-400">Host</span>
              <span className="font-semibold text-white">{creator?.in_game_name ?? creator?.name ?? 'ZoneRush'}</span>
              {isCreator && <Crown className="h-3 w-3 text-amber-300" />}
            </Link>
          </div>
        </div>
      </div>

      <QueryAlert err={searchParams.err} ok={searchParams.ok} className="mt-4" />

      {/* --------------------------------------------------------- body --- */}
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ------------------------------------------------- left ------- */}
        <div className="space-y-4">
          {/* join / status */}
          {canJoin && (
            <Card className="p-5">
              <h2 className="text-[15px] font-bold text-white">
                {isTeamMode ? 'Lock your slot' : 'Join this tournament'}
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-slate-400">
                {isTeamMode
                  ? 'Create a team, or request to join an existing one. You can only join a team that already has a player from your guild.'
                  : 'You will be seeded as your own solo entry. The host approves every entry before it counts.'}
              </p>

              {!isTeamMode ? (
                <form action={createTeamAction} className="mt-4">
                  <input type="hidden" name="tournament_id" value={t.id} />
                  <input type="hidden" name="team_name" value="" />
                  <SubmitButton pendingLabel="Requesting…">Request a solo slot</SubmitButton>
                </form>
              ) : (
                <div className="mt-4 space-y-3">
                  <form action={createTeamAction} className="flex flex-col gap-2 sm:flex-row">
                    <input type="hidden" name="tournament_id" value={t.id} />
                    <input
                      name="team_name"
                      required
                      minLength={2}
                      maxLength={30}
                      placeholder="Your team name"
                      className="zr-input sm:flex-1"
                    />
                    <SubmitButton className="zr-btn-primary whitespace-nowrap sm:w-auto" pendingLabel="Creating…">
                      Create team
                    </SubmitButton>
                  </form>

                  {!profile.guild_id && (
                    <div className="rounded-xl border border-ember/25 bg-ember/[0.07] p-3">
                      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ember">
                        <Shield className="h-3.5 w-3.5" /> You&apos;re not in a guild yet
                      </p>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-slate-400">
                        You can create your own team, but to join someone else&apos;s team they must share your guild.{' '}
                        <Link href="/guilds" className="font-semibold text-ember hover:underline">
                          Join a guild
                        </Link>
                      </p>
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}

          <MyEntryCard entry={myRow} tournamentId={t.id} />

          {/* teams */}
          <Card className="overflow-hidden">
            <CardHeader
              title={isTeamMode ? 'Teams' : 'Solo players'}
              subtitle={`${teamsUsed}/${t.team_slots} slots taken · ${players} players approved`}
              action={<Users className="h-4 w-4 text-slate-500" />}
            />
            <div className="p-5 pt-3">
              <TeamsPanel
                teams={teams}
                maxTeamSize={t.max_team_size}
                meId={user.id}
                tournamentId={t.id}
                canJoin={canJoin}
                isCreator={isCreator}
                myGuildId={profile.guild_id}
              />
            </div>
          </Card>

          {/* prize + rules */}
          {t.prize_description && (
            <Card className="overflow-hidden">
              <CardHeader title="Prize pool" action={<Trophy className="h-4 w-4 text-amber-400" />} />
              <div className="px-5 pb-5 pt-3">
                <p className="whitespace-pre-wrap rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-4 text-[13.5px] leading-relaxed text-amber-100">
                  {t.prize_description}
                </p>
              </div>
            </Card>
          )}

          {t.rules && (
            <Card className="overflow-hidden">
              <CardHeader title="Rules" action={<Info className="h-4 w-4 text-slate-500" />} />
              <div className="px-5 pb-5 pt-3">
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-300">{t.rules}</p>
              </div>
            </Card>
          )}

          <ResultsPanel
            isCreator={isCreator}
            tournamentId={t.id}
            teams={teams.map((g) => ({ id: g.id, name: g.name }))}
            results={results}
            soloMode={!isTeamMode}
          />
        </div>

        {/* ------------------------------------------------ right ------- */}
        <div className="space-y-4">
          <SlotMeter
            used={teamsUsed}
            total={t.team_slots}
            players={players}
            label={isTeamMode ? 'Team slots' : 'Player slots'}
          />

          <Card className="p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Match details</h3>
            <dl className="mt-3 space-y-2.5 text-[12.5px]">
              {[
                { icon: Swords, k: 'Mode', v: meta.label },
                { icon: MapPin, k: 'Map', v: t.map },
                { icon: Users, k: 'Team size', v: `${t.max_team_size} player${t.max_team_size > 1 ? 's' : ''}` },
                { icon: IndianRupee, k: 'Entry fee', v: inr(t.entry_fee) },
                { icon: CalendarDays, k: 'Starts', v: formatDateTime(t.starts_at) },
              ].map(({ icon: Icon, k, v }) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <dt className="inline-flex items-center gap-2 text-slate-500">
                    <Icon className="h-3.5 w-3.5" /> {k}
                  </dt>
                  <dd className="text-right font-semibold text-slate-200">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {t.entry_fee > 0 && (
            <Card className="overflow-hidden">
              <CardHeader title="Pay the host" subtitle={`${inr(t.entry_fee)} entry · scan to pay`} />
              <div className="p-4 pt-3">
                {qrUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrUrl}
                    alt="Host payment QR"
                    className="mx-auto w-full max-w-[220px] rounded-xl border border-white/10 bg-white p-2"
                  />
                ) : (
                  <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-[12px] text-slate-500">
                    The host hasn&apos;t uploaded a payment QR yet.
                  </p>
                )}
                <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                  Pay, then submit your entry — the host approves you manually. Never send money to anyone but the listed host.
                </p>
              </div>
            </Card>
          )}

          <RoomPanel
            isCreator={isCreator}
            tournamentId={t.id}
            startsAt={t.starts_at}
            room={room ?? null}
            entryStatus={myRow?.status ?? null}
            hasRoom={Boolean(t.room_id)}
          />

          {isCreator && <PendingEntriesPanel pending={pending} tournamentId={t.id} />}
          {isCreator && <HostControls tournamentId={t.id} status={t.status} />}
        </div>
      </div>
    </div>
  );
}
