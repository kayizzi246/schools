'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BadgeCheck, ChevronRight, X } from 'lucide-react';

// Bumped 2026-12-10 so everyone sees the bar again after the redesign (closing it hides it until the next bump).
const KEY = 'announce:list-free:closed:2';

/**
 * Dark strip above the header with a warm orange glow in the middle (owner's reference, 2026-12-14): an orange badge,
 * the highlight in orange, the message in bold white and a chevron; the whole line is one link. Dismissible. Keep the
 * message true (no invented offers). Shown on the home page only.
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
    <div className="relative bg-[#0b0d0b] bg-[radial-gradient(60%_140%_at_50%_50%,#3d2610_0%,#21160c_45%,transparent_100%)] text-white">
      <div className="container-page flex min-h-11 items-center justify-center py-1.5 pr-12 pl-10">
        <Link
          href="/register?type=SCHOOL_ADMIN"
          className="group inline-flex min-h-9 min-w-0 items-center gap-2 text-[13.5px] sm:text-[14.5px]"
        >
          <BadgeCheck className="size-5 shrink-0 fill-orange text-[#21160c]" aria-hidden />
          <span className="shrink-0 font-bold text-orange">Free listing</span>
          <span className="min-w-0 truncate font-bold">
            <span className="sm:hidden">List your school today</span>
            <span className="hidden sm:inline">List your school, verified within 2 working days</span>
          </span>
          <ChevronRight
            className="size-4 shrink-0 text-white/70 transition-transform group-hover:translate-x-0.5 group-hover:text-white"
            aria-hidden
          />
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
        className="absolute top-1/2 right-2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white sm:right-4"
        aria-label="Close announcement"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
