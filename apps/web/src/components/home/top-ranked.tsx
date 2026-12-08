'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { SearchResult } from '@edu/shared';
import { RankedHeader, ResultCard } from '@/components/search/result-card';
import { cn } from '@/lib/utils';

export interface RankedTab {
  key: 'schools' | 'institutions' | 'materials';
  label: string;
  title: string;
  results: SearchResult[];
  href: string;
}

/**
 * Home page "compare the best" table. Ranked only by reviews (sort=rating): paid Featured listings are not part
 * of this ranking.
 */
export function TopRanked({ tabs, year }: { tabs: RankedTab[]; year: number }) {
  const shown = tabs.filter((t) => t.results.length > 0);
  const [active, setActive] = useState(shown[0]?.key);
  const tab = shown.find((t) => t.key === active) ?? shown[0];
  if (!tab) return null;
  return (
    <section className="bg-page pt-12 pb-4 md:pt-16" aria-labelledby="top-ranked">
      <div className="container-page">
        <div
          role="tablist"
          aria-label="Ranking category"
          className="mx-auto flex w-fit max-w-full gap-2 overflow-x-auto p-1"
        >
          {shown.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`tr-tab-${t.key}`}
              aria-selected={t.key === tab.key}
              aria-controls="tr-panel"
              onClick={() => setActive(t.key)}
              className={cn(
                'min-h-12 shrink-0 rounded-full px-6 font-display text-[14px] font-bold transition-colors',
                t.key === tab.key
                  ? 'bg-navy text-white'
                  : 'border border-line bg-white text-ink hover:border-navy/30 hover:text-navy',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="mt-8 text-center">
          <h2
            id="top-ranked"
            className="text-[22px] leading-tight font-extrabold tracking-tight text-ink sm:text-[26px] lg:text-[30px] lg:whitespace-nowrap"
          >
            Best-rated {tab.title} of {year}
          </h2>
          <p className="mt-3 text-muted">
            Ranked by parent and student reviews. Every listing is checked by our team before it goes live.
          </p>
        </div>

        <div id="tr-panel" role="tabpanel" aria-labelledby={`tr-tab-${tab.key}`} className="mt-8 space-y-3">
          <RankedHeader category={tab.key} />
          <ol className="space-y-3">
            {tab.results.map((r, i) => (
              <li key={r.id}>
                <ResultCard result={r} rank={i + 1} />
              </li>
            ))}
          </ol>
          <div className="pt-3 text-center">
            <Link
              href={tab.href}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orange px-6 text-sm font-bold text-navy hover:bg-orange-hover"
            >
              See all {tab.label.toLowerCase()} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
