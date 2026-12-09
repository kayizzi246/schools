import type { Metadata } from 'next';
import type { Category } from '@edu/shared';
import { flatten, getLists, runSearch } from '@/lib/search-data';
import { sectionOfPath, type Section } from '@/lib/search-url';
import { SearchResultsView } from './results-view';

type SP = Promise<Record<string, string | string[] | undefined>>;

const WHAT: Record<Category, string> = {
  schools: 'Schools',
  institutions: 'Universities, colleges & courses',
  materials: 'E-learning materials',
};

export async function categorySearchMetadata(
  category: Category,
  searchParams: SP,
  section?: Section | null,
): Promise<Metadata> {
  const p = flatten(await searchParams);
  const where =
    p.where && category !== 'materials'
      ? ` in ${p.where.replace(/\b\w/g, (c) => c.toUpperCase())}`
      : category === 'materials'
        ? ''
        : ' in Uganda';
  const filtered = Object.keys(p).length > 0;
  return {
    title: `${p.q ? `${p.q}: ` : ''}${section?.title ?? WHAT[category]}${where}`,
    description: section ? `${section.title} in Uganda: ${section.sub}.` : undefined,
    // The plain page is a landing page; filtered/keyword variants are not indexed.
    robots: { index: !filtered, follow: true },
  };
}

/** One category's search page: its own search bar, advanced search and results. */
export async function CategorySearchPage({
  category,
  searchParams,
  section,
}: {
  category: Category;
  searchParams: SP;
  section?: Section | null;
}) {
  const params = {
    ...flatten(await searchParams),
    category,
    ...(section ? { [section.key]: section.value } : {}),
  };
  const [data, lists] = await Promise.all([runSearch(params), getLists()]);
  return <SearchResultsView data={data} params={params} lists={lists} section={section ?? null} />;
}

/** A section page (e.g. /schools/primary): the category page with the section's filter fixed. */
export function sectionPage(path: string) {
  const section = sectionOfPath(path);
  if (!section) throw new Error(`Unknown section ${path}`);
  type Props = { searchParams: SP };
  return {
    generateMetadata: ({ searchParams }: Props) =>
      categorySearchMetadata(section.category, searchParams, section),
    Page: ({ searchParams }: Props) => (
      <CategorySearchPage category={section.category} searchParams={searchParams} section={section} />
    ),
  };
}
