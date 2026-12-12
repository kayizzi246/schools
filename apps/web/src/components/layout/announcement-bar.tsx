'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';

// Bumped 2026-12-10 so everyone sees the bar again after the redesign (closing it hides it until the next bump).
const KEY = 'announce:list-free:closed:2';

/** Gradient strip above the header, dismissible. Keep the message true (no invented offers). */
export function AnnouncementBar() {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    try {
      setClosed(localStorage.getItem(KEY) === '1');
    } catch {
      /* private mode: just show it */
    }
  }, []);
  if (closed) return null;
  return (
    <div className="relative bg-navy-deep text-white">
      <div className="container-page flex min-h-12 items-center justify-center gap-3 py-1.5 pr-12 text-sm">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-white/90 px-2 py-0.5 font-display text-[13px] font-bold">
          Free
        </span>
        <p className="min-w-0 truncate">
          <span className="sm:hidden">List your school free</span>
          <span className="hidden sm:inline">List your school for free. Verified within 2 working days.</span>
        </p>
        <Link
          href="/register?type=SCHOOL_ADMIN"
          className="inline-flex min-h-9 shrink-0 items-center gap-1 font-semibold underline underline-offset-4 hover:no-underline"
        >
          Get started <ArrowRight className="size-4" aria-hidden />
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
        className="absolute top-1/2 right-2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full hover:bg-white/15 sm:right-4"
        aria-label="Close announcement"
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}
