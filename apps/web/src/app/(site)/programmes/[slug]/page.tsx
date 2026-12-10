import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Briefcase,
  Building,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Home,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { CompareButton } from '@/components/listing/compare-button';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { JsonLd } from '@/components/listing/json-ld';
import { ProgrammeMiniCard } from '@/components/listing/mini-cards';
import {
  GoodToKnow,
  OverviewGrid,
  Pill,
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
  stripClass,
} from '@/components/listing/profile-parts';
import { MobileActionBar } from '@/components/listing/mobile-action-bar';
import { SectionNav, type NavSection } from '@/components/listing/section-nav';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { StickyStrip } from '@/components/listing/sticky-strip';
import { SummaryCard } from '@/components/listing/summary-card';
import { RememberView } from '@/components/listing/remember-view';
import { TrackView } from '@/components/listing/track-view';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Stars } from '@/components/ui/stars';
import { EMPTY, duration, label, labels, ugx } from '@/lib/format';
import { serverProfile } from '@/lib/server-api';
import { LockedProfile } from '@/components/access/locked-profile';
import { cn } from '@/lib/utils';

// Programmes open with a parent / student pass, so they are rendered per visitor.
export const dynamic = 'force-dynamic';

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
  related: React.ComponentProps<typeof ProgrammeMiniCard>['p'][];
}
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const g = await serverProfile<Programme>(`/programmes/${slug}`);
  if (!g) return { title: 'Not found' };
  if (g.locked) return { title: g.locked.name, robots: { index: false } };
  const p = g.data;
  return {
    title: `${p.name} at ${p.institution.name}`,
    description: `${p.name} at ${p.institution.name}: ${duration(p.durationMonths)}, ${ugx(p.tuitionPerSemesterUGX)} per semester, intakes ${labels(p.intakes)}. Entry requirements and how to apply.`,
    alternates: { canonical: `/programmes/${slug}` },
  };
}

export default async function ProgrammePage({ params }: Props) {
  const { slug } = await params;
  const g = await serverProfile<Programme>(`/programmes/${slug}`);
  if (!g) notFound();
  if (g.locked) return <LockedProfile teaser={g.locked} back="/programmes" />;
  const p = g.data;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const inst = p.institution;
  const sections: NavSection[] = [
    { id: 'about', label: 'Overview' },
    { id: 'entry', label: 'Entry requirements' },
    ...(p.careers ? [{ id: 'careers', label: 'Careers' }] : []),
    { id: 'where', label: 'Where you will study', count: inst.campuses.length },
  ];

  return (
    <ProfilePage>
      <RememberView item={{ href: `/programmes/${slug}`, name: p.name, kind: 'Programme', imageUrl: null }} />
      <TrackView targetType="PROGRAMME" targetId={p.id} />
      <nav aria-label="Breadcrumb" className="text-sm font-medium text-muted">
        <Link href="/institutions" className="hover:text-navy hover:underline">
          Courses
        </Link>{' '}
        /{' '}
        <Link href={`/institutions/${inst.slug}`} className="hover:text-navy hover:underline">
          {inst.name}
        </Link>{' '}
        / <span className="text-ink">{p.name}</span>
      </nav>

      {/* ── Profile header: icon, name and key facts; the institution's rating on the right ── */}
      <header className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row">
          <ProfileLogo fallback={<GraduationCap className="size-10" />} />
          <ProfileTitle
            title={p.name}
            eyebrow={<Badge tone="blue">{label(p.awardLevel)}</Badge>}
            meta={
              <>
                <Link href={`/institutions/${inst.slug}`} className="font-semibold text-navy hover:underline">
                  {inst.name}
                </Link>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4 text-orange" aria-hidden /> {inst.district.name}
                </span>
                {inst.isAccredited && <Badge tone="green">Accredited</Badge>}
              </>
            }
            facts={[
              ['Award', label(p.awardLevel)],
              ['Duration', duration(p.durationMonths)],
              ['Study modes', labels(p.studyModes)],
              ['Intakes', labels(p.intakes)],
            ]}
          />
        </div>
        <RatingBox
          avg={inst.avgRating}
          count={inst.reviewCount}
          href={`/institutions/${inst.slug}#reviews`}
          caption={inst.reviewCount ? `${inst.reviewCount} reviews of ${inst.name}` : 'No reviews yet'}
        />
      </header>

      {/* ── Highlight strip: tuition, intakes, and the actions ── */}
      <StickyStrip aria-label="Tuition and intakes" className={stripClass}>
        <PriceBox label="Tuition" unit="per semester" value={ugx(p.tuitionPerSemesterUGX)} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3 pb-2">
            <p className="font-display text-[16px] font-bold text-ink">{p.name}</p>
            <Stars value={inst.avgRating} count={inst.reviewCount} />
          </div>
          <p className="mt-2 flex items-start gap-2 text-[14px] text-ink/80">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden />
            {p.intakes.length
              ? `Intakes in ${labels(p.intakes)}`
              : 'Ask the institution about intakes.'} · {duration(p.durationMonths)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 md:col-span-2 xl:col-span-1 xl:justify-end">
          <a href="#enquiry" className={cn(buttonVariants({ variant: 'primary' }), profilePrimary)}>
            <Send className="size-4" aria-hidden /> Ask a question
          </a>
          <ShortlistButton targetType="PROGRAMME" targetId={p.id} size="md" className={profileAction} />
          <CompareButton id={p.id} name={p.name} category="programmes" size="md" className={profileAction} />
        </div>
      </StickyStrip>

      <SectionNav sections={sections} variant="pills" className="mt-4" />

      <div className="mt-5 pb-3">
        <h2 className="text-[20px] font-extrabold text-ink">{p.name} details</h2>
      </div>

      {/* ── Side list · content · enquiry ── */}
      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[190px_minmax(0,1fr)_340px]">
        <SectionNav sections={sections} variant="side" className="hidden xl:block" />

        <div className="min-w-0 space-y-4">
          <div id="about" className={cn(anchorScroll, 'space-y-6')}>
            <SummaryCard
              tag="Programme summary"
              title={`${p.name} at a glance`}
              text={p.description ?? `${p.name} at ${inst.name}, ${inst.district.name}.`}
            />
            <OverviewGrid
              title="Programme overview"
              rows={[
                ['Award', [label(p.awardLevel)]],
                ['Duration', [duration(p.durationMonths)]],
                ['Study modes', p.studyModes.length ? p.studyModes.map(label) : [EMPTY]],
                ['Intakes', p.intakes.length ? p.intakes.map(label) : [EMPTY]],
                ['Faculty', [p.faculty?.name ?? EMPTY]],
                ['Programme code', [p.code ?? EMPTY]],
              ]}
            />
          </div>

          <Section
            id="entry"
            icon={ClipboardCheck}
            title="Entry requirements"
            tone="bg-violet-bg text-violet"
          >
            <div className="rounded-[16px] border-l-4 border-l-orange bg-white p-4">
              <p className="leading-relaxed text-ink/90">
                {p.entryRequirements ?? 'Contact the institution for the entry requirements.'}
              </p>
            </div>
          </Section>

          {p.careers && (
            <Section id="careers" icon={Briefcase} title="Careers" tone="bg-ok-bg text-ok">
              <p className="leading-relaxed text-ink/90">{p.careers}</p>
            </Section>
          )}

          <Section id="where" icon={MapPin} title="Where you will study" tone="bg-bad-bg text-bad">
            <ul className="flex flex-wrap gap-2">
              {inst.campuses.map((c) => (
                <li key={c.name}>
                  <Pill icon={<Building className="size-3.5 text-ok" aria-hidden />}>
                    {c.name}, {c.district}
                  </Pill>
                </li>
              ))}
              {inst.hostels && (
                <li>
                  <Pill icon={<Home className="size-3.5 text-ok" aria-hidden />}>Hostels available</Pill>
                </li>
              )}
            </ul>
            <Link
              href={`/institutions/${inst.slug}`}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-4 font-semibold text-navy hover:bg-page"
            >
              <Building className="size-4" aria-hidden /> About {inst.name}
            </Link>
          </Section>
        </div>

        <aside aria-label="Contact" className="space-y-4">
          <div id="enquiry" className={cn(anchorScroll, asideSticky, 'space-y-4')}>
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
            <GoodToKnow
              items={[
                ...(inst.isAccredited
                  ? [{ icon: ShieldCheck, tone: 'text-ok', text: `${inst.name} is accredited.` }]
                  : []),
                {
                  icon: MessageSquare,
                  tone: 'text-info',
                  text: 'Messages are free. The institution replies to you directly.',
                },
              ]}
            />
          </div>
        </aside>
      </div>

      {p.related.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-[20px] font-extrabold text-ink">Similar programmes</h2>
          <div className="space-y-3">
            {p.related.map((r) => (
              <ProgrammeMiniCard key={r.slug} p={r} />
            ))}
          </div>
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
          timeRequired: `P${p.durationMonths}M`,
          offers: {
            '@type': 'Offer',
            price: p.tuitionPerSemesterUGX,
            priceCurrency: 'UGX',
            category: 'Tuition per semester',
          },
        }}
      />
      <MobileActionBar
        priceLabel="Tuition, per semester"
        price={ugx(p.tuitionPerSemesterUGX)}
        ask="Ask"
        name={inst.name}
      />
    </ProfilePage>
  );
}
