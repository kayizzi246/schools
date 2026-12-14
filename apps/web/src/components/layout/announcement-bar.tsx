'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';

// Bumped 2026-12-10 so everyone sees the bar again after the redesign (closing it hides it until the next bump).
const KEY = 'announce:list-free:closed:2';

/**
 * Strip above the header in a green-to-orange gradient (owner's reference, 2026-12-14): an outlined "Free listing"
 * pill with a sparkle, the message in white and an underlined "List now" with an arrow; the whole line is one link.
 * The middle (where the text sits) stays dark enough for white text. Dismissible. Keep the message true (no invented
 * offers). Shown on the home page only.
 */
export function AnnouncementBar() {
  const path = usePathname();
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    try {
      setClosed(localStorage.getItem(KEY) === '1');
    } catch {
      /* private mode: just show it */
    }
  }, []);
  // Home page only (owner, 2026-12-14).
  if (closed || path !== '/') return null;
  return (
    <div className="relative bg-[linear-gradient(90deg,#0f3f22_0%,#17592f_30%,#5f5a1f_62%,#c76b12_85%,#f39c32_100%)] text-white">
      <div className="container-page flex min-h-11 items-center justify-center py-1.5 pr-12 pl-10">
        <Link
          href="/register?type=SCHOOL_ADMIN"
          className="group inline-flex min-h-9 min-w-0 items-center gap-2.5 text-[13.5px] [text-shadow:0_1px_2px_rgb(0_0_0/0.25)] sm:gap-3 sm:text-[14.5px]"
        >
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-white/90 px-2.5 py-1 font-bold">
            Free listing <Sparkles className="size-3.5" aria-hidden />
          </span>
          <span className="min-w-0 truncate font-medium">
            <span className="sm:hidden">List your school today</span>
            <span className="hidden sm:inline">List your school, verified within 2 working days</span>
          </span>
          <span className="hidden shrink-0 items-center gap-1 font-bold underline underline-offset-4 sm:inline-flex">
            List now
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </Link>
      </div>
      <button
        type="button"
        onClick={() => {
          setClosed(true);
          try {
            localStorage.setItem(KEY, '1');
          } catch {
            /* ignore */
          }
        }}
        className="absolute top-1/2 right-2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-white hover:bg-black/15 sm:right-4"
        aria-label="Close announcement"
      >
        <X className="size-5" strokeWidth={2.5} aria-hidden />
      </button>
    </div>
  );
}
