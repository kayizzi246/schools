import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MATERIAL_LEVELS } from '@edu/shared';
import { SeoLanding } from '@/components/search/seo-landing';
import { label } from '@/lib/format';
import { getLists, runSearch } from '@/lib/search-data';

export const revalidate = 300;
// /materials/[level]/[subject] — the first segment is named "slug" to share the folder with /materials/[slug].
type Props = { params: Promise<{ slug: string; subject: string }> };

async function resolve(levelSlug: string, subjectSlug: string) {
  const level = MATERIAL_LEVELS.find((l) => l.toLowerCase().replace('_', '-') === levelSlug);
  const subject = (await getLists()).subjects.find((s) => s.slug === subjectSlug);
  return level && subject ? { level, subject } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, subject } = await params;
  const r = await resolve(slug, subject);
  if (!r) return {};
  return {
    title: `${label(r.level)} ${r.subject.name} notes & past papers`,
    description: `${label(r.level)} ${r.subject.name} past papers, notes, revision guides and video lessons for Ugandan learners. Free and paid.`,
    alternates: { canonical: `/materials/${slug}/${subject}` },
  };
}

export default async function MaterialsLanding({ params }: Props) {
  const { slug, subject } = await params;
  const r = await resolve(slug, subject);
  if (!r) notFound();
  const p = { category: 'materials', level: r.level, subject: r.subject.slug };
  const data = await runSearch(p);
  return (
    <SeoLanding
      title={`${label(r.level)} ${r.subject.name}: notes & past papers`}
      intro={`${data.total} ${label(r.level)} ${r.subject.name} materials — past papers with answers, notes, revision guides and video lessons from verified teachers and publishers.`}
      data={data}
      params={p}
    />
  );
}
