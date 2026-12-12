import Link from 'next/link';
import type { SearchResponse } from '@edu/shared';
import { JsonLd } from '@/components/listing/json-ld';
import { buttonVariants } from '@/components/ui/button';
import { RankScroll, ResultCard } from './result-card';
import { getLists } from '@/lib/search-data';
import { toCategory } from '@/lib/search-url';
import { SearchPanel } from './search-panel';

/** Server-rendered landing page for SEO (district, level, course field, subject), with the same search panel. */
export async function SeoLanding({
  title,
  intro,
  data,
  params,
  links,
}: {
  title: string;
  intro: string;
  data: SearchResponse;
  params: Record<string, string>;
  links?: { href: string; label: string }[];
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
  return (
    <div className="container-page py-5">
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted">
        <Link href="/" className="hover:underline">
          Home
        </Link>{' '}
        / <span>{title}</span>
      </nav>
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-2 max-w-3xl text-muted">{intro}</p>
      <div className="sticky top-[var(--header-offset)] z-30 -mx-3 mt-5 border-y border-line bg-white px-3 transition-[top] duration-300 motion-reduce:transition-none md:mx-0 md:rounded-[14px] md:border md:px-4">
        <SearchPanel category={category} params={start} keep={keep} lists={lists} />
      </div>
      {links && links.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={buttonVariants({ variant: 'outline' })}>
              {l.label}
            </Link>
          ))}
        </div>
      )}
      <RankScroll className="mt-6">
        <ul className="space-y-3">
          {data.results.map((r) => (
            <li key={r.id}>
              <ResultCard result={r} />
            </li>
          ))}
        </ul>
      </RankScroll>
      {data.total === 0 && <p className="mt-6 text-muted">No verified listings here yet.</p>}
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
    </div>
  );
}
