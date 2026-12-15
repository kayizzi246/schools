'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  Heart,
  Inbox,
  Sparkles,
  Star,
  type LucideIcon,
} from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { FillBar, Rings, RollNumber } from '@/components/dashboard/animated';
import { BarChart, Empty, Loading, LoadError, PageHeader, Panel } from '@/components/dashboard/ui';
import { cn } from '@/lib/utils';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import { EMPTY, ago, date, responseTime } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { ListingStatus } from './listing-status';
import { UpgradeCard, type PlanRow } from './sales';
import { ProfileForm } from './profile-form';
import { ActivityCard, DayCalendar, LeadJourney } from './insights';
import { WeekHub } from './week-hub';
import { base, people, type Kind, type Overview } from './types';

/** Where each profile-strength tip is fixed (the tips come from `profileStrength` in @edu/shared). */
function tipHref(tip: string, b: string) {
  if (/photo|cover|document|licence/i.test(tip)) return `${b}/photos`;
  if (/fees/i.test(tip)) return `${b}/fees`;
  if (/admission/i.test(tip)) return `${b}/admissions`;
  if (/programme/i.test(tip)) return `${b}/programmes`;
  return `${b}/profile`;
}

/** Soft colour cards for the four numbers (owner's reference, 2026-12-14). Text on each is 4.5:1 or better. */
const TONES = {
  blue: { card: 'bg-[#dfe6ff]', tile: 'bg-[#4c6ef5]', text: 'text-[#2741b8]' },
  pink: { card: 'bg-[#ffdde2]', tile: 'bg-[#ef4459]', text: 'text-[#b4162b]' },
  orange: { card: 'bg-[#ffe6cc]', tile: 'bg-[#f59331]', text: 'text-[#9a4a00]' },
  green: { card: 'bg-[#d6f5e2]', tile: 'bg-[#22a559]', text: 'text-[#13703a]' },
} as const;

function StatCard({
  tone,
  icon: Icon,
  label,
  value,
  note,
  trend,
  href,
}: {
  tone: keyof typeof TONES;
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  /** What the number covers, e.g. "Last 30 days". */
  note: string;
  /** One value per day: drawn as a soft line along the bottom. */
  trend?: number[];
  href?: string;
}) {
  const t = TONES[tone];
  const inner = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-[12px] text-white shadow-sm',
            t.tile,
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        {href && <ChevronRight className={cn('stat-label size-5 shrink-0', t.text)} aria-hidden />}
      </span>
      <span className={cn('stat-label mt-3 block text-[13.5px] leading-snug font-semibold', t.text)}>
        {label}
      </span>
      <span className="mt-1.5 block text-[23px] leading-none font-bold tracking-[-0.02em] text-ink tabular-nums">
        {value}
      </span>
      <span className={cn('stat-label mt-2 block text-[12px]', t.text)}>{note}</span>
      {trend && trend.some(Boolean) && (
        <span aria-hidden className={cn('stat-label stat-trend', t.text)}>
          <TrendLine values={trend} />
        </span>
      )}
    </>
  );
  const cls = cn(
    'stat-card relative isolate block h-full overflow-hidden rounded-[18px] p-4 pb-11 md:p-5 md:pb-12',
    t.card,
  );
  return href ? (
    <Link href={href} data-tone={tone} className={cn(cls, 'transition-transform hover:-translate-y-0.5')}>
      {inner}
    </Link>
  ) : (
    <div data-tone={tone} className={cls}>
      {inner}
    </div>
  );
}

/** The days as one filled line across the card. Decorative: the number is in the card. */
function TrendLine({ values }: { values: number[] }) {
  const top = Math.max(1, ...values);
  const points = values
    .map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${30 - (v / top) * 26}`)
    .join(' ');
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="size-full">
      <polygon points={`0,32 ${points} 100,32`} fill="currentColor" opacity="0.14" />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Colours for the lead avatars (white initials on a solid tile, 4.5:1 or more), taking turns. */
const AVATAR = [
  'bg-[#3b5bdb]',
  'bg-[#c92a3f]',
  'bg-[#b45309]',
  'bg-[#15803d]',
  'bg-[#7c3aed]',
  'bg-[#0f766e]',
];
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/**
 * Portal home, task first (owner, 2026-12-11): new leads with one-tap WhatsApp replies, what to do next to get
 * more, a few numbers, and the plan. When the account has no listing yet, it shows the "create" form instead.
 */
export function PortalOverview({ kind }: { kind: Kind }) {
  const { data, error, loading, reload } = useApi<Overview>(`/manage/${kind}/overview`);
  const plans = useApi<PlanRow[]>('/plans');
  const b = base(kind);

  if (loading && !data) return <Loading />;
  if (error?.status === 404)
    return (
      <>
        <PageHeader
          title={kind === 'school' ? 'Add your school' : 'Add your institution'}
          intro="Fill in the basics. You can add photos, fees and more next, then submit it for verification. Listing is free."
        />
        <ProfileForm kind={kind} mode="create" onSaved={reload} />
      </>
    );
  if (error || !data) return <LoadError error={error} retry={reload} />;

  const { listing, kpis, strength } = data;
  const reply = responseTime(listing.responseTimeMins);
  const live = listing.status === 'VERIFIED';
  const publicHref = `/${kind === 'school' ? 'schools' : 'institutions'}/${listing.slug}`;
  const waiting = kpis.newEnquiries;

  const term = plans.data?.find((p) => p.code === data.subscription?.code)?.periodDays;
  const left = data.subscription
    ? Math.max(0, Math.ceil((new Date(data.subscription.endsAt).getTime() - Date.now()) / 864e5))
    : null;

  return (
    <div className="space-y-7 md:space-y-9">
      {/* ── Status line and the two main actions (the greeting sits in the top bar) ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[20px] leading-tight font-[900] tracking-[-0.02em] text-ink xl:sr-only">
            Dashboard
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted xl:mt-0">
            <strong className="font-semibold text-ink">{listing.name}</strong>
            {live ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-ok">
                <BadgeCheck className="size-4" aria-hidden /> Verified and live
              </span>
            ) : (
              <span className="font-medium">Not live yet</span>
            )}
            {reply && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-4" aria-hidden /> You reply {reply}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {live && (
            <Link
              href={publicHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-[14px] font-semibold text-ink hover:bg-[#f2f4f7]"
            >
              <ExternalLink className="size-[18px]" aria-hidden /> See your page
            </Link>
          )}
          <Link
            href={`${b}/enquiries${waiting ? '?status=NEW' : ''}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-orange px-4 text-[14px] font-bold text-on-orange hover:bg-orange-hover"
          >
            <Inbox className="size-[18px]" aria-hidden />
            {waiting ? (
              <>
                Answer {waiting.toLocaleString()} new {waiting === 1 ? 'lead' : 'leads'}
              </>
            ) : (
              'All leads'
            )}
          </Link>
        </div>
      </div>
      <ListingStatus
        kind={kind}
        status={listing.status}
        slug={listing.slug}
        reason={listing.rejectionReason}
        pendingChanges={listing.hasPendingChanges}
        onChange={reload}
        quietWhenLive
      />
      <WeekHub kind={kind} week={data.week} />

      <div className="grid gap-7 2xl:grid-cols-[minmax(0,1.7fr)_minmax(340px,1fr)] 2xl:gap-8">
        <div className="min-w-0 space-y-7">
          {/* ── Overview: four soft colour cards (reference: "Knowledge base") ── */}
          <section aria-labelledby="ov-title">
            <h2 id="ov-title" className="text-[20px] md:text-[21px] font-bold tracking-[-0.01em] text-ink">
              Overview
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              <StatCard
                tone="blue"
                icon={Eye}
                label="Page views"
                value={<RollNumber value={kpis.views30d} />}
                note="Last 30 days"
                trend={data.series.map((d) => d.views)}
                href={`${b}/analytics`}
              />
              <StatCard
                tone="pink"
                icon={Inbox}
                label="Leads"
                value={<RollNumber value={kpis.enquiries30d} />}
                note="Last 30 days"
                trend={data.series.map((d) => d.enquiries)}
                href={`${b}/enquiries`}
              />
              <StatCard
                tone="orange"
                icon={Heart}
                label="Saved"
                value={<RollNumber value={kpis.shortlisted} />}
                note={`By ${people(kind).many}, in all`}
                trend={data.series.map((d) => d.shortlists)}
              />
              <StatCard
                tone="green"
                icon={Star}
                label="Rating"
                note={`From ${kpis.reviewCount} ${kpis.reviewCount === 1 ? 'review' : 'reviews'}`}
                value={
                  kpis.reviewCount ? (
                    <>
                      {kpis.rating.toFixed(1)} <span className="text-[14px] font-medium">of 5</span>
                    </>
                  ) : (
                    EMPTY
                  )
                }
              />
            </div>
          </section>

          {/* ── Activity: one number at a time, for 7, 14 or 30 days ── */}
          {data.series.length > 1 ? (
            <ActivityCard days={data.series} />
          ) : (
            <Empty>
              Daily numbers come with the Standard and Premium plans.{' '}
              <Link
                href={`${b}/plans`}
                className="font-semibold text-navy underline-offset-2 hover:underline"
              >
                See plans
              </Link>
            </Empty>
          )}
        </div>

        {/* ── Latest leads as people cards (reference: "Top Drivers") ── */}
        <div className="min-w-0 space-y-5">
          <section aria-labelledby="leads-title">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="leads-title"
                className="text-[20px] md:text-[21px] font-bold tracking-[-0.01em] text-ink"
              >
                Latest leads
              </h2>
              <Link
                href={`${b}/enquiries`}
                className="-my-2 grid size-10 place-items-center rounded-full text-ink hover:bg-[#f2f4f7]"
                aria-label="All leads"
              >
                <ChevronRight className="size-5" aria-hidden />
              </Link>
            </div>
            {data.recentEnquiries.length === 0 ? (
              <div className="mt-4">
                <Empty>No leads yet. A complete profile with photos and fees gets more.</Empty>
              </div>
            ) : (
              <ul
                className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-1"
                aria-label="Latest leads"
              >
                {data.recentEnquiries.slice(0, 4).map((e, i) => (
                  <li key={e.id}>
                    <Link
                      href={`${b}/enquiries/${e.id}`}
                      className="dash-card flex items-center gap-4 rounded-[18px] p-4 transition-transform hover:-translate-y-0.5"
                    >
                      <span
                        className={cn(
                          'grid size-14 shrink-0 place-items-center rounded-[14px] text-[15.5px] font-bold text-white',
                          AVATAR[i % AVATAR.length],
                        )}
                        aria-hidden
                      >
                        {initials(e.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-ink">{e.name}</span>
                        <span className="block truncate text-[13px] text-muted">{e.message}</span>
                      </span>
                      <span className="max-w-[46%] shrink-0 text-right">
                        <span className="block truncate text-[13px] text-muted">
                          {e.about ? (
                            <>
                              For <strong className="font-semibold text-ink">{e.about}</strong>
                            </>
                          ) : (
                            'Message'
                          )}
                        </span>
                        <span className="mt-1 inline-flex items-center gap-1.5">
                          {e.status === 'NEW' && (
                            <span className="rounded-full bg-[#fdf0df] px-2 py-0.5 text-[12px] font-bold text-[#8a4b00]">
                              New
                            </span>
                          )}
                          <span className="text-[12.5px] text-muted">{ago(e.createdAt)}</span>
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <LeadJourney pipeline={data.pipeline} base={b} />
        </div>
      </div>

      <UpgradeCard kind={kind} data={data} plans={plans.data} />

      {data.series.length > 0 && <DayCalendar days={data.series} writer={people(kind).one} />}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ── Profile strength ── */}
        <Panel title={`Get more ${people(kind).many}`}>
          <div className="flex items-center gap-5">
            <Rings size={112} rings={[{ value: strength.score / 100, color: '#22a559' }]}>
              <span className="text-[23px] leading-none font-bold text-ink tabular-nums">
                <RollNumber value={strength.score} />%
              </span>
            </Rings>
            <p className="text-[14px] leading-relaxed text-muted">
              <strong className="block text-[16px] font-bold text-ink">
                {strength.score >= 100 ? 'Your profile is complete' : 'Your profile'}
              </strong>
              {strength.tips.length === 0
                ? `${people(kind).Many} see everything they look for.`
                : `${strength.tips.length} ${strength.tips.length === 1 ? 'thing' : 'things'} left to add.`}
            </p>
          </div>
          {strength.tips.length > 0 ? (
            <ol className="-mx-2 mt-4 space-y-1">
              {strength.tips.slice(0, 4).map((t, i) => (
                <li key={t}>
                  <Link
                    href={tipHref(t, b)}
                    className="group flex min-h-12 items-center gap-3 rounded-[12px] px-2 py-2 text-[14px] font-medium text-ink hover:bg-[#f6f7f9]"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#edf2fe] text-[12.5px] font-bold text-ink">
                      {i + 1}
                    </span>
                    <span className="flex-1">{t}</span>
                    <ArrowRight
                      className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-ok">
              <CheckCircle2 className="size-4" aria-hidden /> Nothing left to do
            </p>
          )}
        </Panel>

        {/* ── Plan and lead alerts ── */}
        <section
          aria-labelledby="plan-title"
          className="on-green bg-hero flex min-w-0 flex-col rounded-[20px] p-5 text-white md:p-7"
        >
          <h2 id="plan-title" className="text-[16px] leading-tight font-bold text-white md:text-[17px]">
            Your plan
          </h2>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-white/15 text-[#ffc46e]">
              {listing.planCode === 'FREE' ? (
                <CreditCard className="size-6" aria-hidden />
              ) : (
                <Sparkles className="size-6" aria-hidden />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[21px] leading-tight font-bold">
                {data.subscription?.plan ?? PLAN_NAMES[listing.planCode as ListingPlanCode]}
              </p>
              <p className="mt-1 text-[13px] text-white/90">
                {data.subscription
                  ? `Until ${date(data.subscription.endsAt)}`
                  : listing.planCode === 'FREE'
                    ? 'Listing is free forever'
                    : 'Active'}
              </p>
            </div>
            {listing.planCode !== 'FEATURED' && (
              <Link
                href={`${b}/plans`}
                className="inline-flex min-h-11 items-center rounded-[10px] bg-orange px-5 text-[14px] font-bold text-on-orange hover:bg-orange-hover"
              >
                Upgrade
              </Link>
            )}
          </div>
          {left !== null && term && (
            <div className="mt-5">
              <FillBar
                value={(left / term) * 100}
                className="bg-[linear-gradient(90deg,#f39c32,#ffd27a)]"
                track="bg-white/20"
              />
              <p className="mt-2 text-[13px] text-white/90">
                <strong className="font-bold tabular-nums">{left}</strong> {left === 1 ? 'day' : 'days'} left
              </p>
            </div>
          )}
          <div className="mt-auto flex items-center gap-3 pt-6 text-[13.5px]">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#25d366] text-[#06371b]">
              <WhatsAppIcon />
            </span>
            {listing.whatsapp ? (
              <p className="text-white/90">
                New leads go to WhatsApp{' '}
                <strong className="font-semibold text-white tabular-nums">{listing.whatsapp}</strong>.{' '}
                <Link href={`${b}/profile`} className="font-semibold text-white underline underline-offset-2">
                  Change
                </Link>
              </p>
            ) : (
              <p className="text-white/90">
                Get every new lead on WhatsApp.{' '}
                <Link href={`${b}/profile`} className="font-semibold text-white underline underline-offset-2">
                  Add your WhatsApp number
                </Link>{' '}
                (until then alerts go to the owner&apos;s phone).
              </p>
            )}
          </div>
        </section>
      </div>

      {kind === 'institution' && data.topProgrammes.length > 0 && (
        <Panel title="Most-asked-about programmes (90 days)">
          <BarChart
            label="Messages per programme"
            data={data.topProgrammes.map((p) => ({
              label: p.name.replace(/^(Bachelor|Diploma|Certificate|Master)( of| in)? /, ''),
              value: p.enquiries,
            }))}
          />
        </Panel>
      )}
    </div>
  );
}
