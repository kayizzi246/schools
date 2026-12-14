import Link from 'next/link';
import { Lock } from 'lucide-react';
import { PLAN_NAMES, planFor, schoolPlan, type ListingPlanCode, type SchoolPlanFeatures } from '@edu/shared';
import { cn } from '@/lib/utils';

type Feature = Exclude<keyof SchoolPlanFeatures, 'photos'>;

/**
 * A short note on a school dashboard section that the school's plan does not show to parents (owner's subscription
 * model, 2026-12-14). Schools can still fill the section in; it appears on their page when they upgrade.
 * Renders nothing when the plan includes the feature.
 */
export function PlanLock({
  plan,
  feature,
  children,
  className,
}: {
  plan: ListingPlanCode;
  feature: Feature;
  /** One sentence: what parents don't see yet, or what the school cannot do yet. */
  children: React.ReactNode;
  className?: string;
}) {
  if (schoolPlan(plan)[feature]) return null;
  const need = PLAN_NAMES[planFor(feature)];
  return (
    <div
      className={cn(
        'mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] border border-[#f1d3a8] bg-[#fdf0df] px-3.5 py-2.5 text-[14px] text-[#8a4b00]',
        className,
      )}
    >
      <Lock className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">
        <strong>
          {need} plan{need === 'Standard' ? ' and up' : ''}.
        </strong>{' '}
        {children} You are on {PLAN_NAMES[plan]}.
      </p>
      <Link
        href="/dashboard/school/plans"
        className="inline-flex min-h-9 items-center rounded-[9px] bg-orange px-3 text-[13.5px] font-bold text-on-orange hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
      >
        Upgrade
      </Link>
    </div>
  );
}
