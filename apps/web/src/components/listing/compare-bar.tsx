'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, ChevronDown, Plus, Scale, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { clearCompare, toggleCompare, useCompare, type CompareCategory } from '@/lib/compare-store';
import { cn } from '@/lib/utils';

const NOUN: Record<CompareCategory, string> = {
  schools: 'schools',
  programmes: 'programmes',
  institutions: 'universities & colleges',
  materials: 'materials',
};
const MAX = 3;

/**
 * Compare tray: a floating card in the bottom-right corner (bottom of the screen on phones) with three slots.
 * It can be folded into a small pill so it never covers what the user is reading.
 */
export function CompareBar() {
  const items = useCompare();
  // Phones start folded (the pill), so the card never covers the results; larger screens start open.
  // The tray only renders on the client (the list lives in localStorage), so reading the width here is safe.
  const [open, setOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 640);
  if (!items.length) return null;
  const category = items[0]!.category;
  const ready = items.length >= 2;
  const href = `/compare?category=${category}&ids=${items.map((i) => i.id).join(',')}`;

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-navy py-2 pr-4 pl-2 text-sm font-semibold text-white shadow-[0_12px_32px_-8px_rgb(9_30_108/.55)] ring-1 ring-white/10 transition-transform hover:-translate-y-0.5 md:right-6 md:bottom-6"
        aria-label={`Open compare: ${items.length} of ${MAX} selected`}
      >
        <span className="grid size-8 place-items-center rounded-full bg-orange text-navy">
          <Scale className="size-4" aria-hidden />
        </span>
        Compare
        <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs">
          {items.length}/{MAX}
        </span>
      </button>
    );

  return (
    <aside
      aria-label="Compare"
      className="fixed inset-x-3 bottom-3 z-40 overflow-hidden rounded-[18px] border border-line bg-white shadow-[0_24px_60px_-16px_rgb(9_30_108/.45)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[320px]"
    >
      {/* Head */}
      <div className="flex items-center gap-3 bg-navy px-4 py-3 text-white">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange text-navy">
          <Scale className="size-[18px]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-tight font-bold">Compare</p>
          <p className="truncate text-xs text-white/70">
            {items.length} of {MAX} {NOUN[category]}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="grid size-9 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
          aria-label="Hide compare"
        >
          <ChevronDown className="size-5" aria-hidden />
        </button>
      </div>

      {/* Slots (a row of three on phones would be too tight, so they stay a list) */}
      <ol className="space-y-2 p-3">
        {Array.from({ length: MAX }, (_, n) => {
          const it = items[n];
          return it ? (
            <li
              key={it.id}
              className="flex items-center gap-3 rounded-[12px] border border-line bg-page/60 py-1.5 pr-1.5 pl-3"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy text-[11px] font-bold text-white">
                {n + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink" title={it.name}>
                {it.name}
              </span>
              <button
                type="button"
                onClick={() => toggleCompare(it)}
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-white hover:text-bad"
                aria-label={`Remove ${it.name}`}
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ) : (
            <li
              key={`empty-${n}`}
              className="flex min-h-12 items-center gap-3 rounded-[12px] border border-dashed border-line px-3 text-sm text-muted max-sm:hidden"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-dashed border-muted/50">
                <Plus className="size-3.5" aria-hidden />
              </span>
              Add {n === 1 ? 'one more to compare' : 'another (optional)'}
            </li>
          );
        })}
      </ol>

      {/* Actions */}
      <div className="flex items-center gap-2 border-t border-line px-3 py-3">
        <button
          type="button"
          onClick={clearCompare}
          className="min-h-11 rounded-[9px] px-3 text-sm font-semibold text-muted hover:bg-page hover:text-ink"
        >
          Clear
        </button>
        {ready ? (
          <Link
            href={href}
            className={cn(buttonVariants({ variant: 'primary', size: 'sm' }), 'ml-auto gap-1.5')}
          >
            Compare now <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <p className="ml-auto text-right text-xs text-muted">Pick at least 2 to compare</p>
        )}
      </div>
    </aside>
  );
}
