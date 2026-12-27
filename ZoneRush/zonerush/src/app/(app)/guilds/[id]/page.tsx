import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Crown, LogOut, Shield, Sparkles, UserPlus, Users } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { signedUrl } from '@/lib/storage';
import { Avatar, Badge, Card, CardHeader, Progress } from '@/components/ui';
import { SubmitButton, ConfirmSubmit } from '@/components/SubmitButton';
import { QueryAlert } from '@/components/QueryAlert';
import {
  inviteToGuildAction,
  leaveGuildAction,
  kickMemberAction,
  setMemberRoleAction,
  updateGuildAction,
} from '@/app/actions/guilds';
import { formatDateTime, guildProgress, relativeTime } from '@/lib/utils';

export async function generateMetadata({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const { data } = await supabase.from('guilds').select('name').eq('id', params.id).maybeSingle();
  return { title: data?.name ?? 'Guild' };
}

export default async function GuildPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { err?: string; ok?: string };
}) {
  const { user, profile } = await requireSession();
  const supabase = createClient();

  const { data: guild } = await supabase
    .from('guilds')
    .select('id, name, tag, description, emblem_path, leader_id, xp, level, member_cap')
    .eq('id', params.id)
    .maybeSingle();

  if (!guild) notFound();

  const { data: membersRaw } = await supabase
    .from('guild_members')
    .select('role, joined_at, user_id, profiles ( id, name, in_game_name, avatar_path, game_uid )')
    .eq('guild_id', params.id);

  const { data: xpRaw } = await supabase
    .from('guild_xp_events')
    .select('amount, reason, created_at')
    .eq('guild_id', params.id)
    .order('created_at', { ascending: false })
    .limit(12);

  const members = ((membersRaw ?? []) as unknown as {
    role: 'leader' | 'officer' | 'member';
    joined_at: string;
    user_id: string;
    profiles: { id: string; name: string | null; in_game_name: string | null; avatar_path: string | null; game_uid: string | null } | null;
  }[]).sort((a, b) => {
    const order = { leader: 0, officer: 1, member: 2 };
    return order[a.role] - order[b.role] || a.joined_at.localeCompare(b.joined_at);
  });

  const emblem = guild.emblem_path ? await signedUrl('guild-emblem', guild.emblem_path) : null;
  const avatars = await Promise.all(members.map((m) => signedUrl('avatars', m.profiles?.avatar_path ?? null)));

  const isMember = profile.guild_id === guild.id;
  const myRole = members.find((m) => m.user_id === user.id)?.role ?? null;
  const isLeader = guild.leader_id === user.id;
  const isStaff = myRole === 'leader' || myRole === 'officer';
  const progress = guildProgress(guild.xp);

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/guilds" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-ember">
        <ArrowLeft className="h-3.5 w-3.5" /> Guilds
      </Link>

      <QueryAlert err={searchParams.err} ok={searchParams.ok} className="mt-3" />

      {/* header */}
      <div className="mt-3 overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-ember/12 via-ink-2 to-ink-2">
        <div className="flex flex-wrap items-center gap-4 p-5 sm:p-6">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-ink-3 ring-1 ring-white/10">
            {emblem ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={emblem} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-lg font-black text-ember">{guild.tag}</span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-black text-white sm:text-2xl">{guild.name}</h1>
              <Badge tone="ember">[{guild.tag}]</Badge>
              <Badge tone="volt">Level {progress.level}</Badge>
              {isLeader && <Badge tone="muted"><Crown className="h-3 w-3" /> You lead</Badge>}
            </div>
            <p className="mt-1 max-w-lg text-[12.5px] leading-relaxed text-slate-400">
              {guild.description ?? 'No description yet.'}
            </p>
          </div>

          {isMember && !isLeader && (
            <form action={leaveGuildAction}>
              <ConfirmSubmit message="Leave this guild? Your tournament team history stays intact.">
                <LogOut className="h-3.5 w-3.5" /> Leave guild
              </ConfirmSubmit>
            </form>
          )}
        </div>

        <div className="grid gap-4 border-t border-white/[0.06] p-5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider">
              <span className="text-slate-500">Guild XP</span>
              <span className="font-bold text-slate-300">{guild.xp} XP</span>
            </div>
            <div className="mt-2">
              <Progress value={progress.pct} />
            </div>
            <p className="mt-1.5 text-[11.5px] text-slate-500">
              {progress.remaining} XP until level {progress.level + 1} · unlocks {2} more member slots
            </p>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Members</p>
              <p className="text-[15px] font-black text-white">
                {members.length}/{guild.member_cap}
              </p>
            </div>
            <Users className="h-5 w-5 text-slate-600" />
          </div>
        </div>
      </div>

      {/* members */}
      <Card id="members" className="mt-4 overflow-hidden">
        <CardHeader title="Roster" subtitle={`${members.length} of ${guild.member_cap} slots used`} />

        <ul className="mt-3 divide-y divide-white/[0.05]">
          {members.map((m, i) => (
            <li key={m.user_id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <Avatar src={avatars[i]} name={m.profiles?.in_game_name ?? m.profiles?.name} size={34} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-white">
                  {m.profiles?.in_game_name ?? m.profiles?.name ?? 'Player'}
                  {m.role === 'leader' && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                  {m.role === 'officer' && <Shield className="h-3.5 w-3.5 shrink-0 text-ice" />}
                </p>
                <p className="text-[11px] text-slate-500">
                  {m.role} · joined {relativeTime(m.joined_at)}
                </p>
              </div>

              {isLeader && m.user_id !== user.id && (
                <div className="flex items-center gap-1.5">
                  <form action={setMemberRoleAction}>
                    <input type="hidden" name="guild_id" value={guild.id} />
                    <input type="hidden" name="user_id" value={m.user_id} />
                    <input type="hidden" name="role" value={m.role === 'officer' ? 'member' : 'officer'} />
                    <SubmitButton className="zr-btn-ghost px-2.5 py-1 text-[11px]" pendingLabel="…">
                      {m.role === 'officer' ? 'Demote' : 'Make officer'}
                    </SubmitButton>
                  </form>
                  <form action={kickMemberAction}>
                    <input type="hidden" name="guild_id" value={guild.id} />
                    <input type="hidden" name="user_id" value={m.user_id} />
                    <ConfirmSubmit message="Remove this member from the guild?" className="zr-btn-danger px-2.5 py-1 text-[11px]">
                      Remove
                    </ConfirmSubmit>
                  </form>
                </div>
              )}
            </li>
          ))}
        </ul>

        {isStaff && (
          <div className="border-t border-white/[0.06] p-5">
            <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
              <UserPlus className="h-3.5 w-3.5" /> Invite a player
            </h3>
            <form action={inviteToGuildAction} className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input type="hidden" name="guild_id" value={guild.id} />
              <input
                name="query"
                required
                minLength={2}
                maxLength={40}
                placeholder="In-game name or Free Fire UID"
                className="zr-input sm:flex-1"
              />
              <SubmitButton className="zr-btn-primary whitespace-nowrap px-4 py-2 text-[12.5px] sm:w-auto" pendingLabel="Sending…">
                Send invite
              </SubmitButton>
            </form>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              They&apos;ll get a push and email invite. Guilds are invite-only — there&apos;s no open join.
            </p>
          </div>
        )}

        {!isMember && (
          <div className="border-t border-white/[0.06] p-5">
            <p className="flex items-center gap-1.5 text-[12px] text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-ember" />
              Guilds are invite-only. Ask a leader or officer to invite your in-game name.
            </p>
          </div>
        )}
      </Card>

      {/* leader tools */}
      {isLeader && (
        <Card className="mt-4">
          <CardHeader title="Guild settings" subtitle="Only the leader can edit these" />
          <form action={updateGuildAction} className="grid gap-4 p-5 pt-3 sm:grid-cols-2">
            <input type="hidden" name="guild_id" value={guild.id} />
            <div>
              <label className="zr-label" htmlFor="name">Guild name</label>
              <input id="name" name="name" required minLength={3} maxLength={30} defaultValue={guild.name} className="zr-input" />
            </div>
            <div>
              <label className="zr-label" htmlFor="tag">Tag</label>
              <input id="tag" name="tag" required minLength={2} maxLength={5} defaultValue={guild.tag} className="zr-input uppercase" />
            </div>
            <div className="sm:col-span-2">
              <label className="zr-label" htmlFor="description">Description</label>
              <textarea id="description" name="description" rows={2} maxLength={300} defaultValue={guild.description ?? ''} className="zr-input resize-none" />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton className="zr-btn-primary px-4 py-2 text-[12.5px]" pendingLabel="Saving…">
                Save guild
              </SubmitButton>
            </div>
          </form>
        </Card>
      )}

      {/* xp log */}
      {isMember && (xpRaw?.length ?? 0) > 0 && (
        <Card className="mt-4">
          <CardHeader title="Recent guild XP" subtitle="Earned by your squad" />
          <ul className="p-5 pt-3">
            {(xpRaw ?? []).map((x, i) => (
              <li key={i} className="flex items-center justify-between border-b border-white/[0.05] py-2 text-[12.5px] last:border-0">
                <span className="capitalize text-slate-400">{x.reason.replaceAll('_', ' ')}</span>
                <span className="flex items-center gap-3">
                  <span className="text-[11px] text-slate-600">{formatDateTime(x.created_at)}</span>
                  <span className="font-bold text-volt">+{x.amount}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
