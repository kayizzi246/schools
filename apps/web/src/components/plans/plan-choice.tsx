'use client';

import { Building2, School } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { ListingPlanCode } from '@edu/shared';
import { cn } from '@/lib/utils';
import { PriceCard, institutionPlanCopy, priceButton, schoolPlanCopy } from './price-card';

const KINDS = [
  { key: 'school', name: 'School', role: 'SCHOOL_ADMIN', Icon: School },
  { key: 'institution', name: 'University or college', role: 'INSTITUTION_ADMIN', Icon: Building2 },
] as const;

/** The prices, for a school or for a university or college. The plan picked goes along through the sign-up. */
export function PlanChoice({
  plans,
}: {
  plans: { code: ListingPlanCode; name: string; priceUGX: number; periodDays?: number }[];
}) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>(KINDS[0]);
  return (
    <>
      <div
        role="group"
        aria-label="Prices for"
        className="mx-auto mt-5 flex w-fit max-w-full gap-1 rounded-full bg-[#e6eee9] p-1"
      >
        {KINDS.map((k) => (
          <button
            key={k.key}
            type="button"
            aria-pressed={k === kind}
            onClick={() => setKind(k)}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[15px] font-[700] transition-colors focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none sm:px-6 sm:text-[16px]',
              k === kind ? 'bg-navy text-white' : 'text-ink hover:bg-white/60',
            )}
          >
            <k.Icon className="size-[18px] shrink-0 max-[359px]:hidden" aria-hidden /> {k.name}
          </button>
        ))}
      </div>
      <div className="mx-auto mt-5 grid max-w-5xl gap-3 lg:grid-cols-3">
        {plans.map((p) => {
          const main = p.code === 'STANDARD';
          return (
            <PriceCard
              key={p.code}
              id={p.code}
              name={p.name}
              {...(kind.key === 'school' ? schoolPlanCopy(p.code) : institutionPlanCopy(p.code))}
              priceUGX={p.priceUGX}
              periodDays={p.periodDays}
              main={main}
              badge={main ? 'Recommended' : undefined}
              action={
                <Link
                  href={`/register?type=${kind.role}${p.priceUGX ? `&plan=${p.code}` : ''}`}
                  className={priceButton(main)}
                >
                  {p.priceUGX ? `Choose ${p.name}` : 'Start free'}
                </Link>
              }
            />
          );
        })}
      </div>
    </>
  );
}
