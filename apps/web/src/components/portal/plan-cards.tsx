'use client';

import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  Check,
  Clock,
  FileText,
  Images,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  PlayCircle,
  RefreshCw,
  Rocket,
  ScrollText,
  Sparkles,
  Trophy,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  PLAN_NAMES,
  SCHOOL_PLAN_FEATURES,
  SCHOOL_PLAN_ROWS,
  type ListingPlanCode,
  type SchoolPlanFeatures,
} from '@edu/shared';
import { FillBar, RollNumber } from '@/components/dashboard/animated';
import { Button } from '@/components/ui/button';
import { date, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Kind } from './types';

export interface Plan {
  code: ListingPlanCode;
  name: string;
  priceUGX: number;
  periodDays: number;
  features: string[];
}

const ORDER: ListingPlanCode[] = ['FREE', 'STANDARD', 'FEATURED'];
const ICON: Record<keyof SchoolPlanFeatures, LucideIcon> = {
  contact: Phone,
  fees: Wallet,
  facilities: Building2,
  subjects: BookOpen,
  results: Trophy,
  chat: MessageCircle,
  applications: ScrollText,
  photos: Images,
  video: PlayCircle,
  flier: FileText,
  map: MapPin,
};
const LOOK: Record<ListingPlanCode, { icon: LucideIcon; line: string }> = {
  FREE: { icon: BadgeCheck, line: 'Be found by parents' },
  STANDARD: { icon: Rocket, line: 'Make it easy to choose you' },
  FEATURED: { icon: Sparkles, line: 'Stand at the top of the search' },
};

/** What a plan adds to the one below it. */
function added(code: ListingPlanCode) {
  const below = ORDER[ORDER.indexOf(code) - 1];
  const mine = SCHOOL_PLAN_FEATURES[code];
  return SCHOOL_PLAN_ROWS.filter((r) =>
    below ? mine[r.key] !== SCHOOL_PLAN_FEATURES[below][r.key] : mine[r.key],
  ).map((r) => ({ icon: ICON[r.key], text: r.key === 'photos' ? `${mine.photos} photos` : r.label }));
}

/** The running term: days left as a bar that empties. Paid plans only. */
export function TermCard({
  name,
  endsAt,
  periodDays,
  onRenew,
  disabled,
}: {
  name: string;
  endsAt: string;
  periodDays: number;
  onRenew: () => void;
  disabled?: boolean;
}) {
  const left = Math.max(0, Math.ceil((new Date(endsAt).getTime() - Date.now()) / 864e5));
  const soon = left <= 14;
  return (
    <section
      aria-label="Your plan now"
      className="dash-card mb-5 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-[18px] p-4 md:p-5"
    >
      <span
        className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-navy text-white"
        aria-hidden
      >
        <Clock className="size-6" />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-[14px] font-semibold text-ink">
          <span className="text-[20px] font-bold tabular-nums">
            <RollNumber value={left} />
          </span>{' '}
          {left === 1 ? 'day' : 'days'} left on {name}
        </p>
        <div className="mt-2">
          <FillBar
            value={(left / periodDays) * 100}
            track="bg-[#e1e7ed] dark-track"
            className={
              soon
                ? 'bg-[linear-gradient(90deg,#e2711d,#f39c32)]'
                : 'bg-[linear-gradient(90deg,#14532d,#22a559)]'
            }
          />
        </div>
        <p className="mt-1.5 text-[12.5px] text-muted">
          Ends on {date(endsAt)}. A renewal starts after that day, so you lose nothing by paying early.
        </p>
      </div>
      <Button
        variant={soon ? 'primary' : 'outline'}
        onClick={onRenew}
        disabled={disabled}
        className="max-sm:w-full"
      >
        <RefreshCw className="size-4" aria-hidden /> Renew {name}
      </Button>
    </section>
  );
}

/**
 * The three plans (owner, 2026-12-15: "advanced designs"): each card shows only what it adds to the plan below it.
 * Premium is the dark one, with a light running round its edge.
 */
export function PlanCards({
  kind,
  plans,
  current,
  busy,
  disabled,
  onBuy,
}: {
  kind: Kind;
  plans: Plan[];
  current: string;
  busy: string | null;
  disabled: boolean;
  onBuy: (code: string) => void;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-3">
      {plans.map((p, i) => {
        const top = p.code === 'FEATURED';
        const isCurrent = p.code === current;
        const look = LOOK[p.code];
        const below = ORDER[ORDER.indexOf(p.code) - 1];
        const rows: { icon: LucideIcon; text: string }[] =
          kind === 'school'
            ? [
                ...(top ? [{ icon: Sparkles, text: 'Featured placement in matching searches' }] : []),
                ...added(p.code),
              ]
            : p.features.map((text) => ({ icon: Check, text }));
        const faint = top ? 'text-white/85' : 'text-muted';
        return (
          <motion.section
            key={p.code}
            aria-labelledby={`plan-${p.code}`}
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.09, duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
            className={cn(
              'relative isolate flex overflow-hidden rounded-[24px] p-[2px]',
              top ? 'bg-[#1c5a37]' : isCurrent ? 'bg-navy' : 'dark-track bg-[#e1e7ed]',
            )}
          >
            {top && (
              <span
                aria-hidden
                className="absolute top-1/2 left-1/2 -z-10 -mt-[600px] -ml-[600px] size-[1200px] animate-spin bg-[conic-gradient(from_0deg,transparent_0%,transparent_60%,#f39c32_85%,#ffe3a3_94%,transparent_100%)] [animation-duration:6s] motion-reduce:animate-none"
              />
            )}
            <div
              className={cn(
                'flex w-full flex-col rounded-[22px] p-5 md:p-6',
                top ? 'on-green bg-hero text-white' : 'bg-white text-ink',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  aria-hidden
                  className={cn(
                    'relative grid size-12 place-items-center overflow-hidden rounded-[14px]',
                    top
                      ? 'plan-shine bg-orange text-on-orange'
                      : p.code === 'STANDARD'
                        ? 'bg-navy text-white'
                        : 'bg-[#e6f4ea] text-[#14532d]',
                  )}
                >
                  <look.icon className="size-6" />
                </span>
                {isCurrent && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-bold text-[#14532d]',
                      top ? 'bg-[#ffffff]' : 'bg-[#dff3e6]',
                    )}
                  >
                    <Check className="size-3.5" strokeWidth={3} aria-hidden /> Your plan
                  </span>
                )}
              </div>
              <h2
                id={`plan-${p.code}`}
                className={cn('mt-4 text-[18px] font-bold', top ? 'text-white' : 'text-ink')}
              >
                {p.name}
              </h2>
              <p className={cn('text-[13px]', faint)}>{look.line}</p>
              <p className="mt-4 text-[28px] leading-none font-bold tracking-[-0.02em] tabular-nums">
                {p.priceUGX ? ugx(p.priceUGX) : 'Free'}
              </p>
              <p className={cn('mt-1.5 text-[12.5px] tabular-nums', faint)}>
                {p.priceUGX
                  ? `per term, about ${ugx(Math.round(p.priceUGX / p.periodDays))} a day`
                  : 'for as long as you like'}
              </p>

              <p className="mt-5 text-[13px] font-semibold">
                {kind === 'school' && below ? `Everything in ${PLAN_NAMES[below]}, plus` : 'You get'}
              </p>
              <ul className="mt-2.5 mb-6 grid gap-2">
                {rows.map((r) => (
                  <li key={r.text} className="flex items-center gap-2.5 text-[13.5px]">
                    <span
                      aria-hidden
                      className={cn(
                        'grid size-7 shrink-0 place-items-center rounded-[9px]',
                        top ? 'bg-white/[0.12] text-[#ffc46e]' : 'bg-[#e6f4ea] text-[#14532d]',
                      )}
                    >
                      <r.icon className="size-4" />
                    </span>
                    {r.text}
                  </li>
                ))}
              </ul>

              {p.priceUGX > 0 ? (
                <Button
                  className="group mt-auto w-full"
                  variant={top ? 'primary' : 'navy'}
                  disabled={disabled || Boolean(busy)}
                  onClick={() => onBuy(p.code)}
                >
                  {busy === p.code ? (
                    'Opening payment…'
                  ) : (
                    <>
                      {isCurrent ? 'Renew for another term' : `Choose ${p.name}`}
                      <ArrowRight
                        className="size-4 transition-transform group-hover:translate-x-1"
                        aria-hidden
                      />
                    </>
                  )}
                </Button>
              ) : (
                <p className="mt-auto flex min-h-11 items-center text-[13px] text-muted">
                  {isCurrent ? 'This is your plan now.' : 'You go back to this when a paid term ends.'}
                </p>
              )}
            </div>
          </motion.section>
        );
      })}
    </div>
  );
}

/** Every feature side by side; the school's own plan is the green column. */
export function PlanTable({ current }: { current: string }) {
  const cell = (on: boolean) => cn('px-3 py-2.5 text-center', on && 'plan-col');
  const rows: { label: string; icon: LucideIcon; has: (boolean | number)[] }[] = [
    ...SCHOOL_PLAN_ROWS.map((r) => ({
      label: r.label,
      icon: ICON[r.key],
      has: ORDER.map((c) => SCHOOL_PLAN_FEATURES[c][r.key]),
    })),
    { label: 'Featured placement', icon: Sparkles, has: [false, false, true] },
  ];
  return (
    <div
      tabIndex={0}
      role="group"
      aria-label="Plans side by side, scrolls sideways"
      className="overflow-x-auto"
    >
      <table className="w-full min-w-[440px] text-[13.5px] text-ink">
        <caption className="sr-only">What each plan shows on your school page</caption>
        <thead>
          <tr>
            <th scope="col" className="px-3 py-3 text-left font-semibold">
              On your school page
            </th>
            {ORDER.map((c) => (
              <th key={c} scope="col" className={cn(cell(c === current), 'rounded-t-[12px] font-bold')}>
                {PLAN_NAMES[c]}
                {c === current && <span className="sr-only"> (your plan)</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="plan-row">
              <th scope="row" className="rounded-l-[10px] px-3 py-2.5 text-left font-medium">
                <span className="inline-flex items-center gap-2.5">
                  <r.icon className="size-4 shrink-0 text-muted" aria-hidden /> {r.label}
                </span>
              </th>
              {r.has.map((v, i) => (
                <td key={ORDER[i]} className={cell(ORDER[i] === current)}>
                  {typeof v === 'number' ? (
                    <span className="font-bold tabular-nums">{v}</span>
                  ) : v ? (
                    <span className="inline-grid size-6 place-items-center rounded-full bg-[#15803d] text-white">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      <span className="sr-only">Yes</span>
                    </span>
                  ) : (
                    <span className="inline-grid size-6 place-items-center text-muted">
                      <Minus className="size-4" aria-hidden />
                      <span className="sr-only">No</span>
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
