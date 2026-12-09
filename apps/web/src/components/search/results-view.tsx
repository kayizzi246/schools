import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { PAGE_SIZE, label, type Category, type SearchResponse } from '@edu/shared';
import { searchHref, type Section } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { ActiveChips } from './active-chips';
import { Filters, type Lists } from './filters';
import { LazyMap } from './lazy-map';
import { LoadMore } from './load-more';
import { RankedHeader, ResultCard, ranks } from './result-card';
import { AdvancedSearch } from './advanced-search';
import { SearchContextProvider } from './search-context';
import { SortAndView } from './sort-and-view';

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

/** Link to this search with some params changed (stays on the category page in `params.category`). */
const link = (params: Record<string, string | undefined>, patch: Record<string, string | undefined> = {}) =>
  searchHref({ ...params, ...patch });

export function SearchResultsView({
  data,
  params,
  lists,
  section = null,
}: {
  data: SearchResponse;
  params: Record<string, string | undefined>;
  lists: Lists;
  /** Set on a section page (e.g. /schools/primary): its filter is fixed and not shown as a choice. */
  section?: Section | null;
}) {
  const category = data.category as Category;
  const lock: Record<string, string> = section ? { [section.key]: section.value } : {};
  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const display = params.display === 'map' ? 'map' : 'list';
  const noun = NOUN[category][data.total === 1 ? 0 : 1];
  const instView =
    category === 'institutions' ? (params.view === 'institutions' ? 'institutions' : 'programmes') : null;

  return (
    <SearchContextProvider searchId={data.searchId}>
      <div className="bg-[linear-gradient(180deg,#eef2fb_0%,#f4f6f9_100%)] pt-5">
        <div className="container-page">
          <AdvancedSearch
            category={category}
            section={section}
            total={data.total}
            q={params.q ?? ''}
            where={params.where ?? ''}
          />
        </div>
      </div>

      <div className="container-page grid gap-6 py-6 lg:grid-cols-[320px_1fr]">
        <Filters category={category} lists={lists} total={data.total} lock={lock} />
        <div className="min-w-0 space-y-4">
          <ActiveChips lists={lists} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold" aria-live="polite" data-testid="result-count">
              {data.total.toLocaleString()} {noun}
              {params.q ? ` for “${params.q}”` : ''}
            </p>
            <SortAndView category={category} />
          </div>
          {instView && (
            <div
              className="inline-flex overflow-hidden rounded-[9px] border border-line bg-white text-sm font-semibold"
              role="group"
              aria-label="Show"
            >
              {(['programmes', 'institutions'] as const).map((v) => (
                <Link
                  key={v}
                  href={link(params, { view: v === 'programmes' ? undefined : v, page: undefined })}
                  aria-current={instView === v ? 'true' : undefined}
                  className={cn(
                    'inline-flex min-h-10 items-center px-4',
                    instView === v ? 'bg-navy text-white' : '',
                  )}
                >
                  {v === 'programmes' ? 'Programmes' : 'Institutions'}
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
              <RankedHeader category={category} />
              <ol className="space-y-3" aria-label="Results">
                {data.results.map((r, i) => (
                  <li key={r.id}>
                    <ResultCard result={r} rank={ranks(data.results, data.page, PAGE_SIZE)[i]} />
                  </li>
                ))}
              </ol>
              <LoadMore category={category} lock={lock} page={data.page} totalPages={totalPages} />
              {totalPages > 1 && <Pagination params={params} page={data.page} totalPages={totalPages} />}
            </>
          )}
        </div>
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
