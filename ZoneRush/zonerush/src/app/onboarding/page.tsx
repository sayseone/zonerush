import { redirect } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { saveProfileAction } from '@/app/actions/profile';
import { requireUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { SubmitButton } from '@/components/SubmitButton';
import { ImagePicker } from '@/components/ImagePicker';
import { QueryAlert } from '@/components/QueryAlert';
import { Field, Card } from '@/components/ui';
import { Logo } from '@/components/Logo';
import { logoutAction } from '@/app/actions/auth';

export const metadata = { title: 'Build your profile' };

export default async function OnboardingPage({ searchParams }: { searchParams: { err?: string } }) {
  const user = await requireUser();
  const supabase = createClient();

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, name, in_game_name, game_uid, bio, onboarding_complete')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.onboarding_complete) redirect('/tournaments');

  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <div className="flex items-center justify-between">
        <Logo />
        <form action={logoutAction}>
          <button className="text-[12.5px] font-semibold text-slate-500 transition hover:text-rose-400">Sign out</button>
        </form>
      </div>

      <div className="mt-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ember/25 bg-ember/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ember">
          <Sparkles className="h-3 w-3" /> Step 2 of 2
        </span>
        <h1 className="mt-4 text-2xl font-black tracking-tight text-white">Build your player card</h1>
        <p className="mt-1.5 text-[14px] leading-relaxed text-slate-400">
          Your in-game name and UID are what hosts see on the roster. The UID is locked to your account once saved.
        </p>
      </div>

      <QueryAlert err={searchParams.err} className="mt-5" />

      <Card className="mt-6 p-6">
        <form action={saveProfileAction} className="space-y-5">
          <ImagePicker
            name="avatar"
            label="Profile picture"
            hint="Square images look best · max 5 MB"
          />

          <Field
            label="Your name"
            htmlFor="name"
            hint="Letters and spaces only — shown in your guild and on rosters."
          >
            <input
              id="name"
              name="name"
              required
              minLength={2}
              maxLength={24}
              pattern="[A-Za-z][A-Za-z ]*"
              defaultValue={profile?.name ?? ''}
              placeholder="Aarav Sharma"
              className="zr-input"
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="In-game name" htmlFor="ign" hint="Exactly as it appears in Free Fire.">
              <input
                id="ign"
                name="in_game_name"
                required
                minLength={3}
                maxLength={20}
                defaultValue={profile?.in_game_name ?? ''}
                placeholder="ZR_Aarav"
                className="zr-input"
              />
            </Field>

            <Field label="Game UID" htmlFor="uid" hint="6–15 digits. One UID per account.">
              <input
                id="uid"
                name="game_uid"
                required
                inputMode="numeric"
                pattern="[0-9]{6,15}"
                defaultValue={profile?.game_uid ?? ''}
                placeholder="123456789"
                className="zr-input"
              />
            </Field>
          </div>

          <Field label="Bio (optional)" htmlFor="bio">
            <textarea
              id="bio"
              name="bio"
              rows={3}
              maxLength={160}
              defaultValue={profile?.bio ?? ''}
              placeholder="Aggressive rusher. Bermuda main."
              className="zr-input resize-none"
            />
          </Field>

          <SubmitButton pendingLabel="Saving…">Save & enter ZoneRush</SubmitButton>
        </form>
      </Card>

      <p className="mt-5 text-center text-[11.5px] leading-relaxed text-slate-600">
        Your photo is stored in a private bucket and served through short-lived signed links.
      </p>
    </div>
  );
}
