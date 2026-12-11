import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Building,
  ExternalLink,
  Globe,
  GraduationCap,
  Home,
  MapPin,
  MessageSquare,
  Navigation,
  Send,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { CompareButton } from '@/components/listing/compare-button';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { JsonLd } from '@/components/listing/json-ld';
import { LocationMap } from '@/components/listing/location-map';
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
  profilePrimary,
  WhatsAppButton,
  stripClass,
} from '@/components/listing/profile-parts';
import { MobileActionBar } from '@/components/listing/mobile-action-bar';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { SectionNav, type NavSection } from '@/components/listing/section-nav';
import { PhotoHero } from '@/components/listing/photo-hero';
import { SchoolContact } from '@/components/listing/school-sections';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { StickyStrip } from '@/components/listing/sticky-strip';
import { SummaryCard } from '@/components/listing/summary-card';
import { RememberView } from '@/components/listing/remember-view';
import { TrackView } from '@/components/listing/track-view';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Stars } from '@/components/ui/stars';
import { EMPTY, duration, initials, label, labels, responseTime, ugx } from '@/lib/format';
import { serverProfile } from '@/lib/server-api';
import { LockedProfile } from '@/components/access/locked-profile';
import { cn } from '@/lib/utils';

// Profiles open with a parent / student pass, so they are rendered per visitor.
export const dynamic = 'force-dynamic';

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
    studyModes: string[];
    intakes: string[];
    tuitionPerSemesterUGX: number;
    faculty: string | null;
  }[];
  reviews: ReviewsData;
}
type Props = { params: Promise<{ slug: string }> };

const orEmpty = (xs: string[]) => (xs.length ? xs : [EMPTY]);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const g = await serverProfile<Institution>(`/institutions/${slug}`);
  if (!g) return { title: 'Not found' };
  if (g.locked) return { title: g.locked.name, robots: { index: false } };
  const i = g.data;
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
  const g = await serverProfile<Institution>(`/institutions/${slug}`);
  if (!g) notFound();
  if (g.locked) return <LockedProfile teaser={g.locked} back="/universities" />;
  const i = g.data;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const sections: NavSection[] = [
    { id: 'about', label: 'Overview' },
    { id: 'programmes', label: 'Programmes', count: i.programmes.length },
    { id: 'campuses', label: 'Campuses', count: i.campuses.length },
    { id: 'reviews', label: 'Reviews', count: i.reviewCount },
    { id: 'location', label: 'Contact & location' },
  ];
  const facts: [string, string][] = [
    ['Type', label(i.type)],
    ['Programmes', String(i.programmes.length)],
    ['Founded', i.foundedYear ? String(i.foundedYear) : EMPTY],
    ['Students', i.studentsCount?.toLocaleString() ?? EMPTY],
    ['Hostels', i.hostels ? 'Yes' : 'No'],
  ];
  const minTuition = i.programmes.length
    ? Math.min(...i.programmes.map((p) => p.tuitionPerSemesterUGX))
    : null;
  const intakes = [...new Set(i.programmes.flatMap((p) => p.intakes))];
  const reply = responseTime(i.responseTimeMins);

  return (
    <ProfilePage>
      <RememberView
        item={{
          href: `/institutions/${slug}`,
          name: i.name,
          kind: 'University / college',
          imageUrl: i.photos[0]?.thumb ?? null,
        }}
      />
      <TrackView targetType="INSTITUTION" targetId={i.id} />

      <nav aria-label="Breadcrumb" className="text-sm font-medium text-muted">
        <Link href="/institutions" className="hover:text-navy hover:underline">
          Universities & colleges
        </Link>{' '}
        / <span className="text-ink">{i.name}</span>
      </nav>
      {!i.verified && (
        <div className="mt-4 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn" role="status">
          Preview: this listing is {label(i.status).toLowerCase()} and not visible to the public yet.
        </div>
      )}

      {/* ── Photo hero: the institution's pictures first ── */}
      <PhotoHero name={i.name} photos={i.photos} />

      {/* ── Profile header: logo, name and key facts; the rating on the right ── */}
      <header className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row">
          <ProfileLogo
            src={i.logoUrl ?? i.photos[0]?.thumb}
            logo={Boolean(i.logoUrl)}
            fallback={initials(i.name)}
            verified={i.verified}
          />

          <ProfileTitle
            title={i.name}
            meta={
              <>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4 text-orange" aria-hidden /> {i.address ?? i.district.name}
                </span>
                {reply && <span>Replies {reply}</span>}
                {i.isAccredited && <Badge tone="blue">Accredited</Badge>}
                {i.isFeatured && <Badge tone="amber">Featured</Badge>}
              </>
            }
            facts={facts}
          />
        </div>

        <RatingBox avg={i.avgRating} count={i.reviewCount} breakdown={i.reviews.breakdown} />
      </header>

      {/* ── Highlight strip: tuition from, intakes, and the actions ── */}
      <StickyStrip aria-label="Tuition and intakes" className={stripClass}>
        <PriceBox
          label="Tuition from"
          unit="per semester"
          value={minTuition !== null ? ugx(minTuition) : 'Ask the institution'}
        />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3 pb-2">
            <p className="font-display text-[16px] font-bold text-ink">{i.name}</p>
            <Stars value={i.avgRating} count={i.reviewCount} />
          </div>
          <p className="mt-2 flex items-start gap-2 text-[14px] text-ink/80">
            <GraduationCap className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden />
            {intakes.length
              ? `${i.programmes.length} programmes · intakes in ${labels(intakes)}`
              : 'Ask the institution about programmes and intakes.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 md:col-span-2 xl:col-span-1 xl:justify-end">
          <a href="#enquiry" className={cn(buttonVariants({ variant: 'primary' }), profilePrimary)}>
            <Send className="size-4" aria-hidden /> Ask a question
          </a>
          <WhatsAppButton number={i.whatsapp} name={i.name} />
          <ShortlistButton targetType="INSTITUTION" targetId={i.id} size="md" className={profileAction} />
          <CompareButton
            id={i.id}
            name={i.name}
            category="institutions"
            size="md"
            className={profileAction}
          />
          {i.website && (
            <a
              href={i.website}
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

      <div className="mt-5 pb-3">
        <h2 className="text-[20px] font-extrabold text-ink">{i.name} details</h2>
      </div>

      {/* ── Side list · content · enquiry ── */}
      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[190px_minmax(0,1fr)_340px]">
        <SectionNav sections={sections} variant="side" className="hidden xl:block" />

        <div className="min-w-0 space-y-4">
          <div id="about" className={cn(anchorScroll, 'space-y-4')}>
            <SummaryCard
              tag={`${label(i.type)} summary`}
              title={`${i.name} at a glance`}
              text={i.description ?? `${i.name} is a ${label(i.type).toLowerCase()} in ${i.district.name}.`}
            />
            <OverviewGrid
              title={`${label(i.type)} overview`}
              rows={[
                ['Type', [label(i.type)]],
                ['Accreditation', [i.isAccredited ? (i.accreditationNo ?? 'Accredited') : EMPTY]],
                ['Study modes', orEmpty([...new Set(i.programmes.flatMap((p) => p.studyModes))].map(label))],
                ['Award levels', orEmpty([...new Set(i.programmes.map((p) => p.awardLevel))].map(label))],
                ['Hostels', [i.hostels ? 'Available' : 'No']],
                ['Founded', [i.foundedYear ? String(i.foundedYear) : EMPTY]],
              ]}
            />
          </div>

          <Section id="programmes" icon={GraduationCap} title="Programmes" tone="bg-warn-bg text-warn">
            {i.programmes.length ? (
              <div tabIndex={0} className="overflow-x-auto rounded-[16px] bg-white">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-[#f6f8fb]">
                    <tr className="border-b border-line text-[12.5px] text-muted">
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
                        <th scope="row" className="px-3 py-3 font-semibold">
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
                        <td className="px-3 py-3">{duration(p.durationMonths)}</td>
                        <td className="px-3 py-3">{labels(p.studyModes)}</td>
                        <td className="px-3 py-3">{labels(p.intakes)}</td>
                        <td className="px-3 py-3 font-bold whitespace-nowrap text-ink">
                          {ugx(p.tuitionPerSemesterUGX)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-muted">No programmes listed yet.</p>
            )}
          </Section>

          <Section id="campuses" icon={Building} title="Campuses" tone="bg-ok-bg text-ok">
            <ul className="flex flex-wrap gap-2">
              {i.campuses.map((c) => (
                <li
                  key={c.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-semibold text-ink"
                >
                  <Building className="size-3.5 text-ok" aria-hidden />
                  {c.name}, {c.district}
                  {c.isMain && <Badge tone="blue">Main</Badge>}
                </li>
              ))}
              {i.hostels && (
                <li className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-semibold text-ink">
                  <Home className="size-3.5 text-ok" aria-hidden /> Hostels available
                </li>
              )}
            </ul>
          </Section>

          <Section id="reviews" icon={Star} title="Reviews" tone="bg-warn-bg text-warn">
            <Reviews
              data={i.reviews}
              avg={i.avgRating}
              count={i.reviewCount}
              targetType="INSTITUTION"
              targetId={i.id}
              name={i.name}
            />
          </Section>

          <Section id="location" icon={MapPin} title="Contact & location" tone="bg-bad-bg text-bad">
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
                <div className="overflow-hidden rounded-[16px]">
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
          </Section>
        </div>

        <aside aria-label="Contact" className="space-y-4">
          <div id="enquiry" className={cn(anchorScroll, asideSticky, 'space-y-4')}>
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
            <GoodToKnow
              items={[
                ...(i.verified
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
                  text: 'Messages are free. The institution replies to you directly.',
                },
                ...(i.website
                  ? [
                      {
                        icon: Globe,
                        tone: 'text-muted',
                        text: (
                          <a
                            href={i.website}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="font-semibold text-navy hover:underline"
                          >
                            Visit the website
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
