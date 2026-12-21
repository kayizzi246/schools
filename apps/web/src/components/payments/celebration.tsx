'use client';

import { useEffect, useRef, useState } from 'react';
import { PartyPopper, X } from 'lucide-react';
import { onCelebrate } from '@/lib/celebrate';

const COLORS = ['#f39c32', '#2a7a4f', '#ffc46e', '#7cc4ff', '#ff9db0', '#6ee7a0'];
const SHOW_MS = 6000;

/** Paper pieces that burst from the middle and fall; numbers from the index, so nothing random at render. */
const PIECES = Array.from({ length: 70 }, (_, i) => ({
  '--x': `${((i * 37) % 100) - 50}vw`,
  '--up': `${-12 - ((i * 53) % 34)}vh`,
  '--turn': `${(i % 2 ? 1 : -1) * (360 + ((i * 71) % 540))}deg`,
  background: COLORS[i % COLORS.length],
  animationDuration: `${2.4 + (i % 7) * 0.25}s`,
  animationDelay: `${(i % 5) * 0.06}s`,
})) as React.CSSProperties[];

/**
 * After a successful payment and "Continue" (owner, 2026-12-21): congratulations over the page the person goes on to.
 * It never blocks the page and goes away by itself. Lives in the root layout, so it stays while the page changes.
 */
export function Celebration() {
  const [shown, setShown] = useState<{ text: string; id: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => onCelebrate((text) => setShown({ text, id: Date.now() })), []);
  useEffect(() => {
    if (!shown) return;
    // A popover sits above everything, also above the open "My pass" pop-up.
    ref.current?.showPopover?.();
    const t = window.setTimeout(() => setShown(null), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [shown]);

  if (!shown) return null;
  return (
    <div
      key={shown.id}
      ref={ref}
      popover="manual"
      className="pointer-events-none fixed inset-0 z-[100] m-0 grid size-full max-h-none max-w-none place-items-center overflow-hidden border-0 bg-transparent p-4"
    >
      <div aria-hidden className="absolute inset-0 motion-reduce:hidden">
        {PIECES.map((style, i) => (
          <span key={i} className="celebrate-piece" style={style} />
        ))}
      </div>
      <div
        role="status"
        className="pointer-events-auto relative w-full max-w-[400px] animate-[review-pop_260ms_cubic-bezier(0.23,1,0.32,1)] rounded-[26px] bg-white px-6 py-7 text-center text-ink shadow-[0_30px_80px_rgb(5_42_27/0.35)] ring-1 ring-line motion-reduce:animate-none"
      >
        <button
          type="button"
          onClick={() => setShown(null)}
          aria-label="Close"
          className="absolute top-2 right-2 grid size-11 cursor-pointer place-items-center rounded-full text-muted hover:bg-page"
        >
          <X className="size-5" aria-hidden />
        </button>
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#fdf0df] text-orange-text">
          <PartyPopper className="size-8" aria-hidden />
        </span>
        <p className="mt-3 text-[26px] leading-tight font-[800] tracking-tight text-navy">Congratulations!</p>
        <p className="mt-1.5 text-[16px]">{shown.text}</p>
      </div>
    </div>
  );
}
