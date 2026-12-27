import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signUpAction } from '@/app/actions/auth';
import { SubmitButton } from '@/components/SubmitButton';
import { QueryAlert } from '@/components/QueryAlert';
import { Field } from '@/components/ui';
import { getUser } from '@/lib/auth';

export const metadata = { title: 'Create account' };

export default async function SignupPage({ searchParams }: { searchParams: { err?: string } }) {
  if (await getUser()) redirect('/tournaments');

  return (
    <div>
      <h1 className="text-2xl font-black tracking-tight text-white">Create your account</h1>
      <p className="mt-1.5 text-[14px] text-slate-400">
        One account per player — your Free Fire UID can only be linked once.
      </p>

      <QueryAlert err={searchParams.err} className="mt-5" />

      <form action={signUpAction} className="mt-6 space-y-4">
        <Field label="Email" htmlFor="email" hint="We'll send a verification link.">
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

        <Field
          label="Password"
          htmlFor="password"
          hint="8+ characters, with upper, lower and a number."
        >
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="••••••••"
            className="zr-input"
          />
        </Field>

        <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
      </form>

      <p className="mt-6 text-center text-[13px] text-slate-500">
        Already registered?{' '}
        <Link href="/login" className="font-semibold text-ember hover:underline">
          Sign in
        </Link>
      </p>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-600">
        By signing up you agree to keep matches fair — no emulators, no teaming, no smurfs.
      </p>
    </div>
  );
}
