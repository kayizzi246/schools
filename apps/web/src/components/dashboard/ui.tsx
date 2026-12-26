'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { AlertTriangle, Inbox, Loader2, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth-provider';
import type { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

// Charts live in ./charts (Recharts); re-exported so pages keep importing them from here.
export { AreaChart, BarChart, DonutChart, Sparkline } from './charts';

/** The first two parts of a dashboard address: the section's home (e.g. /dashboard/school). */
export const sectionRoot = (path: string) => {
  const parts = path.split('/').filter(Boolean);
  const sections = ['school', 'institution', 'provider', 'admin'];
  return parts[1] && sections.includes(parts[1]) ? `/dashboard/${parts[1]}` : '/dashboard';
};

/** True in the super admin's dashboard, which has its own look (app/dashboard-super.css). Set by the shell. */
export const SuperLook = createContext(false);
export const useSuperLook = () => useContext(SuperLook);

/** Today's date in Kampala (set after the page loads, so server and browser agree). */
function useToday() {
  const [today, setToday] = useState('');
  useEffect(() => {
    setToday(
      new Date().toLocaleDateString('en-GB', {
        timeZone: 'Africa/Kampala',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    );
  }, []);
  return today;
}

/** A title in front of a name. */
const TITLE = /^(dr|prof|mr|mrs|ms|miss|rev|fr|sr|eng|hon|hajji|hajjat)\.?\s+/i;

/** "Sarah", or "Dr. Ruth" when the name starts with a title. */
function firstName(name: string) {
  const [first = '', second] = name.trim().split(/\s+/);
  return second && TITLE.test(name.trim()) ? `${first} ${second}` : first;
}

/**
 * Page header (owner's reference, 2026-12-16). On a section's home page: the deep green band, with "Welcome, Sarah"
 * when `welcome` is set, and the next block over its lower edge. On every other page: a plain title with the page's
 * actions on the right.
 */
export function PageHeader({
  title,
  intro,
  actions,
  welcome,
}: {
  title: string;
  intro?: React.ReactNode;
  actions?: React.ReactNode;
  welcome?: boolean;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const home = !useSuperLook() && pathname === sectionRoot(pathname);
  const today = useToday();
  // The name comes from the browser only: after mounting, so server and browser draw the same first page.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const sub = intro ?? (home && welcome ? today : null);
  return (
    <div className={cn(home ? 'dash-band' : 'mb-5')}>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[25px] leading-tight text-ink md:text-[27px]">
            {!welcome ? title : ready && user ? `Welcome, ${firstName(user.name)}` : 'Welcome'}
          </h1>
          {sub && (
            <div className={cn('mt-1.5 max-w-3xl text-[15px] leading-relaxed text-muted', home && 'min-h-6')}>
              {sub}
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** The number cards: four separate cards (two per row on phones, four on wide screens). */
export function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">{children}</div>;
}

const KPI_TONES: Record<string, string> = {
  green: 'bg-[#e4f5ea] text-[#1d6b37]',
  orange: 'bg-[#fdebd8] text-[#b25a00]',
  blue: 'bg-[#e3ebf8] text-[#22488f]',
  amber: 'bg-[#fdf0df] text-[#8a4b00]',
  purple: 'bg-[#eee9fb] text-[#4b2fa3]',
};

/** One number card: a round tinted icon on top, the label, the big number, then a small note. */
export function Kpi({
  label,
  value,
  hint,
  href,
  icon: Icon,
  tone = 'green',
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  icon?: LucideIcon;
  tone?: keyof typeof KPI_TONES;
}) {
  const body = (
    <div className="flex flex-col gap-2.5">
      {Icon && (
        <span className={cn('grid size-11 place-items-center rounded-full', KPI_TONES[tone])} aria-hidden>
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
      )}
      <span className="mt-0.5 block text-[14.5px] text-muted">{label}</span>
      <span className="block text-[26px] leading-none font-semibold text-ink tabular-nums md:text-[30px]">
        {value}
      </span>
      {hint && <span className="block text-[13px] text-muted">{hint}</span>}
    </div>
  );
  const cls = 'dash-card p-4 md:p-5';
  return href ? (
    <Link href={href} className={cn(cls, 'block transition-colors hover:bg-[var(--dash-soft)]')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/**
 * A card: white, a hairline edge, 12px corners. Title on the left, links or filters on the right of it. `icon` is accepted for older pages and not shown.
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
      <div className="dash-card h-full overflow-hidden">
        {head && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 md:px-5 md:pt-5">
            <div className="min-w-0">
              {title && <h2 className="text-[18px] leading-tight text-ink md:text-[20px]">{title}</h2>}
              {subtitle && <p className="mt-1 text-[13.5px] text-muted">{subtitle}</p>}
            </div>
            {actions && <div className="dash-panel-actions flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
        <div className={cn('p-4 md:p-5', head && 'pt-3 md:pt-4', className)}>{children}</div>
      </div>
    </section>
  );
}

/** Tables scroll horizontally inside their own box on phones (never the page). Rows split by faint lines. */
export function TableBox({ children, minWidth = 640 }: { children: React.ReactNode; minWidth?: number }) {
  return (
    <div tabIndex={0} className="dash-table relative overflow-x-auto rounded-[12px] ring-1 ring-[#e6eaef]">
      <table className="w-full text-left text-[14px]" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}
export const Th = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <th
    scope="col"
    className={cn(
      'border-b border-line bg-[#f6f8fa] px-4 py-3 text-[14px] font-medium whitespace-nowrap text-muted',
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
  const pathname = usePathname();
  return (
    <>
      {/* The home pages start on the green band: show it at once, so the page does not jump. */}
      {pathname === sectionRoot(pathname) && <PageHeader title="" welcome />}
      <LoadingBoxes label={label} />
    </>
  );
}

function LoadingBoxes({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{label}</span>
      <div className="dash-card h-[74px] animate-pulse" aria-hidden />
      <div className="dash-soft h-64 animate-pulse rounded-[12px]" aria-hidden />
      <p className="flex items-center gap-2 text-sm text-muted" aria-hidden>
        <Loader2 className="size-4 animate-spin" /> {label}
      </p>
    </div>
  );
}

export function LoadError({ error, retry }: { error: ApiError | null; retry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[12px] bg-bad-bg p-3 text-bad">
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
    <div className="flex flex-col items-center gap-2.5 rounded-[12px] border border-dashed border-[#d5dbe2] bg-page/60 px-5 py-7 text-center text-[14.5px] text-muted">
      <span className="grid size-12 place-items-center rounded-[12px] bg-white text-[#2a7a4f] shadow-[0_2px_8px_-2px_rgba(16,24,40,.12)]">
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
      className="-mx-3 mb-4 overflow-x-auto px-3 py-px [scrollbar-width:none] md:mx-0 md:px-px"
    >
      <ul className="dash-card inline-flex min-w-max gap-1 p-1.5">
        {items.map((t) => {
          const on = t.key === active;
          return (
            <li key={t.key}>
              <Link
                href={t.href}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-[8px] px-3.5 text-[14px] font-semibold whitespace-nowrap transition-colors',
                  on ? 'dash-tint' : 'dash-row',
                )}
              >
                {t.label}
                {t.count !== undefined && (
                  <span
                    className={cn(
                      'min-w-6 rounded-full px-1.5 py-px text-center text-[13px] font-bold tabular-nums',
                      on ? 'bg-navy text-white' : 'bg-[#eceff3] text-muted',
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
