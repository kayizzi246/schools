'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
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
import { RollNumber } from '@/components/dashboard/animated';
import {
  BarChart,
  Empty,
  Meter,
  Loading,
  LoadError,
  PageHeader,
  Panel,
  TrendLines,
} from '@/components/dashboard/ui';
import { cn } from '@/lib/utils';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import { EMPTY, date, label, responseTime } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { ListingStatus } from './listing-status';
import { UpgradeCard, type PlanRow } from './sales';
import { ProfileForm } from './profile-form';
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
  href,
}: {
  tone: keyof typeof TONES;
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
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
    </>
  );
  const cls = cn('stat-card block rounded-[18px] p-4 md:p-5', t.card);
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

/** Day by day, newest first, 7 rows a page (reference: the orders table with a green amount pill). */
function DailyTable({ days }: { days: Overview['series'] }) {
  const PER = 7;
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(days.length / PER));
  const rows = days.slice(page * PER, page * PER + PER);
  const th = 'px-4 py-4 text-[13.5px] font-semibold text-ink';
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
  return (
    <section aria-labelledby="daily-title">
      <h2 id="daily-title" className="text-[20px] md:text-[21px] font-bold tracking-[-0.01em] text-ink">
        Day by day
      </h2>
      <div className="mt-4 overflow-x-auto" tabIndex={0} aria-label="Day by day, scrolls sideways">
        <table className="w-full min-w-[620px] text-left text-[14px] tabular-nums">
          <thead>
            <tr className="dash-card">
              <th scope="col" className={cn(th, 'rounded-l-[16px] pl-5')}>
                Day
              </th>
              <th scope="col" className={cn(th, 'text-center')}>
                Page views
              </th>
              <th scope="col" className={cn(th, 'text-center')}>
                Leads
              </th>
              <th scope="col" className={cn(th, 'text-center')}>
                Saved
              </th>
              <th scope="col" className={cn(th, 'rounded-r-[16px] pr-5 text-center')}>
                Leads per 100 views
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => {
              const rate = d.views ? Math.round((d.enquiries / d.views) * 1000) / 10 : 0;
              return (
                <tr key={d.date} className="transition-colors hover:bg-[#f7f8fb]">
                  <th scope="row" className="px-4 py-4 pl-5 font-semibold whitespace-nowrap text-ink">
                    {day(d.date)}
                  </th>
                  <td className="px-4 py-4 text-center text-ink">{d.views.toLocaleString()}</td>
                  <td className="px-4 py-4 text-center font-semibold text-ink">{d.enquiries}</td>
                  <td className="px-4 py-4 text-center text-ink">{d.shortlists}</td>
                  <td className="px-4 py-4 pr-5 text-center">
                    <span
                      className={cn(
                        'inline-flex min-w-20 justify-center rounded-full px-3 py-1 text-[12.5px] font-bold',
                        d.enquiries ? 'bg-[#dcf5e6] text-[#13703a]' : 'bg-[#eef1f4] text-muted',
                      )}
                    >
                      {rate}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Day by day pages" className="mt-4 flex items-center justify-end gap-2">
          <span className="mr-2 text-[14px] text-ink tabular-nums">
            {page * PER + 1}–{Math.min(days.length, page * PER + PER)} of {days.length} days
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            aria-label="Previous page"
            className="grid size-10 cursor-pointer place-items-center rounded-[10px] bg-white text-ink ring-1 ring-[#e1e6eb] disabled:cursor-default disabled:opacity-40"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPage(i)}
              aria-current={i === page ? 'page' : undefined}
              className={cn(
                'grid size-10 cursor-pointer place-items-center rounded-[10px] text-[14px] font-semibold',
                i === page ? 'bg-[#3b5bdb] text-white' : 'bg-white text-ink ring-1 ring-[#e1e6eb]',
              )}
            >
              {i + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
            disabled={page === pages - 1}
            aria-label="Next page"
            className="grid size-10 cursor-pointer place-items-center rounded-[10px] bg-white text-ink ring-1 ring-[#e1e6eb] disabled:cursor-default disabled:opacity-40"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </nav>
      )}
    </section>
  );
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
  const waiting = kpis.newEnquiries;

  const views = data.series.map((d) => d.views);
  const dayLabel = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

  const new30 = data.series.reduce((a, d) => a + d.enquiries, 0);
  const days = [...data.series].reverse(); // newest first in the table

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
                href={`${b}/analytics`}
              />
              <StatCard
                tone="pink"
                icon={Inbox}
                label="Leads"
                value={<RollNumber value={kpis.enquiries30d} />}
                href={`${b}/enquiries`}
              />
              <StatCard
                tone="orange"
                icon={Heart}
                label="Saved"
                value={<RollNumber value={kpis.shortlisted} />}
              />
              <StatCard
                tone="green"
                icon={Star}
                label={`Rating · ${kpis.reviewCount} reviews`}
                value={kpis.reviewCount ? kpis.rating.toFixed(1) : EMPTY}
              />
            </div>
            <p className="mt-2 text-[12.5px] text-muted">Last 30 days.</p>
          </section>

          {/* ── Statistic: page views and leads as two smooth lines ── */}
          <section aria-labelledby="stat-title" className="dash-card rounded-[22px] p-5 md:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="stat-title" className="text-[19px] md:text-[20px] font-bold text-ink">
                Statistic
              </h2>
              <Link
                href={`${b}/analytics`}
                className="inline-flex items-center gap-1 text-[14px] font-semibold text-ink hover:underline"
              >
                Last 30 days <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
            {views.length > 1 ? (
              <>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[15px] font-bold text-ink">Visitors and leads</p>
                  <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] text-ink">
                    <span className="inline-flex items-center gap-2">
                      <span className="size-2.5 rounded-full bg-[#3d5ef0]" aria-hidden /> Page views
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <span className="size-2.5 rounded-full bg-[#16b981]" aria-hidden /> Leads{' '}
                      <span className="text-muted tabular-nums">({new30})</span>
                    </span>
                  </p>
                </div>
                <div className="mt-4">
                  <TrendLines
                    label="Page views and leads per day, last 30 days"
                    height={290}
                    labels={data.series.map((d) => dayLabel(d.date))}
                    series={[
                      { name: 'Page views', color: '#3d5ef0', values: views },
                      { name: 'Leads', color: '#16b981', values: data.series.map((d) => d.enquiries) },
                    ]}
                  />
                </div>
              </>
            ) : (
              <div className="mt-4">
                <Empty>
                  Daily numbers come with the Standard and Premium plans.{' '}
                  <Link
                    href={`${b}/plans`}
                    className="font-semibold text-navy underline-offset-2 hover:underline"
                  >
                    See plans
                  </Link>
                </Empty>
              </div>
            )}
          </section>
        </div>

        {/* ── Latest leads as people cards (reference: "Top Drivers") ── */}
        <section aria-labelledby="leads-title" className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h2 id="leads-title" className="text-[20px] md:text-[21px] font-bold tracking-[-0.01em] text-ink">
              Latest leads
            </h2>
            <Link
              href={`${b}/enquiries`}
              className="grid size-10 place-items-center rounded-full text-ink hover:bg-[#f2f4f7]"
              aria-label="All leads"
            >
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          </div>
          {data.recentEnquiries.length === 0 ? (
            <div className="mt-4">
              <Empty>No leads yet. Schools with photos and fees get the most messages.</Empty>
            </div>
          ) : (
            <ul className="mt-4 grid gap-3 md:grid-cols-2 2xl:grid-cols-1" aria-label="Latest leads">
              {data.recentEnquiries.slice(0, 6).map((e, i) => (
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
                      <span className="block truncate text-[13px] text-muted tabular-nums">{e.phone}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[13px] text-muted">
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
                        <span className="text-[12.5px] text-muted">{date(e.createdAt)}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <UpgradeCard kind={kind} data={data} plans={plans.data} />

      {/* ── Daily activity table (reference: orders table) ── */}
      {days.length > 0 && <DailyTable days={days} />}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ── Profile strength ── */}
        <Panel title="Get more parents">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[14.5px] font-semibold text-ink">Profile complete</p>
            <p className="text-[14px] font-semibold text-ink tabular-nums">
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
                    className="group flex min-h-12 items-center gap-3 rounded-[12px] px-2 py-2 text-[14px] font-medium text-ink hover:bg-[#f6f7f9]"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#edf2fe] text-[12.5px] font-bold text-[#2f5fe0]">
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
              <p className="text-[14.5px] font-semibold text-ink">
                {data.subscription?.plan ??
                  (kind === 'school'
                    ? PLAN_NAMES[listing.planCode as ListingPlanCode]
                    : label(listing.planCode))}
              </p>
              <p className="text-[12.5px] text-muted">
                {data.subscription ? `Until ${date(data.subscription.endsAt)}` : 'Listing is free forever'}
              </p>
            </div>
            {listing.planCode !== 'FEATURED' && (
              <Link
                href={`${b}/plans`}
                className="inline-flex min-h-11 items-center rounded-[10px] bg-orange px-4 text-[13.5px] font-bold text-on-orange hover:bg-orange-hover"
              >
                Upgrade
              </Link>
            )}
          </div>
          <div className="mt-5 flex items-start gap-3 border-t border-[#eef1f4] pt-4 text-[13px]">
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
