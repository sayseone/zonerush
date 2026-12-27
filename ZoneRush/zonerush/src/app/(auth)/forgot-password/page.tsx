import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { forgotPasswordAction } from '@/app/actions/auth';
import { SubmitButton } from '@/components/SubmitButton';
import { QueryAlert } from '@/components/QueryAlert';
import { Field } from '@/components/ui';

export const metadata = { title: 'Reset password' };

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: { sent?: string; err?: string };
}) {
  return (
    <div>
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-ice/12 text-ice ring-1 ring-ice/20">
        <KeyRound className="h-6 w-6" />
      </span>

      <h1 className="mt-5 text-2xl font-black tracking-tight text-white">Forgot your password?</h1>
      <p className="mt-2 text-[14px] leading-relaxed text-slate-400">
        Enter the email on your account and we&apos;ll send a reset link that expires in an hour.
      </p>

      <QueryAlert
        err={searchParams.err}
        ok={searchParams.sent ? 'If that email is registered, a reset link is on its way.' : undefined}
        className="mt-5"
      />

      <form action={forgotPasswordAction} className="mt-6 space-y-4">
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className="zr-input"
          />
        </Field>
        <SubmitButton pendingLabel="Sending link…">Send reset link</SubmitButton>
      </form>

      <p className="mt-6 text-center text-[13px] text-slate-500">
        <Link href="/login" className="font-semibold text-ember hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
