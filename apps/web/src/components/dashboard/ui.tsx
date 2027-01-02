'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, useRef } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Folder,
  Inbox,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth-provider';
import type { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

// Charts live in ./charts (Recharts); re-exported so pages keep importing them from here.
import { Sparkline } from './charts';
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
export function firstName(name: string) {
  const [first = '', second] = name.trim().split(/\s+/);
  return second && TITLE.test(name.trim()) ? `${first} ${second}` : first;
}

/**
 * True inside a page made of several pages (components/admin/listing-all.tsx): their titles are then second-level.
 * 'popup' inside a pop-up that has the title itself (components/portal/step-dialog.tsx): only the buttons stay.
 */
export const InPart = createContext<boolean | 'popup'>(false);

/**
 * Page header: the title with the page's actions on the right. On a section's home page `welcome` makes it "Welcome,
 * Sarah" on phones and tablets; wide screens have the greeting in the top bar.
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
  const part = useContext(InPart);
  const Title = part ? 'h2' : 'h1';
  const sub = intro ?? (home && welcome ? today : null);
  if (part === 'popup') return actions ? <div className="mb-3 flex flex-wrap gap-2">{actions}</div> : null;
  return (
    <div className={cn(home ? 'dash-band' : 'mb-3')}>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="min-w-0">
          <Title className="text-[25px] leading-tight font-[900] text-ink md:text-[27px]">
            {welcome ? (
              // Wide screens greet in the top bar already.
              <>
                <span className="lg:hidden">
                  {ready && user ? `Welcome, ${firstName(user.name)}` : 'Welcome'}
                </span>
                <span className="max-lg:hidden">{title || 'Dashboard'}</span>
              </>
            ) : (
              title
            )}
          </Title>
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

/** The number cards: pastel, two per row, four when there is room. The colours take turns (.kpi-grid, dashboard.css). */
export function KpiGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="@container">
      <div className="kpi-grid grid grid-cols-2 gap-2.5 @3xl:grid-cols-4 @3xl:gap-3">{children}</div>
    </div>
  );
}

/** The top line of a number card: a folder with the icon, the label, and an arrow when it opens a page. */
export function KpiHead({
  icon: Icon = Folder,
  label,
  go,
}: {
  icon?: LucideIcon;
  label: string;
  go?: boolean;
}) {
  return (
    <span className="flex items-center gap-2.5 pt-1.5 sm:gap-3">
      <span className="kpi-folder max-[430px]:hidden" aria-hidden>
        <Icon className="size-[18px]" strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1 text-[14.5px] leading-tight font-bold text-[var(--k-ink)] sm:text-[15.5px]">
        {label}
      </span>
      {go && <ChevronRight className="kpi-go size-5 shrink-0 text-ink" aria-hidden />}
    </span>
  );
}

/** This week next to the one before: an arrow and the change. Nothing when both are zero. */
function Change({ now, before }: { now: number; before: number }) {
  if (!now && !before) return null;
  const up = now >= before;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  const text = before ? `${Math.round((Math.abs(now - before) / before) * 100)}%` : `+${now}`;
  return (
    <span
      title="This week, next to the week before"
      className="inline-flex items-center gap-0.5 rounded-full bg-[var(--panel)] py-0.5 pr-2 pl-1.5 text-[13px] font-bold text-ink tabular-nums"
    >
      <Icon className={cn('size-3.5', up ? 'text-ok' : 'text-bad')} strokeWidth={3} aria-hidden />
      <span className="sr-only">{up ? 'Up ' : 'Down '}</span>
      {text}
      <span className="sr-only"> on the week before</span>
    </span>
  );
}

/** One number card; with `trend` a small line of the last days, with `change` this week next to the one before. */
export function Kpi({
  label,
  value,
  hint,
  href,
  icon,
  trend,
  change,
  children,
}: {
  label: string;
  value: React.ReactNode;
  trend?: number[];
  change?: { now: number; before: number };
  /** Under the number, where the others have their line. */
  children?: React.ReactNode;
  hint?: string;
  href?: string;
  icon?: LucideIcon;
}) {
  const body = (
    <>
      <KpiHead icon={icon} label={label} go={!!href} />
      <span className="mt-2 block sm:mt-2.5">
        <span className="text-[25px] leading-none font-extrabold tracking-[-0.03em] text-ink tabular-nums md:text-[32px]">
          {value}
        </span>
      </span>
      {(hint || change) && (
        <span className="mt-1.5 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1">
          {hint && <span className="text-[13.5px] text-[var(--k-ink)]">{hint}</span>}
          {change && <Change {...change} />}
        </span>
      )}
      {trend?.some(Boolean) && (
        <span className="mt-2 -mb-1 block max-sm:hidden">
          <Sparkline data={trend} color="var(--k)" />
        </span>
      )}
      {children}
    </>
  );
  return href ? (
    <Link href={href} className="kpi">
      {body}
    </Link>
  ) : (
    <div className="kpi">{body}</div>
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
  // The pop-up is the card already.
  const popup = useContext(InPart) === 'popup';
  return (
    <section id={id} className="min-w-0">
      <div className={popup ? undefined : 'dash-card h-full overflow-hidden'}>
        {head && (
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-2',
              popup ? 'pb-3' : 'px-3 pt-3 md:px-4 md:pt-4',
            )}
          >
            <div className="min-w-0">
              {title && <h2 className="text-[18px] leading-tight text-ink md:text-[20px]">{title}</h2>}
              {subtitle && <p className="mt-1 text-[13.5px] text-muted">{subtitle}</p>}
            </div>
            {actions && <div className="dash-panel-actions flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
        <div className={cn(!popup && 'p-3 md:p-4', !popup && head && 'pt-2 md:pt-2.5', className)}>
          {children}
        </div>
      </div>
    </section>
  );
}

/**
 * A table. On phones (under 640px) every row is a card with the column's name before each value (owner, 2026-12-29: no
 * pushing sideways): dashboard.css does it with `data-label`, which is read from the head here, so pages need nothing.
 * Between phones and wide screens it scrolls inside its own box.
 */
export function TableBox({ children, minWidth = 640 }: { children: React.ReactNode; minWidth?: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const table = box.current?.querySelector('table');
    if (!table) return;
    // The cards are drawn with display: block, which would take the table's meaning away from screen readers.
    const role = (sel: string, r: string) =>
      table.querySelectorAll(sel).forEach((e) => e.setAttribute('role', r));
    table.setAttribute('role', 'table');
    role('thead, tbody', 'rowgroup');
    role('tr', 'row');
    role('thead th', 'columnheader');
    role('tbody th', 'rowheader');
    role('td', 'cell');
    const names = [...table.querySelectorAll('thead th')].map((h) => h.textContent?.trim() ?? '');
    table.querySelectorAll('tbody tr').forEach((tr) =>
      [...tr.children].forEach((c, i) => {
        // A button says itself what it does.
        const none = (c as HTMLTableCellElement).colSpan > 1 || /^(actions|open)$/i.test(names[i] ?? '');
        const name = none ? '' : (names[i] ?? '');
        if (c.getAttribute('data-label') !== name) c.setAttribute('data-label', name);
      }),
    );
  });
  return (
    <div
      ref={box}
      tabIndex={0}
      className="dash-table relative overflow-x-auto rounded-[12px] ring-1 ring-[#e6eaef]"
    >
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
  <td colSpan={colSpan} className={cn('border-b border-[#eef1f4] px-3.5 py-2.5 align-top', className)}>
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
      <div className="dash-card shimmer-band h-[74px]" aria-hidden />
      <div className="dash-soft shimmer-band h-64 rounded-[12px]" aria-hidden />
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

/** Nothing to show yet: a large picture tile, one bold line and, when it helps, the thing to do next. */
export function Empty({
  children,
  action,
  icon: Icon = Inbox,
}: {
  children: React.ReactNode;
  action?: { href: string; label: string };
  icon?: LucideIcon;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[16px] bg-[var(--dash-card)] px-4 py-6 text-center text-[16px] font-semibold text-ink ring-1 ring-[var(--dash-edge)]">
      <span className="dash-tint grid size-12 place-items-center rounded-[16px]">
        <Icon className="size-6" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="max-w-md">{children}</div>
      {action && (
        <Link
          href={action.href}
          className="dash-cta inline-flex min-h-11 items-center gap-1.5 rounded-full px-5 text-[15px] font-bold"
        >
          {action.label} <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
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
      className="-mx-3 mb-3 overflow-x-auto px-3 py-px [scrollbar-width:none] md:mx-0 md:px-px"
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
                  on ? 'bg-navy text-white' : 'dash-row',
                )}
              >
                {t.label}
                {t.count !== undefined && (
                  <span
                    className={cn(
                      'min-w-6 rounded-full px-1.5 py-px text-center text-[13px] font-bold tabular-nums',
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
