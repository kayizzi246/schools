'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, BookOpen, GraduationCap, School, type LucideIcon } from 'lucide-react';
import { SlidePill } from '@/components/ui/slide-pill';
import type { SearchResult } from '@edu/shared';
import { RankedHeader, RankScroll, ResultCard } from '@/components/search/result-card';
import { LockedHrefProvider } from '@/components/search/result-link';
import { cn } from '@/lib/utils';
import { HomeHeading, homeButton } from './heading';

export interface RankedTab {
  key: 'schools' | 'institutions' | 'materials';
  label: string;
  title: string;
  results: SearchResult[];
  href: string;
}

/**
 * Home page "compare the best" table (sort=rating): parents' reviews first, then for schools the national exam results
 * (owner, 2026-12-30). Paid Featured listings are not part of this ranking.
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
  /** Said only when parents have reviewed all of them. */
  const loved = tab.results.every((r) => r.reviewCount > 0);
  const top = !loved && tab.results.some((r) => r.reviewCount > 0 || (r.kind === 'school' && r.exam));
  const exams = tab.results.some((r) => r.kind === 'school' && r.exam && !r.reviewCount);
  return (
    <section className="section-t" aria-labelledby="top-ranked">
      <div className="container-page">
        <HomeHeading
          id="top-ranked"
          before={loved ? `Top ${tab.title}` : top ? 'Top' : 'New'}
          mark={loved ? 'parents love' : tab.title}
          after={loved ? `in ${year}` : top ? 'in Uganda' : 'to see'}
        />
        {exams && (
          <p className="mt-2 text-center text-[15px] text-muted">
            Parents’ reviews first, then national exam results (UNEB)
          </p>
        )}
        {/* All three share one row, also on a 360px phone. With one list there is nothing to choose. */}
        {shown.length > 1 && (
          <div
            role="tablist"
            aria-label="Ranking category"
            className="relative isolate mx-auto mt-5 grid auto-cols-fr grid-flow-col gap-0.5 rounded-full bg-white p-1 ring-1 ring-[#e6e9e3] sm:flex sm:w-fit"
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
        )}
        <div
          id="tr-panel"
          {...(shown.length > 1 && { role: 'tabpanel', 'aria-labelledby': `tr-tab-${tab.key}` })}
          className="mt-6 space-y-3 md:mt-5"
        >
          <RankScroll className="space-y-3">
            <RankedHeader category={tab.key} />
            {/* Without a pass, a university opens its full list instead of the locked profile. */}
            <LockedHrefProvider value={tab.href}>
              <ol className="space-y-3">
                {tab.results.map((r, i) => (
                  <li key={r.id} className={i >= 5 ? 'max-md:hidden' : undefined}>
                    <ResultCard result={r} rank={i + 1} medals />
                  </li>
                ))}
              </ol>
            </LockedHrefProvider>
          </RankScroll>
          <div className="pt-3 text-center">
            <Link href={tab.href} className={homeButton}>
              See all {tab.label.toLowerCase()} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
