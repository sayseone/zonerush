import Link from 'next/link';
import { ArrowLeft, MailOpen } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, EmptyState } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { QueryAlert } from '@/components/QueryAlert';
import { respondInviteAction } from '@/app/actions/guilds';
import { relativeTime } from '@/lib/utils';

export const metadata = { title: 'Guild invites' };

export default async function GuildInvitesPage({ searchParams }: { searchParams: { err?: string; ok?: string } }) {
  const { user } = await requireSession();
  const supabase = createClient();

  const { data } = await supabase
    .from('guild_invites')
    .select('id, created_at, status, guilds(id, name, tag, level, member_cap), profiles!guild_invites_inviter_id_fkey ( in_game_name, name )')
    .eq('invitee_id', user.id)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  const invites = (data ?? []) as unknown as {
    id: string;
    created_at: string;
    guilds: { id: string; name: string; tag: string; level: number; member_cap: number } | null;
    profiles: { in_game_name: string | null; name: string | null } | null;
  }[];

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/guilds" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-ember">
        <ArrowLeft className="h-3.5 w-3.5" /> Guilds
      </Link>

      <h1 className="mt-3 text-2xl font-black tracking-tight text-white">Guild invites</h1>
      <p className="mt-1 text-[13.5px] text-slate-400">You can only belong to one guild at a time.</p>

      <QueryAlert err={searchParams.err} ok={searchParams.ok} className="mt-4" />

      {invites.length === 0 ? (
        <div className="mt-5">
          <EmptyState icon={<MailOpen className="h-8 w-8" />} title="No pending invites" body="Ask a guild leader to invite your in-game name." />
        </div>
      ) : (
        <ul className="mt-5 space-y-2.5">
          {invites.map((inv) => (
            <li key={inv.id}>
              <Card className="flex flex-wrap items-center gap-3 p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ember/15 text-[11.5px] font-black text-ember">
                  {inv.guilds?.tag}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold text-white">{inv.guilds?.name}</p>
                  <p className="text-[11.5px] text-slate-500">
                    Level {inv.guilds?.level} · cap {inv.guilds?.member_cap} · invited {relativeTime(inv.created_at)} by{' '}
                    {inv.profiles?.in_game_name ?? inv.profiles?.name ?? 'an officer'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <form action={respondInviteAction}>
                    <input type="hidden" name="invite_id" value={inv.id} />
                    <input type="hidden" name="accept" value="1" />
                    <SubmitButton className="zr-btn-primary px-3.5 py-1.5 text-[12px]" pendingLabel="…">
                      Accept
                    </SubmitButton>
                  </form>
                  <form action={respondInviteAction}>
                    <input type="hidden" name="invite_id" value={inv.id} />
                    <input type="hidden" name="accept" value="0" />
                    <SubmitButton className="zr-btn-ghost px-3.5 py-1.5 text-[12px]" pendingLabel="…">
                      Decline
                    </SubmitButton>
                  </form>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
