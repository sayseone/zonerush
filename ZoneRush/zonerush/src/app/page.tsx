import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, ChevronRight, Shield, Swords, Trophy, Users } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { getUser } from '@/lib/auth';
import { MODES, MODE_ORDER } from '@/lib/types';

const ICONS = [Users, Shield, Swords, Trophy];

export default async function LandingPage() {
  const user = await getUser();

  return (
    <div className="min-h-screen px-5 pb-8 sm:px-8">
      <header className="mx-auto flex max-w-[1440px] items-center justify-between py-6">
        <Logo />
        <nav className="flex items-center gap-2">
          {user ? (
            <Link href="/tournaments" className="zr-btn-primary">Enter arena <ArrowUpRight className="h-4 w-4" /></Link>
          ) : (
            <>
              <Link href="/login" className="zr-btn-ghost">Sign in</Link>
              <Link href="/signup" className="zr-btn-primary">Join ZoneRush <ArrowUpRight className="h-4 w-4" /></Link>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-[1440px]">
        <section className="relative isolate min-h-[520px] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#111512] sm:min-h-[620px]">
          <Image
            src="/images/hero-squad.jpg"
            alt="Free Fire squad entering the arena"
            fill
            priority
            sizes="(max-width: 1440px) 100vw, 1440px"
            className="absolute inset-0 -z-20 object-cover object-[center_24%]"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#090c0a] via-[#090c0a]/75 to-[#090c0a]/10" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#090c0a]/90 via-transparent to-[#090c0a]/10" />

          <div className="relative flex min-h-[520px] max-w-3xl flex-col justify-end p-7 sm:min-h-[620px] sm:p-14 lg:p-16">
            <p className="zr-eyebrow">Free Fire · Tournament platform</p>
            <h1 className="zr-display mt-4 text-[58px] leading-[0.88] text-[#f1eadb] sm:text-[86px] lg:text-[104px]">
              The arena<br />is yours.
            </h1>
            <p className="mt-5 max-w-md text-[13px] leading-6 text-[#c2c2b5] sm:text-sm">
              Build your squad. Represent your guild. Play for the win.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={user ? '/tournaments' : '/signup'} className="zr-btn-primary px-5 py-3">
                {user ? 'Browse tournaments' : 'Enter ZoneRush'} <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link href={user ? '/tournaments/new' : '/login?next=/tournaments/new'} className="zr-btn-ghost px-5 py-3">
                Host a match
              </Link>
            </div>
            <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/15 pt-5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#d2c6ad]">
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#c9ad78]" /> Verified rosters</span>
              <span>Guild-based teams</span>
              <span>Automatic room release</span>
            </div>
          </div>
        </section>

        <section className="mt-14">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <p className="zr-eyebrow">Choose your format</p>
              <h2 className="mt-1 font-display text-3xl font-semibold text-[#eee8d9]">The line-up</h2>
            </div>
            <Link href={user ? '/tournaments' : '/signup'} className="hidden items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c9ad78] transition hover:text-[#e1c995] sm:inline-flex">
              Explore arena <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MODE_ORDER.map((key, index) => {
              const mode = MODES[key];
              const Icon = ICONS[index];
              return (
                <div key={key} className="group rounded-xl border border-white/[0.09] bg-[#131714] p-5 transition hover:border-[#c9ad78]/35 hover:bg-[#171d18]">
                  <div className="flex items-center justify-between">
                    <span className="zr-eyebrow">{mode.family}</span>
                    <Icon className="h-4 w-4 text-[#8a8e81]" strokeWidth={1.6} />
                  </div>
                  <h3 className="mt-6 font-display text-[27px] font-semibold text-[#eee8d9] transition group-hover:text-[#e1c995]">{mode.short}</h3>
                  <div className="mt-3 border-t border-white/[0.07] pt-3 text-[10px] uppercase tracking-[0.15em] text-[#82877b]">{mode.slotsLabel}</div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-14 grid gap-4 border-y border-white/[0.08] py-8 sm:grid-cols-3">
          <div>
            <p className="zr-eyebrow">01 / Identity</p>
            <h3 className="mt-2 font-display text-2xl text-[#eee8d9]">Your guild. Your name.</h3>
          </div>
          <div>
            <p className="zr-eyebrow">02 / Match day</p>
            <h3 className="mt-2 font-display text-2xl text-[#eee8d9]">Room details at T−20.</h3>
          </div>
          <div>
            <p className="zr-eyebrow">03 / The result</p>
            <h3 className="mt-2 font-display text-2xl text-[#eee8d9]">Every win counts.</h3>
          </div>
        </section>

        <footer className="flex flex-col justify-between gap-3 py-7 text-[10px] uppercase tracking-[0.15em] text-[#62685e] sm:flex-row">
          <span>© {new Date().getFullYear()} ZoneRush</span>
          <span>Independent community platform · Not affiliated with Garena</span>
        </footer>
      </main>
    </div>
  );
}
