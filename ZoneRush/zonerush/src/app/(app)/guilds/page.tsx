import Link from 'next/link';
import { ChevronRight, Crown, Plus, Shield, Sparkles, Users } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { signedUrl } from '@/lib/storage';
import { Badge, Card, EmptyState, Progress } from '@/components/ui';
import { QueryAlert } from '@/components/QueryAlert';
import { SubmitButton } from '@/components/SubmitButton';
import { respondInviteAction } from '@/app/actions/guilds';
import { cn, guildProgress } from '@/lib/utils';

export const metadata = { title: 'Guilds' };

export default async function GuildsPage({ searchParams }: { searchParams: { err?: string; ok?: string } }) {
  const { user, profile } = await requireSession();
  const supabase = createClient();

  const [{ data: myGuildRaw }, { data: invitesRaw }, { data: boardRaw }] = await Promise.all([
    profile.guild_id
      ? supabase
          .from('guilds')
          .select('id, name, tag, level, xp, member_cap, description, emblem_path, leader_id')
          .eq('id', profile.guild_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('guild_invites')
      .select('id, created_at, guilds(id, name, tag, level), profiles!guild_invites_inviter_id_fkey ( in_game_name, name )')
      .eq('invitee_id', user.id)
      .eq('status', 'pending'),
    supabase
      .from('guilds')
      .select('id, name, tag, level, xp, member_cap, emblem_path, guild_members(count)')
      .order('xp', { ascending: false })
      .limit(24),
  ]);

  const myGuild = myGuildRaw as {
    id: string;
    name: string;
    tag: string;
    level: number;
    xp: number;
    member_cap: number;
    description: string | null;
    emblem_path: string | null;
    leader_id: string;
  } | null;

  const invites = (invitesRaw ?? []) as unknown as {
    id: string;
    created_at: string;
    guilds: { id: string; name: string; tag: string; level: number } | null;
    profiles: { in_game_name: string | null; name: string | null } | null;
  }[];

  const board = (boardRaw ?? []) as unknown as {
    id: string;
    name: string;
    tag: string;
    level: number;
    xp: number;
    member_cap: number;
    emblem_path: string | null;
    guild_members: { count: number }[];
  }[];

  const myEmblem = myGuild?.emblem_path ? await signedUrl('guild-emblem', myGuild.emblem_path) : null;
  const progress = myGuild ? guildProgress(myGuild.xp) : null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">Guilds</h1>
          <p className="mt-1 text-[13.5px] text-slate-400">
            Guilds gate who you can team with. Level up together to unlock more member slots.
          </p>
        </div>
        {!myGuild && (
          <Link href="/guilds/new" className="zr-btn-primary px-4 py-2.5 text-[13px]">
            <Plus className="h-4 w-4" /> Found a guild
          </Link>
        )}
      </div>

      <QueryAlert err={searchParams.err} ok={searchParams.ok} className="mt-4" />

      {/* pending invites */}
      {invites.length > 0 && (
        <Card className="mt-5 overflow-hidden border-ember/25 bg-ember/[0.05]">
          <div className="flex items-center gap-2 px-5 pt-4">
            <Sparkles className="h-4 w-4 text-ember" />
            <h2 className="text-[13px] font-bold uppercase tracking-[0.14em] text-ember">
              {invites.length} guild invite{invites.length > 1 ? 's' : ''}
            </h2>
          </div>
          <ul className="divide-y divide-white/[0.06] p-2">
            {invites.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center gap-3 px-3 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ember/15 text-[11px] font-black text-ember">
                  {inv.guilds?.tag}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-bold text-white">{inv.guilds?.name}</p>
                  <p className="text-[11.5px] text-slate-400">
                    Level {inv.guilds?.level} · invited by {inv.profiles?.in_game_name ?? inv.profiles?.name ?? 'a guild officer'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <form action={respondInviteAction}>
                    <input type="hidden" name="invite_id" value={inv.id} />
                    <input type="hidden" name="accept" value="1" />
                    <SubmitButton className="zr-btn-primary px-3 py-1.5 text-[12px]" pendingLabel="…">
                      Accept
                    </SubmitButton>
                  </form>
                  <form action={respondInviteAction}>
                    <input type="hidden" name="invite_id" value={inv.id} />
                    <input type="hidden" name="accept" value="0" />
                    <SubmitButton className="zr-btn-ghost px-3 py-1.5 text-[12px]" pendingLabel="…">
                      Decline
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* my guild */}
      {myGuild && progress && (
        <Card className="mt-5 overflow-hidden">
          <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-ember/10 via-transparent to-ice/10 p-5">
            <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-ink-3 ring-1 ring-white/10">
              {myEmblem ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={myEmblem} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-[15px] font-black text-ember">{myGuild.tag}</span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-black text-white">{myGuild.name}</h2>
                <Badge tone="ember">[{myGuild.tag}]</Badge>
                <Badge tone="volt">Level {progress.level}</Badge>
                {myGuild.leader_id === user.id && <Badge tone="muted"><Crown className="h-3 w-3" /> Leader</Badge>}
              </div>
              <p className="mt-0.5 text-[12px] text-slate-400">{myGuild.description ?? 'No description yet.'}</p>
            </div>

            <Link href={`/guilds/${myGuild.id}`} className="zr-btn-ghost px-4 py-2 text-[12.5px]">
              Manage <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-4 border-t border-white/[0.06] p-5 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider">
                <span className="text-slate-500">Guild XP</span>
                <span className="font-bold text-slate-300">
                  {myGuild.xp} / {progress.next}
                </span>
              </div>
              <div className="mt-2">
                <Progress value={progress.pct} />
              </div>
              <p className="mt-1.5 text-[11.5px] text-slate-500">
                {progress.remaining} XP to level {progress.level + 1}
              </p>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Member slots</p>
                <p className="text-[15px] font-black text-white">{myGuild.member_cap}</p>
              </div>
              <Users className="h-5 w-5 text-slate-600" />
            </div>
          </div>
        </Card>
      )}

      {!myGuild && invites.length === 0 && (
        <div className="mt-5">
          <EmptyState
            icon={<Shield className="h-8 w-8" />}
            title="You're not in a guild"
            body="Found your own guild, or ask a leader to invite you by your in-game name. Guilds are required to join a team in Duo, Squad and Clash Squad brackets."
            action={
              <Link href="/guilds/new" className="zr-btn-primary">
                <Plus className="h-4 w-4" /> Found a guild
              </Link>
            }
          />
        </div>
      )}

      {/* leaderboard */}
      <h2 className="mt-9 text-[13px] font-bold uppercase tracking-[0.14em] text-slate-500">Guild leaderboard</h2>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {board.length === 0 && (
          <p className="text-[12.5px] text-slate-500">No guilds yet — yours could be the first.</p>
        )}
        {board.map((g, i) => {
          const p = guildProgress(g.xp);
          const members = g.guild_members?.[0]?.count ?? 0;
          return (
            <Link
              key={g.id}
              href={`/guilds/${g.id}`}
              className={cn(
                'group rounded-xl border p-3.5 transition hover:border-white/20 hover:bg-white/[0.04]',
                g.id === myGuild?.id ? 'border-ember/30 bg-ember/[0.05]' : 'border-white/[0.07] bg-white/[0.02]'
              )}
            >
              <div className="flex items-center gap-3">
                <span className="w-5 shrink-0 text-center text-[12px] font-black text-slate-600">#{i + 1}</span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-3 text-[10.5px] font-black text-ember ring-1 ring-white/10">
                  {g.tag}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-white group-hover:text-white">{g.name}</p>
                  <p className="text-[11px] text-slate-500">
                    Level {p.level} · {members}/{g.member_cap} members · {g.xp} XP
                  </p>
                </div>
              </div>
              <div className="mt-2.5">
                <Progress value={p.pct} tone="volt" />
              </div>
            </Link>
          );
        })}
      </div>

      <Card className="mt-9 p-5">
        <h2 className="text-[13px] font-bold uppercase tracking-[0.14em] text-slate-500">How guild XP works</h2>
        <ul className="mt-3 grid gap-2 text-[12.5px] text-slate-400 sm:grid-cols-2">
          {[
            ['Found a guild', '+100 XP'],
            ['Member joins', '+40 XP'],
            ['Member approved into a tournament', '+75 XP'],
            ['Guild team wins', '+300 XP'],
            ['Runner-up / third place', '+200 / +120 XP'],
          ].map(([k, v]) => (
            <li key={k} className="flex items-center justify-between rounded-lg border border-white/[0.06] px-3 py-2">
              <span>{k}</span>
              <span className="font-bold text-volt">{v}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11.5px] leading-relaxed text-slate-600">
          Every level raises the member cap by 2, so an active guild can grow past 20 players.
        </p>
      </Card>
    </div>
  );
}
