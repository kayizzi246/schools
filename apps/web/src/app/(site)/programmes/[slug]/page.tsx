import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarDays, Clock, GraduationCap, Wallet } from 'lucide-react';
import { CompareButton } from '@/components/listing/compare-button';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { JsonLd } from '@/components/listing/json-ld';
import { ProgrammeMiniCard } from '@/components/listing/mini-cards';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { TrackView } from '@/components/listing/track-view';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody } from '@/components/ui/card';
import { Stars } from '@/components/ui/stars';
import { duration, label, labels, ugx } from '@/lib/format';
import { serverApi } from '@/lib/server-api';

export const revalidate = 300;

interface Programme {
  id: string;
  slug: string;
  name: string;
  code: string | null;
  awardLevel: string;
  durationMonths: number;
  studyModes: string[];
  intakes: string[];
  tuitionPerSemesterUGX: number;
  entryRequirements: string | null;
  description: string | null;
  careers: string | null;
  faculty: { name: string; field: string; fieldName: string } | null;
  institution: {
    id: string;
    slug: string;
    name: string;
    type: string;
    district: { name: string; slug: string };
    isAccredited: boolean;
    hostels: boolean;
    avgRating: number;
    reviewCount: number;
    phone: string | null;
    responseTimeMins: number | null;
    campuses: { name: string; district: string }[];
  };
  related: {
    slug: string;
    name: string;
    awardLevel: string;
    tuitionPerSemesterUGX: number;
    durationMonths: number;
    institutionName: string;
  }[];
}
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await serverApi<Programme>(`/programmes/${slug}`, { revalidate: 300 });
  if (!p) return { title: 'Not found' };
  return {
    title: `${p.name} at ${p.institution.name}`,
    description: `${p.name} at ${p.institution.name}: ${duration(p.durationMonths)}, ${ugx(p.tuitionPerSemesterUGX)} per semester, intakes ${labels(p.intakes)}. Entry requirements and how to apply.`,
    alternates: { canonical: `/programmes/${slug}` },
  };
}

export default async function ProgrammePage({ params }: Props) {
  const { slug } = await params;
  const p = await serverApi<Programme>(`/programmes/${slug}`, {
    revalidate: 300,
    tags: [`programme:${slug}`],
  });
  if (!p) notFound();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const facts = [
    { icon: GraduationCap, k: 'Award', v: label(p.awardLevel) },
    { icon: Clock, k: 'Duration', v: duration(p.durationMonths) },
    { icon: Wallet, k: 'Tuition', v: `${ugx(p.tuitionPerSemesterUGX)} / semester` },
    { icon: CalendarDays, k: 'Intakes', v: labels(p.intakes) },
  ];
  return (
    <div className="container-page py-6">
      <TrackView targetType="PROGRAMME" targetId={p.id} />
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted">
        <Link href="/search?category=institutions" className="hover:underline">
          Courses
        </Link>{' '}
        /{' '}
        <Link href={`/institutions/${p.institution.slug}`} className="hover:underline">
          {p.institution.name}
        </Link>{' '}
        / <span>{p.name}</span>
      </nav>
      <header className="space-y-2">
        <Badge tone="blue">{label(p.awardLevel)}</Badge>
        <h1 className="text-2xl font-bold md:text-3xl">{p.name}</h1>
        <p className="flex flex-wrap items-center gap-x-3 text-muted">
          <Link
            href={`/institutions/${p.institution.slug}`}
            className="font-semibold text-navy hover:underline"
          >
            {p.institution.name}
          </Link>
          <span>{p.institution.district.name}</span>
          <Stars value={p.institution.avgRating} count={p.institution.reviewCount} />
          {p.institution.isAccredited && <Badge tone="green">Accredited</Badge>}
        </p>
        <div className="flex flex-wrap gap-2">
          <ShortlistButton targetType="PROGRAMME" targetId={p.id} />
          <CompareButton id={p.id} name={p.name} category="programmes" />
        </div>
      </header>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {facts.map((f) => (
              <Card key={f.k} className="p-4">
                <f.icon className="size-5 text-orange-text" aria-hidden />
                <dt className="mt-2 text-sm text-muted">{f.k}</dt>
                <dd className="font-bold">{f.v}</dd>
              </Card>
            ))}
          </dl>
          <Card>
            <CardBody>
              <h2 className="text-xl font-bold">Entry requirements</h2>
              <p className="mt-2">{p.entryRequirements ?? 'Contact the institution.'}</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h2 className="text-xl font-bold">About this programme</h2>
              <p className="mt-2">{p.description}</p>
              <p className="mt-3 text-sm">
                <strong>Study modes:</strong> {labels(p.studyModes)}
              </p>
              {p.faculty && (
                <p className="text-sm">
                  <strong>Faculty:</strong> {p.faculty.name}
                </p>
              )}
              {p.careers && (
                <>
                  <h3 className="mt-4 font-bold">Careers</h3>
                  <p className="mt-1">{p.careers}</p>
                </>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h2 className="text-xl font-bold">Where you will study</h2>
              <ul className="mt-2 list-disc pl-5">
                {p.institution.campuses.map((c) => (
                  <li key={c.name}>
                    {c.name}, {c.district}
                  </li>
                ))}
                {p.institution.hostels && <li>Hostels available</li>}
              </ul>
            </CardBody>
          </Card>
          {p.related.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-bold">Similar programmes</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {p.related.map((r) => (
                  <ProgrammeMiniCard key={r.slug} p={r} />
                ))}
              </div>
            </section>
          )}
        </div>
        <aside>
          <EnquiryCard
            target={{
              kind: 'institution',
              id: p.institution.id,
              name: p.institution.name,
              phone: p.institution.phone,
              responseTimeMins: p.institution.responseTimeMins,
              classOptions: [],
              programmeId: p.id,
            }}
          />
        </aside>
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Course',
          name: p.name,
          courseCode: p.code ?? undefined,
          description: p.description ?? undefined,
          url: `${site}/programmes/${p.slug}`,
          provider: {
            '@type': 'EducationalOrganization',
            name: p.institution.name,
            sameAs: `${site}/institutions/${p.institution.slug}`,
          },
          timeRequired: `P${p.durationMonths}M`,
          offers: {
            '@type': 'Offer',
            price: p.tuitionPerSemesterUGX,
            priceCurrency: 'UGX',
            category: 'Tuition per semester',
          },
        }}
      />
    </div>
  );
}
