import Image from 'next/image';
import Link from 'next/link';
import { Bell, ChevronRight, Plus, ShieldCheck } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { LogoLink } from '@/components/Logo';
import { Nav } from '@/components/Nav';
import { logoutAction } from '@/app/actions/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  const supabase = createClient();

  const { count: unread } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .is('read_at', null);

  const initials = (user.email ?? 'ZR').slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col border-r border-white/[0.08] bg-[#0d100e] px-5 py-7 lg:flex">
        <LogoLink href="/tournaments" />
        <div className="mt-12">
          <p className="zr-eyebrow mb-3 px-3">Arena</p>
          <Nav unread={unread ?? 0} />
        </div>

        <div className="mt-auto">
          <div className="relative mb-5 overflow-hidden rounded-xl border border-white/[0.08] bg-[#171d18] p-4">
            <Image
              src="/images/hero-squad.jpg"
              alt=""
              width={420}
              height={280}
              className="absolute inset-0 h-full w-full object-cover opacity-20"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111512] via-[#111512]/80 to-transparent" />
            <div className="relative">
              <ShieldCheck className="h-4 w-4 text-[#c9ad78]" />
              <p className="mt-3 text-[12px] font-semibold text-[#eee8d9]">Play with your guild.</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#92958a]">Your roster. Your rules. Your match.</p>
            </div>
          </div>
          <div className="flex items-center gap-3 border-t border-white/[0.08] pt-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#c9ad78]/30 bg-[#c9ad78]/10 text-xs font-bold text-[#e1c995]">{initials}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#eee8d9]">{user.email ?? 'Player'}</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-[#777b70]">Competitor</p>
            </div>
            <form action={logoutAction}>
              <button aria-label="Sign out" title="Sign out" className="rounded-md px-2 py-2 text-[11px] text-[#92958a] transition hover:bg-white/5 hover:text-white">↗</button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[252px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0a0c0b]/90 backdrop-blur-xl">
          <div className="mx-auto flex h-[68px] max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-10">
            <div className="lg:hidden"><LogoLink href="/tournaments" /></div>
            <div className="hidden items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#777b70] lg:flex">
              <span>ZoneRush</span><ChevronRight className="h-3 w-3" /><span className="text-[#c9ad78]">Arena</span>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/notifications" aria-label="Notifications" className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.09] text-[#b9b9ac] transition hover:border-[#c9ad78]/40 hover:text-[#e1c995]">
                <Bell className="h-4 w-4" />
                {(unread ?? 0) > 0 && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#c9ad78]" />}
              </Link>
              <Link href="/tournaments/new" className="zr-btn-primary h-9 px-3.5">
                <Plus className="h-3.5 w-3.5" /><span>Create tournament</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] px-4 pb-28 pt-7 sm:px-6 lg:px-10 lg:pb-12 lg:pt-9">
          {children}
        </main>
      </div>
      <div className="lg:hidden"><Nav unread={unread ?? 0} /></div>
    </div>
  );
}
