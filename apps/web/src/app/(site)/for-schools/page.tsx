import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Inbox,
  School,
  Sparkles,
  UserPlus,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { serverApi } from '@/lib/server-api';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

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

/** Plain facts from our rules, shown as tiles (no made-up numbers). */
const FACTS: { value: string; label: string }[] = [
  { value: 'Free', label: 'to list your school' },
  { value: '2 days', label: 'usual verification time' },
  { value: 'Labelled', label: '“Featured” is always marked' },
  { value: 'MoMo', label: 'Mobile Money or card' },
];

const ORBIT: { Icon: LucideIcon; label: string; pos: string }[] = [
  { Icon: School, label: 'Nursery & primary', pos: 'top-[6%] left-[14%]' },
  { Icon: Building2, label: 'Secondary', pos: 'top-[4%] right-[16%]' },
  { Icon: GraduationCap, label: 'Universities', pos: 'top-[44%] right-[2%]' },
  { Icon: Wrench, label: 'Vocational', pos: 'bottom-[6%] right-[18%]' },
  { Icon: BookOpen, label: 'Teachers', pos: 'bottom-[4%] left-[16%]' },
  { Icon: Users, label: 'Colleges', pos: 'top-[46%] left-[2%]' },
];

const BENEFITS: { Icon: LucideIcon; title: string; body: string }[] = [
  {
    Icon: Inbox,
    title: 'Parents’ messages in your inbox',
    body: 'Parents and students send their name, phone and question straight to you.',
  },
  {
    Icon: BadgeCheck,
    title: 'A verified badge',
    body: 'Every live listing is checked by our team, so parents know it is real.',
  },
  {
    Icon: BarChart3,
    title: 'See what works',
    body: 'Views, saves and messages for your listing, from your dashboard.',
  },
  {
    Icon: Sparkles,
    title: 'Grow when you want',
    body: 'Paid plans add photos, SMS alerts and labelled Featured placement.',
  },
];

const STEPS: { Icon: LucideIcon; title: string; body: string }[] = [
  {
    Icon: UserPlus,
    title: 'Create a free account',
    body: 'Add your details, levels, fees, admissions and photos.',
  },
  {
    Icon: ClipboardCheck,
    title: 'We verify your listing',
    body: 'Usually within 2 working days. Later changes to fees or documents are checked again.',
  },
  {
    Icon: Inbox,
    title: 'Parents find you',
    body: 'They compare and send you messages. Reply from your dashboard or by phone.',
  },
];

const btn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-[14px] font-bold transition-colors';

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-bold tracking-[0.16em] text-orange-text uppercase">{children}</p>;
}

export default async function ForSchools() {
  const plans = (await serverApi<Plan[]>('/plans', { revalidate: 3600 }).catch(() => null)) ?? FALLBACK;
  return (
    // White right down to the footer (covers the layout's bottom padding).
    <div className="-mb-16 bg-white pb-16">
      {/* ── Hero, soft light from both sides ── */}
      <section className="relative isolate overflow-hidden">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-24 -left-24 -z-10 size-[420px] rounded-full bg-orange/20 blur-3xl"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 -z-10 size-[420px] rounded-full bg-navy/15 blur-3xl"
        />
        <div className="container-page py-16 text-center md:py-20">
          <Eyebrow>For schools, colleges and teachers</Eyebrow>
          <h1 className="mx-auto mt-3 max-w-3xl text-[34px] leading-[1.1] font-black tracking-tight text-ink md:text-[48px]">
            Reach parents and students looking for you
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-muted md:text-[17px]">
            List your school, university or college for free. Parents compare fees, facilities and reviews,
            then message you straight in your inbox.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Link
              href="/register?type=SCHOOL_ADMIN"
              className={`${btn} bg-orange text-on-orange hover:bg-orange-hover`}
            >
              List my school <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/register?type=INSTITUTION_ADMIN"
              className={`${btn} border border-line text-navy hover:bg-page`}
            >
              List my institution
            </Link>
            <Link
              href="/register?type=PROVIDER"
              className={`${btn} border border-line text-navy hover:bg-page`}
            >
              Sell materials
            </Link>
          </div>
        </div>
      </section>

      <div className="container-page">
        {/* ── What is a listing ── */}
        <section className="grid items-center gap-10 border-t border-line py-14 md:grid-cols-2">
          <div>
            <h2 className="text-[26px] leading-tight font-extrabold tracking-tight text-ink md:text-[30px]">
              What is a listing?
            </h2>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
              Your school&apos;s page on Education Listing: fees per term, levels, boarding, admissions,
              photos, location and reviews. It shows in search once our team has checked it, and parents can
              save, compare and contact you from it.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="grid size-24 shrink-0 place-items-center rounded-[22px] bg-[linear-gradient(135deg,#14532d,#1f6b43)] text-orange max-sm:hidden">
              <School className="size-11" aria-hidden />
            </span>
            <ul className="grid flex-1 grid-cols-2 gap-2">
              {FACTS.map((f) => (
                <li key={f.label} className="rounded-[12px] border border-line bg-page/60 px-3 py-2.5">
                  <p className="text-[18px] font-black text-navy">{f.value}</p>
                  <p className="text-[12.5px] text-muted">{f.label}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Who it is for ── */}
        <section className="grid items-center gap-10 border-t border-line py-14 md:grid-cols-2">
          <div aria-hidden className="relative mx-auto aspect-square w-full max-w-[340px]">
            <span className="absolute inset-[18%] rounded-full border border-dashed border-orange/40" />
            <span className="absolute inset-[4%] rounded-full border border-dashed border-line" />
            <span className="absolute top-1/2 left-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[linear-gradient(135deg,#14532d,#1f6b43)] text-orange">
              <GraduationCap className="size-9" />
            </span>
            {ORBIT.map(({ Icon, label, pos }) => (
              <span key={label} className={cn('absolute flex flex-col items-center gap-1', pos)}>
                <span className="grid size-12 place-items-center rounded-full border border-line bg-white text-navy">
                  <Icon className="size-5" />
                </span>
                <span className="text-[11px] font-semibold text-muted">{label}</span>
              </span>
            ))}
          </div>
          <div>
            <h2 className="text-[26px] leading-tight font-extrabold tracking-tight text-ink md:text-[30px]">
              Who is it for?
            </h2>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
              Nursery, primary and secondary schools (O-Level and A-Level), universities, colleges and
              technical or vocational institutes across Uganda, plus teachers and publishers who make notes,
              past papers and video lessons.
            </p>
          </div>
        </section>

        {/* ── Benefits ── */}
        <section className="border-t border-line py-14 text-center">
          <Eyebrow>What you get</Eyebrow>
          <h2 className="mt-2 text-[26px] leading-tight font-extrabold tracking-tight text-ink md:text-[30px]">
            Benefits for you and your parents
          </h2>
          <ul className="mt-8 grid gap-6 text-left sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map(({ Icon, title, body }) => (
              <li key={title}>
                <span className="grid size-10 place-items-center rounded-[10px] bg-orange/15 text-orange-text">
                  <Icon className="size-5" aria-hidden />
                </span>
                <p className="mt-3 text-[15px] font-bold text-ink">{title}</p>
                <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ── Plans ── */}
        <section className="border-t border-line py-14">
          <div className="text-center">
            <Eyebrow>Plans</Eyebrow>
            <h2 className="mt-2 text-[26px] leading-tight font-extrabold tracking-tight text-ink md:text-[30px]">
              Start free, grow when you want
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-[14px] text-muted">
              Prices per term in UGX. Pay with Mobile Money or card. Featured placement only shows when you
              match the parent&apos;s filters, and is always labelled.
            </p>
          </div>
          <div className="mx-auto mt-8 grid max-w-5xl gap-4 md:grid-cols-3">
            {plans.slice(0, 3).map((p) => {
              const top = p.code === 'STANDARD';
              return (
                <div
                  key={p.code}
                  className={cn(
                    'relative rounded-[16px] border bg-white p-6',
                    top ? 'border-2 border-orange' : 'border-line',
                  )}
                >
                  {top && (
                    <span className="absolute -top-3 left-6 rounded-full bg-orange px-2.5 py-0.5 text-[11px] font-bold text-on-orange uppercase">
                      Recommended
                    </span>
                  )}
                  <h3 className="text-[18px] font-extrabold text-ink">{p.name}</h3>
                  <p className="mt-2 text-[28px] font-black text-navy">
                    {p.priceUGX ? ugx(p.priceUGX) : 'Free'}
                    <span className="text-[14px] font-medium text-muted">{p.priceUGX ? ' / term' : ''}</span>
                  </p>
                  <ul className="mt-4 space-y-2 text-[14px]">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Getting listed is easy ── */}
        <section className="border-t border-line py-14 text-center">
          <h2 className="text-[26px] leading-tight font-extrabold tracking-tight text-ink md:text-[30px]">
            Getting listed is easy
          </h2>
          <p className="mt-2 text-[14px] text-muted">How do I list my school?</p>
          <ol className="mx-auto mt-8 grid max-w-5xl gap-8 md:grid-cols-3">
            {STEPS.map(({ Icon, title, body }) => (
              <li key={title} className="flex flex-col items-center">
                <span className="grid size-12 place-items-center rounded-[14px] bg-[linear-gradient(135deg,#14532d,#1f6b43)] text-orange">
                  <Icon className="size-6" aria-hidden />
                </span>
                <p className="mt-3 text-[15px] font-bold text-ink">{title}</p>
                <p className="mt-1 max-w-xs text-[13.5px] leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>
          <Link
            href="/register?type=SCHOOL_ADMIN"
            className={`${btn} mt-8 bg-navy text-white hover:bg-navy-deep`}
          >
            List my school, free <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>

        {/* ── Teachers and publishers ── */}
        <section className="relative isolate overflow-hidden rounded-[18px] border border-line px-6 py-10 md:px-10">
          <span
            aria-hidden
            className="pointer-events-none absolute -right-20 -bottom-20 -z-10 size-72 rounded-full bg-orange/20 blur-3xl"
          />
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-2xl">
              <Eyebrow>Teachers and publishers</Eyebrow>
              <h2 className="mt-2 text-[22px] font-extrabold tracking-tight text-ink md:text-[26px]">
                Sell your notes, past papers and lessons
              </h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-muted">
                Set your own price or share for free. You keep the sale price minus our commission and the
                payment fee; request a payout to Mobile Money any time.
              </p>
            </div>
            <Link href="/register?type=PROVIDER" className={`${btn} bg-navy text-white hover:bg-navy-deep`}>
              Start selling <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
