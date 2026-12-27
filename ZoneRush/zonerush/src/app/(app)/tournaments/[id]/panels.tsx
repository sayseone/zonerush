import { Check, Crown, KeyRound, Lock, Medal, ShieldCheck, Trash2, Trophy, Users, X } from 'lucide-react';
import { Avatar, Badge, Card, CardHeader, EmptyState, Progress } from '@/components/ui';
import { ConfirmSubmit, SubmitButton } from '@/components/SubmitButton';
import { Countdown } from '@/components/Countdown';
import {
  joinTeamAction,
  reviewEntryAction,
  withdrawEntryAction,
  setRoomAction,
  setResultsAction,
  setTournamentStatusAction,
  deleteTournamentAction,
} from '@/app/actions/tournaments';
import { cn, formatDateTime, ordinal } from '@/lib/utils';

export type RosterRow = {
  team_id: string;
  team_name: string;
  captain_id: string;
  entry_id: string;
  user_id: string;
  ign: string;
  game_uid: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
  guild_id: string | null;
  guild_tag: string | null;
  guild_name: string | null;
  avatar_path: string | null;
  created_at: string;
};

export type TeamGroup = {
  id: string;
  name: string;
  captainId: string;
  members: RosterRow[];
  approved: RosterRow[];
  pending: RosterRow[];
  guildTag: string | null;
};

export function groupTeams(rows: RosterRow[]): TeamGroup[] {
  const map = new Map<string, TeamGroup>();
  for (const r of rows) {
    if (r.status === 'withdrawn' || r.status === 'rejected') continue;
    let g = map.get(r.team_id);
    if (!g) {
      g = {
        id: r.team_id,
        name: r.team_name,
        captainId: r.captain_id,
        members: [],
        approved: [],
        pending: [],
        guildTag: r.guild_tag,
      };
      map.set(r.team_id, g);
    }
    g.members.push(r);
    if (r.status === 'approved') g.approved.push(r);
    if (r.status === 'pending') g.pending.push(r);
    if (!g.guildTag && r.guild_tag) g.guildTag = r.guild_tag;
  }
  return [...map.values()];
}

/* ------------------------------------------------------------- teams ----- */
export function TeamsPanel({
  teams,
  maxTeamSize,
  meId,
  tournamentId,
  canJoin,
  isCreator,
  myGuildId,
}: {
  teams: TeamGroup[];
  maxTeamSize: number;
  meId: string;
  tournamentId: string;
  canJoin: boolean;
  isCreator: boolean;
  myGuildId: string | null;
}) {
  if (teams.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-7 w-7" />}
        title="No teams yet"
        body="Be the first to lock a slot. If you're playing solo, you'll be seeded automatically."
      />
    );
  }

  return (
    <div className="space-y-2.5">
      {teams.map((team) => {
        const full = team.approved.length >= maxTeamSize;
        const alreadyIn = team.members.some((m) => m.user_id === meId);
        // Guild rule: a team that already has members requires a guildmate
        const sharesGuild = myGuildId
          ? team.members.some((m) => m.guild_id === myGuildId)
          : false;
        const blockedReason = !canJoin
          ? null
          : full
            ? 'Team full'
            : team.members.length > 0 && !sharesGuild
              ? 'No guildmate on this team'
              : null;

        return (
          <div
            key={team.id}
            className={cn(
              'rounded-xl border p-3.5 transition',
              alreadyIn ? 'border-volt/30 bg-volt/[0.05]' : 'border-white/[0.07] bg-white/[0.02]'
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-black',
                    full ? 'bg-rose-500/15 text-rose-300' : 'bg-ember/12 text-ember'
                  )}
                >
                  {team.approved.length}/{maxTeamSize}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-bold text-white">{team.name}</p>
                  {team.guildTag && (
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">[{team.guildTag}] guild team</p>
                  )}
                </div>
              </div>

              {canJoin && !alreadyIn && (
                <form action={joinTeamAction}>
                  <input type="hidden" name="tournament_id" value={tournamentId} />
                  <input type="hidden" name="team_id" value={team.id} />
                  <SubmitButton
                    className={cn('px-3 py-1.5 text-[12px]', blockedReason ? 'zr-btn-ghost opacity-50' : 'zr-btn-primary')}
                    pendingLabel="Joining…"
                  >
                    {blockedReason ?? 'Request to join'}
                  </SubmitButton>
                </form>
              )}

              {alreadyIn && <Badge tone="volt"><Check className="h-3 w-3" /> Yours</Badge>}
            </div>

            <ul className="mt-2.5 space-y-1.5">
              {team.approved.map((m) => (
                <li key={m.entry_id} className="flex items-center gap-2 text-[12.5px]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-volt/70" />
                  <span className="truncate text-slate-200">{m.ign}</span>
                  {m.guild_tag && <span className="shrink-0 text-[10.5px] uppercase tracking-wider text-slate-500">[{m.guild_tag}]</span>}
                  {m.game_uid && <span className="ml-auto shrink-0 font-mono text-[10.5px] text-slate-600">{m.game_uid}</span>}
                </li>
              ))}
              {team.pending.map((m) => (
                <li key={m.entry_id} className="flex items-center gap-2 text-[12.5px] opacity-60">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span className="truncate text-slate-400">{m.ign}</span>
                  <span className="text-[10.5px] uppercase tracking-wider text-slate-600">pending</span>
                </li>
              ))}
              {Array.from({ length: Math.max(0, maxTeamSize - team.approved.length - team.pending.length) }).map((_, i) => (
                <li key={`empty-${i}`} className="flex items-center gap-2 text-[12px] text-slate-700">
                  <span className="h-1 w-1 rounded-full bg-slate-700" /> Open slot
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {isCreator && (
        <p className="px-1 pt-1 text-[11.5px] leading-relaxed text-slate-600">
          Players can only join a team that already has someone from their guild — keeps you from mixing rival squads by accident.
        </p>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- entries ------ */
export function PendingEntriesPanel({
  pending,
  tournamentId,
}: {
  pending: RosterRow[];
  tournamentId: string;
}) {
  if (pending.length === 0) return null;

  return (
    <Card className="overflow-hidden" >
      <CardHeader
        title="Entry requests"
        subtitle={`${pending.length} waiting for your approval`}
        action={<Badge tone="ember">{pending.length}</Badge>}
      />
      <ul className="mt-3 divide-y divide-white/[0.05]">
        {pending.map((p) => (
          <li key={p.entry_id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
            <Avatar name={p.ign} size={32} />
            <div className="min-w-0 flex-1 basis-40">
              <p className="truncate text-[13px] font-semibold text-white">{p.ign}</p>
              <p className="truncate text-[11.5px] text-slate-500">
                <span className="text-slate-400">{p.team_name}</span>
                {p.guild_tag && <> · [{p.guild_tag}]</>}
              </p>
            </div>
            <div className="ml-auto flex shrink-0 gap-2">
              <form action={reviewEntryAction}>
                <input type="hidden" name="tournament_id" value={tournamentId} />
                <input type="hidden" name="entry_id" value={p.entry_id} />
                <input type="hidden" name="status" value="approved" />
                <SubmitButton className="zr-btn-primary px-3 py-1.5 text-[12px]" pendingLabel="…">
                  <Check className="h-3.5 w-3.5" /> Approve
                </SubmitButton>
              </form>
              <form action={reviewEntryAction}>
                <input type="hidden" name="tournament_id" value={tournamentId} />
                <input type="hidden" name="entry_id" value={p.entry_id} />
                <input type="hidden" name="status" value="rejected" />
                <SubmitButton className="zr-btn-danger px-3 py-1.5 text-[12px]" pendingLabel="…">
                  <X className="h-3.5 w-3.5" /> Decline
                </SubmitButton>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------- room ------ */
export function RoomPanel({
  isCreator,
  tournamentId,
  startsAt,
  room,
  entryStatus,
  hasRoom,
}: {
  isCreator: boolean;
  tournamentId: string;
  startsAt: string;
  room: { room_id: string | null; room_password: string | null; visible_at: string; released: boolean } | null;
  entryStatus: string | null;
  hasRoom: boolean;
}) {
  const released = room?.released ?? false;

  return (
    <Card id="room" className="overflow-hidden">
      <CardHeader
        title="Room details"
        subtitle="Unlocks 20 minutes before start"
        action={<KeyRound className="h-4 w-4 text-slate-500" />}
      />

      <div className="px-5 pb-5 pt-3">
        {isCreator ? (
          <form action={setRoomAction} className="space-y-3">
            <input type="hidden" name="tournament_id" value={tournamentId} />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="zr-label" htmlFor="room_id">Room ID</label>
                <input id="room_id" name="room_id" required maxLength={40} placeholder="7712345" className="zr-input" />
              </div>
              <div>
                <label className="zr-label" htmlFor="room_password">Password</label>
                <input id="room_password" name="room_password" required maxLength={40} placeholder="zrpass" className="zr-input" />
              </div>
            </div>
            <SubmitButton className="zr-btn-primary w-full py-2 text-[12.5px]" pendingLabel="Saving…">
              {hasRoom ? 'Update room details' : 'Save room details'}
            </SubmitButton>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Players never see this early — it is released to approved players automatically at{' '}
              {formatDateTime(new Date(new Date(startsAt).getTime() - 20 * 60000).toISOString())}.
            </p>
          </form>
        ) : released && room?.room_id ? (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-volt/25 bg-volt/[0.07] p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-volt/80">Room ID</p>
              <p className="mt-0.5 select-all font-mono text-lg font-black tracking-wider text-white">{room.room_id}</p>
            </div>
            <div className="rounded-xl border border-volt/25 bg-volt/[0.07] p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-volt/80">Password</p>
              <p className="mt-0.5 select-all font-mono text-lg font-black tracking-wider text-white">{room.room_password}</p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-center">
            <Lock className="mx-auto h-5 w-5 text-slate-600" />
            <p className="mt-2 text-[12.5px] font-semibold text-slate-300">
              {entryStatus === 'approved'
                ? 'Room details unlock soon'
                : entryStatus === 'pending'
                  ? 'Waiting for host approval'
                  : 'Join and get approved to see the room'}
            </p>
            <p className="mt-1 text-[11.5px] text-slate-500">
              Released at {formatDateTime(new Date(new Date(startsAt).getTime() - 20 * 60000).toISOString())}
            </p>
            <div className="mt-3">
              <Countdown target={new Date(new Date(startsAt).getTime() - 20 * 60000).toISOString()} prefix="Unlocks in" />
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ---------------------------------------------------------- results ------ */
export type ResultRow = { position: number; team_id: string; team_name: string };

export function ResultsPanel({
  isCreator,
  tournamentId,
  teams,
  results,
  soloMode,
}: {
  isCreator: boolean;
  tournamentId: string;
  teams: { id: string; name: string }[];
  results: ResultRow[];
  soloMode: boolean;
}) {
  const byPos = (p: number) => results.find((r) => r.position === p);
  const medalTone = ['text-amber-300', 'text-slate-300', 'text-amber-600'];

  return (
    <Card id="results" className="overflow-hidden">
      <CardHeader
        title="Results"
        subtitle={results.length ? 'Final standings' : isCreator ? 'Publish the podium' : 'Not announced yet'}
        action={<Trophy className="h-4 w-4 text-slate-500" />}
      />

      <div className="p-5 pt-3">
        {results.length > 0 ? (
          <ol className="space-y-2">
            {[1, 2, 3].map((p) => {
              const r = byPos(p);
              if (!r) return null;
              return (
                <li
                  key={p}
                  className={cn(
                    'flex items-center gap-3 rounded-xl border p-3',
                    p === 1 ? 'border-amber-400/30 bg-amber-400/[0.07]' : 'border-white/[0.07] bg-white/[0.02]'
                  )}
                >
                  <Medal className={cn('h-4 w-4 shrink-0', medalTone[p - 1])} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-bold text-white">{r.team_name}</p>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">{ordinal(p)} place</p>
                  </div>
                  {p === 1 && <Crown className="h-4 w-4 text-amber-300" />}
                </li>
              );
            })}
          </ol>
        ) : !isCreator ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-[12.5px] text-slate-500">
            The host hasn&apos;t published results yet.
          </p>
        ) : null}

        {isCreator && (
          <form action={setResultsAction} className="mt-4 space-y-2.5 border-t border-white/[0.06] pt-4">
            <input type="hidden" name="tournament_id" value={tournamentId} />
            {[
              { name: 'winner', label: soloMode ? 'Winner' : 'Winning team', required: true },
              { name: 'second', label: 'Second place (optional)', required: false },
              { name: 'third', label: 'Third place (optional)', required: false },
            ].map((f) => (
              <div key={f.name}>
                <label className="zr-label" htmlFor={f.name}>{f.label}</label>
                <select
                  id={f.name}
                  name={f.name}
                  required={f.required}
                  defaultValue={byPos(f.name === 'winner' ? 1 : f.name === 'second' ? 2 : 3)?.team_id ?? ''}
                  className="zr-input"
                >
                  <option value="" className="bg-ink">— none —</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id} className="bg-ink">{t.name}</option>
                  ))}
                </select>
              </div>
            ))}
            <SubmitButton className="zr-btn-primary w-full py-2 text-[12.5px]" pendingLabel="Publishing…">
              {results.length ? 'Update results' : 'Publish results'}
            </SubmitButton>
            <p className="text-[11px] text-slate-500">Publishing notifies every approved player and awards guild XP.</p>
          </form>
        )}
      </div>
    </Card>
  );
}

/* -------------------------------------------------- host controls -------- */
export function HostControls({
  tournamentId,
  status,
}: {
  tournamentId: string;
  status: string;
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Host controls" subtitle="Only you can see this panel" action={<Lock className="h-4 w-4 text-slate-500" />} />
      <div className="flex flex-wrap gap-2 p-5 pt-3">
        {status === 'open' && (
          <form action={setTournamentStatusAction}>
            <input type="hidden" name="tournament_id" value={tournamentId} />
            <input type="hidden" name="status" value="locked" />
            <SubmitButton className="zr-btn-ghost px-3 py-1.5 text-[12px]" pendingLabel="…">
              Close registration
            </SubmitButton>
          </form>
        )}
        {status === 'locked' && (
          <form action={setTournamentStatusAction}>
            <input type="hidden" name="tournament_id" value={tournamentId} />
            <input type="hidden" name="status" value="live" />
            <SubmitButton className="zr-btn-primary px-3 py-1.5 text-[12px]" pendingLabel="…">
              Mark as live
            </SubmitButton>
          </form>
        )}
        {status !== 'completed' && status !== 'cancelled' && (
          <form action={setTournamentStatusAction}>
            <input type="hidden" name="tournament_id" value={tournamentId} />
            <input type="hidden" name="status" value="cancelled" />
            <SubmitButton className="zr-btn-ghost px-3 py-1.5 text-[12px]" pendingLabel="…">
              Cancel tournament
            </SubmitButton>
          </form>
        )}
        <form action={deleteTournamentAction}>
          <input type="hidden" name="tournament_id" value={tournamentId} />
          <ConfirmSubmit message="Delete this tournament permanently? Entries will be removed." className="zr-btn-danger px-3 py-1.5 text-[12px]">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </ConfirmSubmit>
        </form>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------ my entry -------- */
export function MyEntryCard({
  entry,
  tournamentId,
}: {
  entry: RosterRow | null;
  tournamentId: string;
}) {
  if (!entry) return null;

  const tone = entry.status === 'approved' ? 'volt' : entry.status === 'pending' ? 'ember' : 'rose';
  const label =
    entry.status === 'approved'
      ? 'You are in'
      : entry.status === 'pending'
        ? 'Waiting for host approval'
        : entry.status === 'rejected'
          ? 'Entry declined'
          : 'Withdrawn';

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Your entry</p>
          <p className="mt-1 text-[14px] font-bold text-white">{label}</p>
          <p className="mt-0.5 text-[12px] text-slate-500">
            Team <span className="text-slate-300">{entry.team_name}</span> · {entry.ign}
          </p>
        </div>
        <Badge tone={tone as 'volt' | 'ember' | 'rose'}>{entry.status}</Badge>
      </div>

      {(entry.status === 'pending' || entry.status === 'approved') && (
        <form action={withdrawEntryAction} className="mt-3">
          <input type="hidden" name="tournament_id" value={tournamentId} />
          <input type="hidden" name="entry_id" value={entry.entry_id} />
          <ConfirmSubmit
            message="Leave this tournament? Your slot will be released for someone else."
            className="zr-btn-ghost w-full py-1.5 text-[12px]"
          >
            Leave tournament
          </ConfirmSubmit>
        </form>
      )}
    </Card>
  );
}

/* ------------------------------------------------------- slot meter ----- */
export function SlotMeter({ used, total, players, label }: { used: number; total: number; players: number; label: string }) {
  const pct = Math.min(100, Math.round((used / total) * 100));
  const full = used >= total;
  return (
    <Card className="p-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{label}</p>
          <p className="mt-1 text-xl font-black text-white">
            {used}
            <span className="text-sm font-bold text-slate-500">/{total}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wider text-slate-600">Players</p>
          <p className="text-[13px] font-bold text-slate-300">{players}</p>
        </div>
      </div>
      <div className="mt-2.5">
        <Progress value={pct} tone={full ? 'ember' : 'volt'} />
      </div>
      <p className={cn('mt-2 text-[11px] font-semibold uppercase tracking-wider', full ? 'text-rose-400' : 'text-slate-500')}>
        {full ? 'Slots full' : `${total - used} left`}
      </p>
    </Card>
  );
}
