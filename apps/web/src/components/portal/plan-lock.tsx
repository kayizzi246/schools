'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { Check, Crown, Rocket } from 'lucide-react';
import {
  PLAN_NAMES,
  SCHOOL_PLAN_ROWS,
  planFor,
  schoolPlan,
  type ListingPlanCode,
  type SchoolPlanFeatures,
} from '@edu/shared';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { SalesContext } from './sales';
import type { Kind } from './types';

type Feature = Exclude<keyof SchoolPlanFeatures, 'photos'>;

/** What the plan adds to the one below it, in its own words ("Live chat (WhatsApp)"). Schools only. */
function perks(to: ListingPlanCode) {
  const mine = schoolPlan(to);
  const below = schoolPlan(to === 'FEATURED' ? 'STANDARD' : 'FREE');
  return SCHOOL_PLAN_ROWS.filter((r) => mine[r.key] !== below[r.key]).map((r) =>
    r.key === 'photos' ? `${mine.photos} photos` : r.label,
  );
}

/**
 * Stands in for a feature the plan does not include (owner, 2026-12-28: "when they need to upgrade, show it well"): on
 * the green of the hero, what it is, what else comes with that plan, the price, and one button that opens the payment
 * for it straight away (?buy=CODE). `compact` is one row, for a single field.
 */
export function UpgradeCard({
  kind = 'school',
  to,
  title,
  children,
  compact,
  className,
}: {
  kind?: Kind;
  to: ListingPlanCode;
  title: string;
  /** One sentence: what the school gets. */
  children: React.ReactNode;
  compact?: boolean;
  className?: string;
}) {
  const price = useContext(SalesContext)?.plans?.find((p) => p.code === to)?.priceUGX;
  const list = compact || kind !== 'school' ? [] : perks(to).slice(0, 5);
  return (
    <section
      data-testid="upgrade-card"
      aria-label={title}
      className={cn(
        'on-green relative isolate overflow-hidden bg-hero text-white',
        compact ? 'rounded-[14px] px-4 py-3.5' : 'rounded-[20px] p-5 md:p-6',
        className,
      )}
    >
      {!compact && <span aria-hidden className="upgrade-glow" />}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <span
          aria-hidden
          className={cn(
            'dash-cta grid shrink-0 place-items-center',
            compact ? 'size-10 rounded-[12px]' : 'size-14 rounded-[18px]',
          )}
        >
          <Crown className={compact ? 'size-5' : 'size-7'} strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <p
            className={cn(
              'leading-tight font-[800] tracking-[-0.01em] text-white',
              compact ? 'text-[16px]' : 'text-[20px] md:text-[23px]',
            )}
          >
            {title}
          </p>
          <p className={cn('mt-1 leading-snug text-white/85', compact ? 'text-[14px]' : 'text-[15.5px]')}>
            {children}
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-1.5 max-sm:w-full">
          <Link
            href={`/dashboard/${kind}/plans?buy=${to}`}
            className={cn(
              'dash-cta inline-flex items-center justify-center gap-2 rounded-full font-bold focus-visible:ring-4 focus-visible:ring-white/50 focus-visible:outline-none',
              compact ? 'min-h-11 px-4 text-[14.5px]' : 'min-h-12 px-6 text-[16px]',
            )}
          >
            <Rocket className="size-[18px]" aria-hidden /> Get {PLAN_NAMES[to]}
          </Link>
          {price ? (
            <span className="text-center text-[13.5px] font-semibold text-white/85 tabular-nums">
              {ugx(price)} a term
            </span>
          ) : null}
        </div>
      </div>
      {list.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2" aria-label={`${PLAN_NAMES[to]} adds`}>
          {list.map((x) => (
            <li
              key={x}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-[14px] font-semibold text-white ring-1 ring-white/15"
            >
              <Check className="size-4 text-[#ffc46e]" strokeWidth={3} aria-hidden /> {x}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * A school feature that comes with a plan (owner, 2026-12-15: "hide features, upgrade button everywhere"): the feature
 * when the plan has it, otherwise only the upgrade card. What the school saved before stays saved.
 */
export function PlanGate({
  plan,
  feature,
  title,
  text,
  compact,
  className,
  children,
}: {
  plan: ListingPlanCode;
  feature: Feature;
  title: string;
  text: React.ReactNode;
  compact?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  if (schoolPlan(plan)[feature]) return <>{children}</>;
  return (
    <UpgradeCard to={planFor(feature)} title={title} compact={compact} className={className}>
      {text}
    </UpgradeCard>
  );
}
