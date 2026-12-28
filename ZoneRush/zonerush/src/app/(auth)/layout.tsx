import Image from 'next/image';
import { ShieldCheck, TimerReset } from 'lucide-react';
import { LogoLink } from '@/components/Logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-[#0a0c0b] lg:grid-cols-[minmax(0,1.1fr)_minmax(420px,0.9fr)]">
      <aside className="relative hidden min-h-screen overflow-hidden border-r border-white/[0.08] lg:block">
        <Image
          src="/images/auth-poster.jpg"
          alt="Free Fire arena artwork"
          fill
          priority
          sizes="60vw"
          className="absolute inset-0 object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090c0a] via-[#090c0a]/50 to-[#090c0a]/15" />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
          <LogoLink href="/" />
          <div className="max-w-xl pb-5">
            <p className="zr-eyebrow">ZoneRush / The arena</p>
            <h1 className="zr-display mt-4 text-[68px] leading-[0.9] text-[#f1eadb] xl:text-[88px]">
              Earn your<br />place.
            </h1>
            <div className="mt-8 flex flex-wrap gap-5 text-[10px] font-semibold uppercase tracking-[0.17em] text-[#d4cbb8]">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#c9ad78]" /> Verified players</span>
              <span className="inline-flex items-center gap-2"><TimerReset className="h-4 w-4 text-[#c9ad78]" /> Room drop at T−20</span>
            </div>
          </div>
          <span className="text-[9px] uppercase tracking-[0.2em] text-white/40">Free Fire community tournaments</span>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col justify-center px-5 py-12 sm:px-10">
        <div className="mb-10 lg:hidden"><LogoLink href="/" /></div>
        <div className="mx-auto w-full max-w-[390px]">
          {children}
        </div>
      </main>
    </div>
  );
}
