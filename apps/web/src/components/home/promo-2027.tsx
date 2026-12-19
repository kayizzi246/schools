'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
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
    <div className="on-green relative isolate mt-3 flex flex-col overflow-hidden rounded-[28px] bg-[linear-gradient(115deg,#052a1b_0%,#0b3f26_55%,#14532d_100%)] text-white md:mt-5 md:min-h-[380px] xl:min-h-[460px]">
      <Fireworks bursts={BURSTS} />

      <div className="flex flex-1 flex-col gap-2 px-5 pt-6 pb-24 md:flex-row md:items-center md:justify-between md:gap-10 md:px-10 md:pt-10 md:pb-28 xl:px-16">
        <div className="md:max-w-[520px] xl:max-w-[640px]">
          <h3 className="text-[27px] text-white leading-[1.1] font-[900] tracking-[-0.02em] text-balance md:text-[43px] xl:text-[57px]">
            Start 2027 at the right school
          </h3>
          <p className="mt-3 text-[16px] leading-relaxed text-white/85 md:text-[19px] xl:mt-5 xl:text-[22px]">
            See real fees, read what parents say and ask the school before the new year begins.
          </p>
          <div className="mt-5 flex flex-wrap xl:mt-8 items-center gap-x-5 gap-y-3">
            <Link
              href="/schools"
              className="group inline-flex min-h-12 items-center gap-2 rounded-full bg-orange px-6 text-[16px] font-bold xl:min-h-14 xl:px-8 xl:text-[18px] text-on-orange hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-white/60 focus-visible:outline-none"
            >
              Find a school
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
                aria-hidden
              />
            </Link>
            {days !== null && days > 0 && (
              <p className="text-[16px] text-white/90 xl:text-[19px]">
                <strong className="text-[21px] font-[800] xl:text-[27px] tabular-nums">{days}</strong>{' '}
                {days === 1 ? 'day' : 'days'} to go
              </p>
            )}
          </div>
        </div>
        <GoldYear className="text-[100px] max-md:order-first md:text-[130px] lg:text-[190px] xl:text-[250px]" />
      </div>

      <SchoolBus />
    </div>
  );
}
