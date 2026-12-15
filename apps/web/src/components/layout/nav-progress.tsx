'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';

/**
 * Thin orange bar at the top of the screen that starts the moment a link is tapped and finishes when the new page is
 * on screen. On slow phones a page can take a few seconds to arrive; without this the tap looks ignored.
 */
function Bar() {
  const path = usePathname();
  const params = useSearchParams();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Start on a tap of an internal link that goes to another page.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      // Capture phase: Next's <Link> cancels the click (it navigates itself), so a bubbling listener would never see it.
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page / #anchor
      clearTimeout(timer.current);
      setState('busy');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // The new page is here: fill the bar, then hide it.
  useEffect(() => {
    setState((s) => (s === 'busy' ? 'done' : s));
    timer.current = setTimeout(() => setState('idle'), 350);
    return () => clearTimeout(timer.current);
  }, [path, params]);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px]"
      style={{ opacity: state === 'idle' ? 0 : 1, transition: 'opacity 200ms' }}
    >
      <div
        className="h-full bg-orange"
        style={{
          width: state === 'idle' ? '0%' : state === 'busy' ? '85%' : '100%',
          transition:
            state === 'busy'
              ? 'width 6s cubic-bezier(0.1, 0.7, 0.2, 1)'
              : state === 'done'
                ? 'width 200ms'
                : 'none',
        }}
      />
    </div>
  );
}

/**
 * Next 15.5 sometimes misses that the data of the next page has arrived (when the server answers fast) and stays on
 * the old page for good: a search, a removed filter or a link that seems to do nothing. Any React update makes it look
 * again, so this makes a few tiny ones each time page data (?_rsc=) has finished loading.
 * Remove it when a newer Next version passes e2e "a name search on the same page always finishes" without it.
 */
function NavNudge() {
  const [, nudge] = useState(0);
  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined') return;
    const timers = new Set<number>();
    const seen = new PerformanceObserver((list) => {
      if (!list.getEntries().some((e) => e.name.includes('_rsc='))) return;
      for (const ms of [0, 60, 200, 500, 1200]) {
        const t = window.setTimeout(() => {
          timers.delete(t);
          nudge((n) => n + 1);
        }, ms);
        timers.add(t);
      }
    });
    seen.observe({ type: 'resource' });
    return () => {
      seen.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);
  return null;
}

export function NavProgress() {
  return (
    <>
      <NavNudge />
      <Suspense fallback={null}>
        <Bar />
      </Suspense>
    </>
  );
}
