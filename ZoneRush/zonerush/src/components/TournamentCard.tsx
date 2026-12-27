import Link from 'next/link';
import { CalendarDays, MapPin, Users, Zap } from 'lucide-react';
import { Badge } from './ui';
import { Countdown } from './Countdown';
import { cn, formatTime, inr, modeMeta, relativeTime, statusChip } from '@/lib/utils';
import type { TournamentMode, TournamentStatus } from '@/lib/types';

export type TournamentCardData = {
  id: string;
  name: string;
  mode: TournamentMode;
  map: string;
  starts_at: string;
  team_slots: number;
  max_team_size: number;
  entry_fee: number;
  status: TournamentStatus;
  teams_used: number;
  players: number;
  host?: string | null;
  joined?: boolean;
};

export function TournamentCard({ t }: { t: TournamentCardData }) {
  const m = modeMeta(t.mode);
  const chip = statusChip(t.status);
  const pct = Math.min(100, Math.round((t.teams_used / t.team_slots) * 100));
  const full = t.teams_used >= t.team_slots;
  const tone = m.key === 'br_solo' ? 'volt' : m.key === 'br_duo' ? 'ice' : m.key === 'cs_4v4' ? 'fuchsia' : 'ember';

  return (
    <Link
      href={`/tournaments/${t.id}`}
      className="group relative block overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-2/70 p-4 shadow-card backdrop-blur-xl transition hover:border-white/15 hover:bg-ink-2"
    >
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 -top-16 h-32 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100',
          m.key === 'br_solo' && 'bg-volt/20',
          m.key === 'br_duo' && 'bg-ice/20',
          m.key === 'br_squad' && 'bg-ember/20',
          m.key === 'cs_4v4' && 'bg-fuchsia-500/20'
        )}
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={tone}>{m.short}</Badge>
            <Badge tone={chip.tone}>{chip.label}</Badge>
            {t.joined && <Badge tone="volt">Entered</Badge>}
          </div>
          <h3 className="mt-2.5 truncate text-[15.5px] font-bold text-white group-hover:text-white">{t.name}</h3>
          <p className="mt-0.5 truncate text-[12.5px] text-slate-500">
            by {t.host ?? 'ZoneRush host'} · {relativeTime(t.starts_at)}
          </p>
        </div>

        <div className="shrink-0 text-right">
          <p
            className={cn(
              'text-[13px] font-black',
              t.entry_fee === 0 ? 'text-volt' : 'text-white'
            )}
          >
            {inr(t.entry_fee)}
          </p>
          <p className="mt-0.5 text-[10.5px] uppercase tracking-wider text-slate-600">
            {t.entry_fee === 0 ? 'entry' : 'entry fee'}
          </p>
        </div>
      </div>

      <div className="relative mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" /> {formatTime(t.starts_at)} IST
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5" /> {t.map}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" />
          {t.max_team_size === 1
            ? `${t.players}/${t.team_slots} players`
            : `${t.teams_used}/${t.team_slots} teams`}
        </span>
      </div>

      <div className="relative mt-3">
        <div className="flex items-center justify-between text-[10.5px] uppercase tracking-wider">
          <span className={cn('font-bold', full ? 'text-rose-400' : 'text-slate-500')}>
            {full ? 'Slots full' : `${t.team_slots - t.teams_used} ${t.max_team_size === 1 ? 'slots' : 'team slots'} left`}
          </span>
          <span className="text-slate-600">{pct}%</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-500',
              full ? 'bg-rose-500' : m.key === 'br_solo' ? 'bg-volt' : m.key === 'br_duo' ? 'bg-ice' : m.key === 'cs_4v4' ? 'bg-fuchsia-500' : 'bg-ember'
            )}
            style={{ width: `${Math.max(pct, 3)}%` }}
          />
        </div>
      </div>

      <div className="relative mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5">
        <Countdown target={t.starts_at} prefix="" compact />
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600 transition group-hover:text-ember">
          View <Zap className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}
