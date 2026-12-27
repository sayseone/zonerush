import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Logo({ size = 36, withText = true, className }: { size?: number; withText?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Image
        src="/images/logo.png"
        alt="ZoneRush"
        width={size}
        height={size}
        className="rounded-xl ring-1 ring-white/10"
        priority
      />
      {withText && (
        <span className="text-[17px] font-black uppercase tracking-[0.16em] text-white">
          Zone<span className="text-ember">Rush</span>
        </span>
      )}
    </span>
  );
}

export function LogoLink({ href = '/', className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn('transition hover:opacity-90', className)}>
      <Logo />
    </Link>
  );
}
