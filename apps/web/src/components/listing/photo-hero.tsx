'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useCallback, useState, type KeyboardEvent } from 'react';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

type Photo = { url: string; thumb: string; caption: string | null };

/**
 * Tall photo hero at the top of a profile: one large picture and up to four smaller ones beside it
 * (phones: one picture with a counter). Any picture opens a full-screen viewer with next / previous.
 */
export function PhotoHero({
  name,
  photos,
  className = 'mt-4',
  cover,
}: {
  name: string;
  photos: Photo[];
  className?: string;
  /** A shorter strip as the cover at the top of a profile. */
  cover?: boolean;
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

  if (count === 0)
    return (
      <div
        aria-hidden
        className={cn(
          className,
          'grid place-items-center rounded-[20px] bg-navy font-display text-6xl font-extrabold text-white/25',
          cover ? 'h-[160px] sm:h-[200px]' : 'h-[260px] sm:h-[340px] lg:h-[420px]',
        )}
      >
        {initials(name)}
      </div>
    );

  // Cover: one big picture and two stacked beside it; otherwise up to four beside it.
  const side = photos.slice(1, cover ? 3 : 5);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <section aria-label="Photos" className={cn('relative', className)}>
        <div
          className={cn(
            'grid gap-2 overflow-hidden rounded-[20px]',
            'grid-rows-[minmax(0,1fr)]',
            cover ? 'h-[280px] sm:h-[380px] lg:h-[460px]' : 'h-[280px] sm:h-[380px] lg:h-[480px]',
            side.length > 0 &&
              (cover
                ? 'md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'
                : 'md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'),
          )}
        >
          <HeroTile photo={photos[0]!} alt={alt(0)} onOpen={() => show(0)} eager />
          {side.length > 0 && (
            <div
              className={cn(
                'hidden min-h-0 gap-2 md:grid',
                cover
                  ? side.length > 1 && 'grid-rows-[minmax(0,1fr)_minmax(0,1fr)]'
                  : side.length > 1 && 'grid-cols-2',
                !cover && side.length > 2 && 'grid-rows-2',
              )}
            >
              {side.map((p, i) => (
                <HeroTile
                  key={p.url}
                  photo={p}
                  alt={alt(i + 1)}
                  onOpen={() => show(i + 1)}
                  className={!cover && side.length === 3 && i === 0 ? 'row-span-2' : undefined}
                />
              ))}
            </div>
          )}
        </div>
        {count > 1 && (
          <button
            type="button"
            onClick={() => show(0)}
            className="absolute right-3 bottom-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white/95 px-4 text-[14px] font-bold text-navy hover:bg-white focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none"
          >
            <Images className="size-4" aria-hidden />
            <span className="md:hidden">1 / {count}</span>
            <span className="max-md:hidden">{cover ? `1 / ${count}` : `Show all ${count} photos`}</span>
          </button>
        )}
      </section>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#06140c]/95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          onKeyDown={onKey}
          className="fixed inset-0 z-[61] flex flex-col p-3 text-white outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:p-6"
        >
          <div className="flex items-center gap-3">
            <Dialog.Title className="min-w-0 flex-1 truncate font-display text-[16px] font-bold">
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
  alt,
  onOpen,
  eager,
  className,
}: {
  photo: Photo;
  alt: string;
  onOpen: () => void;
  eager?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open photo: ${alt}`}
      className={cn(
        'group relative block h-full min-h-0 w-full cursor-zoom-in overflow-hidden bg-page focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none focus-visible:ring-inset',
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- storage URL, already sized */}
      <img
        src={photo.url}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
      />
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
