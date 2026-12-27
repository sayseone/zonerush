import { MODES, type ModeMeta, type TournamentMode, type TournamentStatus } from './types';

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

export function modeMeta(mode: TournamentMode): ModeMeta {
  return MODES[mode] ?? MODES.br_squad;
}

export function formatDateTime(iso: string, tz?: string) {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: tz ?? 'Asia/Kolkata',
  }).format(new Date(iso));
}

export function formatDay(iso: string) {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));
}

export function formatTime(iso: string) {
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));
}

export function relativeTime(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  const mins = Math.round(abs / 60000);
  const hrs = Math.round(abs / 3_600_000);
  const days = Math.round(abs / 86_400_000);
  const label = mins < 60 ? `${mins}m` : hrs < 36 ? `${hrs}h` : `${days}d`;
  return diff >= 0 ? `in ${label}` : `${label} ago`;
}

export function statusChip(status: TournamentStatus) {
  switch (status) {
    case 'open':
      return { label: 'Registration open', tone: 'volt' as const };
    case 'locked':
      return { label: 'Slots locked', tone: 'ice' as const };
    case 'live':
      return { label: 'Live now', tone: 'ember' as const };
    case 'completed':
      return { label: 'Finished', tone: 'muted' as const };
    default:
      return { label: 'Cancelled', tone: 'muted' as const };
  }
}

export function roomReleaseCountdown(startsAt: string) {
  const release = new Date(startsAt).getTime() - 20 * 60 * 1000;
  return release - Date.now();
}

export function initials(name?: string | null) {
  if (!name) return 'ZR';
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? 'Z') + (parts[1]?.[0] ?? parts[0]?.[1] ?? 'R');
}

export function inr(n: number) {
  return n === 0 ? 'Free' : `₹${n.toLocaleString('en-IN')}`;
}

export function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

/** Guild levelling curve mirrored from the database (1 + sqrt(xp/100)). */
export function guildLevelForXp(xp: number) {
  return Math.max(1, Math.min(60, 1 + Math.floor(Math.sqrt(Math.max(xp, 0) / 100))));
}

export function xpForLevel(level: number) {
  const l = Math.max(1, level);
  return Math.pow(l - 1, 2) * 100;
}

export function guildProgress(xp: number) {
  const level = guildLevelForXp(xp);
  const start = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const pct = next === start ? 100 : Math.min(100, Math.round(((xp - start) / (next - start)) * 100));
  return { level, start, next, pct, remaining: Math.max(0, next - xp) };
}
