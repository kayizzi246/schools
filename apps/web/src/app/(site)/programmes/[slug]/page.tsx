import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Building,
  CalendarDays,
  Clock,
  GraduationCap,
  Hourglass,
  Navigation,
  Phone,
  Send,
} from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { BackButton } from '@/components/listing/back-button';
import { CompareButton } from '@/components/listing/compare-button';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { JsonLd } from '@/components/listing/json-ld';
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
import { LocationMap } from '@/components/listing/location-map';
import { ProgrammeMiniCard } from '@/components/listing/mini-cards';
import { MobileActionBar } from '@/components/listing/mobile-action-bar';
import { PhotoHero } from '@/components/listing/photo-hero';
import { ProfileLogo, ProfilePage, anchorScroll, profileAction } from '@/components/listing/profile-parts';
import { RememberView } from '@/components/listing/remember-view';
import { SchoolContact } from '@/components/listing/school-sections';
import { ShareButton } from '@/components/listing/share-button';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { SummaryCard } from '@/components/listing/summary-card';
import { TrackView } from '@/components/listing/track-view';
import { Badge } from '@/components/ui/badge';
import { instituteLabel } from '@edu/shared';
import { duration, initials, label, labels, responseTime, tuition, ugx } from '@/lib/format';
import { shareCard } from '@/lib/seo';
import { serverProfile } from '@/lib/server-api';
import { LockedProfile } from '@/components/access/locked-profile';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';
import { waLink } from '@/lib/whatsapp';

// Programmes open with a parent / student pass, so they are rendered per visitor.
export const dynamic = 'force-dynamic';

interface Programme {
  id: string;
  slug: string;
  name: string;
  code: string | null;
  category: string | null;
  award: string | null;
  keySubjects: string | null;
  remarks: string | null;
  awardLevel: string;
  durationMonths: number;
  duration?: string | null;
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
    email: string | null;
    website: string | null;
    whatsapp: string | null;
    address: string | null;
    logoUrl: string | null;
    photos: { url: string; thumb: string; caption: string | null }[];
    responseTimeMins: number | null;
    lat: number | null;
    lng: number | null;
    campuses: { name: string; district: string }[];
  };
  related: React.ComponentProps<typeof ProgrammeMiniCard>['p'][];
}
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const g = await serverProfile<Programme>(`/programmes/${slug}`);
  if (!g) return { title: 'Not found' };
  if (g.locked) return { title: g.locked.name, robots: { index: false } };
  const p = g.data;
  const title = `${p.name} at ${p.institution.name}`;
  const desc = `${p.name} at ${p.institution.name}: ${[duration(p.durationMonths, p.duration), p.tuitionPerSemesterUGX ? `${ugx(p.tuitionPerSemesterUGX)} per semester` : '', p.intakes.length ? `intakes ${labels(p.intakes)}` : label(p.awardLevel)].filter(Boolean).join(', ')}. Entry requirements and how to apply.`;
  return {
    title,
    description: desc,
    openGraph: shareCard(title, desc, p.institution.photos[0]?.url),
    alternates: { canonical: `/programmes/${slug}` },
  };
}

export default async function ProgrammePage({ params }: Props) {
  const { slug } = await params;
  const g = await serverProfile<Programme>(`/programmes/${slug}`);
  if (!g) notFound();
  if (g.locked) return <LockedProfile teaser={g.locked} back="/institutions?view=programmes" />;
  const p = g.data;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const inst = p.institution;
  // The same layout as the school and university profiles (owner, 2026-12-19). The pictures are the university's own.
  const topFacts: Fact[] = [
    {
      label: 'Award',
      value: p.award ? instituteLabel('award', p.award) : label(p.awardLevel),
      icon: GraduationCap,
    },
    ...(p.durationMonths
      ? [{ label: 'Duration', value: duration(p.durationMonths, p.duration), icon: Hourglass }]
      : []),
    ...(p.studyModes.length ? [{ label: 'Study modes', value: labels(p.studyModes), icon: Clock }] : []),
    ...(p.intakes.length ? [{ label: 'Intakes', value: labels(p.intakes), icon: CalendarDays }] : []),
  ];
  const moreFacts: Fact[] = [
    ...(p.category ? [{ label: 'Category', value: instituteLabel('course', p.category) }] : []),
    ...(p.keySubjects ? [{ label: 'Key subjects', value: p.keySubjects }] : []),
    ...(p.remarks ? [{ label: 'Remarks', value: p.remarks }] : []),
    ...(p.faculty ? [{ label: 'Faculty', value: p.faculty.name }] : []),
    ...(p.code ? [{ label: 'Course code', value: p.code }] : []),
  ];
  const features = [
    inst.isAccredited ? 'Accredited institution' : null,
    inst.hostels ? 'Hostels available' : null,
    inst.campuses.length > 1 ? `${inst.campuses.length} campuses` : null,
  ].filter((x): x is string => Boolean(x));
  const reply = responseTime(inst.responseTimeMins);

  return (
    <ProfilePage narrow>
      <RememberView
        item={{
          href: `/programmes/${slug}`,
          name: p.name,
          kind: 'Programme',
          imageUrl: inst.photos[0]?.thumb ?? null,
        }}
      />
      <TrackView targetType="PROGRAMME" targetId={p.id} />

      <BackButton fallback="/institutions?view=programmes" label="Back to courses" />
      <PhotoHero name={inst.name} photos={inst.photos} className="mt-3" />

      <ListingColumns
        main={
          <>
            <ListingHead
              badges={
                <>
                  <Badge tone="blue">{label(p.awardLevel)}</Badge>
                  {inst.isAccredited && <Badge tone="green">Accredited</Badge>}
                </>
              }
              title={p.name}
              place={`${inst.name}, ${inst.district.name}`}
              price={p.tuitionPerSemesterUGX ? ugx(p.tuitionPerSemesterUGX) : null}
              priceNote="per semester"
              actions={
                <>
                  <ShortlistButton
                    targetType="PROGRAMME"
                    targetId={p.id}
                    size="md"
                    className={profileAction}
                  />
                  <CompareButton
                    id={p.id}
                    name={p.name}
                    category="programmes"
                    size="md"
                    className={profileAction}
                  />
                  <ShareButton
                    title={`${p.name} at ${inst.name}`}
                    path={`/programmes/${slug}`}
                    className={profileAction}
                  />
                </>
              }
              meta={
                <>
                  <Link
                    href={`/institutions/${inst.slug}`}
                    className="font-semibold text-navy hover:underline"
                  >
                    About {inst.name}
                  </Link>
                  {reply && <span>Replies {reply}</span>}
                </>
              }
            />

            <FactRow facts={topFacts} className="mt-4" />

            {features.length > 0 && (
              <Part id="features" title="Key features">
                <KeyFeatures items={features} />
              </Part>
            )}

            {p.description && (
              <Part id="about" title="Description">
                <SummaryCard plain text={p.description} />
              </Part>
            )}

            {moreFacts.length > 0 && <FactRow facts={moreFacts} className="mt-5" />}

            <Part id="entry" title="Entry requirements">
              <SummaryCard
                plain
                text={p.entryRequirements ?? 'Ask the institution for the entry requirements.'}
              />
            </Part>

            {p.careers && (
              <Part id="careers" title="Careers">
                <SummaryCard plain text={p.careers} />
              </Part>
            )}

            {inst.campuses.length > 0 && (
              <div className="mt-5">
                <Fold id="where" title="Campuses" icon={Building} count={inst.campuses.length}>
                  <ul className="space-y-2 text-[15.5px]">
                    {inst.campuses.map((c) => (
                      <li key={c.name} className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{c.name}</span>
                        <span className="text-muted">{c.district}</span>
                      </li>
                    ))}
                  </ul>
                </Fold>
              </div>
            )}

            <Part id="location" title="Contact & location">
              <SchoolContact
                info={{
                  address: inst.address,
                  district: inst.district.name,
                  phone: inst.phone,
                  email: inst.email,
                  website: inst.website,
                }}
              />
              {inst.lat !== null && inst.lng !== null && (
                <div className="mt-3 space-y-3">
                  <div className="overflow-hidden rounded-[14px]">
                    <LocationMap
                      id={inst.id}
                      name={inst.name}
                      lat={inst.lat}
                      lng={inst.lng}
                      kind="institution"
                    />
                  </div>
                  <a
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 font-semibold text-navy hover:bg-page"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${inst.lat},${inst.lng}`}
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
                  id: inst.id,
                  name: inst.name,
                  phone: inst.phone,
                  responseTimeMins: inst.responseTimeMins,
                  classOptions: [],
                  programmeId: p.id,
                }}
              />
            </div>
          </>
        }
        aside={
          <ContactCard
            heading={label(inst.type)}
            name={inst.name}
            place={inst.address ?? inst.district.name}
            logo={
              <ProfileLogo
                src={inst.logoUrl ?? inst.photos[0]?.thumb}
                logo={Boolean(inst.logoUrl)}
                fallback={initials(inst.name)}
                small
              />
            }
          >
            <a href="#enquiry" className={contactBtn}>
              <Send className="size-4" aria-hidden /> Ask a question
            </a>
            {inst.whatsapp && (
              <a
                href={waLink(
                  inst.whatsapp,
                  `Hello ${inst.name}, I found you on ${BRAND} and would like to ask about ${p.name}.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={contactBtnLight}
              >
                <WhatsAppIcon className="size-4" /> WhatsApp
              </a>
            )}
            {inst.phone && (
              <a href={`tel:${inst.phone.replace(/[^\d+]/g, '')}`} className={contactBtnLight}>
                <Phone className="size-4" aria-hidden /> Call
              </a>
            )}
          </ContactCard>
        }
      />

      {p.related.length > 0 && (
        <section aria-labelledby="similar-title" className="mt-8">
          <h2 id="similar-title" className="mb-3 text-[21px] font-[800] text-ink">
            Similar courses
          </h2>
          <ul className="space-y-3">
            {p.related.map((r) => (
              <li key={r.slug}>
                <ProgrammeMiniCard p={r} />
              </li>
            ))}
          </ul>
        </section>
      )}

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
          timeRequired: p.durationMonths ? `P${p.durationMonths}M` : undefined,
          offers: p.tuitionPerSemesterUGX
            ? {
                '@type': 'Offer',
                price: p.tuitionPerSemesterUGX,
                priceCurrency: 'UGX',
                category: 'Tuition per semester',
              }
            : undefined,
        }}
      />
      <MobileActionBar
        priceLabel="Tuition, per semester"
        price={tuition(p.tuitionPerSemesterUGX)}
        ask="Ask"
        whatsapp={inst.whatsapp}
        name={inst.name}
      />
    </ProfilePage>
  );
}
