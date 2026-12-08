'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const GAP = 8; // px between pages (gap-2)

/**
 * Pages of tiles that slide sideways: one page on phones and tablets, two side by side from lg up (so a 2x2 page
 * reads as a 4x2 grid). Swipe, arrows or dots. Pure CSS scroll-snap, so the first view needs no JavaScript and
 * nothing shifts when it loads.
 */
export function TileCarousel({
  label,
  head,
  pages,
}: {
  label: string;
  /** The header row's left part (chip, title, links); the arrows and dots go on its right. */
  head: React.ReactNode;
  pages: React.ReactNode[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(1);
  const [index, setIndex] = useState(0);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const step = el.clientWidth + GAP;
    setCount(Math.max(1, Math.round((el.scrollWidth + GAP) / step)));
    setIndex(Math.round(el.scrollLeft / step));
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, [measure]);

  const go = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const to = Math.max(0, Math.min(count - 1, i));
    el.scrollTo({ left: to * (el.clientWidth + GAP) });
  };

  const arrow =
    'group grid size-11 place-items-center rounded-full text-white disabled:opacity-35 [&>span]:grid [&>span]:size-8 [&>span]:place-items-center [&>span]:rounded-full [&>span]:bg-white/[.08] [&>span]:transition-colors enabled:hover:[&>span]:bg-white/20';

  return (
    <div role="region" aria-roledescription="carousel" aria-label={label}>
      <div className="relative flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1 pb-3">
        {head}
        {count > 1 && (
          <div className="order-4 ml-auto flex items-center gap-0.5 sm:order-none sm:ml-0">
            <button
              type="button"
              className={arrow}
              aria-label="Previous"
              onClick={() => go(index - 1)}
              disabled={index === 0}
            >
              <span aria-hidden>
                <ChevronLeft className="size-4" />
              </span>
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: count }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => go(i)}
                  aria-current={i === index || undefined}
                  className="grid h-11 min-w-5 place-items-center"
                >
                  <span
                    className={cn(
                      'block h-2 rounded-full transition-all duration-300',
                      i === index ? 'w-5 bg-orange' : 'w-2 bg-white/35 hover:bg-white/60',
                    )}
                  />
                  <span className="sr-only">
                    Page {i + 1} of {count}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className={arrow}
              aria-label="Next"
              onClick={() => go(index + 1)}
              disabled={index >= count - 1}
            >
              <span aria-hidden>
                <ChevronRight className="size-4" />
              </span>
            </button>
          </div>
        )}
      </div>
      <div
        ref={ref}
        className="flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-smooth [scrollbar-width:none] motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden"
      >
        {pages.map((p, i) => (
          <div
            key={i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${pages.length}`}
            className="w-full shrink-0 snap-start lg:w-[calc(50%-4px)]"
          >
            {p}
          </div>
        ))}
      </div>
    </div>
  );
}
