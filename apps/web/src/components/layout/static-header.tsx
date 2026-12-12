'use client';

import { useEffect } from 'react';

/**
 * On pages that render this (the search pages), the site header scrolls away with the page and does not come back
 * on scroll up (owner, 2026-12-12); the search bar sticks to the top edge instead. Sets `data-header-static` on
 * <html> while the page is open (see globals.css).
 */
export function StaticHeader() {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-header-static', '');
    return () => root.removeAttribute('data-header-static');
  }, []);
  return null;
}
