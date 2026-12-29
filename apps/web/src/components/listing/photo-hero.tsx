'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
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

/** The shape of the large picture, about: 4/3 on phones, 3/2 on tablets, 5/3 on laptops. */
const FRAME = 1.5;

/**
 * The photos of a profile like a product gallery (owner, 2026-12-29; before: a grid of pictures): one large picture to
 * swipe or step through, and the small ones in a row under it. A picture that does not fit the frame (a poster, a
 * flier) is shown whole on a soft blur of itself, never cut. A tap on the large one opens the full-screen viewer.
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
  const count = photos.length;
  const stage = useRef<HTMLUListElement>(null);
  const thumbs = useRef<HTMLUListElement>(null);
  /** Brings a picture to the front; the scroll itself then sets `at`. */
  const show = (i: number, smooth = true) => {
    const el = stage.current;
    if (!el) return;
    const still = !smooth || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: still ? 'auto' : 'smooth' });
  };
  // The small picture of the one in front stays in sight. Only the row moves, never the page.
  useEffect(() => {
    const row = thumbs.current;
    const el = row?.children[at] as HTMLElement | undefined;
    if (row && el) row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.clientWidth) / 2 });
  }, [at]);
  const step = useCallback((d: number) => setAt((i) => (i + d + count) % count), [count]);
  const alt = (i: number) => photos[i]?.caption ?? `${name}, photo ${i + 1} of ${count}`;

  // No photos yet: the page starts with the name, not with an empty box.
  if (count === 0) return null;

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  };
  // Only posters: a higher frame, so their words can be read.
  const tall = photos.every((p) => p.ratio && p.ratio < 0.9);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) show(at, false); // closed on another picture: that one is in front
      }}
    >
      <section aria-label="Photos" className={cn('min-w-0', className)}>
        <div className="group/stage relative isolate overflow-hidden rounded-[18px] bg-line ring-1 ring-black/5 sm:rounded-[20px]">
          <ul
            ref={stage}
            onScroll={(e) => {
              const el = e.currentTarget;
              if (!open && el.clientWidth) setAt(Math.round(el.scrollLeft / el.clientWidth));
            }}
            className={cn(
              'flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
              tall ? 'aspect-[4/5] sm:aspect-[4/3]' : 'aspect-[4/3] sm:aspect-[3/2] lg:aspect-[5/3]',
            )}
          >
            {photos.map((p, i) => (
              <li
                key={p.url}
                aria-hidden={i !== at}
                className="h-full w-full shrink-0 snap-center snap-always"
              >
                <Slide
                  photo={p}
                  alt={alt(i)}
                  first={i === 0}
                  near={Math.abs(i - at) <= 1}
                  current={i === at}
                  onOpen={() => {
                    setAt(i);
                    setOpen(true);
                  }}
                />
              </li>
            ))}
          </ul>
          <span
            aria-hidden
            className="pointer-events-none absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white/95 text-navy"
          >
            <Expand className="size-[18px]" />
          </span>
          {count > 1 && (
            <>
              <StageBtn side="left" hidden={at === 0} onClick={() => show(at - 1)} />
              <StageBtn side="right" hidden={at === count - 1} onClick={() => show(at + 1)} />
              <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-[#06140c]/75 px-3 py-1 text-[14px] font-semibold text-white tabular-nums">
                <span className="sr-only">Photo </span>
                {at + 1} / {count}
              </span>
            </>
          )}
        </div>
        {count > 1 && (
          <ul
            ref={thumbs}
            aria-label="Choose a photo"
            className="relative mt-2 flex gap-2 overflow-x-auto p-1 [scrollbar-width:none] sm:mt-2.5 sm:gap-2.5 [&::-webkit-scrollbar]:hidden"
          >
            {photos.map((p, i) => (
              <li key={p.url} className="shrink-0">
                <button
                  type="button"
                  onClick={() => show(i)}
                  aria-label={`Photo ${i + 1}${p.caption ? `: ${p.caption}` : ''}`}
                  aria-current={i === at}
                  className={cn(
                    'block h-14 w-[74px] cursor-pointer overflow-hidden rounded-[10px] bg-line ring-2 transition-shadow focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none sm:h-[72px] sm:w-24 sm:rounded-[12px]',
                    i === at ? 'ring-navy' : 'ring-transparent hover:ring-line',
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- storage thumbnail */}
                  <img src={p.thumb} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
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

/** One large picture. Those further away load when they come near. */
function Slide({
  photo,
  alt,
  first,
  near,
  current,
  onOpen,
}: {
  photo: Photo;
  alt: string;
  first: boolean;
  near: boolean;
  current: boolean;
  onOpen: () => void;
}) {
  const fill = fillsFrame(photo.ratio, FRAME);
  return (
    <button
      type="button"
      onClick={onOpen}
      tabIndex={current ? undefined : -1}
      aria-label={`Open photo: ${alt}`}
      className="relative isolate block size-full cursor-zoom-in overflow-hidden focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none focus-visible:ring-inset"
    >
      {!fill && (
        // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, only a soft background
        <img
          src={photo.thumb}
          alt=""
          aria-hidden
          draggable={false}
          loading={near ? 'eager' : 'lazy'}
          className="absolute inset-0 -z-10 size-full scale-125 object-cover opacity-70 blur-2xl"
        />
      )}
      {/* Phones get the 800px picture: less data and sooner on the screen. The viewer opens the large one. */}
      <picture>
        {photo.medium && <source media="(max-width: 639px)" srcSet={photo.medium} />}
        <img
          src={photo.url}
          alt=""
          draggable={false}
          loading={first || near ? 'eager' : 'lazy'}
          fetchPriority={first ? 'high' : undefined}
          className={cn('absolute inset-0 size-full', fill ? 'object-cover' : 'object-contain')}
        />
      </picture>
      {photo.caption && (
        <span
          aria-hidden
          className="absolute bottom-3 left-3 max-w-[65%] truncate rounded-full bg-[#06140c]/75 px-3 py-1 text-[14px] font-semibold text-white"
        >
          {photo.caption}
        </span>
      )}
    </button>
  );
}

/** Arrows on the large picture. Phones swipe. */
function StageBtn({
  side,
  hidden,
  onClick,
}: {
  side: 'left' | 'right';
  hidden: boolean;
  onClick: () => void;
}) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={hidden}
      aria-label={side === 'left' ? 'Previous photo' : 'Next photo'}
      className={cn(
        'absolute top-1/2 hidden size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/95 text-navy transition-opacity hover:bg-white focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none disabled:cursor-default disabled:opacity-0 sm:grid',
        side === 'left' ? 'left-3' : 'right-3',
      )}
    >
      <Icon className="size-6" aria-hidden />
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
