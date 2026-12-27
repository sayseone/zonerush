import Link from 'next/link';
import { Bell, BellRing, Check, Trophy, UserPlus, KeyRound, Swords, Clock } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, EmptyState, Badge } from '@/components/ui';
import { QueryAlert } from '@/components/QueryAlert';
import { SubmitButton } from '@/components/SubmitButton';
import { markAllReadAction, markOneReadAction } from '@/app/actions/notifications';
import { cn, relativeTime } from '@/lib/utils';
import type { NotificationRow } from '@/lib/types';

export const metadata = { title: 'Alerts' };

const ICONS: Record<string, typeof Bell> = {
  new_tournament: Swords,
  join_request: UserPlus,
  join_confirmed: Check,
  join_rejected: Bell,
  room_released: KeyRound,
  reminder: Clock,
  result: Trophy,
  guild_invite: BellRing,
  system: Bell,
};

export default async function NotificationsPage({ searchParams }: { searchParams: { err?: string; ok?: string } }) {
  const { user } = await requireSession();
  const supabase = createClient();

  const { data } = await supabase
    .from('notifications')
    .select('id, kind, title, body, link, read_at, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(80);

  const rows = (data ?? []) as NotificationRow[];
  const unread = rows.filter((r) => !r.read_at).length;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">Alerts</h1>
          <p className="mt-1 text-[13.5px] text-slate-400">
            {unread > 0 ? `${unread} unread` : 'You are all caught up'}
          </p>
        </div>
        {unread > 0 && (
          <form action={markAllReadAction}>
            <SubmitButton className="zr-btn-ghost px-3 py-2 text-[12.5px]" pendingLabel="Marking…">
              Mark all read
            </SubmitButton>
          </form>
        )}
      </div>

      <QueryAlert err={searchParams.err} ok={searchParams.ok} className="mt-4" />

      {rows.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={<Bell className="h-8 w-8" />}
            title="No alerts yet"
            body="New tournaments, entry confirmations, room drops, reminders and results all land here."
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {rows.map((n) => {
            const Icon = ICONS[n.kind] ?? Bell;
            const unreadRow = !n.read_at;
            return (
              <li key={n.id}>
                <Card
                  className={cn(
                    'flex items-start gap-3.5 p-4 transition',
                    unreadRow && 'border-ember/25 bg-ember/[0.045]'
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1',
                      unreadRow
                        ? 'bg-ember/15 text-ember ring-ember/25'
                        : 'bg-white/[0.04] text-slate-500 ring-white/10'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn('text-[13.5px] leading-snug', unreadRow ? 'font-bold text-white' : 'font-semibold text-slate-300')}>
                        {n.title}
                      </p>
                      <span className="shrink-0 text-[10.5px] text-slate-600">{relativeTime(n.created_at)}</span>
                    </div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-slate-400">{n.body}</p>

                    {n.link && (
                      <form action={markOneReadAction} className="mt-2">
                        <input type="hidden" name="id" value={n.id} />
                        <input type="hidden" name="link" value={n.link} />
                        <button className="text-[12px] font-bold text-ember transition hover:underline">
                          Open →
                        </button>
                      </form>
                    )}
                  </div>

                  {unreadRow && (
                    <form action={markOneReadAction}>
                      <input type="hidden" name="id" value={n.id} />
                      <input type="hidden" name="link" value="/notifications" />
                      <button
                        title="Mark read"
                        className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white/[0.06] hover:text-volt"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
