import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Building,
  CalendarDays,
  ChevronRight,
  Clock,
  GraduationCap,
  Landmark,
  Navigation,
  Phone,
  Send,
} from 'lucide-react';
import { CompareButton } from '@/components/listing/compare-button';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { JsonLd } from '@/components/listing/json-ld';
import { LocationMap } from '@/components/listing/location-map';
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
import { ProfileLogo, ProfilePage, anchorScroll, profileAction } from '@/components/listing/profile-parts';
import { MobileActionBar } from '@/components/listing/mobile-action-bar';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { PhotoHero } from '@/components/listing/photo-hero';
import { BackButton } from '@/components/listing/back-button';
import { SchoolContact } from '@/components/listing/school-sections';
import { ShareButton } from '@/components/listing/share-button';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { SummaryCard } from '@/components/listing/summary-card';
import { CountContacts } from '@/components/listing/count-contacts';
import { TrackView } from '@/components/listing/track-view';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { waLink } from '@/lib/whatsapp';
import { ClaimPageCard } from '@/components/listing/claim-page-card';
import { Badge } from '@/components/ui/badge';
import { instituteLabel } from '@edu/shared';
import { duration, initials, label, labels, responseTime, tuition, ugx } from '@/lib/format';
import { shareCard } from '@/lib/seo';
import { serverProfile } from '@/lib/server-api';
import { ManageHere } from '@/components/access/manage-mine';
import { LockedProfile } from '@/components/access/locked-profile';
import { cn } from '@/lib/utils';
import { BRAND } from '@/lib/brand';

// Profiles open with a parent / student pass, so they are rendered per visitor.
export const dynamic = 'force-dynamic';

interface Institution {
  id: string;
  /** Somebody of its own runs the page. */
  claimed: boolean;
  views30d: number;
  slug: string;
  name: string;
  shortName: string | null;
  type: string;
  status: string;
  verified: boolean;
  instituteType: string | null;
  category: string | null;
  ownership: string | null;
  country: string;
  academicUnits: string[];
  awards: string[];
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
  whatsapp: string | null;
  foundedYear: number | null;
  studentsCount: number | null;
  isFeatured: boolean;
  logoUrl: string | null;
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
    duration?: string | null;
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
  const g = await serverProfile<Institution>(`/institutions/${slug}`);
  if (!g) return { title: 'Not found' };
  if (g.locked) return { title: g.locked.name, robots: { index: false } };
  const i = g.data;
  const desc = `${i.name} (${label(i.type)}) in ${i.district.name}: ${i.programmes.length} programme${i.programmes.length === 1 ? '' : 's'}, tuition per semester, intakes and reviews.`;
  return {
    title: `${i.name}: programmes, fees & intakes`,
    description: desc,
    alternates: { canonical: `/institutions/${slug}` },
    openGraph: shareCard(i.name, desc, i.photos[0]?.url),
    robots: i.verified ? undefined : { index: false },
  };
}

export default async function InstitutionPage({ params }: Props) {
  const { slug } = await params;
  const g = await serverProfile<Institution>(`/institutions/${slug}`);
  if (!g) notFound();
  if (g.locked) return <LockedProfile teaser={g.locked} back="/universities" />;
  const i = g.data;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  // Owner's reference layout (a property-listing page, 2026-12-12), like the school profile: the name and
  // tuition, photos, key facts, key features, description, more facts, programmes, campuses, reviews, contact and the question
  // form; the contact card on the right. Each thing is shown once.
  const known = i.programmes.map((p) => p.tuitionPerSemesterUGX).filter((n) => n > 0);
  const minTuition = known.length ? Math.min(...known) : null;
  const intakes = [...new Set(i.programmes.flatMap((p) => p.intakes))];
  const modes = [...new Set(i.programmes.flatMap((p) => p.studyModes))];
  const awards = [...new Set(i.programmes.map((p) => p.awardLevel))];
  const topFacts: Fact[] = [
    {
      label: 'Type',
      value: i.instituteType ? instituteLabel('type', i.instituteType) : label(i.type),
      icon: Landmark,
    },
    { label: 'Programmes', value: String(i.programmes.length), icon: GraduationCap },
    ...(modes.length ? [{ label: 'Study modes', value: labels(modes), icon: Clock }] : []),
    ...(intakes.length ? [{ label: 'Intakes', value: labels(intakes), icon: CalendarDays }] : []),
  ];
  const features = [
    i.isAccredited ? `Accredited${i.accreditationNo ? ` (${i.accreditationNo})` : ''}` : null,
    i.hostels ? 'Hostels available' : null,
    i.campuses.length > 1 ? `${i.campuses.length} campuses` : null,
    i.awards.length ? `Awards: ${i.awards.join(', ')}` : awards.length ? `Awards: ${labels(awards)}` : null,
  ].filter((x): x is string => Boolean(x));
  const moreFacts: Fact[] = (
    [
      ['Category', i.category && instituteLabel('category', i.category)],
      ['Ownership', i.ownership && label(i.ownership)],
      ['Country', label(i.country)],
      ['Academic units', i.academicUnits.join(', ') || null],
      ['Founded', i.foundedYear ? String(i.foundedYear) : null],
      ['Students', i.studentsCount?.toLocaleString() ?? null],
      ['Hostels', i.hostels ? 'Yes' : 'No'],
      ['Main campus', i.campuses.find((c) => c.isMain)?.district ?? null],
    ] as [string, string | null][]
  )
    .filter((f): f is [string, string] => Boolean(f[1]))
    .map(([l, v]) => ({ label: l, value: v }));
  const reply = responseTime(i.responseTimeMins);
  const place = i.address ?? i.district.name;

  return (
    <ProfilePage narrow>
      <TrackView
        targetType="INSTITUTION"
        targetId={i.id}
        recent={{
          kind: 'institutions',
          href: `/institutions/${i.slug}`,
          name: i.name,
          place: i.district.name,
          logoUrl: i.logoUrl,
        }}
      />
      <CountContacts targetType="INSTITUTION" targetId={i.id} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <BackButton fallback="/institutions" label="Back to universities" />
        <ManageHere kind="institution" id={i.id} />
      </div>
      {/* The name first, then the photos, like the school page (owner, 2026-12-29). */}
      <div className="mt-3">
        <ListingHead
          badges={
            <>
              {i.verified && <Badge tone="green">Verified</Badge>}
              {i.isAccredited && <Badge tone="blue">Accredited</Badge>}
              {i.isFeatured && <Badge tone="amber">Featured</Badge>}
            </>
          }
          title={i.name}
          place={place}
          price={minTuition !== null ? ugx(minTuition) : null}
          priceNote="per semester, lowest programme"
          actions={
            <>
              <ShortlistButton targetType="INSTITUTION" targetId={i.id} size="md" className={profileAction} />
              <CompareButton
                id={i.id}
                name={i.name}
                category="institutions"
                size="md"
                className={profileAction}
              />
              <ShareButton title={i.name} path={`/institutions/${i.slug}`} className={profileAction} />
            </>
          }
          meta={
            <>
              <a href="#reviews" className="font-semibold text-navy hover:underline">
                {i.reviewCount
                  ? `${i.avgRating.toFixed(1)} ★ · ${i.reviewCount} review${i.reviewCount === 1 ? '' : 's'}`
                  : 'No reviews yet'}
              </a>
              {reply && <span>Replies {reply}</span>}
            </>
          }
        />
      </div>
      {!i.verified && (
        <div className="mt-3 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn" role="status">
          Preview: this listing is {label(i.status).toLowerCase()} and not visible to the public yet.
        </div>
      )}

      <ListingColumns
        bar
        top={<PhotoHero name={i.name} photos={i.photos} />}
        main={
          <>
            <FactRow facts={topFacts} />

            {features.length > 0 && (
              <Part id="features" title="Key features">
                <KeyFeatures items={features} />
              </Part>
            )}

            {i.description && (
              <Part id="about" title="Description">
                <SummaryCard plain text={i.description} />
              </Part>
            )}

            <FactRow facts={moreFacts} className="mt-5" />

            <Part id="programmes" title={`Programmes (${i.programmes.length})`}>
              {i.programmes.length > 0 && (
                <ul className="space-y-2 md:hidden">
                  {i.programmes.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/programmes/${p.slug}`}
                        className="flex items-center gap-3 rounded-[14px] bg-[#eef6f0] p-3.5 focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] leading-snug font-[800] text-ink">{p.name}</span>
                          <span className="mt-0.5 block text-[14px] text-muted">
                            {[label(p.awardLevel), duration(p.durationMonths, p.duration)]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          <span className="mt-1 block text-[15.5px] font-[700] text-[#14532d]">
                            {tuition(p.tuitionPerSemesterUGX)}
                          </span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-navy" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {i.programmes.length ? (
                <div
                  tabIndex={0}
                  className="max-md:hidden overflow-x-auto rounded-[16px] border border-line bg-white"
                >
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="bg-[#f6f8fb]">
                      <tr className="border-b border-line text-[13.5px] text-muted">
                        {['Programme', 'Award', 'Duration', 'Study modes', 'Intakes', 'Per semester'].map(
                          (h) => (
                            <th key={h} scope="col" className="px-3 py-2.5 font-semibold">
                              {h}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {i.programmes.map((p) => (
                        <tr key={p.id} className="border-b border-line last:border-0 hover:bg-[#fafbfd]">
                          <th scope="row" className="px-3 py-3 font-[600]">
                            <Link href={`/programmes/${p.slug}`} className="text-navy hover:underline">
                              {p.name}
                            </Link>
                            {p.faculty && (
                              <span className="block text-xs font-normal text-muted">{p.faculty}</span>
                            )}
                          </th>
                          <td className="px-3 py-3">
                            <Badge tone="blue">{label(p.awardLevel)}</Badge>
                          </td>
                          <td className="px-3 py-3">{duration(p.durationMonths, p.duration)}</td>
                          <td className="px-3 py-3">{labels(p.studyModes)}</td>
                          <td className="px-3 py-3">{labels(p.intakes)}</td>
                          <td className="px-3 py-3 font-bold whitespace-nowrap text-ink">
                            {tuition(p.tuitionPerSemesterUGX)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted">No programmes listed yet.</p>
              )}
            </Part>

            {i.campuses.length > 0 && (
              <div className="mt-5">
                <Fold id="campuses" title="Campuses" icon={Building} count={i.campuses.length}>
                  <ul className="space-y-2 text-[15.5px]">
                    {i.campuses.map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{c.name}</span>
                        <span className="text-muted">
                          {[c.address, c.district].filter(Boolean).join(', ')}
                        </span>
                        {c.isMain && <Badge tone="blue">Main</Badge>}
                      </li>
                    ))}
                  </ul>
                </Fold>
              </div>
            )}

            <Part id="location" title="Contact & location">
              <SchoolContact
                info={{
                  address: i.address,
                  district: i.district.name,
                  phone: i.phone,
                  email: i.email,
                  website: i.website,
                }}
              />
              {i.lat !== null && i.lng !== null && (
                <div className="mt-3 space-y-3">
                  <div className="overflow-hidden rounded-[14px]">
                    <LocationMap id={i.id} name={i.name} lat={i.lat} lng={i.lng} kind="institution" />
                  </div>
                  <a
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 font-semibold text-navy hover:bg-page"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Navigation className="size-4" aria-hidden /> Get directions
                  </a>
                </div>
              )}
            </Part>

            <div id="enquiry" className={cn(anchorScroll, 'mt-5')}>
              <EnquiryCard
                target={{
                  kind: 'institution',
                  id: i.id,
                  name: i.name,
                  phone: i.phone,
                  responseTimeMins: i.responseTimeMins,
                  classOptions: ['General question', ...i.programmes.map((p) => p.name)],
                }}
              />
            </div>

            {/* After the contact details (owner, 2026-12-29). */}
            <Part id="reviews" title="Reviews">
              <Reviews
                data={i.reviews}
                avg={i.avgRating}
                count={i.reviewCount}
                targetType="INSTITUTION"
                targetId={i.id}
                name={i.name}
              />
            </Part>
            {!i.claimed && (
              <ClaimPageCard
                kind="institution"
                id={i.id}
                views={i.views30d}
                className="mx-auto mt-6 max-w-[380px] lg:hidden"
              />
            )}
          </>
        }
        aside={
          <>
            <ContactCard
              heading={label(i.type)}
              name={i.name}
              place={place}
              logo={
                <ProfileLogo
                  src={i.logoUrl ?? i.photos[0]?.thumb}
                  logo={Boolean(i.logoUrl)}
                  name={i.name}
                  fallback={initials(i.name)}
                  small
                />
              }
            >
              <a href="#enquiry" className={contactBtn}>
                <Send className="size-4" aria-hidden /> Ask a question
              </a>
              {i.whatsapp && (
                <a
                  href={waLink(
                    i.whatsapp,
                    `Hello ${i.name}, I found you on ${BRAND} and would like to ask about admissions.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={contactBtnLight}
                >
                  <WhatsAppIcon className="size-4" /> WhatsApp
                </a>
              )}
              {i.phone && (
                <a href={`tel:${i.phone.replace(/[^\d+]/g, '')}`} className={contactBtnLight}>
                  <Phone className="size-4" aria-hidden /> Call
                </a>
              )}
            </ContactCard>
            {!i.claimed && (
              <ClaimPageCard kind="institution" id={i.id} views={i.views30d} className="mt-3 max-lg:hidden" />
            )}
          </>
        }
      />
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
      <MobileActionBar
        priceLabel="Tuition from, per semester"
        price={minTuition !== null ? ugx(minTuition) : 'Ask for tuition'}
        ask="Ask"
        whatsapp={i.whatsapp}
        name={i.name}
      />
    </ProfilePage>
  );
}
