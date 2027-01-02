import 'server-only';
import { cookies, headers } from 'next/headers';
import { internalHeaders } from './internal-headers';
import type { AreaCount, DistrictCount, SearchResponse } from '@edu/shared';
import type { Lists } from '@/components/search/lists';
import { areaQuery } from './search-url';
import { serverApi } from './server-api';

const INTERNAL = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/** Server-side search (not cached: every search is logged). Forwards cookies so logged-in searches are attributed. */
export async function runSearch(params: Record<string, string | undefined>): Promise<SearchResponse> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && k !== 'display') q.set(k, v);
  const jar = await cookies();
  const res = await fetch(`${INTERNAL}/search?${q}`, {
    cache: 'no-store',
    headers: { cookie: jar.toString(), ...internalHeaders(await headers()) },
  });
  if (!res.ok) throw new Error(`Search failed: ${res.status}`);
  return (await res.json()) as SearchResponse;
}

/** Schools per area for the buttons above the list; without a place in the search there are none. */
export async function getAreas(params: Record<string, string | undefined>): Promise<AreaCount[]> {
  if (params.category !== 'schools' || !(params.district || params.where || params.lat)) return [];
  return (
    (await serverApi<AreaCount[]>(`/search/areas?${areaQuery(params)}`, { revalidate: 120 }).catch(
      () => null,
    )) ?? []
  );
}

/** Districts that have schools, the one with the most first. Empty when the API does not answer. */
export const getDistricts = () =>
  serverApi<DistrictCount[]>('/districts', { revalidate: 600, tags: ['lists'] })
    .then((r) => r ?? [])
    .catch(() => [] as DistrictCount[]);

/** How many this search finds (counted only, not logged); null when the API is down. */
export const countOf = (params: Record<string, string | undefined>) =>
  runSearch({ ...params, preview: '1' }).then(
    (r) => r.total,
    () => null,
  );

/** Nothing to show for this search? Counted only, not logged. When the API is down: no. */
export const isEmpty = (params: Record<string, string | undefined>) => countOf(params).then((n) => n === 0);

export async function getLists(): Promise<
  Lists & {
    facilities: { slug: string; name: string }[];
    districts: { id: string; slug: string; name: string; region: string }[];
  }
> {
  return (await serverApi('/lists', { revalidate: 3600, tags: ['lists'] }))!;
}

export function flatten(
  sp: Record<string, string | string[] | undefined>,
): Record<string, string | undefined> {
  return Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : v]));
}
