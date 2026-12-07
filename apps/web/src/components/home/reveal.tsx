'use client';

import { MotionConfig, motion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Fades and lifts its children in once when they scroll into view.
 * Content is visible in the server HTML (works before JavaScript loads and for search engines); only blocks that
 * are still below the fold when the page hydrates are hidden and then animated in. Skipped entirely when the
 * user prefers reduced motion.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return; // already on screen: leave it
    el.dataset.reveal = 'pending';
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        el.dataset.reveal = 'shown';
        io.disconnect();
      },
      { rootMargin: '0px 0px -60px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn('reveal', className)} style={{ transitionDelay: `${delay}s` }}>
      {children}
    </div>
  );
}

/** Slow up-and-down float for decorative cards. Turned off when the user prefers reduced motion. */
export function Float({
  children,
  className,
  distance = 8,
  duration = 5,
}: {
  children: ReactNode;
  className?: string;
  distance?: number;
  duration?: number;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className={className}
        animate={{ y: [0, -distance, 0] }}
        transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
