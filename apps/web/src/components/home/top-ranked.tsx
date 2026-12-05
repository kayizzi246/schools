'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, BadgeCheck, MessageSquare, Star } from 'lucide-react';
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
    <section
      className="bg-[linear-gradient(180deg,#f4f6fb_0%,#ffffff_100%)] py-14"
      aria-labelledby="top-ranked"
    >
      <div className="container-page">
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="top-ranked"
            className="text-[28px] leading-tight font-extrabold tracking-tight text-navy md:text-[34px]"
          >
            Compare the best {tab.title} in Uganda, {year}
          </h2>
          <p className="mt-3 text-muted">
            Ranked by parent and student reviews. Every listing is checked by our team before it goes live.
          </p>
          <ul className="mt-5 flex flex-wrap justify-center gap-2 text-xs font-semibold">
            <li className="inline-flex items-center gap-1.5 rounded-full bg-ok-bg px-3 py-1.5 text-ok">
              <BadgeCheck className="size-3.5" aria-hidden /> Verified listings only
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-warn-bg px-3 py-1.5 text-warn">
              <Star className="size-3.5" aria-hidden /> Moderated reviews
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full bg-violet-bg px-3 py-1.5 text-violet">
              <MessageSquare className="size-3.5" aria-hidden /> Enquire for free
            </li>
          </ul>
        </div>

        <div
          role="tablist"
          aria-label="Ranking category"
          className="mx-auto mt-8 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-white p-1 shadow-sm"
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
                'min-h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors',
                t.key === tab.key ? 'bg-navy text-white' : 'text-ink hover:bg-page',
              )}
            >
              {t.label}
            </button>
          ))}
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
              className="inline-flex min-h-11 items-center gap-2 rounded-[9px] bg-navy px-5 text-sm font-semibold text-white hover:bg-navy-deep"
            >
              See all {tab.label.toLowerCase()} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
