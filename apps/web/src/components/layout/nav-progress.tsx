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

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
