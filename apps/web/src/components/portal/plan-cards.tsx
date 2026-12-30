'use client';

import {
  BarChart3,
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
  ScrollText,
  Sparkles,
  Trophy,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import {
  INSTITUTION_PHOTO_LIMIT,
  PLAN_NAMES,
  SCHOOL_PLAN_FEATURES,
  SCHOOL_PLAN_ROWS,
  type ListingPlanCode,
  type SchoolPlanFeatures,
} from '@edu/shared';
import { FillBar, RollNumber } from '@/components/dashboard/animated';
import {
  PLAN_ORDER as ORDER,
  PriceCard,
  priceButton,
  schoolPlanCopy,
  institutionPlanCopy,
} from '@/components/plans/price-card';
import { Button } from '@/components/ui/button';
import { date } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Kind } from './types';

export interface Plan {
  code: ListingPlanCode;
  name: string;
  priceUGX: number;
  periodDays: number;
  features: string[];
}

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

/** What a paid feature does, in the payment pop-up. Only what the school page really shows. */
const SCHOOL_TEXT: Partial<Record<keyof SchoolPlanFeatures, string>> = {
  subjects: 'Parents see the subjects and combinations you offer.',
  results: 'Your exam results on your school page.',
  chat: 'A button that opens a WhatsApp chat with you.',
  applications: 'Parents apply from your page. You answer in your dashboard.',
  photos: 'Show your classrooms, grounds and events.',
  video: 'Your YouTube, Facebook or Vimeo video on your page.',
  flier: 'Parents download it from your page.',
  map: 'Parents see where you are.',
};
const FEATURED_ITEM = {
  icon: Sparkles,
  title: 'Featured placement',
  text: 'Near the top of matching searches, labelled “Featured”.',
};

/** The green side of the payment pop-up for one plan: what it adds to the plan below it. */
export function planSide(kind: Kind, code: ListingPlanCode) {
  const below = ORDER[ORDER.indexOf(code) - 1] ?? 'FREE';
  const title = `${PLAN_NAMES[code]}: everything in ${PLAN_NAMES[below]}, plus`;
  if (kind === 'school') {
    const mine = SCHOOL_PLAN_FEATURES[code];
    const added = SCHOOL_PLAN_ROWS.filter((r) => mine[r.key] !== SCHOOL_PLAN_FEATURES[below][r.key]).map(
      (r) => ({
        icon: ICON[r.key],
        title: r.key === 'photos' ? `Up to ${mine.photos} photos` : r.label,
        text: SCHOOL_TEXT[r.key],
      }),
    );
    return {
      title,
      line: schoolPlanCopy(code).line,
      items: code === 'FEATURED' ? [FEATURED_ITEM, ...added] : added,
    };
  }
  const photos = {
    icon: Images,
    title: `Up to ${INSTITUTION_PHOTO_LIMIT[code]} photos`,
    text: 'Show your campus, halls and labs.',
  };
  return {
    title,
    line: institutionPlanCopy(code).line,
    items:
      code === 'FEATURED'
        ? [FEATURED_ITEM, photos]
        : [
            photos,
            {
              icon: BarChart3,
              title: 'Visitors and messages',
              text: 'See them day by day in your dashboard.',
            },
            { icon: Users, title: 'Logins for your team', text: 'Colleagues answer enquiries with you.' },
          ],
  };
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
      className="dash-card mb-4 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[12px] p-3 md:p-4"
    >
      <span
        className="grid size-12 shrink-0 place-items-center rounded-[12px] bg-navy text-white"
        aria-hidden
      >
        <Clock className="size-6" />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-[15px] font-semibold text-ink">
          <span className="text-[21px] font-bold tabular-nums">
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
        <p className="mt-1.5 text-[13.5px] text-muted">Ends {date(endsAt)}. Renew early: no days are lost.</p>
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
 * The plans as price cards (owner's reference, 2026-12-15). The highlighted one is the next step up from the school's
 * own plan; a Premium school sees its own plan highlighted.
 */
export function PlanCards({
  kind,
  plans,
  current,
  disabled,
  onBuy,
  freeHref,
}: {
  /** First page after a login: the free plan is a button too, to the dashboard. */
  freeHref?: string;
  kind: Kind;
  plans: Plan[];
  current: string;
  disabled: boolean;
  onBuy: (code: string) => void;
}) {
  const reduce = useReducedMotion();
  const at = plans.findIndex((p) => p.code === current);
  const main = plans[Math.min(at + 1, plans.length - 1)]?.code;
  return (
    <div className="grid items-stretch gap-3 lg:grid-cols-3">
      {plans.map((p, i) => {
        const isCurrent = p.code === current;
        const copy = kind === 'school' ? schoolPlanCopy(p.code) : institutionPlanCopy(p.code);
        return (
          <motion.div
            key={p.code}
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.09, duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <PriceCard
              id={p.code}
              as="h2"
              name={p.name}
              {...copy}
              priceUGX={p.priceUGX}
              periodDays={p.periodDays}
              main={p.code === main}
              badge={isCurrent ? 'Your plan' : undefined}
              action={
                p.priceUGX > 0 ? (
                  <button
                    type="button"
                    className={priceButton(p.code === main)}
                    disabled={disabled}
                    onClick={() => onBuy(p.code)}
                  >
                    {isCurrent ? 'Renew' : `Choose ${p.name}`}
                  </button>
                ) : freeHref && isCurrent ? (
                  <Link href={freeHref} className={priceButton(false)}>
                    Start free
                  </Link>
                ) : (
                  <p className="flex min-h-12 items-center text-[15px] text-muted">
                    {isCurrent ? 'Your plan now' : 'After a paid term ends'}
                  </p>
                )
              }
            />
          </motion.div>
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
      <table className="w-full min-w-[440px] text-[14.5px] text-ink">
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
