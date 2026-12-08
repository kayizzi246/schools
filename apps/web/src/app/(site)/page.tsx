import { Hero } from '@/components/home/hero';
import { ListBanner } from '@/components/home/list-banner';
import type { HomeData } from '@/components/home/types';
import { TopRanked, type RankedTab } from '@/components/home/top-ranked';
import type { SearchResult } from '@edu/shared';
import { serverApi } from '@/lib/server-api';

const TOP = 40;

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
      href: '/search?category=schools&sort=rating',
    },
    {
      key: 'institutions',
      label: 'Universities & Colleges',
      title: 'universities and colleges',
      results: institutions,
      href: '/search?category=institutions&view=institutions&sort=rating',
    },
    {
      key: 'materials',
      label: 'E-Learning',
      title: 'study materials',
      results: materials,
      href: '/search?category=materials&sort=rating',
    },
  ];
}

export const revalidate = 300;

export default async function HomePage() {
  const [data, ranked] = await Promise.all([
    serverApi<HomeData>('/home', { revalidate: 300, tags: ['home'] }).catch(() => null),
    topRanked(),
  ]);
  return (
    <>
      <Hero data={data} />

      <TopRanked tabs={ranked} year={new Date().getFullYear()} />

      <ListBanner cover={data?.popularSchools.find((s) => s.imageUrl)} />
    </>
  );
}
