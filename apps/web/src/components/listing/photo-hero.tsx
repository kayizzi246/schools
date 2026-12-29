'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useCallback, useState, type KeyboardEvent } from 'react';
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

/**
 * The photos of a profile, under its name (owner, 2026-12-29; before: on top, and posters lost their words). Separate
 * rounded pictures: one alone, two side by side, one large with two beside it, or one large with a block of four.
 * A picture that does not fit its frame (a poster, a flier) is shown whole on a soft blur of itself, never cut. Phones:
 * a row to swipe. More photos than places: the last one says "+N". Any picture opens the full-screen viewer.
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
  const count = photos.length;
  const show = (i: number) => {
    setAt(i);
    setOpen(true);
  };
  const step = useCallback((d: number) => setAt((i) => (i + d + count) % count), [count]);
  const alt = (i: number) => photos[i]?.caption ?? `${name}, photo ${i + 1} of ${count}`;

  // No photos yet: the page starts with the name, not with an empty box.
  if (count === 0) return null;

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  };
  // Four pictures have no even layout: three are shown and the button counts them all.
  const shown = count >= 5 ? 5 : Math.min(count, 3);
  const pair = shown === 2;
  const rest = count - shown;
  // Two posters side by side get taller frames.
  const tall = pair && photos.every((p) => p.ratio && p.ratio < 1.2);
  /** The shape of a frame from sm up, as set by the grid below. */
  const frame = (i: number) =>
    shown === 1 ? 5 / 2 : pair ? (tall ? 5 / 4 : 3 / 2) : i === 0 ? 5 / 3 : shown === 3 ? 5 / 3 : 4 / 3;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <section aria-label="Photos" className={className}>
        <div
          className={cn(
            'grid gap-2.5 sm:gap-3',
            // Phones: swipe, with the edge of the next picture in sight.
            count > 1 &&
              'max-sm:-mx-4 max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:auto-cols-[86%] max-sm:grid-flow-col max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-1',
            pair && 'sm:grid-cols-2',
            shown === 3 && 'sm:aspect-[5/2] sm:grid-cols-[2fr_1fr] sm:grid-rows-2',
            shown === 5 && 'sm:aspect-[8/3] sm:grid-cols-[2fr_1fr_1fr] sm:grid-rows-2',
          )}
        >
          {photos.slice(0, shown).map((p, i) => (
            <Tile
              key={p.url}
              photo={p}
              alt={alt(i)}
              onOpen={() => show(i)}
              big={i === 0 || pair}
              fill={fillsFrame(p.ratio, frame(i))}
              more={i === shown - 1 ? rest : 0}
              className={cn(
                'aspect-[4/3] max-sm:snap-start',
                shown === 1 && 'sm:aspect-[5/2]',
                pair && (tall ? 'sm:aspect-[5/4]' : 'sm:aspect-[3/2]'),
                shown > 2 && 'sm:aspect-auto sm:min-h-0',
                shown > 2 && i === 0 && 'sm:row-span-2',
              )}
            />
          ))}
        </div>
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

function Tile({
  photo,
  alt,
  onOpen,
  big,
  fill,
  more,
  className,
}: {
  photo: Photo;
  alt: string;
  onOpen: () => void;
  big?: boolean;
  /** Fill the frame; otherwise the whole picture on a blur of itself. */
  fill: boolean;
  /** How many photos are not on the page: said on the last picture. */
  more: number;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open photo: ${alt}${more ? `. ${more} more` : ''}`}
      className={cn(
        'group relative isolate w-full cursor-zoom-in overflow-hidden rounded-[16px] bg-line ring-1 ring-black/5 focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none sm:rounded-[20px]',
        className,
      )}
    >
      {!fill && (
        // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, only a soft background
        <img
          src={photo.thumb}
          alt=""
          aria-hidden
          draggable={false}
          className="absolute inset-0 size-full scale-125 object-cover opacity-70 blur-2xl"
        />
      )}
      {/* Phones get the 800px picture: less data and sooner on the screen. The viewer opens the large one. */}
      <picture>
        {photo.medium && <source media="(max-width: 639px)" srcSet={photo.medium} />}
        <img
          src={big ? photo.url : (photo.medium ?? photo.url)}
          alt=""
          draggable={false}
          loading={big ? 'eager' : 'lazy'}
          fetchPriority={big ? 'high' : undefined}
          className={cn(
            'absolute inset-0 size-full transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transition-none',
            fill ? 'object-cover' : 'object-contain',
          )}
        />
      </picture>
      {more > 0 && (
        <span
          aria-hidden
          className="absolute inset-0 grid place-items-center bg-[#0f3f22]/65 text-[20px] font-extrabold text-white transition-colors group-hover:bg-[#0f3f22]/75 md:text-[24px]"
        >
          +{more} {more === 1 ? 'photo' : 'photos'}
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
