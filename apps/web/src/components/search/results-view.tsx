import Link from 'next/link';
import { SearchX } from 'lucide-react';
import {
  PAGE_SIZE,
  label,
  type AreaCount,
  type Category,
  type NotSaid,
  type SearchResponse,
} from '@edu/shared';
import { GEIST_TEXT } from '@/lib/geist';
import { searchHref, type Section } from '@/lib/search-url';
import { HomeCta } from '@/components/home/home-cta';
import { cn } from '@/lib/utils';
import { ShareButton } from '@/components/listing/share-button';
import { ActiveChips } from './active-chips';
import { AreaBar } from './area-bar';
import type { Lists } from './lists';
import { ListJsonLd } from './list-json-ld';
import { LoadMore } from './load-more';
import { MATCH_NOUN, matchHref } from './matches';
import { lockedName, ranks, tableKind } from './results-kind';
import { ResultsTable } from './results-table';
import { SearchContextProvider } from './search-context';
import { HeroSearch } from './search-box';
import { SearchHero } from './search-hero';
import { shareList } from './seo-landing';
import { SearchSidebar } from './search-sidebar';
import { SearchPanel } from './search-panel';
import { UnlockMore } from './unlock-more';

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

const NEAR_ME = /\bnear ?me\b|\bnear ?by\b/i;

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * A category or section search page, laid out like a directory: blue band with the directory switch, title
 * then the search panel (no visible title or breadcrumb: owner, 2026-12-11; the count heading is for screen readers);
 * results as a table with a help column on the right.
 */
export function SearchResultsView({
  data,
  params,
  lists,
  areas = [],
  section = null,
  plain = false,
}: {
  data: SearchResponse;
  params: Record<string, string | undefined>;
  lists: Lists;
  /** Schools per area, when the search has a place. */
  areas?: AreaCount[];
  /** Set on a section page (e.g. /schools/primary): its filter is fixed and not shown as a choice. */
  section?: Section | null;
  /** No filter of the visitor: the page Google knows. */
  plain?: boolean;
}) {
  const category = data.category as Category;
  const lock: Record<string, string> = section ? { [section.key]: section.value } : {};
  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const noun = NOUN[category][data.total === 1 ? 0 : 1];
  const lockedNoun = lockedName(tableKind(category, params.view), data.locked ?? 0);
  const instView =
    category === 'institutions' ? (params.view === 'programmes' ? 'programmes' : 'institutions') : null;
  const keep = Object.fromEntries(
    Object.entries({ ...params, ...lock }).filter(
      (e): e is [string, string] => !!e[1] && !NOT_KEPT.has(e[0]),
    ),
  );
  const district = lists.districts.find((d) => d.slug === params.district)?.name;
  const place =
    category === 'materials' ? null : (district ?? (params.where ? titleCase(params.where) : null));
  const listTitle = `${section?.title ?? LIST_TITLE[category]}${place ? ` in ${place}` : category === 'materials' ? '' : ' in Uganda'}`;
  const numbers = ranks(data.results, data.page, PAGE_SIZE);

  return (
    <SearchContextProvider searchId={data.searchId}>
      <SearchHero
        category={category}
        section={section}
        search={<HeroSearch category={category} params={{ ...params, ...lock }} />}
      />

      <div className={GEIST_TEXT}>
        {/* Full-width white search bar that sticks under the header (or the top edge while the header is hidden). */}
        <div className="sticky top-[var(--header-offset)] z-30 border-b border-line bg-white transition-[top] duration-300 motion-reduce:transition-none">
          <div className="container-wide">
            <SearchPanel
              key={section?.path ?? category}
              category={category}
              params={{ ...params, ...lock }}
              keep={keep}
              lists={lists}
            />
          </div>
        </div>

        {/* Results on the same soft tinted band as "Top schools" on the home page. */}
        <div className="bg-[#f4f7f5]">
          <div className="container-wide list-y">
            <h2 className="sr-only">
              {listTitle}{' '}
              <span data-testid="result-count" aria-live="polite">
                ({data.total.toLocaleString()})
              </span>
              <span className="sr-only">
                {' '}
                {noun}
                {params.q ? ` for “${params.q}”` : ''}
              </span>
            </h2>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-4">
              <div className="min-w-0 space-y-2.5">
                <ActiveChips lists={lists} />
                {category !== 'materials' && <AreaBar params={{ ...params, ...lock }} areas={areas} />}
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

                {category === 'schools' && data.total > 1 && (
                  <SortRow params={params} share={<ShareButton title={listTitle} className={shareList} />} />
                )}
                {/* What we made of the words, so nobody wonders why these are the results. */}
                {data.total > 0 && data.widerKm && (
                  <p className="text-[15px] text-muted" data-testid="wider">
                    None closer. These are the nearest, within{' '}
                    <strong className="font-semibold text-ink">
                      {data.widerKm} km of {params.where ? titleCase(params.where) : 'you'}
                    </strong>
                    .
                  </p>
                )}
                {data.total > 0 && data.notSaid && <NotSaidNote note={data.notSaid} params={params} />}
                {data.total > 0 && data.readAs && (
                  <p className="text-[15px] text-muted" data-testid="read-as">
                    Showing: <strong className="font-semibold text-ink">{data.readAs.join(' · ')}</strong>
                  </p>
                )}
                {data.total > 0 &&
                  !params.lat &&
                  category !== 'materials' &&
                  NEAR_ME.test(params.q ?? '') && (
                    <p className="text-[15px] text-muted">
                      To see what is close to you, tap <strong className="text-ink">Location</strong>, then{' '}
                      <strong className="text-ink">Near me</strong>.
                    </p>
                  )}
                {data.total === 0 ? (
                  <EmptyState data={data} params={params} />
                ) : (
                  <>
                    <ResultsTable
                      kind={tableKind(category, params.view)}
                      results={data.results}
                      numbers={numbers}
                    />
                    {data.locked ? (
                      <UnlockMore locked={data.locked} total={data.total} noun={lockedNoun} />
                    ) : (
                      <>
                        <LoadMore
                          category={category}
                          lock={lock}
                          kind={tableKind(category, params.view)}
                          page={data.page}
                          totalPages={totalPages}
                        />
                        {totalPages > 1 && (
                          <Pagination params={params} page={data.page} totalPages={totalPages} />
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
              <SearchSidebar category={category} />
            </div>
          </div>
        </div>
        {category !== 'materials' && (
          <HomeCta audience={category === 'institutions' ? 'institutions' : 'schools'} />
        )}
      </div>
      {plain && <ListJsonLd title={section?.title} category={category} results={data.results} />}
    </SearchContextProvider>
  );
}

/** The order of the schools, in one tap. "Nearest" needs a place. */
function SortRow({ params, share }: { params: Record<string, string | undefined>; share: React.ReactNode }) {
  const now = params.sort ?? 'relevance';
  const rows = [
    ['relevance', 'Best match'],
    ['rating', 'Top schools'],
    ...(params.where || params.lat ? [['distance', 'Nearest']] : []),
    ['price_asc', 'Lowest fees'],
  ] as [string, string][];
  return (
    <nav
      aria-label="Order"
      className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0"
    >
      {rows.map(([sort, text]) => (
        <Link
          key={sort}
          href={link(params, { sort: sort === 'relevance' ? undefined : sort, page: undefined })}
          prefetch={false}
          scroll={false}
          aria-current={now === sort ? 'true' : undefined}
          className={cn(
            'inline-flex min-h-11 shrink-0 items-center rounded-full border-2 border-navy px-4 text-[15px] font-[600]',
            now === sort ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-[#e6f4e9]',
          )}
        >
          {text}
        </Link>
      ))}
      {share}
    </nav>
  );
}

const NOT_SAID: Record<NotSaid, string> = {
  fees: 'their fees',
  boarding: 'if they are day or boarding',
  gender: 'if they take boys or girls',
};

/** Many schools have not told us everything: never "no school", but "ask them" (owner, 2026-12-30). */
function NotSaidNote({
  note,
  params,
}: {
  note: NonNullable<SearchResponse['notSaid']>;
  params: Record<string, string | undefined>;
}) {
  const what = note.about.map((a) => NOT_SAID[a]).join(' or ');
  const n = note.count.toLocaleString();
  return (
    <p
      className="rounded-[12px] border border-line bg-white px-4 py-3 text-[15px] text-ink"
      data-testid="not-said"
    >
      {note.shown ? (
        <>
          <strong className="font-bold">
            {n} {note.count === 1 ? 'school here has' : 'schools here have'} not told us {what}.
          </strong>{' '}
          Call them and ask.
        </>
      ) : (
        <>
          {n} more {note.count === 1 ? 'school has' : 'schools have'} not told us {what}.{' '}
          <Link
            href={link(params, { unsure: '1', page: undefined })}
            prefetch={false}
            className="font-bold text-navy underline"
          >
            Show them too
          </Link>
        </>
      )}
    </p>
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
    <nav aria-label="Pagination" className="hidden items-center justify-center gap-1 pt-3 md:flex">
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

const WIDER_KM = 10;
/** Filters by the name a visitor knows. */
const FILTER_NAME: Record<string, string> = {
  where: 'location',
  district: 'location',
  radiusKm: 'distance',
  feesMin: 'fees',
  feesMax: 'fees',
  tuitionMin: 'fees',
  tuitionMax: 'fees',
  boarding: 'day or boarding',
  religion: 'faith',
};

function EmptyState({ data, params }: { data: SearchResponse; params: Record<string, string | undefined> }) {
  const s = data.suggestions;
  const relax = s?.relaxFilter;
  const category = data.category as Category;
  const otherCats = (Object.entries(data.counts) as [Category, number][])
    .filter(([c, n]) => c !== category && n > 0)
    .sort((a, b) => b[1] - a[1]);
  const km = Number(params.radiusKm ?? 0);
  const near = Boolean(params.lat && !params.where);
  const heading = s?.elsewhere
    ? `No ${NOUN[category][1]} in ${s.elsewhere.place} yet`
    : near
      ? `No ${NOUN[category][1]} within ${km || 5} km of you`
      : params.q
        ? `No ${NOUN[category][1]} for “${params.q}”`
        : relax
          ? 'No results'
          : 'Nothing here yet';
  return (
    <div className="rounded-[14px] border border-line bg-white p-4 text-center" data-testid="empty-state">
      <SearchX className="mx-auto size-10 text-muted" aria-hidden />
      <h2 className="mt-3 text-xl font-bold">{heading}</h2>
      <p className="mt-1 text-muted">
        {params.q && otherCats.length && !s?.elsewhere ? 'But we found these:' : 'You can try this:'}
      </p>
      {/* The words belong to another directory ("nursing certificate" among the schools): that comes first, and large. */}
      {params.q && !s?.elsewhere && otherCats.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {otherCats.map(([c, n]) => (
            <Link
              key={c}
              className="inline-flex min-h-11 items-center rounded-[9px] bg-navy px-4 font-semibold text-white hover:bg-navy-deep"
              href={matchHref(c, params.q!)}
            >
              {n.toLocaleString()} {MATCH_NOUN[c][n === 1 ? 0 : 1]}
            </Link>
          ))}
        </div>
      )}
      <ul className="mx-auto mt-4 max-w-md space-y-2 text-left">
        {s?.elsewhere && (
          <li>
            <Link
              className="font-semibold text-navy underline"
              href={link(params, { q: s.elsewhere.q || undefined, page: undefined })}
            >
              See {s.elsewhere.count.toLocaleString()} {NOUN[category][s.elsewhere.count === 1 ? 0 : 1]} in
              other places
            </Link>
          </li>
        )}
        {near && km < 50 && (
          <li>
            <Link
              className="font-semibold text-navy underline"
              href={link(params, { radiusKm: km < 20 ? '20' : '50', page: undefined })}
            >
              Look within {km < 20 ? 20 : 50} km of you
            </Link>
          </li>
        )}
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
        {/* A small area often has no school of its own: look a little further out first. */}
        {params.where && params.lat && Number(params.radiusKm ?? 3) < WIDER_KM && (
          <li>
            <Link
              className="font-semibold text-navy underline"
              href={link(params, { radiusKm: String(WIDER_KM), page: undefined })}
            >
              Look within {WIDER_KM} km of {titleCase(params.where)}
            </Link>
          </li>
        )}
        {relax && (
          <li>
            Remove the <strong>{FILTER_NAME[relax.key] ?? label(relax.key).toLowerCase()}</strong> filter to
            see{' '}
            <Link
              className="font-semibold text-navy underline"
              href={link(params, {
                [relax.key]: undefined,
                ...(relax.key === 'feesMin' || relax.key === 'feesMax'
                  ? { feesMin: undefined, feesMax: undefined }
                  : {}),
                // A place goes with its point on the map.
                ...(relax.key === 'where' || relax.key === 'radiusKm'
                  ? { lat: undefined, lng: undefined, radiusKm: undefined }
                  : {}),
                page: undefined,
              })}
            >
              {relax.count} {relax.count === 1 ? 'result' : 'results'}
            </Link>
          </li>
        )}
        {category !== 'schools' && (
          <li>
            <Link className="font-semibold text-navy underline" href="/schools">
              See schools
            </Link>
          </li>
        )}
        <li>
          <Link className="font-semibold text-navy underline" href={searchHref({}, category)}>
            Browse all {TAB_LABEL[category].toLowerCase()}
          </Link>
        </li>
      </ul>
      {category !== 'materials' && (
        <div className="mx-auto mt-4 max-w-md rounded-[14px] bg-[#e6f4ea] p-4 text-[#14532d]">
          <p className="text-[17px] font-[800]">
            {category === 'schools' ? 'Is your school missing?' : 'Is your university or college missing?'}
          </p>
          <Link
            href={`/register?type=${category === 'schools' ? 'SCHOOL_ADMIN' : 'INSTITUTION_ADMIN'}`}
            className="mt-3 inline-flex min-h-12 items-center rounded-full bg-orange px-6 text-[16px] font-[700] text-on-orange hover:bg-orange-hover"
          >
            Add it free
          </Link>
        </div>
      )}
    </div>
  );
}
