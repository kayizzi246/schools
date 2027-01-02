import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookOpen, GraduationCap, Church, Mail, Music, Navigation, Phone, Users } from 'lucide-react';
import {
  CLASS_LABELS,
  CURRICULUM_OPTIONS,
  categoryLabel,
  faithLabel,
  curriculumChoice,
  videoEmbedUrl,
  type SchoolLevel,
} from '@edu/shared';
import { ApplyOnline } from '@/components/listing/apply-online';
import { JsonLd } from '@/components/listing/json-ld';
import { LocationMap } from '@/components/listing/location-map';
import {
  ActivitiesBlock,
  Applications,
  FeesPivot,
  SchoolContact,
  PersonnelGrid,
  ResultsBlock,
  type Activity,
  type ExamResult,
  type Person,
} from '@/components/listing/school-sections';
import {
  ContactCard,
  Fold,
  ListingColumns,
  ListingHead,
  Part,
  contactBtn,
  contactBtnLight,
  type Fact,
} from '@/components/listing/listing-layout';
import { ProfileLogo, ProfilePage, profileAction } from '@/components/listing/profile-parts';
import { FloatingContact } from '@/components/listing/floating-contact';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import {
  BursaryNote,
  SchoolDetails,
  SchoolFacilities,
  SchoolSubjects,
} from '@/components/listing/school-details';
import { CountContacts } from '@/components/listing/count-contacts';
import { TrackView } from '@/components/listing/track-view';
import { CompareButton } from '@/components/listing/compare-button';
import { PhotoHero } from '@/components/listing/photo-hero';
import { BackButton } from '@/components/listing/back-button';
import { ShareButton } from '@/components/listing/share-button';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { SchoolMiniCard } from '@/components/listing/mini-cards';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { waLink } from '@/lib/whatsapp';
import { SeoLanding } from '@/components/search/seo-landing';
import { ClaimPageCard } from '@/components/listing/claim-page-card';
import { Badge } from '@/components/ui/badge';
import { initials, label, labels, ugx } from '@/lib/format';
import { areaLinks, levelLinks, levelSlug, schoolPlace } from '@/lib/school-place';
import { countOf, runSearch } from '@/lib/search-data';
import { howMany, nameAndPlace, schoolDescription, sentence, shareCard } from '@/lib/seo';
import { examRank } from '@/lib/exam';
import { serverProfile } from '@/lib/server-api';
import { ManageHere } from '@/components/access/manage-mine';
import { LockedProfile } from '@/components/access/locked-profile';
import { BRAND } from '@/lib/brand';

// Profiles open with a parent / student pass, so this route is rendered per visitor.
export const dynamic = 'force-dynamic';

interface School {
  id: string;
  /** Somebody of its own runs the page. */
  claimed: boolean;
  views30d: number;
  showsSubjects: boolean;
  slug: string;
  name: string;
  status: string;
  verified: boolean;
  /** The green badge: not on a school from the old site that nobody has claimed. */
  badge: boolean;
  type: string | null;
  country: string;
  bursariesNote: string | null;
  bursariesLocked: boolean;
  unebCentre: string | null;
  unebCentreNo: string | null;
  unebRanking: string | null;
  examPublished?: boolean;
  vocationalStatus: string | null;
  combType: string | null;
  levels: SchoolLevel[];
  boardingType: string;
  gender: string;
  curricula: string[];
  religion: string | null;
  ownership: string | null;
  address: string | null;
  district: { name: string; slug: string };
  lat: number | null;
  lng: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  /** Missing while an older API still answers. */
  otherPhones?: string[];
  whatsapp: string | null;
  /** Plan features (owner's subscription model): video link, online applications, WhatsApp chat */
  videoUrl: string | null;
  videoFile?: { url: string; poster: string | null } | null;
  canApply: boolean;
  canChat: boolean;
  isFeatured: boolean;
  logoUrl: string | null;
  avgRating: number;
  reviewCount: number;
  responseTimeMins: number | null;
  minFeeUGX: number | null;
  photos: {
    url: string;
    medium: string;
    thumb: string;
    ratio: number | null;
    caption: string | null;
    facilitySlug: string | null;
  }[];
  facilities?: { slug: string; name: string }[];
  subjectsOLevel: string[];
  combinationsALevel: string[];
  combinationsArts?: string[];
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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const d = await schoolPlace(slug);
  if (d) {
    const n = await countOf(d.params);
    return {
      title: `Schools in ${d.name}: fees, day & boarding`,
      robots: n === 0 ? { index: false, follow: true } : undefined,
      description: `${sentence(howMany(n, 'school'))} in ${d.name}, Uganda: nursery, primary and secondary. Compare school fees, day or boarding, phone numbers and reviews from parents.`,
      alternates: { canonical: `/schools/${slug}` },
    };
  }
  const g = await serverProfile<School>(`/schools/${slug}`);
  if (!g) return { title: 'School not found' };
  if (g.locked) return { title: g.locked.name, robots: { index: false } };
  const s = g.data;
  const desc = schoolDescription({
    name: s.name,
    kind: s.type ? label(s.type) : labels(s.levels),
    category: s.gender ? categoryLabel(s.gender, s.boardingType) : '',
    district: s.district.name,
    fee: s.minFeeUGX === null ? null : ugx(s.minFeeUGX),
    exam: s.examPublished ? examRank(s.unebRanking) : null,
    reviews: s.reviewCount,
    rating: s.avgRating,
    phone: Boolean(s.phone),
  });
  return {
    title: `${nameAndPlace(s.name, s.district.name)}: fees & contacts`,
    description: desc,
    alternates: { canonical: `/schools/${slug}` },
    openGraph: shareCard(s.name, desc, s.photos[0]?.url),
    robots: s.verified ? undefined : { index: false },
  };
}

export default async function SchoolOrDistrictPage({ params }: Props) {
  const { slug } = await params;
  const place = await schoolPlace(slug);
  if (place) {
    const [data, areas] = await Promise.all([runSearch(place.params), areaLinks(place)]);
    return (
      <SeoLanding
        title={`Schools in ${place.name}`}
        intro={`${howMany(data.total, 'nursery, primary and secondary school')}. Compare fees, then call.`}
        data={data}
        params={place.params}
        links={levelLinks(place)}
        areas={areas}
      />
    );
  }

  const g = await serverProfile<School>(`/schools/${slug}`);
  if (!g) notFound();
  if (g.locked) return <LockedProfile teaser={g.locked} back="/schools" />;
  const s = g.data;
  // WhatsApp instead of Email (owner, 2026-12-12): the school's WhatsApp number, else its phone number.
  // "Live chat" (WhatsApp) comes with the Standard plan and up (owner's subscription model, 2026-12-14).
  const wa = s.canChat ? (s.whatsapp ?? s.phone) : null;
  const video = s.videoUrl ? videoEmbedUrl(s.videoUrl) : null;
  const classOptions = s.levels.flatMap((l) => [...CLASS_LABELS[l]]);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  // Owner's reference layout (a property-listing page, 2026-12-12) with the fields of the owner's Access form
  // (2026-12-28): photos; then the name and fees, type / category / curriculum / faith, bursaries, school details,
  // video, fees table, subjects, fold-out rows, contact and reviews; the contact card on the right. Each thing is shown once; empty parts are left out.
  const curriculum = CURRICULUM_OPTIONS.find((o) => o.value === curriculumChoice(s.curricula))?.label;
  const topFacts: Fact[] = [
    { label: 'Type', value: s.type ? label(s.type) : labels(s.levels), icon: GraduationCap },
    { label: 'Category', value: s.gender ? categoryLabel(s.gender, s.boardingType) : null, icon: Users },
    {
      label: 'Curriculum',
      value: s.curricula.length ? (curriculum ?? labels(s.curricula)) : null,
      icon: BookOpen,
    },
    { label: 'Faith', value: s.religion ? faithLabel(s.religion) : null, icon: Church },
  ];
  const only = s.levels.length === 1 ? s.levels[0]! : null;
  const trail = [
    { name: 'Schools', href: '/schools' },
    { name: s.district.name, href: `/schools/${s.district.slug}` },
    ...(only ? [{ name: label(only), href: `/schools/${s.district.slug}/${levelSlug(only)}` }] : []),
  ];
  const address = s.address ?? s.district.name;
  const topFee = Math.max(0, ...s.fees.map((f) => f.tuitionUGX));
  const hasSubjects =
    s.subjectsOLevel.length + s.combinationsALevel.length + s.vocationalSubjects.length > 0 ||
    Boolean(s.combType && s.combType !== 'NOT_APPLICABLE');

  return (
    <ProfilePage narrow>
      <TrackView
        targetType="SCHOOL"
        targetId={s.id}
        recent={{
          kind: 'schools',
          href: `/schools/${s.slug}`,
          name: s.name,
          place: s.district.name,
          logoUrl: s.logoUrl,
        }}
      />
      <CountContacts targetType="SCHOOL" targetId={s.id} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3">
          <BackButton fallback="/schools" label="Back to schools" />
          {/* One tap to the other schools of the district, and the way to this page for Google. */}
          <nav aria-label="Breadcrumb" className="text-[14px] text-muted">
            {trail.map((t, i) => (
              <span key={t.href}>
                {i > 0 && ' / '}
                <Link
                  href={t.href}
                  className="inline-flex min-h-11 items-center font-semibold text-navy hover:underline"
                >
                  {t.name}
                </Link>
              </span>
            ))}
          </nav>
        </div>
        <ManageHere kind="school" id={s.id} />
      </div>
      {/* The name first, then the photos (owner, 2026-12-29). */}
      <div className="mt-3">
        <ListingHead
          badges={
            <>
              {s.badge && <Badge tone="green">Verified</Badge>}
              {s.isFeatured && <Badge tone="amber">Featured</Badge>}
            </>
          }
          title={s.name}
          place={address}
          // Lowest to highest, one size, no "per term" (owner, 2026-12-28); the fees table says it.
          price={
            s.minFeeUGX === null
              ? null
              : topFee > s.minFeeUGX
                ? `${ugx(s.minFeeUGX)} to ${ugx(topFee)}`
                : ugx(s.minFeeUGX)
          }
          askHref={s.phone ? `tel:${s.phone.replace(/[^\d+]/g, '')}` : undefined}
          actions={
            <>
              <ShortlistButton targetType="SCHOOL" targetId={s.id} size="md" className={profileAction} />
              <CompareButton
                id={s.id}
                name={s.name}
                category="schools"
                size="md"
                label="Compare"
                className={profileAction}
              />
              <ShareButton title={s.name} path={`/schools/${s.slug}`} className={profileAction} />
            </>
          }
        />
      </div>
      {!s.verified && (
        <div className="mt-3 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn" role="status">
          Preview: this listing is {label(s.status).toLowerCase()} and not visible to the public yet.
        </div>
      )}

      <ListingColumns
        bar
        top={<PhotoHero name={s.name} photos={s.photos} />}
        main={
          <>
            {/* One block straight after the name (owner, 2026-12-28; before: coloured boxes, then more below). */}
            <Part id="about" title="School details" className="mt-0 md:mt-0">
              <SchoolDetails s={s} facts={topFacts} />
            </Part>

            {Boolean(s.facilities?.length) && (
              <Part id="facilities" title="Facilities">
                <SchoolFacilities items={s.facilities!} />
              </Part>
            )}

            {(s.bursariesNote || s.bursariesLocked) && (
              <div className="mt-4">
                <BursaryNote text={s.bursariesNote} />
              </div>
            )}

            {s.videoFile && (
              <Part id="video" title="Video">
                {/* Loads only when played, to save the visitor's data. */}
                <video
                  src={s.videoFile.url}
                  poster={s.videoFile.poster ?? undefined}
                  controls
                  playsInline
                  preload="none"
                  aria-label={`Video of ${s.name}`}
                  className="aspect-video w-full rounded-[14px] bg-black"
                />
              </Part>
            )}

            {!s.videoFile && video && (
              <Part id="video" title="Video">
                <div className="aspect-video overflow-hidden rounded-[14px] bg-navy-deep">
                  <iframe
                    src={video}
                    title={`Video of ${s.name}`}
                    className="h-full w-full"
                    loading="lazy"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              </Part>
            )}

            <Part id="fees" title="School fees">
              <FeesPivot fees={s.fees} year={s.feesYear} />
            </Part>

            {hasSubjects && (
              <Part id="subjects" title="Subjects">
                <SchoolSubjects
                  oLevel={s.levels.includes('O_LEVEL')}
                  subjects={s.subjectsOLevel}
                  combinations={s.combinationsALevel}
                  arts={s.combinationsArts ?? []}
                  combType={s.combType}
                  vocational={s.vocationalSubjects}
                />
              </Part>
            )}

            {/* Open, not folded away (owner, 2026-12-29). */}
            <Part id="apply" title="Applications">
              <Applications
                admissions={s.admissions}
                profileDoc={s.profileDoc}
                canApply={s.canApply}
                phone={s.phone}
              />
            </Part>

            {s.results.length > 0 && (
              <Part id="performance" title="UNEB performance">
                <ResultsBlock results={s.results} />
                <p className="mt-2 text-[13.5px] text-muted">As given by the school.</p>
              </Part>
            )}

            {(s.personnel.length > 0 || s.activities.length > 0) && (
              <div className="mt-5 space-y-2">
                {s.personnel.length > 0 && (
                  <Fold id="personnel" title="School personnel" icon={Users} count={s.personnel.length}>
                    <PersonnelGrid people={s.personnel} />
                  </Fold>
                )}
                {s.activities.length > 0 && (
                  <Fold
                    id="activities"
                    title="Co-curricular activities"
                    icon={Music}
                    count={s.activities.length}
                  >
                    <ActivitiesBlock items={s.activities} />
                  </Fold>
                )}
              </div>
            )}

            <Part id="location" title="Contact & location">
              <SchoolContact
                showAll
                info={{
                  address: s.address,
                  district: s.district.name,
                  country: label(s.country),
                  phone: s.phone,
                  otherPhones: s.otherPhones,
                  email: s.email,
                  website: s.website,
                }}
              />
              {s.lat !== null && s.lng !== null && (
                <div className="mt-3 space-y-3">
                  <div className="overflow-hidden rounded-[14px]">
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
            </Part>

            {/* After the contact details (owner, 2026-12-29). */}
            <Part id="reviews" title="Reviews">
              <Reviews
                data={s.reviews}
                avg={s.avgRating}
                count={s.reviewCount}
                targetType="SCHOOL"
                targetId={s.id}
                name={s.name}
              />
            </Part>
            {!s.claimed && (
              <ClaimPageCard
                kind="school"
                id={s.id}
                views={s.views30d}
                className="mx-auto mt-6 max-w-[380px] lg:hidden"
              />
            )}
          </>
        }
        aside={
          <>
            <ContactCard
              heading="Listed school"
              name={s.name}
              place={address}
              logo={
                <ProfileLogo
                  src={s.logoUrl ?? s.photos[0]?.thumb}
                  logo={Boolean(s.logoUrl)}
                  name={s.name}
                  fallback={initials(s.name)}
                  small
                />
              }
            >
              <nav aria-label="Contact the school" className="space-y-2">
                {s.canApply && (
                  <ApplyOnline
                    schoolId={s.id}
                    schoolName={s.name}
                    classOptions={classOptions}
                    boardingType={s.boardingType}
                  />
                )}
                {s.phone && (
                  <a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`} className={contactBtn}>
                    <Phone className="size-4" aria-hidden /> Call us
                  </a>
                )}
                {wa && (
                  <a
                    href={waLink(
                      wa,
                      `Hello ${s.name}, I found you on ${BRAND} and would like to ask about admissions.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={contactBtnLight}
                  >
                    <WhatsAppIcon className="size-4" /> WhatsApp us
                  </a>
                )}
                {!wa && s.email && (
                  <a href={`mailto:${s.email}`} className={contactBtnLight}>
                    <Mail className="size-4" aria-hidden /> Email
                  </a>
                )}
                {!s.phone && !s.whatsapp && !s.email && (
                  <a href="#location" className={contactBtnLight}>
                    See contact details
                  </a>
                )}
              </nav>
            </ContactCard>
            {!s.claimed && (
              <ClaimPageCard kind="school" id={s.id} views={s.views30d} className="mt-3 max-lg:hidden" />
            )}
          </>
        }
      />

      {s.similar.length > 0 && (
        <section aria-labelledby="similar-title" className="mt-5">
          <h2 id="similar-title" className="mb-3 text-[21px] font-[800] text-ink">
            Similar schools in {s.district.name}
          </h2>
          {/* Same row cards as the schools list (owner, 2026-12-14). */}
          <ul className="space-y-3">
            {s.similar.map((x, n) => (
              <li key={x.id} className={n > 1 ? 'max-md:hidden' : undefined}>
                <SchoolMiniCard s={x} />
              </li>
            ))}
          </ul>
          <Link
            href={`/schools/${s.district.slug}`}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-navy px-5 text-[15px] font-bold text-white hover:bg-navy-deep"
          >
            All schools in {s.district.name}
          </Link>
        </section>
      )}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [...trail, { name: s.name, href: `/schools/${s.slug}` }].map((t, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: t.name,
            item: `${site}${t.href}`,
          })),
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'School',
          name: s.name,
          url: `${site}/schools/${s.slug}`,
          telephone: s.phone ?? undefined,
          email: s.email ?? undefined,
          address: {
            '@type': 'PostalAddress',
            streetAddress: s.address ?? undefined,
            addressLocality: s.district.name,
            addressCountry: { KENYA: 'KE', RWANDA: 'RW', TANZANIA: 'TZ' }[s.country] ?? 'UG',
          },
          geo: s.lat !== null ? { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng } : undefined,
          image: s.photos.map((p) => p.url),
          aggregateRating: s.reviewCount
            ? { '@type': 'AggregateRating', ratingValue: s.avgRating.toFixed(1), reviewCount: s.reviewCount }
            : undefined,
        }}
      />
      <FloatingContact whatsapp={wa} phone={s.phone} name={s.name} apply={s.canApply} fee={s.minFeeUGX} />
    </ProfilePage>
  );
}
