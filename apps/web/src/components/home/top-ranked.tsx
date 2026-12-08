'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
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
  const reduce = useReducedMotion();
  const tab = shown.find((t) => t.key === active) ?? shown[0];
  if (!tab) return null;
  return (
    <section className="bg-page pt-6 pb-4 md:pt-8" aria-labelledby="top-ranked">
      <div className="container-page">
        <div
          role="tablist"
          aria-label="Ranking category"
          className="mx-auto flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full border border-line bg-white p-1"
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
                'relative isolate inline-flex h-11 shrink-0 items-center rounded-full px-5 font-display text-[16px] font-bold transition-colors duration-200 active:scale-[.97]',
                t.key === tab.key ? 'text-white' : 'text-muted hover:text-navy',
              )}
            >
              {/* One dark pill that slides to the tab picked. */}
              {t.key === tab.key && (
                <motion.span
                  layoutId="ranked-tab"
                  aria-hidden
                  transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 40 }}
                  className="absolute inset-0 -z-10 rounded-full bg-navy"
                />
              )}
              {t.label}
            </button>
          ))}
        </div>
        <div className="mt-6 text-center">
          <h2
            id="top-ranked"
            className="text-[26px] leading-tight font-black tracking-tight text-ink [-webkit-text-stroke:0.6px_currentColor] sm:text-[31px] lg:text-[36px] lg:whitespace-nowrap"
          >
            Best rated {tab.title} of {year}
          </h2>
          <p className="mt-3 text-[16px] text-muted md:text-[17px]">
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
