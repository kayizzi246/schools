'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * The dark pill behind the picked tab; it slides to the next one. Put it inside the tab list (which must be
 * `relative isolate`) before the tabs, with `active` = the key of the picked tab. Until it is measured the tab keeps its own colour:
 * `bg-navy peer-data-ready/pill:bg-transparent`. Plain CSS, so no animation library on public pages.
 */
export function SlidePill({ active, className }: { active: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  /** No sliding in on the first paint. */
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const list = ref.current?.parentElement;
    if (!list) return;
    const measure = () => {
      const tab = list.querySelector<HTMLElement>('[aria-selected="true"],[aria-pressed="true"]');
      if (tab) setBox({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    const raf = requestAnimationFrame(() => setReady(true));
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [active]);
  return (
    <span
      ref={ref}
      aria-hidden
      data-ready={box ? '' : undefined}
      style={box ?? undefined}
      className={cn(
        'peer/pill pointer-events-none absolute rounded-full bg-navy',
        !box && 'invisible',
        ready &&
          'transition-[left,width] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none',
        className,
      )}
    />
  );
}
