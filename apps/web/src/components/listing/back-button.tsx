'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { categoryOfPath } from '@/lib/search-url';
import { cn } from '@/lib/utils';

/**
 * "Back" above a profile's photos (owner, 2026-12-12). Goes back in the browser when the visitor came from a page on
 * this site (e.g. the results list, keeping its filters); otherwise it opens the category list (`fallback`).
 * A real link, so it also works before JavaScript loads.
 * Once scrolled past it floats at the window's left edge, deep green (owner, 2026-12-18): the whole button in the
 * empty space left of the content on wide screens, a round arrow where there is no room; on phones a round arrow at
 * the bottom left, mirroring "Back to top" on the right, so it never covers the text being read.
 */
export function BackButton({ fallback, label }: { fallback: string; label: string }) {
  const router = useRouter();
  const mark = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  // Is there room left of the content for the whole button? Otherwise it shrinks to a round arrow.
  const [roomy, setRoomy] = useState(false);
  // The button's place on the page: once it has scrolled out of view, the button floats at the window's left.
  useEffect(() => {
    const el = mark.current;
    if (!el) return;
    const measure = () => setRoomy(el.getBoundingClientRect().left >= 196);
    const io = new IntersectionObserver(([e]) => {
      setStuck(!e!.isIntersecting && e!.boundingClientRect.top < 0);
      measure();
    });
    io.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      io.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  const compact = stuck && !roomy;
  return (
    // Keeps the button's space when it floats, so the page does not jump.
    <div ref={mark} className="min-h-11">
      <Link
        href={fallback}
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
        onClick={(e) => {
          // The last list of this tab. (document.referrer stays empty while Next.js changes pages.)
          let list: string | null = null;
          try {
            list = sessionStorage.getItem(`last-list:${categoryOfPath(fallback.split('?')[0]!)}`);
          } catch {
            /* private window */
          }
          if (list) {
            e.preventDefault();
            return router.push(list);
          }
          let sameSite = false;
          try {
            sameSite = Boolean(document.referrer) && new URL(document.referrer).origin === location.origin;
          } catch {
            sameSite = false;
          }
          if (sameSite && window.history.length > 1) {
            e.preventDefault();
            router.back();
          }
        }}
        className={cn(
          'inline-flex min-h-11 items-center gap-2 rounded-[9px] border text-[15px] font-semibold transition-[background-color,color,border-color,box-shadow] duration-300 focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/30 focus-visible:outline-none',
          stuck
            ? 'fixed left-3 z-30 max-sm:bottom-[calc(80px+var(--action-bar-h,0px))] sm:top-[calc(var(--header-offset)+12px)] animate-in border-navy bg-navy text-white shadow-[0_10px_24px_-10px_rgb(5_42_27/0.55)] fade-in-0 slide-in-from-left-2 hover:bg-navy-deep'
            : 'border-line bg-white px-3.5 text-ink hover:border-navy/35 hover:bg-page',
          stuck && (compact ? 'size-11 justify-center rounded-full p-0 max-sm:size-12' : 'px-3.5'),
        )}
      >
        <ArrowLeft className={cn('size-4', stuck && 'text-[#ffc46e]', compact && 'size-5')} aria-hidden />
        {!compact && label}
      </Link>
    </div>
  );
}
