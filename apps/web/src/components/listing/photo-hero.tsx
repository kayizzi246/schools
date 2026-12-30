'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useCallback, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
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

/** Photos on the page itself; the rest are behind "+3" on the last one. Phones show one less. */
const SHOWN = 5;

/** The grid for a number of photos: its classes, and per photo its classes and its shape on larger screens. */
function layoutOf(count: number, posters: boolean, wide: boolean) {
  const cells = Math.min(count, SHOWN);
  // One photo has the whole width.
  if (count === 1)
    return {
      grid: 'grid-cols-1',
      cell: () => (posters ? 'aspect-square sm:aspect-[2/1]' : 'aspect-[3/2] sm:aspect-[16/9]'),
      frame: () => (posters ? 2 : 1.6),
    };
  // Only posters: equal, upright places side by side, so their words can be read.
  if (posters)
    return {
      grid: count === 2 ? 'grid-cols-2' : count === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4',
      cell: (i: number) => cn('aspect-[3/4]', count === 2 && 'sm:aspect-square', i === 4 && 'hidden'),
      frame: () => (count === 2 ? 1 : 0.75),
    };
  // Two ordinary (lying) photos: a place in which 4:3 and 16:9 both fit without a blur round them.
  if (count === 2 && wide) return { grid: 'grid-cols-2', cell: () => 'aspect-[3/2]', frame: () => 1.5 };
  if (count === 2)
    return { grid: 'grid-cols-2', cell: () => 'aspect-square sm:aspect-[4/3]', frame: () => 4 / 3 };
  // One large and the others beside it; on phones under it.
  return {
    grid: cn(
      'sm:aspect-[12/5] sm:grid-cols-[3fr_1fr_1fr] sm:grid-rows-2',
      count === 3 ? 'grid-cols-2' : 'grid-cols-3',
    ),
    cell: (i: number) => {
      if (i === 0) return 'col-span-full aspect-[3/2] sm:col-span-1 sm:row-span-2 sm:aspect-auto';
      const wide = cells === 3 || (cells === 4 && i === 1);
      return cn('aspect-[4/3] sm:aspect-auto', wide && 'sm:col-span-2', i === 4 && 'max-sm:hidden');
    },
    frame: (i: number) => (i === 0 ? 1.44 : cells === 3 || (cells === 4 && i === 1) ? 1.92 : 0.96),
  };
}

/**
 * The photos of a profile as a grid (owner, 2026-12-30; before: one large picture to swipe through): the cover large,
 * the others beside it. A picture that does not fit its place (a poster, a flier) is shown whole on a soft blur of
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
  const { grid, cell, frame } = layoutOf(
    count,
    posters,
    photos.every((p) => p.ratio && p.ratio >= 1.25),
  );
  // Four posters in a row on larger screens, so the fourth has the "+" there too.
  const last = posters ? 4 : SHOWN;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <section aria-label="Photos" className={cn('min-w-0', className)}>
        <ul className={cn('grid gap-1.5 overflow-hidden rounded-[18px] sm:gap-2 sm:rounded-[20px]', grid)}>
          {photos.slice(0, SHOWN).map((p, i) => (
            <li key={p.url} className={cn('min-h-0 min-w-0', cell(i))}>
              <Tile
                photo={p}
                alt={alt(i)}
                large={i === 0 || count === 2}
                first={i === 0}
                frame={frame(i)}
                posters={posters}
                onOpen={(e) => {
                  opener.current = e.currentTarget;
                  setAt(i);
                  setOpen(true);
                }}
              >
                {i === 3 && count > 4 && (
                  <More n={count - 4} className={last === SHOWN ? 'sm:hidden' : undefined} />
                )}
                {i === 4 && count > SHOWN && <More n={count - SHOWN} />}
              </Tile>
            </li>
          ))}
        </ul>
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

/** How many photos are not on the page, over the last one that is. */
function More({ n, className }: { n: number; className?: string }) {
  return (
    <span
      className={cn(
        'absolute inset-0 grid place-items-center bg-[#06140c]/60 text-[22px] font-bold text-white sm:text-[26px]',
        className,
      )}
    >
      <span>
        +{n}
        <span className="sr-only"> more photos</span>
      </span>
    </span>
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
  onOpen,
  children,
}: {
  photo: Photo;
  alt: string;
  large: boolean;
  first: boolean;
  frame: number;
  posters: boolean;
  onOpen: (e: MouseEvent<HTMLButtonElement>) => void;
  children?: ReactNode;
}) {
  const r = photo.ratio;
  // An ordinary photo may lose its sides in a small square place; a poster never.
  const fill = !posters && (fillsFrame(r, frame) || (!large && Boolean(r) && r! >= 1.2 && r! <= 2));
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
          className="absolute bottom-3 left-3 max-w-[80%] truncate rounded-full bg-[#06140c]/75 px-3 py-1 text-[14px] font-semibold text-white"
        >
          {photo.caption}
        </span>
      )}
      {children}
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
