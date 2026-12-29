import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SCHOOL_LEVELS } from '@edu/shared';
import { SeoLanding } from '@/components/search/seo-landing';
import { label } from '@/lib/format';
import { getLists, isEmpty, runSearch } from '@/lib/search-data';

export const revalidate = 300;
type Props = { params: Promise<{ slug: string; level: string }> };

async function resolve(slug: string, levelSlug: string) {
  const d = (await getLists()).districts.find((x) => x.slug === slug);
  const level = SCHOOL_LEVELS.find((l) => l.toLowerCase().replace('_', '-') === levelSlug);
  return d && level ? { d, level } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, level } = await params;
  const r = await resolve(slug, level);
  if (!r) return {};
  return {
    title: `${label(r.level)} schools in ${r.d.name}: fees per term`,
    robots: (await isEmpty({ category: 'schools', where: r.d.slug, level: r.level }))
      ? { index: false, follow: true }
      : undefined,
    description: `Verified ${label(r.level).toLowerCase()} schools in ${r.d.name}, Uganda. Compare fees, boarding, reviews and admissions.`,
    alternates: { canonical: `/schools/${slug}/${level}` },
  };
}

export default async function DistrictLevelPage({ params }: Props) {
  const { slug, level } = await params;
  const r = await resolve(slug, level);
  if (!r) notFound();
  const p = { category: 'schools', where: r.d.slug, level: r.level };
  const data = await runSearch(p);
  return (
    <SeoLanding
      title={`${label(r.level)} schools in ${r.d.name}`}
      intro={`${data.total} verified ${label(r.level).toLowerCase()} schools in ${r.d.name}. Compare fees per term, day or boarding, and reviews from parents.`}
      data={data}
      params={p}
    />
  );
}
