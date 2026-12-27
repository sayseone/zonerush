import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PREFIXES = [
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/auth',
  '/verify-email',
  '/api/cron',
];

function isPublic(pathname: string) {
  if (pathname === '/') return true;
  return PUBLIC_PREFIXES.some((p) => p !== '/' && (pathname === p || pathname.startsWith(p + '/')));
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: Record<string, unknown>) {
          request.cookies.set({ name, value, ...(options as object) });
          response = NextResponse.next({ request });
          response.cookies.set({ name, value, ...(options as object) });
        },
        remove(name: string, options: Record<string, unknown>) {
          request.cookies.set({ name, value: '', ...(options as object) });
          response = NextResponse.next({ request });
          response.cookies.set({ name, value: '', ...(options as object), maxAge: 0 });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  // 1. Not signed in -> only public routes
  if (!user && !isPublic(path)) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', path);
    return NextResponse.redirect(url);
  }

  if (user) {
    const verified = Boolean(user.email_confirmed_at ?? user.confirmed_at);

    // 2. Signed in but email unverified -> verification gate
    if (!verified && path !== '/verify-email' && !path.startsWith('/auth') && !path.startsWith('/api')) {
      const url = request.nextUrl.clone();
      url.pathname = '/verify-email';
      url.search = '';
      return NextResponse.redirect(url);
    }

    // 3. Verified but profile not finished -> onboarding
    if (verified && !path.startsWith('/onboarding') && !path.startsWith('/auth') && !path.startsWith('/api')) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('onboarding_complete')
        .eq('id', user.id)
        .maybeSingle();

      if (profile && !profile.onboarding_complete) {
        const url = request.nextUrl.clone();
        url.pathname = '/onboarding';
        url.search = '';
        return NextResponse.redirect(url);
      }
    }

    // 4. Signed-in users don't need the auth screens
    if (verified && (path === '/login' || path === '/signup')) {
      const url = request.nextUrl.clone();
      url.pathname = '/tournaments';
      url.search = '';
      return NextResponse.redirect(url);
    }
  }

  return response;
}
