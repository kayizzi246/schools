import type { Metadata } from 'next';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import Link from 'next/link';
import { GlowBand } from '@/components/layout/glow-band';
import { NewYearCountdown, StepArt } from '@/components/for-schools/motion';
import { Fireworks, GoldYear, SchoolBus, type Burst } from '@/components/home/new-year';
import { SectionReveal } from '@/components/motion/section-reveal';
import { PriceCard, priceButton, schoolPlanCopy } from '@/components/plans/price-card';
import { serverApi } from '@/lib/server-api';

export const revalidate = 3600;
export const metadata: Metadata = {
  title: 'For schools, universities and colleges',
  description: 'List your school or institution for free and get messages from parents and students.',
  alternates: { canonical: '/for-schools' },
};

interface Plan {
  code: ListingPlanCode;
  name: string;
  priceUGX: number;
  periodDays?: number;
}

/** Used when the API is down: the owner's subscription model (2026-12-14). Live prices come from /plans. */
const FALLBACK: Plan[] = [
  { code: 'FREE', name: PLAN_NAMES.FREE, priceUGX: 0 },
  { code: 'STANDARD', name: PLAN_NAMES.STANDARD, priceUGX: 50_000 },
  { code: 'FEATURED', name: PLAN_NAMES.FEATURED, priceUGX: 100_000 },
];

const STEPS = [
  { title: 'Create a free account', body: 'Add your fees, levels, photos and contacts.' },
  { title: 'We check it', body: 'Usually within 2 working days. Then you are live in search.' },
  { title: 'Parents message you', body: 'Reply from your phone or computer.' },
];

/** Kept to the sides, away from the words. */
const BURSTS: Burst[] = [
  [9, 22, 110, '#ffd27a', 0],
  [20, 62, 80, '#7ee2a8', 1.4, true],
  [28, 26, 70, '#ff9d5c', 2.5, true],
  [73, 28, 76, '#7ee2a8', 0.7, true],
  [82, 60, 90, '#ffd27a', 2, true],
  [91, 24, 120, '#ff9d5c', 1.1],
];

const h2 =
  'text-center text-[25px] leading-tight font-[900] tracking-[-0.02em] text-[#111111] sm:text-[31px]';

/**
 * Kept very simple (owner, 2026-12-19): one message, three steps, the prices. The same day the owner asked for
 * "2027" animations: fireworks, a gold year, a school bus and small moving drawings on the steps.
 */
export default async function ForSchools() {
  const plans = (await serverApi<Plan[]>('/plans', { revalidate: 3600 }).catch(() => null)) ?? FALLBACK;
  return (
    // White right down to the footer (covers the layout's bottom padding).
    <div className="-mb-10 bg-white pb-10">
      <GlowBand className="on-green relative isolate overflow-hidden">
        <Fireworks bursts={BURSTS} />
        <section className="container-page pt-7 pb-28 text-center sm:pt-10 sm:pb-32">
          <GoldYear className="text-[72px] sm:text-[96px] lg:text-[120px]" />
          <h1 className="mt-3 text-[32px] leading-[1.06] font-[900] tracking-[-0.02em] text-balance text-white sm:text-[42px] lg:text-[50px]">
            List my school for free
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-[16px] leading-relaxed text-white/85 sm:text-[17.5px]">
            Parents find you, see your fees and send you their questions.
          </p>
          <Link
            href="/register?type=SCHOOL_ADMIN"
            className="mt-5 inline-flex min-h-12 items-center justify-center rounded-[9px] cta-shine bg-orange px-5 text-[16px] font-bold text-on-orange transition-colors hover:bg-orange-hover"
          >
            List my school
          </Link>
          <NewYearCountdown />
          <p className="mt-1 text-[15px] text-white/85">
            University or college?{' '}
            <Link
              href="/register?type=INSTITUTION_ADMIN"
              className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4 hover:text-[#ffc46e]"
            >
              List it here
            </Link>
          </p>
        </section>
        <SchoolBus />
      </GlowBand>

      <SectionReveal>
        <section id="how" className="container-page scroll-mt-24 pt-8 sm:pt-10">
          <h2 className={h2}>How it works</h2>
          <ol className="mx-auto mt-6 grid max-w-4xl gap-5 md:grid-cols-3 md:gap-6">
            {STEPS.map(({ title, body }, i) => (
              <li key={title} className="flex gap-3 md:flex-col md:items-center md:gap-3 md:text-center">
                <StepArt step={i} />
                <div>
                  <h3 className="text-[18px] font-bold text-ink">
                    {i + 1}. {title}
                  </h3>
                  <p className="mt-1 text-[15.5px] leading-relaxed text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </SectionReveal>

      <SectionReveal>
        <section id="plans" className="container-page scroll-mt-24 pt-10 sm:pt-14">
          <h2 className={h2}>Prices</h2>
          <p className="mt-3 text-center text-[16px] leading-relaxed text-muted">
            Start free. Pay per term with Mobile Money or card.
          </p>
          <div className="mx-auto mt-6 grid max-w-5xl gap-3 lg:grid-cols-3">
            {plans.slice(0, 3).map((p) => {
              const main = p.code === 'STANDARD';
              return (
                <PriceCard
                  key={p.code}
                  id={p.code}
                  name={p.name}
                  {...schoolPlanCopy(p.code)}
                  priceUGX={p.priceUGX}
                  periodDays={p.periodDays}
                  main={main}
                  badge={main ? 'Recommended' : undefined}
                  action={
                    <Link href="/register?type=SCHOOL_ADMIN" className={priceButton(main)}>
                      {p.priceUGX ? `Choose ${p.name}` : 'Start free'}
                    </Link>
                  }
                />
              );
            })}
          </div>
        </section>
      </SectionReveal>
    </div>
  );
}
