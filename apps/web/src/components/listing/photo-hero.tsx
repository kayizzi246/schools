'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useCallback, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { cn } from '@/lib/utils';

type Photo = {
  url: string;
  medium?: string;
  thumb: string;
  caption: string | null;
  /** Width / height, when known. */
  ratio?: number | null;
};

/** Filling a frame may cut off at most this part of a picture; otherwise it is shown whole. */
const MAX_CUT = 0.18;
/** True when a picture can fill a frame of this shape without losing much. An unknown shape is shown whole. */
export const fillsFrame = (ratio: number | null | undefined, frame: number) =>
  Boolean(ratio) && 1 - Math.min(ratio! / frame, frame / ratio!) <= MAX_CUT;

/** The places on larger screens for a number of photos: how many, the grid, and per photo its classes and shape. */
function layoutOf(count: number, posters: boolean) {
  // One photo has the whole width.
  if (count === 1)
    return {
      shown: 1,
      grid: 'sm:grid-cols-1',
      cell: () => (posters ? 'sm:aspect-[2/1]' : 'sm:aspect-[16/9]'),
      frame: () => (posters ? 2 : 1.6),
    };
  // Only posters: equal, upright places side by side, so their words can be read.
  if (posters) {
    const shown = Math.min(count, 4);
    return {
      shown,
      grid: shown === 2 ? 'sm:grid-cols-2' : shown === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4',
      cell: () => (shown === 2 ? 'sm:aspect-square' : 'sm:aspect-[3/4]'),
      frame: () => (shown === 2 ? 1 : 0.75),
    };
  }
  if (count === 2)
    return {
      shown: 2,
      grid: 'sm:grid-cols-2',
      cell: () => 'sm:aspect-[8/7]',
      frame: () => 8 / 7,
    };
  // One large, two above each other beside it.
  return {
    shown: 3,
    grid: 'sm:aspect-[2/1] sm:grid-cols-[2fr_1fr] sm:grid-rows-2',
    cell: (i: number) => cn('sm:aspect-auto', i === 0 && 'sm:row-span-2'),
    frame: () => 4 / 3,
  };
}

/**
 * The photos of a profile (owner, 2026-12-30). Larger screens: the cover large, two above each other beside it, and
 * "See all 7 photos". Phones: a carousel to swipe, with dots and "2 / 7". A picture that does not fit its place (a poster, a flier) is shown whole on a soft blur of
 * itself, never cut. A tap on any of them opens the full-screen viewer.
 */
export function PhotoHero({
  name,
  photos,
  className,
}: {
  name: string;
  photos: Photo[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  /** The photo in view in the carousel on phones. */
  const [slide, setSlide] = useState(0);
  const opener = useRef<HTMLButtonElement | null>(null);
  const count = photos.length;
  const step = useCallback((d: number) => setAt((i) => (i + d + count) % count), [count]);
  const alt = (i: number) => photos[i]?.caption ?? `${name}, photo ${i + 1} of ${count}`;

  // No photos yet: the page starts with the name, not with an empty box.
  if (count === 0) return null;

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  };
  const posters = photos.every((p) => p.ratio && p.ratio < 0.9);
  const { shown, grid, cell, frame } = layoutOf(count, posters);
  const show = (i: number, from: HTMLButtonElement) => {
    opener.current = from;
    setAt(i);
    setOpen(true);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <section aria-label="Photos" className={cn('min-w-0', className)}>
        <div className="relative overflow-hidden rounded-[18px] sm:rounded-[20px]">
          <ul
            onScroll={(e) => {
              const box = e.currentTarget;
              setSlide(Math.round(box.scrollLeft / Math.max(1, box.clientWidth)));
            }}
            className={cn(
              'flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] sm:grid sm:gap-2 sm:overflow-visible [&::-webkit-scrollbar]:hidden',
              grid,
            )}
          >
            {photos.map((p, i) => (
              <li
                key={p.url}
                className={cn(
                  'min-h-0 w-full shrink-0 snap-center snap-always sm:w-auto sm:min-w-0',
                  posters ? 'aspect-square' : 'aspect-[4/3]',
                  i < shown ? cell(i) : 'sm:hidden',
                )}
              >
                <Tile
                  photo={p}
                  alt={alt(i)}
                  large={i === 0 || count === 2}
                  first={i === 0}
                  frame={frame()}
                  posters={posters}
                  crop={count > 1}
                  under={count === 2 && i === 1}
                  onOpen={(e) => show(i, e.currentTarget)}
                />
              </li>
            ))}
          </ul>
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => show(0, e.currentTarget)}
                className="absolute right-3 bottom-3 hidden min-h-11 cursor-pointer items-center gap-2 rounded-[12px] bg-white px-4 text-[15px] font-semibold text-ink shadow-[0_4px_16px_rgb(6_20_12/0.25)] hover:bg-page focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none sm:inline-flex"
              >
                <Images className="size-[18px]" aria-hidden /> See all {count} photos
              </button>
              <span
                aria-hidden
                className="pointer-events-none absolute top-3 right-3 rounded-full bg-[#06140c]/75 px-2.5 py-1 text-[14px] font-semibold text-white tabular-nums sm:hidden"
              >
                {slide + 1} / {count}
              </span>
              {count <= 8 && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5 sm:hidden"
                >
                  {photos.map((p, i) => (
                    <span
                      key={p.url}
                      className={cn(
                        'h-2 rounded-full bg-white shadow-[0_0_3px_rgb(6_20_12/0.6)] transition-[width,opacity]',
                        i === slide ? 'w-5' : 'w-2 opacity-70',
                      )}
                    />
                  ))}
                </span>
              )}
            </>
          )}
        </div>
      </section>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#06140c]/95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          onKeyDown={onKey}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            opener.current?.focus();
          }}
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
            <ul className="mx-auto flex max-w-full gap-2 overflow-x-auto p-1" aria-label="All photos">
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

/** One photo of the grid. */
function Tile({
  photo,
  alt,
  large,
  first,
  frame,
  posters,
  crop,
  under,
  onOpen,
}: {
  photo: Photo;
  alt: string;
  large: boolean;
  first: boolean;
  frame: number;
  posters: boolean;
  /** An ordinary photo may lose its sides to fill its place; the viewer shows all of it. */
  crop: boolean;
  /** "See all" lies over this one: its words stand at the top. */
  under: boolean;
  onOpen: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  const r = photo.ratio;
  // An ordinary photo may lose its sides in a small square place; a poster never.
  const fill = !posters && (fillsFrame(r, frame) || (crop && Boolean(r) && r! >= 1.2 && r! <= 2));
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group/tile relative isolate block size-full cursor-zoom-in overflow-hidden bg-line focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none focus-visible:ring-inset"
    >
      <span className="sr-only">Open photo: {alt}</span>
      {!fill && (
        // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, only a soft background
        <img
          src={photo.thumb}
          alt=""
          className="absolute inset-0 -z-10 size-full scale-125 object-cover opacity-70 blur-2xl"
        />
      )}
      {/* The 800px picture is enough for phones and for the small places. The viewer opens the large one. */}
      <picture>
        {photo.medium && <source media={large ? '(max-width: 639px)' : 'all'} srcSet={photo.medium} />}
        <img
          src={photo.url}
          alt=""
          loading={first ? 'eager' : 'lazy'}
          fetchPriority={first ? 'high' : undefined}
          className={cn(
            'absolute inset-0 size-full motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover/tile:scale-[1.03]',
            fill ? 'object-cover' : 'object-contain',
          )}
        />
      </picture>
      {/* Not over a poster: it has words of its own. */}
      {large && fill && photo.caption && (
        <span
          aria-hidden
          className={cn(
            'absolute left-3 max-w-[calc(100%-24px)] truncate rounded-full bg-[#06140c]/75 px-3 py-1 text-[14px] font-semibold text-white max-sm:bottom-8',
            under ? 'sm:top-3' : 'sm:bottom-3',
          )}
        >
          {photo.caption}
        </span>
      )}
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
