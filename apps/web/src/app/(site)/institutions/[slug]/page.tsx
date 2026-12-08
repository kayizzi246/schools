import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BadgeCheck,
  Building,
  ExternalLink,
  Globe,
  GraduationCap,
  Home,
  Info,
  MapPin,
  MessageSquare,
  Navigation,
  Send,
  ShieldCheck,
  Star,
  Wallet,
} from 'lucide-react';
import { CompareButton } from '@/components/listing/compare-button';
import { EnquiryCard } from '@/components/listing/enquiry-card';
import { JsonLd } from '@/components/listing/json-ld';
import { LocationMap } from '@/components/listing/location-map';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { SectionNav, type NavSection } from '@/components/listing/section-nav';
import { Showcase } from '@/components/listing/showcase';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { StickyStrip } from '@/components/listing/sticky-strip';
import { SummaryCard } from '@/components/listing/summary-card';
import { TrackView } from '@/components/listing/track-view';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Stars } from '@/components/ui/stars';
import { EMPTY, duration, initials, label, labels, responseTime, ugx } from '@/lib/format';
import { serverApi } from '@/lib/server-api';
import { cn } from '@/lib/utils';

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

/** A profile section with a coloured icon chip next to the title (same as the school profile). */
function Section({
  id,
  icon: Icon,
  title,
  tone,
  children,
}: {
  id: string;
  icon: typeof Info;
  title: string;
  tone: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-[calc(112px+var(--strip-h,0px))] border-b border-line pb-6"
    >
      <div className="mb-3 flex items-center gap-2.5">
        <span className={cn('inline-flex size-8 items-center justify-center rounded-[10px]', tone)}>
          <Icon className="size-4" aria-hidden />
        </span>
        <h2 id={`${id}-title`} className="text-[22px] font-extrabold tracking-tight text-ink">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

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
  const sections: NavSection[] = [
    { id: 'about', label: 'Overview' },
    { id: 'programmes', label: 'Programmes', count: i.programmes.length },
    { id: 'campuses', label: 'Campuses', count: i.campuses.length },
    { id: 'reviews', label: 'Reviews', count: i.reviewCount },
    { id: 'location', label: 'Location' },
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
  const breakdownMax = Math.max(1, ...Object.values(i.reviews.breakdown ?? {}));
  const reply = responseTime(i.responseTimeMins);
  const subtitle = i.website
    ? i.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
    : (i.address ?? i.district.name);
  const action =
    'h-11 rounded-full border-line bg-white px-4 transition-transform duration-200 hover:bg-page active:scale-[.97]';

  return (
    <div className="text-compact -mb-16 bg-[#eef1f5] pb-14 text-base">
      <TrackView targetType="INSTITUTION" targetId={i.id} />

      <div className="container-page pt-6">
        <nav aria-label="Breadcrumb" className="text-sm font-medium text-muted">
          <Link href="/search?category=institutions" className="hover:text-navy hover:underline">
            Universities & colleges
          </Link>{' '}
          / <span className="text-ink">{i.name}</span>
        </nav>
        {!i.verified && (
          <div
            className="mt-4 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn"
            role="status"
          >
            Preview: this listing is {label(i.status).toLowerCase()} and not visible to the public yet.
          </div>
        )}

        {/* ── Profile header: logo, name and key facts; the rating on the right ── */}
        <header className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="flex min-w-0 flex-col gap-5 sm:flex-row">
            <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col sm:items-start">
              <div className="size-24 overflow-hidden rounded-[20px] border border-line bg-white p-1.5 md:size-28">
                {i.photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, already sized
                  <img src={i.photos[0].thumb} alt="" className="h-full w-full rounded-[14px] object-cover" />
                ) : (
                  <div
                    aria-hidden
                    className="flex h-full w-full items-center justify-center rounded-[14px] bg-cream font-display text-2xl font-extrabold text-navy"
                  >
                    {initials(i.name)}
                  </div>
                )}
              </div>
              {i.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-ok-bg px-2.5 py-1 text-[12px] font-bold text-ok">
                  <BadgeCheck className="size-3.5" aria-hidden /> Verified listing
                </span>
              )}
            </div>

            <div className="min-w-0">
              <h1 className="text-[26px] leading-tight font-black tracking-tight text-ink md:text-[34px]">
                {i.name}
              </h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4 text-orange" aria-hidden /> {i.address ?? i.district.name}
                </span>
                {reply && <span>Replies {reply}</span>}
                {i.isAccredited && <Badge tone="blue">Accredited</Badge>}
                {i.isFeatured && <Badge tone="amber">Featured</Badge>}
              </p>
              <dl className="mt-4 flex flex-wrap gap-y-3">
                {facts.map(([k, v]) => (
                  <div key={k} className="border-l border-line px-4 first:border-l-0 first:pl-0">
                    <dt className="text-[13px] text-muted">{k}</dt>
                    <dd className="mt-0.5 text-[15px] font-bold text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Rating: the big number, stars, and how the reviews spread */}
          <div className="flex items-center gap-6 rounded-[22px] border border-line bg-white p-4">
            <div className="text-center">
              <p className="font-display text-[46px] leading-none font-extrabold text-ink tabular-nums">
                {i.reviewCount ? i.avgRating.toFixed(1) : '–'}
              </p>
              <p
                className="mt-1.5 flex justify-center gap-0.5"
                role="img"
                aria-label={`Rated ${i.avgRating.toFixed(1)} out of 5`}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={cn(
                      'size-4',
                      n <= Math.round(i.avgRating) ? 'fill-orange text-orange' : 'fill-line text-line',
                    )}
                    aria-hidden
                  />
                ))}
              </p>
              <a
                href="#reviews"
                className="mt-1 block text-[12.5px] font-semibold text-orange-text hover:underline"
              >
                {i.reviewCount ? `${i.reviewCount} total reviews` : 'No reviews yet'}
              </a>
            </div>
            <ul className="w-[200px] space-y-1.5 sm:w-[230px]" aria-label="Rating breakdown">
              {[5, 4, 3, 2, 1].map((n) => {
                const c = i.reviews.breakdown?.[n] ?? 0;
                return (
                  <li key={n} className="flex items-center gap-2 text-[12.5px]">
                    <span className="inline-flex w-7 items-center gap-0.5 font-semibold text-ink">
                      {n} <Star className="size-3 fill-ink text-ink" aria-hidden />
                    </span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-page">
                      <span
                        className="block h-full rounded-full bg-gradient-to-r from-orange to-[#ffbf6b]"
                        style={{ width: `${(c / breakdownMax) * 100}%` }}
                      />
                    </span>
                    <span className="w-7 text-right font-semibold text-ink tabular-nums">{c}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </header>

        {/* ── Highlight strip: tuition from, intakes, and the actions ── */}
        <StickyStrip
          aria-label="Tuition and intakes"
          className="mt-4 grid gap-3 rounded-[22px] border border-line bg-white p-3 md:grid-cols-[250px_minmax(0,1fr)] md:items-center md:p-3.5 xl:grid-cols-[250px_minmax(0,1fr)_auto]"
        >
          <div className="relative overflow-hidden rounded-[18px] border border-orange/60 bg-[linear-gradient(135deg,#fff3e0_0%,#ffffff_70%)] py-2 pr-3 pl-11 text-left">
            <span
              aria-hidden
              className="absolute top-0 left-0 grid size-7 place-items-center rounded-br-[10px] bg-orange text-navy"
            >
              <Wallet className="size-4" />
            </span>
            <p className="flex flex-wrap items-center gap-x-2 text-[12px] font-semibold text-muted">
              Tuition from
              <span className="rounded-full bg-orange/15 px-2 py-px text-[10px] font-bold text-orange-text uppercase">
                per semester
              </span>
            </p>
            <p className="font-display text-[20px] leading-tight font-extrabold text-ink tabular-nums">
              {minTuition !== null ? ugx(minTuition) : 'Ask the institution'}
            </p>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3 border-b border-line pb-2">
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
            <a
              href="#enquiry"
              className={cn(
                buttonVariants({ variant: 'navy' }),
                'h-11 rounded-full px-5 transition-transform duration-200 active:scale-[.97]',
              )}
            >
              <Send className="size-4" aria-hidden /> Send enquiry
            </a>
            <ShortlistButton targetType="INSTITUTION" targetId={i.id} size="md" className={action} />
            <CompareButton id={i.id} name={i.name} category="institutions" size="md" className={action} />
            {i.website && (
              <a
                href={i.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={cn(buttonVariants({ variant: 'outline' }), action)}
              >
                <ExternalLink className="size-4" aria-hidden /> Website
              </a>
            )}
          </div>
        </StickyStrip>

        {/* ── Pill tabs with counts ── */}
        <SectionNav sections={sections} variant="pills" className="mt-4" />

        <div className="mt-5 border-b border-line pb-3">
          <h2 className="text-[20px] font-extrabold text-ink">{i.name} details</h2>
        </div>

        {/* ── Side list · content · enquiry ── */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[190px_minmax(0,1fr)_340px]">
          <SectionNav sections={sections} variant="side" className="hidden xl:block" />

          <div className="min-w-0 space-y-6">
            <div id="about" className="scroll-mt-[calc(112px+var(--strip-h,0px))] space-y-6">
              <SummaryCard
                tag={`${label(i.type)} summary`}
                title={`${i.name} at a glance`}
                text={i.description ?? `${i.name} is a ${label(i.type).toLowerCase()} in ${i.district.name}.`}
              />
              <Showcase
                id={i.id}
                name={i.name}
                subtitle={subtitle}
                photos={i.photos}
                lat={i.lat}
                lng={i.lng}
                kind="institution"
              />
              <section aria-labelledby="overview-title" className="border-b border-line pb-8">
                <h2 id="overview-title" className="mb-5 text-[22px] font-extrabold tracking-tight text-ink">
                  {label(i.type)} overview
                </h2>
                <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  {(
                    [
                      ['Type', [label(i.type)]],
                      ['Accreditation', [i.isAccredited ? (i.accreditationNo ?? 'Accredited') : EMPTY]],
                      ['Study modes', [...new Set(i.programmes.flatMap((p) => p.studyModes))].map(label)],
                      ['Award levels', [...new Set(i.programmes.map((p) => p.awardLevel))].map(label)],
                      ['Hostels', [i.hostels ? 'Available' : 'No']],
                      ['Founded', [i.foundedYear ? String(i.foundedYear) : EMPTY]],
                    ] as [string, string[]][]
                  ).map(([k, vs]) => (
                    <div key={k}>
                      <dt className="text-[13px] font-medium text-muted">{k}:</dt>
                      <dd className="mt-2 flex flex-wrap gap-2">
                        {(vs.length ? vs : [EMPTY]).map((v) => (
                          <span
                            key={v}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-semibold text-ink"
                          >
                            <span aria-hidden className="size-1.5 rounded-full bg-orange" />
                            {v}
                          </span>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>

            <Section id="programmes" icon={GraduationCap} title="Programmes" tone="bg-warn-bg text-warn">
              {i.programmes.length ? (
                <div tabIndex={0} className="overflow-x-auto rounded-[16px] border border-line bg-white">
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

            <Section id="location" icon={MapPin} title="Location" tone="bg-bad-bg text-bad">
              <p className="text-muted">{i.address ?? i.district.name}</p>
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
            <div
              id="enquiry"
              className="scroll-mt-[calc(112px+var(--strip-h,0px))] space-y-4 lg:sticky lg:top-[calc(109px+var(--strip-h,0px))]"
            >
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
              <div className="rounded-[22px] border border-line bg-white p-4">
                <h2 className="font-display text-base font-bold text-ink">Good to know</h2>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {i.verified && (
                    <li className="flex gap-2">
                      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
                      Details checked by our team before going live.
                    </li>
                  )}
                  <li className="flex gap-2">
                    <MessageSquare className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
                    Enquiries are free. The institution replies to you directly.
                  </li>
                  {i.website && (
                    <li className="flex gap-2">
                      <Globe className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                      <a
                        href={i.website}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="font-semibold text-navy hover:underline"
                      >
                        Visit the website
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </aside>
        </div>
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
