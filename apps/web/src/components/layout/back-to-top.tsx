'use client';

import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Round "Back to top" button, bottom right, once the page has scrolled more than a screen. On phones it sits
 * above the Compare button and the profile's action bar.
 */
export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      setShow(window.scrollY > window.innerHeight * 1.2);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const top = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  return (
    <button
      type="button"
      onClick={top}
      aria-label="Back to top"
      title="Back to top"
      className={cn(
        'fixed right-3 bottom-[calc(80px+var(--action-bar-h,0px))] z-30 grid size-12 place-items-center rounded-full bg-navy text-white ring-1 ring-white/20 transition-[opacity,transform] duration-200 hover:bg-navy-deep focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/40 sm:right-6 sm:bottom-6',
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none invisible translate-y-3 opacity-0',
      )}
    >
      <ArrowUp className="size-5" aria-hidden />
    </button>
  );
}
