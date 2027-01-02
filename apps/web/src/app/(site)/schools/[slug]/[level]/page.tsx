import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SCHOOL_LEVELS } from '@edu/shared';
import { SeoLanding } from '@/components/search/seo-landing';
import { label } from '@/lib/format';
import { areaLinks, levelSlug, schoolPlace } from '@/lib/school-place';
import { countOf, runSearch } from '@/lib/search-data';
import { howMany, sentence } from '@/lib/seo';

export const revalidate = 300;
type Props = { params: Promise<{ slug: string; level: string }> };

/** "primary school", "O-Level school". */
const schoolOf = (level: string) =>
  `${level.endsWith('LEVEL') ? label(level) : label(level).toLowerCase()} school`;

async function resolve(slug: string, wanted: string) {
  const d = await schoolPlace(slug);
  const level = SCHOOL_LEVELS.find((l) => levelSlug(l) === wanted);
  return d && level ? { d, level, params: { ...d.params, level } } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, level } = await params;
  const r = await resolve(slug, level);
  if (!r) return {};
  const n = await countOf(r.params);
  return {
    title: `${label(r.level)} schools in ${r.d.name}: fees per term`,
    robots: n === 0 ? { index: false, follow: true } : undefined,
    description: `${sentence(howMany(n, schoolOf(r.level)))} in ${r.d.name}, Uganda. Compare fees per term, day or boarding, phone numbers and reviews from parents.`,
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
      intro={`${sentence(howMany(data.total, schoolOf(r.level)))}. Compare fees, then call.`}
      data={data}
      params={r.params}
      areas={areas}
    />
  );
}
