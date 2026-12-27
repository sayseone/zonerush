import Link from 'next/link';
import { redirect } from 'next/navigation';
import { loginAction } from '@/app/actions/auth';
import { SubmitButton } from '@/components/SubmitButton';
import { QueryAlert } from '@/components/QueryAlert';
import { Field } from '@/components/ui';
import { getUser } from '@/lib/auth';

export const metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { err?: string; ok?: string; next?: string };
}) {
  if (await getUser()) redirect('/tournaments');

  return (
    <div>
      <h1 className="text-2xl font-black tracking-tight text-white">Welcome back</h1>
      <p className="mt-1.5 text-[14px] text-slate-400">Sign in to join brackets and manage your squad.</p>

      <QueryAlert err={searchParams.err} ok={searchParams.ok} className="mt-5" />

      <form action={loginAction} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={searchParams.next ?? '/tournaments'} />
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            className="zr-input"
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="zr-input"
          />
        </Field>

        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-[12.5px] font-semibold text-slate-400 transition hover:text-ember">
            Forgot password?
          </Link>
        </div>

        <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
      </form>

      <p className="mt-6 text-center text-[13px] text-slate-500">
        New to ZoneRush?{' '}
        <Link href="/signup" className="font-semibold text-ember hover:underline">
          Create an account
        </Link>
      </p>

      <div className="mt-8 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Demo account</p>
        <p className="mt-1.5 font-mono text-[12px] leading-relaxed text-slate-400">
          host@zonerush.gg
          <br />
          ZoneRush@2026
        </p>
      </div>
    </div>
  );
}
