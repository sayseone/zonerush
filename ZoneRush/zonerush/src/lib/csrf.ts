import { headers } from 'next/headers';

/**
 * Defence-in-depth CSRF check for Server Actions and Route Handlers.
 *
 * Next.js already rejects Server Actions whose Origin does not match the Host,
 * and Supabase auth cookies are SameSite=Lax. This adds an explicit guard so
 * the behaviour is visible and testable rather than implicit.
 */
export function assertSameOrigin() {
  const h = headers();
  const origin = h.get('origin');
  const host = h.get('host');

  // Same-origin browser POSTs always carry Origin. Requests without one are
  // non-browser clients (curl, cron) which must authenticate by other means.
  if (!origin || !host) return;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new Error('CSRF_ORIGIN_INVALID');
  }

  if (originHost !== host) {
    // Allow the sandbox preview proxy origin to reach the app
    const allowed = (process.env.NEXT_PUBLIC_ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!allowed.includes(originHost)) throw new Error('CSRF_ORIGIN_MISMATCH');
  }
}
