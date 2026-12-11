'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * The fees-and-actions strip on a profile. On laptops and desktops it sticks under the site header while the
 * page scrolls, and publishes its height as --strip-h so the side list, the enquiry card and section jumps
 * line up below it. On phones it scrolls away like anything else.
 */
export function StickyStrip({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const wide = window.matchMedia('(min-width: 1024px)');
    const set = () => root.style.setProperty('--strip-h', wide.matches ? `${el.offsetHeight}px` : '0px');
    const ro = new ResizeObserver(set);
    ro.observe(el);
    wide.addEventListener('change', set);
    set();
    return () => {
      ro.disconnect();
      wide.removeEventListener('change', set);
      root.style.removeProperty('--strip-h');
    };
  }, []);

  return (
    <section
      ref={ref}
      className={cn(
        'lg:sticky lg:top-[var(--header-offset)] lg:transition-[top] lg:duration-300 lg:z-20',
        className,
      )}
      {...rest}
    >
      {children}
    </section>
  );
}
