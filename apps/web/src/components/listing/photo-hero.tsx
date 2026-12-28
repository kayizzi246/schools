'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useCallback, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

type Photo = { url: string; medium?: string; thumb: string; caption: string | null };

/**
 * The photos at the top of a profile (owner, 2026-12-28; before: a big one, two beside it and a thin strip that cut
 * heads off). Every picture keeps a natural 4:3 or 3:2 shape, whatever the number: one alone, two side by side, one
 * large with two beside it, or one large with a block of four. Phones: the large one, then up to three small ones.
 * "All N photos" opens the full-screen viewer; so does any picture.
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
  /** Small pictures on phones (under the large one). */
  const phoneSmall = pair ? 1 : Math.min(shown - 1, 3);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <section aria-label="Photos" className={cn('relative', className)}>
        <div
          className={cn(
            'grid gap-1.5 overflow-hidden rounded-[18px] sm:gap-2 sm:rounded-[22px]',
            shown === 1 && 'grid-cols-1',
            pair && 'grid-cols-2',
            shown === 3 && 'grid-cols-2 sm:grid-cols-[2fr_1fr] sm:grid-rows-2 sm:aspect-[5/2]',
            shown === 5 && 'grid-cols-3 sm:grid-cols-[2fr_1fr_1fr] sm:grid-rows-2 sm:aspect-[8/3]',
          )}
        >
          {photos.slice(0, shown).map((p, i) => (
            <Tile
              key={p.url}
              photo={p}
              alt={alt(i)}
              onOpen={() => show(i)}
              big={i === 0 || pair}
              className={cn(
                shown === 1 && 'aspect-[4/3] sm:aspect-[5/2]',
                pair && 'aspect-[4/3] sm:aspect-[3/2]',
                shown > 2 &&
                  (i === 0 ? 'col-span-full aspect-[4/3] sm:col-span-1 sm:row-span-2' : 'aspect-[4/3]'),
                shown > 2 && 'sm:aspect-auto sm:min-h-0',
                i > phoneSmall && 'max-sm:hidden',
              )}
            />
          ))}
        </div>
        {count > 1 && (
          <button
            type="button"
            onClick={() => show(0)}
            className="absolute right-2.5 inline-flex max-sm:top-2.5 min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-[14px] font-bold text-navy transition-colors hover:bg-page focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none sm:right-4 sm:bottom-4 sm:text-[15px]"
          >
            <Images className="size-[18px]" aria-hidden /> All {count} photos
          </button>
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

function Tile({
  photo,
  alt,
  onOpen,
  big,
  className,
}: {
  photo: Photo;
  alt: string;
  onOpen: () => void;
  big?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open photo: ${alt}`}
      className={cn(
        'group relative cursor-zoom-in overflow-hidden bg-page focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none focus-visible:ring-inset',
        className,
      )}
    >
      {/* Phones get the 800px picture: less data and sooner on the screen. The viewer opens the large one. */}
      <picture>
        {photo.medium && <source media="(max-width: 639px)" srcSet={photo.medium} />}
        <img
          src={big ? photo.url : (photo.medium ?? photo.url)}
          alt=""
          draggable={false}
          loading={big ? 'eager' : 'lazy'}
          fetchPriority={big ? 'high' : undefined}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </picture>
      <span aria-hidden className="absolute inset-0 bg-black/0 transition group-hover:bg-black/10" />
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
