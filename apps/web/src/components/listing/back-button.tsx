'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * "Back" above a profile's photos (owner, 2026-12-12). Goes back in the browser when the visitor came from a page on
 * this site (e.g. the results list, keeping its filters); otherwise it opens the category list (`fallback`).
 * A real link, so it also works before JavaScript loads.
 * It sticks near the top while the page scrolls and turns deep green once stuck (owner, 2026-12-18).
 */
export function BackButton({ fallback, label }: { fallback: string; label: string }) {
  const router = useRouter();
  const mark = useRef<HTMLSpanElement>(null);
  const [stuck, setStuck] = useState(false);
  // A 1px mark where the button starts: once it has scrolled out of view, the button is stuck.
  useEffect(() => {
    const el = mark.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) =>
      setStuck(!e!.isIntersecting && e!.boundingClientRect.top < 0),
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <span ref={mark} aria-hidden className="block h-px" />
      <div className="sticky top-[calc(var(--header-offset)+10px)] z-30 -mt-px w-fit">
        <Link
          href={fallback}
          onClick={(e) => {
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
            'inline-flex min-h-11 items-center gap-2 rounded-[9px] border px-3.5 text-[14px] font-semibold transition-[background-color,color,border-color,box-shadow] duration-300 focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/30 focus-visible:outline-none',
            stuck
              ? 'border-navy bg-navy text-white shadow-[0_10px_24px_-10px_rgb(5_42_27/0.55)] hover:bg-navy-deep'
              : 'border-line bg-white text-ink hover:border-navy/35 hover:bg-page',
          )}
        >
          <ArrowLeft className={cn('size-4', stuck && 'text-[#ffc46e]')} aria-hidden /> {label}
        </Link>
      </div>
    </>
  );
}
