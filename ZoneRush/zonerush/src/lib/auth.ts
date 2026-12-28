import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { createClient } from './supabase/server';
import type { Profile } from './types';

/**
 * Resolve the public origin for auth emails from the current request.
 * This keeps preview links on their Vercel preview hostname and production
 * links on the production hostname, instead of falling back to localhost.
 */
export function getRequestSiteUrl() {
  const requestHeaders = headers();
  const host = requestHeaders.get('host');
  const forwardedHost = requestHeaders.get('x-forwarded-host')?.split(',')[0]?.trim();
  const allowedHosts = new Set(
    [host, forwardedHost, ...(process.env.NEXT_PUBLIC_ALLOWED_ORIGINS ?? '').split(',').map((value) => value.trim())]
      .filter((value): value is string => Boolean(value))
      .map((value) => {
        try {
          return new URL(value.includes('://') ? value : `https://${value}`).host;
        } catch {
          return value;
        }
      })
  );

  const origin = requestHeaders.get('origin');
  if (origin) {
    try {
      const parsedOrigin = new URL(origin);
      if (
        (parsedOrigin.protocol === 'https:' || parsedOrigin.protocol === 'http:') &&
        allowedHosts.has(parsedOrigin.host)
      ) {
        return parsedOrigin.origin;
      }
    } catch {
      // Fall through to the trusted forwarded host below.
    }
  }

  const requestHost = forwardedHost || host;
  if (requestHost) {
    const forwardedProto = requestHeaders.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const protocol = forwardedProto === 'http' ? 'http' : 'https';
    return `${protocol}://${requestHost}`;
  }

  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredUrl) {
    try {
      return new URL(configuredUrl).origin;
    } catch {
      throw new Error('NEXT_PUBLIC_SITE_URL must be a valid absolute URL.');
    }
  }

  throw new Error('Unable to determine the site URL for the authentication redirect.');
}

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
