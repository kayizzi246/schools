'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

/**
 * "Back" above a profile's photos (owner, 2026-12-12). Goes back in the browser when the visitor came from a page on
 * this site (e.g. the results list, keeping its filters); otherwise it opens the category list (`fallback`).
 * A real link, so it also works before JavaScript loads.
 */
export function BackButton({ fallback, label }: { fallback: string; label: string }) {
  const router = useRouter();
  return (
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
      className="inline-flex min-h-11 items-center gap-2 rounded-[9px] border border-line bg-white px-3.5 text-[15.5px] font-semibold text-ink transition-colors hover:border-navy/35 hover:bg-page focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/30 focus-visible:outline-none"
    >
      <ArrowLeft className="size-4" aria-hidden /> {label}
    </Link>
  );
}
