'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { homeButton } from './heading';
import { Fireworks, GoldYear, SchoolBus, useDaysToNewYear, type Burst } from './new-year';

const BURSTS: Burst[] = [
  [58, 24, 90, '#ffd27a', 0],
  [94, 30, 120, '#ff9d5c', 1.1],
  [74, 14, 70, '#7ee2a8', 2.1],
];

/**
 * Animated promo for the new school year (owner, 2026-12-15): a gold 2027 whose digits hop one after the
 * other while the last one rolls from 6 to 7, fireworks, and a school bus that drives along the bottom. The countdown is the real number of days to New Year and
 * goes away by itself on the day. No invented offers. With reduced motion everything stands still.
 */
export function Promo2027() {
  const days = useDaysToNewYear();

  return (
    <div className="on-green relative isolate flex flex-col overflow-hidden rounded-[20px] bg-[linear-gradient(115deg,#052a1b_0%,#0b3f26_55%,#14532d_100%)] text-white md:min-h-[210px]">
      <Fireworks bursts={BURSTS} />

      <div className="flex flex-1 flex-col gap-2 p-4 pb-[72px] md:flex-row md:items-center md:justify-between md:gap-6 md:px-7 md:pt-4 md:pb-[86px]">
        <div className="md:max-w-[520px] xl:max-w-[640px]">
          <h2
            id="promo-title"
            className="text-[28px] leading-[1.15] font-[900] tracking-[-0.035em] text-balance text-white md:text-[38px]"
          >
            New school for 2027
          </h2>
          <p className="mt-1 text-[16px] leading-snug text-white/90 md:text-[17px]">
            Day or boarding. UNEB or Cambridge.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
            <Link href="/schools" className={homeButton}>
              Find a school
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            {days !== null && days > 0 && (
              <p className="text-[16px] text-white/90">
                <strong className="text-[21px] font-[800] tabular-nums">{days}</strong>{' '}
                {days === 1 ? 'day' : 'days'} to go
              </p>
            )}
          </div>
        </div>
        <GoldYear className="text-[76px] max-md:order-first md:text-[104px] lg:text-[120px]" />
      </div>

      <SchoolBus />
    </div>
  );
}
