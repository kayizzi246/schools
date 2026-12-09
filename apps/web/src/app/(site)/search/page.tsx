import { permanentRedirect } from 'next/navigation';
import { searchHref } from '@/lib/search-url';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Old single search page: send /search?category=x&… to that category's own page (/schools, /institutions, /materials). */
export default async function OldSearchPage({ searchParams }: Props) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams))
    for (const x of Array.isArray(v) ? v : v ? [v] : []) p.append(k, x);
  permanentRedirect(searchHref(p));
}
