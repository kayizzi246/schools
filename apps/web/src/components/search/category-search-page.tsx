import type { Metadata } from 'next';
import type { Category } from '@edu/shared';
import { flatten, getLists, runSearch } from '@/lib/search-data';
import { CATEGORY_PATH, sectionOfPath, sectionsOf, type Section } from '@/lib/search-url';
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
  const params: Record<string, string | undefined> = {
    ...flatten(await searchParams),
    category,
    ...(section ? { [section.key]: section.value } : {}),
  };
  // Universities & colleges list the institutions first (each opens its page with all its programmes);
  // the "Programmes" switch shows single programmes instead.
  if (category === 'institutions' && params.view !== 'programmes') params.view = 'institutions';
  const [data, lists, sectionCounts] = await Promise.all([
    runSearch(params),
    getLists(),
    countSections(category, params, section ?? null),
  ]);
  return (
    <SearchResultsView
      data={data}
      params={params}
      lists={lists}
      section={section ?? null}
      sectionCounts={sectionCounts}
    />
  );
}

/**
 * Counts for the section chips ("All", "Primary 120", …): the current keyword, place and filters, with each
 * section's filter in turn. Preview requests (not logged), one result each; a failed count just hides its number.
 */
async function countSections(
  category: Category,
  params: Record<string, string | undefined>,
  section: Section | null,
): Promise<Record<string, number>> {
  const base: Record<string, string | undefined> = { ...params, page: undefined, sort: undefined };
  if (section) base[section.key] = undefined;
  const targets: [string, Record<string, string | undefined>][] = [
    [CATEGORY_PATH[category], base],
    ...sectionsOf(category).map((s): [string, Record<string, string | undefined>] => [
      s.path,
      { ...base, [s.key]: s.value },
    ]),
  ];
  const out = await Promise.all(
    targets.map(([path, p]) =>
      runSearch({ ...p, preview: '1' })
        .then((r): [string, number] => [path, r.total])
        .catch(() => null),
    ),
  );
  return Object.fromEntries(out.filter((x): x is [string, number] => x !== null));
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
