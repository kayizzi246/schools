'use client';

import { useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The first thing in a profile's overview: a short summary in a card with a soft orange glow, cut at five lines
 * with Show more when it is longer.
 */
export function SummaryCard({
  title,
  text,
  tag = 'Summary',
  plain,
}: {
  title?: string;
  text: string;
  tag?: string;
  /** Just the text (and Show more): no card, glow or tag. */
  plain?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const long = text.length > 420;
  if (plain)
    return (
      <div>
        <p className={cn('leading-relaxed whitespace-pre-line text-ink/85', long && !open && 'line-clamp-4')}>
          {text}
        </p>
        {long && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="mt-1 min-h-11 cursor-pointer text-[14px] font-bold text-navy underline-offset-4 hover:underline"
          >
            {open ? 'Show less' : 'Show more'}
          </button>
        )}
      </div>
    );
  return (
    <section
      aria-labelledby={title ? 'summary-title' : undefined}
      aria-label={title ? undefined : tag}
      className="relative overflow-hidden rounded-[22px] bg-[linear-gradient(135deg,#fff8ee_0%,#ffffff_45%,#fdf3ff_100%)] p-4 md:p-5"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-orange/15 blur-3xl"
      />
      <p className="relative inline-flex items-center gap-1.5 rounded-full bg-orange/15 px-3 py-1 text-[12px] font-bold text-orange-text">
        <Sparkles className="size-3.5" aria-hidden /> {tag}
      </p>
      {title && (
        <h2
          id="summary-title"
          className="relative mt-3 text-[22px] font-extrabold tracking-tight text-ink md:text-[26px]"
        >
          {title}
        </h2>
      )}
      <p
        className={cn(
          'relative mt-2 leading-relaxed whitespace-pre-line text-ink/80',
          long && !open && 'line-clamp-5',
        )}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="relative mt-4 inline-flex h-10 items-center gap-1.5 rounded-full border border-orange/60 bg-white px-4 text-[14px] font-semibold text-ink transition-[background-color,transform] duration-200 hover:bg-orange/10 active:scale-[.97]"
        >
          {open ? 'Show less' : 'Show more'}
          <ChevronDown
            className={cn('size-4 transition-transform duration-200', open && 'rotate-180')}
            aria-hidden
          />
        </button>
      )}
    </section>
  );
}
