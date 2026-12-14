'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgeCheck, ChevronLeft, ChevronRight, Pause, Play, Star } from 'lucide-react';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { cn } from '@/lib/utils';

export type CarouselItem = {
  href: string;
  name: string;
  imageUrl: string | null;
  sub: string;
  price: string | null;
  rating: number;
  reviewCount: number;
  verified: boolean;
  /** Small chip at the top left instead of "Verified" (e.g. "Free", "50% of fees"). */
  tag?: string | null;
};

/**
 * `perView`: about how many cards show at once on wide screens (1 in the small top tiles, 2 in the wide ones).
 *
 * Home: a swipe carousel of listings on a coloured card (owner, 2026-12-12: "advanced"): full photos with the name,
 * place and fees over a dark fade, Verified and rating chips on top, round arrow buttons and a progress bar. Snaps
 * card by card; on phones a part of the next card shows so it is clear the row scrolls.
 *
 * Moves by itself (owner, 2026-12-14): one card every 4.5 s, back to the start after the last. It waits while the
 * pointer or keyboard focus is on it, after a swipe, while it is off screen or the tab is hidden, and never starts
 * for people who turn motion off. A pause button stops it for good (WCAG 2.2.2).
 */
const AUTO_MS = 4500;
export function ListingCarousel({
  items,
  label,
  perView = 2,
  fill = false,
}: {
  items: CarouselItem[];
  label: string;
  perView?: 1 | 2;
  /** Cards grow to the tile's height (the tall tile), instead of a fixed 16:9 shape. */
  fill?: boolean;
}) {
  const track = useRef<HTMLUListElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ progress: 0, start: true, end: false, view: 1 });
  const [paused, setPaused] = useState(false);
  const hold = useRef({ hover: false, focus: false, hidden: true, touchedAt: 0 });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setState({
      progress: max > 0 ? el.scrollLeft / max : 1,
      start: el.scrollLeft <= 4,
      end: el.scrollLeft >= max - 4,
      view: el.scrollWidth > 0 ? Math.min(1, el.clientWidth / el.scrollWidth) : 1,
    });
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  const step = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.querySelector('li');
    if (!el || !card) return;
    el.scrollBy({ left: dir * (card.clientWidth + 12), behavior: 'smooth' });
  };

  // Autoplay.
  useEffect(() => {
    if (paused || items.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = box.current;
    const io = new IntersectionObserver(([e]) => (hold.current.hidden = !e?.isIntersecting), {
      threshold: 0.4,
    });
    if (el) io.observe(el);
    const id = window.setInterval(() => {
      const h = hold.current;
      if (h.hover || h.focus || h.hidden || document.hidden || Date.now() - h.touchedAt < 8000) return;
      const t = track.current;
      if (!t) return;
      if (t.scrollLeft >= t.scrollWidth - t.clientWidth - 4) t.scrollTo({ left: 0, behavior: 'smooth' });
      else step(1);
    }, AUTO_MS);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, [paused, items.length]);

  if (!items.length) return null;
  const arrow =
    'grid size-10 place-items-center rounded-full bg-white/15 text-white ring-1 ring-white/30 backdrop-blur transition-colors hover:bg-white/25 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none disabled:cursor-default disabled:opacity-40';

  return (
    <div
      ref={box}
      className={cn('@container', fill ? 'flex min-h-0 flex-1 flex-col gap-3' : 'space-y-3')}
      onMouseEnter={() => (hold.current.hover = true)}
      onMouseLeave={() => (hold.current.hover = false)}
      onFocus={() => (hold.current.focus = true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hold.current.focus = false;
      }}
      onTouchStart={() => (hold.current.touchedAt = Date.now())}
    >
      <ul
        ref={track}
        aria-label={label}
        className={cn(
          '-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 [scrollbar-width:none] md:-mx-5 md:scroll-px-5 md:px-5 [&::-webkit-scrollbar]:hidden',
          fill && 'min-h-0 flex-1',
        )}
      >
        {items.map((x) => (
          <li
            key={x.href}
            className={cn(
              // Sized by the tile's own width (container query), so a narrow tile shows one card and a wide one two.
              'w-[82%] shrink-0 snap-start',
              perView === 2 ? '@[500px]:w-[calc((100%-12px)/2)]' : '@[560px]:w-[calc((100%-12px)/2)]',
            )}
          >
            <Link
              href={x.href}
              className={cn(
                'group relative block overflow-hidden rounded-[16px] bg-black/20 ring-1 ring-white/15 focus-visible:ring-4 focus-visible:ring-white/50 focus-visible:outline-none',
                fill ? 'aspect-[16/10] h-full min-h-[220px] md:aspect-auto' : 'aspect-[16/9]',
              )}
            >
              <span className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none">
                <ImageOrPlaceholder src={x.imageUrl} alt="" className="text-2xl text-white/70" />
              </span>
              <span
                aria-hidden
                className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_35%,rgba(0,0,0,.78)_100%)]"
              />
              <span className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
                {x.tag ? (
                  <span className="inline-flex items-center rounded-full bg-white/90 px-2 py-0.5 text-[11.5px] font-bold text-ink">
                    {x.tag}
                  </span>
                ) : x.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11.5px] font-bold text-[#1d6b37]">
                    <BadgeCheck className="size-3.5" aria-hidden /> Verified
                  </span>
                ) : (
                  <span />
                )}
                {x.reviewCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11.5px] font-bold text-white backdrop-blur">
                    <Star className="size-3 fill-[#ffc46e] text-[#ffc46e]" aria-hidden />
                    {x.rating.toFixed(1)}
                    <span className="font-medium text-white/80">({x.reviewCount})</span>
                  </span>
                )}
              </span>
              <span className="absolute inset-x-3 bottom-3 text-white">
                <span className="line-clamp-2 text-[13.5px] leading-tight font-[800]">{x.name}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-white/90">
                  <span className="truncate">{x.sub}</span>
                  {x.price && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11.5px] font-bold text-ink">
                      {x.price}
                    </span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-3">
        <div aria-hidden className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/20">
          <span
            className="absolute inset-y-0 rounded-full bg-white transition-[left] duration-200"
            style={{
              width: `${Math.max(state.view * 100, 12)}%`,
              left: `${state.progress * (100 - Math.max(state.view * 100, 12))}%`,
            }}
          />
        </div>
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? `Play, ${label}` : `Pause, ${label}`}
            aria-pressed={paused}
            className={arrow}
          >
            {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
          </button>
        )}
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={state.start}
          aria-label={`Previous, ${label}`}
          className={arrow}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => step(1)}
          disabled={state.end}
          aria-label={`Next, ${label}`}
          className={cn(arrow)}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
