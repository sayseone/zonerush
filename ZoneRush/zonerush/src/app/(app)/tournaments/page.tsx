import Link from 'next/link';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { humanError } from '@/lib/errors';
import type { TournamentMode, TournamentStatus } from '@/lib/types';

export const metadata = { title: 'Tournaments' };

type Filter = 'all' | 'br' | 'cs' | 'joined' | 'hosting';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'br', label: 'Battle Royale' },
  { key: 'cs', label: 'Clash Squad' },
  { key: 'joined', label: 'Mine' },
  { key: 'hosting', label: 'Hosting' },
];

const MODE_LABEL: Record<TournamentMode, string> = {
  br_solo: 'Solo',
  br_duo: 'Duo',
  br_squad: 'Squad',
  cs_4v4: '4v4',
};

const STATUS_LABEL: Record<TournamentStatus, string> = {
  open: 'Open',
  locked: 'Closed',
  live: 'Live',
  completed: 'Finished',
  cancelled: 'Cancelled',
};

function when(iso: string) {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  })
    .format(new Date(iso))
    .replace(/\b(am|pm)\b/i, (m) => m.toLowerCase());
}

export default async function TournamentsPage({
  searchParams,
}: {
  searchParams: { filter?: string; err?: string; ok?: string };
}) {
  const { user } = await requireSession();
  const supabase = createClient();
  const filter = (FILTERS.find((f) => f.key === searchParams.filter)?.key ?? 'all') as Filter;

  const { data: rows, error: queryError } = await supabase
    .from('tournaments')
    .select(
      `id, name, mode, map, starts_at, team_slots, max_team_size, entry_fee, status, creator_id,
       creator:profiles!tournaments_creator_id_fkey ( in_game_name, name ),
       tournament_entries ( status, team_id, user_id )`
    )
    .order('starts_at', { ascending: true })
    .limit(120);

  if (queryError) console.error('[tournaments] query failed:', queryError.message, queryError.details);

  const cards = (rows ?? []).map((r) => {
    const entries = (r.tournament_entries ?? []) as { status: string; team_id: string; user_id: string }[];
    const live = entries.filter((e) => e.status === 'pending' || e.status === 'approved');

    return {
      id: r.id,
      name: r.name,
      mode: r.mode as TournamentMode,
      starts_at: r.starts_at,
      status: r.status as TournamentStatus,
      used: new Set(live.map((e) => e.team_id)).size,
      slots: r.team_slots,
      isMine: live.some((e) => e.user_id === user.id),
      isHosting: r.creator_id === user.id,
    };
  });

  const list = cards.filter((c) => {
    switch (filter) {
      case 'br':
        return c.mode.startsWith('br');
      case 'cs':
        return c.mode === 'cs_4v4';
      case 'joined':
        return c.isMine;
      case 'hosting':
        return c.isHosting;
      default:
        return true;
    }
  });

  const error = humanError(searchParams.err);
  const activeFilter = FILTERS.find((f) => f.key === filter);

  return (
    <div>
      <h1 className="sr-only">Tournaments</h1>

      {error && <p className="mb-4 text-[13px] text-[#C2410C]">{error}</p>}

      <details className="mb-2 text-[13px]">
        <summary className="cursor-pointer list-none text-neutral-500 hover:text-neutral-900 [&::-webkit-details-marker]:hidden">
          {filter === 'all' ? 'Filter' : activeFilter?.label}
        </summary>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={f.key === 'all' ? '/tournaments' : `/tournaments?filter=${f.key}`}
              className={filter === f.key ? 'text-neutral-900' : 'text-neutral-500 hover:text-neutral-900'}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </details>

      {list.length === 0 ? (
        <p className="py-8 text-[14px] text-neutral-500">No tournaments.</p>
      ) : (
        <ul className="divide-y divide-neutral-200 border-t border-neutral-200">
          {list.map((t) => (
            <li key={t.id}>
              <Link
                href={`/tournaments/${t.id}`}
                className="flex items-baseline justify-between gap-4 py-4 hover:opacity-60"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px] text-neutral-900">{t.name}</span>
                  <span className="mt-1 block text-[13px] text-neutral-500">
                    {MODE_LABEL[t.mode]} · {when(t.starts_at)} · {t.used}/{t.slots}
                  </span>
                </span>
                <span className="shrink-0 text-[12px] text-neutral-500">{STATUS_LABEL[t.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
