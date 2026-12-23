'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useCallback, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Up to 3 pictures at the top (one large, two stacked beside it) and 5 in the row under them. Phones: 1 + 4. */
const TOP = 3;
const ROW = 5;
const PHONE_SMALL = 4;

type Photo = { url: string; medium?: string; thumb: string; caption: string | null };

/**
 * The cover photos at the top of a profile, as a still grid (owner, 2026-12-23; before: a moving carousel): one large
 * picture with two stacked beside it, and a row of five smaller ones under them. The last one shown says "+N photos"
 * when there are more. Phones: the large picture, then one row of four. Any picture opens a full-screen viewer.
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
  const side = photos.slice(1, TOP);
  const row = photos.slice(TOP, TOP + ROW);
  const shown = 1 + side.length + row.length;
  const phoneSmall = Math.min(count - 1, PHONE_SMALL);
  /** "+N photos" on the last picture shown: it and every picture after it. */
  const more = (last: number) => (count > last + 1 ? count - last : 0);
  const tile = (i: number, extra: string) => (
    <Tile
      key={photos[i]!.url}
      photo={photos[i]!}
      alt={alt(i)}
      onOpen={() => show(i)}
      className={extra}
      phoneMore={i === phoneSmall ? more(phoneSmall) : 0}
      wideMore={i === shown - 1 ? more(shown - 1) : 0}
      hideOnPhone={i > phoneSmall}
    />
  );

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <section
        aria-label="Photos"
        style={{ '--pc': Math.max(phoneSmall, 1), '--rc': Math.max(row.length, 1) } as CSSProperties}
        className={cn(
          'grid grid-cols-[repeat(var(--pc),minmax(0,1fr))] gap-1.5 sm:flex sm:flex-col sm:gap-2',
          className,
        )}
      >
        <div
          className={cn(
            'contents sm:grid sm:h-[360px] sm:gap-2 lg:h-[420px]',
            side.length > 0 && 'sm:grid-cols-[2fr_1fr]',
            side.length > 1 && 'sm:grid-rows-2',
          )}
        >
          <Tile
            photo={photos[0]!}
            alt={alt(0)}
            onOpen={() => show(0)}
            eager
            big
            className={cn(
              'col-span-full h-[230px] min-[420px]:h-[260px] sm:col-span-1 sm:h-auto',
              side.length > 1 && 'sm:row-span-2',
            )}
            phoneMore={0}
            wideMore={shown === 1 ? more(0) : 0}
            hideOnPhone={false}
          />
          {side.map((_, k) => tile(1 + k, 'aspect-[4/3] sm:aspect-auto'))}
        </div>
        {row.length > 0 && (
          <div className="contents sm:grid sm:h-[110px] sm:grid-cols-[repeat(var(--rc),minmax(0,1fr))] sm:gap-2 lg:h-[130px]">
            {row.map((_, k) => tile(TOP + k, 'aspect-[4/3] sm:aspect-auto'))}
          </div>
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
  eager,
  big,
  className,
  phoneMore,
  wideMore,
  hideOnPhone,
}: {
  photo: Photo;
  alt: string;
  onOpen: () => void;
  eager?: boolean;
  big?: boolean;
  className?: string;
  /** "+N photos" over this picture on phones / from sm up (0 = none). */
  phoneMore: number;
  wideMore: number;
  hideOnPhone: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={phoneMore || wideMore ? `Show all photos (${alt})` : `Open photo: ${alt}`}
      className={cn(
        'group relative cursor-zoom-in overflow-hidden rounded-[10px] bg-page focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none focus-visible:ring-inset',
        hideOnPhone && 'max-sm:hidden',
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
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </picture>
      <span aria-hidden className="absolute inset-0 bg-black/0 transition group-hover:bg-black/10" />
      {phoneMore > 0 && <More n={phoneMore} className="sm:hidden" />}
      {wideMore > 0 && <More n={wideMore} className="max-sm:hidden" />}
    </button>
  );
}

/** The dark cover with "+N photos" on the last picture shown. */
function More({ n, className }: { n: number; className: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'absolute inset-0 grid place-items-center bg-black/55 px-1 text-center text-[15px] font-bold text-white underline underline-offset-2 sm:text-[17px]',
        className,
      )}
    >
      +{n} photos
    </span>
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
