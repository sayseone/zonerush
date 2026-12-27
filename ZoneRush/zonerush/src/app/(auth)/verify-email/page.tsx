import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { resendVerificationAction } from '@/app/actions/auth';
import { SubmitButton } from '@/components/SubmitButton';
import { QueryAlert } from '@/components/QueryAlert';
import { Field } from '@/components/ui';

export const metadata = { title: 'Verify your email' };

export default function VerifyEmailPage({
  searchParams,
}: {
  searchParams: { email?: string; sent?: string; err?: string };
}) {
  return (
    <div>
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-ember/12 text-ember ring-1 ring-ember/20">
        <MailCheck className="h-6 w-6" />
      </span>

      <h1 className="mt-5 text-2xl font-black tracking-tight text-white">Confirm your email</h1>
      <p className="mt-2 text-[14px] leading-relaxed text-slate-400">
        We sent a verification link{searchParams.email ? ' to ' : ''}
        {searchParams.email && <span className="font-semibold text-slate-200">{searchParams.email}</span>}.
        Click it to activate your account — you can&apos;t join a bracket until it&apos;s confirmed.
      </p>

      <QueryAlert
        err={searchParams.err}
        ok={searchParams.sent ? 'Verification email sent — check your inbox (and spam).' : undefined}
        className="mt-5"
      />

      <div className="mt-6 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-slate-500">Didn&apos;t get it?</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-400">
          Deliveries can take a minute. Check spam, then resend below.
        </p>

        <form action={resendVerificationAction} className="mt-3.5 space-y-3">
          <Field label="Email" htmlFor="resend-email">
            <input
              id="resend-email"
              name="email"
              type="email"
              required
              defaultValue={searchParams.email}
              placeholder="you@example.com"
              className="zr-input"
            />
          </Field>
          <SubmitButton className="zr-btn-ghost w-full" pendingLabel="Sending…">
            Resend verification email
          </SubmitButton>
        </form>
      </div>

      <p className="mt-6 text-center text-[13px] text-slate-500">
        Already confirmed?{' '}
        <Link href="/login" className="font-semibold text-ember hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
