import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { CATEGORIES, PAGE_SIZE, label, type Category, type SearchResponse } from '@edu/shared';
import { cn } from '@/lib/utils';
import { ActiveChips } from './active-chips';
import { Filters, type Lists } from './filters';
import { LazyMap } from './lazy-map';
import { LoadMore } from './load-more';
import { RankedHeader, ResultCard, ranks } from './result-card';
import { SearchBar } from './search-bar';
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

export function qs(
  params: Record<string, string | undefined>,
  patch: Record<string, string | undefined> = {},
) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...patch })) if (v) p.set(k, v);
  return p.toString();
}

export function SearchResultsView({
  data,
  params,
  lists,
}: {
  data: SearchResponse;
  params: Record<string, string | undefined>;
  lists: Lists;
}) {
  const category = data.category as Category;
  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const display = params.display === 'map' ? 'map' : 'list';
  const noun = NOUN[category][data.total === 1 ? 0 : 1];
  const instView =
    category === 'institutions' ? (params.view === 'institutions' ? 'institutions' : 'programmes') : null;

  return (
    <SearchContextProvider searchId={data.searchId}>
      <div className="border-b border-line bg-white py-4">
        <div className="container-page space-y-4">
          <SearchBar
            category={category}
            variant="compact"
            initialQ={params.q ?? ''}
            initialWhere={params.where ?? ''}
          />
          <nav aria-label="Categories" className="-mx-1 flex gap-1 overflow-x-auto px-1">
            {CATEGORIES.map((c) => (
              <Link
                key={c}
                href={`/search?${qs({ q: params.q, where: c === 'materials' ? undefined : params.where }, { category: c })}`}
                aria-current={c === category ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[9px] px-4 text-[14px] font-semibold',
                  c === category
                    ? 'bg-navy text-white'
                    : 'border border-line bg-white text-ink hover:bg-page',
                )}
                data-testid={`tab-${c}`}
              >
                {TAB_LABEL[c]}
                <span className={cn('rounded-full px-2 text-xs', c === category ? 'bg-white/20' : 'bg-page')}>
                  {data.counts[c] ?? 0}
                </span>
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="container-page grid gap-6 py-6 lg:grid-cols-[280px_1fr]">
        <Filters category={category} lists={lists} total={data.total} />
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
                  href={`/search?${qs(params, { view: v === 'programmes' ? undefined : v, page: undefined })}`}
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
              <LoadMore page={data.page} totalPages={totalPages} />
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
          href={`/search?${qs(params, { page: String(page - 1) })}`}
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
            href={`/search?${qs(params, { page: p === 1 ? undefined : String(p) })}`}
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
          href={`/search?${qs(params, { page: String(page + 1) })}`}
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
              href={`/search?${qs(params, { q: s.didYouMean, page: undefined })}`}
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
              href={`/search?${qs(params, { [relax.key]: undefined, ...(relax.key === 'feesMin' || relax.key === 'feesMax' ? { feesMin: undefined, feesMax: undefined } : {}), page: undefined })}`}
            >
              {relax.count} {relax.count === 1 ? 'result' : 'results'}
            </Link>
          </li>
        )}
        {otherCats.map(([c, n]) => (
          <li key={c}>
            <Link
              className="font-semibold text-navy underline"
              href={`/search?${qs({ q: params.q }, { category: c })}`}
            >
              {n} matching {TAB_LABEL[c as Category].toLowerCase()}
            </Link>
          </li>
        ))}
        <li>
          <Link className="font-semibold text-navy underline" href={`/search?category=${data.category}`}>
            Browse all {TAB_LABEL[data.category as Category].toLowerCase()}
          </Link>
        </li>
      </ul>
    </div>
  );
}
