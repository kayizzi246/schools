import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SCHOOL_LEVELS } from '@edu/shared';
import { SeoLanding } from '@/components/search/seo-landing';
import { label } from '@/lib/format';
import { areaLinks, levelSlug, schoolPlace } from '@/lib/school-place';
import { isEmpty, runSearch } from '@/lib/search-data';

export const revalidate = 300;
type Props = { params: Promise<{ slug: string; level: string }> };

async function resolve(slug: string, wanted: string) {
  const d = await schoolPlace(slug);
  const level = SCHOOL_LEVELS.find((l) => levelSlug(l) === wanted);
  return d && level ? { d, level, params: { ...d.params, level } } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, level } = await params;
  const r = await resolve(slug, level);
  if (!r) return {};
  return {
    title: `${label(r.level)} schools in ${r.d.name}: fees per term`,
    robots: (await isEmpty(r.params)) ? { index: false, follow: true } : undefined,
    description: `${label(r.level)} schools in ${r.d.name}, Uganda. Compare fees, boarding, reviews and admissions.`,
    alternates: { canonical: `/schools/${slug}/${level}` },
  };
}

export default async function DistrictLevelPage({ params }: Props) {
  const { slug, level } = await params;
  const r = await resolve(slug, level);
  if (!r) notFound();
  const [data, areas] = await Promise.all([runSearch(r.params), areaLinks(r.d, r.level)]);
  return (
    <SeoLanding
      title={`${label(r.level)} schools in ${r.d.name}`}
      intro={`${data.total} ${label(r.level).toLowerCase()} schools in ${r.d.name}. Compare fees per term, day or boarding, and reviews from parents.`}
      data={data}
      params={r.params}
      areas={areas}
    />
  );
}
