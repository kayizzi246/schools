'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { ugx } from '@/lib/format';

const MIN = 100_000;
const MAX = 5_000_000;
const STEP = 50_000;

/** "What can I afford?" slider: opens school search filtered to fees per term up to the chosen amount. */
export function FeeBudget() {
  const id = useId();
  const [max, setMax] = useState(1_500_000);
  return (
    <div className="flex h-full flex-col rounded-[22px] bg-white p-5 shadow-[0_20px_50px_-35px_rgba(9,30,108,.45)]">
      <h3 className="text-[15px] font-bold text-ink">
        <label htmlFor={id}>School fees budget</label>
      </h3>
      <p className="mt-1 text-xs font-semibold text-orange-text">Per term, day or boarding</p>
      <p className="mt-4 text-center font-display text-[26px] font-extrabold text-navy">{ugx(max)}</p>
      <input
        id={id}
        type="range"
        min={MIN}
        max={MAX}
        step={STEP}
        value={max}
        onChange={(e) => setMax(Number(e.target.value))}
        aria-valuetext={`Up to ${ugx(max)} per term`}
        className="mt-3 h-11 w-full cursor-pointer accent-navy"
      />
      <p className="mt-1 text-center text-xs text-muted">Slide to set the most you want to pay per term</p>
      <span className="flex-1" />
      <Link
        href={`/search?category=schools&feesMax=${max}&sort=price_asc`}
        className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-navy px-4 font-display text-[13px] font-bold text-white hover:bg-navy-deep"
      >
        See schools in my budget
      </Link>
    </div>
  );
}
