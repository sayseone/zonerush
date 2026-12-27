import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Bell, CalendarClock, Crosshair, KeyRound, ShieldCheck, Swords, Trophy, Users } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Badge, Card } from '@/components/ui';
import { getUser } from '@/lib/auth';
import { MODES, MODE_ORDER } from '@/lib/types';

export default async function LandingPage() {
  const user = await getUser();

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24">
      {/* ---------------------------------------------------------- nav --- */}
      <header className="flex items-center justify-between py-6">
        <Logo />
        <nav className="flex items-center gap-2">
          {user ? (
            <Link href="/tournaments" className="zr-btn-primary">
              Open app <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link href="/login" className="zr-btn-ghost">
                Sign in
              </Link>
              <Link href="/signup" className="zr-btn-primary">
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      {/* --------------------------------------------------------- hero --- */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10">
        <Image
          src="/images/hero-squad.jpg"
          alt=""
          width={1600}
          height={900}
          className="absolute inset-0 h-full w-full object-cover object-[center_25%]"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />

        <div className="relative px-6 py-16 sm:px-12 sm:py-24">
          <Badge tone="ember" className="mb-5">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-pulseRing rounded-full bg-ember" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-ember" />
            </span>
            Free Fire · Battle Royale & Clash Squad
          </Badge>

          <h1 className="max-w-2xl text-[38px] font-black leading-[1.03] tracking-tight text-white sm:text-[62px]">
            Run your own
            <br />
            <span className="bg-gradient-to-r from-ember-soft via-ember to-volt bg-clip-text text-transparent">
              Free Fire tournaments
            </span>
            <br />
            without the spreadsheet.
          </h1>

          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-slate-300 sm:text-base">
            Verified rosters, guild-only teaming, automatic room-ID drops and instant results.
            ZoneRush handles the bracket so you can just play.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href={user ? '/tournaments' : '/signup'} className="zr-btn-primary px-6 py-3 text-[15px]">
              {user ? 'Browse tournaments' : 'Create your account'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href={user ? '/tournaments/new' : '/login?next=/tournaments/new'} className="zr-btn-ghost px-6 py-3 text-[15px]">
              Host a tournament
            </Link>
          </div>

          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6">
            {[
              { k: 'Slot-accurate', v: 'No overbooking' },
              { k: 'T-20 min', v: 'Room drop' },
              { k: 'Guild locked', v: 'Team integrity' },
            ].map((s) => (
              <div key={s.k}>
                <dt className="text-[13px] font-bold text-white">{s.k}</dt>
                <dd className="text-[11px] uppercase tracking-wider text-slate-500">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* -------------------------------------------------------- modes --- */}
      <section className="mt-16">
        <h2 className="text-[22px] font-black tracking-tight text-white">Four ways to drop in</h2>
        <p className="mt-1.5 text-[14px] text-slate-400">Slot limits are enforced by the database, not by trust.</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MODE_ORDER.map((key) => {
            const m = MODES[key];
            return (
              <Card key={key} className={`relative overflow-hidden bg-gradient-to-br ${m.gradient} p-5`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold uppercase tracking-[0.16em] ${m.accent}`}>{m.family}</span>
                  <Swords className="h-4 w-4 text-white/30" />
                </div>
                <h3 className="mt-3 text-lg font-black text-white">{m.short}</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate-400">{m.blurb}</p>
                <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3 text-[11px] uppercase tracking-wider text-slate-400">
                  <Users className="h-3.5 w-3.5" /> {m.slotsLabel}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* ---------------------------------------------------- features --- */}
      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            icon: ShieldCheck,
            title: 'One UID, one slot',
            body: 'Duplicate Free Fire UIDs and over-booking are blocked inside a database transaction — not after the fact.',
          },
          {
            icon: Users,
            title: 'Guild-gated teams',
            body: 'Players can only join a team that already holds someone from their guild. No random fill-ins, no poaching.',
          },
          {
            icon: KeyRound,
            title: 'Room drop at T-20',
            body: 'Add the Room ID and password once. They unlock for approved players exactly 20 minutes before start.',
          },
          {
            icon: Trophy,
            title: 'Results in one tap',
            body: 'Pick the winner and optional podium. Standings publish instantly and guilds earn XP.',
          },
          {
            icon: Bell,
            title: 'Push + email',
            body: 'New tournaments, confirmations, room drops, reminders and results — straight to the phone.',
          },
          {
            icon: CalendarClock,
            title: 'Built for hosts',
            body: 'Pending entries stay pending until you approve them. Slots are reserved, never double-sold.',
          },
        ].map(({ icon: Icon, title, body }) => (
          <Card key={title} className="p-5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-ember/12 text-ember ring-1 ring-ember/20">
              <Icon className="h-4.5 w-4.5" />
            </span>
            <h3 className="mt-3.5 text-[15px] font-bold text-white">{title}</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">{body}</p>
          </Card>
        ))}
      </section>

      {/* ------------------------------------------------------- cta ---- */}
      <section className="relative mt-16 overflow-hidden rounded-3xl border border-ember/20 bg-gradient-to-r from-ember/15 via-ink-2 to-ink-2 px-6 py-12 text-center sm:px-12">
        <Crosshair className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 text-ember/10" />
        <h2 className="text-[26px] font-black tracking-tight text-white sm:text-3xl">Your squad is waiting.</h2>
        <p className="mx-auto mt-2 max-w-md text-[14px] text-slate-400">
          Sign up free, build your profile, and join a bracket in under two minutes.
        </p>
        <Link href={user ? '/tournaments' : '/signup'} className="zr-btn-primary mt-6 px-7 py-3 text-[15px]">
          {user ? 'Go to tournaments' : 'Create free account'}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      <footer className="mt-14 flex flex-col items-center justify-between gap-3 border-t border-white/[0.06] pt-6 text-[12px] text-slate-600 sm:flex-row">
        <span>© {new Date().getFullYear()} ZoneRush — a community tournament platform.</span>
        <span>Not affiliated with Garena. Free Fire is a trademark of its respective owner.</span>
      </footer>
    </div>
  );
}
