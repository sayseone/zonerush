'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getRequestSiteUrl } from '@/lib/auth';
import { loginSchema, signupSchema, emailSchema, passwordSchema } from '@/lib/validation';
import { rateLimit } from '@/lib/ratelimit';
import { assertSameOrigin } from '@/lib/csrf';
import { notify } from '@/lib/notify';

export async function signUpAction(formData: FormData) {
  assertSameOrigin();
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');

  const limited = await rateLimit('signup', 5, 600, email.toLowerCase());
  if (!limited.allowed) redirect('/signup?err=RATE_LIMITED');

  const parsed = signupSchema.safeParse({ email, password });
  if (!parsed.success) {
    redirect(`/signup?err=${encodeURIComponent(parsed.error.issues[0].message)}`);
  }

  const supabase = createClient();
  const siteUrl = getRequestSiteUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: `${siteUrl}/auth/callback?next=/onboarding` },
  });

  if (error) {
    redirect(`/signup?err=${encodeURIComponent(error.message)}`);
  }

  // Supabase returns a user with no identities when the address is already taken
  if (data.user && (data.user.identities?.length ?? 0) === 0) {
    redirect(`/signup?err=${encodeURIComponent('An account with that email already exists.')}`);
  }

  // Welcome mail is queued for the outbox (Supabase sends the verification one)
  if (data.user?.id) {
    void notify({
      userIds: [data.user.id],
      kind: 'system',
      title: 'Welcome to ZoneRush',
      body: 'Confirm your email, build your profile and jump into your first bracket.',
      link: '/tournaments',
      email: true,
      emailSubject: 'Welcome to ZoneRush — confirm your email',
    }).catch(() => {});
  }

  redirect(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function loginAction(formData: FormData) {
  assertSameOrigin();
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  const next = String(formData.get('next') ?? '/tournaments');

  const limited = await rateLimit('login', 10, 300, email.toLowerCase());
  if (!limited.allowed) redirect(`/login?err=RATE_LIMITED`);

  const parsed = loginSchema.safeParse({ email, password });
  if (!parsed.success) {
    redirect(`/login?err=${encodeURIComponent(parsed.error.issues[0].message)}`);
  }

  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    if (/confirm/i.test(error.message)) {
      redirect(`/verify-email?email=${encodeURIComponent(email)}`);
    }
    redirect(`/login?err=${encodeURIComponent(error.message)}`);
  }

  if (data.user && !(data.user.email_confirmed_at ?? data.user.confirmed_at)) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}`);
  }

  redirect(next.startsWith('/') ? next : '/tournaments');
}

export async function logoutAction() {
  const supabase = createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/login');
}

export async function forgotPasswordAction(formData: FormData) {
  assertSameOrigin();
  const raw = String(formData.get('email') ?? '');
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) redirect('/forgot-password?err=Enter%20a%20valid%20email%20address');

  const limited = await rateLimit('reset', 4, 900, parsed.data.toLowerCase());
  if (!limited.allowed) redirect('/forgot-password?err=RATE_LIMITED');

  const supabase = createClient();
  const siteUrl = getRequestSiteUrl();
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });

  // Always report success — never leak whether an address is registered
  redirect('/forgot-password?sent=1');
}

export async function resetPasswordAction(formData: FormData) {
  assertSameOrigin();
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');

  const limited = await rateLimit('reset-submit', 6, 900);
  if (!limited.allowed) redirect('/reset-password?err=RATE_LIMITED');

  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) {
    redirect(`/reset-password?err=${encodeURIComponent(parsed.error.issues[0].message)}`);
  }
  if (password !== confirm) {
    redirect('/reset-password?err=Passwords%20do%20not%20match');
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/forgot-password?err=Your%20reset%20link%20expired');

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) redirect(`/reset-password?err=${encodeURIComponent(error.message)}`);

  await supabase.auth.signOut();
  redirect('/login?ok=Password%20updated.%20Sign%20in%20with%20your%20new%20password.');
}

export async function resendVerificationAction(formData: FormData) {
  assertSameOrigin();
  const email = String(formData.get('email') ?? '');
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) redirect('/verify-email?err=Enter%20a%20valid%20email%20address');

  const limited = await rateLimit('resend-verify', 3, 900, parsed.data.toLowerCase());
  if (!limited.allowed) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&err=RATE_LIMITED`);
  }

  const supabase = createClient();
  const siteUrl = getRequestSiteUrl();
  await supabase.auth.resend({
    type: 'signup',
    email: parsed.data,
    options: { emailRedirectTo: `${siteUrl}/auth/callback?next=/onboarding` },
  });

  redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
}
