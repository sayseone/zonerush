import Image from 'next/image';
import Link from 'next/link';
import { Logo } from '@/components/Logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,540px)]">
      {/* poster panel */}
      <aside className="relative hidden overflow-hidden lg:block">
        <Image
          src="/images/auth-poster.jpg"
          alt=""
          width={900}
          height={1400}
          className="absolute inset-0 h-full w-full object-cover object-top"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/10" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Logo />
          <div>
            <p className="max-w-sm text-3xl font-black leading-tight tracking-tight text-white">
              Brackets that fill.
              <br />
              <span className="text-ember">Room IDs</span> that drop on time.
            </p>
            <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed text-slate-300">
              Join a squad, get approved, and the Room ID unlocks 20 minutes before the match — pushed straight to your phone.
            </p>
          </div>
        </div>
      </aside>

      {/* form panel */}
      <main className="flex flex-col justify-center px-5 py-12 sm:px-10">
        <div className="mb-8 lg:hidden">
          <Link href="/">
            <Logo />
          </Link>
        </div>
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
