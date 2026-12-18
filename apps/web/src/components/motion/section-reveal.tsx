'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Home page sections fade and rise into place as they scroll into view (owner, 2026-12-18; the rest of the site
 * stays still, see Reveal). CSS only, no animation library. The section is visible in the server HTML: it is hidden
 * only after the page starts, and only if it is still below the screen, so nothing flashes and nothing is lost
 * without JavaScript. Off with "reduce motion".
 */
export function SectionReveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'shown' | 'waiting' | 'in'>('shown');

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return; // already on screen
    setState('waiting');
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState('in');
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        state !== 'shown' && 'transition-[opacity,translate] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
        state === 'waiting' && 'translate-y-6 opacity-0',
        state === 'in' && 'translate-y-0 opacity-100',
        className,
      )}
    >
      {children}
    </div>
  );
}
