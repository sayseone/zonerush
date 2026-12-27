import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createGuildAction } from '@/app/actions/guilds';
import { Card, Field } from '@/components/ui';
import { ImagePicker } from '@/components/ImagePicker';
import { SubmitButton } from '@/components/SubmitButton';
import { QueryAlert } from '@/components/QueryAlert';

export const metadata = { title: 'Found a guild' };

export default async function NewGuildPage({ searchParams }: { searchParams: { err?: string } }) {
  const { profile } = await requireSession();
  if (profile.guild_id) redirect('/guilds');

  return (
    <div className="mx-auto max-w-lg">
      <Link href="/guilds" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-ember">
        <ArrowLeft className="h-3.5 w-3.5" /> Guilds
      </Link>

      <h1 className="mt-3 text-2xl font-black tracking-tight text-white">Found a guild</h1>
      <p className="mt-1 text-[13.5px] leading-relaxed text-slate-400">
        You become the leader. Invite players by their in-game name — your guild levels up as they compete.
      </p>

      <QueryAlert err={searchParams.err} className="mt-4" />

      <Card className="mt-5 p-5 sm:p-6">
        <form action={createGuildAction} className="space-y-5">
          <ImagePicker name="emblem" label="Guild emblem" hint="Optional · square looks best" shape="square" />

          <Field label="Guild name" htmlFor="name" hint="3–30 characters.">
            <input id="name" name="name" required minLength={3} maxLength={30} placeholder="Nova Legion" className="zr-input" />
          </Field>

          <Field label="Guild tag" htmlFor="tag" hint="2–5 uppercase letters or numbers, shown on rosters.">
            <input
              id="tag"
              name="tag"
              required
              minLength={2}
              maxLength={5}
              pattern="[A-Za-z0-9]{2,5}"
              placeholder="NOVA"
              className="zr-input uppercase"
            />
          </Field>

          <Field label="Description (optional)" htmlFor="description">
            <textarea
              id="description"
              name="description"
              rows={3}
              maxLength={300}
              placeholder="We push every night, 9pm IST. Squad mains only."
              className="zr-input resize-none"
            />
          </Field>

          <SubmitButton pendingLabel="Creating guild…">Create guild</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
