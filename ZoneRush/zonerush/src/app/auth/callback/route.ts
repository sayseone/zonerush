import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/**
 * Handles every Supabase redirect: email confirmation, magic links and
 * password recovery. Supports both the PKCE `code` flow and `token_hash`
 * verification (so links still work when opened in a different browser).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  const next = searchParams.get('next') ?? '/tournaments';
  const errorDescription = searchParams.get('error_description');

  const safeNext = next.startsWith('/') ? next : '/tournaments';

  if (errorDescription) {
    return NextResponse.redirect(
      `${origin}/login?err=${encodeURIComponent(errorDescription)}`
    );
  }

  const supabase = createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
    return NextResponse.redirect(
      `${origin}/login?err=${encodeURIComponent(error.message)}`
    );
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as 'signup' | 'recovery' | 'email' | 'email_change' | 'invite' | 'magiclink',
    });
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
    return NextResponse.redirect(
      `${origin}/login?err=${encodeURIComponent(error.message)}`
    );
  }

  return NextResponse.redirect(`${origin}/login`);
}
