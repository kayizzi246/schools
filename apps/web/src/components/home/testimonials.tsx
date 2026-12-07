'use client';

import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight, Quote, Star } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Testimonial } from './types';

const TONES = [
  'bg-info-bg text-info',
  'bg-warn-bg text-warn',
  'bg-violet-bg text-violet',
  'bg-ok-bg text-ok',
];

/** Carousel of real, moderated reviews (3 per view on desktop, 1 on phones). */
export function Testimonials({ items }: { items: Testimonial[] }) {
  const [ref, embla] = useEmblaCarousel({ align: 'start', loop: false });
  const [canPrev, setPrev] = useState(false);
  const [canNext, setNext] = useState(false);
  const update = useCallback(() => {
    if (!embla) return;
    setPrev(embla.canScrollPrev());
    setNext(embla.canScrollNext());
  }, [embla]);
  useEffect(() => {
    if (!embla) return;
    update();
    embla.on('select', update).on('reInit', update);
    return () => {
      embla.off('select', update).off('reInit', update);
    };
  }, [embla, update]);

  return (
    <div role="region" aria-roledescription="carousel" aria-label="Reviews from parents and students">
      <div ref={ref} className="-mx-3 overflow-hidden px-3 py-8">
        <ul className="-ml-5 flex">
          {items.map((t, i) => (
            <li
              key={t.id}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${items.length}`}
              className="min-w-0 shrink-0 grow-0 basis-full pl-5 md:basis-1/2 lg:basis-1/3"
            >
              <figure className="relative flex h-full flex-col rounded-[22px] bg-white p-6 pt-12 shadow-[0_24px_50px_-30px_rgba(9,30,108,.35)]">
                <span
                  aria-hidden
                  className={cn(
                    'absolute -top-7 left-6 grid size-14 place-items-center rounded-full font-display text-lg font-extrabold ring-4 ring-white',
                    TONES[i % TONES.length],
                  )}
                >
                  {initials(t.author) || t.author[0]}
                </span>
                <Quote className="absolute top-6 right-6 size-10 fill-page text-page" aria-hidden />
                <span role="img" aria-label={`Rated ${t.rating} out of 5`} className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      aria-hidden
                      className={cn(
                        'size-4',
                        s <= t.rating ? 'fill-orange text-orange' : 'fill-line text-line',
                      )}
                    />
                  ))}
                </span>
                <figcaption className="mt-3">
                  <span className="block font-display text-[15px] font-bold text-ink">{t.author}</span>
                  <Link href={t.about.href} className="text-xs text-orange-text hover:underline">
                    on {t.about.name}
                  </Link>
                </figcaption>
                <blockquote className="mt-3 line-clamp-5 text-sm leading-relaxed text-muted">
                  {t.comment}
                </blockquote>
              </figure>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={() => embla?.scrollPrev()}
          disabled={!canPrev}
          aria-label="Previous reviews"
          className="grid size-11 place-items-center rounded-full border border-line bg-white text-navy hover:border-navy disabled:opacity-40"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => embla?.scrollNext()}
          disabled={!canNext}
          aria-label="Next reviews"
          className="grid size-11 place-items-center rounded-full bg-navy text-white hover:bg-navy-deep disabled:opacity-40"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
