'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { categoryOfPath } from '@/lib/search-url';

/** Pages worth loading ahead: the search pages (and their sections) and the main information pages. */
const PAGES = new Set(['/', '/bursaries', '/for-schools', '/how-it-works']);
const worth = (path: string) => PAGES.has(path) || categoryOfPath(path) !== null;

/**
 * Loads a page the moment the pointer rests on its link, a finger touches it or the keyboard focuses it, so it is
 * usually ready by the time the click lands (owner, 2026-12-14: "make it load first"). Search pages only: profiles
 * are left alone, so hovering a result does not count as a profile visit. Each page is asked for once per visit.
 */
export function IntentPrefetch() {
  const router = useRouter();
  useEffect(() => {
    const done = new Set<string>();
    const go = (e: Event) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !worth(url.pathname)) return;
      const href = url.pathname + url.search;
      if (done.has(href) || href === location.pathname + location.search) return;
      done.add(href);
      router.prefetch(href);
    };
    const opts = { passive: true, capture: true } as const;
    document.addEventListener('pointerover', go, opts);
    document.addEventListener('touchstart', go, opts);
    document.addEventListener('focusin', go, opts);
    return () => {
      document.removeEventListener('pointerover', go, opts);
      document.removeEventListener('touchstart', go, opts);
      document.removeEventListener('focusin', go, opts);
    };
  }, [router]);
  return null;
}
