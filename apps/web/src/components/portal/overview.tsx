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
  Star,
} from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { FillBar, Rings, RollNumber } from '@/components/dashboard/animated';
import {
  BarChart,
  Empty,
  Kpi,
  KpiGrid,
  Loading,
  LoadError,
  PageHeader,
  Panel,
} from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import { EMPTY, ago, date, initials, responseTime } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { ListingStatus } from './listing-status';
import { HomeAlerts, UpgradeCard, type PlanRow } from './sales';
import { ProfileForm } from './profile-form';
import { ActivityCard, DayCalendar, LeadJourney } from './insights';
import { Milestones, WeekHub } from './week-hub';
import { base, people, type Kind, type Overview } from './types';

/** Where each profile-strength tip is fixed (the tips come from `profileStrength` in @edu/shared). */
function tipHref(tip: string, b: string) {
  if (/photo|cover|document|licence/i.test(tip)) return `${b}/photos`;
  if (/fees/i.test(tip)) return `${b}/fees`;
  if (/admission/i.test(tip)) return `${b}/admissions`;
  if (/programme/i.test(tip)) return `${b}/programmes`;
  return `${b}/profile`;
}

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

  const term = plans.data?.find((p) => p.code === data.subscription?.code)?.periodDays;
  const left = data.subscription
    ? Math.max(0, Math.ceil((new Date(data.subscription.endsAt).getTime() - Date.now()) / 864e5))
    : null;

  return (
    <>
      {/* ── Welcome band: where the listing stands, and the public page ── */}
      <PageHeader
        title="Dashboard"
        welcome
        intro={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>{listing.name}</span>
            {live ? (
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="size-4" aria-hidden /> Verified and live
              </span>
            ) : (
              <span>Not live yet</span>
            )}
            {reply && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-4" aria-hidden /> You reply {reply}
              </span>
            )}
          </span>
        }
        actions={
          live && (
            <Link
              href={publicHref}
              className="dash-band-btn inline-flex min-h-12 items-center gap-2.5 rounded-[8px] px-4 text-[15.5px] font-medium"
            >
              <ExternalLink className="size-5" strokeWidth={1.75} aria-hidden /> See your page
            </Link>
          )
        }
      />
      <section aria-label="Overview">
        <KpiGrid>
          <Kpi
            icon={Eye}
            label="Page views"
            hint="Last 30 days"
            value={<RollNumber value={kpis.views30d} />}
            href={`${b}/analytics`}
          />
          <Kpi
            icon={Inbox}
            label="Leads"
            hint="Last 30 days"
            value={<RollNumber value={kpis.enquiries30d} />}
            href={`${b}/enquiries`}
          />
          <Kpi
            icon={Heart}
            label="Saved"
            hint={`By ${people(kind).many}, in all`}
            value={<RollNumber value={kpis.shortlisted} />}
          />
          <Kpi
            icon={Star}
            label="Rating"
            hint={`From ${kpis.reviewCount} ${kpis.reviewCount === 1 ? 'review' : 'reviews'}`}
            value={kpis.reviewCount ? kpis.rating.toFixed(1) : EMPTY}
          />
        </KpiGrid>
      </section>

      <div className="mt-4 space-y-4 md:space-y-5">
        <ListingStatus
          kind={kind}
          status={listing.status}
          slug={listing.slug}
          reason={listing.rejectionReason}
          pendingChanges={listing.hasPendingChanges}
          onChange={reload}
          quietWhenLive
        />
        <HomeAlerts />
        <WeekHub kind={kind} week={data.week} />
        <UpgradeCard kind={kind} data={data} plans={plans.data} />

        <div className="grid gap-4 md:gap-5 2xl:grid-cols-[minmax(0,1.7fr)_minmax(340px,1fr)]">
          <div className="min-w-0 space-y-4 md:space-y-5">
            {/* ── Latest leads, one row each ── */}
            <Panel title="Latest leads" actions={<Link href={`${b}/enquiries`}>All leads</Link>}>
              {data.recentEnquiries.length === 0 ? (
                <Empty>No leads yet. A complete profile with photos and fees gets more.</Empty>
              ) : (
                <ul
                  className="dash-lines overflow-hidden rounded-[10px] ring-1 ring-[var(--dash-edge)]"
                  aria-label="Latest leads"
                >
                  {data.recentEnquiries.slice(0, 4).map((e) => (
                    <li key={e.id}>
                      <Link
                        href={`${b}/enquiries/${e.id}`}
                        className="dash-row flex min-h-[72px] items-center gap-4 px-4 py-3 md:px-5"
                      >
                        <span
                          className="dash-tint grid size-10 shrink-0 place-items-center rounded-full text-[14px] font-medium"
                          aria-hidden
                        >
                          {initials(e.name) || '?'}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15.5px] font-medium text-ink">
                            {e.name}
                            {e.about && <span className="font-normal text-muted"> · {e.about}</span>}
                          </span>
                          <span className="block truncate text-[14px] text-muted">{e.message}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-3">
                          {e.status === 'NEW' && <Badge tone="amber">New</Badge>}
                          <span className="text-[13px] text-muted max-sm:hidden">{ago(e.createdAt)}</span>
                          <ChevronRight className="size-[18px] text-ink" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <div className="min-w-0 space-y-4 md:space-y-5">
            <LeadJourney pipeline={data.pipeline} base={b} />
          </div>
        </div>

        {/* ── Activity: one number at a time, for 7, 14 or 30 days ── */}
        {data.series.length > 1 ? (
          <ActivityCard days={data.series} />
        ) : (
          <Empty>
            Daily numbers come with the Standard and Premium plans.{' '}
            <Link href={`${b}/plans`} className="font-semibold text-navy underline-offset-2 hover:underline">
              See plans
            </Link>
          </Empty>
        )}

        {data.series.length > 0 && <DayCalendar days={data.series} writer={people(kind).one} />}

        <Milestones week={data.week} />

        <div className="grid gap-4 md:gap-5 lg:grid-cols-2">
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
                      className="group flex min-h-12 items-center gap-3 rounded-[12px] px-2 py-2 text-[14px] font-medium text-ink dash-row"
                    >
                      <span className="grid size-8 shrink-0 place-items-center dash-soft rounded-full text-[13px] font-medium text-ink">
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
          <Panel title="Your plan" className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <span className="dash-tint grid size-11 shrink-0 place-items-center rounded-[10px]">
                <CreditCard className="size-5" strokeWidth={1.75} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[17px] leading-tight font-medium text-ink">
                  {data.subscription?.plan ?? PLAN_NAMES[listing.planCode as ListingPlanCode]}
                </p>
                <p className="mt-1 text-[14px] text-muted">
                  {data.subscription
                    ? `Until ${date(data.subscription.endsAt)}`
                    : listing.planCode === 'FREE'
                      ? 'Listing is free forever'
                      : 'Active'}
                </p>
              </div>
              <Link href={`${b}/plans`} className={buttonVariants({ variant: 'outline' })}>
                Plan and payments
              </Link>
            </div>
            {left !== null && term && (
              <div>
                <FillBar
                  value={(left / term) * 100}
                  className="bg-[linear-gradient(90deg,#f39c32,#ffd062)]"
                  track="bg-[#e9ecec] dark-track"
                />
                <p className="mt-2 text-[14px] text-muted">
                  <strong className="text-ink tabular-nums">{left}</strong> {left === 1 ? 'day' : 'days'} left
                </p>
              </div>
            )}
            <div className="flex items-center gap-3 text-[14px]">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#25d366] text-[#06371b]">
                <WhatsAppIcon />
              </span>
              {listing.whatsapp ? (
                <p className="text-muted">
                  New leads go to WhatsApp{' '}
                  <strong className="text-ink tabular-nums">{listing.whatsapp}</strong>.{' '}
                  <Link href={`${b}/profile`} className="font-medium text-ink underline underline-offset-4">
                    Change
                  </Link>
                </p>
              ) : (
                <p className="text-muted">
                  Get every new lead on WhatsApp.{' '}
                  <Link href={`${b}/profile`} className="font-medium text-ink underline underline-offset-4">
                    Add your WhatsApp number
                  </Link>{' '}
                  (until then alerts go to the owner&apos;s phone).
                </p>
              )}
            </div>
          </Panel>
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
    </>
  );
}
