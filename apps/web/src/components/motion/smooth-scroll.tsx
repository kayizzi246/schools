'use client';

import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useEffect } from 'react';

/**
 * Gentle smooth scrolling on the public site (Lenis). Off with reduced motion and on touch screens (native
 * scrolling there is already smooth). Scrollable pop-ups opt out with `data-lenis-prevent`.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    const lenis = new Lenis({
      duration: 1.05,
      anchors: { offset: -96 },
      prevent: (n) => n.closest('[role="dialog"],[data-radix-popper-content-wrapper]') !== null,
    });
    let id = requestAnimationFrame(function raf(t) {
      lenis.raf(t);
      id = requestAnimationFrame(raf);
    });
    return () => {
      cancelAnimationFrame(id);
      lenis.destroy();
    };
  }, []);
  return null;
}
