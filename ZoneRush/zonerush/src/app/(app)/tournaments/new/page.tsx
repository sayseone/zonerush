import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { TournamentForm } from '@/components/TournamentForm';
import { QueryAlert } from '@/components/QueryAlert';
import { Card } from '@/components/ui';

export const metadata = { title: 'Host a tournament' };

export default async function NewTournamentPage({ searchParams }: { searchParams: { err?: string } }) {
  await requireSession();

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/tournaments" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-ember">
        <ArrowLeft className="h-3.5 w-3.5" /> All tournaments
      </Link>

      <h1 className="mt-3 text-2xl font-black tracking-tight text-white">Host a tournament</h1>
      <p className="mt-1 text-[13.5px] leading-relaxed text-slate-400">
        Slot limits are enforced by the database — you can&apos;t over-book, and duplicate Free Fire UIDs are rejected.
      </p>

      <QueryAlert err={searchParams.err} className="mt-4" />

      <Card className="mt-5 p-5 sm:p-6">
        <TournamentForm />
      </Card>
    </div>
  );
}
