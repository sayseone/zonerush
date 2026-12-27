'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(total / 86400),
    h: Math.floor((total % 86400) / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

export function Countdown({
  target,
  prefix = 'Starts in',
  className,
  compact = false,
}: {
  target: string;
  prefix?: string;
  className?: string;
  compact?: boolean;
}) {
  /**
   * `null` until mounted. The server cannot know the client's clock, so
   * rendering a live value on the server guarantees a hydration mismatch
   * (server "55" vs client "51"). We render a fixed-width placeholder for the
   * first paint instead, then tick from the client's own clock.
   */
  const [now, setNow] = useState<number | null>(null);
  const targetMs = new Date(target).getTime();

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const ended = now !== null && targetMs - now <= 0;

  if (ended) {
    return <span className={cn('text-[12px] font-semibold text-slate-500', className)}>Started</span>;
  }

  if (compact) {
    return (
      <span className={cn('font-mono text-[12px] font-semibold tabular-nums text-slate-300', className)}>
        {now === null ? '--:--:--' : format(new Date(target).getTime() - now, true)}
      </span>
    );
  }

  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <span className="text-[11px] uppercase tracking-wider text-slate-500">{prefix}</span>
      <span className="font-mono text-[13px] font-bold tabular-nums text-white">
        {now === null ? '--:--:--' : format(new Date(target).getTime() - now, true)}
      </span>
    </div>
  );
}

function format(diff: number, withDays: boolean) {
  const { d, h, m, s } = parts(diff);
  return `${withDays && d > 0 ? `${d}d ` : ''}${pad(h)}:${pad(m)}:${pad(s)}`;
}
