'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { AlertTriangle, ArrowUpRight, Inbox, Loader2, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth-provider';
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
        <h1 className="text-[26px] leading-tight font-bold tracking-[-0.02em] text-ink md:text-[32px]">
          {title}
        </h1>
        {home && greet && (
          <p className="mt-1.5 text-[15px] text-muted">
            {greet}
            {first ? `, ${first}` : ''} · {today}
          </p>
        )}
        {intro && <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-muted">{intro}</p>}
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
    'dash-card group relative flex min-w-0 flex-col rounded-[20px] bg-white px-4 py-4 transition-[box-shadow,transform] md:px-6 md:py-5';
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-[14px] leading-snug font-medium text-muted md:text-[16px]">
          {label}
        </span>
        {href && (
          <ArrowUpRight
            className="size-4 shrink-0 text-muted transition-[transform,color] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink md:size-5"
            aria-hidden
          />
        )}
      </span>
      <span className="mt-3 block text-[26px] leading-none font-bold tracking-[-0.02em] text-ink tabular-nums md:mt-4 md:text-[34px]">
        {value}
      </span>
      {hint && <span className="mt-2 block text-[13px] text-muted">{hint}</span>}
      {trend && trend.length > 1 && (
        <span className="mt-auto block pt-4">
          <Sparkline data={trend} />
        </span>
      )}
    </>
  );
  return href ? (
    <Link href={href} className={cls} data-kpi>
      {body}
    </Link>
  ) : (
    <div className={cls} data-kpi>
      {body}
    </div>
  );
}

/** Smooth path through points (Catmull-Rom turned into Bézier curves). */
function smooth(pts: (readonly [number, number])[]) {
  if (pts.length < 2) return '';
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]!.toFixed(1)},${c1[1]!.toFixed(1)} ${c2[0]!.toFixed(1)},${c2[1]!.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** A wide, smooth blue trend line with a soft fill (no axes). Decorative: the number above carries the meaning. */
export function Sparkline({ data }: { data: number[]; tone?: string }) {
  const id = useId();
  const w = 200;
  const h = 40;
  const max = Math.max(1, ...data);
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 4 - (v / max) * (h - 10)] as const);
  const line = smooth(pts);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block h-10 w-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#3d6df2" stopOpacity="0.22" />
          <stop offset="1" stopColor="#3d6df2" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke="#3d6df2" strokeWidth="2.25" vectorEffect="non-scaling-stroke" />
    </svg>
  );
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
                <h2 className="text-[16px] leading-tight font-medium text-muted md:text-[17px]">{title}</h2>
              )}
              {subtitle && <p className="mt-1 text-[13px] text-muted">{subtitle}</p>}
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
    <div className="flex flex-col items-center gap-2.5 rounded-[14px] border border-dashed border-[#d5dbe2] bg-page/60 px-6 py-10 text-center text-[14.5px] text-muted">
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
              <span key={t} className="h-px bg-transparent" />
            ))}
          </div>
          <div className="relative flex items-end gap-1.5 px-1 md:gap-2.5" style={{ height: height - 24 }}>
            {data.map((d) => (
              <div key={d.label} className="group relative flex h-full flex-1 items-end justify-center">
                <span className="relative flex h-full w-full max-w-[14px] items-end rounded-full bg-[#edf2fe]">
                  <span
                    className="w-full rounded-full bg-[linear-gradient(180deg,#6b8ff7,#2f5fe0)] transition-[filter] group-hover:brightness-110"
                    style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 6 : 0 }}
                  />
                </span>
                <span className="pointer-events-none absolute bottom-full mb-1 hidden rounded-[8px] bg-ink px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-white group-hover:block">
                  {format(d.value)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-1.5 px-1 md:gap-2.5 text-[11.5px] font-medium tracking-[0.04em] text-muted uppercase">
            {data.map((d, i) => (
              <span key={d.label} className="min-w-0 flex-1 text-center whitespace-nowrap">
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

/**
 * Line chart with soft filled areas (dashboard redesign, 2026-12-14): one line per series over faint grid lines, a
 * legend on top, and a tooltip with every value for the day under the pointer or finger.
 * A visually hidden table carries the numbers for screen readers.
 */
export function AreaChart({
  labels,
  series,
  label,
  height = 240,
  format = (n) => n.toLocaleString(),
}: {
  labels: string[];
  series: { name: string; color: string; values: number[] }[];
  label: string;
  height?: number;
  format?: (n: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const n = labels.length;
  const raw = Math.max(1, ...series.flatMap((s) => s.values));
  const pow = 10 ** Math.floor(Math.log10(raw));
  const max = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((m) => m >= raw) ?? raw;
  const ticks = [4, 3, 2, 1, 0].map((i) => (max * i) / 4);
  const W = 1000;
  const H = 300;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * W : W / 2);
  const y = (v: number) => H - (v / max) * H;
  const step = n > 10 ? Math.ceil(n / 7) : 1;
  const plotH = height - 28;
  return (
    <figure>
      <figcaption className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] font-semibold text-ink">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
            {s.name}
            <span className="font-normal text-muted tabular-nums">
              {format(s.values.reduce((a, b) => a + b, 0))}
            </span>
          </span>
        ))}
      </figcaption>
      <div className="flex gap-3" aria-hidden>
        <div
          className="flex flex-col justify-between text-right text-[11.5px] text-muted tabular-nums"
          style={{ height: plotH }}
        >
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
              {format(Math.round(t))}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="absolute inset-x-0 top-0 flex flex-col justify-between" style={{ height: plotH }}>
            {ticks.map((t) => (
              <span key={t} className="h-px bg-[#eceff3]" />
            ))}
          </div>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="relative block w-full overflow-visible"
            style={{ height: plotH }}
          >
            <defs>
              {series.map((s, k) => (
                <linearGradient key={s.name} id={`area-${k}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={s.color} stopOpacity="0.22" />
                  <stop offset="1" stopColor={s.color} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>
            {series.map((s, k) => {
              const line = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
              return (
                <g key={s.name}>
                  <polygon points={`0,${H} ${line} ${W},${H}`} fill={`url(#area-${k})`} />
                  <polyline
                    points={line}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              );
            })}
            {hover !== null && (
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1="0"
                y2={H}
                stroke="#9aa5b1"
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>
          {hover !== null &&
            series.map((s) => (
              <span
                key={s.name}
                className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
                style={{
                  left: `${(x(hover) / W) * 100}%`,
                  top: (y(s.values[hover] ?? 0) / H) * plotH,
                  background: s.color,
                }}
              />
            ))}
          {/* Hover strips, one per day */}
          <div className="absolute inset-x-0 top-0 flex" style={{ height: plotH }}>
            {labels.map((l, i) => (
              <span
                key={l + i}
                className="h-full flex-1"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onTouchStart={() => setHover(i)}
              />
            ))}
          </div>
          {hover !== null && (
            <div
              className="pointer-events-none absolute top-2 z-10 min-w-[150px] -translate-x-1/2 rounded-[12px] bg-[#0f1d16] px-3 py-2.5 text-[12.5px] text-white shadow-lg"
              style={{ left: `clamp(80px, ${(x(hover) / W) * 100}%, calc(100% - 80px))` }}
            >
              <p className="mb-1 font-bold">{labels[hover]}</p>
              {series.map((s) => (
                <p key={s.name} className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-1.5 text-white/85">
                    <span className="size-2 rounded-full" style={{ background: s.color }} />
                    {s.name}
                  </span>
                  <span className="font-bold tabular-nums">{format(s.values[hover] ?? 0)}</span>
                </p>
              ))}
            </div>
          )}
          <div className="mt-2 flex text-[11.5px] text-muted">
            {labels.map((l, i) => (
              <span key={l + i} className="min-w-0 flex-1 text-center whitespace-nowrap">
                {i % step === 0 ? l : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            {series.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((l, i) => (
            <tr key={l + i}>
              <th scope="row">{l}</th>
              {series.map((s) => (
                <td key={s.name}>{format(s.values[i] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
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
                  'inline-flex min-h-10 items-center gap-2 rounded-[10px] px-3.5 text-[14px] font-semibold whitespace-nowrap transition-colors',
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
