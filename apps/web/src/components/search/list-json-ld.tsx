import type { Category, SearchResult } from '@edu/shared';
import { JsonLd } from '@/components/listing/json-ld';
import { SITE } from '@/lib/seo';
import { CATEGORY_PATH } from '@/lib/search-url';
import { CATEGORY_HEADING } from './search-hero';

const FOLDER: Record<string, string> = {
  school: 'schools',
  programme: 'programmes',
  material: 'materials',
  institution: 'institutions',
};

/** Tells Google what a list page is: where it stands on the site, and its first listings. */
export function ListJsonLd({
  title,
  category,
  results,
}: {
  /** Missing on the plain category page: it is the directory itself. */
  title?: string;
  category: Category;
  results: SearchResult[];
}) {
  const directory = CATEGORY_HEADING[category].tab;
  const item = (position: number, name: string, path?: string) => ({
    '@type': 'ListItem',
    position,
    name,
    item: path === undefined ? undefined : `${SITE}${path}`,
  });
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              item(1, 'Home', '/'),
              item(2, directory, CATEGORY_PATH[category]),
              ...(title ? [item(3, title)] : []),
            ],
          },
          {
            '@type': 'ItemList',
            name: title ?? directory,
            itemListElement: results.slice(0, 20).map((r, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              url: `${SITE}/${FOLDER[r.kind] ?? 'institutions'}/${r.slug}`,
              name: r.name,
            })),
          },
        ],
      }}
    />
  );
}
