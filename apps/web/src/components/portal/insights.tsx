'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, ChevronRight, Eye, Heart, Inbox, type LucideIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { FillBar, RollNumber } from '@/components/dashboard/animated';
import { MetricArea } from '@/components/dashboard/charts';
import { label } from '@/lib/format';
import { cn } from '@/lib/utils';
import { STEPS } from './lead-card';
import type { Overview } from './types';

type Day = Overview['series'][number];
type Metric = 'views' | 'enquiries' | 'shortlists';

const METRICS: {
  key: Metric;
  name: string;
  one: string;
  many: string;
  icon: LucideIcon;
  color: string;
}[] = [
  { key: 'views', name: 'Page views', one: 'page view', many: 'page views', icon: Eye, color: '#3d5ef0' },
  { key: 'enquiries', name: 'Leads', one: 'lead', many: 'leads', icon: Inbox, color: '#e0364c' },
  { key: 'shortlists', name: 'Saved', one: 'save', many: 'saves', icon: Heart, color: '#e8811a' },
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
  // Only compare when the days before are there too (the page has 30 days).
  const earlier = days.length >= range * 2 ? sum(days.slice(-range * 2, -range), metric) : null;
  const best = shown.reduce((a, d) => (d[metric] > a[metric] ? d : a), shown[0]!);
  const diff = earlier === null ? 0 : total - earlier;

  return (
    <section aria-labelledby="stat-title" className="dash-card rounded-[22px] p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="stat-title" className="text-[19px] font-bold text-ink md:text-[20px]">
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
                'min-h-9 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold tabular-nums transition-colors',
                range === r ? 'bg-navy text-white' : 'text-ink',
              )}
            >
              {r} days
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label="Number shown" className="mt-4 grid grid-cols-3 gap-2 md:gap-3">
        {METRICS.map((x) => {
          const on = x.key === metric;
          return (
            <button
              key={x.key}
              type="button"
              aria-pressed={on}
              onClick={() => setMetric(x.key)}
              className={cn('metric-tab cursor-pointer rounded-[16px] p-3 text-left md:p-4', on && 'is-on')}
              style={{ '--tone': x.color } as React.CSSProperties}
            >
              <span className="flex items-center gap-2 text-[12.5px] font-semibold text-ink md:text-[13.5px]">
                <x.icon className="metric-icon size-[18px] shrink-0 max-sm:hidden" aria-hidden />
                <span className="truncate">{x.name}</span>
              </span>
              <span className="mt-1.5 block text-[22px] leading-none font-bold text-ink tabular-nums md:text-[26px]">
                <RollNumber value={sum(shown, x.key)} />
              </span>
            </button>
          );
        })}
      </div>

      <p
        aria-live="polite"
        className="mt-4 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-muted"
      >
        {total === 0 ? (
          `No ${m.many} in these ${range} days.`
        ) : (
          <>
            <span>
              Best day:{' '}
              <strong className="font-semibold text-ink">
                {fmt(best.date, { weekday: 'long', day: 'numeric', month: 'short' })}
              </strong>
              , {count(best[metric], m.one, m.many)}
            </span>
            {earlier !== null && diff !== 0 && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 font-semibold',
                  diff > 0 ? 'text-ok' : 'text-warn',
                )}
              >
                {diff > 0 ? (
                  <ArrowUpRight className="size-4" aria-hidden />
                ) : (
                  <ArrowDownRight className="size-4" aria-hidden />
                )}
                {Math.abs(diff).toLocaleString()} {diff > 0 ? 'more' : 'fewer'} than the {range} days before
              </span>
            )}
          </>
        )}
      </p>
      <div className="mt-3">
        <MetricArea
          key={`${metric}-${range}`}
          name={m.name}
          color={m.color}
          label={`${m.name} per day, last ${range} days`}
          data={shown.map((d) => ({
            label: fmt(d.date, { day: 'numeric', month: 'short' }),
            value: d[metric],
          }))}
        />
      </div>
    </section>
  );
}

const STEP_BAR: Record<string, string> = {
  NEW: 'bg-[#f59331]',
  REPLIED: 'bg-[#4c6ef5]',
  VISIT_BOOKED: 'bg-[#ef4459]',
  ADMITTED: 'bg-[#22a559]',
};

/** Where all leads stand on the way to admission. Each row opens that list. */
export function LeadJourney({ pipeline, base }: { pipeline: Record<string, number>; base: string }) {
  const total = Object.values(pipeline).reduce((a, n) => a + n, 0);
  return (
    <section aria-labelledby="journey-title" className="dash-card rounded-[22px] p-4 md:p-5">
      <h2 id="journey-title" className="px-1 text-[17px] font-bold text-ink">
        From message to admission
      </h2>
      <ul className="mt-3 space-y-0.5">
        {STEPS.map((s) => (
          <li key={s}>
            <Link
              href={`${base}/enquiries?status=${s}`}
              className="group block rounded-[12px] px-1 py-2.5 hover:bg-[#f2f4f7]"
            >
              <span className="flex items-center justify-between gap-3 text-[14px]">
                <span className="font-medium text-ink">{label(s)}</span>
                <span className="inline-flex items-center gap-1 font-bold text-ink tabular-nums">
                  {(pipeline[s] ?? 0).toLocaleString()}
                  <ChevronRight
                    className="size-4 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                    aria-hidden
                  />
                </span>
              </span>
              <span className="mt-2 block">
                <FillBar
                  value={total ? ((pipeline[s] ?? 0) / total) * 100 : 0}
                  className={STEP_BAR[s]!}
                  track="bg-[#e3e8ee] dark-track"
                />
              </span>
            </Link>
          </li>
        ))}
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
    <section aria-labelledby="daily-title" className="dash-card rounded-[22px] p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id="daily-title" className="text-[19px] font-bold text-ink md:text-[20px]">
          Day by day
        </h2>
        <p aria-hidden className="flex items-center gap-1.5 text-[12.5px] text-muted">
          Fewer visitors
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} data-level={l} className="day-cell size-4 rounded-[5px]" />
          ))}
          More
        </p>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)] lg:gap-8">
        <div className="min-w-0">
          <div
            aria-hidden
            className="grid grid-cols-7 gap-1.5 pb-2 text-center text-[12px] font-semibold text-muted md:gap-2"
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
                  className="day-cell relative flex h-12 w-full cursor-pointer flex-col items-center justify-center rounded-[10px] md:h-16 md:rounded-[14px]"
                >
                  <span className="text-[13px] leading-none font-bold tabular-nums md:text-[15px]">
                    {fmt(d.date, { day: 'numeric' })}
                  </span>
                  <span className="sr-only">
                    {` ${fmt(d.date, { month: 'long' })}, ${fmt(d.date, { weekday: 'long' })}: ${count(d.views, 'page view', 'page views')}, ${count(d.enquiries, 'lead', 'leads')}`}
                  </span>
                  {(i === 0 || d.date.endsWith('-01')) && (
                    <span aria-hidden className="mt-1 text-[11px] leading-none font-medium">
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
          <p aria-hidden className="mt-3 flex items-center gap-2 text-[12.5px] text-muted">
            <span className="size-2.5 rounded-full bg-orange" /> A {writer} wrote to you that day
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <div aria-live="polite">
            <p className="text-[15px] font-bold text-ink">
              {fmt(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              {METRICS.map((m) => (
                <div key={m.key} className="flex flex-col-reverse justify-end gap-1.5">
                  <dt className="text-[12.5px] text-muted">{m.name}</dt>
                  <dd className="text-[26px] leading-none font-bold text-ink tabular-nums">
                    {day[m.key].toLocaleString()}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[13px] text-muted">
              Your usual day has {usual < 10 ? Math.round(usual * 10) / 10 : Math.round(usual)} page views.
            </p>
          </div>
          <div>
            <p className="text-[15px] font-bold text-ink">
              {top.avg > 0 ? `${top.name} is your busiest day` : 'No visitors in these 30 days yet'}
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
                  <span aria-hidden className="text-[12px] text-muted">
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
