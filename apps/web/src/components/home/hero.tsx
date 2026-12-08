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

/**
 * One tile of the "most viewed" grid. Phones (2 per row): photo + name on top, rating, then a full-width fee bar.
 * From sm up: one row with the fee box on the right.
 */
function SchoolTile({ s, phoneHidden }: { s: PopularSchool; phoneHidden?: boolean }) {
  return (
    <li className={cn('min-w-0', phoneHidden && 'max-sm:hidden')}>
      <Link
        href={`/schools/${s.slug}`}
        className="group flex h-full flex-col gap-2 rounded-[12px] border border-white/[.07] bg-[#161616] p-2 transition-colors hover:border-orange/50 sm:flex-row sm:items-center sm:gap-3 sm:p-2.5"
      >
        <span className="flex min-w-0 items-start gap-2 sm:flex-1 sm:items-center sm:gap-3">
          <span className="size-9 shrink-0 overflow-hidden rounded-[8px] bg-white sm:size-11 sm:rounded-[9px]">
            <ImageOrPlaceholder src={s.imageUrl} alt="" className="text-sm" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 font-display text-[13.5px] leading-tight font-bold text-white sm:line-clamp-none sm:truncate sm:text-[15.5px]">
              {s.name}
            </span>
            {s.reviewCount > 0 ? (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-orange/40 px-1.5 py-px text-[12px] font-bold text-white">
                <Star className="size-2.5 fill-orange text-orange sm:hidden" aria-hidden />
                {s.rating.toFixed(1)}
                <span className="max-sm:hidden">
                  <Stars value={s.rating} />
                </span>
                <span className="sr-only">out of 5, {s.reviewCount} reviews</span>
              </span>
            ) : (
              <span className="mt-1 inline-flex rounded-full border border-orange/40 px-2 py-px text-[12px] text-white/80">
                New
              </span>
            )}
          </span>
        </span>
        <span className="mt-auto flex items-stretch overflow-hidden rounded-[8px] border border-orange/60 text-center sm:mt-0 sm:w-[92px] sm:shrink-0 sm:flex-col">
          <span className="flex flex-1 items-center justify-center truncate px-1.5 py-1 text-[12.5px] font-bold text-white sm:py-0.5">
            {s.feesFrom ? shortUgx(s.feesFrom) : 'On request'}
          </span>
          <span className="flex items-center justify-center bg-gradient-to-r from-orange to-[#ffb45c] px-1.5 py-1 text-[10px] font-extrabold tracking-wide text-navy uppercase sm:py-0.5 sm:text-[11px]">
            {s.feesFrom ? 'Per term' : 'View'}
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
    // Slides up under the see-through header (93px: 56 + 36 + the 1px edge), so the glow reaches the top.
    <section className="relative isolate -mt-[93px] overflow-hidden bg-[#0b0910] pt-[93px] text-white">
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
          <h1 className="text-[30px] leading-[1.1] font-extrabold tracking-tight text-white md:text-[36px] lg:whitespace-nowrap xl:text-[40px]">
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
          <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-white/80 md:text-[17.5px]">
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
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1 pb-3">
              <p className="order-2 inline-flex items-center gap-1.5 rounded-full bg-white/[.06] px-3.5 py-2 text-[13.5px] font-bold sm:order-none">
                <BadgeCheck className="size-3.5 text-orange" aria-hidden />
                <span className="text-orange">Verified</span> listings only
              </p>
              <h2
                id="most-viewed"
                className="order-1 w-full font-display text-[16px] font-extrabold text-white sm:order-none sm:w-auto md:text-[17.5px]"
              >
                Most viewed schools around Kampala <Eye className="inline size-4 text-orange" aria-hidden />
              </h2>
              <Link
                href="/search?category=schools&district=kampala&district=wakiso"
                className="order-3 inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-[13.5px] font-semibold text-white/80 hover:bg-white/10 hover:text-white sm:order-none"
              >
                See all <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {/* A phone shows the top 4 (two rows of two); See all has the rest. */}
              {schools.map((s, i) => (
                <SchoolTile key={s.slug} s={s} phoneHidden={i >= 4} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </section>
  );
}
