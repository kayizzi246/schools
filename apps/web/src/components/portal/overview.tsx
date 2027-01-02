'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Award,
  BadgeCheck,
  BadgePlus,
  BookOpen,
  Building2,
  CalendarDays,
  CaseUpper,
  ChartColumn,
  Check,
  ChevronRight,
  Church,
  ClipboardList,
  Crown,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Gift,
  Globe,
  GraduationCap,
  HandCoins,
  Hash,
  Heart,
  Image,
  ImagePlus,
  Inbox,
  Landmark,
  Library,
  Mail,
  MapPin,
  MapPinned,
  MessageCircle,
  Newspaper,
  NotebookText,
  Phone,
  PhoneCall,
  PlayCircle,
  Plus,
  Rocket,
  School,
  Shapes,
  Signpost,
  Star,
  Tags,
  Trophy,
  Users,
  Volleyball,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { schoolPlan, type FieldKey, type ListingField, type ListingPlanCode } from '@edu/shared';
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
import { cn } from '@/lib/utils';
import { ListingStatus } from './listing-status';
import { HomeAlerts } from './sales';
import { ManageMine } from '@/components/access/manage-mine';
import { ProfileForm } from './profile-form';
import { LOCK, StepDialog } from './step-dialog';
import { UpgradeCard } from './plan-lock';
import { base, type Kind, type Overview } from './types';

/** Every step: its name and icon. The forms behind them are in step-dialog.tsx. */
const STEP: Record<FieldKey, [name: string, icon: LucideIcon]> = {
  logo: ['Logo', BadgePlus],
  photos: ['Photos', Image],
  phone: ['Phone', Phone],
  email: ['Email', Mail],
  website: ['Website', Globe],
  map: ['Location', MapPin],
  fees: ['Fees', Wallet],
  address: ['Address', Signpost],
  faith: ['Faith', Church],
  ownership: ['Ownership', Landmark],
  admissions: ['Admissions', ClipboardList],
  about: ['Description', FileText],
  founded: ['Year founded', CalendarDays],
  programmes: ['3 programmes', GraduationCap],
  facilities: ['Facilities', Building2],
  activities: ['Activities & games', Volleyball],
  staff: ['Staff', Users],
  morePhones: ['More phones', PhoneCall],
  bursaries: ['Bursaries', HandCoins],
  offers: ['Bursary offers', Gift],
  unebCentre: ['UNEB number', Hash],
  unebRanking: ['UNEB ranking', Trophy],
  subjects: ['Subjects', BookOpen],
  results: ['UNEB results', ChartColumn],
  whatsapp: ['WhatsApp', MessageCircle],
  video: ['Video', PlayCircle],
  flier: ['Flier', Newspaper],
  name: ['Name', School],
  type: ['Type', Shapes],
  category: ['Category', Tags],
  curriculum: ['Curriculum', NotebookText],
  district: ['District', MapPinned],
  country: ['Country', Flag],
  shortName: ['Short name', CaseUpper],
  awards: ['Awards', Award],
  units: ['Academic units', Library],
  students: ['Students', Users],
  accreditation: ['Accreditation', BadgeCheck],
  campuses: ['Campuses', MapPinned],
};

type Step = ListingField & { locked: boolean };
/** What is missing first, then what a higher plan adds, then what is filled in already. */
const stepsOf = (kind: Kind, plan: string, fields: ListingField[]): Step[] => {
  const all = fields.map((f) => {
    const lock = LOCK[f.key];
    const locked = Boolean(lock && kind === 'school' && !schoolPlan(plan as ListingPlanCode)[lock.feature]);
    return { ...f, locked };
  });
  const rank = (s: Step) => (s.locked ? 1 : s.done ? 2 : 0);
  return all.sort((a, b) => rank(a) - rank(b));
};

/** One thing on the page: opens a pop-up to fill it in or change it (owner, 2027-01-02; before: another page). */
function StepTile({ step, onOpen }: { step: Step; onOpen: (s: Step) => void }) {
  const [name, Icon] = STEP[step.key];
  const done = step.done && !step.locked;
  const End = step.locked ? Crown : done ? Check : Plus;
  return (
    <li>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${name}${done ? ', done' : step.locked ? ', in a higher plan' : ''}`}
        onClick={() => onOpen(step)}
        className={cn(
          // Phones: the mark in the corner, and the name on a line of its own.
          'step-tile group w-full cursor-pointer text-left max-sm:flex-wrap max-sm:content-center max-sm:justify-between',
          done && 'is-done',
        )}
      >
        <span
          className="dash-tint grid size-11 shrink-0 place-items-center rounded-[12px] max-sm:size-9"
          aria-hidden
        >
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1 text-[16px] leading-tight font-bold text-ink max-sm:order-last max-sm:basis-full">
          {name}
        </span>
        <End
          className={cn(
            'size-5 shrink-0',
            done ? 'text-ok' : 'text-orange-text',
            !done &&
              !step.locked &&
              'transition-transform group-hover:rotate-90 motion-reduce:transition-none',
          )}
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
  const [step, setStep] = useState<Step | null>(null);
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
  // What the super admin adds is free, whatever the plan.
  const steps = stepsOf(kind, helping ? 'FEATURED' : listing.planCode, strength.fields);
  const mine = steps.filter((s) => !s.locked);
  const left = mine.filter((s) => !s.done).length;
  const filled = mine.length ? 1 - left / mine.length : 0;
  const wanted = steps.filter((s) => s.main && !s.done).slice(0, 3);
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
          field={step.key}
          locked={step.locked}
          title={STEP[step.key][0]}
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
                  {left
                    ? `${mine.length - left} of ${mine.length} filled in`
                    : helping
                      ? 'All done. Put it online.'
                      : 'All done. Send it to us.'}
                </p>
              </div>
              <Rings size={84} rings={[{ value: filled, color: '#22a559' }]}>
                <span className="text-[18px] leading-none font-extrabold text-ink tabular-nums">
                  <RollNumber value={Math.round(filled * 100)} />%
                </span>
              </Rings>
            </div>

            {listing.status === 'REJECTED' && listing.rejectionReason && (
              <p className="mt-4 rounded-[10px] bg-bad-bg px-3 py-2 text-[15px] text-bad">
                {listing.rejectionReason}
              </p>
            )}
            <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-label="Your page">
              {steps.map((s) => (
                <StepTile key={s.key} step={s} onOpen={setStep} />
              ))}
            </ul>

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
                <span className="text-[14.5px] text-muted">
                  You can add the rest later. Checking takes about 2 days.
                </span>
              </div>
            )}
            <FormAlert>{sub.error}</FormAlert>
          </Panel>
        </div>
      )}

      <div className="space-y-4 md:space-y-3.5">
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
            <div className="space-y-3.5 pt-2 md:space-y-3.5">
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

              {live && wanted.length > 0 && (
                <section aria-labelledby="missing-title">
                  <h2 id="missing-title" className="mb-3 text-[20px] leading-tight md:text-[23px]">
                    Parents look for this
                  </h2>
                  <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    {wanted.map((s) => (
                      <StepTile key={s.key} step={s} onOpen={setStep} />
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
