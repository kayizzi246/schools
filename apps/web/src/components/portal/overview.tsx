'use client';

import Link from 'next/link';
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  ChevronRight,
  Circle,
  ClipboardList,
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
  MapPin,
  Phone,
  Plus,
  Rocket,
  Star,
  Upload,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { Rings, RollNumber } from '@/components/dashboard/animated';
import { Empty, Kpi, KpiGrid, Loading, LoadError, PageHeader, Panel } from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { EMPTY, ago, initials } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { ListingStatus } from './listing-status';
import { HomeAlerts } from './sales';
import { ProfileForm } from './profile-form';
import { ActivityCard, LeadJourney } from './insights';
import { WeekHub } from './week-hub';
import { base, type Kind, type Overview } from './types';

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
  if (/location|map/.test(t)) return MapPin;
  if (/year|founded/.test(t)) return CalendarDays;
  if (/fees/.test(t)) return Wallet;
  if (/facilit/.test(t)) return Building2;
  if (/admission/.test(t)) return ClipboardList;
  if (/programme/.test(t)) return GraduationCap;
  return Circle;
}

/** The step in two or three words. */
function stepName(tip: string) {
  const t = tip.toLowerCase();
  if (/cover/.test(t)) return 'Cover photo';
  if (/photo/.test(t)) return '3 photos';
  if (/description/.test(t)) return 'Description';
  if (/phone/.test(t)) return 'Phone';
  if (/email/.test(t)) return 'Email';
  if (/website/.test(t)) return 'Website';
  if (/location|map/.test(t)) return 'Location';
  if (/document|licence|registration/.test(t)) return 'Licence';
  if (/year|founded/.test(t)) return 'Year founded';
  if (/fees/.test(t)) return 'Fees';
  if (/facilit/.test(t)) return 'Facilities';
  if (/admission/.test(t)) return 'Admissions';
  if (/programme/.test(t)) return '3 programmes';
  return tip;
}

/**
 * Portal home, task first (owner, 2026-12-11): new leads with one-tap WhatsApp replies, what to do next to get
 * more, a few numbers, and the plan. When the account has no listing yet, it shows the "create" form instead.
 */
export function PortalOverview({ kind }: { kind: Kind }) {
  const { data, error, loading, reload } = useApi<Overview>(`/manage/${kind}/overview`);
  const sub = useSubmit();
  const b = base(kind);
  const noun = kind === 'school' ? 'school' : 'institution';

  if (loading && !data) return <Loading />;
  if (error?.status === 404)
    return (
      <>
        <PageHeader
          title={kind === 'school' ? 'Add your school' : 'Add your institution'}
          intro="It is free."
        />
        <ProfileForm kind={kind} mode="create" onSaved={reload} />
      </>
    );
  if (error || !data) return <LoadError error={error} retry={reload} />;

  const { listing, kpis, strength } = data;
  const live = listing.status === 'VERIFIED';
  const publicHref = `/${kind === 'school' ? 'schools' : 'institutions'}/${listing.slug}`;
  // Not online yet: show the few steps to publish first, with what is still missing.
  const toPublish = listing.status === 'DRAFT' || listing.status === 'REJECTED';
  const submitListing = async () => {
    const ok = await sub.run(() => api(`/manage/${kind}/submit`, { method: 'POST' }));
    if (ok) reload();
  };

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
        <div className="mb-5">
          <Panel>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-[21px] leading-tight text-ink md:text-[25px]">Put your {noun} online</h2>
                <p className="mt-1.5 text-[15.5px] text-muted tabular-nums">
                  {strength.tips.length
                    ? `${strength.tips.length} ${strength.tips.length === 1 ? 'step' : 'steps'} left`
                    : 'All done. Send it to us.'}
                </p>
              </div>
              <Rings size={84} rings={[{ value: strength.score / 100, color: '#22a559' }]}>
                <span className="text-[18px] leading-none font-medium text-ink tabular-nums">
                  <RollNumber value={strength.score} />%
                </span>
              </Rings>
            </div>

            {listing.status === 'REJECTED' && listing.rejectionReason && (
              <p className="mt-4 rounded-[10px] bg-bad-bg px-3 py-2 text-[15px] text-bad">
                {listing.rejectionReason}
              </p>
            )}
            {strength.tips.length > 0 && (
              <ul
                className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"
                aria-label="Steps left"
              >
                {strength.tips.map((t) => {
                  const Icon = stepIcon(t);
                  return (
                    <li key={t}>
                      <Link href={tipHref(t, b)} title={t} className="step-tile group">
                        <span
                          className="dash-tint grid size-11 shrink-0 place-items-center rounded-[12px]"
                          aria-hidden
                        >
                          <Icon className="size-5" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0 flex-1 text-[15.5px] leading-tight font-medium text-ink">
                          {stepName(t)}
                        </span>
                        <Plus
                          className="size-5 shrink-0 text-orange-text transition-transform max-sm:hidden group-hover:rotate-90 motion-reduce:transition-none"
                          aria-hidden
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button onClick={() => void submitListing()} disabled={sub.pending} className="dash-cta gap-2">
                <Rocket className="size-5" aria-hidden />
                {sub.pending ? 'Sending…' : 'Send for checking'}
              </Button>
              <span className="text-[14.5px] text-muted">Takes about 2 days</span>
            </div>
            <FormAlert>{sub.error}</FormAlert>
          </Panel>
        </div>
      )}

      <div className="space-y-4 md:space-y-5">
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

        {/* Nothing to count before it is online. */}
        {!toPublish && (
          <>
            {/* ── Numbers and the chart on the left, the newest messages beside them (on phones: right after the numbers) ── */}
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(330px,1fr)] xl:grid-rows-[auto_1fr] xl:gap-x-7">
              <section aria-label="Overview">
                <KpiGrid>
                  <Kpi
                    icon={Eye}
                    label="Views"
                    hint="30 days"
                    value={<RollNumber value={kpis.views30d} />}
                    href={`${b}/analytics`}
                  />
                  <Kpi
                    icon={Inbox}
                    label="Messages"
                    hint="30 days"
                    value={<RollNumber value={kpis.enquiries30d} />}
                    href={`${b}/enquiries`}
                  />
                  <Kpi
                    icon={Heart}
                    label="Saved"
                    hint="All time"
                    value={<RollNumber value={kpis.shortlisted} />}
                  />
                  <Kpi
                    icon={Star}
                    label="Rating"
                    hint={`${kpis.reviewCount} ${kpis.reviewCount === 1 ? 'review' : 'reviews'}`}
                    value={kpis.reviewCount ? kpis.rating.toFixed(1) : EMPTY}
                  />
                </KpiGrid>
              </section>

              <section
                aria-labelledby="latest-title"
                className="min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1"
              >
                <Link
                  href={`${b}/enquiries`}
                  className="group mb-3 flex min-h-11 items-center justify-between gap-3 text-ink"
                >
                  <h2 id="latest-title" className="text-[20px] leading-tight md:text-[23px]">
                    Latest messages
                  </h2>
                  <ChevronRight
                    className="size-5 transition-transform group-hover:translate-x-1"
                    aria-label="All messages"
                  />
                </Link>
                {data.recentEnquiries.length === 0 ? (
                  <Empty>No messages yet.</Empty>
                ) : (
                  <ul className="space-y-2.5" aria-label="Latest messages">
                    {data.recentEnquiries.slice(0, 6).map((e) => (
                      <li key={e.id}>
                        <Link href={`${b}/enquiries/${e.id}`} className="dash-person">
                          <span className="dash-face" aria-hidden>
                            {initials(e.name) || '?'}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[16.5px] font-medium text-ink">
                              {e.name}
                            </span>
                            <span className="block truncate text-[14.5px] text-muted">{e.message}</span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1 text-[13.5px] text-muted">
                            {ago(e.createdAt)}
                            {e.status === 'NEW' && <Badge tone="amber">New</Badge>}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-5">
                  <LeadJourney pipeline={data.pipeline} base={b} />
                </div>
              </section>

              {/* ── Activity: one number at a time, for 7, 14 or 30 days ── */}
              <div className="min-w-0 [&>section]:h-full">
                {data.series.length > 1 ? (
                  <ActivityCard days={data.series} />
                ) : (
                  <Empty>
                    Daily numbers: Standard and Premium.{' '}
                    <Link
                      href={`${b}/plans`}
                      className="font-semibold text-navy underline-offset-2 hover:underline"
                    >
                      See plans
                    </Link>
                  </Empty>
                )}
              </div>
            </div>

            <WeekHub kind={kind} week={data.week} />
          </>
        )}
      </div>
    </>
  );
}
