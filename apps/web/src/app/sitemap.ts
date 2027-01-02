import type { MetadataRoute } from 'next';
import { SCHOOL_LEVELS, slugify, type AreaCount } from '@edu/shared';
import { serverApi } from '@/lib/server-api';
import { CATEGORY_PATH, SECTIONS } from '@/lib/search-url';

/**
 * Made when it is asked for. It was made at build time before, when the API cannot be reached: after every deploy
 * Google saw a list without any school.
 */
export const dynamic = 'force-dynamic';

/** Fewer schools than this: the page works, but is not offered to Google. */
const AREA_MIN = 3;

interface SitemapData {
  schools: { slug: string; updatedAt: string }[];
  institutions: { slug: string; updatedAt: string }[];
  programmes: { slug: string; updatedAt: string }[];
  materials: { slug: string; updatedAt: string }[];
  districts: string[];
  districtLevels: string[];
  courseFields: string[];
  materialSubjects: string[];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const d = await serverApi<SitemapData>('/sitemap-data', { revalidate: 3600 }).catch(() => null);
  const page = (path: string, lastModified?: string, priority = 0.5): MetadataRoute.Sitemap[number] => ({
    url: `${site}${path}`,
    lastModified,
    priority,
  });
  const out: MetadataRoute.Sitemap = [
    page('/', undefined, 1),
    ...Object.values(CATEGORY_PATH).map((p) => page(p, undefined, 0.9)),
    ...SECTIONS.map((x) => page(x.path, undefined, 0.85)),
    page('/districts', undefined, 0.8),
    page('/bursaries', undefined, 0.8),
    page('/for-schools', undefined, 0.6),
    page('/how-it-works', undefined, 0.5),
    page('/terms', undefined, 0.2),
    page('/privacy', undefined, 0.2),
    page('/refunds', undefined, 0.2),
  ];
  if (!d) return out;
  // "Schools in Ntinda", "Primary schools in Kira": only areas with a real list.
  const areas = await Promise.all(
    [undefined, ...SCHOOL_LEVELS].map(async (level) =>
      (
        (await serverApi<AreaCount[]>(`/search/areas${level ? `?level=${level}` : ''}`, {
          revalidate: 3600,
        }).catch(() => null)) ?? []
      )
        .filter((a) => a.schools >= AREA_MIN)
        .map((a) => `/schools/${slugify(a.name)}${level ? `/${level.toLowerCase().replace('_', '-')}` : ''}`),
    ),
  );
  out.push(...areas.flat().map((x) => page(x, undefined, 0.8)));
  out.push(
    ...d.districts.map((x) => page(`/schools/${x}`, undefined, 0.8)),
    ...d.districtLevels.map((x) => page(`/schools/${x}`, undefined, 0.8)),
    ...d.courseFields.map((x) => page(`/courses/${x}`, undefined, 0.8)),
    ...d.materialSubjects.map((x) => page(`/materials/${x}`, undefined, 0.7)),
    ...d.schools.map((x) => page(`/schools/${x.slug}`, x.updatedAt, 0.7)),
    ...d.institutions.map((x) => page(`/institutions/${x.slug}`, x.updatedAt, 0.7)),
    ...d.programmes.map((x) => page(`/programmes/${x.slug}`, x.updatedAt, 0.6)),
    ...d.materials.map((x) => page(`/materials/${x.slug}`, x.updatedAt, 0.5)),
  );
  return out;
}
