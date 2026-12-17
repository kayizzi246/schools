'use client';

import Link from 'next/link';
import { History, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { ago, clearRecent, onRecentChange, readRecent, type RecentItem } from '@/lib/recently-viewed';

/** "Pick up where you left off": the profiles this browser opened lately. Hidden when there are none. */
export function RecentlyViewed() {
  const [items, setItems] = useState<RecentItem[]>([]);
  useEffect(() => {
    const load = () => setItems(readRecent());
    load();
    return onRecentChange(load);
  }, []);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="recently-viewed" className="mt-10">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="recently-viewed" className="flex items-center gap-2 text-[19.5px] font-extrabold text-ink">
          <History className="size-5 text-orange-text" aria-hidden /> Pick up where you left off
        </h2>
        <button
          type="button"
          onClick={clearRecent}
          className="inline-flex min-h-10 items-center gap-1 rounded-[9px] px-2 text-[14.5px] font-semibold text-muted hover:bg-white hover:text-ink"
        >
          <X className="size-4" aria-hidden /> Clear
        </button>
      </div>
      <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
        {items.map((it) => (
          <li key={it.href} className="w-[210px] shrink-0 sm:w-[240px]">
            <Link
              href={it.href}
              className="flex h-full items-center gap-2.5 rounded-[14px] border border-line bg-white p-2.5 transition-colors hover:border-navy/40"
            >
              <span className="size-11 shrink-0 overflow-hidden rounded-[10px] border border-line">
                <ImageOrPlaceholder src={it.imageUrl} alt="" className="text-base text-navy/70" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-semibold text-orange-text">{it.kind}</span>
                <span className="line-clamp-2 text-[15.5px] leading-snug font-[600] text-ink">{it.name}</span>
                <span className="block text-[13.5px] text-muted">{ago(it.at)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
