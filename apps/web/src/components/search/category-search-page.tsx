import type { Metadata } from 'next';
import type { Category } from '@edu/shared';
import { flatten, getAreas, getLists, runSearch, isEmpty } from '@/lib/search-data';
import { CATEGORY_PATH, sectionOfPath, type Section } from '@/lib/search-url';
import { hasFilters } from '@/lib/seo';
import { SearchResultsView } from './results-view';

type SP = Promise<Record<string, string | string[] | undefined>>;

const WHAT: Record<Category, string> = {
  schools: 'Schools',
  institutions: 'Universities, colleges & courses',
  materials: 'E-learning materials',
};

/** Title and text in Google for the plain pages, in the words people search with. */
const LANDING: Record<string, { title: string; description: string }> = {
  '/schools': {
    title: 'Schools in Uganda: fees, boarding & reviews',
    description:
      'Find nursery, primary and secondary schools in Uganda. Compare school fees per term, day or boarding, location and reviews from parents.',
  },
  '/schools/nursery': {
    title: 'Nursery schools & kindergartens in Uganda',
    description:
      'Nursery schools and kindergartens in Uganda: baby, middle and top class. Compare fees per term, location and reviews from parents.',
  },
  '/schools/primary': {
    title: 'Primary schools in Uganda: fees per term',
    description:
      'Primary schools in Uganda, P1 to P7, day and boarding. Compare school fees per term, location and reviews from parents.',
  },
  '/schools/secondary': {
    title: 'Secondary schools in Uganda: O-Level & A-Level',
    description:
      'Secondary schools in Uganda for S1 and S5 entry, day and boarding. Compare fees per term, subject combinations, location and reviews.',
  },
  '/schools/international': {
    title: 'International schools in Uganda: fees & reviews',
    description:
      'International schools in Uganda, with Cambridge, IB or national classes. Compare school fees per term, levels, location and reviews.',
  },
  '/schools/boarding': {
    title: 'Boarding schools in Uganda: fees per term',
    description:
      'Boarding schools in Uganda, primary and secondary, boys, girls and mixed. Compare boarding fees per term, location and reviews from parents.',
  },
  '/institutions': {
    title: 'Universities & colleges in Uganda: courses & tuition',
    description:
      'Universities, colleges and vocational institutes in Uganda. Compare courses, tuition per semester, intakes and entry requirements.',
  },
  '/universities': {
    title: 'Universities in Uganda: courses, tuition & intakes',
    description:
      'Universities in Uganda with their degree, diploma and postgraduate courses. Compare tuition per semester, intakes and entry requirements.',
  },
  '/colleges': {
    title: 'Colleges in Uganda: certificate & diploma courses',
    description:
      'Colleges in Uganda with certificate and diploma courses. Compare tuition per semester, intakes and entry requirements.',
  },
  '/vocational': {
    title: 'Vocational & technical institutes in Uganda',
    description:
      'Technical and vocational institutes in Uganda with hands-on courses. Compare fees per semester, intakes and entry requirements.',
  },
  '/materials': {
    title: 'Past papers, notes & study materials for Uganda',
    description:
      'Past papers, notes, revision guides, e-books and video lessons for learners in Uganda, by class and subject. Free and paid.',
  },
  '/materials/past-papers': {
    title: 'Past papers for Uganda: PLE, UCE & UACE',
    description:
      'Past papers for learners in Uganda by level and subject, many with answers. Free and paid downloads.',
  },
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
  const filtered = hasFilters(p);
  const path = section?.path ?? CATEGORY_PATH[category];
  const landing = filtered ? undefined : LANDING[path];
  // An empty list is not worth a place in Google; it comes back by itself with the first listing.
  const empty =
    !filtered && Boolean(section) && (await isEmpty({ category, [section!.key]: section!.value }));
  return {
    title: landing?.title ?? `${p.q ? `${p.q}: ` : ''}${section?.title ?? WHAT[category]}${where}`,
    description:
      landing?.description ?? (section ? `${section.title} in Uganda: ${section.sub}.` : undefined),
    // The same page whatever code a campaign or Facebook adds to the link.
    alternates: filtered ? undefined : { canonical: path },
    // The plain page is a landing page; filtered/keyword variants are not indexed.
    robots: { index: !filtered && !empty, follow: true },
  };
}

/** One category's search page: the search panel (four dropdowns + name search) and the results. */
export async function CategorySearchPage({
  category,
  searchParams,
  section,
}: {
  category: Category;
  searchParams: SP;
  section?: Section | null;
}) {
  const asked = flatten(await searchParams);
  const params: Record<string, string | undefined> = {
    ...asked,
    category,
    ...(section ? { [section.key]: section.value } : {}),
  };
  // Universities & colleges list the institutions first (each opens its page with all its programmes);
  // the "Programmes" switch shows single programmes instead.
  if (category === 'institutions' && params.view !== 'programmes') params.view = 'institutions';
  const [data, lists, areas] = await Promise.all([runSearch(params), getLists(), getAreas(params)]);
  return (
    <SearchResultsView
      data={data}
      params={params}
      lists={lists}
      areas={areas}
      section={section ?? null}
      plain={!hasFilters(asked)}
    />
  );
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
