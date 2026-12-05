import type { Metadata } from 'next';
import { SearchResultsView } from '@/components/search/results-view';
import { flatten, getLists, runSearch } from '@/lib/search-data';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = flatten(await searchParams);
  const what =
    p.category === 'institutions'
      ? 'Courses & programmes'
      : p.category === 'materials'
        ? 'Study materials'
        : 'Schools';
  const where = p.where ? ` in ${p.where.replace(/\b\w/g, (c) => c.toUpperCase())}` : ' in Uganda';
  return { title: `${p.q ? `${p.q} — ` : ''}${what}${where}`, robots: { index: false, follow: true } };
}

export default async function SearchPage({ searchParams }: Props) {
  const params = flatten(await searchParams);
  const [data, lists] = await Promise.all([runSearch(params), getLists()]);
  return <SearchResultsView data={data} params={params} lists={lists} />;
}
