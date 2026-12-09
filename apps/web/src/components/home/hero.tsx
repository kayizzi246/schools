import Link from 'next/link';
import { ArrowRight, BadgeCheck, CirclePlay, GraduationCap, School, Star } from 'lucide-react';
import type { SchoolResult } from '@edu/shared';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { HomeData } from './types';

/**
 * Home hero after the owner's reference: soft off-white with grain, a big two-line headline with one highlighted
 * phrase, two buttons and a note, and floating cards around it. Every number on the cards is real (counts from
 * /home, top-rated schools from /search/top); cards without data are left out.
 */
export function Hero({ counts, top }: { counts?: HomeData['counts']; top: SchoolResult[] }) {
  const fees = top.filter((s) => s.feesFrom).slice(0, 6);
  return (
    <section className="hero-paper relative isolate overflow-hidden">
      <Decor />
      <div className="container-page relative pt-14 pb-10 md:pt-24 xl:pb-0">
        <div className="mx-auto max-w-4xl text-center">
          <h1 className="text-[34px] leading-[1.25] font-extrabold tracking-[-0.02em] text-[#0f2418] sm:text-[46px] md:text-[56px] md:leading-[1.3]">
            Find the{' '}
            <span className="rounded-[14px] bg-[#e3f3e6] px-2.5 text-navy md:px-3">Right School</span> For
            <br className="max-sm:hidden" /> Your Child In Uganda
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-[1.75] text-[#5d6472] md:text-[18px]">
            Compare fees, reviews and results of verified schools, universities and colleges, and message them
            for free.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-8">
            <Link
              href="/schools"
              className="inline-flex min-h-[58px] w-full items-center justify-center rounded-[10px] bg-[linear-gradient(180deg,#2a7a4f_0%,#14532d_100%)] px-8 text-[17px] font-bold text-white transition-transform hover:-translate-y-0.5 active:scale-[.98] sm:w-auto"
            >
              Find a School
            </Link>
            <Link
              href="/how-it-works"
              className="inline-flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-[10px] border-2 border-orange bg-white/60 px-7 text-[17px] font-bold text-orange-text transition-colors hover:bg-[#fff6ea] sm:w-auto"
            >
              <CirclePlay className="size-7 fill-orange text-white" aria-hidden /> How It Works
            </Link>
          </div>
          <p className="mt-6 text-[14.5px] text-[#5d6472]">
            Free for parents and students. Every school is checked by our team.
          </p>
        </div>

        {/* Floating cards: around the text on large screens, in a grid under it on phones and tablets. */}
        <div className="relative mx-auto mt-10 grid max-w-6xl gap-4 sm:grid-cols-2 xl:mt-0 xl:block xl:h-[300px]">
          {counts && (
            <Frame className="xl:absolute xl:top-[-165px] xl:left-[0%] xl:w-[250px]">
              <div className="flex items-center gap-4 px-4 py-3.5">
                <span className="grid size-11 place-items-center rounded-[12px] bg-[#e3f3e6] text-navy">
                  <School className="size-6" aria-hidden />
                </span>
                <span>
                  <span className="block text-[14.5px] text-[#3b4250]">Verified schools</span>
                  <span className="block text-[21px] font-bold text-[#0f2418] tabular-nums">
                    {counts.schools.toLocaleString()}
                  </span>
                </span>
              </div>
            </Frame>
          )}

          {counts && (
            <Frame className="max-sm:hidden xl:absolute xl:top-[-205px] xl:right-[0%] xl:w-[240px]">
              <div className="px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-[11px] bg-[linear-gradient(135deg,#f39c32,#e26b1d)] text-white">
                    <GraduationCap className="size-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-[14.5px] font-bold text-[#0f2418]">
                      Universities & colleges
                    </span>
                    <span className="block text-[12.5px] text-[#5d6472] tabular-nums">
                      {counts.institutions.toLocaleString()} verified · {counts.programmes.toLocaleString()}{' '}
                      programmes
                    </span>
                  </span>
                </div>
                <span aria-hidden className="mt-3 block h-px bg-[#e8eaf0]" />
                <span aria-hidden className="mt-3 flex justify-between">
                  <span className="h-1.5 w-[38%] rounded-full bg-[#fcd56b]" />
                  <span className="h-1.5 w-[16%] rounded-full bg-[#86cf9b]" />
                </span>
                <span aria-hidden className="mt-1.5 flex justify-between">
                  <span className="h-1.5 w-[38%] rounded-full bg-navy" />
                  <span className="h-1.5 w-[22%] rounded-full bg-orange" />
                </span>
              </div>
            </Frame>
          )}

          {fees.length >= 3 && (
            <Frame className="max-sm:hidden xl:absolute xl:top-[40px] xl:left-[3%] xl:w-[290px]">
              <FeesBars schools={fees} />
            </Frame>
          )}

          {top.length > 0 && (
            <Frame className="sm:col-span-2 xl:absolute xl:top-[70px] xl:left-1/2 xl:w-[360px] xl:-translate-x-1/2">
              <TopList schools={top.slice(0, 3)} />
            </Frame>
          )}

          {counts && (
            <div className="relative max-sm:hidden xl:absolute xl:top-[10px] xl:right-[4%] xl:w-[260px]">
              <Frame className="xl:mt-12 xl:w-[190px]">
                <Share counts={counts} />
              </Frame>
              <div className="absolute -top-2 right-0 hidden rounded-[10px] bg-white px-4 py-3 ring-1 ring-[#eceef4] xl:block">
                <span className="block text-[13px] font-semibold text-[#3b4250]">Study materials</span>
                <span className="block text-[26px] font-extrabold text-[#0f2418] tabular-nums">
                  {counts.materials.toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="h-14 xl:h-24" />
    </section>
  );
}

/** The soft outer frame of every floating card (a pale band around a white card, no shadow). */
function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-[16px] bg-[#e9ebf3]/70 p-2.5', className)}>
      <div className="h-full rounded-[10px] bg-white">{children}</div>
    </div>
  );
}

const BAR = ['bg-[#2a7a4f]', 'bg-[#fcd56b]', 'bg-[#f39c32]', 'bg-[#14532d]', 'bg-[#fbbf5d]', 'bg-[#86cf9b]'];

/** Fees from (per term) at the top-rated schools, one bar each. */
function FeesBars({ schools }: { schools: SchoolResult[] }) {
  const max = Math.max(...schools.map((s) => s.feesFrom ?? 0));
  return (
    <figure className="px-4 pt-4 pb-3">
      <figcaption className="flex items-baseline justify-between">
        <span className="text-[15px] font-bold text-[#0f2418]">Fees at top schools</span>
        <span className="text-[12px] text-[#5d6472]">per term</span>
      </figcaption>
      <ul className="mt-4 flex h-[92px] items-end justify-between gap-3">
        {schools.map((s, i) => (
          <li key={s.id} className="flex h-full flex-1 items-end" title={`${s.name}: ${ugx(s.feesFrom)}`}>
            <span
              className={cn('block w-full rounded-[3px]', BAR[i % BAR.length])}
              style={{ height: `${Math.max(14, ((s.feesFrom ?? 0) / max) * 100)}%` }}
            />
            <span className="sr-only">
              {s.name}: {ugx(s.feesFrom)}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Top-rated schools this year, each row a link to the school. */
function TopList({ schools }: { schools: SchoolResult[] }) {
  return (
    <div className="px-4 pt-4 pb-3">
      <div className="flex items-baseline justify-between">
        <span className="text-[15px] font-bold text-[#0f2418]">Top-rated this year</span>
        <Link
          href="/schools?sort=rating"
          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-navy hover:underline"
        >
          See all <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      <ul className="mt-3 space-y-1.5">
        {schools.map((s) => (
          <li key={s.id}>
            <Link
              href={`/schools/${s.slug}`}
              className="flex items-center gap-3 rounded-[9px] px-1.5 py-1.5 hover:bg-[#f4f7f5]"
            >
              <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#f1f5f2]">
                <ImageOrPlaceholder src={s.logoUrl ?? s.imageUrl} alt="" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-[13.5px] font-semibold text-[#0f2418]">
                  <span className="truncate">{s.name}</span>
                  {s.verified && <BadgeCheck className="size-3.5 shrink-0 text-navy" aria-label="Verified" />}
                </span>
                <span className="block truncate text-[12px] text-[#5d6472]">
                  {s.district}
                  {s.feesFrom ? ` · from ${ugx(s.feesFrom)}` : ''}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#0f2418]">
                <Star className="size-3.5 fill-orange text-orange" aria-hidden />
                {s.reviewCount ? s.rating.toFixed(1) : 'New'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What is listed: schools, universities and materials as a small pie with a legend. */
function Share({ counts }: { counts: HomeData['counts'] }) {
  const total = counts.schools + counts.institutions + counts.materials || 1;
  const a = (counts.schools / total) * 360;
  const b = a + (counts.institutions / total) * 360;
  return (
    <figure className="px-4 pt-4 pb-4">
      <figcaption className="text-[14px] font-bold text-[#0f2418]">On the site</figcaption>
      <span
        aria-hidden
        className="mx-auto mt-3 block size-[72px] rounded-full"
        style={{
          background: `conic-gradient(#2a7a4f 0deg ${a}deg, #fcd56b ${a}deg ${b}deg, #f39c32 ${b}deg 360deg)`,
        }}
      />
      <ul className="mt-3 space-y-1.5 text-[11.5px] text-[#5d6472]">
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-4 rounded-full bg-[#2a7a4f]" aria-hidden /> Schools
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-4 rounded-full bg-[#fcd56b]" aria-hidden /> Universities
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-4 rounded-full bg-orange" aria-hidden /> Materials
        </li>
      </ul>
    </figure>
  );
}

const WAVE = 'M14 96c18 0 22-14 30-30s14-26 34-26 18-14 26-24 22-8 34-8';

/** Wavy ribbons, dot grids, a plus and a triangle (decoration only, large screens). */
function Decor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden min-[1440px]:block">
      <svg className="absolute top-[255px] left-[7%] w-[150px]" viewBox="0 0 150 110" fill="none">
        <path d={WAVE} stroke="#d6eedd" strokeWidth="20" strokeLinecap="round" transform="translate(4 4)" />
        <path d={WAVE} stroke="#8fd1a3" strokeWidth="16" strokeLinecap="round" />
      </svg>
      <svg
        className="absolute top-[255px] right-[7%] w-[150px] -scale-x-100"
        viewBox="0 0 150 110"
        fill="none"
      >
        <path d={WAVE} stroke="#fdf0c2" strokeWidth="20" strokeLinecap="round" transform="translate(4 4)" />
        <path d={WAVE} stroke="#fde08a" strokeWidth="16" strokeLinecap="round" />
      </svg>
      <span className="absolute top-[690px] left-[11%] h-[140px] w-[150px] bg-[radial-gradient(circle,#c9cfe0_1.6px,transparent_2px)] [mask-image:linear-gradient(to_top_right,#000_45%,transparent_46%)] bg-[length:16px_16px]" />
      <span className="absolute top-[690px] right-[17%] h-[140px] w-[150px] bg-[radial-gradient(circle,#c9cfe0_1.6px,transparent_2px)] [mask-image:linear-gradient(to_bottom_left,transparent_54%,#000_55%)] bg-[length:16px_16px]" />
      <svg className="absolute top-[815px] left-[7%] w-[40px]" viewBox="0 0 40 40" fill="none">
        <path d="M20 5v30M5 22l30-6" stroke="#fcd56b" strokeWidth="7" strokeLinecap="round" />
      </svg>
      <svg className="absolute top-[755px] right-[7%] w-[80px]" viewBox="0 0 80 70" fill="none">
        <path d="M50 4 76 62 12 56Z" fill="#f7b267" />
        <path d="M40 10 66 66 4 56Z" stroke="#14532d" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
