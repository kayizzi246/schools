'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  BadgePlus,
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
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { actingId } from '@/lib/acting';
import { api } from '@/lib/api';
import { Rings, RollNumber } from '@/components/dashboard/animated';
import { Empty, Kpi, KpiGrid, Loading, LoadError, PageHeader, Panel } from '@/components/dashboard/ui';
import { QuickTiles, type QuickTile } from '@/components/dashboard/quick-tiles';
import { WhatsAppReply } from '@/components/dashboard/whatsapp-reply';
import { Badge } from '@/components/ui/badge';
import { EMPTY, ago, initials, label } from '@/lib/format';
import { plansDue } from '@/lib/plans-first';
import { useApi } from '@/lib/use-api';
import { ListingStatus } from './listing-status';
import { HomeAlerts } from './sales';
import { ManageMine } from '@/components/access/manage-mine';
import { ProfileForm } from './profile-form';
import { StepDialog } from './step-dialog';
import { UpgradeCard } from './plan-lock';
import { base, type Kind, type Overview } from './types';

/** A friendly icon for each publish step, read from its text. */
function stepIcon(tip: string): LucideIcon {
  const t = tip.toLowerCase();
  if (/logo/.test(t)) return BadgePlus;
  if (/cover/.test(t)) return ImagePlus;
  if (/photo/.test(t)) return Image;
  if (/description/.test(t)) return FileText;
  if (/phone/.test(t)) return Phone;
  if (/email/.test(t)) return Mail;
  if (/website/.test(t)) return Globe;
  if (/location|map/.test(t)) return MapPin;
  if (/address/.test(t)) return MapPin;
  if (/faith|ownership/.test(t)) return Building2;
  if (/year|founded/.test(t)) return CalendarDays;
  if (/fees/.test(t)) return Wallet;
  if (/admission/.test(t)) return ClipboardList;
  if (/programme/.test(t)) return GraduationCap;
  return Circle;
}

/** The step in two or three words. */
function stepName(tip: string) {
  const t = tip.toLowerCase();
  if (/logo/.test(t)) return 'Logo';
  if (/cover/.test(t)) return 'Cover photo';
  if (/photo/.test(t)) return 'Photos';
  if (/description/.test(t)) return 'Description';
  if (/phone/.test(t)) return 'Phone';
  if (/email/.test(t)) return 'Email';
  if (/website/.test(t)) return 'Website';
  if (/location|map/.test(t)) return 'Location';
  if (/year|founded/.test(t)) return 'Year founded';
  if (/fees/.test(t)) return 'Fees';
  if (/address/.test(t)) return 'Address';
  if (/faith/.test(t)) return 'Faith';
  if (/ownership/.test(t)) return 'Ownership';
  if (/admission/.test(t)) return 'Admissions';
  if (/programme/.test(t)) return '3 programmes';
  return tip;
}

/** One thing still missing on the page: opens a pop-up to fill it in (owner, 2027-01-02; before: another page). */
function TipTile({ tip: t, onOpen }: { tip: string; onOpen: (tip: string) => void }) {
  const Icon = stepIcon(t);
  return (
    <li>
      <button
        type="button"
        title={t}
        aria-haspopup="dialog"
        onClick={() => onOpen(t)}
        className="step-tile group w-full cursor-pointer text-left"
      >
        <span className="dash-tint grid size-11 shrink-0 place-items-center rounded-[12px]" aria-hidden>
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1 text-[16px] leading-tight font-bold text-ink">{stepName(t)}</span>
        <Plus
          className="size-5 shrink-0 text-orange-text transition-transform max-sm:hidden group-hover:rotate-90 motion-reduce:transition-none"
          aria-hidden
        />
      </button>
    </li>
  );
}

/** The rating as five stars, the last one filled in part. Decorative: the number is above it. */
function Stars({ value }: { value: number }) {
  return (
    <span aria-hidden className="mt-4 flex gap-1">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="relative size-5">
          <Star className="absolute inset-0 size-5 fill-[var(--panel)] text-[var(--panel)]" />
          <span
            className="absolute inset-0 overflow-hidden"
            style={{ width: `${Math.max(0, Math.min(1, value - i)) * 100}%` }}
          >
            <Star className="size-5 fill-[#f39c32] text-[#f39c32]" />
          </span>
        </span>
      ))}
    </span>
  );
}

/** The four things people come for most. */
const tilesFor = (kind: Kind, b: string, fresh: number): QuickTile[] => [
  { href: `${b}/enquiries`, label: 'Messages', icon: Inbox, badge: fresh },
  { href: `${b}/photos`, label: 'Photos', icon: ImagePlus },
  kind === 'school'
    ? { href: `${b}/fees`, label: 'School fees', icon: Wallet }
    : { href: `${b}/programmes`, label: 'Courses', icon: GraduationCap },
  { href: `${b}/profile`, label: kind === 'school' ? 'School details' : 'Details', icon: Building2 },
];

/**
 * Portal home, task first (owner, 2026-12-11): new leads with one-tap WhatsApp replies, what to do next to get
 * more, a few numbers, and the plan. When the account has no listing yet, it shows the "create" form instead.
 */
export function PortalOverview({ kind }: { kind: Kind }) {
  const { data, error, loading, reload } = useApi<Overview>(`/manage/${kind}/overview`);
  const sub = useSubmit();
  /** The step that is open in the pop-up. */
  const [step, setStep] = useState<string | null>(null);
  const b = base(kind);
  const noun = kind === 'school' ? 'school' : 'institution';
  const router = useRouter();
  // Without a paid plan the prices come first, once after each login (owner, 2026-12-30).
  const plansFirst =
    !!data &&
    !actingId() &&
    data.listing.planCode === 'FREE' &&
    !data.subscription &&
    !data.waitingPlan &&
    data.listing.status !== 'SUSPENDED' &&
    plansDue(data.listing.id);
  useEffect(() => {
    if (plansFirst) router.replace(`${b}/plans?first=1`);
  }, [plansFirst, router, b]);

  if ((loading && !data) || plansFirst) return <Loading />;
  if (error?.status === 404)
    return (
      <>
        <PageHeader
          title={kind === 'school' ? 'Add your school' : 'Add your institution'}
          intro="It is free."
        />
        <ManageMine className="mb-4" />
        <ProfileForm kind={kind} mode="create" onSaved={reload} />
      </>
    );
  if (error || !data) return <LoadError error={error} retry={reload} />;

  /** The super admin has the school's name, state and "Put online" in the band above. */
  const helping = Boolean(actingId());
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
      {step && (
        <StepDialog
          kind={kind}
          tip={step}
          title={stepName(step)}
          onClose={() => {
            setStep(null);
            sub.setError(null);
            void reload();
          }}
        />
      )}
      {/* ── Welcome band: where the listing stands, and the public page ── */}
      <PageHeader
        title={helping ? 'Summary' : 'Dashboard'}
        welcome={!helping}
        intro={
          helping ? undefined : (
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
          )
        }
        actions={
          live &&
          !helping && (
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
                <h2 className="text-[23px] leading-tight text-ink md:text-[29px]">Put your {noun} online</h2>
                <p className="mt-1.5 text-[15.5px] text-muted tabular-nums">
                  {strength.tips.length
                    ? `${strength.tips.length} ${strength.tips.length === 1 ? 'step' : 'steps'} left`
                    : helping
                      ? 'All done. Put it online.'
                      : 'All done. Send it to us.'}
                </p>
              </div>
              <Rings size={84} rings={[{ value: strength.score / 100, color: '#22a559' }]}>
                <span className="text-[18px] leading-none font-extrabold text-ink tabular-nums">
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
                {strength.tips.map((t) => (
                  <TipTile key={t} tip={t} onOpen={setStep} />
                ))}
              </ul>
            )}

            {!helping && (
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Button
                  onClick={() => void submitListing()}
                  disabled={sub.pending}
                  className="dash-cta gap-2"
                >
                  <Rocket className="size-5" aria-hidden />
                  {sub.pending ? 'Sending…' : 'Send for checking'}
                </Button>
                <span className="text-[14.5px] text-muted">Takes about 2 days</span>
              </div>
            )}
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
            {/* What to do, four numbers, the newest messages. Charts and goals are on "My numbers". */}
            <QuickTiles items={tilesFor(kind, b, data.pipeline.NEW ?? 0)} />
            <div className="space-y-5 pt-2 md:space-y-7">
              <section aria-label="Overview">
                <KpiGrid>
                  <Kpi
                    icon={Eye}
                    label="Views"
                    hint="30 days"
                    value={<RollNumber value={kpis.views30d} />}
                    trend={data.series.map((d) => d.views)}
                    change={{ now: data.week.views, before: data.week.viewsBefore }}
                    href={`${b}/analytics`}
                  />
                  <Kpi
                    icon={Inbox}
                    label="Messages"
                    hint="30 days"
                    value={<RollNumber value={kpis.enquiries30d} />}
                    trend={data.series.map((d) => d.enquiries)}
                    change={{ now: data.week.leads, before: data.week.leadsBefore }}
                    href={`${b}/enquiries`}
                  />
                  <Kpi
                    icon={Heart}
                    label="Saved"
                    hint="All time"
                    value={<RollNumber value={kpis.shortlisted} />}
                    trend={data.series.map((d) => d.shortlists)}
                  />
                  <Kpi
                    icon={Star}
                    label="Rating"
                    hint={`${kpis.reviewCount} ${kpis.reviewCount === 1 ? 'review' : 'reviews'}`}
                    value={kpis.reviewCount ? kpis.rating.toFixed(1) : EMPTY}
                  >
                    <Stars value={kpis.reviewCount ? kpis.rating : 0} />
                  </Kpi>
                </KpiGrid>
              </section>

              {live && strength.tips.length > 0 && (
                <section aria-labelledby="missing-title">
                  <h2 id="missing-title" className="mb-3 text-[20px] leading-tight md:text-[23px]">
                    Parents look for this
                  </h2>
                  <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    {strength.tips.slice(0, 3).map((t) => (
                      <TipTile key={t} tip={t} onOpen={setStep} />
                    ))}
                  </ul>
                </section>
              )}

              {/* Why to pay, with the school's own numbers (owner, 2026-12-30: the first sales). */}
              {kind === 'school' && !helping && listing.planCode === 'FREE' && (
                <UpgradeCard
                  to="STANDARD"
                  title={
                    kpis.views30d >= 5
                      ? `Your page was opened ${kpis.views30d.toLocaleString('en-US')} times in 30 days`
                      : 'Let parents apply and chat'
                  }
                >
                  With Standard they can apply online and chat with you on WhatsApp.
                </UpgradeCard>
              )}

              <section aria-labelledby="latest-title" className="min-w-0">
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
                  <Empty action={{ href: `${b}/profile`, label: 'Finish your page' }}>No messages yet.</Empty>
                ) : (
                  <ul className="grid gap-2.5 lg:grid-cols-2" aria-label="Latest messages">
                    {data.recentEnquiries.slice(0, 4).map((e) => (
                      <li key={e.id}>
                        <div className="dash-person relative">
                          <span className="dash-face" aria-hidden>
                            {initials(e.name) || '?'}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              {/* The whole card opens the conversation; the reply button sits above it. */}
                              <Link
                                href={`${b}/enquiries/${e.id}`}
                                className="text-[16.5px] font-bold text-ink after:absolute after:inset-0 after:rounded-[14px] after:content-['']"
                              >
                                {e.name}
                              </Link>
                              <Badge status={e.status}>{label(e.status)}</Badge>
                            </span>
                            <span className="mt-0.5 line-clamp-2 text-[14.5px] leading-snug text-muted">
                              {e.message}
                            </span>
                          </span>
                          <span className="relative z-10 flex shrink-0 flex-col items-end gap-1.5 text-[13px] text-muted">
                            {ago(e.createdAt)}
                            <WhatsAppReply
                              phone={e.phone}
                              parent={e.name}
                              from={listing.name}
                              enquiryId={e.id}
                              status={e.status}
                              onReplied={reload}
                              size="sm"
                              short
                            />
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </>
  );
}
