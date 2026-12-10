import Link from 'next/link';
import { ChevronRight, SearchX } from 'lucide-react';
import { PAGE_SIZE, label, type Category, type SearchResponse } from '@edu/shared';
import { CATEGORY_PATH, searchHref, sectionsOf, type Section } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { ActiveChips } from './active-chips';
import { Filters, type Lists } from './filters';
import { LazyMap } from './lazy-map';
import { LoadMore } from './load-more';
import { ranks } from './result-card';
import { RecentlyViewed } from './recently-viewed';
import { ResultsTable, tableKind } from './results-table';
import { SearchContextProvider } from './search-context';
import { CATEGORY_HEADING, SearchHero } from './search-hero';
import { SearchSidebar } from './search-sidebar';
import { SectionChips, type Chip } from './section-chips';
import { SortAndView } from './sort-and-view';
import { StickySearch } from './sticky-search';

const TAB_LABEL: Record<Category, string> = {
  schools: 'Schools',
  institutions: 'Universities & Colleges',
  materials: 'E-Learning',
};
const NOUN: Record<Category, [string, string]> = {
  schools: ['school', 'schools'],
  institutions: ['programme', 'programmes'],
  materials: ['material', 'materials'],
};
const LIST_TITLE: Record<Category, string> = {
  schools: 'Schools',
  institutions: 'Programmes and courses',
  materials: 'Study materials',
};
/** Params that are the search itself, not filters a new keyword search should keep. */
const NOT_KEPT = new Set(['q', 'where', 'page', 'category', 'lat', 'lng', 'radiusKm']);

/** Link to this search with some params changed (stays on the category or section page). */
const link = (params: Record<string, string | undefined>, patch: Record<string, string | undefined> = {}) =>
  searchHref({ ...params, ...patch });

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * A category or section search page, laid out like a directory: blue band with the directory switch, title
 * and search bar; then breadcrumb, a heading with the count, section chips with counts, sort and filters;
 * results as a table with a help column on the right; "Pick up where you left off" at the bottom.
 */
export function SearchResultsView({
  data,
  params,
  lists,
  section = null,
  sectionCounts = {},
}: {
  data: SearchResponse;
  params: Record<string, string | undefined>;
  lists: Lists;
  /** Set on a section page (e.g. /schools/primary): its filter is fixed and not shown as a choice. */
  section?: Section | null;
  /** Result count per section path (and the category path for "All"), with the current keyword and filters. */
  sectionCounts?: Record<string, number>;
}) {
  const category = data.category as Category;
  const lock: Record<string, string> = section ? { [section.key]: section.value } : {};
  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const display = params.display === 'map' ? 'map' : 'list';
  const noun = NOUN[category][data.total === 1 ? 0 : 1];
  const instView =
    category === 'institutions' ? (params.view === 'programmes' ? 'programmes' : 'institutions') : null;
  const keep = Object.fromEntries(
    Object.entries({ ...params, ...lock }).filter(
      (e): e is [string, string] => !!e[1] && !NOT_KEPT.has(e[0]),
    ),
  );
  // Section chips keep the keyword and place, not the other filters.
  const base = { q: params.q, where: category === 'materials' ? undefined : params.where };
  const chips: Chip[] = [
    {
      label: 'All',
      all: true,
      href: searchHref(base, category),
      count: sectionCounts[CATEGORY_PATH[category]] ?? null,
      active: !section,
    },
    ...sectionsOf(category).map((s) => ({
      label: s.label,
      href: searchHref({ ...base, [s.key]: s.value }, category),
      count: sectionCounts[s.path] ?? null,
      active: s.path === section?.path,
    })),
  ];
  const place = category !== 'materials' && params.where ? titleCase(params.where) : null;
  const listTitle = `${section?.title ?? LIST_TITLE[category]}${place ? ` in ${place}` : category === 'materials' ? '' : ' in Uganda'}`;
  const numbers = ranks(data.results, data.page, PAGE_SIZE);

  return (
    <SearchContextProvider searchId={data.searchId}>
      <SearchHero
        category={category}
        section={section}
        q={params.q ?? ''}
        where={params.where ?? ''}
        keep={keep}
      />
      <StickySearch
        category={category}
        q={params.q ?? ''}
        keep={keep}
        sections={chips.map((c) => ({
          label: c.label,
          href: c.href,
          active: c.active,
          count: c.all ? null : c.count,
        }))}
        base={{ ...base, ...lock }}
        current={{ ...params, ...lock }}
      />

      <div className="container-page py-6">
        <nav aria-label="Breadcrumb" className="text-[12.5px] text-muted">
          <ol className="flex flex-wrap items-center gap-1">
            <li>
              <Link href="/" className="hover:text-navy hover:underline">
                Home
              </Link>
            </li>
            <li aria-hidden>
              <ChevronRight className="size-3" />
            </li>
            <li>
              {section ? (
                <Link href={CATEGORY_PATH[category]} className="hover:text-navy hover:underline">
                  {CATEGORY_HEADING[category].tab}
                </Link>
              ) : (
                <span aria-current="page">{CATEGORY_HEADING[category].tab}</span>
              )}
            </li>
            {section && (
              <>
                <li aria-hidden>
                  <ChevronRight className="size-3" />
                </li>
                <li aria-current="page">{section.label}</li>
              </>
            )}
          </ol>
        </nav>
        <h2 className="mt-1 text-[22px] leading-tight font-extrabold text-ink md:text-[26px]">
          {listTitle}{' '}
          <span className="font-bold text-muted" data-testid="result-count" aria-live="polite">
            ({data.total.toLocaleString()})
          </span>
          <span className="sr-only">
            {' '}
            {noun}
            {params.q ? ` for “${params.q}”` : ''}
          </span>
        </h2>

        <div className="mt-4 flex flex-col gap-2 rounded-[14px] border border-line bg-white p-2 md:flex-row md:items-center">
          <SectionChips chips={chips} />
          <div className="flex flex-wrap items-center gap-2 border-line md:border-l md:pl-2">
            <SortAndView category={category} />
            <Filters category={category} lists={lists} total={data.total} lock={lock} drawer />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-4">
            <ActiveChips lists={lists} />
            {instView && (
              <div
                className="inline-flex overflow-hidden rounded-[9px] border border-line bg-white text-sm font-semibold"
                role="group"
                aria-label="Show"
              >
                {(['institutions', 'programmes'] as const).map((v) => (
                  <Link
                    key={v}
                    href={link(params, { view: v === 'institutions' ? undefined : v, page: undefined })}
                    aria-current={instView === v ? 'true' : undefined}
                    className={cn(
                      'inline-flex min-h-10 items-center px-4',
                      instView === v ? 'bg-navy text-white' : '',
                    )}
                  >
                    {v === 'programmes' ? 'Programmes' : 'Universities & colleges'}
                  </Link>
                ))}
              </div>
            )}

            {data.total === 0 ? (
              <EmptyState data={data} params={params} />
            ) : display === 'map' ? (
              <LazyMap results={data.results} />
            ) : (
              <>
                <ResultsTable
                  kind={tableKind(category, params.view)}
                  results={data.results}
                  numbers={numbers}
                />
                <LoadMore
                  category={category}
                  lock={lock}
                  kind={tableKind(category, params.view)}
                  page={data.page}
                  totalPages={totalPages}
                />
                {totalPages > 1 && <Pagination params={params} page={data.page} totalPages={totalPages} />}
              </>
            )}
          </div>
          <SearchSidebar category={category} />
        </div>

        <RecentlyViewed />
      </div>
    </SearchContextProvider>
  );
}

function Pagination({
  params,
  page,
  totalPages,
}: {
  params: Record<string, string | undefined>;
  page: number;
  totalPages: number;
}) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2,
  );
  return (
    <nav aria-label="Pagination" className="hidden items-center justify-center gap-1 pt-4 md:flex">
      {page > 1 && (
        <Link
          href={link(params, { page: String(page - 1) })}
          className="inline-flex min-h-11 items-center rounded-[9px] border border-line bg-white px-3 font-semibold"
          rel="prev"
        >
          Previous
        </Link>
      )}
      {pages.map((p, i) => (
        <span key={p} className="contents">
          {i > 0 && p - pages[i - 1]! > 1 && <span className="px-1 text-muted">…</span>}
          <Link
            href={link(params, { page: p === 1 ? undefined : String(p) })}
            aria-current={p === page ? 'page' : undefined}
            className={cn(
              'inline-flex size-11 items-center justify-center rounded-[9px] border font-semibold',
              p === page ? 'border-navy bg-navy text-white' : 'border-line bg-white',
            )}
          >
            {p}
          </Link>
        </span>
      ))}
      {page < totalPages && (
        <Link
          href={link(params, { page: String(page + 1) })}
          className="inline-flex min-h-11 items-center rounded-[9px] border border-line bg-white px-3 font-semibold"
          rel="next"
        >
          Next
        </Link>
      )}
    </nav>
  );
}

function EmptyState({ data, params }: { data: SearchResponse; params: Record<string, string | undefined> }) {
  const s = data.suggestions;
  const relax = s?.relaxFilter;
  const otherCats = Object.entries(data.counts).filter(([c, n]) => c !== data.category && n > 0);
  return (
    <div className="rounded-[14px] border border-line bg-white p-8 text-center" data-testid="empty-state">
      <SearchX className="mx-auto size-10 text-muted" aria-hidden />
      <h2 className="mt-3 text-xl font-bold">No results{params.q ? ` for “${params.q}”` : ''}</h2>
      <p className="mt-1 text-muted">Try fewer filters or a different spelling.</p>
      <ul className="mx-auto mt-5 max-w-md space-y-2 text-left">
        {s?.didYouMean && (
          <li>
            Did you mean{' '}
            <Link
              className="font-semibold text-navy underline"
              href={link(params, { q: s.didYouMean, page: undefined })}
            >
              {s.didYouMean}
            </Link>
            ?
          </li>
        )}
        {relax && (
          <li>
            Remove the <strong>{label(relax.key)}</strong> filter to see{' '}
            <Link
              className="font-semibold text-navy underline"
              href={link(params, {
                [relax.key]: undefined,
                ...(relax.key === 'feesMin' || relax.key === 'feesMax'
                  ? { feesMin: undefined, feesMax: undefined }
                  : {}),
                page: undefined,
              })}
            >
              {relax.count} {relax.count === 1 ? 'result' : 'results'}
            </Link>
          </li>
        )}
        {otherCats.map(([c, n]) => (
          <li key={c}>
            <Link className="font-semibold text-navy underline" href={link({ q: params.q }, { category: c })}>
              {n} matching {TAB_LABEL[c as Category].toLowerCase()}
            </Link>
          </li>
        ))}
        <li>
          <Link
            className="font-semibold text-navy underline"
            href={searchHref({}, data.category as Category)}
          >
            Browse all {TAB_LABEL[data.category as Category].toLowerCase()}
          </Link>
        </li>
      </ul>
    </div>
  );
}
