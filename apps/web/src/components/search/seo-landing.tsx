import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { SearchResponse } from '@edu/shared';
import { HomeCta } from '@/components/home/home-cta';
import { JsonLd } from '@/components/listing/json-ld';
import { getLists } from '@/lib/search-data';
import { GEIST_TEXT } from '@/lib/geist';
import { CATEGORY_PATH, searchHref, toCategory } from '@/lib/search-url';
import { lockedName, ranks, tableKind } from './results-kind';
import { ResultsTable } from './results-table';
import { SearchContextProvider } from './search-context';
import { HeroSearch } from './search-box';
import { CATEGORY_HEADING, SearchHero } from './search-hero';
import { SearchPanel } from './search-panel';
import { SearchSidebar } from './search-sidebar';
import { UnlockMore } from './unlock-more';

/**
 * Server-rendered landing page for SEO (district, level, course field, subject), laid out like the category search
 * pages (owner, 2026-12-14: "these pages have to look like the schools page"): the dark band with the directory
 * switch and the page's own title, the sticky search bar, the results table on the tinted band with the help column,
 * and the closing call to action.
 */
export async function SeoLanding({
  title,
  intro,
  data,
  params,
  links,
  areas = [],
}: {
  title: string;
  intro: string;
  data: SearchResponse;
  params: Record<string, string>;
  links?: { href: string; label: string }[];
  /** The areas of the district, or close to the area. */
  areas?: { href: string; label: string; count: number }[];
}) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const lists = await getLists();
  const category = toCategory(params.category);
  // District pages pass the district as `where`: show it in the District dropdown.
  const start = {
    ...params,
    district:
      params.district ?? (lists.districts.some((d) => d.slug === params.where) ? params.where : undefined),
  };
  const keep = Object.fromEntries(Object.entries(params).filter(([k]) => k !== 'category' && k !== 'where'));
  const kind = tableKind(category, params.view);
  const more = data.total > data.results.length;
  return (
    <SearchContextProvider searchId={data.searchId}>
      <SearchHero
        category={category}
        section={null}
        title={title}
        sub={intro}
        crumb
        search={<HeroSearch category={category} params={start} />}
      />

      <div
        className={`${GEIST_TEXT} sticky top-[var(--header-offset)] z-30 border-b border-line bg-white transition-[top] duration-300 motion-reduce:transition-none`}
      >
        <div className="container-wide">
          <SearchPanel category={category} params={start} keep={keep} lists={lists} />
        </div>
      </div>

      <div className={`${GEIST_TEXT} bg-[#f4f7f5]`}>
        <div className="container-wide list-y">
          <h2 className="sr-only">
            {title} ({data.total.toLocaleString()})
          </h2>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-5">
            <div className="min-w-0 space-y-3">
              {links && links.length > 0 && (
                <nav aria-label="Narrow down" className="flex flex-wrap gap-2">
                  {links.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-[15px] font-semibold text-navy shadow-[0_0_0_1px_rgb(16_24_40/0.06),0_2px_6px_-3px_rgb(16_24_40/0.15)] transition-colors hover:bg-navy hover:text-white"
                    >
                      {l.label}
                    </Link>
                  ))}
                </nav>
              )}
              {areas.length > 0 && (
                <nav aria-label="Areas" className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-[15px] font-bold text-ink">Areas</span>
                  {areas.map((a) => (
                    <Link
                      key={a.href}
                      href={a.href}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full group bg-white px-3.5 text-[15px] font-semibold text-navy shadow-[0_0_0_1px_rgb(16_24_40/0.06),0_2px_6px_-3px_rgb(16_24_40/0.15)] transition-colors hover:bg-navy hover:text-white"
                    >
                      {a.label}
                      <span className="font-normal text-muted tabular-nums group-hover:text-white">
                        {a.count.toLocaleString()}
                      </span>
                    </Link>
                  ))}
                </nav>
              )}
              {data.total === 0 ? (
                <p className="rounded-[14px] bg-white p-5 text-muted">No verified listings here yet.</p>
              ) : (
                <ResultsTable
                  kind={kind}
                  results={data.results}
                  numbers={ranks(data.results, 1, data.results.length)}
                />
              )}
              {data.locked && (
                <UnlockMore locked={data.locked} total={data.total} noun={lockedName(kind, data.locked)} />
              )}
              {more && !data.locked && (
                <div className="flex justify-center pt-2">
                  <Link
                    href={searchHref(start)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-[9px] bg-navy px-4 font-semibold text-white hover:bg-navy-deep"
                  >
                    See all {data.total.toLocaleString()} <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
              )}
            </div>
            <SearchSidebar category={category} />
          </div>
        </div>
      </div>
      {category !== 'materials' && (
        <HomeCta audience={category === 'institutions' ? 'institutions' : 'schools'} />
      )}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: site },
            {
              '@type': 'ListItem',
              position: 2,
              name: CATEGORY_HEADING[category].tab,
              item: `${site}${CATEGORY_PATH[category]}`,
            },
            { '@type': 'ListItem', position: 3, name: title },
          ],
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: title,
          itemListElement: data.results.slice(0, 20).map((r, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${site}/${r.kind === 'school' ? 'schools' : r.kind === 'programme' ? 'programmes' : r.kind === 'material' ? 'materials' : 'institutions'}/${r.slug}`,
            name: r.name,
          })),
        }}
      />
    </SearchContextProvider>
  );
}
