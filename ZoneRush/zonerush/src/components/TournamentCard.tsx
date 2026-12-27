import Link from 'next/link';
import { ArrowUpRight, CalendarDays, MapPin, Users } from 'lucide-react';
import { Badge } from './ui';
import { Countdown } from './Countdown';
import { cn, formatTime, inr, modeMeta, statusChip } from '@/lib/utils';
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
  const meta = modeMeta(t.mode);
  const status = statusChip(t.status);
  const used = Math.min(t.team_slots, t.teams_used);
  const percent = Math.min(100, Math.round((used / Math.max(t.team_slots, 1)) * 100));
  const full = used >= t.team_slots;
  const modeTone = t.mode === 'br_solo' ? 'volt' : t.mode === 'br_duo' ? 'ice' : t.mode === 'cs_4v4' ? 'fuchsia' : 'ember';

  return (
    <Link
      href={`/tournaments/${t.id}`}
      className="group relative flex min-h-[248px] flex-col overflow-hidden rounded-xl border border-white/[0.09] bg-[#131714] p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[#c9ad78]/35 hover:bg-[#171d18]"
    >
      <div className="absolute right-0 top-0 h-28 w-28 translate-x-10 -translate-y-10 rounded-full bg-[#c9ad78]/[0.035] blur-2xl transition group-hover:bg-[#c9ad78]/[0.09]" />

      <div className="relative flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={modeTone}>{meta.short}</Badge>
          <Badge tone={status.tone}>{status.label}</Badge>
          {t.joined && <Badge tone="volt">Entered</Badge>}
        </div>
        <span className="text-[10px] uppercase tracking-[0.15em] text-[#777b70]">{t.host ?? 'ZoneRush host'}</span>
      </div>

      <div className="relative mt-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-[26px] font-semibold leading-[1.05] tracking-tight text-[#eee8d9] transition group-hover:text-[#e1c995]">
            {t.name}
          </h3>
          <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-[#777b70]">{meta.family}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[16px] font-semibold tracking-tight text-[#e1c995]">{inr(t.entry_fee)}</p>
          <p className="mt-0.5 text-[9px] uppercase tracking-[0.16em] text-[#777b70]">Entry</p>
        </div>
      </div>

      <div className="relative mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.07] pt-4 text-[11px] text-[#a2a498]">
        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-[#c9ad78]" />{formatTime(t.starts_at)} IST</span>
        <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-[#c9ad78]" />{t.map}</span>
        <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-[#c9ad78]" />{t.max_team_size === 1 ? `${t.players}/${t.team_slots} players` : `${used}/${t.team_slots} teams`}</span>
      </div>

      <div className="relative mt-auto pt-5">
        <div className="mb-2 flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.17em]">
          <span className={full ? 'text-rose-300' : 'text-[#92958a]'}>{full ? 'Bracket full' : `${t.team_slots - used} slots remaining`}</span>
          <span className="text-[#777b70]">{percent}%</span>
        </div>
        <div className="h-[3px] overflow-hidden rounded-full bg-white/[0.08]">
          <div className={cn('h-full rounded-full transition-all', full ? 'bg-rose-400' : 'bg-gradient-to-r from-[#9a7848] to-[#dfc795]')} style={{ width: `${Math.max(percent, 2)}%` }} />
        </div>
        <div className="mt-4 flex items-center justify-between">
          <div className="text-[11px] text-[#a2a498]"><Countdown target={t.starts_at} prefix="" compact /></div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.17em] text-[#c9ad78]">
            Details <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
