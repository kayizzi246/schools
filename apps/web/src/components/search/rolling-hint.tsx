'use client';

import { useEffect, useState } from 'react';

/**
 * Short hints that take turns inside an empty search box (one slides up as the last fades out), so the
 * placeholder always fits, even on a 360px phone. Shows only the first hint when the user prefers less motion.
 * Decorative: the input keeps its own label and placeholder for screen readers.
 */
export function RollingHint({ hints, show }: { hints: string[]; show: boolean }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!show || hints.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setAt((i) => (i + 1) % hints.length), 2600);
    return () => window.clearInterval(t);
  }, [show, hints.length]);
  if (!show) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 right-3 left-10 flex items-center overflow-hidden"
    >
      <span
        key={at}
        className="truncate text-[18px] font-normal lg:max-xl:text-[16px] text-[#111111] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-3 motion-safe:duration-500"
      >
        {hints[at]}
      </span>
    </span>
  );
}
