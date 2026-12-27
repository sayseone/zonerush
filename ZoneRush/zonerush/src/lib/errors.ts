/** Maps Postgres RAISE codes and app error codes to human copy. */
const MESSAGES: Record<string, string> = {
  TOURNAMENT_NOT_FOUND: 'That tournament no longer exists.',
  TOURNAMENT_NOT_OPEN: 'Registration for this tournament is closed.',
  TOURNAMENT_ALREADY_STARTED: 'This tournament has already started.',
  TOURNAMENT_CLOSED: 'This tournament is finished.',
  TOURNAMENT_FULL: 'All slots are taken — this tournament is full.',
  TEAM_FULL: 'That team is already full.',
  DUPLICATE_GAME_UID: 'That Free Fire UID is already registered in this tournament.',
  GUILD_REQUIRED: 'Join a guild first — you can only team up with your guildmates.',
  GUILD_MEMBER_REQUIRED: 'You can only join a team that already has a player from your guild.',
  CREATOR_CANNOT_JOIN: 'You cannot join a tournament you created.',
  PROFILE_INCOMPLETE: 'Finish your profile before joining a tournament.',
  TEAM_NOT_IN_TOURNAMENT: 'That team is not part of this tournament.',
  ONLY_CREATOR: 'Only the tournament creator can do that.',
  ONLY_CREATOR_CAN_REVIEW: 'Only the tournament creator can approve entries.',
  MATCH_ALREADY_STARTED: 'The match has already started.',
  WINNER_REQUIRED: 'Pick a winner first.',
  DUPLICATE_PLACEMENT: 'Each placement must be a different team.',
  ALREADY_IN_GUILD: 'You are already in a guild.',
  GUILD_FULL: 'That guild is full — level it up for more member slots.',
  PLAYER_ALREADY_IN_GUILD: 'That player is already in a guild.',
  NOT_GUILD_STAFF: 'Only guild leaders and officers can invite players.',
  CANNOT_INVITE_SELF: 'You cannot invite yourself.',
  INVITE_NOT_FOUND: 'That invite is no longer valid.',
  INVITE_ALREADY_HANDLED: 'That invite has already been answered.',
  NOT_IN_GUILD: 'You are not in a guild.',
  LEADER_MUST_TRANSFER: 'Hand over leadership before leaving your guild.',
  ONLY_LEADER: 'Only the guild leader can do that.',
  CANNOT_CHANGE_LEADER: 'You cannot change the leader role directly.',
  NOT_AUTHENTICATED: 'Please sign in again.',
  NOT_ALLOWED: 'You are not allowed to do that.',
  RATE_LIMITED: 'Too many attempts — please slow down for a minute.',
  EMAIL_NOT_VERIFIED: 'Verify your email address first.',
  UPLOAD_TOO_LARGE: 'Image must be 5 MB or smaller.',
  UPLOAD_BAD_TYPE: 'Only JPG, PNG or WebP images are allowed.',
};

export function humanError(code: string | undefined | null): string | null {
  if (!code) return null;
  if (MESSAGES[code]) return MESSAGES[code];
  // Supabase / Postgres passthroughs
  const lower = code.toLowerCase();
  if (lower.includes('duplicate key') && lower.includes('profiles_game_uid_key'))
    return 'That Free Fire UID is already linked to another account.';
  if (lower.includes('duplicate key')) return 'That value is already taken.';
  if (lower.includes('rate limit')) return 'Too many attempts — please slow down for a minute.';
  if (lower.includes('invalid login credentials')) return 'Wrong email or password.';
  if (lower.includes('email not confirmed')) return 'Confirm your email address before signing in.';
  if (lower.includes('user already registered') || lower.includes('already been registered'))
    return 'An account with that email already exists.';
  // strip noisy postgres prefixes
  return code.replace(/^[A-Z_]+:\s*/, '').slice(0, 180);
}
