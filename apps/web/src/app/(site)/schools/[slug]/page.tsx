import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BadgeCheck, Calendar, Clock, MapPin, Navigation, Users } from 'lucide-react';
import { CLASS_LABELS, SCHOOL_LEVELS, type SchoolLevel } from '@edu/shared';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { FeesTable } from '@/components/listing/fees-table';
import { Gallery } from '@/components/listing/gallery';
import { JsonLd } from '@/components/listing/json-ld';
import { LocationMap } from '@/components/listing/location-map';
import { SchoolMiniCard } from '@/components/listing/mini-cards';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { SectionNav } from '@/components/listing/section-nav';
import { TrackView } from '@/components/listing/track-view';
import { CompareButton } from '@/components/listing/compare-button';
import { SeoLanding } from '@/components/search/seo-landing';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody } from '@/components/ui/card';
import { Stars } from '@/components/ui/stars';
import { EMPTY, date, label, labels, responseTime, ugx } from '@/lib/format';
import { getLists, runSearch } from '@/lib/search-data';
import { serverApi } from '@/lib/server-api';

export const revalidate = 300;

interface School {
  id: string;
  slug: string;
  name: string;
  status: string;
  verified: boolean;
  levels: SchoolLevel[];
  boardingType: string;
  gender: string;
  curricula: string[];
  religion: string | null;
  foundedYear: number | null;
  description: string | null;
  address: string | null;
  district: { name: string; slug: string };
  lat: number | null;
  lng: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  studentsCount: number | null;
  registrationNo: string | null;
  isFeatured: boolean;
  avgRating: number;
  reviewCount: number;
  responseTimeMins: number | null;
  minFeeUGX: number | null;
  facilities: { slug: string; name: string }[];
  photos: { url: string; thumb: string; caption: string | null }[];
  feesYear: number | null;
  fees: { classLabel: string; boardingType: string; tuitionUGX: number; requirementsUGX: number | null }[];
  admissions: {
    classLabel: string;
    requirements: string | null;
    interviewDate: string | null;
    reportingDate: string | null;
    placesLeft: number | null;
    year: number;
  }[];
  reviews: ReviewsData;
  similar: {
    slug: string;
    name: string;
    rating: number;
    reviewCount: number;
    feesFrom: number | null;
    levels: string[];
    district: string;
    imageUrl: string | null;
  }[];
}

type Props = { params: Promise<{ slug: string }> };

async function isDistrict(slug: string) {
  const lists = await getLists();
  return lists.districts.find((d) => d.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const d = await isDistrict(slug);
  if (d)
    return {
      title: `Schools in ${d.name}`,
      description: `Compare verified nursery, primary and secondary schools in ${d.name}, Uganda: fees, boarding, reviews and admissions.`,
      alternates: { canonical: `/schools/${slug}` },
    };
  const s = await serverApi<School>(`/schools/${slug}`, { revalidate: 300, tags: [`school:${slug}`] });
  if (!s) return { title: 'School not found' };
  const desc = `${s.name}, ${s.district.name}: ${labels(s.levels)} · ${label(s.boardingType)} · fees from ${ugx(s.minFeeUGX)} per term. ${s.reviewCount} reviews.`;
  return {
    title: `${s.name}: fees, admissions & reviews`,
    description: desc,
    alternates: { canonical: `/schools/${slug}` },
    openGraph: { title: s.name, description: desc, images: s.photos[0] ? [s.photos[0].url] : [] },
    robots: s.verified ? undefined : { index: false },
  };
}

export default async function SchoolOrDistrictPage({ params }: Props) {
  const { slug } = await params;
  const district = await isDistrict(slug);
  if (district) {
    const p = { category: 'schools', where: district.slug };
    const data = await runSearch(p);
    return (
      <SeoLanding
        title={`Schools in ${district.name}`}
        intro={`Compare ${data.total} verified schools in ${district.name}: nursery, primary and secondary, day and boarding. See fees per term, admissions and parent reviews, then send an enquiry.`}
        data={data}
        params={p}
        links={SCHOOL_LEVELS.map((l) => ({
          href: `/schools/${district.slug}/${l.toLowerCase().replace('_', '-')}`,
          label: `${label(l)} schools`,
        }))}
      />
    );
  }

  const s = await serverApi<School>(`/schools/${slug}`, { revalidate: 300, tags: [`school:${slug}`] });
  if (!s) notFound();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const classOptions = s.levels.flatMap((l) => [...CLASS_LABELS[l]]);
  const sections = [
    { id: 'about', label: 'About' },
    { id: 'fees', label: 'Fees' },
    { id: 'facilities', label: 'Facilities' },
    { id: 'admissions', label: 'Admissions' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'location', label: 'Location' },
  ];
  const reply = responseTime(s.responseTimeMins);

  return (
    <div className="container-page py-6">
      <TrackView targetType="SCHOOL" targetId={s.id} />
      {!s.verified && (
        <div className="mb-4 rounded-[9px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn" role="status">
          Preview: this listing is {label(s.status).toLowerCase()} and not visible to the public yet.
        </div>
      )}
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted">
        <Link href="/" className="hover:underline">
          Home
        </Link>{' '}
        /{' '}
        <Link href={`/schools/${s.district.slug}`} className="hover:underline">
          Schools in {s.district.name}
        </Link>{' '}
        / <span>{s.name}</span>
      </nav>
      <Gallery name={s.name} photos={s.photos} />

      <header className="mt-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold md:text-3xl">{s.name}</h1>
          {s.verified && (
            <Badge tone="green">
              <BadgeCheck className="size-3.5" aria-hidden /> Verified
            </Badge>
          )}
          {s.isFeatured && <Badge tone="amber">Featured</Badge>}
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
          <Stars value={s.avgRating} count={s.reviewCount} />
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-4" aria-hidden /> {s.address ?? s.district.name}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          {[...s.levels.map(label), label(s.boardingType), label(s.gender), ...s.curricula.map(label)].map(
            (t) => (
              <span key={t} className="rounded-full border border-line bg-white px-3 py-1 text-sm">
                {t}
              </span>
            ),
          )}
          <CompareButton id={s.id} name={s.name} category="schools" />
        </div>
      </header>

      <div className="mt-4">
        <SectionNav sections={sections} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Card id="about" className="scroll-mt-32">
            <CardBody>
              <h2 className="text-xl font-bold">About</h2>
              <p className="mt-2 whitespace-pre-line">{s.description ?? 'No description yet.'}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                {[
                  ['Fees from', s.minFeeUGX ? `${ugx(s.minFeeUGX)} / term` : EMPTY],
                  ['Founded', s.foundedYear ?? EMPTY],
                  ['Students', s.studentsCount?.toLocaleString() ?? EMPTY],
                  ['Religion', s.religion ? label(s.religion) : EMPTY],
                  ['Registration no.', s.registrationNo ?? EMPTY],
                  ['Replies', reply ?? EMPTY],
                ].map(([k, v]) => (
                  <div key={k as string} className="rounded-[9px] bg-page p-3">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </CardBody>
          </Card>

          <Card id="fees" className="scroll-mt-32">
            <CardBody>
              <h2 className="mb-2 text-xl font-bold">Fees</h2>
              <FeesTable fees={s.fees} year={s.feesYear} />
            </CardBody>
          </Card>

          <Card id="facilities" className="scroll-mt-32">
            <CardBody>
              <h2 className="text-xl font-bold">Facilities</h2>
              {s.facilities.length ? (
                <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {s.facilities.map((f) => (
                    <li
                      key={f.slug}
                      className="flex items-center gap-2 rounded-[9px] bg-page px-3 py-2 text-sm"
                    >
                      <BadgeCheck className="size-4 text-ok" aria-hidden /> {f.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-muted">Not listed yet.</p>
              )}
            </CardBody>
          </Card>

          <Card id="admissions" className="scroll-mt-32">
            <CardBody>
              <h2 className="text-xl font-bold">Admissions</h2>
              {s.admissions.length ? (
                <div className="mt-3 space-y-3">
                  {s.admissions.map((a) => (
                    <div key={a.classLabel} className="rounded-[9px] border border-line p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold">
                          {a.classLabel} · {a.year}
                        </h3>
                        {a.placesLeft !== null && (
                          <Badge tone={a.placesLeft > 0 ? 'amber' : 'red'}>
                            {a.placesLeft > 0 ? `${a.placesLeft} places left` : 'Full'}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-2 flex flex-wrap gap-4 text-sm">
                        {a.interviewDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="size-4" aria-hidden /> Interviews: {date(a.interviewDate)}
                          </span>
                        )}
                        {a.reportingDate && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-4" aria-hidden /> Reporting: {date(a.reportingDate)}
                          </span>
                        )}
                      </p>
                      {a.requirements && <p className="mt-2 text-sm text-muted">{a.requirements}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-muted">Ask the school about admissions.</p>
              )}
            </CardBody>
          </Card>

          <Card id="reviews" className="scroll-mt-32">
            <CardBody>
              <h2 className="mb-4 text-xl font-bold">Reviews</h2>
              <Reviews
                data={s.reviews}
                avg={s.avgRating}
                count={s.reviewCount}
                targetType="SCHOOL"
                targetId={s.id}
              />
            </CardBody>
          </Card>

          <Card id="location" className="scroll-mt-32">
            <CardBody>
              <h2 className="text-xl font-bold">Location</h2>
              <p className="mt-1 text-muted">{s.address}</p>
              {s.lat !== null && s.lng !== null && (
                <div className="mt-3 space-y-3">
                  <LocationMap id={s.id} name={s.name} lat={s.lat} lng={s.lng} kind="school" />
                  <a
                    className="inline-flex items-center gap-1 font-semibold text-navy hover:underline"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Navigation className="size-4" aria-hidden /> Get directions
                  </a>
                </div>
              )}
            </CardBody>
          </Card>

          {s.similar.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-bold">Similar schools in {s.district.name}</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                {s.similar.map((x) => (
                  <SchoolMiniCard key={x.slug} s={x} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside aria-label="Contact the school">
          <EnquiryCard
            target={{
              kind: 'school',
              id: s.id,
              name: s.name,
              phone: s.phone,
              responseTimeMins: s.responseTimeMins,
              classOptions,
            }}
          />
          <Card className="mt-4">
            <CardBody className="space-y-2 text-sm">
              <h2 className="text-base font-bold">Quick facts</h2>
              <p className="flex items-center gap-2">
                <Users className="size-4 text-muted" aria-hidden />{' '}
                {s.studentsCount?.toLocaleString() ?? EMPTY} students
              </p>
              {s.website && (
                <p>
                  <a
                    href={s.website}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="font-semibold text-navy hover:underline"
                  >
                    Visit website
                  </a>
                </p>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'School',
          name: s.name,
          url: `${site}/schools/${s.slug}`,
          telephone: s.phone ?? undefined,
          email: s.email ?? undefined,
          foundingDate: s.foundedYear ? String(s.foundedYear) : undefined,
          address: {
            '@type': 'PostalAddress',
            streetAddress: s.address ?? undefined,
            addressLocality: s.district.name,
            addressCountry: 'UG',
          },
          geo: s.lat !== null ? { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng } : undefined,
          image: s.photos.map((p) => p.url),
          aggregateRating: s.reviewCount
            ? { '@type': 'AggregateRating', ratingValue: s.avgRating.toFixed(1), reviewCount: s.reviewCount }
            : undefined,
        }}
      />
    </div>
  );
}
