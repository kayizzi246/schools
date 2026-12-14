'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Inbox,
  LineChart,
  Rocket,
  Sparkles,
  Star,
} from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { CountUp } from '@/components/motion/count-up';
import {
  AreaChart,
  BarChart,
  Empty,
  Kpi,
  KpiGrid,
  Loading,
  LoadError,
  PageHeader,
  Panel,
} from '@/components/dashboard/ui';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import { EMPTY, date, label, responseTime } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { LeadCard } from './lead-card';
import { ListingStatus } from './listing-status';
import { ProfileForm } from './profile-form';
import { base, type Kind, type Overview } from './types';

/** Where each profile-strength tip is fixed (the tips come from `profileStrength` in @edu/shared). */
function tipHref(tip: string, b: string) {
  if (/photo|cover|document|licence/i.test(tip)) return `${b}/photos`;
  if (/fees/i.test(tip)) return `${b}/fees`;
  if (/admission/i.test(tip)) return `${b}/admissions`;
  if (/programme/i.test(tip)) return `${b}/programmes`;
  return `${b}/profile`;
}

/** Round progress meter for the profile score. */
function Ring({ value }: { value: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid size-[68px] shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-page" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)}
          className={cn(
            'transition-[stroke-dashoffset] duration-700',
            value >= 80 ? 'stroke-[#2a7a4f]' : 'stroke-orange',
          )}
        />
      </svg>
      <span className="text-[17px] font-extrabold text-ink tabular-nums">{value}%</span>
    </span>
  );
}

/**
 * Portal home, task first (owner, 2026-12-11): new leads with one-tap WhatsApp replies, what to do next to get
 * more, a few numbers, and the plan. When the account has no listing yet, it shows the "create" form instead.
 */
export function PortalOverview({ kind }: { kind: Kind }) {
  const { data, error, loading, reload } = useApi<Overview>(`/manage/${kind}/overview`);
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

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" />
      <ListingStatus
        kind={kind}
        status={listing.status}
        slug={listing.slug}
        reason={listing.rejectionReason}
        pendingChanges={listing.hasPendingChanges}
        onChange={reload}
        quietWhenLive
      />

      {/* ── Listing card: name, live state, new leads and where the alerts go (white, under the greeting) ── */}
      <section aria-labelledby="home-title" className="dash-card rounded-[16px] bg-white p-5 text-ink md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <h2 id="home-title" className="text-[20px] leading-tight font-bold md:text-[22px]">
              {listing.name}
            </h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[14px] text-muted">
              {live ? (
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <BadgeCheck className="size-4 text-ok" aria-hidden />{' '}
                  <span className="text-ok">Verified and live</span>
                </span>
              ) : (
                <span className="font-semibold">Not live yet</span>
              )}
              {reply && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4" aria-hidden /> You reply {reply}
                </span>
              )}
              {live && (
                <Link
                  href={publicHref}
                  className="inline-flex items-center gap-1.5 font-semibold text-navy underline-offset-2 hover:underline"
                >
                  <ExternalLink className="size-4" aria-hidden /> See your page
                </Link>
              )}
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-4 rounded-[14px] bg-[linear-gradient(135deg,#fff7ec,#fdf0df)] p-4 ring-1 ring-[#f6dfbd] sm:w-auto">
            <span className="grid size-12 place-items-center rounded-[12px] bg-orange text-on-orange">
              <Inbox className="size-6" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[28px] leading-none font-extrabold tabular-nums">
                <CountUp value={waiting} />
              </p>
              <p className="mt-1 text-[14px] text-muted">
                {waiting === 1
                  ? 'new lead waiting'
                  : waiting
                    ? 'new leads waiting'
                    : 'No new leads. All answered'}
              </p>
            </div>
            <Link
              href={`${b}/enquiries${waiting ? '?status=NEW' : ''}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] bg-orange px-4 text-[14.5px] font-bold text-on-orange hover:bg-orange-hover max-sm:w-full max-sm:justify-center"
            >
              {waiting ? 'Answer now' : 'All leads'} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>

        {/* Where lead alerts go */}
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#eef1f4] pt-4 text-[14px]">
          <span className="grid size-8 place-items-center rounded-full bg-[#25d366] text-[#06371b]">
            <WhatsAppIcon />
          </span>
          {listing.whatsapp ? (
            <p className="text-muted">
              New leads are sent to WhatsApp{' '}
              <strong className="font-bold text-ink tabular-nums">{listing.whatsapp}</strong>.{' '}
              <Link
                href={`${b}/profile`}
                className="font-semibold text-navy underline-offset-2 hover:underline"
              >
                Change
              </Link>
            </p>
          ) : (
            <p className="text-muted">
              Get every new lead on WhatsApp.{' '}
              <Link href={`${b}/profile`} className="font-bold text-navy underline-offset-2 hover:underline">
                Add your WhatsApp number
              </Link>{' '}
              (until then alerts go to the owner&apos;s phone).
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ── Latest leads ── */}
        <Panel
          title="Latest leads"
          icon={Inbox}
          subtitle="Answer quickly: parents pick the school that replies first."
          actions={
            <Link
              href={`${b}/enquiries`}
              className="inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-navy hover:underline"
            >
              All leads <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        >
          {data.recentEnquiries.length === 0 ? (
            <Empty>No leads yet. Schools with photos and fees get the most messages.</Empty>
          ) : (
            <ul className="space-y-2.5" aria-label="Latest leads">
              {data.recentEnquiries.map((e) => (
                <LeadCard
                  key={e.id}
                  href={`${b}/enquiries/${e.id}`}
                  from={listing.name}
                  onChange={reload}
                  lead={{
                    id: e.id,
                    name: e.name,
                    phone: e.phone,
                    message: e.message,
                    about: e.about,
                    status: e.status,
                    at: e.createdAt,
                  }}
                />
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          {/* ── Do this next ── */}
          <Panel title="Get more parents" icon={Rocket}>
            <div className="flex items-center gap-4">
              <Ring value={strength.score} />
              <p className="text-[14px] text-muted">
                {strength.score >= 100
                  ? 'Your profile is complete. Great work!'
                  : 'Complete profiles rank higher and get more leads.'}
              </p>
            </div>
            {strength.tips.length > 0 ? (
              <ol className="mt-4 space-y-1.5">
                {strength.tips.slice(0, 4).map((t, i) => (
                  <li key={t}>
                    <Link
                      href={tipHref(t, b)}
                      className="group flex min-h-11 items-center gap-3 rounded-[10px] border border-line px-3 py-2 text-[14px] font-semibold text-ink hover:border-[#2a7a4f]/40 hover:bg-[#f3faf5]"
                    >
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-page text-[12px] font-bold text-navy">
                        {i + 1}
                      </span>
                      <span className="flex-1">{t}</span>
                      <ArrowRight
                        className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-navy"
                        aria-hidden
                      />
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ok">
                <CheckCircle2 className="size-4" aria-hidden /> Nothing left to do
              </p>
            )}
          </Panel>

          {/* ── Plan ── */}
          <Panel title="Your plan" icon={Sparkles}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-[12px] bg-warn-bg text-warn">
                {listing.planCode === 'FREE' ? (
                  <CreditCard className="size-5" aria-hidden />
                ) : (
                  <Sparkles className="size-5" aria-hidden />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-ink">
                  {data.subscription?.plan ??
                    (kind === 'school'
                      ? PLAN_NAMES[listing.planCode as ListingPlanCode]
                      : label(listing.planCode))}
                </p>
                <p className="text-[13px] text-muted">
                  {data.subscription ? `Until ${date(data.subscription.endsAt)}` : 'Listing is free forever'}
                </p>
              </div>
            </div>
            {listing.planCode !== 'FEATURED' && (
              <Link
                href={`${b}/plans`}
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[10px] bg-orange px-4 text-[14.5px] font-bold text-on-orange hover:bg-orange-hover"
              >
                {listing.planCode === 'FREE'
                  ? 'Get more leads: upgrade'
                  : kind === 'school'
                    ? 'Go Premium: video, map, Featured'
                    : 'Get Featured'}
              </Link>
            )}
          </Panel>
        </div>
      </div>

      {/* ── Numbers ── */}
      <section aria-labelledby="numbers-title" className="space-y-4">
        <h2 id="numbers-title" className="px-1 text-[19px] text-ink md:text-[21px]">
          Last 30 days
        </h2>
        <KpiGrid>
          <Kpi
            label="People who saw your page"
            value={<CountUp value={kpis.views30d} />}
            href={`${b}/analytics`}
            trend={data.series.map((d) => d.views)}
          />
          <Kpi
            label="Leads (messages)"
            value={<CountUp value={kpis.enquiries30d} />}
            href={`${b}/enquiries`}
            trend={data.series.map((d) => d.enquiries)}
          />
          <Kpi
            label="Saved by parents"
            value={<CountUp value={kpis.shortlisted} />}
            trend={data.series.map((d) => d.shortlists)}
          />
          <Kpi
            label="Rating"
            value={
              <span className="inline-flex items-center gap-1">
                {kpis.reviewCount ? kpis.rating.toFixed(1) : EMPTY}{' '}
                <Star className="size-5 fill-orange text-orange" aria-hidden />
              </span>
            }
            hint={`${kpis.reviewCount} reviews`}
          />
        </KpiGrid>
        {data.series.length > 1 && (
          <Panel
            title="Visitors and leads"
            icon={LineChart}
            subtitle="Each day of the last 30 days. Point at a day to see its numbers."
            actions={<Link href={`${b}/analytics`}>All stats</Link>}
          >
            <AreaChart
              label="Visitors and leads per day, last 30 days"
              labels={data.series.map((d) =>
                new Date(d.date).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  timeZone: 'UTC',
                }),
              )}
              series={[
                { name: 'Page views', color: '#2f5fc4', values: data.series.map((d) => d.views) },
                { name: 'Leads', color: '#e07b00', values: data.series.map((d) => d.enquiries) },
                { name: 'Saved', color: '#2a7a4f', values: data.series.map((d) => d.shortlists) },
              ]}
            />
          </Panel>
        )}
      </section>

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
