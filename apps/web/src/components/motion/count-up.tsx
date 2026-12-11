'use client';

import NumberFlow from '@number-flow/react';
import { useEffect, useRef, useState } from 'react';

/**
 * A number that rolls up from 0 when it first comes into view (NumberFlow; it respects reduced motion).
 * Server-rendered HTML already shows the real number, so nothing is lost without JavaScript.
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setShown(0);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setShown(value);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [value]);
  return (
    <span ref={ref} className={className}>
      {shown === null ? (
        value.toLocaleString('en-UG')
      ) : (
        <NumberFlow value={shown} locales="en-UG" respectMotionPreference willChange />
      )}
    </span>
  );
}
