import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BookOpen,
  Building2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Globe,
  Info,
  MapPin,
  MessageSquare,
  Music,
  Navigation,
  Send,
  ShieldCheck,
  Star,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { CLASS_LABELS, SCHOOL_LEVELS, type SchoolLevel } from '@edu/shared';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { JsonLd } from '@/components/listing/json-ld';
import { LocationMap } from '@/components/listing/location-map';
import { SchoolMiniCard } from '@/components/listing/mini-cards';
import {
  ActivitiesBlock,
  Applications,
  FacilitiesGallery,
  FeesPivot,
  SchoolContact,
  PersonnelGrid,
  ResultsBlock,
  SubjectsBlock,
  type Activity,
  type ExamResult,
  type Person,
} from '@/components/listing/school-sections';
import {
  GoodToKnow,
  ProfileLogo,
  ProfilePage,
  ProfileTitle,
  RatingBox,
  Section,
  anchorScroll,
  asideSticky,
  profileAction,
  profilePrimary,
  WhatsAppButton,
} from '@/components/listing/profile-parts';
import { MobileActionBar } from '@/components/listing/mobile-action-bar';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { SectionNav, type NavSection } from '@/components/listing/section-nav';
import { SummaryCard } from '@/components/listing/summary-card';
import { StickyStrip } from '@/components/listing/sticky-strip';
import { RememberView } from '@/components/listing/remember-view';
import { TrackView } from '@/components/listing/track-view';
import { CompareButton } from '@/components/listing/compare-button';
import { PhotoHero } from '@/components/listing/photo-hero';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { buttonVariants } from '@/components/ui/button';
import { SeoLanding } from '@/components/search/seo-landing';
import { Badge } from '@/components/ui/badge';
import { date, initials, label, labels, responseTime, ugx } from '@/lib/format';
import { getLists, runSearch } from '@/lib/search-data';
import { serverProfile } from '@/lib/server-api';
import { LockedProfile } from '@/components/access/locked-profile';
import { cn } from '@/lib/utils';

// Profiles open with a parent / student pass, so this route is rendered per visitor.
export const dynamic = 'force-dynamic';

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
  ownership: string | null;
  foundedYear: number | null;
  description: string | null;
  address: string | null;
  district: { name: string; slug: string };
  lat: number | null;
  lng: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  whatsapp: string | null;
  studentsCount: number | null;
  registrationNo: string | null;
  isFeatured: boolean;
  logoUrl: string | null;
  avgRating: number;
  reviewCount: number;
  responseTimeMins: number | null;
  minFeeUGX: number | null;
  facilities: { slug: string; name: string }[];
  photos: { url: string; thumb: string; caption: string | null; facilitySlug: string | null }[];
  subjectsOLevel: string[];
  combinationsALevel: string[];
  vocationalSubjects: string[];
  profileDoc: { name: string; url: string } | null;
  personnel: Person[];
  activities: Activity[];
  results: ExamResult[];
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
  similar: React.ComponentProps<typeof SchoolMiniCard>['s'][];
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
  const g = await serverProfile<School>(`/schools/${slug}`);
  if (!g) return { title: 'School not found' };
  if (g.locked) return { title: g.locked.name, robots: { index: false } };
  const s = g.data;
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

  const g = await serverProfile<School>(`/schools/${slug}`);
  if (!g) notFound();
  if (g.locked) return <LockedProfile teaser={g.locked} back="/schools" />;
  const s = g.data;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const classOptions = s.levels.flatMap((l) => [...CLASS_LABELS[l]]);
  const hasSubjects = s.subjectsOLevel.length + s.combinationsALevel.length + s.vocationalSubjects.length > 0;
  // Owner's order: name and key facts, then description and photos, facilities, fees; then personnel,
  // academics, UNEB performance, co-curricular, applications, reviews and contact. Each thing is shown once:
  // the name only in the title, the key facts only in the header. Empty optional sections are hidden.
  const sections: NavSection[] = [
    { id: 'about', label: 'About', count: s.photos.length || undefined },
    { id: 'facilities', label: 'Facilities', count: s.facilities.length },
    { id: 'fees', label: 'Fees', count: new Set(s.fees.map((f) => f.classLabel)).size },
    ...(s.personnel.length ? [{ id: 'personnel', label: 'Personnel', count: s.personnel.length }] : []),
    ...(hasSubjects ? [{ id: 'subjects', label: 'Subjects' }] : []),
    ...(s.results.length ? [{ id: 'performance', label: 'UNEB performance' }] : []),
    ...(s.activities.length
      ? [{ id: 'activities', label: 'Co-curricular', count: s.activities.length }]
      : []),
    { id: 'apply', label: 'Applications', count: s.admissions.length },
    { id: 'reviews', label: 'Reviews', count: s.reviewCount },
    { id: 'location', label: 'Contact & location' },
  ];
  const facts = (
    [
      ['School type', labels(s.levels)],
      ['Gender', s.gender === 'MIXED' ? 'Boys and girls' : label(s.gender)],
      ['Day or boarding', label(s.boardingType)],
      ['Religion', s.religion ? label(s.religion) : null],
      ['Curriculum', s.curricula.length ? labels(s.curricula) : null],
      ['Ownership', s.ownership ? label(s.ownership) : null],
      ['Founded', s.foundedYear ? String(s.foundedYear) : null],
      ['Students', s.studentsCount?.toLocaleString() ?? null],
      ['Reg. no.', s.registrationNo],
    ] as [string, string | null][]
  ).filter((f): f is [string, string] => Boolean(f[1]));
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
        </Link>
      </nav>
      {!s.verified && (
        <div className="mt-4 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn" role="status">
          Preview: this listing is {label(s.status).toLowerCase()} and not visible to the public yet.
        </div>
      )}

      {/* ── 1. Name and key facts; the rating on the right ── */}
      <header className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row">
          <ProfileLogo
            src={s.logoUrl ?? s.photos[0]?.thumb}
            logo={Boolean(s.logoUrl)}
            fallback={initials(s.name)}
            verified={s.verified}
          />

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

      {/* ── Next intake and the actions (sticks on wide screens) ── */}
      <StickyStrip
        aria-label="Admissions and actions"
        className="mt-4 grid gap-3 rounded-[12px] bg-white p-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:p-3.5"
      >
        <p className="flex items-start gap-2 text-[14px] text-ink/80">
          <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden />
          {intakeLine}
        </p>

        <div className="flex flex-wrap gap-2 md:justify-end">
          <a href="#enquiry" className={cn(buttonVariants({ variant: 'primary' }), profilePrimary)}>
            <Send className="size-4" aria-hidden /> Ask the school
          </a>
          <WhatsAppButton number={s.whatsapp} name={s.name} />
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

      {/* ── Side list · content · enquiry ── */}
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[190px_minmax(0,1fr)_340px] lg:items-start">
        <SectionNav sections={sections} variant="side" className="hidden xl:block" />

        <div className="min-w-0 space-y-4">
          <Section id="about" icon={Info} title="About the school" tone="bg-info-bg text-info">
            <div className="space-y-4">
              {s.description && <SummaryCard tag="Description" text={s.description} />}
              <PhotoHero name={s.name} photos={s.photos} className="" />
            </div>
          </Section>

          <Section id="facilities" icon={Building2} title="Facilities" tone="bg-ok-bg text-ok">
            <FacilitiesGallery facilities={s.facilities} photos={s.photos} />
          </Section>

          <Section id="fees" icon={Wallet} title="School fees" tone="bg-warn-bg text-warn">
            <FeesPivot fees={s.fees} year={s.feesYear} />
          </Section>

          {s.personnel.length > 0 && (
            <Section id="personnel" icon={Users} title="School personnel" tone="bg-violet-bg text-violet">
              <PersonnelGrid people={s.personnel} />
            </Section>
          )}

          {hasSubjects && (
            <Section
              id="subjects"
              icon={BookOpen}
              title="Subjects and combinations"
              tone="bg-info-bg text-info"
            >
              <SubjectsBlock
                rows={[
                  { title: 'O-Level subjects', items: s.subjectsOLevel },
                  { title: 'A-Level combinations', items: s.combinationsALevel },
                  { title: 'Vocational subjects', items: s.vocationalSubjects },
                ]}
              />
            </Section>
          )}

          {s.results.length > 0 && (
            <Section id="performance" icon={Trophy} title="UNEB performance" tone="bg-warn-bg text-warn">
              <ResultsBlock results={s.results} />
              <p className="mt-2 text-xs text-muted">As given by the school.</p>
            </Section>
          )}

          {s.activities.length > 0 && (
            <Section id="activities" icon={Music} title="Co-curricular activities" tone="bg-ok-bg text-ok">
              <ActivitiesBlock items={s.activities} />
            </Section>
          )}

          <Section id="apply" icon={ClipboardCheck} title="Applications" tone="bg-violet-bg text-violet">
            <Applications admissions={s.admissions} profileDoc={s.profileDoc} />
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

          <Section id="location" icon={MapPin} title="Contact & location" tone="bg-bad-bg text-bad">
            <SchoolContact
              info={{
                address: s.address,
                district: s.district.name,
                phone: s.phone,
                email: s.email,
                website: s.website,
              }}
            />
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

        <aside aria-label="Contact the school" className="space-y-4">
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
                  text: 'Messages are free. The school replies to you directly.',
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
        <section className="mt-8">
          <h2 className="mb-4 text-[20px] font-extrabold text-ink">Similar schools in {s.district.name}</h2>
          <div className="space-y-3">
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
      <MobileActionBar
        priceLabel="Fees from, per term"
        price={s.minFeeUGX !== null ? ugx(s.minFeeUGX) : 'Ask for fees'}
        whatsapp={s.whatsapp}
        name={s.name}
      />
    </ProfilePage>
  );
}
