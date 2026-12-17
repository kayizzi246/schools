'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Plus, Scale, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import {
  clearCompare,
  COMPARE_ADDED,
  COMPARE_HASH,
  OPEN_COMPARE,
  toggleCompare,
  useCompare,
  type CompareCategory,
} from '@/lib/compare-store';
import { cn } from '@/lib/utils';
import { CompareModal } from './compare-modal';

const NOUN: Record<CompareCategory, string> = {
  schools: 'schools',
  programmes: 'programmes',
  institutions: 'universities & colleges',
  materials: 'materials',
};
const MAX = 3;

/**
 * Compare tray. Folded, it is a small tab on the right edge of the screen (bottom corner on phones) with the count.
 * Adding an item does not open it (the owner asked for that): the tab gives a short bump so the user sees the count
 * change. A tap on the tab opens the panel; Escape, the close button or a click outside folds it again.
 */
export function CompareBar() {
  const items = useCompare();
  const [open, setOpen] = useState(false);
  const [showing, setShowing] = useState(false);
  const count = items.length;
  const panel = useRef<HTMLElement>(null);

  // A short bump of the tab each time the user adds an item (never on page load).
  const [bump, setBump] = useState(0);
  useEffect(() => {
    const onAdd = () => setBump((n) => n + 1);
    window.addEventListener(COMPARE_ADDED, onAdd);
    return () => window.removeEventListener(COMPARE_ADDED, onAdd);
  }, []);

  // The pop-up opens from any `#compare` link (header, footer, side cards), the OPEN_COMPARE event, or an address
  // ending in #compare (the old /compare page redirects there). The hash is removed again so Back works as usual.
  useEffect(() => {
    const show = () => {
      setOpen(false);
      setShowing(true);
    };
    const fromHash = () => {
      if (window.location.hash !== COMPARE_HASH) return;
      history.replaceState(null, '', window.location.pathname + window.location.search);
      show();
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest('a');
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const url = new URL(a.href, window.location.href);
      if (url.hash !== COMPARE_HASH) return;
      if (url.pathname !== window.location.pathname) return; // another page: it opens there, from the hash
      e.preventDefault();
      show();
    };
    fromHash();
    window.addEventListener(OPEN_COMPARE, show);
    window.addEventListener('hashchange', fromHash);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener(OPEN_COMPARE, show);
      window.removeEventListener('hashchange', fromHash);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      // Clicks on a card's own Compare button should not fold the panel it is about to fill.
      if (panel.current?.contains(t) || t?.closest('[data-compare-toggle]')) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const category = items[0]?.category;
  const ready = count >= 2;
  // The pop-up stays mounted while the tray folds, so it can be open with the tray closed.
  const modal = <CompareModal open={showing} onClose={() => setShowing(false)} />;
  if (!count || !category) return modal;

  if (!open)
    return (
      <>
        {modal}
        <button
          key={bump}
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            bump > 0 && 'animate-[compare-bump_.5s_ease-out] motion-reduce:animate-none',
            'fixed right-3 bottom-[calc(12px+var(--action-bar-h,0px))] z-40 inline-flex size-14 flex-col items-center justify-center gap-0.5 rounded-[14px] bg-navy text-white transition-transform hover:-translate-x-0.5 sm:top-1/2 sm:right-0 sm:bottom-auto sm:h-auto sm:w-14 sm:-translate-y-1/2 sm:rounded-r-none sm:rounded-l-[14px] sm:py-3 sm:hover:-translate-x-0.5',
          )}
          aria-label={`Open compare: ${count} of ${MAX} selected`}
          aria-expanded={false}
        >
          <Scale className="size-5 text-orange" aria-hidden />
          <span className="text-[12.5px] leading-none font-bold">
            {count}/{MAX}
          </span>
        </button>
      </>
    );

  return (
    <>
      {modal}
      <aside
        aria-label="Compare"
        ref={panel}
        className="fixed inset-x-3 bottom-[calc(12px+var(--action-bar-h,0px))] z-40 origin-bottom-right animate-[review-pop_.22s_ease-out] overflow-hidden rounded-[18px] border border-line bg-white motion-reduce:animate-none sm:inset-x-auto sm:top-1/2 sm:right-4 sm:bottom-auto sm:w-[320px] sm:-translate-y-1/2 sm:origin-right"
      >
        {/* Head */}
        <div className="flex items-center gap-3 bg-navy px-4 py-3 text-white">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange text-on-orange">
            <Scale className="size-[18px]" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[16.5px] leading-tight font-bold">Compare</p>
            <p className="truncate text-xs text-white/85">
              {items.length} of {MAX} {NOUN[category]}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid size-9 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            aria-label="Close compare"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {/* Slots (a row of three on phones would be too tight, so they stay a list) */}
        <ol className="space-y-2 p-3">
          {Array.from({ length: MAX }, (_, n) => {
            const it = items[n];
            return it ? (
              <li
                key={it.id}
                className="flex items-center gap-3 rounded-[12px] border border-line bg-page/60 py-1.5 pr-1.5 pl-3"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy text-[12.5px] font-bold text-white">
                  {n + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-[600] text-ink" title={it.name}>
                  {it.name}
                </span>
                <button
                  type="button"
                  onClick={() => toggleCompare(it)}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-white hover:text-bad"
                  aria-label={`Remove ${it.name}`}
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ) : (
              <li
                key={`empty-${n}`}
                className="flex min-h-12 items-center gap-3 rounded-[12px] border border-dashed border-line px-3 text-sm text-muted max-sm:hidden"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full border border-dashed border-muted/50">
                  <Plus className="size-3.5" aria-hidden />
                </span>
                Add {n === 1 ? 'one more to compare' : 'another (optional)'}
              </li>
            );
          })}
        </ol>

        {/* Actions */}
        <div className="flex items-center gap-2 border-t border-line px-3 py-3">
          <button
            type="button"
            onClick={clearCompare}
            className="min-h-11 rounded-[9px] px-3 text-sm font-semibold text-muted hover:bg-page hover:text-ink"
          >
            Clear
          </button>
          {ready ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setShowing(true);
              }}
              className={cn(buttonVariants({ variant: 'primary', size: 'sm' }), 'ml-auto gap-1.5')}
            >
              Compare now <ArrowRight className="size-4" aria-hidden />
            </button>
          ) : (
            <p className="ml-auto text-right text-xs text-muted">Pick at least 2 to compare</p>
          )}
        </div>
      </aside>
    </>
  );
}
