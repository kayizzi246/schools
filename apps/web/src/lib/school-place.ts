import 'server-only';
import { AREAS_ON_MAP, SCHOOL_LEVELS, areasNear, slugify, type AreaOnMap } from '@edu/shared';
import { label } from './format';
import { getAreas, getLists } from './search-data';

/** "primary", "o-level": a level in an address of the site. */
export const levelSlug = (l: string) => l.toLowerCase().replace('_', '-');

export interface SchoolPlace {
  slug: string;
  /** "Kampala", or "Ntinda, Kampala". */
  name: string;
  /** What the search needs to find its schools. */
  params: Record<string, string>;
  area?: AreaOnMap;
}

/** /schools/<slug> is a district, or one of our areas (owner, 2026-12-30: parents type "schools in Ntinda"). */
export async function schoolPlace(slug: string): Promise<SchoolPlace | null> {
  const { districts } = await getLists();
  const d = districts.find((x) => x.slug === slug);
  if (d) return { slug, name: d.name, params: { category: 'schools', where: slug } };
  const area = AREAS_ON_MAP.find((a) => slugify(a.name) === slug);
  if (!area) return null;
  const its = districts.find((x) => x.slug === area.district)?.name;
  return {
    slug,
    area,
    name: its ? `${area.name}, ${its}` : area.name,
    // The same search as the area buttons above the list.
    params: {
      category: 'schools',
      where: area.name.toLowerCase(),
      lat: String(area.lat),
      lng: String(area.lng),
      radiusKm: String(area.radiusKm),
      sort: 'distance',
    },
  };
}

const SHOWN = 16;
/** Links to the pages of the areas in a district, or close to an area, that have schools. */
export async function areaLinks(p: SchoolPlace, level?: string) {
  const counts = await getAreas({ ...p.params, level });
  const near = p.area && areasNear(p.area).map((a) => a.name);
  return counts
    .filter((a) => a.schools > 0 && (near ? near.includes(a.name) : a.district === p.slug))
    .sort((a, b) => (near ? near.indexOf(a.name) - near.indexOf(b.name) : b.schools - a.schools))
    .slice(0, SHOWN)
    .map((a) => ({
      href: `/schools/${slugify(a.name)}${level ? `/${levelSlug(level)}` : ''}`,
      label: a.name,
      count: a.schools,
    }));
}

export const levelLinks = (p: SchoolPlace) =>
  SCHOOL_LEVELS.map((l) => ({ href: `/schools/${p.slug}/${levelSlug(l)}`, label: `${label(l)} schools` }));
