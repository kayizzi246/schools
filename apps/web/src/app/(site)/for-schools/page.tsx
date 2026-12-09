import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  GitCompare,
  GraduationCap,
  Inbox,
  MessageSquareText,
  School,
  Smartphone,
  Sparkles,
  UserPlus,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { serverApi } from '@/lib/server-api';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  DashboardMock,
  PhoneInbox,
  PhoneListing,
  PhoneStats,
  Sparkle,
  StatsCard,
  Swoosh,
} from '@/components/for-schools/art';

export const revalidate = 3600;
export const metadata: Metadata = {
  title: 'For schools, colleges and teachers',
  description:
    'List your school or institution for free, get messages from parents and students, and sell learning materials.',
};

interface Plan {
  code: string;
  name: string;
  priceUGX: number;
  features: string[];
}

const FALLBACK: Plan[] = [
  {
    code: 'FREE',
    name: 'Free',
    priceUGX: 0,
    features: ['Verified listing', 'Up to 5 photos', 'Message inbox', 'Basic statistics'],
  },
  {
    code: 'STANDARD',
    name: 'Standard',
    priceUGX: 150_000,
    features: [
      'Everything in Free',
      'Up to 30 photos + video',
      'SMS alert for every message',
      'Full statistics',
    ],
  },
  {
    code: 'FEATURED',
    name: 'Featured',
    priceUGX: 400_000,
    features: [
      'Everything in Standard',
      '“Featured” placement in matching searches',
      'Home page spot in your district',
    ],
  },
];

/** Who can list, shown as a quiet strip under the hero. */
const KINDS: { Icon: LucideIcon; label: string }[] = [
  { Icon: School, label: 'Nursery & Primary' },
  { Icon: Building2, label: 'Secondary' },
  { Icon: GraduationCap, label: 'Universities' },
  { Icon: Users, label: 'Colleges' },
  { Icon: Wrench, label: 'Vocational' },
  { Icon: BookOpen, label: 'Teachers' },
];

const TOOLS: { Icon: LucideIcon; title: string; body: string; href: string }[] = [
  {
    Icon: BadgeCheck,
    title: 'Verified badge',
    body: 'Every live listing is checked by our team, so parents know it is real.',
    href: '#how',
  },
  {
    Icon: GitCompare,
    title: 'Saved and compared',
    body: 'Parents shortlist you and compare fees and facilities side by side.',
    href: '/how-it-works',
  },
  {
    Icon: Smartphone,
    title: 'SMS alerts',
    body: 'On paid plans, get an SMS the moment a parent sends a message.',
    href: '#plans',
  },
  {
    Icon: Sparkles,
    title: 'Featured placement',
    body: 'Shown in searches that match your school, and always labelled “Featured”.',
    href: '#featured',
  },
];

const STEPS: { Icon: LucideIcon; title: string; body: string }[] = [
  {
    Icon: UserPlus,
    title: 'Create a free account',
    body: 'Add your levels, fees, admissions and photos.',
  },
  {
    Icon: ClipboardCheck,
    title: 'We verify it',
    body: 'Usually within 2 working days. Later changes to fees are checked again.',
  },
  {
    Icon: Inbox,
    title: 'Parents message you',
    body: 'Reply from your dashboard or by phone.',
  },
];

const btn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[9px] px-5 text-[14px] font-bold transition-colors';
const more = 'inline-flex min-h-11 items-center gap-1.5 text-[14px] font-bold text-ink hover:text-navy';
const h2 = 'text-[26px] leading-[1.15] font-[900] tracking-[-0.01em] text-ink sm:text-[32px] lg:text-[38px]';

export default async function ForSchools() {
  const plans = (await serverApi<Plan[]>('/plans', { revalidate: 3600 }).catch(() => null)) ?? FALLBACK;
  return (
    // White right down to the footer (covers the layout's bottom padding).
    <div className="-mb-16 overflow-x-clip bg-white pb-16">
      {/* ── Hero: words on the left, dark panel with the inbox on the right ── */}
      <section className="container-page grid items-center gap-10 pt-10 pb-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:pt-14">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-orange-text uppercase">
            For schools, colleges and teachers
          </p>
          <h1 className="mt-3 text-[32px] leading-[1.12] font-[900] tracking-[-0.015em] text-ink sm:text-[44px] lg:text-[52px]">
            Bring <Swoosh>Parents</Swoosh> to Your School Without Hassle
            <Sparkle className="ml-2 inline-block size-7 -translate-y-1 text-orange sm:size-9" />
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted sm:text-[16.5px]">
            List your school, university or college for free. Parents compare your fees, facilities and
            reviews, then send their questions straight to your inbox.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link
              href="/register?type=SCHOOL_ADMIN"
              className={`${btn} bg-orange text-on-orange hover:bg-orange-hover`}
            >
              List my school, free
            </Link>
            <Link href="/register?type=INSTITUTION_ADMIN" className={more}>
              List an institution <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <dl className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
            {[
              ['Free', 'to list', 'your school'],
              ['2 days', 'usual', 'check time'],
            ].map(([value, a, b], i) => (
              <div
                key={value}
                className={cn(
                  'flex items-center gap-2.5',
                  i > 0 && 'sm:border-l sm:border-[#e3e8ee] sm:pl-6',
                )}
              >
                <dt className="text-[30px] leading-none font-[900] tracking-tight text-ink sm:text-[36px]">
                  {value}
                </dt>
                <dd className="text-[12.5px] leading-tight text-muted">
                  {a}
                  <br />
                  {b}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative isolate overflow-hidden rounded-[24px] bg-[#100e0f] py-10 lg:py-14">
          <span
            aria-hidden
            className="absolute inset-0 -z-10"
            style={{
              backgroundImage:
                'radial-gradient(55% 55% at 50% 100%, rgba(243,156,50,.38) 0%, transparent 70%),' +
                'radial-gradient(45% 50% at 0% 0%, rgba(34,163,90,.4) 0%, transparent 70%)',
            }}
          />
          <Sparkle className="absolute top-6 left-[12%] size-7 text-orange" />
          <Sparkle className="absolute right-[10%] bottom-8 size-9 text-orange" />
          <Sparkle className="absolute top-[40%] right-[6%] size-4 text-[#ffc46e] max-sm:hidden" />
          <div className="flex items-center justify-center gap-5 sm:-mx-28">
            <PhoneListing className="shrink-0 scale-95 max-sm:hidden" />
            <PhoneInbox className="shrink-0" />
            <PhoneStats className="shrink-0 scale-95 max-sm:hidden" />
          </div>
        </div>
      </section>

      {/* ── Who can list ── */}
      <section aria-label="Who can list" className="container-page py-6">
        <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 text-[#8a96a3] md:justify-between">
          {KINDS.map(({ Icon, label }) => (
            <li key={label} className="flex items-center gap-2 text-[15px] font-[800] tracking-tight">
              <Icon className="size-6" aria-hidden /> {label}
            </li>
          ))}
        </ul>
      </section>

      {/* ── What you get ── */}
      <section className="container-page py-16 text-center">
        <h2 className={h2}>
          See What <Swoosh>You Get</Swoosh>
        </h2>
        <div className="mt-10 grid gap-5 text-left md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div className="relative overflow-hidden rounded-[18px] bg-[#f4f6f9] p-6 sm:p-7">
            <h3 className="text-[19px] font-[900] text-ink">Parents’ messages in one inbox</h3>
            <p className="mt-2 max-w-[260px] text-[14px] leading-relaxed text-muted">
              Name, phone and question, sent straight to you from your listing.
            </p>
            <Link href="#how" className={`${more} mt-4`}>
              How it works <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Sparkle className="absolute right-6 bottom-6 size-20 text-orange sm:size-24" />
          </div>
          <div className="relative grid items-center gap-5 overflow-hidden rounded-[18px] bg-[#f4f6f9] p-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:p-7">
            <div>
              <h3 className="text-[19px] font-[900] text-ink">Statistics on your dashboard</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                See how many parents view, save and message your listing, and what to improve.
              </p>
              <Link href="#plans" className={`${more} mt-4`}>
                See plans <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <StatsCard dark className="rotate-[-3deg] shadow-[0_20px_40px_-20px_rgba(0,0,0,.6)]" />
          </div>
        </div>
      </section>

      {/* ── Tools: orange block on the left edge, four tools on the right ── */}
      <section className="grid items-center gap-10 py-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div className="rounded-r-[24px] bg-orange px-[max(1rem,calc((100vw-1390px)/2+2rem))] py-12 text-on-orange max-lg:mr-4 sm:py-16 lg:pr-12">
          <h2 className="text-[28px] leading-[1.15] font-[900] tracking-[-0.01em] sm:text-[36px]">
            Your Listing Comes With Useful Tools
          </h2>
          <p className="mt-4 max-w-md text-[14.5px] leading-relaxed font-medium">
            One page with your fees per term, levels, boarding, admissions, photos, location and reviews, and
            the tools to turn visits into new pupils.
          </p>
        </div>
        <ul className="container-page grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:mx-0 lg:max-w-[640px]">
          {TOOLS.map(({ Icon, title, body, href }) => (
            <li key={title}>
              <span className="grid size-10 place-items-center rounded-[10px] bg-[#100e0f] text-orange">
                <Icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-3 text-[17px] font-[900] text-ink">{title}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{body}</p>
              <Link href={href} className={`${more} mt-1`}>
                Learn more <ArrowRight className="size-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Dashboard ── */}
      <section className="relative isolate mt-16 overflow-hidden bg-[#f4f6f9] py-16 sm:py-20">
        <Sparkle className="absolute top-14 left-[8%] size-10 text-orange max-sm:hidden" />
        <Sparkle className="absolute top-28 right-[10%] size-7 text-orange max-sm:hidden" />
        <div className="container-page text-center">
          <h2 className={h2}>
            One Dashboard, <Swoosh>Every Tool</Swoosh>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-muted">
            Edit your listing, answer parents, read reviews and change your plan, from a phone or a computer.
          </p>
          <div className="mx-auto mt-10 max-w-5xl text-left">
            <DashboardMock />
          </div>
        </div>
      </section>

      {/* ── How to get listed: steps on the left, a listing on an orange block on the right ── */}
      <section id="how" className="scroll-mt-24 py-16 sm:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="container-page lg:mr-0 lg:max-w-[640px]">
            <h2 className={h2}>
              Getting Listed Is <Swoosh>Easy</Swoosh>
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
              Three steps, and parents can find you in search.
            </p>
            <ol className="mt-8 grid gap-3 sm:grid-cols-3">
              {STEPS.map(({ Icon, title, body }, i) => (
                <li
                  key={title}
                  className={cn(
                    'rounded-[16px] p-4',
                    i === 0 ? 'bg-orange text-on-orange' : 'bg-[#f4f6f9] text-ink',
                  )}
                >
                  <span className="flex items-center justify-between">
                    <Icon className="size-5" aria-hidden />
                    <span className={cn('text-[12px] font-[900]', i === 0 ? '' : 'text-muted')}>
                      0{i + 1}
                    </span>
                  </span>
                  <h3 className="mt-3 text-[15px] font-[900]">{title}</h3>
                  <p
                    className={cn('mt-1 text-[13px] leading-relaxed', i === 0 ? 'font-medium' : 'text-muted')}
                  >
                    {body}
                  </p>
                </li>
              ))}
            </ol>
            <Link
              href="/register?type=SCHOOL_ADMIN"
              className={`${btn} mt-8 bg-navy text-white hover:bg-navy-deep`}
            >
              Start now <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div className="relative isolate flex justify-center py-6 lg:justify-start">
            <span
              aria-hidden
              className="absolute inset-y-0 right-0 left-[22%] -z-10 rounded-l-[28px] bg-orange lg:left-[30%]"
            />
            <Sparkle className="absolute top-4 right-[8%] size-12 text-[#100e0f]/15" />
            <Sparkle className="absolute right-[18%] bottom-6 size-8 text-[#100e0f]/15" />
            <PhoneInbox className="relative -mr-14 translate-y-6 scale-90 max-sm:hidden lg:ml-[8%]" />
            <PhoneListing className="relative" />
          </div>
        </div>
      </section>

      {/* ── Featured: chart drawing on the left, words on the right ── */}
      <section
        id="featured"
        className="container-page grid scroll-mt-24 items-center gap-12 py-16 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      >
        <div aria-hidden className="relative mx-auto w-full max-w-[520px] pt-12 pl-6 sm:pl-14">
          <StatsCard tall className="shadow-[0_30px_70px_-30px_rgba(16,14,15,.4)]" />
          <div className="absolute top-0 left-[30%] flex gap-2">
            {[
              [BadgeCheck, 'Verified'],
              [Sparkles, 'Featured'],
            ].map(([Icon, label]) => {
              const I = Icon as LucideIcon;
              return (
                <span
                  key={label as string}
                  className="flex flex-col items-center gap-1 rounded-[12px] bg-white px-3 py-2 text-[10px] font-bold text-ink shadow-[0_12px_30px_-14px_rgba(0,0,0,.45)]"
                >
                  <span className="grid size-8 place-items-center rounded-[9px] bg-[#100e0f] text-orange">
                    <I className="size-4" />
                  </span>
                  {label as string}
                </span>
              );
            })}
          </div>
          <div className="absolute bottom-10 left-0 w-[150px] rounded-[12px] bg-[#100e0f] p-3 text-white shadow-[0_16px_40px_-16px_rgba(0,0,0,.6)] sm:w-[170px]">
            <span className="rounded-full bg-[#fdf0df] px-2 py-0.5 text-[9px] font-bold text-[#8a4b00]">
              Featured
            </span>
            <p className="mt-2 text-[11px] font-[800]">Your School Name</p>
            <p className="text-[9px] text-white/85">Shown when it matches the search</p>
          </div>
        </div>
        <div>
          <h2 className={h2}>
            Be Seen <Swoosh>First</Swoosh> by the Right Parents
          </h2>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
            With the Featured plan your school shows at the top of searches that match it: the right level,
            district and fees. At most three per page, never in searches you don&apos;t match, and always
            labelled &ldquo;Featured&rdquo; so parents can trust what they see.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="#plans" className={`${btn} bg-orange text-on-orange hover:bg-orange-hover`}>
              See plans
            </Link>
            <Link href="/how-it-works" className={more}>
              Learn more <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Plans ── */}
      <section id="plans" className="container-page scroll-mt-24 py-12">
        <div className="text-center">
          <h2 className={h2}>
            Start Free, <Swoosh>Grow</Swoosh> When You Want
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-[14.5px] leading-relaxed text-muted">
            Prices per term in UGX. Pay with Mobile Money or card. Featured placement only shows when you
            match the parent&apos;s filters, and is always labelled.
          </p>
        </div>
        <div className="mx-auto mt-10 grid max-w-5xl gap-4 md:grid-cols-3">
          {plans.slice(0, 3).map((p) => {
            const top = p.code === 'STANDARD';
            return (
              <div
                key={p.code}
                className={cn(
                  'relative flex flex-col rounded-[18px] p-6',
                  top ? 'bg-[#100e0f] text-white' : 'bg-[#f4f6f9] text-ink',
                )}
              >
                {top && (
                  <span className="absolute top-5 right-5 rounded-full bg-orange px-2.5 py-0.5 text-[11px] font-bold text-on-orange uppercase">
                    Recommended
                  </span>
                )}
                <h3 className={cn('text-[18px] font-[900]', top && 'text-white')}>{p.name}</h3>
                <p
                  className={cn(
                    'mt-3 text-[30px] font-[900] tabular-nums',
                    top ? 'text-[#ffc46e]' : 'text-navy',
                  )}
                >
                  {p.priceUGX ? ugx(p.priceUGX) : 'Free'}
                  <span className={cn('text-[14px] font-medium', top ? 'text-white/85' : 'text-muted')}>
                    {p.priceUGX ? ' / term' : ''}
                  </span>
                </p>
                <ul className="mt-4 flex-1 space-y-2 text-[14px]">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <CheckCircle2
                        className={cn('mt-0.5 size-4 shrink-0', top ? 'text-orange' : 'text-ok')}
                        aria-hidden
                      />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/register?type=SCHOOL_ADMIN"
                  className={cn(
                    btn,
                    'mt-6',
                    top
                      ? 'bg-orange text-on-orange hover:bg-orange-hover'
                      : 'bg-white text-navy ring-1 ring-[#e3e8ee] hover:bg-white/70',
                  )}
                >
                  {p.priceUGX ? `Choose ${p.name}` : 'Start free'}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Teachers and publishers ── */}
      <section className="container-page grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-orange-text uppercase">
            Teachers and publishers
          </p>
          <h2 className={cn(h2, 'mt-2')}>
            Sell Your <Swoosh>Notes</Swoosh> and Lessons
          </h2>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
            Notes, past papers, revision guides and video lessons. Set your own price or share for free. You
            keep the sale price minus our commission and the payment fee, and ask for a payout to Mobile Money
            any time.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link
              href="/register?type=PROVIDER"
              className={`${btn} bg-orange text-on-orange hover:bg-orange-hover`}
            >
              Start selling
            </Link>
            <Link href="/materials" className={more}>
              See the library <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
        <div
          aria-hidden
          className="relative mx-auto grid aspect-square w-full max-w-[380px] place-items-center"
        >
          <span className="absolute inset-[8%] rotate-12 rounded-[38%_62%_55%_45%/45%_40%_60%_55%] bg-orange" />
          <Sparkle className="absolute top-[4%] left-[10%] size-9 text-orange" />
          <Sparkle className="absolute right-[2%] bottom-[14%] size-11 text-orange" />
          <Sparkle className="absolute top-[30%] right-[4%] size-5 text-navy" />
          <div className="relative grid gap-3">
            {[
              [BookOpen, 'Revision notes', 'S4 Biology'],
              [ClipboardCheck, 'Past papers', 'PLE, UCE, UACE'],
              [MessageSquareText, 'Video lessons', 'Any level'],
            ].map(([Icon, t, s], i) => {
              const I = Icon as LucideIcon;
              return (
                <div
                  key={t as string}
                  className={cn(
                    'flex w-[230px] items-center gap-3 rounded-[14px] bg-white p-3 shadow-[0_16px_40px_-20px_rgba(0,0,0,.5)]',
                    i === 1 && 'translate-x-6',
                  )}
                >
                  <span className="grid size-10 place-items-center rounded-[10px] bg-[#100e0f] text-orange">
                    <I className="size-5" />
                  </span>
                  <span>
                    <span className="block text-[13px] font-[900] text-ink">{t as string}</span>
                    <span className="text-[11.5px] text-muted">{s as string}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Closing call ── */}
      <section className="container-page pb-6">
        <div className="relative isolate overflow-hidden rounded-[24px] bg-[#f4f6f9] px-6 py-14 text-center sm:px-12">
          <Sparkle className="absolute top-8 left-[7%] size-9 text-orange max-sm:hidden" />
          <Sparkle className="absolute right-[8%] bottom-10 size-10 text-orange max-sm:hidden" />
          <h2 className={h2}>
            Put Your School in <Swoosh>Front</Swoosh> of Parents
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
            Listing is free. Our team checks it, usually within 2 working days, and parents can start
            messaging you.
          </p>
          <form
            action="/register"
            className="mx-auto mt-7 flex max-w-md flex-col gap-2 rounded-[12px] bg-white p-1.5 ring-1 ring-[#e3e8ee] sm:flex-row"
          >
            <input type="hidden" name="type" value="SCHOOL_ADMIN" />
            <label htmlFor="cta-phone" className="sr-only">
              Your phone number
            </label>
            <input
              id="cta-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={16}
              placeholder="Your phone number"
              className="min-h-11 min-w-0 flex-1 rounded-[9px] px-3 text-[16px] text-ink outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-orange sm:text-[14px]"
            />
            <button type="submit" className={`${btn} bg-orange text-on-orange hover:bg-orange-hover`}>
              List for free
            </button>
          </form>
          <Link
            href="/register?type=INSTITUTION_ADMIN"
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-bold text-navy hover:underline"
          >
            Listing a university or college? <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  );
}
