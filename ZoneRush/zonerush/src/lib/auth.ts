import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';
import type { Profile } from './types';

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export async function getUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect('/login');
  return user;
}

export type Session = {
  user: NonNullable<Awaited<ReturnType<typeof getUser>>>;
  profile: Profile;
  emailVerified: boolean;
};

/** Guard for every authenticated server action / page. */
export async function requireSession(): Promise<Session> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const verified = Boolean(user.email_confirmed_at ?? user.confirmed_at);
  if (!verified) redirect('/verify-email');

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, name, in_game_name, game_uid, avatar_path, bio, guild_id, onboarding_complete')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile) redirect('/onboarding');
  if (!profile.onboarding_complete) redirect('/onboarding');

  return { user, profile: profile as Profile, emailVerified: verified };
}

/** Redirect back to a page with a human-readable error code. */
export function failTo(path: string, code: string): never {
  const sep = path.includes('?') ? '&' : '?';
  redirect(`${path}${sep}err=${encodeURIComponent(code)}`);
}
