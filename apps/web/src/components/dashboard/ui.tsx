'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  ChevronRight,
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
 * Page header (dashboard redesign, 2026-12-14): a small breadcrumb, then the page title (and actions on the right).
 * On a section's home page a green greeting banner follows: "Good morning, Name", a short line and today's date.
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
    <div className="mb-6">
      <nav aria-label="Breadcrumb" className="text-[12.5px] font-medium text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href={root} className="hover:text-navy hover:underline">
              Dashboard
            </Link>
          </li>
          {root !== '/dashboard' && (
            <>
              <ChevronRight className="size-3.5 opacity-70" aria-hidden />
              <li>
                <Link href={root} className="hover:text-navy hover:underline">
                  {section.title}
                </Link>
              </li>
            </>
          )}
          {!home && (
            <>
              <ChevronRight className="size-3.5 opacity-70" aria-hidden />
              <li aria-current="page" className="font-semibold text-ink">
                {title}
              </li>
            </>
          )}
        </ol>
      </nav>
      <div className="mt-1.5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-tight text-ink md:text-[27px]">{title}</h1>
          {intro && <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-muted">{intro}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {home && greet && (
        <div className="on-green relative mt-5 overflow-hidden rounded-[18px] bg-hero px-5 py-6 text-white md:px-7 md:py-7">
          <svg
            aria-hidden
            viewBox="0 0 400 200"
            className="pointer-events-none absolute -right-10 -bottom-16 h-[260px] w-[520px] opacity-[0.18] max-sm:hidden"
          >
            <circle cx="300" cy="120" r="110" fill="none" stroke="#ffc46e" strokeWidth="2" />
            <circle cx="300" cy="120" r="70" fill="none" stroke="#fff" strokeWidth="2" />
            <circle cx="300" cy="120" r="30" fill="#ffc46e" />
          </svg>
          <p className="relative inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[12.5px] font-semibold text-white ring-1 ring-white/20">
            <CalendarDays className="size-3.5" aria-hidden /> {today}
          </p>
          <p className="relative mt-3 text-[24px] leading-tight font-[900] tracking-[-0.02em] md:text-[30px]">
            {greet}
            {first ? `, ${first}` : ''} <span aria-hidden>👋</span>
          </p>
          <p className="relative mt-1.5 max-w-xl text-[14.5px] text-white/90">
            Here is what is happening today. Have a good day at work.
          </p>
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

/** Colour of a number card's icon, by its icon (so the four cards in a row differ). */
const KPI_TONE = new Map<LucideIcon, string>([
  [MessageSquare, 'blue'],
  [Inbox, 'blue'],
  [Eye, 'violet'],
  [Search, 'violet'],
  [Star, 'orange'],
  [Heart, 'rose'],
  [Wallet, 'teal'],
  [Percent, 'teal'],
  [ClipboardCheck, 'orange'],
  [School, 'blue'],
  [GraduationCap, 'violet'],
  [BookOpen, 'rose'],
  [Users, 'blue'],
  [Gauge, 'violet'],
]);

export function Kpi({
  label,
  value,
  hint,
  href,
  icon,
  tone,
  trend,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  icon?: LucideIcon;
  /** Icon colour; picked from the icon when left out. */
  tone?: 'green' | 'blue' | 'violet' | 'orange' | 'rose' | 'teal';
  /** Numbers for a small trend line under the value (e.g. one per day). */
  trend?: number[];
}) {
  const Icon = icon ?? kpiIcon(label);
  const t = tone ?? KPI_TONE.get(Icon) ?? 'green';
  const cls =
    'dash-card group relative flex min-w-0 flex-col rounded-[16px] bg-white p-4 transition-[box-shadow,transform] md:p-5';
  const body = (
    <>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-[13px] leading-snug font-semibold text-muted md:text-[13.5px]">
          {label}
        </span>
        <span
          data-tone={t}
          className="kpi-icon grid size-9 shrink-0 place-items-center rounded-[10px] md:size-10"
        >
          <Icon className="size-[18px] md:size-5" aria-hidden />
        </span>
      </span>
      <span className="mt-2 flex items-end justify-between gap-3">
        <span className="block text-[24px] leading-none font-[800] tracking-[-0.02em] text-ink tabular-nums md:text-[30px]">
          {value}
        </span>
        {trend && trend.length > 1 && <Sparkline data={trend} tone={t} />}
      </span>
      {(hint || href) && (
        <span className="mt-2.5 flex items-center justify-between gap-2 text-[12.5px] text-muted">
          <span className="truncate">{hint}</span>
          {href && (
            <ArrowRight
              className="size-4 shrink-0 transition-[transform,color] group-hover:translate-x-0.5 group-hover:text-[#2a7a4f]"
              aria-hidden
            />
          )}
        </span>
      )}
    </>
  );
  return href ? (
    <Link href={href} className={cn(cls, 'hover:-translate-y-0.5')} data-kpi>
      {body}
    </Link>
  ) : (
    <div className={cls} data-kpi>
      {body}
    </div>
  );
}

const TONE_HEX: Record<string, string> = {
  green: '#2a7a4f',
  blue: '#2f5fc4',
  violet: '#6d3fd1',
  orange: '#e07b00',
  rose: '#c0265e',
  teal: '#0e7490',
};

/** A tiny trend line (no axes), drawn in the card's colour. Decorative: the number beside it carries the meaning. */
export function Sparkline({ data, tone = 'green' }: { data: number[]; tone?: string }) {
  const w = 84;
  const h = 30;
  const max = Math.max(1, ...data);
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 2 - (v / max) * (h - 4)] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const color = TONE_HEX[tone] ?? TONE_HEX.green;
  const id = `spark-${tone}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[30px] w-[84px] shrink-0 max-[420px]:hidden" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.25" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${line} ${w},${h}`} fill={`url(#${id})`} />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * A card (dashboard redesign, 2026-12-14): white, rounded, a hairline edge and a soft shadow. With a title it gets a
 * header row (icon, title and a short line under it on the left; links or filters on the right).
 */
export function Panel({
  title,
  subtitle,
  icon: Icon,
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
      <div className="dash-card overflow-hidden rounded-[16px] bg-card">
        {head && (
          <div className="dash-card-head flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 md:px-5 md:py-4">
            <div className="flex min-w-0 items-center gap-3">
              {Icon && (
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#e9f5ee] text-navy">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
              )}
              <div className="min-w-0">
                {title && <h2 className="text-[16px] leading-tight text-ink md:text-[17px]">{title}</h2>}
                {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
              </div>
            </div>
            {actions && <div className="dash-panel-actions flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
        <div className={cn('p-4 md:p-5', className)}>{children}</div>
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
