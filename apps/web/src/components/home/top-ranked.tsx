'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, BookOpen, GraduationCap, School, type LucideIcon } from 'lucide-react';
import { SlidePill } from '@/components/ui/slide-pill';
import type { SearchResult } from '@edu/shared';
import { RankedHeader, RankScroll, ResultCard } from '@/components/search/result-card';
import { LockedHrefProvider } from '@/components/search/result-link';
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
const ICON: Record<RankedTab['key'], LucideIcon> = {
  schools: School,
  institutions: GraduationCap,
  materials: BookOpen,
};

export function TopRanked({ tabs, year }: { tabs: RankedTab[]; year: number }) {
  const shown = tabs.filter((t) => t.results.length > 0);
  const [active, setActive] = useState(shown[0]?.key);
  const tab = shown.find((t) => t.key === active) ?? shown[0];
  if (!tab) return null;
  /** Said only when parents have reviewed at least one of them. */
  const loved = tab.results.some((r) => r.reviewCount > 0);
  return (
    <section className="section-b bg-[#f8f7f3]" aria-labelledby="top-ranked">
      <div className="container-page">
        {/* A light runs round the border (a conic gradient spins behind a 3px gap (owner, 2026-12-18: bigger, so the light shows); still with reduced motion).
            All three tabs share one row, also on a 360px phone. */}
        <div className="relative isolate mx-auto w-full overflow-hidden rounded-full sm:w-fit sm:max-w-full bg-navy/15 p-[3px]">
          <span
            aria-hidden
            className="absolute top-1/2 left-1/2 -z-10 -mt-[350px] -ml-[350px] size-[700px] animate-spin bg-[conic-gradient(from_0deg,transparent_0%,transparent_50%,#14532d_72%,#f39c32_86%,transparent_100%)] [animation-duration:5s] motion-reduce:animate-none"
          />
          <div
            role="tablist"
            aria-label="Ranking category"
            className="relative isolate grid grid-cols-3 gap-0.5 rounded-full bg-white p-1 sm:flex"
          >
            {/* One dark pill that slides to the tab picked. */}
            <SlidePill active={tab.key} className="inset-y-1 -z-10" />
            {shown.map((t) => {
              const on = t.key === tab.key;
              const Icon = ICON[t.key];
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  id={`tr-tab-${t.key}`}
                  aria-selected={on}
                  aria-controls="tr-panel"
                  onClick={() => setActive(t.key)}
                  className={cn(
                    'inline-flex h-10 min-w-0 items-center sm:shrink-0 justify-center gap-1.5 rounded-full px-2 text-[14px] font-bold whitespace-nowrap transition-colors duration-200 active:scale-[.97] sm:h-11 sm:gap-2 sm:px-4 sm:text-[16px]',
                    // Green of its own until the pill is measured (no JavaScript yet).
                    on
                      ? 'bg-navy text-white peer-data-ready/pill:bg-transparent'
                      : 'text-muted hover:text-navy',
                  )}
                >
                  <Icon
                    className={cn('size-4 shrink-0 max-[430px]:hidden', on ? 'text-orange' : '')}
                    aria-hidden
                  />
                  <span className="truncate sm:hidden">{t.label.split(' & ')[0]}</span>
                  <span className="truncate max-sm:hidden">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="mt-5 text-center">
          {/* Owner, 2026-12-14: no sub heading, a new heading, weight 900, with a designed highlight. */}
          <h2
            id="top-ranked"
            className="text-[23px] leading-[1.15] font-[800] tracking-[-0.03em] text-[#111111] sm:text-[28px] lg:text-[33px]"
          >
            {loved ? 'Top' : 'New'} {tab.title}{' '}
            <span className="relative inline-block whitespace-nowrap text-navy">
              {loved ? 'parents love' : 'to look at'}
              <svg
                aria-hidden
                viewBox="0 0 220 14"
                preserveAspectRatio="none"
                className="absolute -bottom-1.5 left-0 h-[0.32em] w-full text-orange"
              >
                <path
                  d="M3 10 C 60 2, 150 2, 217 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>
            </span>{' '}
            in <span className="text-orange-text">{year}</span>
          </h2>
        </div>

        <div
          id="tr-panel"
          role="tabpanel"
          aria-labelledby={`tr-tab-${tab.key}`}
          className="mt-5 space-y-3 md:mt-6"
        >
          <RankScroll className="space-y-3">
            <RankedHeader category={tab.key} />
            {/* Without a pass, a university opens its full list instead of the locked profile. */}
            <LockedHrefProvider value={tab.href}>
              <ol className="space-y-3">
                {tab.results.map((r, i) => (
                  <li key={r.id} className={i >= 7 ? 'max-md:hidden' : undefined}>
                    <ResultCard result={r} rank={i + 1} medals />
                  </li>
                ))}
              </ol>
            </LockedHrefProvider>
          </RankScroll>
          <div className="pt-3 text-center">
            <Link
              href={tab.href}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orange px-5 text-sm font-bold text-on-orange hover:bg-orange-hover"
            >
              See all {tab.label.toLowerCase()} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
