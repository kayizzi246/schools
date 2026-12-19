'use client';

import Link from 'next/link';
import { Lock, Rocket } from 'lucide-react';
import { PLAN_NAMES, planFor, schoolPlan, type ListingPlanCode, type SchoolPlanFeatures } from '@edu/shared';
import { cn } from '@/lib/utils';
import type { Kind } from './types';

type Feature = Exclude<keyof SchoolPlanFeatures, 'photos'>;

/**
 * Stands in for a feature the plan does not include: what it is, which plan has it, and an Upgrade button that opens
 * the payment for that plan straight away (?buy=CODE). `compact` is one row, for a single field.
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
  const name = kind === 'school' ? PLAN_NAMES[to] : to === 'FEATURED' ? 'Featured' : PLAN_NAMES[to];
  return (
    <div
      data-testid="upgrade-card"
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-3 rounded-[12px] bg-[#fdf0df] px-4 text-ink',
        compact ? 'py-3' : 'py-4 sm:px-4',
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'grid shrink-0 place-items-center rounded-[12px] bg-white text-[#8a4b00]',
          compact ? 'size-9' : 'size-11',
        )}
      >
        <Lock className={compact ? 'size-4' : 'size-5'} />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-[14.5px] font-semibold">{title}</p>
        <p className="mt-0.5 text-[13.5px] leading-snug text-[#6b4a1e]">{children}</p>
      </div>
      <Link
        href={`/dashboard/${kind}/plans?buy=${to}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-orange px-4 text-[14px] font-bold text-on-orange transition-colors hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none max-sm:w-full max-sm:justify-center"
      >
        <Rocket className="size-4" aria-hidden /> Upgrade to {name}
      </Link>
    </div>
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
