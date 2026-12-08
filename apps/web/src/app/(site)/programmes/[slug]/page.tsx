import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarDays, Clock, GraduationCap, MapPin, Wallet } from 'lucide-react';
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
  const action =
    'h-11 rounded-full border-line bg-white px-4 transition-transform duration-200 hover:bg-page active:scale-[.97]';
  return (
    // Same look as the school profile: one step smaller type on a soft grey page.
    <div className="text-compact -mb-16 bg-[#eef1f5] pb-14 text-base">
      <div className="container-page pt-6">
        <TrackView targetType="PROGRAMME" targetId={p.id} />
        <nav aria-label="Breadcrumb" className="text-sm font-medium text-muted">
          <Link href="/search?category=institutions" className="hover:text-navy hover:underline">
            Courses
          </Link>{' '}
          /{' '}
          <Link href={`/institutions/${p.institution.slug}`} className="hover:text-navy hover:underline">
            {p.institution.name}
          </Link>{' '}
          / <span className="text-ink">{p.name}</span>
        </nav>
        <header className="mt-5 space-y-2.5">
          <Badge tone="blue">{label(p.awardLevel)}</Badge>
          <h1 className="text-[26px] leading-tight font-black tracking-tight text-ink md:text-[34px]">
            {p.name}
          </h1>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted">
            <Link
              href={`/institutions/${p.institution.slug}`}
              className="font-semibold text-navy hover:underline"
            >
              {p.institution.name}
            </Link>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4 text-orange" aria-hidden /> {p.institution.district.name}
            </span>
            <Stars value={p.institution.avgRating} count={p.institution.reviewCount} />
            {p.institution.isAccredited && <Badge tone="green">Accredited</Badge>}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <ShortlistButton targetType="PROGRAMME" targetId={p.id} className={action} />
            <CompareButton id={p.id} name={p.name} category="programmes" className={action} />
          </div>
        </header>
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-4">
            {/* Key facts in one strip, like the school's fee strip */}
            <dl className="grid grid-cols-2 overflow-hidden rounded-[14px] border border-line bg-white md:grid-cols-4">
              {facts.map((f) => (
                <div
                  key={f.k}
                  className="flex items-start gap-2.5 border-line p-3 max-md:odd:border-r max-md:[&:nth-child(-n+2)]:border-b md:border-l md:first:border-l-0 md:px-4"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[#fdebd6]">
                    <f.icon className="size-4 text-orange-text" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <dt className="text-[13px] text-muted">{f.k}</dt>
                    <dd className="mt-0.5 text-[15px] leading-snug font-bold text-ink">{f.v}</dd>
                  </span>
                </div>
              ))}
            </dl>
            <Card>
              <CardBody>
                <h2 className="text-[20px] font-extrabold tracking-tight text-ink">Entry requirements</h2>
                <p className="mt-2">{p.entryRequirements ?? 'Contact the institution.'}</p>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <h2 className="text-[20px] font-extrabold tracking-tight text-ink">About this programme</h2>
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
                <h2 className="text-[20px] font-extrabold tracking-tight text-ink">Where you will study</h2>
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
                <h2 className="mb-3 text-[20px] font-extrabold tracking-tight text-ink">
                  Similar programmes
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {p.related.map((r) => (
                    <ProgrammeMiniCard key={r.slug} p={r} />
                  ))}
                </div>
              </section>
            )}
          </div>
          <aside className="lg:sticky lg:top-[109px] lg:self-start">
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
    </div>
  );
}
