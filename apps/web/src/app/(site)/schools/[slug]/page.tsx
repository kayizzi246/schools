import type { Metadata } from 'next';
import { Fragment } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BadgeCheck,
  Building2,
  Calendar,
  Check,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Globe,
  Info,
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
import { FeesTable } from '@/components/listing/fees-table';
import { JsonLd } from '@/components/listing/json-ld';
import { LocationMap } from '@/components/listing/location-map';
import { SchoolMiniCard } from '@/components/listing/mini-cards';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { SectionNav, type NavSection } from '@/components/listing/section-nav';
import { SummaryCard } from '@/components/listing/summary-card';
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

/** A profile section: white card with a coloured icon chip next to the title. */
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
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 border-b border-line pb-8">
      <div className="mb-4 flex items-center gap-2.5">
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
  const breakdownMax = Math.max(1, ...Object.values(s.reviews.breakdown ?? {}));
  const reply = responseTime(s.responseTimeMins);

  const details: [string, string | string[]][] = [
    ['Levels', s.levels.map(label)],
    ['Curriculum', s.curricula.length ? s.curricula.map(label) : EMPTY],
    ['Day or boarding', [label(s.boardingType)]],
    ['Boys or girls', label(s.gender)],
    ['Fees from', s.minFeeUGX !== null ? `${ugx(s.minFeeUGX)} / term` : EMPTY],
    ['District', s.district.name],
    ['Founded', s.foundedYear ? String(s.foundedYear) : EMPTY],
    ['Students', s.studentsCount?.toLocaleString() ?? EMPTY],
    ['Usually replies', reply ?? EMPTY],
  ];
  const subtitle = s.website
    ? s.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
    : (s.address ?? s.district.name);
  const action =
    'h-11 rounded-full border-line bg-white px-4 transition-transform duration-200 hover:bg-page active:scale-[.97]';

  return (
    <div className="bg-[#eef1f5] pb-14">
      <TrackView targetType="SCHOOL" targetId={s.id} />

      <div className="container-page pt-6">
        <nav aria-label="Breadcrumb" className="text-sm font-medium text-muted">
          <Link href="/search?category=schools" className="hover:text-navy hover:underline">
            Schools
          </Link>{' '}
          /{' '}
          <Link href={`/schools/${s.district.slug}`} className="hover:text-navy hover:underline">
            {s.district.name}
          </Link>{' '}
          / <span className="text-ink">{s.name}</span>
        </nav>
        {!s.verified && (
          <div
            className="mt-4 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn"
            role="status"
          >
            Preview: this listing is {label(s.status).toLowerCase()} and not visible to the public yet.
          </div>
        )}

        {/* ── Profile header: logo, name and key facts; the rating on the right ── */}
        <header className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="flex min-w-0 flex-col gap-5 sm:flex-row">
            <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col sm:items-start">
              <div className="size-24 overflow-hidden rounded-[20px] border border-line bg-white p-1.5 md:size-28">
                {s.photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, already sized
                  <img src={s.photos[0].thumb} alt="" className="h-full w-full rounded-[14px] object-cover" />
                ) : (
                  <div
                    aria-hidden
                    className="flex h-full w-full items-center justify-center rounded-[14px] bg-cream font-display text-2xl font-extrabold text-navy"
                  >
                    {initials(s.name)}
                  </div>
                )}
              </div>
              {s.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-ok-bg px-2.5 py-1 text-[12px] font-bold text-ok">
                  <BadgeCheck className="size-3.5" aria-hidden /> Verified listing
                </span>
              )}
            </div>

            <div className="min-w-0">
              <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-ink md:text-[34px]">
                {s.name}
              </h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4 text-orange" aria-hidden /> {s.address ?? s.district.name}
                </span>
                {reply && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-4 text-orange" aria-hidden /> Replies {reply}
                  </span>
                )}
                {s.isFeatured && <Badge tone="amber">Featured</Badge>}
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
          <div className="flex items-center gap-6 rounded-[22px] border border-line bg-white p-5">
            <div className="text-center">
              <p className="font-display text-[46px] leading-none font-extrabold text-ink tabular-nums">
                {s.reviewCount ? s.avgRating.toFixed(1) : '–'}
              </p>
              <p
                className="mt-1.5 flex justify-center gap-0.5"
                role="img"
                aria-label={`Rated ${s.avgRating.toFixed(1)} out of 5`}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={cn(
                      'size-4',
                      n <= Math.round(s.avgRating) ? 'fill-orange text-orange' : 'fill-line text-line',
                    )}
                    aria-hidden
                  />
                ))}
              </p>
              <a
                href="#reviews"
                className="mt-1 block text-[12.5px] font-semibold text-orange-text hover:underline"
              >
                {s.reviewCount ? `${s.reviewCount} total reviews` : 'No reviews yet'}
              </a>
            </div>
            <ul className="w-[200px] space-y-1.5 sm:w-[230px]" aria-label="Rating breakdown">
              {[5, 4, 3, 2, 1].map((n) => {
                const c = s.reviews.breakdown?.[n] ?? 0;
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

        {/* ── Highlight strip: fees from, next intake, and the actions ── */}
        <section
          aria-label="Fees and admissions"
          className="mt-6 grid gap-4 rounded-[22px] border border-line bg-white p-4 md:grid-cols-[250px_minmax(0,1fr)] md:items-center md:p-5 xl:grid-cols-[250px_minmax(0,1fr)_auto]"
        >
          <div className="relative overflow-hidden rounded-[18px] border border-orange/60 bg-[linear-gradient(135deg,#fff3e0_0%,#ffffff_70%)] px-4 py-5 text-center">
            <span
              aria-hidden
              className="absolute top-0 left-0 grid size-8 place-items-center rounded-br-[12px] bg-orange text-navy"
            >
              <Wallet className="size-4" />
            </span>
            <p className="text-[12.5px] font-semibold text-muted">Fees from</p>
            <p className="mt-0.5 font-display text-[24px] font-extrabold text-ink tabular-nums">
              {s.minFeeUGX !== null ? ugx(s.minFeeUGX) : 'Ask the school'}
            </p>
            <p className="mt-2 inline-flex rounded-full bg-orange/15 px-3 py-1 text-[11.5px] font-bold text-orange-text uppercase">
              per term{s.feesYear ? ` · ${s.feesYear}` : ''}
            </p>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3 border-b border-line pb-3">
              <p className="font-display text-[16px] font-bold text-ink">{s.name}</p>
              <Stars value={s.avgRating} count={s.reviewCount} />
            </div>
            <p className="mt-3 flex items-start gap-2 text-[14px] text-ink/80">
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
            <ShortlistButton targetType="SCHOOL" targetId={s.id} size="md" className={action} />
            <CompareButton
              id={s.id}
              name={s.name}
              category="schools"
              size="md"
              label="Compare"
              className={action}
            />
            {s.website && (
              <a
                href={s.website}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={cn(buttonVariants({ variant: 'outline' }), action)}
              >
                <ExternalLink className="size-4" aria-hidden /> Website
              </a>
            )}
          </div>
        </section>

        {/* ── Pill tabs with counts ── */}
        <SectionNav sections={sections} variant="pills" className="mt-6" />

        <div className="mt-7 border-b border-line pb-4">
          <h2 className="text-[20px] font-extrabold text-ink">{s.name} details</h2>
        </div>

        {/* ── Side list · content · enquiry ── */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[190px_minmax(0,1fr)_340px] lg:items-start">
          <SectionNav sections={sections} variant="side" className="hidden xl:block" />

          <div className="min-w-0 space-y-8">
            <div id="about" className="scroll-mt-28 space-y-8">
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
              <section aria-labelledby="overview-title" className="border-b border-line pb-8">
                <h2 id="overview-title" className="mb-5 text-[22px] font-extrabold tracking-tight text-ink">
                  School overview
                </h2>
                <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  {(
                    [
                      ['Levels', s.levels.map(label)],
                      ['Curriculum', s.curricula.length ? s.curricula.map(label) : [EMPTY]],
                      ['Day or boarding', [label(s.boardingType)]],
                      ['Boys or girls', [label(s.gender)]],
                      ['Religion', [s.religion ? label(s.religion) : EMPTY]],
                      ['Registration no.', [s.registrationNo ?? EMPTY]],
                    ] as [string, string[]][]
                  ).map(([k, vs]) => (
                    <div key={k}>
                      <dt className="text-[13px] font-medium text-muted">{k}:</dt>
                      <dd className="mt-2 flex flex-wrap gap-2">
                        {vs.map((v) => (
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
            <section
              aria-labelledby="details-title"
              className="rounded-[22px] border border-line bg-white p-5"
            >
              <h2 id="details-title" className="font-display text-base font-bold text-ink">
                Details
              </h2>
              <dl className="mt-4 grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3.5 text-sm">
                {details.map(([k, v]) => (
                  <Fragment key={k}>
                    <dt className="text-muted">{k}</dt>
                    <dd className="min-w-0">
                      {Array.isArray(v) ? (
                        <ul className="flex flex-wrap gap-1.5">
                          {v.map((t) => (
                            <li
                              key={t}
                              className="rounded-[10px] border border-line bg-white px-2.5 py-1 font-medium text-ink"
                            >
                              {t}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="font-medium text-ink">{v}</span>
                      )}
                    </dd>
                  </Fragment>
                ))}
              </dl>
            </section>
            <div id="enquiry" className="scroll-mt-28 space-y-4 lg:sticky lg:top-[108px]">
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
              <div className="rounded-[22px] border border-line bg-white p-5">
                <h2 className="font-display text-base font-bold text-ink">Good to know</h2>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {s.verified && (
                    <li className="flex gap-2">
                      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
                      Details checked by our team before going live.
                    </li>
                  )}
                  <li className="flex gap-2">
                    <MessageSquare className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
                    Enquiries are free. The school replies to you directly.
                  </li>
                  {s.website && (
                    <li className="flex gap-2">
                      <Globe className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                      <a
                        href={s.website}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="font-semibold text-navy hover:underline"
                      >
                        Visit the school website
                      </a>
                    </li>
                  )}
                </ul>
              </div>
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
