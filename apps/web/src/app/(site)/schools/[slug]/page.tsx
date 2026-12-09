import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Building2,
  Calendar,
  Check,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  MessageSquare,
  Navigation,
  Send,
  ShieldCheck,
  Star,
  Wallet,
} from 'lucide-react';
import { CLASS_LABELS, SCHOOL_LEVELS, type SchoolLevel } from '@edu/shared';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { FeesCard } from '@/components/listing/fees-card';
import { FeesTable } from '@/components/listing/fees-table';
import { JsonLd } from '@/components/listing/json-ld';
import { LocationMap } from '@/components/listing/location-map';
import { SchoolMiniCard } from '@/components/listing/mini-cards';
import {
  GoodToKnow,
  OverviewGrid,
  PriceBox,
  ProfileLogo,
  ProfilePage,
  ProfileTitle,
  RatingBox,
  Section,
  anchorScroll,
  asideSticky,
  profileAction,
  stripClass,
} from '@/components/listing/profile-parts';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { SectionNav, type NavSection } from '@/components/listing/section-nav';
import { SummaryCard } from '@/components/listing/summary-card';
import { StickyStrip } from '@/components/listing/sticky-strip';
import { RememberView } from '@/components/listing/remember-view';
import { TrackView } from '@/components/listing/track-view';
import { CompareButton } from '@/components/listing/compare-button';
import { Showcase } from '@/components/listing/showcase';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { buttonVariants } from '@/components/ui/button';
import { SeoLanding } from '@/components/search/seo-landing';
import { Badge } from '@/components/ui/badge';
import { Stars } from '@/components/ui/stars';
import { EMPTY, date, initials, label, labels, responseTime, ugx } from '@/lib/format';
import { getLists, runSearch } from '@/lib/search-data';
import { serverApi } from '@/lib/server-api';
import { cn } from '@/lib/utils';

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
  const sections: NavSection[] = [
    { id: 'about', label: 'Overview' },
    { id: 'fees', label: 'Fees', count: s.fees.length },
    { id: 'facilities', label: 'Facilities', count: s.facilities.length },
    { id: 'admissions', label: 'Admissions', count: s.admissions.length },
    { id: 'reviews', label: 'Reviews', count: s.reviewCount },
    { id: 'location', label: 'Location' },
  ];
  const facts: [string, string][] = [
    ['Levels', labels(s.levels)],
    ['Day or boarding', label(s.boardingType)],
    ['Curriculum', s.curricula.length ? labels(s.curricula) : EMPTY],
    ['Founded', s.foundedYear ? String(s.foundedYear) : EMPTY],
    ['Students', s.studentsCount?.toLocaleString() ?? EMPTY],
  ];
  const nextIntake = s.admissions[0];
  const intakeLine = nextIntake
    ? [
        `${nextIntake.classLabel} ${nextIntake.year} intake`,
        nextIntake.interviewDate ? `interviews ${date(nextIntake.interviewDate)}` : null,
        nextIntake.placesLeft !== null
          ? nextIntake.placesLeft > 0
            ? `${nextIntake.placesLeft} places left`
            : 'full'
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Ask the school about admissions and places.';
  const reply = responseTime(s.responseTimeMins);

  const subtitle = s.website
    ? s.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
    : (s.address ?? s.district.name);

  return (
    <ProfilePage>
      <RememberView
        item={{
          href: `/schools/${s.slug}`,
          name: s.name,
          kind: 'School',
          imageUrl: s.photos[0]?.thumb ?? null,
        }}
      />
      <TrackView targetType="SCHOOL" targetId={s.id} />

      <nav aria-label="Breadcrumb" className="text-sm font-medium text-muted">
        <Link href="/schools" className="hover:text-navy hover:underline">
          Schools
        </Link>{' '}
        /{' '}
        <Link href={`/schools/${s.district.slug}`} className="hover:text-navy hover:underline">
          {s.district.name}
        </Link>{' '}
        / <span className="text-ink">{s.name}</span>
      </nav>
      {!s.verified && (
        <div className="mt-4 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn" role="status">
          Preview: this listing is {label(s.status).toLowerCase()} and not visible to the public yet.
        </div>
      )}

      {/* ── Profile header: logo, name and key facts; the rating on the right ── */}
      <header className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row">
          <ProfileLogo src={s.photos[0]?.thumb} fallback={initials(s.name)} verified={s.verified} />

          <ProfileTitle
            title={s.name}
            meta={
              <>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4 text-orange" aria-hidden /> {s.address ?? s.district.name}
                </span>
                {reply && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-4 text-orange" aria-hidden /> Replies {reply}
                  </span>
                )}
                {s.isFeatured && <Badge tone="amber">Featured</Badge>}
              </>
            }
            facts={facts}
          />
        </div>

        <RatingBox avg={s.avgRating} count={s.reviewCount} breakdown={s.reviews.breakdown} />
      </header>

      {/* ── Highlight strip: fees from, next intake, and the actions ── */}
      <StickyStrip aria-label="Fees and admissions" className={stripClass}>
        <PriceBox
          label="Fees from"
          unit={`per term${s.feesYear ? ` · ${s.feesYear}` : ''}`}
          value={s.minFeeUGX !== null ? ugx(s.minFeeUGX) : 'Ask the school'}
        />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-line pb-2">
            <p className="font-display text-[16px] font-bold text-ink">{s.name}</p>
            <Stars value={s.avgRating} count={s.reviewCount} />
          </div>
          <p className="mt-2 flex items-start gap-2 text-[14px] text-ink/80">
            <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden />
            {intakeLine}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 md:col-span-2 xl:col-span-1 xl:justify-end">
          <a
            href="#enquiry"
            className={cn(
              buttonVariants({ variant: 'navy' }),
              'h-11 rounded-full px-5 transition-transform duration-200 active:scale-[.97]',
            )}
          >
            <Send className="size-4" aria-hidden /> Send enquiry
          </a>
          <ShortlistButton targetType="SCHOOL" targetId={s.id} size="md" className={profileAction} />
          <CompareButton
            id={s.id}
            name={s.name}
            category="schools"
            size="md"
            label="Compare"
            className={profileAction}
          />
          {s.website && (
            <a
              href={s.website}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={cn(buttonVariants({ variant: 'outline' }), profileAction)}
            >
              <ExternalLink className="size-4" aria-hidden /> Website
            </a>
          )}
        </div>
      </StickyStrip>

      {/* ── Pill tabs with counts ── */}
      <SectionNav sections={sections} variant="pills" className="mt-4" />

      <div className="mt-5 border-b border-line pb-3">
        <h2 className="text-[20px] font-extrabold text-ink">{s.name} details</h2>
      </div>

      {/* ── Side list · content · enquiry ── */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[190px_minmax(0,1fr)_340px] lg:items-start">
        <SectionNav sections={sections} variant="side" className="hidden xl:block" />

        <div className="min-w-0 space-y-6">
          <div id="about" className={cn(anchorScroll, 'space-y-6')}>
            <SummaryCard
              tag="School summary"
              title={`${s.name} at a glance`}
              text={
                s.description ??
                `${s.name} is a ${labels(s.levels).toLowerCase()} school in ${s.district.name}.`
              }
            />
            <Showcase
              id={s.id}
              name={s.name}
              subtitle={subtitle}
              photos={s.photos}
              lat={s.lat}
              lng={s.lng}
              kind="school"
            />
            <OverviewGrid
              title="School overview"
              rows={[
                ['Levels', s.levels.map(label)],
                ['Curriculum', s.curricula.length ? s.curricula.map(label) : [EMPTY]],
                ['Day or boarding', [label(s.boardingType)]],
                ['Boys or girls', [label(s.gender)]],
                ['Religion', [s.religion ? label(s.religion) : EMPTY]],
                ['Registration no.', [s.registrationNo ?? EMPTY]],
              ]}
            />
          </div>

          <Section id="fees" icon={Wallet} title="Fees" tone="bg-warn-bg text-warn">
            <FeesTable fees={s.fees} year={s.feesYear} />
          </Section>

          <Section id="facilities" icon={Building2} title="Facilities" tone="bg-ok-bg text-ok">
            {s.facilities.length ? (
              <ul className="flex flex-wrap gap-2">
                {s.facilities.map((f) => (
                  <li
                    key={f.slug}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-semibold text-ink"
                  >
                    <Check className="size-3.5 text-ok" aria-hidden />
                    {f.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">Not listed yet.</p>
            )}
          </Section>

          <Section id="admissions" icon={ClipboardCheck} title="Admissions" tone="bg-violet-bg text-violet">
            {s.admissions.length ? (
              <div className="space-y-3">
                {s.admissions.map((a) => (
                  <div
                    key={a.classLabel}
                    className="rounded-[16px] border border-line border-l-4 border-l-orange bg-[#fffdf9] p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-navy">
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
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="size-4 text-muted" aria-hidden /> Interviews:{' '}
                          <strong>{date(a.interviewDate)}</strong>
                        </span>
                      )}
                      {a.reportingDate && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="size-4 text-muted" aria-hidden /> Reporting:{' '}
                          <strong>{date(a.reportingDate)}</strong>
                        </span>
                      )}
                    </p>
                    {a.requirements && <p className="mt-2 text-sm text-muted">{a.requirements}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted">Ask the school about admissions.</p>
            )}
          </Section>

          <Section id="reviews" icon={Star} title="Reviews" tone="bg-warn-bg text-warn">
            <Reviews
              data={s.reviews}
              avg={s.avgRating}
              count={s.reviewCount}
              targetType="SCHOOL"
              targetId={s.id}
              name={s.name}
            />
          </Section>

          <Section id="location" icon={MapPin} title="Location" tone="bg-bad-bg text-bad">
            <p className="text-muted">{s.address ?? s.district.name}</p>
            {s.lat !== null && s.lng !== null && (
              <div className="mt-3 space-y-3">
                <div className="overflow-hidden rounded-[16px]">
                  <LocationMap id={s.id} name={s.name} lat={s.lat} lng={s.lng} kind="school" />
                </div>
                <a
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 font-semibold text-navy hover:bg-page"
                  href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Navigation className="size-4" aria-hidden /> Get directions
                </a>
              </div>
            )}
          </Section>
        </div>

        <aside aria-label="Details and contact" className="space-y-4">
          <FeesCard fees={s.fees} year={s.feesYear} minFee={s.minFeeUGX} />
          <div id="enquiry" className={cn(anchorScroll, asideSticky, 'space-y-4')}>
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
            <GoodToKnow
              items={[
                ...(s.verified
                  ? [
                      {
                        icon: ShieldCheck,
                        tone: 'text-ok',
                        text: 'Details checked by our team before going live.',
                      },
                    ]
                  : []),
                {
                  icon: MessageSquare,
                  tone: 'text-info',
                  text: 'Enquiries are free. The school replies to you directly.',
                },
                ...(s.website
                  ? [
                      {
                        icon: Globe,
                        tone: 'text-muted',
                        text: (
                          <a
                            href={s.website}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="font-semibold text-navy hover:underline"
                          >
                            Visit the school website
                          </a>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        </aside>
      </div>

      {s.similar.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-[20px] font-extrabold text-ink">Similar schools in {s.district.name}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {s.similar.map((x) => (
              <SchoolMiniCard key={x.slug} s={x} />
            ))}
          </div>
        </section>
      )}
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
    </ProfilePage>
  );
}
