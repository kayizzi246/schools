'use client';

import { useEffect, useState } from 'react';

/**
 * Placeholder that types example searches one after another ("Try: Primary boarding"), then deletes them. Runs while
 * `run` is true (usually: the box is empty and not focused); shows the plain hint before JavaScript loads and with
 * reduced motion.
 */
export function useTypingHint(hint: string, prefix: string, examples: string[], run: boolean, delay = 0) {
  const [text, setText] = useState(hint);
  useEffect(() => {
    setText(hint);
    if (!run || examples.length === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let i = 0;
    let n = 0;
    let back = false;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const ex = examples[i % examples.length]!;
      if (!back) {
        n++;
        setText(prefix + ex.slice(0, n));
        if (n >= ex.length) {
          back = true;
          t = setTimeout(tick, 1600);
          return;
        }
        t = setTimeout(tick, 75);
      } else {
        n--;
        setText(n > 0 ? prefix + ex.slice(0, n) : hint);
        if (n <= 0) {
          back = false;
          i++;
          t = setTimeout(tick, 900);
          return;
        }
        t = setTimeout(tick, 35);
      }
    };
    t = setTimeout(tick, 1200 + delay);
    return () => clearTimeout(t);
  }, [hint, prefix, examples, run, delay]);
  return text;
}
