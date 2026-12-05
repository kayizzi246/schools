import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AWARD_LEVELS, FACULTIES } from '@edu/shared';
import { SeoLanding } from '@/components/search/seo-landing';
import { label } from '@/lib/format';
import { runSearch } from '@/lib/search-data';

export const revalidate = 300;
type Props = { params: Promise<{ award: string; field: string }> };

function resolve(award: string, field: string) {
  const a = AWARD_LEVELS.find((x) => x.toLowerCase() === award);
  const f = FACULTIES.find((x) => x.slug === field);
  return a && f ? { a, f } : null;
}
const plural = (a: string) => (a === 'POSTGRAD' ? 'Postgraduate programmes' : `${label(a)}s`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { award, field } = await params;
  const r = resolve(award, field);
  if (!r) return {};
  return {
    title: `${plural(r.a)} in ${r.f.name} in Uganda`,
    description: `Compare ${plural(r.a).toLowerCase()} in ${r.f.name} at verified universities and colleges in Uganda — tuition per semester, intakes and entry requirements.`,
    alternates: { canonical: `/courses/${award}/${field}` },
  };
}

export default async function CoursesLanding({ params }: Props) {
  const { award, field } = await params;
  const r = resolve(award, field);
  if (!r) notFound();
  const p = { category: 'institutions', award: r.a, faculty: r.f.slug };
  const data = await runSearch(p);
  return (
    <SeoLanding
      title={`${plural(r.a)} in ${r.f.name}`}
      intro={`${data.total} ${plural(r.a).toLowerCase()} in ${r.f.name} at verified universities and colleges in Uganda. Compare tuition per semester, study modes and intakes.`}
      data={data}
      params={p}
    />
  );
}
