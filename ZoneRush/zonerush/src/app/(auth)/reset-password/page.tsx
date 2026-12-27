import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { resetPasswordAction } from '@/app/actions/auth';
import { SubmitButton } from '@/components/SubmitButton';
import { QueryAlert } from '@/components/QueryAlert';
import { Field } from '@/components/ui';

export const metadata = { title: 'Choose a new password' };

export default function ResetPasswordPage({ searchParams }: { searchParams: { err?: string } }) {
  return (
    <div>
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-volt/12 text-volt ring-1 ring-volt/20">
        <ShieldCheck className="h-6 w-6" />
      </span>

      <h1 className="mt-5 text-2xl font-black tracking-tight text-white">Choose a new password</h1>
      <p className="mt-2 text-[14px] text-slate-400">
        Signing back in with the new password will end any other sessions.
      </p>

      <QueryAlert err={searchParams.err} className="mt-5" />

      <form action={resetPasswordAction} className="mt-6 space-y-4">
        <Field label="New password" htmlFor="password" hint="8+ characters, with upper, lower and a number.">
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="zr-input"
          />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm">
          <input
            id="confirm"
            name="confirm"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="zr-input"
          />
        </Field>
        <SubmitButton pendingLabel="Updating…">Update password</SubmitButton>
      </form>

      <p className="mt-6 text-center text-[13px] text-slate-500">
        <Link href="/login" className="font-semibold text-ember hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
