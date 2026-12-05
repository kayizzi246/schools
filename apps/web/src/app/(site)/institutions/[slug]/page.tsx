import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BadgeCheck, Building, Home, MapPin } from 'lucide-react';
import { CompareButton } from '@/components/listing/compare-button';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { Gallery } from '@/components/listing/gallery';
import { JsonLd } from '@/components/listing/json-ld';
import { LocationMap } from '@/components/listing/location-map';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { SectionNav } from '@/components/listing/section-nav';
import { TrackView } from '@/components/listing/track-view';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody } from '@/components/ui/card';
import { Stars } from '@/components/ui/stars';
import { EMPTY, duration, label, labels, ugx } from '@/lib/format';
import { serverApi } from '@/lib/server-api';

export const revalidate = 300;

interface Institution {
  id: string;
  slug: string;
  name: string;
  shortName: string | null;
  type: string;
  status: string;
  verified: boolean;
  accreditationNo: string | null;
  isAccredited: boolean;
  hostels: boolean;
  description: string | null;
  address: string | null;
  district: { name: string; slug: string };
  lat: number | null;
  lng: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  foundedYear: number | null;
  studentsCount: number | null;
  isFeatured: boolean;
  avgRating: number;
  reviewCount: number;
  responseTimeMins: number | null;
  photos: { url: string; thumb: string; caption: string | null }[];
  campuses: { id: string; name: string; district: string; address: string | null; isMain: boolean }[];
  programmes: {
    id: string;
    slug: string;
    name: string;
    awardLevel: string;
    durationMonths: number;
    studyModes: string[];
    intakes: string[];
    tuitionPerSemesterUGX: number;
    faculty: string | null;
  }[];
  reviews: ReviewsData;
}
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const i = await serverApi<Institution>(`/institutions/${slug}`, { revalidate: 300 });
  if (!i) return { title: 'Not found' };
  const desc = `${i.name} (${label(i.type)}) in ${i.district.name}: ${i.programmes.length} programmes, tuition per semester, intakes and reviews.`;
  return {
    title: `${i.name}: programmes, fees & intakes`,
    description: desc,
    alternates: { canonical: `/institutions/${slug}` },
    robots: i.verified ? undefined : { index: false },
  };
}

export default async function InstitutionPage({ params }: Props) {
  const { slug } = await params;
  const i = await serverApi<Institution>(`/institutions/${slug}`, {
    revalidate: 300,
    tags: [`institution:${slug}`],
  });
  if (!i) notFound();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  return (
    <div className="container-page py-6">
      <TrackView targetType="INSTITUTION" targetId={i.id} />
      <Gallery name={i.name} photos={i.photos} />
      <header className="mt-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold md:text-3xl">{i.name}</h1>
          {i.verified && (
            <Badge tone="green">
              <BadgeCheck className="size-3.5" aria-hidden /> Verified
            </Badge>
          )}
          {i.isAccredited && <Badge tone="blue">Accredited</Badge>}
          {i.isFeatured && <Badge tone="amber">Featured</Badge>}
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
          <Stars value={i.avgRating} count={i.reviewCount} />
          <span>{label(i.type)}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-4" aria-hidden />
            {i.address ?? i.district.name}
          </span>
        </p>
        <CompareButton id={i.id} name={i.name} category="institutions" />
      </header>
      <div className="mt-4">
        <SectionNav
          sections={[
            { id: 'programmes', label: 'Programmes' },
            { id: 'about', label: 'About' },
            { id: 'campuses', label: 'Campuses' },
            { id: 'reviews', label: 'Reviews' },
          ]}
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Card id="programmes" className="scroll-mt-32">
            <CardBody>
              <h2 className="text-xl font-bold">Programmes ({i.programmes.length})</h2>
              <div tabIndex={0} className="mt-3 overflow-x-auto rounded-[14px] border border-line">
                <table className="w-full min-w-[640px] bg-white text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      {['Programme', 'Award', 'Duration', 'Study modes', 'Intakes', 'Per semester'].map(
                        (h) => (
                          <th key={h} scope="col" className="px-3 py-3 font-semibold">
                            {h}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {i.programmes.map((p) => (
                      <tr key={p.id} className="border-b border-line last:border-0">
                        <th scope="row" className="px-3 py-3 font-semibold">
                          <Link href={`/programmes/${p.slug}`} className="text-navy hover:underline">
                            {p.name}
                          </Link>
                          {p.faculty && (
                            <span className="block text-xs font-normal text-muted">{p.faculty}</span>
                          )}
                        </th>
                        <td className="px-3 py-3">{label(p.awardLevel)}</td>
                        <td className="px-3 py-3">{duration(p.durationMonths)}</td>
                        <td className="px-3 py-3">{labels(p.studyModes)}</td>
                        <td className="px-3 py-3">{labels(p.intakes)}</td>
                        <td className="px-3 py-3 font-bold text-orange-text">
                          {ugx(p.tuitionPerSemesterUGX)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
          <Card id="about" className="scroll-mt-32">
            <CardBody>
              <h2 className="text-xl font-bold">About</h2>
              <p className="mt-2 whitespace-pre-line">{i.description}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                {[
                  ['Type', label(i.type)],
                  ['Accreditation', i.accreditationNo ?? EMPTY],
                  ['Founded', i.foundedYear ?? EMPTY],
                  ['Students', i.studentsCount?.toLocaleString() ?? EMPTY],
                  ['Hostels', i.hostels ? 'Yes' : 'No'],
                ].map(([k, v]) => (
                  <div key={k as string} className="rounded-[9px] bg-page p-3">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </CardBody>
          </Card>
          <Card id="campuses" className="scroll-mt-32">
            <CardBody>
              <h2 className="text-xl font-bold">Campuses</h2>
              <ul className="mt-3 space-y-2">
                {i.campuses.map((c) => (
                  <li key={c.id} className="flex items-center gap-2">
                    <Building className="size-4 text-muted" aria-hidden /> {c.name}, {c.district}
                    {c.isMain && <Badge tone="blue">Main</Badge>}
                  </li>
                ))}
                {i.hostels && (
                  <li className="flex items-center gap-2">
                    <Home className="size-4 text-muted" aria-hidden /> Hostels available
                  </li>
                )}
              </ul>
              {i.lat !== null && i.lng !== null && (
                <div className="mt-3">
                  <LocationMap id={i.id} name={i.name} lat={i.lat} lng={i.lng} kind="institution" />
                </div>
              )}
            </CardBody>
          </Card>
          <Card id="reviews" className="scroll-mt-32">
            <CardBody>
              <h2 className="mb-4 text-xl font-bold">Reviews</h2>
              <Reviews
                data={i.reviews}
                avg={i.avgRating}
                count={i.reviewCount}
                targetType="INSTITUTION"
                targetId={i.id}
              />
            </CardBody>
          </Card>
        </div>
        <aside>
          <EnquiryCard
            target={{
              kind: 'institution',
              id: i.id,
              name: i.name,
              phone: i.phone,
              responseTimeMins: i.responseTimeMins,
              classOptions: ['General enquiry', ...i.programmes.map((p) => p.name)],
            }}
          />
        </aside>
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': i.type === 'UNIVERSITY' ? 'CollegeOrUniversity' : 'EducationalOrganization',
          name: i.name,
          alternateName: i.shortName ?? undefined,
          url: `${site}/institutions/${i.slug}`,
          telephone: i.phone ?? undefined,
          address: {
            '@type': 'PostalAddress',
            streetAddress: i.address ?? undefined,
            addressLocality: i.district.name,
            addressCountry: 'UG',
          },
          aggregateRating: i.reviewCount
            ? { '@type': 'AggregateRating', ratingValue: i.avgRating.toFixed(1), reviewCount: i.reviewCount }
            : undefined,
        }}
      />
    </div>
  );
}
