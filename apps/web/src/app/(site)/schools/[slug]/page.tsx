import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Home,
  Mail,
  Music,
  Navigation,
  Phone,
  Users,
} from 'lucide-react';
import { CLASS_LABELS, SCHOOL_LEVELS, videoEmbedUrl, type SchoolLevel } from '@edu/shared';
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
  SubjectsBlock,
  type Activity,
  type ExamResult,
  type Person,
} from '@/components/listing/school-sections';
import {
  ContactCard,
  FactRow,
  Fold,
  KeyFeatures,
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
import { SummaryCard } from '@/components/listing/summary-card';
import { RememberView } from '@/components/listing/remember-view';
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
import { Badge } from '@/components/ui/badge';
import { initials, label, labels, responseTime, ugx } from '@/lib/format';
import { getLists, runSearch } from '@/lib/search-data';
import { shareCard } from '@/lib/seo';
import { serverProfile } from '@/lib/server-api';
import { LockedProfile } from '@/components/access/locked-profile';
import { BRAND } from '@/lib/brand';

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
  /** Plan features (owner's subscription model): video link, online applications, WhatsApp chat */
  videoUrl: string | null;
  videoFile?: { url: string; poster: string | null } | null;
  canApply: boolean;
  canChat: boolean;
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
  const desc = `${s.name}, ${s.district.name}: ${labels(s.levels)} · ${label(s.boardingType)}${s.minFeeUGX !== null ? ` · fees from ${ugx(s.minFeeUGX)} per term` : ''}.${s.reviewCount ? ` ${s.reviewCount} review${s.reviewCount === 1 ? '' : 's'} from parents.` : ''}`;
  return {
    title: `${s.name}: fees, admissions & reviews`,
    description: desc,
    alternates: { canonical: `/schools/${slug}` },
    openGraph: shareCard(s.name, desc, s.photos[0]?.url),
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
        intro={`Compare ${data.total} verified schools in ${district.name}: nursery, primary and secondary, day and boarding. See fees per term, admissions and parent reviews, then call or WhatsApp the school.`}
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
  // WhatsApp instead of Email (owner, 2026-12-12): the school's WhatsApp number, else its phone number.
  // "Live chat" (WhatsApp) comes with the Standard plan and up (owner's subscription model, 2026-12-14).
  const wa = s.canChat ? (s.whatsapp ?? s.phone) : null;
  const video = s.videoUrl ? videoEmbedUrl(s.videoUrl) : null;
  const classOptions = s.levels.flatMap((l) => [...CLASS_LABELS[l]]);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  // Owner's reference layout (a property-listing page, 2026-12-12): photos; then the name and fees, key facts, key
  // features, description, more facts, fees table, fold-out rows, reviews and contact; the contact card on the
  // right. Each thing is shown once; empty parts are left out.
  const genderText = s.gender === 'MIXED' ? 'Boys and girls' : label(s.gender);
  const topFacts: Fact[] = [
    { label: 'Level', value: labels(s.levels), icon: GraduationCap },
    { label: 'Type', value: label(s.boardingType), icon: Home },
    { label: 'Gender', value: genderText, icon: Users },
    ...(s.curricula.length ? [{ label: 'Curriculum', value: labels(s.curricula), icon: BookOpen }] : []),
  ];
  const moreFacts: Fact[] = (
    [
      ['Religion', s.religion ? label(s.religion) : null],
      ['Ownership', s.ownership ? label(s.ownership) : null],
      ['Founded', s.foundedYear ? String(s.foundedYear) : null],
      ['Students', s.studentsCount?.toLocaleString() ?? null],
      ['Reg. no.', s.registrationNo],
    ] as [string, string | null][]
  )
    .filter((f): f is [string, string] => Boolean(f[1]))
    .map(([l, v]) => ({ label: l, value: v }));
  const reply = responseTime(s.responseTimeMins);
  const place = s.address ?? s.district.name;
  const hasSubjects = s.subjectsOLevel.length + s.combinationsALevel.length + s.vocationalSubjects.length > 0;

  return (
    <ProfilePage narrow>
      <RememberView
        item={{
          href: `/schools/${s.slug}`,
          name: s.name,
          kind: 'School',
          imageUrl: s.photos[0]?.thumb ?? null,
        }}
      />
      <TrackView targetType="SCHOOL" targetId={s.id} />

      <BackButton fallback="/schools" label="Back to schools" />
      <PhotoHero name={s.name} photos={s.photos} className="mt-3" />
      {!s.verified && (
        <div className="mt-3 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn" role="status">
          Preview: this listing is {label(s.status).toLowerCase()} and not visible to the public yet.
        </div>
      )}

      <ListingColumns
        main={
          <>
            <ListingHead
              badges={
                <>
                  {s.verified && <Badge tone="green">Verified</Badge>}
                  {s.isFeatured && <Badge tone="amber">Featured</Badge>}
                </>
              }
              title={s.name}
              place={place}
              price={s.minFeeUGX !== null ? ugx(s.minFeeUGX) : null}
              priceNote="per term, lowest class"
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
              meta={
                <>
                  <a href="#reviews" className="font-semibold text-navy hover:underline">
                    {s.reviewCount
                      ? `${s.avgRating.toFixed(1)} ★ · ${s.reviewCount} review${s.reviewCount === 1 ? '' : 's'}`
                      : 'No reviews yet'}
                  </a>
                  {reply && <span>Replies {reply}</span>}
                </>
              }
            />

            <FactRow facts={topFacts} className="mt-4" />

            {s.facilities.length > 0 && (
              <Part id="facilities" title="Key features">
                <KeyFeatures items={s.facilities.map((f) => f.name)} />
              </Part>
            )}

            {s.description && (
              <Part id="about" title="Description">
                <SummaryCard plain text={s.description} />
              </Part>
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

            <FactRow facts={moreFacts} className="mt-5" />

            <Part id="fees" title="School fees">
              <FeesPivot fees={s.fees} year={s.feesYear} />
            </Part>

            <div className="mt-5 space-y-2">
              <Fold id="apply" title="Applications" icon={ClipboardCheck} count={s.admissions.length}>
                <Applications admissions={s.admissions} profileDoc={s.profileDoc} />
              </Fold>
              {s.personnel.length > 0 && (
                <Fold id="personnel" title="School personnel" icon={Users} count={s.personnel.length}>
                  <PersonnelGrid people={s.personnel} />
                </Fold>
              )}
              {hasSubjects && (
                <Fold id="subjects" title="Subjects and combinations" icon={BookOpen}>
                  <SubjectsBlock
                    rows={[
                      { title: 'O-Level subjects', items: s.subjectsOLevel },
                      { title: 'A-Level combinations', items: s.combinationsALevel },
                      { title: 'Vocational subjects', items: s.vocationalSubjects },
                    ]}
                  />
                </Fold>
              )}
              {s.results.length > 0 && (
                <Fold id="performance" title="UNEB performance" icon={BarChart3}>
                  <ResultsBlock results={s.results} />
                  <p className="mt-2 text-xs text-muted">As given by the school.</p>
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

            <Part id="location" title="Contact & location">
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
          </>
        }
        aside={
          <ContactCard
            heading="Listed school"
            name={s.name}
            place={place}
            logo={
              <ProfileLogo
                src={s.logoUrl ?? s.photos[0]?.thumb}
                logo={Boolean(s.logoUrl)}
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
        }
      />

      {s.similar.length > 0 && (
        <section aria-labelledby="similar-title" className="mt-7">
          <h2 id="similar-title" className="mb-3 text-[21px] font-[900] text-ink">
            Similar schools in {s.district.name}
          </h2>
          {/* Same row cards as the schools list (owner, 2026-12-14). */}
          <ul className="space-y-3">
            {s.similar.map((x) => (
              <li key={x.id}>
                <SchoolMiniCard s={x} />
              </li>
            ))}
          </ul>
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
      <FloatingContact whatsapp={wa} phone={s.phone} name={s.name} />
    </ProfilePage>
  );
}
