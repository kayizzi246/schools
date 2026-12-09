import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  GraduationCap,
  HandCoins,
  Scale,
  School,
  Star,
  type LucideIcon,
} from 'lucide-react';
import type { SchoolResult } from '@edu/shared';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { HeroSearch } from '@/components/search/hero-search';
import { labels, ugx } from '@/lib/format';
import { QuickStart } from './quick-start';
import type { HomeData } from './types';

/**
 * Home hero: lime-to-mint light with fine rings, a proof line with real counts, a big two-line headline, the
 * search, the big start buttons, and a window showing the real top-rated schools (like a peek inside the app).
 */
export function Hero({ counts, top }: { counts?: HomeData['counts']; top: SchoolResult[] }) {
  const listings = counts ? counts.schools + counts.institutions : 0;
  const faces = top.filter((s) => s.logoUrl || s.imageUrl).slice(0, 5);

  return (
    <section className="hero-rings relative isolate overflow-hidden">
      <div className="container-page pt-10 pb-0 md:pt-14">
        <div className="mx-auto max-w-4xl text-center">
          {listings > 0 && (
            <p className="inline-flex items-center gap-2 rounded-full bg-white/70 py-1.5 pr-4 pl-3 text-[13px] font-semibold sm:gap-2.5 sm:pl-1.5 sm:text-[14px] text-ink ring-1 ring-navy/10 backdrop-blur-sm">
              {faces.length > 0 && (
                <span className="flex -space-x-2.5 max-sm:hidden" aria-hidden>
                  {faces.map((s) => (
                    <span
                      key={s.id}
                      className="grid size-8 place-items-center overflow-hidden rounded-full bg-white ring-2 ring-white"
                    >
                      <ImageOrPlaceholder src={s.logoUrl ?? s.imageUrl} alt="" />
                    </span>
                  ))}
                </span>
              )}
              <BadgeCheck className="size-4 text-navy" aria-hidden />
              {listings.toLocaleString()} verified <span className="sm:hidden">listings</span>
              <span className="max-sm:hidden">schools and universities</span>
            </p>
          )}

          <h1 className="mt-6 text-[38px] leading-[1.02] font-black tracking-[-0.035em] text-navy-deep sm:text-[52px] md:text-[64px]">
            Find the right school <br className="max-sm:hidden" />
            for your child.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-[16.5px] leading-relaxed text-ink/85 md:text-[19px]">
            Compare fees, reviews and results of verified schools, universities and colleges across Uganda.
            Free for parents and students.
          </p>
        </div>

        <HeroSearch tone="light" chips={false} className="mt-7" />
        <QuickStart />

        {top.length > 0 && <AppPeek counts={counts} top={top.slice(0, 4)} />}
      </div>
    </section>
  );
}

const SIDE: [string, string, LucideIcon][] = [
  ['Schools', '/schools', School],
  ['Universities & colleges', '/institutions', GraduationCap],
  ['E-Learning', '/materials', BookOpen],
  ['Bursaries', '/bursaries', HandCoins],
  ['Compare', '/compare', Scale],
];

/** A window into the app: counts and the real top-rated schools, every row a link. */
function AppPeek({ counts, top }: { counts?: HomeData['counts']; top: SchoolResult[] }) {
  const tiles: [string, number | undefined][] = [
    ['Verified schools', counts?.schools],
    ['Universities & colleges', counts?.institutions],
    ['Programmes & courses', counts?.programmes],
    ['Study materials', counts?.materials],
  ];
  return (
    <div className="relative mt-12 md:mt-14">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-t-[22px] bg-white/85 ring-1 ring-navy/10 backdrop-blur-md lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Explore" className="hidden border-r border-[#e6efe8] bg-white/60 p-4 lg:block">
          <p className="flex items-center gap-2 text-[15px] font-bold text-navy">
            <span className="grid size-7 place-items-center rounded-[8px] bg-navy text-white">
              <School className="size-4" aria-hidden />
            </span>
            Explore
          </p>
          <ul className="mt-4 space-y-0.5 text-[13.5px]">
            {SIDE.map(([name, href, Icon], i) => (
              <li key={href}>
                <Link
                  href={href}
                  className={
                    i === 0
                      ? 'flex min-h-10 items-center gap-2.5 rounded-[9px] bg-[#e6f4e6] px-2.5 font-semibold text-navy'
                      : 'flex min-h-10 items-center gap-2.5 rounded-[9px] px-2.5 text-ink/80 hover:bg-[#f1f7f3] hover:text-navy'
                  }
                >
                  <Icon className="size-4" aria-hidden /> {name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-bold text-ink">Top-rated schools this year</h2>
            <div className="flex gap-2">
              <Link
                href="/compare"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-semibold text-navy ring-1 ring-navy/15 hover:bg-[#f1f7f3]"
              >
                <Scale className="size-4" aria-hidden /> Compare
              </Link>
              <Link
                href="/schools?sort=rating"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-orange px-3.5 text-[13px] font-bold text-on-orange hover:bg-orange-hover"
              >
                See all <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>

          {counts && (
            <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[14px] bg-[#e6efe8] md:grid-cols-4">
              {tiles.map(([k, v]) => (
                <div key={k} className="bg-white px-4 py-3">
                  <dt className="text-[12.5px] text-muted">{k}</dt>
                  <dd className="mt-0.5 text-[22px] font-bold text-navy tabular-nums">
                    {(v ?? 0).toLocaleString()}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <ul className="mt-4 space-y-2">
            {top.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/schools/${s.slug}`}
                  className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-[12px] bg-white px-3 py-2.5 ring-1 ring-[#e6efe8] transition-colors hover:bg-[#f7fbf8] hover:ring-navy/20 md:grid-cols-[44px_minmax(0,1.6fr)_minmax(0,1fr)_auto]"
                >
                  <span className="grid size-11 place-items-center overflow-hidden rounded-full bg-[#f1f7f3]">
                    <ImageOrPlaceholder src={s.logoUrl ?? s.imageUrl} alt="" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14.5px] font-semibold text-ink">{s.name}</span>
                    <span className="block truncate text-[12.5px] text-muted">
                      {s.district} · {labels(s.levels)}
                    </span>
                  </span>
                  <span className="hidden text-[12.5px] text-muted md:block">
                    Fees from
                    <span className="block text-[14px] font-semibold text-navy">
                      {s.feesFrom ? `${ugx(s.feesFrom)} / term` : 'Ask the school'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-ink">
                    <Star className="size-4 fill-orange text-orange" aria-hidden />
                    {s.reviewCount ? s.rating.toFixed(1) : 'New'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
