'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Eye,
  Gauge,
  GraduationCap,
  Heart,
  Inbox,
  Loader2,
  MessageSquare,
  Percent,
  School,
  Search,
  Star,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth-provider';
import { Card } from '@/components/ui/card';
import { useDashSection } from './shell';
import type { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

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
 * Page title with a breadcrumb under it (owner's dashboard reference, 2026-12-12). On a section's home page a green
 * greeting banner follows: "Good morning, Name", a short line and today's date.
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
  const section = useDashSection();
  const root = sectionRoot(pathname);
  const home = pathname === root;
  const { greet, today } = useGreeting();
  const first = user?.name.split(' ')[0];
  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[20px] leading-tight font-bold text-ink md:text-[22px]">{title}</h1>
          <nav aria-label="Breadcrumb" className="mt-1 text-[13px] text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href={root} className="hover:text-navy hover:underline">
                  Dashboard
                </Link>
              </li>
              {root !== '/dashboard' && (
                <>
                  <li aria-hidden>/</li>
                  <li>
                    <Link href={root} className="hover:text-navy hover:underline">
                      {section.title}
                    </Link>
                  </li>
                </>
              )}
              {!home && (
                <>
                  <li aria-hidden>/</li>
                  <li aria-current="page" className="font-medium text-ink">
                    {title}
                  </li>
                </>
              )}
            </ol>
          </nav>
          {intro && <p className="mt-2 max-w-2xl text-[14px] text-muted">{intro}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {home && greet && (
        <div className="mt-5 rounded-[10px] bg-navy px-5 py-5 text-white md:px-6 md:py-6">
          <p className="text-[22px] leading-tight font-bold md:text-[26px]">
            {greet}
            {first ? `, ${first}` : ''}
          </p>
          <p className="mt-1 text-[14px] text-white/90">Have a good day at work.</p>
          <p className="mt-3 text-[13.5px] text-white/90">Today: {today}</p>
        </div>
      )}
    </div>
  );
}

/** Number cards in a row: two per row on phones, four on wide screens (owner's reference: white tiles). */
export function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 md:gap-5 xl:grid-cols-4">{children}</div>;
}

/** An icon for a number card, from words in its label (so pages need not pass one). */
const KPI_ICONS: [RegExp, LucideIcon][] = [
  [/waiting|queue/i, ClipboardCheck],
  [/enquir|message|repl/i, MessageSquare],
  [/rating|review/i, Star],
  [/view/i, Eye],
  [/saved|shortlist/i, Heart],
  [/balance|commission|payout|earn|sales|revenue/i, Wallet],
  [/user/i, Users],
  [/school/i, School],
  [/institution|programme/i, GraduationCap],
  [/material|library/i, BookOpen],
  [/search|result/i, Search],
  [/speed/i, Gauge],
  [/→|conversion|%/i, Percent],
  [/inbox/i, Inbox],
];
const kpiIcon = (label: string) => KPI_ICONS.find(([re]) => re.test(label))?.[1] ?? BarChart3;

export function Kpi({
  label,
  value,
  hint,
  href,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  icon?: LucideIcon;
}) {
  const Icon = icon ?? kpiIcon(label);
  const cls =
    'group relative flex items-center gap-3.5 rounded-[10px] border border-line bg-white p-4 transition-colors md:gap-4 md:p-5';
  const body = (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-[8px] bg-[#e9f5ee] text-navy max-sm:hidden md:size-12">
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] leading-snug text-muted">{label}</span>
        <span className="mt-1 block text-[22px] leading-tight font-bold tracking-tight text-ink tabular-nums md:text-[24px]">
          {value}
        </span>
        {hint && <span className="mt-0.5 block text-[12px] text-muted">{hint}</span>}
      </span>
      {href && (
        <ArrowRight
          className="size-5 shrink-0 text-muted transition-[transform,color] group-hover:translate-x-0.5 group-hover:text-[#2a7a4f]"
          aria-hidden
        />
      )}
    </>
  );
  return href ? (
    <Link href={href} className={cn(cls, 'hover:border-navy/30')} data-kpi>
      {body}
    </Link>
  ) : (
    <div className={cls} data-kpi>
      {body}
    </div>
  );
}

/**
 * A card: white with a thin border; when it has a title, a header row (title on the left, links or filters on the
 * right) with a line under it, then the content (owner's dashboard reference, 2026-12-12).
 */
export function Panel({
  title,
  actions,
  children,
  className,
  id,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const head = title || actions;
  return (
    <section id={id} className="min-w-0">
      <Card className="overflow-hidden rounded-[10px] border border-line p-0">
        {head && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 md:px-5">
            {title && <h2 className="text-[17px] font-semibold text-ink">{title}</h2>}
            {actions && <div className="dash-panel-actions flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
        <div className={cn('p-4 md:p-5', className)}>{children}</div>
      </Card>
    </section>
  );
}

/** Tables scroll horizontally inside their own box on phones (never the page). Rows split by faint lines. */
export function TableBox({ children, minWidth = 640 }: { children: React.ReactNode; minWidth?: number }) {
  return (
    <div tabIndex={0} className="dash-table relative overflow-x-auto rounded-[8px] border border-line">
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
      'border-b border-line bg-[#f6f8fa] px-4 py-3 text-[13px] font-semibold whitespace-nowrap text-ink',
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
  <td colSpan={colSpan} className={cn('border-b border-line px-4 py-3.5 align-top', className)}>
    {children}
  </td>
);

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="space-y-4 py-2">
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-2 gap-3 md:gap-5 xl:grid-cols-4" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[92px] animate-pulse rounded-[16px] bg-white/80" />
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
    <div className="flex flex-col items-center gap-2 rounded-[14px] border border-dashed border-[#d5dbe2] bg-page/60 px-6 py-8 text-center text-muted">
      <span className="grid size-11 place-items-center rounded-full bg-white text-[#2a7a4f]">
        <Inbox className="size-5" aria-hidden />
      </span>
      <p className="max-w-md">{children}</p>
    </div>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-[#eceff3]"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
        aria-label={label}
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-700',
            v >= 80 ? 'bg-[linear-gradient(90deg,#2a7a4f,#5fc48a)]' : v >= 50 ? 'bg-orange' : 'bg-bad',
          )}
          style={{ width: `${v}%` }}
        />
      </div>
    </div>
  );
}

/**
 * Bar chart (owner's reference: rounded green bars over faint grid lines, values on the left). Each bar shows its
 * value on hover / focus; a visually hidden table carries the numbers for screen readers.
 */
export function BarChart({
  data,
  label,
  format = (n) => n.toLocaleString(),
  height = 220,
}: {
  data: { label: string; value: number }[];
  label: string;
  format?: (n: number) => string;
  height?: number;
}) {
  const raw = Math.max(1, ...data.map((d) => d.value));
  // A round top for the scale (1, 2, 5 × 10ⁿ), and four grid lines.
  const pow = 10 ** Math.floor(Math.log10(raw));
  const max = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((m) => m >= raw) ?? raw;
  const ticks = [4, 3, 2, 1, 0].map((i) => (max * i) / 4);
  const step = data.length > 10 ? Math.ceil(data.length / 8) : 1;
  return (
    <figure>
      <div className="flex gap-3" aria-hidden>
        <div
          className="flex flex-col justify-between pb-6 text-right text-[12px] text-muted tabular-nums"
          style={{ height }}
        >
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
              {format(Math.round(t))}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div
            className="absolute inset-x-0 top-0 flex flex-col justify-between"
            style={{ height: height - 24 }}
          >
            {ticks.map((t) => (
              <span key={t} className="h-px bg-[#eceff3]" />
            ))}
          </div>
          <div className="relative flex items-end gap-[3%] px-[2%]" style={{ height: height - 24 }}>
            {data.map((d) => (
              <div key={d.label} className="group relative flex h-full flex-1 items-end justify-center">
                <span
                  className="w-full max-w-[34px] rounded-t-[6px] bg-[linear-gradient(180deg,#2f9e66,#2a7a4f)] transition-[filter] group-hover:brightness-110"
                  style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 3 : 0 }}
                />
                <span className="pointer-events-none absolute bottom-full mb-1 hidden rounded-[8px] bg-ink px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-white group-hover:block">
                  {format(d.value)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-[3%] px-[2%] text-[12px] text-muted">
            {data.map((d, i) => (
              <span key={d.label} className="flex-1 truncate text-center">
                {i % step === 0 ? d.label : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Link-style tabs (filters that live in the URL): green text and a thick underline on the active one. */
export function Tabs({
  items,
  active,
}: {
  items: { key: string; label: string; href: string; count?: number }[];
  active: string;
}) {
  return (
    <nav aria-label="Filter" className="mb-5 flex gap-2 overflow-x-auto">
      {items.map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'relative inline-flex min-h-11 items-center gap-2 px-3 text-[15px] font-semibold whitespace-nowrap transition-colors',
              "after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-full after:content-['']",
              on ? 'text-[#2a7a4f] after:bg-[#2a7a4f]' : 'text-ink/80 after:bg-transparent hover:text-ink',
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-2 py-px text-[12px] tabular-nums',
                  on ? 'bg-[#2a7a4f] text-white' : 'bg-[#eceff3] text-muted',
                )}
              >
                {t.count}
              </span>
            )}
          </Link>
        );
      })}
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
