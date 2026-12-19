'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Images, Pause, Play, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from 'react';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

/** How long each picture stays in the large place. */
const STAY_MS = 4500;

type Photo = { url: string; medium?: string; thumb: string; caption: string | null };

/**
 * The cover photos at the top of a profile: a carousel that keeps its grid (owner, 2026-12-16). One large picture and
 * two stacked beside it; "next" moves every picture one place on, so the upper small one grows into the large one and
 * the next one comes in from below. Phones: one picture at a time, with swipe. It moves by itself, waits while someone
 * points at it, uses the keyboard on it or looks at a picture, and has a pause button (WCAG 2.2.2); with reduced motion
 * it starts paused. Any picture opens a full-screen viewer. Places and movement: `.photo-tile` in globals.css.
 */
export function PhotoHero({
  name,
  photos,
  className = 'mt-3',
}: {
  name: string;
  photos: Photo[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  /** The picture in the large place. Counts on past the ends, so each tile keeps its key while it moves. */
  const [first, setFirst] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const box = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const count = photos.length;
  const nth = (v: number) => ((v % count) + count) % count;
  const show = (i: number) => {
    setAt(i);
    setOpen(true);
  };
  const step = useCallback((d: number) => setAt((i) => (i + d + count) % count), [count]);
  const alt = (i: number) => photos[i]?.caption ?? `${name}, photo ${i + 1} of ${count}`;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false);
  }, []);
  // `first` restarts the wait, so a picture chosen by hand stays its full time too.
  useEffect(() => {
    if (!playing || held || open || count < 2) return;
    const timer = setInterval(() => {
      const b = box.current?.getBoundingClientRect();
      if (!document.hidden && b && b.bottom > 0 && b.top < window.innerHeight) setFirst((v) => v + 1);
    }, STAY_MS);
    return () => clearInterval(timer);
  }, [playing, held, open, count, first]);

  if (count === 0)
    return (
      <div
        aria-hidden
        className={cn(
          className,
          'grid h-[160px] place-items-center rounded-[20px] bg-navy font-display text-6xl font-extrabold text-white/25 sm:h-[200px]',
        )}
      >
        {initials(name)}
      </div>
    );

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  };
  const onTouchEnd = (e: TouchEvent) => {
    const from = touch.current;
    const to = e.changedTouches[0];
    touch.current = null;
    if (!from || !to || count < 2) return;
    const dx = to.clientX - from.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(to.clientY - from.y))
      setFirst((v) => v + (dx < 0 ? 1 : -1));
  };
  /** One picture waits on each side of the visible ones, ready to come in. */
  const places = count === 1 ? [0] : [-1, 0, 1, 2, 3];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <section
        ref={box}
        aria-label="Photos"
        aria-roledescription="carousel"
        className={cn('relative touch-pan-y', className)}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={(e) => e.target.matches(':focus-visible') && setHeld(true)}
        onBlur={() => setHeld(false)}
        onTouchStart={(e) => {
          const t = e.touches.length === 1 ? e.touches[0] : undefined;
          touch.current = t ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={onTouchEnd}
      >
        <div
          data-count={Math.min(count, 3)}
          className="photo-grid relative h-[280px] overflow-hidden rounded-[20px] sm:h-[380px] lg:h-[460px]"
        >
          {places.map((place) => {
            const i = nth(first + place);
            return (
              <HeroTile
                key={first + place}
                place={place}
                photo={photos[i]!}
                alt={alt(i)}
                onOpen={() => show(i)}
                eager={place === 0}
              />
            );
          })}
        </div>
        {count > 1 && (
          <>
            <GridBtn side="left" onClick={() => setFirst((v) => v - 1)} />
            <GridBtn side="right" onClick={() => setFirst((v) => v + 1)} />
            <div className="absolute right-3 bottom-3 flex gap-2">
              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                aria-label={playing ? 'Stop the photos from moving' : 'Let the photos move'}
                className="grid size-11 cursor-pointer place-items-center rounded-full bg-white/95 text-navy hover:bg-white focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none"
              >
                {playing ? (
                  <Pause className="size-4 fill-current" aria-hidden />
                ) : (
                  <Play className="size-4 fill-current" aria-hidden />
                )}
              </button>
              <button
                type="button"
                onClick={() => show(nth(first))}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white/95 px-4 text-[15px] font-bold text-navy hover:bg-white focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none"
              >
                <Images className="size-4" aria-hidden />
                <span className="sr-only">Show all photos, </span>
                <span className="tabular-nums" aria-live={playing && !held ? 'off' : 'polite'}>
                  {nth(first) + 1} / {count}
                </span>
              </button>
            </div>
          </>
        )}
      </section>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#06140c]/95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          onKeyDown={onKey}
          className="fixed inset-0 z-[61] flex flex-col p-3 text-white outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:p-5"
        >
          <div className="flex items-center gap-3">
            <Dialog.Title className="min-w-0 flex-1 truncate font-heading text-[17px] font-bold">
              {name}
            </Dialog.Title>
            <span className="text-sm text-white/85 tabular-nums" aria-live="polite">
              {at + 1} / {count}
            </span>
            <Dialog.Close
              aria-label="Close photos"
              className="grid size-11 cursor-pointer place-items-center rounded-full bg-white/10 hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Use the left and right arrow keys to move between photos.
          </Dialog.Description>

          <figure className="relative my-3 flex min-h-0 flex-1 items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- storage URL, already sized */}
            <img
              key={photos[at]!.url}
              src={photos[at]!.url}
              alt={alt(at)}
              className="max-h-full max-w-full rounded-[12px] object-contain motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-[0.98] motion-safe:duration-300"
            />
            {photos[at]!.caption && (
              <figcaption className="absolute inset-x-0 bottom-0 text-center text-sm text-white/90">
                <span className="rounded-full bg-black/50 px-3 py-1">{photos[at]!.caption}</span>
              </figcaption>
            )}
            {count > 1 && (
              <>
                <NavBtn side="left" onClick={() => step(-1)} />
                <NavBtn side="right" onClick={() => step(1)} />
              </>
            )}
          </figure>

          {count > 1 && (
            <ul className="flex justify-center gap-2 overflow-x-auto pb-1" aria-label="All photos">
              {photos.map((p, i) => (
                <li key={p.url} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setAt(i)}
                    aria-label={`Show photo ${i + 1}`}
                    aria-current={i === at}
                    className={cn(
                      'block h-14 w-20 cursor-pointer overflow-hidden rounded-[8px] ring-2 transition sm:h-16 sm:w-24',
                      i === at ? 'ring-orange' : 'opacity-60 ring-transparent hover:opacity-100',
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- storage thumbnail */}
                    <img src={p.thumb} alt="" className="h-full w-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function HeroTile({
  photo,
  place,
  alt,
  onOpen,
  eager,
}: {
  photo: Photo;
  /** 0 = large, 1 and 2 = beside it, -1 and 3 = waiting outside. */
  place: number;
  alt: string;
  onOpen: () => void;
  eager?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      data-place={place}
      aria-label={`Open photo: ${alt}`}
      className="photo-tile group cursor-zoom-in overflow-hidden bg-page focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none focus-visible:ring-inset"
    >
      {/* Phones get the 800px picture: less data and sooner on the screen. The viewer opens the large one. */}
      <picture>
        {photo.medium && <source media="(max-width: 639px)" srcSet={photo.medium} />}
        {}
        <img
          src={photo.url}
          alt=""
          draggable={false}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </picture>
      <span aria-hidden className="absolute inset-0 bg-black/0 transition group-hover:bg-black/10" />
    </button>
  );
}

/** Arrow on the grid: white, so it shows on every photo. */
function GridBtn({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === 'left' ? 'Previous photo' : 'Next photo'}
      className={cn(
        'absolute top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/95 text-navy transition-transform hover:bg-white active:scale-95 focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none',
        side === 'left' ? 'left-3' : 'right-3',
      )}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}

function NavBtn({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === 'left' ? 'Previous photo' : 'Next photo'}
      className={cn(
        'absolute top-1/2 grid size-12 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/15 hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none',
        side === 'left' ? 'left-1 sm:left-3' : 'right-1 sm:right-3',
      )}
    >
      <Icon className="size-6" aria-hidden />
    </button>
  );
}
