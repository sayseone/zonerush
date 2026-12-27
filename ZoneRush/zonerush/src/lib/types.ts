export type TournamentMode = 'br_solo' | 'br_duo' | 'br_squad' | 'cs_4v4';
export type TournamentStatus = 'open' | 'locked' | 'live' | 'completed' | 'cancelled';
export type EntryStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';

export type ModeMeta = {
  key: TournamentMode;
  family: 'Battle Royale' | 'Clash Squad';
  label: string;
  short: string;
  teamSize: number;
  slots: number[];
  slotsLabel: string;
  blurb: string;
  accent: string;
  gradient: string;
};

export const MODES: Record<TournamentMode, ModeMeta> = {
  br_solo: {
    key: 'br_solo',
    family: 'Battle Royale',
    label: 'Battle Royale · Solo',
    short: 'BR Solo',
    teamSize: 1,
    slots: [50],
    slotsLabel: '50 players',
    blurb: 'Every player for themselves. Last one standing takes it.',
    accent: 'text-volt',
    gradient: 'from-volt/25 via-ink-3 to-ink-2',
  },
  br_duo: {
    key: 'br_duo',
    family: 'Battle Royale',
    label: 'Battle Royale · Duo',
    short: 'BR Duo',
    teamSize: 2,
    slots: [25],
    slotsLabel: '25 teams',
    blurb: 'Pairs drop in. Revive fast, rotate faster.',
    accent: 'text-ice',
    gradient: 'from-ice/25 via-ink-3 to-ink-2',
  },
  br_squad: {
    key: 'br_squad',
    family: 'Battle Royale',
    label: 'Battle Royale · Squad',
    short: 'BR Squad',
    teamSize: 4,
    slots: [12, 13],
    slotsLabel: '12 or 13 teams',
    blurb: 'Four-player squads. The classic ZoneRush bracket.',
    accent: 'text-ember',
    gradient: 'from-ember/30 via-ink-3 to-ink-2',
  },
  cs_4v4: {
    key: 'cs_4v4',
    family: 'Clash Squad',
    label: 'Clash Squad · 4v4',
    short: 'CS 4v4',
    teamSize: 4,
    slots: [2],
    slotsLabel: '2 teams',
    blurb: 'One arena, two squads, seven rounds. No hiding.',
    accent: 'text-fuchsia-400',
    gradient: 'from-fuchsia-500/25 via-ink-3 to-ink-2',
  },
};

export const MODE_ORDER: TournamentMode[] = ['br_solo', 'br_duo', 'br_squad', 'cs_4v4'];

export const MAPS = [
  'Bermuda',
  'Bermuda Remastered',
  'Purgatory',
  'Kalahari',
  'Alpine',
  'Nexterra',
  'Solara',
  'Bermuda · Clash Squad Arena',
] as const;

export type Profile = {
  id: string;
  name: string | null;
  in_game_name: string | null;
  game_uid: string | null;
  avatar_path: string | null;
  bio: string | null;
  guild_id: string | null;
  onboarding_complete: boolean;
};

export type Tournament = {
  id: string;
  creator_id: string;
  name: string;
  mode: TournamentMode;
  map: string;
  starts_at: string;
  team_slots: number;
  max_team_size: number;
  entry_fee: number;
  rules: string | null;
  prize_description: string | null;
  qr_path: string | null;
  status: TournamentStatus;
  room_visible_at: string;
  created_at: string;
};

export type Entry = {
  id: string;
  tournament_id: string;
  team_id: string;
  user_id: string;
  game_uid: string;
  ign: string;
  status: EntryStatus;
  payment_note: string | null;
  created_at: string;
};

export type Team = {
  id: string;
  tournament_id: string;
  name: string;
  captain_id: string;
};

export type Guild = {
  id: string;
  name: string;
  tag: string;
  description: string | null;
  emblem_path: string | null;
  accent: string;
  leader_id: string;
  xp: number;
  level: number;
  member_cap: number;
};

export type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};
