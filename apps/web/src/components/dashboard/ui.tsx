'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowUpRight, Inbox, Loader2, type LucideIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth-provider';
import type { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Sparkline } from './charts';

// Charts live in ./charts (Recharts); re-exported so pages keep importing them from here.
export { AreaChart, BarChart, DonutChart, Sparkline, TrendLines } from './charts';

/** The first two parts of a dashboard address: the section's home (e.g. /dashboard/school). */
const sectionRoot = (path: string) => {
  const parts = path.split('/').filter(Boolean);
  const sections = ['school', 'institution', 'provider', 'admin'];
  return parts[1] && sections.includes(parts[1]) ? `/dashboard/${parts[1]}` : '/dashboard';
};

/** "Good morning" by the time in Kampala (set after the page loads, so server and browser agree). */
function useGreeting() {
  const [text, setText] = useState('');
  useEffect(() => {
    const h = Number(
      new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Kampala' }).format(
        new Date(),
      ),
    );
    const today = new Date().toLocaleDateString('en-GB', {
      timeZone: 'Africa/Kampala',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    setText(`${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}|${today}`);
  }, []);
  const [greet, today] = text.split('|');
  return { greet: greet ?? '', today: today ?? '' };
}

/**
 * Page header (owner's reference, 2026-12-14): a big bold title with the page's actions on the right and a thin rule
 * under it. On a section's home page a short greeting and today's date sit under the title.
 */
export function PageHeader({
  title,
  intro,
  actions,
}: {
  title: string;
  intro?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const home = pathname === sectionRoot(pathname);
  const { greet, today } = useGreeting();
  const first = user?.name.split(' ')[0];
  return (
    <div className="dash-rule mb-7 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-b border-[#e3e8ee] pb-5">
      <div className="min-w-0">
        <h1 className="text-[23px] leading-tight font-[900] tracking-[-0.02em] text-ink md:text-[28px]">
          {title}
        </h1>
        {home && greet && (
          <p className="mt-1.5 text-[14px] text-muted">
            {greet}
            {first ? `, ${first}` : ''} · {today}
          </p>
        )}
        {intro && <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Number cards in a row: two per row on phones, four on wide screens. */
export function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 md:gap-5 xl:grid-cols-4">{children}</div>;
}

/**
 * Number card (owner's reference): the label in grey, a big bold number, and a wide trend line under it when there
 * are numbers per day. `icon` and `tone` are accepted for older pages and not shown.
 */
export function Kpi({
  label,
  value,
  hint,
  href,
  trend,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  icon?: LucideIcon;
  tone?: string;
  /** Numbers for the trend line (e.g. one per day). */
  trend?: number[];
}) {
  const cls =
    'dash-card spotlight group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[20px] bg-white px-4 py-4 transition-[box-shadow,transform] md:px-6 md:py-5';
  const reduce = useReducedMotion();
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-[13px] leading-snug font-medium text-muted md:text-[14.5px]">
          {label}
        </span>
        {href && (
          <ArrowUpRight
            className="size-4 shrink-0 text-muted transition-[transform,color] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink md:size-5"
            aria-hidden
          />
        )}
      </span>
      <span className="mt-3 block text-[20px] leading-none font-bold tracking-[-0.02em] text-ink tabular-nums md:mt-4 md:text-[26px]">
        {value}
      </span>
      {hint && <span className="mt-2 block text-[12.5px] text-muted">{hint}</span>}
      {trend && trend.length > 1 && (
        <span className="mt-auto block pt-4">
          <Sparkline data={trend} />
        </span>
      )}
    </>
  );
  return (
    <motion.div
      className="h-full"
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
    >
      {href ? (
        <Link href={href} className={cls} data-kpi onMouseMove={spot}>
          {body}
        </Link>
      ) : (
        <div className={cls} data-kpi onMouseMove={spot}>
          {body}
        </div>
      )}
    </motion.div>
  );
}

/** Spotlight (Aceternity-style): a soft glow that follows the pointer across a card (CSS reads --mx / --my). */
function spot(e: React.MouseEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
}

/**
 * A card (owner's reference): white, very rounded, no edge, a soft shadow. Its title is quiet: grey, medium weight;
 * links or filters sit on the right of it. `icon` is accepted for older pages and not shown.
 */
export function Panel({
  title,
  subtitle,
  actions,
  children,
  className,
  id,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const head = title || actions;
  return (
    <section id={id} className="min-w-0">
      <div className="dash-card h-full overflow-hidden rounded-[20px] bg-card">
        {head && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 md:px-7 md:pt-6">
            <div className="min-w-0">
              {title && (
                <h2 className="text-[16px] leading-tight font-bold text-ink md:text-[17px]">{title}</h2>
              )}
              {subtitle && <p className="mt-1 text-[12.5px] text-muted">{subtitle}</p>}
            </div>
            {actions && <div className="dash-panel-actions flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
        <div className={cn('p-5 md:p-7', head && 'pt-4 md:pt-5', className)}>{children}</div>
      </div>
    </section>
  );
}

/** Tables scroll horizontally inside their own box on phones (never the page). Rows split by faint lines. */
export function TableBox({ children, minWidth = 640 }: { children: React.ReactNode; minWidth?: number }) {
  return (
    <div tabIndex={0} className="dash-table relative overflow-x-auto rounded-[12px] ring-1 ring-[#e6eaef]">
      <table className="w-full text-left text-[13px]" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}
export const Th = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <th
    scope="col"
    className={cn(
      'border-b border-line bg-[#f6f8fa] px-4 py-3 text-[11.5px] font-bold tracking-[0.06em] whitespace-nowrap text-muted uppercase',
      className,
    )}
  >
    {children}
  </th>
);
export const Td = ({
  children,
  className,
  colSpan,
}: {
  children?: React.ReactNode;
  className?: string;
  colSpan?: number;
}) => (
  <td colSpan={colSpan} className={cn('border-b border-[#eef1f4] px-4 py-3.5 align-top', className)}>
    {children}
  </td>
);

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="space-y-4 py-2">
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-2 gap-3 md:gap-5 xl:grid-cols-4" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[118px] animate-pulse rounded-[16px] bg-white/80" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-[16px] bg-white/80" aria-hidden />
      <p className="flex items-center gap-2 text-sm text-muted" aria-hidden>
        <Loader2 className="size-4 animate-spin" /> {label}
      </p>
    </div>
  );
}

export function LoadError({ error, retry }: { error: ApiError | null; retry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[16px] bg-bad-bg p-4 text-bad">
      <AlertTriangle className="size-5" aria-hidden />
      <span>{error?.message ?? 'Could not load this page.'}</span>
      {retry && (
        <Button variant="outline" size="sm" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-[14px] border border-dashed border-[#d5dbe2] bg-page/60 px-6 py-10 text-center text-[13.5px] text-muted">
      <span className="grid size-12 place-items-center rounded-[14px] bg-white text-[#2a7a4f] shadow-[0_2px_8px_-2px_rgba(16,24,40,.12)]">
        <Inbox className="size-6" aria-hidden />
      </span>
      <p className="max-w-md">{children}</p>
    </div>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value));
  const good = v >= 80;
  const mid = v >= 50;
  return (
    <div
      className={cn(
        'h-2.5 overflow-hidden rounded-full',
        good ? 'bg-[#dcf7ea]' : mid ? 'bg-[#fdeedd]' : 'bg-[#fde2e2]',
      )}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      aria-label={label}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-700',
          good
            ? 'bg-[linear-gradient(90deg,#6ad46f,#2fd39a)]'
            : mid
              ? 'bg-[linear-gradient(90deg,#fbbf24,#f39c32)]'
              : 'bg-[linear-gradient(90deg,#fb923c,#f43f5e)]',
        )}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

/** Filter tabs that live in the URL: a row of pills; the active one green with a white count. */
export function Tabs({
  items,
  active,
}: {
  items: { key: string; label: string; href: string; count?: number }[];
  active: string;
}) {
  return (
    <nav
      aria-label="Filter"
      className="-mx-3 mb-5 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:px-0"
    >
      <ul className="dash-card inline-flex min-w-max gap-1 rounded-[14px] bg-white p-1.5">
        {items.map((t) => {
          const on = t.key === active;
          return (
            <li key={t.key}>
              <Link
                href={t.href}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors',
                  on ? 'bg-navy text-white' : 'text-ink/80 hover:bg-page hover:text-ink',
                )}
              >
                {t.label}
                {t.count !== undefined && (
                  <span
                    className={cn(
                      'min-w-6 rounded-full px-1.5 py-px text-center text-[12px] font-bold tabular-nums',
                      on ? 'bg-white/20 text-white' : 'bg-[#eceff3] text-muted',
                    )}
                  >
                    {t.count}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** A button that asks "are you sure?" inline before doing something destructive. */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = 'Yes, do it',
  variant = 'outline',
  size = 'sm',
  disabled,
}: {
  onConfirm: () => void | Promise<void>;
  children: React.ReactNode;
  confirmLabel?: string;
  variant?: 'outline' | 'danger' | 'navy';
  size?: 'sm' | 'md';
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking)
    return (
      <Button
        variant={variant === 'danger' ? 'outline' : variant}
        size={size}
        onClick={() => setAsking(true)}
        disabled={disabled}
      >
        {children}
      </Button>
    );
  return (
    <span className="inline-flex gap-1">
      <Button
        variant={variant === 'danger' ? 'danger' : 'navy'}
        size={size}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            setBusy(false);
            setAsking(false);
          }
        }}
      >
        {busy ? 'Working…' : confirmLabel}
      </Button>
      <Button variant="outline" size={size} onClick={() => setAsking(false)}>
        Cancel
      </Button>
    </span>
  );
}

export function Toast({
  children,
  tone = 'success',
}: {
  children?: React.ReactNode;
  tone?: 'success' | 'info';
}) {
  if (!children) return null;
  return (
    <p
      role="status"
      className={cn(
        'rounded-[12px] px-3.5 py-2.5 text-sm font-medium',
        tone === 'success' ? 'bg-ok-bg text-ok' : 'bg-info-bg text-info',
      )}
    >
      {children}
    </p>
  );
}
