'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  ChevronRight,
  Eye,
  GraduationCap,
  Heart,
  Inbox,
  Phone,
  MessageCircleReply,
  type LucideIcon,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { MetricArea } from '@/components/dashboard/charts';
import { label } from '@/lib/format';
import { cn } from '@/lib/utils';
import { STEPS } from './lead-card';
import type { Overview } from './types';

type Day = Overview['series'][number];
type Metric = 'views' | 'clicks' | 'enquiries' | 'shortlists';

const METRICS: {
  key: Metric;
  name: string;
  one: string;
  many: string;
  icon: LucideIcon;
  color: string;
}[] = [
  { key: 'views', name: 'Page views', one: 'page view', many: 'page views', icon: Eye, color: '#1f7a4a' },
  {
    key: 'clicks',
    name: 'Calls & WhatsApp',
    one: 'tap on Call or WhatsApp',
    many: 'taps on Call or WhatsApp',
    icon: Phone,
    color: '#2563eb',
  },
  { key: 'enquiries', name: 'Messages', one: 'message', many: 'messages', icon: Inbox, color: '#d97b0b' },
  { key: 'shortlists', name: 'Saved', one: 'save', many: 'saves', icon: Heart, color: '#0f766e' },
];
const RANGES = [7, 14, 30];

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
const sum = (days: Day[], k: Metric) => days.reduce((a, d) => a + d[k], 0);
const count = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
/** Monday = 0. */
const weekday = (iso: string) => (new Date(iso).getUTCDay() + 6) % 7;

/** One number at a time, with its own scale: choose what to see and for how many days. */
export function ActivityCard({ days }: { days: Day[] }) {
  const [metric, setMetric] = useState<Metric>('views');
  const [range, setRange] = useState(30);
  const m = METRICS.find((x) => x.key === metric)!;
  const shown = days.slice(-range);
  const total = sum(shown, metric);
  const best = shown.reduce((a, d) => (d[metric] > a[metric] ? d : a), shown[0]!);
  // The page has 30 days, so 7 and 14 days can be laid over the ones before.
  const earlier = days.length >= range * 2 ? days.slice(-range * 2, -range) : null;
  const daily = total / shown.length;
  const facts: [string, string][] = [
    ['Total', total.toLocaleString()],
    ['A day', daily >= 10 ? Math.round(daily).toLocaleString() : daily.toFixed(1)],
    ['Best day', `${best[metric].toLocaleString()} · ${fmt(best.date, { day: 'numeric', month: 'short' })}`],
  ];

  return (
    <section aria-labelledby="stat-title" className="dash-card p-3 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="stat-title" className="text-[18px] text-ink md:text-[20px]">
          Activity
        </h2>
        <div role="group" aria-label="Days shown" className="dark-track flex rounded-full bg-[#e9edf2] p-1">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className={cn(
                'min-h-9 cursor-pointer rounded-full px-3.5 max-sm:min-h-11 text-[14px] font-semibold tabular-nums transition-colors',
                range === r ? 'bg-navy text-white' : 'text-ink',
              )}
            >
              {r} days
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label="Number shown" className="mt-4 flex flex-wrap gap-2">
        {METRICS.map((x) => {
          const on = x.key === metric;
          return (
            <button
              key={x.key}
              type="button"
              aria-pressed={on}
              onClick={() => setMetric(x.key)}
              className={cn(
                'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[14.5px] font-medium text-ink ring-1 transition-colors',
                on ? 'dash-tint ring-[#2a7a4f]' : 'ring-[var(--dash-edge)] hover:bg-[var(--dash-soft)]',
              )}
            >
              <span className="size-2.5 rounded-full" style={{ background: x.color }} aria-hidden />
              {x.name}
            </button>
          );
        })}
      </div>

      {total === 0 && (
        <p aria-live="polite" className="mt-3 text-[14.5px] text-muted">
          No {m.many} yet.
        </p>
      )}
      {total > 0 && (
        <dl className="mt-4 grid grid-cols-[1fr_1fr_1.35fr] gap-2 sm:gap-2.5">
          {facts.map(([name, value]) => (
            <div
              key={name}
              className="min-w-0 rounded-[12px] bg-[var(--panel)] px-2.5 py-2.5 sm:px-3.5 ring-1 ring-[var(--dash-edge)]"
            >
              <dt className="text-[13px] text-muted">{name}</dt>
              <dd className="mt-0.5 text-[15px] leading-tight font-extrabold whitespace-nowrap text-ink tabular-nums sm:text-[17px] md:text-[20px]">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-3">
        <MetricArea
          key={`${metric}-${range}`}
          name={m.name}
          color={m.color}
          label={`${m.name} per day, last ${range} days`}
          data={shown.map((d, i) => ({
            label: fmt(d.date, { day: 'numeric', month: 'short' }),
            value: d[metric],
            ...(earlier && { before: earlier[i]![metric] }),
          }))}
        />
        {earlier && (
          <p className="mt-1 flex items-center justify-end gap-2 text-[13.5px] text-muted">
            <span aria-hidden className="w-6 border-t-2 border-dashed border-[#8a93a8]" /> The {range} days
            before
          </p>
        )}
      </div>
    </section>
  );
}

const STAGE: Record<string, { icon: LucideIcon; bar: string; tile: string }> = {
  NEW: { icon: Inbox, bar: 'bg-[#3b66f0]', tile: 'bg-[#dfe8ff] text-[#2447a8]' },
  REPLIED: { icon: MessageCircleReply, bar: 'bg-[#e5484d]', tile: 'bg-[#ffdfe2] text-[#a3202f]' },
  VISIT_BOOKED: { icon: CalendarCheck, bar: 'bg-[#e07b12]', tile: 'bg-[#ffead2] text-[#8a4300]' },
  ADMITTED: { icon: GraduationCap, bar: 'bg-[#1f9d57]', tile: 'bg-[#dcf5e5] text-[#17603a]' },
};

/**
 * Where the open messages stand on the way to admission: one bar in parts, then a row per step with its share. The
 * colours are those of the Messages page. Each row opens that list.
 */
export function LeadJourney({ pipeline, base }: { pipeline: Record<string, number>; base: string }) {
  const reduce = useReducedMotion();
  const total = STEPS.reduce((a, s) => a + (pipeline[s] ?? 0), 0);
  const share = (s: string) => (total ? ((pipeline[s] ?? 0) / total) * 100 : 0);
  return (
    <section aria-labelledby="journey-title" className="dash-card p-4 md:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="journey-title" className="text-[18px] text-ink md:text-[20px]">
          Message progress
        </h2>
        <span className="text-[14.5px] font-bold text-muted tabular-nums">{total.toLocaleString()} open</span>
      </div>
      <div
        aria-hidden
        className="dark-track mt-4 flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-[#e3e8ee]"
      >
        {STEPS.map((s, i) => (
          <motion.span
            key={s}
            className={cn('block h-full', STAGE[s]!.bar)}
            initial={reduce ? false : { width: 0 }}
            animate={{ width: `${share(s)}%` }}
            transition={{ duration: 0.8, delay: i * 0.12, ease: [0.2, 0.8, 0.2, 1] }}
          />
        ))}
      </div>
      <ul className="mt-3">
        {STEPS.map((s) => {
          const { icon: Icon, tile } = STAGE[s]!;
          return (
            <li key={s}>
              <Link
                href={`${base}/enquiries?status=${s}`}
                className="dash-row group -mx-2 flex min-h-13 items-center gap-3 rounded-[12px] px-2 py-1.5"
              >
                <span
                  aria-hidden
                  className={cn('grid size-9 shrink-0 place-items-center rounded-[11px]', tile)}
                >
                  <Icon className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1 text-[15.5px] font-semibold text-ink">{label(s)}</span>
                <span className="text-[14px] text-muted tabular-nums">{Math.round(share(s))}%</span>
                <span className="min-w-8 text-right text-[18px] font-extrabold text-ink tabular-nums">
                  {(pipeline[s] ?? 0).toLocaleString()}
                </span>
                <ChevronRight
                  className="size-4 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** The last 30 days as a calendar: the greener, the more visitors. Tap a day for its numbers. */
export function DayCalendar({ days, writer }: { days: Day[]; writer: string }) {
  const reduce = useReducedMotion();
  const [at, setAt] = useState(days.length - 1);
  const day = days[at] ?? days[days.length - 1]!;
  const most = Math.max(1, ...days.map((d) => d.views));
  const usual = sum(days, 'views') / days.length;
  const level = (n: number) => (n === 0 ? 0 : Math.max(1, Math.ceil((n / most) * 4)));
  const perDay = WEEKDAYS.map((name, i) => {
    const same = days.filter((d) => weekday(d.date) === i);
    return { name, avg: same.length ? sum(same, 'views') / same.length : 0 };
  });
  const top = perDay.reduce((a, d) => (d.avg > a.avg ? d : a));

  return (
    <section aria-labelledby="daily-title" className="dash-card p-3 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <h2 id="daily-title" className="text-[18px] text-ink md:text-[20px]">
          Day by day
        </h2>
        <p aria-hidden className="flex items-center gap-1.5 text-[13.5px] text-muted">
          Fewer
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} data-level={l} className="day-cell size-4 rounded-[5px]" />
          ))}
          More
        </p>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)] lg:gap-4">
        <div className="min-w-0">
          <div
            aria-hidden
            className="grid grid-cols-7 gap-1.5 pb-2 text-center text-[13px] font-semibold text-muted md:gap-2"
          >
            {WEEKDAYS.map((w) => (
              <span key={w}>{w.slice(0, 3)}</span>
            ))}
          </div>
          <ul className="grid grid-cols-7 gap-1.5 md:gap-2" aria-label="Last 30 days">
            {days.map((d, i) => (
              <motion.li
                key={d.date}
                style={i === 0 ? { gridColumnStart: weekday(d.date) + 1 } : undefined}
                initial={reduce ? false : { opacity: 0, scale: 0.7 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.25, delay: i * 0.015 }}
              >
                <button
                  type="button"
                  aria-pressed={i === at}
                  data-level={level(d.views)}
                  onClick={() => setAt(i)}
                  className="day-cell relative flex h-12 w-full cursor-pointer flex-col items-center justify-center rounded-[10px] md:h-16 md:rounded-[12px]"
                >
                  <span className="text-[14px] leading-none font-bold tabular-nums md:text-[16px]">
                    {fmt(d.date, { day: 'numeric' })}
                  </span>
                  <span className="sr-only">
                    {` ${fmt(d.date, { month: 'long' })}, ${fmt(d.date, { weekday: 'long' })}: ${count(d.views, 'page view', 'page views')}, ${count(d.enquiries, 'message', 'messages')}`}
                  </span>
                  {(i === 0 || d.date.endsWith('-01')) && (
                    <span aria-hidden className="mt-1 text-[12px] leading-none font-medium">
                      {fmt(d.date, { month: 'short' })}
                    </span>
                  )}
                  {d.enquiries > 0 && (
                    <span className="absolute top-1 right-1 size-2.5 rounded-full bg-orange ring-2 ring-white" />
                  )}
                </button>
              </motion.li>
            ))}
          </ul>
          <p aria-hidden className="mt-3 flex items-center gap-2 text-[13.5px] text-muted">
            <span className="size-2.5 rounded-full bg-orange" /> A {writer} wrote to you that day
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div aria-live="polite">
            <p className="text-[16px] font-bold text-ink">
              {fmt(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              {METRICS.map((m) => (
                <div key={m.key} className="flex flex-col-reverse justify-end gap-1.5">
                  <dt className="text-[13.5px] text-muted">{m.name}</dt>
                  <dd className="text-[27px] leading-none font-bold text-ink tabular-nums">
                    {day[m.key].toLocaleString()}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[14px] text-muted">
              Usual day: {usual < 10 ? Math.round(usual * 10) / 10 : Math.round(usual)} views
            </p>
          </div>
          <div>
            <p className="text-[16px] font-bold text-ink">
              {top.avg > 0 ? `Busiest: ${top.name}` : 'No visitors yet'}
            </p>
            <ul className="mt-3 flex h-28 items-end gap-2" aria-label="Average page views per weekday">
              {perDay.map((d, i) => (
                <li key={d.name} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="sr-only">
                    {d.name}: {Math.round(d.avg * 10) / 10}
                  </span>
                  <motion.span
                    aria-hidden
                    className={cn(
                      'block w-full max-w-9 origin-bottom rounded-[8px]',
                      d === top && top.avg > 0 ? 'bg-[#f39c32]' : 'bg-[#8fd0a9]',
                    )}
                    style={{ height: `${Math.max(5, top.avg ? (d.avg / top.avg) * 78 : 5)}%` }}
                    initial={reduce ? false : { scaleY: 0 }}
                    whileInView={{ scaleY: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: 0.1 + i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                  <span aria-hidden className="text-[13px] text-muted">
                    {d.name.slice(0, 1)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
