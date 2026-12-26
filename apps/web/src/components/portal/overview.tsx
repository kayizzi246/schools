'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Circle,
  ClipboardList,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  GraduationCap,
  Heart,
  Image,
  ImagePlus,
  Inbox,
  Mail,
  Phone,
  Rocket,
  Star,
  Upload,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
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

/** A friendly icon for each publish step, read from its text. */
function stepIcon(tip: string): LucideIcon {
  const t = tip.toLowerCase();
  if (/cover/.test(t)) return ImagePlus;
  if (/photo/.test(t)) return Image;
  if (/description/.test(t)) return FileText;
  if (/phone/.test(t)) return Phone;
  if (/email/.test(t)) return Mail;
  if (/website/.test(t)) return Globe;
  if (/document|licence|registration/.test(t)) return Upload;
  if (/year|founded/.test(t)) return CalendarDays;
  if (/fees/.test(t)) return Wallet;
  if (/facilit/.test(t)) return Building2;
  if (/admission/.test(t)) return ClipboardList;
  if (/programme/.test(t)) return GraduationCap;
  return Circle;
}

/**
 * Portal home, task first (owner, 2026-12-11): new leads with one-tap WhatsApp replies, what to do next to get
 * more, a few numbers, and the plan. When the account has no listing yet, it shows the "create" form instead.
 */
export function PortalOverview({ kind }: { kind: Kind }) {
  const { data, error, loading, reload } = useApi<Overview>(`/manage/${kind}/overview`);
  const plans = useApi<PlanRow[]>('/plans');
  const sub = useSubmit();
  const b = base(kind);
  const noun = kind === 'school' ? 'school' : 'institution';

  if (loading && !data) return <Loading />;
  if (error?.status === 404)
    return (
      <>
        <PageHeader
          title={kind === 'school' ? 'Add your school' : 'Add your institution'}
          intro="Start with the basics. Listing is free."
        />
        <ProfileForm kind={kind} mode="create" onSaved={reload} />
      </>
    );
  if (error || !data) return <LoadError error={error} retry={reload} />;

  const { listing, kpis, strength } = data;
  const reply = responseTime(listing.responseTimeMins);
  const live = listing.status === 'VERIFIED';
  const publicHref = `/${kind === 'school' ? 'schools' : 'institutions'}/${listing.slug}`;
  // Not online yet: show the few steps to publish first, with what is still missing.
  const toPublish = listing.status === 'DRAFT' || listing.status === 'REJECTED';
  const submitListing = async () => {
    const ok = await sub.run(() => api(`/manage/${kind}/submit`, { method: 'POST' }));
    if (ok) reload();
  };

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
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{listing.name}</span>
            {live ? (
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="size-4" aria-hidden /> Live
              </span>
            ) : (
              <span>Not live yet</span>
            )}
            {reply && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-4" aria-hidden /> Replies {reply}
              </span>
            )}
          </span>
        }
        actions={
          live && (
            <Link
              href={publicHref}
              className="dash-band-btn inline-flex min-h-12 items-center gap-2.5 rounded-[8px] px-4 text-[16.5px] font-medium"
            >
              <ExternalLink className="size-5" strokeWidth={1.75} aria-hidden /> View page
            </Link>
          )
        }
      />
      {/* ── First thing until it is online: the steps to publish, and what is still missing ── */}
      {toPublish && (
        <div className="mt-3">
          <Panel className="!p-0">
            {/* Header: what this is + a progress ring, like an onboarding checklist. */}
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 p-4 md:p-6">
              <div className="min-w-0 flex-1 basis-64">
                <span className="dash-tint inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-semibold tracking-wide uppercase">
                  <Rocket className="size-3.5" aria-hidden /> Get online
                </span>
                <h2 className="mt-2.5 text-[21px] leading-tight font-semibold text-ink md:text-[23px]">
                  Put your {noun} online
                </h2>
                <p className="mt-1.5 max-w-md text-[14.5px] leading-relaxed text-muted">
                  {listing.status === 'REJECTED'
                    ? 'Fix the note below, then send it to us again — it is free.'
                    : `Finish these few steps, then send it to us to check. ${people(kind).Many} see it once we approve.`}
                </p>
              </div>
              <div className="flex items-center gap-3.5">
                <Rings size={78} rings={[{ value: strength.score / 100, color: '#22a559' }]}>
                  <span className="text-[17px] leading-none font-bold text-ink tabular-nums">
                    <RollNumber value={strength.score} />%
                  </span>
                </Rings>
                <div className="leading-tight">
                  <p className="text-[16px] font-bold text-ink tabular-nums">
                    {strength.tips.length || 'All'}
                  </p>
                  <p className="text-[13px] text-muted">
                    {strength.tips.length
                      ? strength.tips.length === 1
                        ? 'step left'
                        : 'steps left'
                      : 'done'}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-4 md:px-6">
              <FillBar
                value={strength.score}
                className="bg-[linear-gradient(90deg,#1d6b37,#22a559)]"
                track="bg-[#eef1f4]"
              />
            </div>

            <div className="p-4 md:p-6 md:pt-5">
              {listing.status === 'REJECTED' && listing.rejectionReason && (
                <p className="mb-3 rounded-[10px] bg-bad-bg px-3 py-2 text-[15px] text-bad">
                  {listing.rejectionReason}
                </p>
              )}
              {strength.tips.length > 0 ? (
                <ol className="grid gap-2 sm:grid-cols-2">
                  {strength.tips.map((t, i) => {
                    const Icon = stepIcon(t);
                    return (
                      <li key={t}>
                        <Link
                          href={tipHref(t, b)}
                          className="group flex h-full items-center gap-3 rounded-[14px] border border-[var(--dash-edge)] bg-white px-3 py-2.5 transition-colors hover:border-navy/40 hover:bg-[#f7faf8]"
                        >
                          <span
                            className="dash-tint grid size-10 shrink-0 place-items-center rounded-full"
                            aria-hidden
                          >
                            <Icon className="size-5" strokeWidth={1.75} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[12px] font-semibold tracking-wide text-muted tabular-nums">
                              Step {i + 1}
                            </span>
                            <span className="block text-[15px] leading-snug font-medium text-ink">{t}</span>
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#fff1de] px-3 py-1.5 text-[13.5px] font-semibold text-[#8a4b00] transition-colors group-hover:bg-orange group-hover:text-on-orange">
                            Add <ChevronRight className="size-4" aria-hidden />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="inline-flex items-center gap-2 rounded-[12px] bg-ok-bg px-3.5 py-3 text-[15.5px] font-semibold text-ok">
                  <CheckCircle2 className="size-5" aria-hidden /> All set — send it to us.
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--dash-edge)] pt-4">
                <Button
                  onClick={() => void submitListing()}
                  disabled={sub.pending}
                  className="dash-cta gap-2"
                >
                  <Rocket className="size-5" aria-hidden />
                  {sub.pending ? 'Sending…' : 'Send for checking'}
                </Button>
                <span className="text-[14px] text-muted">We check it in about 2 days.</span>
              </div>
              <FormAlert>{sub.error}</FormAlert>
            </div>
          </Panel>
        </div>
      )}

      <section aria-label="Overview">
        <KpiGrid>
          <Kpi
            icon={Eye}
            tone="blue"
            label="Views"
            hint="30 days"
            value={<RollNumber value={kpis.views30d} />}
            href={`${b}/analytics`}
          />
          <Kpi
            icon={Inbox}
            tone="green"
            label="Messages"
            hint="30 days"
            value={<RollNumber value={kpis.enquiries30d} />}
            href={`${b}/enquiries`}
          />
          <Kpi
            icon={Heart}
            tone="orange"
            label="Saved"
            hint="All time"
            value={<RollNumber value={kpis.shortlisted} />}
          />
          <Kpi
            icon={Star}
            tone="amber"
            label="Rating"
            hint={`${kpis.reviewCount} ${kpis.reviewCount === 1 ? 'review' : 'reviews'}`}
            value={kpis.reviewCount ? kpis.rating.toFixed(1) : EMPTY}
          />
        </KpiGrid>
      </section>

      <div className="mt-3 space-y-3 md:space-y-4">
        <ListingStatus
          kind={kind}
          status={listing.status}
          slug={listing.slug}
          reason={listing.rejectionReason}
          pendingChanges={listing.hasPendingChanges}
          onChange={reload}
          quietWhenLive
          hideDraft={toPublish}
        />
        <HomeAlerts />
        <WeekHub kind={kind} week={data.week} />
        <UpgradeCard kind={kind} data={data} plans={plans.data} />

        <div className="grid gap-3 md:gap-4 2xl:grid-cols-[minmax(0,1.7fr)_minmax(340px,1fr)]">
          <div className="min-w-0 space-y-3 md:space-y-4">
            {/* ── Latest leads, one row each ── */}
            <Panel title="Latest messages" actions={<Link href={`${b}/enquiries`}>All messages</Link>}>
              {data.recentEnquiries.length === 0 ? (
                <Empty>No messages yet.</Empty>
              ) : (
                <ul
                  className="dash-lines overflow-hidden rounded-[10px] ring-1 ring-[var(--dash-edge)]"
                  aria-label="Latest messages"
                >
                  {data.recentEnquiries.slice(0, 4).map((e) => (
                    <li key={e.id}>
                      <Link
                        href={`${b}/enquiries/${e.id}`}
                        className="dash-row flex min-h-[72px] items-center gap-3 px-4 py-3 md:px-4"
                      >
                        <span
                          className="dash-tint grid size-10 shrink-0 place-items-center rounded-full text-[15px] font-medium"
                          aria-hidden
                        >
                          {initials(e.name) || '?'}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[16.5px] font-medium text-ink">
                            {e.name}
                            {e.about && <span className="font-normal text-muted"> · {e.about}</span>}
                          </span>
                          <span className="block truncate text-[15px] text-muted">{e.message}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-3">
                          {e.status === 'NEW' && <Badge tone="amber">New</Badge>}
                          <span className="text-[14px] text-muted max-sm:hidden">{ago(e.createdAt)}</span>
                          <ChevronRight className="size-[18px] text-ink" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <div className="min-w-0 space-y-3 md:space-y-4">
            <LeadJourney pipeline={data.pipeline} base={b} />
          </div>
        </div>

        {/* ── Activity: one number at a time, for 7, 14 or 30 days ── */}
        {data.series.length > 1 ? (
          <ActivityCard days={data.series} />
        ) : (
          <Empty>
            Daily numbers: Standard and Premium.{' '}
            <Link href={`${b}/plans`} className="font-semibold text-navy underline-offset-2 hover:underline">
              See plans
            </Link>
          </Empty>
        )}

        {data.series.length > 0 && <DayCalendar days={data.series} writer={people(kind).one} />}

        <Milestones week={data.week} />

        <div className="grid gap-3 md:gap-4 lg:grid-cols-2">
          {/* ── Profile strength ── */}
          <Panel title={`Get more ${people(kind).many}`}>
            <div className="flex items-center gap-4">
              <Rings size={112} rings={[{ value: strength.score / 100, color: '#22a559' }]}>
                <span className="text-[24px] leading-none font-bold text-ink tabular-nums">
                  <RollNumber value={strength.score} />%
                </span>
              </Rings>
              <p className="text-[15px] leading-relaxed text-muted">
                <strong className="block text-[17px] font-bold text-ink">Your profile</strong>
                {strength.tips.length === 0 ? 'Complete' : `${strength.tips.length} left to add`}
              </p>
            </div>
            {strength.tips.length > 0 ? (
              <ol className="-mx-2 mt-3 space-y-1">
                {strength.tips.slice(0, 4).map((t, i) => (
                  <li key={t}>
                    <Link
                      href={tipHref(t, b)}
                      className="group flex min-h-12 items-center gap-3 rounded-[12px] px-2 py-2 text-[15px] font-medium text-ink dash-row"
                    >
                      <span className="grid size-8 shrink-0 place-items-center dash-soft rounded-full text-[14px] font-medium text-ink">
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
              <p className="mt-3 inline-flex items-center gap-1.5 text-[15px] font-semibold text-ok">
                <CheckCircle2 className="size-4" aria-hidden /> Nothing left to do
              </p>
            )}
          </Panel>

          {/* ── Plan and lead alerts ── */}
          <Panel title="Your plan" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
              <span className="dash-tint grid size-11 shrink-0 place-items-center rounded-[10px]">
                <CreditCard className="size-5" strokeWidth={1.75} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[18px] leading-tight font-medium text-ink">
                  {data.subscription?.plan ?? PLAN_NAMES[listing.planCode as ListingPlanCode]}
                </p>
                <p className="mt-1 text-[15px] text-muted">
                  {data.subscription
                    ? `Until ${date(data.subscription.endsAt)}`
                    : listing.planCode === 'FREE'
                      ? 'Free'
                      : 'Active'}
                </p>
              </div>
              <Link href={`${b}/plans`} className={buttonVariants({ variant: 'outline' })}>
                Manage
              </Link>
            </div>
            {left !== null && term && (
              <div>
                <FillBar
                  value={(left / term) * 100}
                  className="bg-[linear-gradient(90deg,#f39c32,#ffd062)]"
                  track="bg-[#e9ecec] dark-track"
                />
                <p className="mt-2 text-[15px] text-muted">
                  <strong className="text-ink tabular-nums">{left}</strong> {left === 1 ? 'day' : 'days'} left
                </p>
              </div>
            )}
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
