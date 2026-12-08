import Link from 'next/link';
import { ArrowRight, BadgeCheck, Eye, Star } from 'lucide-react';
import ShinyText from '@/components/react-bits/ShinyText';
import { HeroSearch } from '@/components/search/hero-search';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { cn } from '@/lib/utils';
import type { PopularSchool } from './popular';
import type { HomeData } from './types';

/** "UGX 450K" / "UGX 1.2M": short fee label for the small pills. */
function shortUgx(n: number) {
  if (n >= 1_000_000) return `UGX ${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M`;
  if (n >= 1_000) return `UGX ${Math.round(n / 1_000)}K`;
  return `UGX ${n}`;
}

function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span className="flex" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn('size-2.5', i <= full ? 'fill-orange text-orange' : 'fill-white/20 text-white/20')}
        />
      ))}
    </span>
  );
}

/** One tile of the "most viewed" grid: logo, name, rating pill and a fee pill. */
function SchoolTile({ s }: { s: PopularSchool }) {
  return (
    <li>
      <Link
        href={`/schools/${s.slug}`}
        className="group flex h-full flex-col overflow-hidden rounded-[14px] border border-white/10 bg-white/[.04] transition-colors hover:border-orange/60 hover:bg-white/[.08]"
      >
        <span className="relative block aspect-[16/10] overflow-hidden bg-white/10">
          <ImageOrPlaceholder
            src={s.imageUrl}
            alt=""
            className="text-2xl transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
          />
          {s.reviewCount > 0 && (
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#040b2e]/75 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur">
              {s.rating.toFixed(1)}
              <Stars value={s.rating} />
              <span className="sr-only">out of 5, {s.reviewCount} reviews</span>
            </span>
          )}
        </span>
        <span className="flex flex-1 items-center gap-3 p-3">
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 font-display text-[14px] leading-snug font-bold text-white">
              {s.name}
            </span>
            <span className="mt-0.5 block truncate text-[12px] text-white/60">{s.district}</span>
          </span>
          <span className="flex shrink-0 flex-col overflow-hidden rounded-[8px] border border-orange/70 text-center">
            <span className="px-2 py-0.5 text-[11px] font-bold text-white">
              {s.feesFrom ? (
                <>
                  <span className="font-medium text-white/70">from </span>
                  {shortUgx(s.feesFrom)}
                </>
              ) : (
                'Fees on request'
              )}
            </span>
            <span className="bg-orange px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-navy uppercase">
              View
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

/**
 * Home hero on a dark navy band: centred headline, live counts as chips, search, a "list your school" banner
 * and a grid of the most viewed schools.
 */
export function Hero({ data }: { data: HomeData | null }) {
  const year = new Date().getFullYear();
  const schools = data?.popularSchools ?? [];

  return (
    <section className="relative isolate overflow-hidden bg-[#040b2e] text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(40%_50%_at_0%_30%,rgba(29,63,184,.55),transparent_70%),radial-gradient(35%_45%_at_100%_20%,rgba(243,156,50,.22),transparent_70%)]"
      />
      <div className="container-page pt-12 pb-14 md:pt-16 md:pb-20">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-[32px] leading-[1.1] font-extrabold tracking-tight text-white md:text-[44px]">
            Compare the best schools in Uganda,{' '}
            <ShinyText
              text={String(year)}
              color="#f39c32"
              shineColor="#ffffff"
              speed={2.4}
              delay={2.5}
              shineWidth={30}
            />
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[16px] text-white/80 md:text-[17px]">
            Verified schools, universities, colleges and study materials, with fees, reviews and admissions in
            one place. Every listing is checked by our team before it goes live.
          </p>
        </div>

        <HeroSearch tone="dark" className="mt-8" />

        {schools.length > 0 && (
          <section
            aria-labelledby="most-viewed"
            className="mt-10 rounded-[18px] border border-orange/60 bg-[linear-gradient(180deg,rgba(243,156,50,.10),rgba(9,30,108,.25))] p-3 shadow-[0_0_0_1px_rgba(243,156,50,.15),0_30px_60px_-30px_rgba(243,156,50,.35)] sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-3">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/[.06] px-3 py-1.5 text-[12px] font-bold">
                <BadgeCheck className="size-3.5 text-orange" aria-hidden />
                <span className="text-orange">Verified</span> listings only
              </p>
              <h2
                id="most-viewed"
                className="font-display text-[16px] font-extrabold text-white md:text-[17px]"
              >
                Most viewed schools around Kampala <Eye className="inline size-4 text-orange" aria-hidden />
              </h2>
              <Link
                href="/search?category=schools&district=kampala&district=wakiso"
                className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold text-white/80 hover:bg-white/10 hover:text-white"
              >
                See all <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {schools.map((s) => (
                <SchoolTile key={s.slug} s={s} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </section>
  );
}
