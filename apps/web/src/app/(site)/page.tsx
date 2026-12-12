import { Hero } from '@/components/home/hero';
import { TopRanked, type RankedTab } from '@/components/home/top-ranked';
import type { InstitutionResult, MaterialResult, SchoolResult, SearchResult } from '@edu/shared';
import { ExploreBlocks, type HomeBursary } from '@/components/home/explore-blocks';
import { Directory } from '@/components/home/directory';
import { DistrictsAndBudget, TrustRow } from '@/components/home/home-sections';
import { serverApi } from '@/lib/server-api';

/** Home shows the top 5 of each list; "See all" opens the full ranking (owner, 2026-12-12). */
const TOP = 5;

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

      <div className="container-page space-y-3 pt-6 md:pt-8">
        <Directory />
        <TrustRow />
      </div>

      <ExploreBlocks
        schools={of('school') as SchoolResult[]}
        institutions={of('institution') as InstitutionResult[]}
        materials={of('material') as MaterialResult[]}
        bursaries={bursaries}
      />

      <div className="container-page pt-3">
        <DistrictsAndBudget />
      </div>

      <TopRanked tabs={ranked} year={new Date().getFullYear()} />
    </>
  );
}
