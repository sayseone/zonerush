import { cn } from '@/lib/utils';

/* ------------------------------------------------------------------ card -- */
export function Card({
  className,
  children,
  id,
}: {
  className?: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <div id={id} className={cn('zr-card', className)}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4 px-5 pt-5', className)}>
      <div className="min-w-0">
        <h3 className="truncate text-[14px] font-semibold text-[#eee8d9]">{title}</h3>
        {subtitle && <p className="mt-1 text-[12px] text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ----------------------------------------------------------------- badge -- */
type Tone = 'ember' | 'volt' | 'ice' | 'muted' | 'rose' | 'fuchsia';

const TONES: Record<Tone, string> = {
  ember: 'border-ember/25 bg-ember/[0.08] text-ember-soft',
  volt: 'border-volt/25 bg-volt/[0.08] text-volt',
  ice: 'border-ice/25 bg-ice/[0.08] text-ice',
  muted: 'border-white/[0.09] bg-white/[0.025] text-slate-400',
  rose: 'border-rose-400/20 bg-rose-400/[0.07] text-rose-300',
  fuchsia: 'border-[#ad9abb]/20 bg-[#ad9abb]/[0.07] text-[#c0b2cb]',
};

export function Badge({ tone = 'muted', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cn('zr-chip', TONES[tone], className)}>{children}</span>;
}

/* ------------------------------------------------------------------ form -- */
export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div>
      <label className="zr-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-[12px] text-[#777b70]">{hint}</p>}
      {error && <p className="mt-1.5 text-[12px] text-rose-400">{error}</p>}
    </div>
  );
}

/* ----------------------------------------------------------------- empty -- */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-6 py-14 text-center">
      {icon && <div className="mb-3 text-slate-500">{icon}</div>}
      <p className="text-[15px] font-semibold text-[#eee8d9]">{title}</p>
      {body && <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-slate-500">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- avatar -- */
export function Avatar({
  src,
  name,
  size = 40,
  className,
}: {
  src?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
}) {
  const words = (name ?? 'ZR')
    .replace(/[_.\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const label =
    words.length === 0
      ? 'ZR'
      : words.length === 1
        ? words[0].slice(0, 2).toUpperCase()
        : (words[0][0] + words[1][0]).toUpperCase();

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg ring-1 ring-white/10',
        'bg-[#252d26] text-[#e1c995]',
        className
      )}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name ?? 'Player'} className="h-full w-full object-cover" />
      ) : (
        <span className="font-bold tracking-tight">{label || 'ZR'}</span>
      )}
    </span>
  );
}

/* ---------------------------------------------------------------- alert --- */
export function Alert({ tone = 'rose', children }: { tone?: 'rose' | 'volt' | 'ice'; children: React.ReactNode }) {
  const map = {
    rose: 'border-rose-500/25 bg-rose-500/[0.08] text-rose-200',
    volt: 'border-volt/25 bg-volt/[0.08] text-volt',
    ice: 'border-ice/25 bg-ice/[0.08] text-ice',
  };
  return (
    <div className={cn('rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed', map[tone])}>{children}</div>
  );
}

/* ------------------------------------------------------------- progress --- */
export function Progress({ value, tone = 'ember' }: { value: number; tone?: 'ember' | 'volt' | 'ice' }) {
  const grad = {
    ember: 'from-[#dfc795] to-[#9a7848]',
    volt: 'from-[#b2bc9e] to-[#788b68]',
    ice: 'from-[#b2beb8] to-[#788b82]',
  }[tone];
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
      <div
        className={cn('h-full rounded-full bg-gradient-to-r transition-all duration-500', grad)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}
