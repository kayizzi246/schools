import Link from 'next/link';
import { ArrowRight, BadgeCheck, Eye, Star } from 'lucide-react';
import ShinyText from '@/components/react-bits/ShinyText';
import { HeroSearch } from '@/components/search/hero-search';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { cn } from '@/lib/utils';
import type { HomeData, PopularSchool } from './types';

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

/** One compact tile of the "most viewed" grid: logo, name, rating pill and a fee pill. */
function SchoolTile({ s, phoneHidden }: { s: PopularSchool; phoneHidden?: boolean }) {
  return (
    <li className={phoneHidden ? 'max-sm:hidden' : undefined}>
      <Link
        href={`/schools/${s.slug}`}
        className="group flex h-full items-center gap-3 rounded-[12px] border border-white/[.07] bg-[#161616] p-2.5 transition-colors hover:border-orange/50"
      >
        <span className="size-11 shrink-0 overflow-hidden rounded-[9px] bg-white">
          <ImageOrPlaceholder src={s.imageUrl} alt="" className="text-sm" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[13px] font-bold text-white">{s.name}</span>
          {s.reviewCount > 0 ? (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-orange/40 px-1.5 py-px text-[11px] font-bold text-white">
              {s.rating.toFixed(1)}
              <Stars value={s.rating} />
              <span className="sr-only">out of 5, {s.reviewCount} reviews</span>
            </span>
          ) : (
            <span className="mt-1 inline-flex rounded-full border border-orange/40 px-2 py-px text-[11px] text-white/80">
              New, no reviews yet
            </span>
          )}
        </span>
        <span className="flex w-[92px] shrink-0 flex-col overflow-hidden rounded-[8px] border border-orange/60 text-center">
          <span className="truncate px-1.5 py-0.5 text-[11px] font-bold text-white">
            {s.feesFrom ? shortUgx(s.feesFrom) : 'On request'}
          </span>
          <span className="bg-gradient-to-r from-orange to-[#ffb45c] px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-navy uppercase">
            {s.feesFrom ? 'From / term' : 'View'}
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
    <section className="relative isolate overflow-hidden bg-[#0b0910] text-white">
      {/* Soft purple light coming in from both edges, strongest low on the
          left and high on the right; the middle stays near-black so the
          words read cleanly. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: [
            'radial-gradient(38% 70% at 0% 75%, rgba(124, 58, 237, 0.42), transparent 70%)',
            'radial-gradient(30% 55% at 100% 15%, rgba(168, 85, 247, 0.28), transparent 70%)',
            'radial-gradient(40% 40% at 50% 0%, rgba(147, 51, 234, 0.10), transparent 75%)',
          ].join(', '),
        }}
      />
      <div className="container-page pt-8 pb-10 md:pt-12 md:pb-12">
        <div className="mx-auto max-w-5xl text-center">
          <h1 className="text-[28px] leading-[1.1] font-extrabold tracking-tight text-white md:text-[35px] lg:whitespace-nowrap xl:text-[41px]">
            Search the best schools in Uganda,{' '}
            <ShinyText
              text={String(year)}
              color="#f39c32"
              shineColor="#ffffff"
              speed={2.4}
              delay={2.5}
              shineWidth={30}
            />
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[15px] text-white/80 md:text-[16px]">
            Verified schools, universities, colleges and study materials, with fees, reviews and admissions in
            one place. Every listing is checked by our team before it goes live.
          </p>
        </div>

        <HeroSearch tone="dark" className="mt-6" />

        {schools.length > 0 && (
          <section
            aria-labelledby="most-viewed"
            className="mt-8 rounded-[18px] border border-orange/60 bg-[#111111] p-2.5 sm:p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-3">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/[.06] px-3 py-1.5 text-[12px] font-bold">
                <BadgeCheck className="size-3.5 text-orange" aria-hidden />
                <span className="text-orange">Verified</span> listings only
              </p>
              <h2
                id="most-viewed"
                className="font-display text-[15px] font-extrabold text-white md:text-[16px]"
              >
                Most viewed schools around Kampala <Eye className="inline size-4 text-orange" aria-hidden />
              </h2>
              <Link
                href="/search?category=schools&district=kampala&district=wakiso"
                className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-[12px] font-semibold text-white/80 hover:bg-white/10 hover:text-white"
              >
                See all <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {/* A phone shows the top 3; See all has the rest. */}
              {schools.map((s, i) => (
                <SchoolTile key={s.slug} s={s} phoneHidden={i >= 3} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </section>
  );
}
