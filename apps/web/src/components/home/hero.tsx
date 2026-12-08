import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  Eye,
  GraduationCap,
  School,
  ShieldCheck,
  Star,
} from 'lucide-react';
import CountUp from '@/components/react-bits/CountUp';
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
        className="group flex min-h-[64px] items-center gap-3 rounded-[12px] border border-white/10 bg-white/[.04] p-2.5 transition-colors hover:border-orange/60 hover:bg-white/[.08]"
      >
        <span className="size-11 shrink-0 overflow-hidden rounded-[10px] bg-white">
          <ImageOrPlaceholder src={s.imageUrl} alt="" className="text-sm" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-display text-[13.5px] leading-snug font-bold text-white">
            {s.name}
          </span>
          {s.reviewCount > 0 ? (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-white/20 px-1.5 py-0.5 text-[11px] font-bold text-white">
              {s.rating.toFixed(1)}
              <Stars value={s.rating} />
              <span className="sr-only">out of 5, {s.reviewCount} reviews</span>
            </span>
          ) : (
            <span className="mt-1 block truncate text-[11px] text-white/60">{s.district}</span>
          )}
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
  const cover = schools.find((s) => s.imageUrl);
  const stats = data
    ? [
        { Icon: School, n: data.counts.schools, label: 'Verified schools' },
        { Icon: Building2, n: data.counts.institutions, label: 'Universities & colleges' },
        { Icon: GraduationCap, n: data.counts.programmes, label: 'Programmes' },
        { Icon: BookOpen, n: data.counts.materials, label: 'Study materials' },
      ]
    : [];

  return (
    <section className="relative isolate -mt-[76px] overflow-hidden bg-[#040b2e] text-white">
      {/* Starts behind the floating header (76px = header top gap + pill height). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(40%_50%_at_0%_30%,rgba(29,63,184,.55),transparent_70%),radial-gradient(35%_45%_at_100%_20%,rgba(243,156,50,.22),transparent_70%)]"
      />
      <div className="container-page pt-[112px] pb-14 md:pt-[128px] md:pb-20">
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

        {stats.length > 0 && (
          <ul className="mt-7 flex flex-wrap justify-center gap-2.5">
            {stats.map(({ Icon, n, label }) => (
              <li
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.06] px-3.5 py-2 text-[13px] text-white/80"
              >
                <Icon className="size-4 text-orange" aria-hidden />
                <span className="font-display font-extrabold text-white">
                  <CountUp to={n} separator="," duration={1.6} />
                </span>
                {label}
              </li>
            ))}
            <li className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.06] px-3.5 py-2 text-[13px] text-white/80">
              <ShieldCheck className="size-4 text-orange" aria-hidden />
              Reviews checked before publishing
            </li>
          </ul>
        )}

        <HeroSearch tone="dark" className="mt-8" />

        <div className="relative mt-10 flex min-h-[150px] flex-col overflow-hidden rounded-[18px] border border-white/10 bg-[linear-gradient(90deg,#0b1f73_0%,#091e6c_45%,#061450_100%)] sm:flex-row sm:items-center">
          {cover && (
            <div className="relative h-36 shrink-0 sm:absolute sm:inset-y-0 sm:left-0 sm:h-auto sm:w-[38%]">
              <ImageOrPlaceholder src={cover.imageUrl} alt="" />
              <span
                aria-hidden
                className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,#091e6c_100%)] sm:bg-[linear-gradient(90deg,transparent_30%,#091e6c_100%)]"
              />
            </div>
          )}
          <div
            className={cn(
              'relative flex flex-1 flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between md:px-10',
              cover && 'sm:ml-[34%]',
            )}
          >
            <div>
              <p className="text-sm font-semibold text-white/70">For schools, universities and colleges</p>
              <p className="mt-1 font-display text-[22px] leading-tight font-extrabold md:text-[28px]">
                List your school <span className="text-orange">for free</span>
                <br className="hidden md:block" /> and reach parents across Uganda
              </p>
            </div>
            <Link
              href="/for-schools"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-white px-6 font-display text-[14px] font-bold text-navy hover:bg-cream md:self-auto"
            >
              List your school <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>

        {schools.length > 0 && (
          <section
            aria-labelledby="most-viewed"
            className="mt-8 rounded-[18px] border border-orange/60 bg-[linear-gradient(180deg,rgba(243,156,50,.10),rgba(9,30,108,.25))] p-3 shadow-[0_0_0_1px_rgba(243,156,50,.15),0_30px_60px_-30px_rgba(243,156,50,.35)] sm:p-4"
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
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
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
