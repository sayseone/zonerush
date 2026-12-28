import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Plus } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { humanError } from '@/lib/errors';
import { TournamentCard, type TournamentCardData } from '@/components/TournamentCard';
import type { TournamentMode, TournamentStatus } from '@/lib/types';

export const metadata = { title: 'Tournaments' };

type Filter = 'all' | 'br' | 'cs' | 'joined' | 'hosting';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All matches' },
  { key: 'br', label: 'Battle Royale' },
  { key: 'cs', label: 'Clash Squad' },
  { key: 'joined', label: 'My entries' },
  { key: 'hosting', label: 'Hosting' },
];

export default async function TournamentsPage({
  searchParams,
}: {
  searchParams: { filter?: string; err?: string; ok?: string };
}) {
  const { user } = await requireSession();
  const supabase = createClient();
  const filter = (FILTERS.find((item) => item.key === searchParams.filter)?.key ?? 'all') as Filter;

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

  const cards: (TournamentCardData & { isMine: boolean; isHosting: boolean })[] = (rows ?? []).map((row) => {
    const entries = (row.tournament_entries ?? []) as { status: string; team_id: string; user_id: string }[];
    const activeEntries = entries.filter((entry) => entry.status === 'pending' || entry.status === 'approved');
    const host = row.creator as unknown as { in_game_name: string | null; name: string | null } | null;

    return {
      id: row.id,
      name: row.name,
      mode: row.mode as TournamentMode,
      map: row.map,
      starts_at: row.starts_at,
      team_slots: row.team_slots,
      max_team_size: row.max_team_size,
      entry_fee: row.entry_fee,
      status: row.status as TournamentStatus,
      teams_used: new Set(activeEntries.map((entry) => entry.team_id)).size,
      players: activeEntries.length,
      host: host?.in_game_name ?? host?.name ?? 'ZoneRush host',
      joined: activeEntries.some((entry) => entry.user_id === user.id),
      isMine: activeEntries.some((entry) => entry.user_id === user.id),
      isHosting: row.creator_id === user.id,
    };
  });

  const list = cards.filter((card) => {
    if (filter === 'br') return card.mode.startsWith('br');
    if (filter === 'cs') return card.mode === 'cs_4v4';
    if (filter === 'joined') return card.isMine;
    if (filter === 'hosting') return card.isHosting;
    return true;
  });

  const error = humanError(searchParams.err);

  return (
    <div className="space-y-8">
      <section className="relative isolate min-h-[220px] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#141916] sm:min-h-[260px]">
        <Image
          src="/images/hero-squad.jpg"
          alt="Free Fire squad ready for battle"
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 1400px"
          className="absolute inset-0 -z-20 object-cover object-[center_27%]"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#090c0a] via-[#090c0a]/85 to-[#090c0a]/15" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#090c0a]/85 via-transparent to-transparent" />
        <div className="relative flex min-h-[220px] flex-col justify-end p-6 sm:min-h-[260px] sm:p-9">
          <p className="zr-eyebrow">ZoneRush / Competitive arena</p>
          <h1 className="zr-display mt-2 max-w-xl text-[42px] leading-[0.94] text-[#f1eadb] sm:text-[56px]">
            Find your next<br className="hidden sm:block" /> victory.
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span className="h-px w-10 bg-[#c9ad78]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.19em] text-[#d7cfbd]">Battle Royale · Clash Squad</span>
          </div>
        </div>
        <div className="absolute right-6 top-6 hidden sm:block">
          <span className="rounded-md border border-white/15 bg-black/25 px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#ded4bd] backdrop-blur-sm">Est. for competitors</span>
        </div>
      </section>

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="zr-eyebrow">The line-up</p>
            <h2 className="mt-1 font-display text-[30px] font-semibold leading-none text-[#eee8d9]">Tournaments</h2>
          </div>
          <Link href="/tournaments/new" className="zr-btn-primary">
            <Plus className="h-4 w-4" /> Host a match
          </Link>
        </div>

        {error && <p className="mb-4 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-[12px] text-rose-200">{error}</p>}

        <div className="mb-5 flex gap-1 overflow-x-auto border-b border-white/[0.08] pb-0.5">
          {FILTERS.map((item) => (
            <Link
              key={item.key}
              href={item.key === 'all' ? '/tournaments' : `/tournaments?filter=${item.key}`}
              className={`shrink-0 border-b-2 px-3 py-3 text-[11px] font-semibold transition ${filter === item.key ? 'border-[#c9ad78] text-[#e1c995]' : 'border-transparent text-[#82877b] hover:text-[#eee8d9]'}`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        {list.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.13] px-6 py-16 text-center">
            <p className="font-display text-2xl text-[#eee8d9]">No matches found</p>
            <p className="mt-2 text-[12px] text-[#82877b]">Try another filter or host a new tournament.</p>
            <Link href="/tournaments/new" className="zr-btn-primary mt-5"><Plus className="h-4 w-4" /> Create tournament</Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {list.map((tournament) => (
              <TournamentCard key={tournament.id} t={tournament} />
            ))}
          </div>
        )}
      </section>

      <div className="flex items-center justify-between border-t border-white/[0.07] pt-4 text-[10px] uppercase tracking-[0.17em] text-[#62685e]">
        <span>ZoneRush Arena</span>
        <Link href="/guilds" className="inline-flex items-center gap-1.5 transition hover:text-[#c9ad78]">Explore guilds <ArrowRight className="h-3 w-3" /></Link>
      </div>
    </div>
  );
}
