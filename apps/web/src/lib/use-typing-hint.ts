'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Types example searches into an empty box's placeholder one after another ("Try: Primary boarding"), then deletes
 * them. Runs while `run` is true (usually: the box is empty and not focused). It writes the placeholder straight onto
 * the input, so the component around it does not re-render on every letter (keeps slow phones smooth). Shows the
 * plain hint before JavaScript loads and with reduced motion.
 */
export function useTypingHint(
  ref: RefObject<HTMLInputElement | null>,
  hint: string,
  prefix: string,
  examples: string[],
  run: boolean,
  delay = 0,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.placeholder = hint;
    if (!run || examples.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let i = 0;
    let n = 0;
    let back = false;
    let t: ReturnType<typeof setTimeout>;
    const show = (text: string) => {
      el.placeholder = text;
    };
    const tick = () => {
      const ex = examples[i % examples.length]!;
      if (!back) {
        n++;
        show(prefix + ex.slice(0, n));
        if (n >= ex.length) {
          back = true;
          t = setTimeout(tick, 1600);
          return;
        }
        t = setTimeout(tick, 75);
      } else {
        n--;
        show(n > 0 ? prefix + ex.slice(0, n) : hint);
        if (n <= 0) {
          back = false;
          i++;
          t = setTimeout(tick, 900);
          return;
        }
        t = setTimeout(tick, 35);
      }
    };
    t = setTimeout(tick, Math.max(0, 1200 + delay));
    return () => {
      clearTimeout(t);
      el.placeholder = hint;
    };
  }, [ref, hint, prefix, examples, run, delay]);
}
