import Link from 'next/link';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Nav } from '@/components/Nav';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  const supabase = createClient();

  const { count: unread } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .is('read_at', null);

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <header className="border-b border-neutral-200">
        <div className="mx-auto max-w-2xl px-5">
          <div className="flex items-center justify-between py-4">
            <Link href="/tournaments" className="text-[15px] font-semibold tracking-tight text-neutral-900">
              ZoneRush
            </Link>
            <Link
              href="/tournaments/new"
              className="rounded-md bg-[#C2410C] px-3 py-1.5 text-[13px] font-medium text-white hover:bg-[#9A3412]"
            >
              Create
            </Link>
          </div>
          <Nav unread={unread ?? 0} />
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-8">{children}</main>
    </div>
  );
}
