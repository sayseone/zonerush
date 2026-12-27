import { createAdminClient } from './supabase/admin';

/**
 * Fixed-window rate limiter backed by Postgres so it survives serverless
 * cold starts and is shared across every instance of the app.
 *
 * The RPC increments an atomic counter for (bucket, caller, window) and returns
 * whether the caller is still inside the allowance.
 */
export async function rateLimit(
  bucket: string,
  limit: number,
  windowSeconds: number,
  actor?: string | null
): Promise<{ allowed: boolean; remaining: number }> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc('rpc_rate_limit', {
      p_bucket: bucket,
      p_limit: limit,
      p_window: windowSeconds,
      p_actor: actor ?? null,
    });
    if (error) {
      // Fail open on infrastructure errors so a limiter outage can't lock people out
      console.warn('[rateLimit] rpc failed:', error.message);
      return { allowed: true, remaining: 0 };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return { allowed: Boolean(row?.allowed), remaining: Number(row?.remaining ?? 0) };
  } catch (e) {
    console.warn('[rateLimit] threw:', e);
    return { allowed: true, remaining: 0 };
  }
}
