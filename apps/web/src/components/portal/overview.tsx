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
  Sparkles,
  Star,
} from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { CountUp } from '@/components/motion/count-up';
import {
  BarChart,
  Empty,
  Kpi,
  Meter,
  Loading,
  LoadError,
  PageHeader,
  Panel,
} from '@/components/dashboard/ui';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import { EMPTY, date, label, responseTime } from '@/lib/format';
import { useApi } from '@/lib/use-api';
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

  const views = data.series.map((d) => d.views);
  const dayLabel = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

  return (
    <div className="space-y-5 md:space-y-6">
      <PageHeader
        title="Dashboard"
        intro={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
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
          </span>
        }
        actions={
          <>
            {live && (
              <Link
                href={publicHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-[15px] font-semibold text-ink hover:bg-white"
              >
                <ExternalLink className="size-[18px]" aria-hidden /> See your page
              </Link>
            )}
            <Link
              href={`${b}/enquiries${waiting ? '?status=NEW' : ''}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-orange px-4 text-[15px] font-bold text-on-orange hover:bg-orange-hover"
            >
              <Inbox className="size-[18px]" aria-hidden />
              {waiting ? (
                <>
                  Answer <CountUp value={waiting} /> new {waiting === 1 ? 'lead' : 'leads'}
                </>
              ) : (
                'All leads'
              )}
            </Link>
          </>
        }
      />
      <ListingStatus
        kind={kind}
        status={listing.status}
        slug={listing.slug}
        reason={listing.rejectionReason}
        pendingChanges={listing.hasPendingChanges}
        onChange={reload}
        quietWhenLive
      />

      {/* ── Numbers (left) and activity chart (right), as in the owner's reference ── */}
      <section aria-label="Last 30 days" className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="grid grid-cols-2 gap-3 md:gap-5">
          <Kpi
            label="Page views (30 days)"
            value={<CountUp value={kpis.views30d} />}
            href={`${b}/analytics`}
            trend={views}
          />
          <Kpi
            label="Leads (30 days)"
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
              <span className="inline-flex items-center gap-1.5">
                {kpis.reviewCount ? kpis.rating.toFixed(1) : EMPTY}
                <Star className="size-6 fill-orange text-orange" aria-hidden />
              </span>
            }
            hint={`${kpis.reviewCount} reviews`}
          />
        </div>
        <Panel
          title="Activity"
          actions={<Link href={`${b}/analytics`}>All stats</Link>}
          subtitle="Page views per day, last 14 days"
        >
          {views.length > 1 ? (
            <BarChart
              label="Page views per day, last 14 days"
              height={250}
              data={data.series.slice(-14).map((d) => ({ label: dayLabel(d.date), value: d.views }))}
            />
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
        </Panel>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* ── Latest leads ── */}
        <Panel title="Latest leads" actions={<Link href={`${b}/enquiries`}>All leads</Link>}>
          {data.recentEnquiries.length === 0 ? (
            <Empty>No leads yet. Schools with photos and fees get the most messages.</Empty>
          ) : (
            <ul className="-mx-2 space-y-1" aria-label="Latest leads">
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

        <div className="space-y-5">
          {/* ── Profile strength ── */}
          <Panel title="Get more parents">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[16px] font-semibold text-ink">Profile complete</p>
              <p className="text-[15px] font-semibold text-ink tabular-nums">
                {strength.score}% <span className="font-normal text-muted">done</span>
              </p>
            </div>
            <div className="mt-2.5">
              <Meter value={strength.score} label="Profile complete" />
            </div>
            {strength.tips.length > 0 ? (
              <ol className="-mx-2 mt-4 space-y-1">
                {strength.tips.slice(0, 4).map((t, i) => (
                  <li key={t}>
                    <Link
                      href={tipHref(t, b)}
                      className="group flex min-h-12 items-center gap-3 rounded-[12px] px-2 py-2 text-[15px] font-medium text-ink hover:bg-[#f6f7f9]"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#edf2fe] text-[13px] font-bold text-[#2f5fe0]">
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
              <p className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-semibold text-ok">
                <CheckCircle2 className="size-4" aria-hidden /> Nothing left to do
              </p>
            )}
          </Panel>

          {/* ── Plan and lead alerts ── */}
          <Panel title="Your plan">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-full bg-warn-bg text-warn">
                {listing.planCode === 'FREE' ? (
                  <CreditCard className="size-5" aria-hidden />
                ) : (
                  <Sparkles className="size-5" aria-hidden />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-semibold text-ink">
                  {data.subscription?.plan ??
                    (kind === 'school'
                      ? PLAN_NAMES[listing.planCode as ListingPlanCode]
                      : label(listing.planCode))}
                </p>
                <p className="text-[13.5px] text-muted">
                  {data.subscription ? `Until ${date(data.subscription.endsAt)}` : 'Listing is free forever'}
                </p>
              </div>
              {listing.planCode !== 'FEATURED' && (
                <Link
                  href={`${b}/plans`}
                  className="inline-flex min-h-11 items-center rounded-[10px] bg-orange px-4 text-[14.5px] font-bold text-on-orange hover:bg-orange-hover"
                >
                  Upgrade
                </Link>
              )}
            </div>
            <div className="mt-5 flex items-start gap-3 border-t border-[#eef1f4] pt-4 text-[14px]">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#25d366] text-[#06371b]">
                <WhatsAppIcon />
              </span>
              {listing.whatsapp ? (
                <p className="text-muted">
                  New leads go to WhatsApp{' '}
                  <strong className="font-semibold text-ink tabular-nums">{listing.whatsapp}</strong>.{' '}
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
                  <Link
                    href={`${b}/profile`}
                    className="font-semibold text-navy underline-offset-2 hover:underline"
                  >
                    Add your WhatsApp number
                  </Link>{' '}
                  (until then alerts go to the owner&apos;s phone).
                </p>
              )}
            </div>
          </Panel>
        </div>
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
