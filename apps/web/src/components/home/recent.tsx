'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { GitCompareArrows, MapPin, Star } from 'lucide-react';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { LogoImg } from '@/components/ui/logo-img';
import { compareThese } from '@/lib/compare-store';
import { clearRecent, readRecent, type RecentItem } from '@/lib/recent-store';
import { HomeHeading, homeButton, homeCard } from './heading';

/**
 * "Carry on where you stopped" (owner, 2026-12-30: features that bring people back): the schools opened before on this
 * phone, one tap to compare the last ones, and a way to rate each. Somebody new does not see it.
 */
export function RecentListings() {
  const [items, setItems] = useState<RecentItem[]>([]);
  useEffect(() => setItems(readRecent()), []);
  if (!items.length) return null;
  const alike = items.filter((i) => i.kind === items[0]!.kind).slice(0, 3);
  return (
    <section className="section-t container-page" aria-labelledby="recent-title" data-testid="recent">
      <HomeHeading id="recent-title" before="Carry on where you" mark="stopped" />
      <ul className="mt-3.5 flex snap-x gap-2.5 overflow-x-auto pb-2 md:mt-5 md:grid md:grid-cols-2 md:gap-3 md:overflow-visible lg:grid-cols-4">
        {items.map((i) => (
          <li
            key={i.id}
            className={`${homeCard} relative flex w-[250px] shrink-0 snap-start flex-col p-3 md:w-auto`}
          >
            <Link href={i.href} className="group flex min-w-0 flex-1 items-center gap-3">
              <span className="size-14 shrink-0 overflow-hidden rounded-[12px] ring-1 ring-black/5">
                {i.logoUrl ? (
                  <LogoImg src={i.logoUrl} size={56} lazy className="p-1" />
                ) : (
                  <ImageOrPlaceholder src={null} alt={i.name} className="text-lg" />
                )}
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 text-[14.5px] leading-tight font-[800] text-[#0f2418] group-hover:underline">
                  {i.name}
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-[13.5px] text-muted">
                  <MapPin className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{i.place}</span>
                </span>
              </span>
            </Link>
            <Link
              href={`${i.href}#rate`}
              className="mt-2 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] bg-[#f1f7f3] text-[14.5px] font-semibold text-navy hover:bg-[#e6f4e9]"
            >
              <Star className="size-4 text-orange-text" aria-hidden /> Rate it
              <span className="sr-only">: {i.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
        {alike.length > 1 && (
          <button
            type="button"
            className={homeButton}
            onClick={() => compareThese(alike.map((a) => ({ id: a.id, name: a.name, category: a.kind })))}
          >
            <GitCompareArrows className="size-4" aria-hidden /> Compare the last {alike.length}
          </button>
        )}
        <button
          type="button"
          className="min-h-11 px-2 text-[15px] font-semibold text-navy underline"
          onClick={() => {
            clearRecent();
            setItems([]);
          }}
        >
          Clear this list
        </button>
      </div>
    </section>
  );
}
