import { Hero } from '@/components/home/hero';
import { TopRanked, type RankedTab } from '@/components/home/top-ranked';
import { HomeCta } from '@/components/home/home-cta';
import type { InstitutionResult, MaterialResult, SchoolResult, SearchResult } from '@edu/shared';
import { ExploreBlocks, type HomeBursary } from '@/components/home/explore-blocks';
import { serverApi } from '@/lib/server-api';

/** Home shows the top 10 of each list; "See all" opens the full ranking (owner, 2026-12-15; was 5). */
const TOP = 10;

/** "parents love in 2027": already next year (owner, 2026-12-15); after 2027 it follows the calendar. */
const HEADING_YEAR = Math.max(2027, new Date().getFullYear());

/** Top-rated lists for the home comparison table: ranked by reviews only, Featured never included. */
async function topRanked(): Promise<RankedTab[]> {
  const get = (category: RankedTab['key']) =>
    serverApi<{ results: SearchResult[] }>(`/search/top?category=${category}&limit=${TOP}`, {
      revalidate: 300,
      tags: ['home'],
    })
      .then((r) => r?.results ?? [])
      .catch(() => []);
  const [schools, institutions, materials] = await Promise.all([
    get('schools'),
    get('institutions'),
    get('materials'),
  ]);
  return [
    {
      key: 'schools',
      label: 'Schools',
      title: 'schools',
      results: schools,
      href: '/schools?sort=rating',
    },
    {
      key: 'institutions',
      label: 'Universities & Colleges',
      title: 'universities and colleges',
      results: institutions,
      href: '/institutions?view=institutions&sort=rating',
    },
    {
      key: 'materials',
      label: 'E-Learning',
      title: 'study materials',
      results: materials,
      href: '/materials?sort=rating',
    },
  ];
}

export const revalidate = 300;

export default async function HomePage() {
  const [ranked, bursaries] = await Promise.all([
    topRanked(),
    serverApi<{ items: HomeBursary[] }>('/bursaries', { revalidate: 300, tags: ['bursaries'] })
      .then((r) => r?.items ?? [])
      .catch(() => []),
  ]);
  const of = <K extends SearchResult['kind']>(kind: K) =>
    ranked.flatMap((t) => t.results).filter((r): r is Extract<SearchResult, { kind: K }> => r.kind === kind);
  return (
    <>
      <Hero />

      <div>
        <ExploreBlocks
          schools={of('school') as SchoolResult[]}
          institutions={of('institution') as InstitutionResult[]}
          materials={of('material') as MaterialResult[]}
          bursaries={bursaries}
        />

        <TopRanked tabs={ranked} year={HEADING_YEAR} />
        <HomeCta />
      </div>
    </>
  );
}
