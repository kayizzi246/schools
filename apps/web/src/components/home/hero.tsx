import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  BookText,
  Gift,
  GraduationCap,
  Library,
  ShieldCheck,
  Star,
  Trophy,
} from 'lucide-react';
import type { SchoolResult } from '@edu/shared';
import { Directory } from './directory';
import { HeroSearch } from '@/components/search/hero-search';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { initials } from '@/lib/format';
import type { HomeData } from './types';

/** "450K", "1.2M": short fees for the small pills. */
function short(n: number) {
  if (n >= 1_000_000) return `${(Math.round(n / 100_000) / 10).toString()}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

/**
 * Home hero (owner's reference): warm near-black `#100e0f` with green and orange accents, no glow. Centred title and
 * subtitle, the search, a row of real counts, a "list your school" banner with a real school photo, a panel of the
 * eight best-rated schools (real ratings and fees) and a row of quick links. Parts without data are left out.
 */
export function Hero({
  counts,
  schools,
  cover,
}: {
  counts?: HomeData['counts'];
  /** Best-rated schools (from /search/top). */
  schools: SchoolResult[];
  /** A school photo for the banner. */
  cover?: string | null;
}) {
  const year = new Date().getFullYear();
  const stats = counts
    ? [
        { n: counts.schools, label: 'Verified schools', Icon: ShieldCheck },
        { n: counts.institutions, label: 'Universities & colleges', Icon: GraduationCap },
        { n: counts.programmes, label: 'Courses', Icon: Library },
        { n: counts.materials, label: 'Study materials', Icon: BookText },
      ].filter((s) => s.n > 0)
    : [];
  const top = schools.slice(0, 8);

  return (
    <section className="relative isolate -mt-[var(--header-h)] overflow-hidden bg-[#100e0f] pt-[var(--header-h)] text-white">
      {/* Soft green glow at the left and right edges (no animation). */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-[10%] -left-[180px] -z-10 h-[520px] w-[360px] rounded-full bg-[#1f6b43] opacity-40 blur-[120px]"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-[25%] -right-[180px] -z-10 h-[520px] w-[360px] rounded-full bg-[#1f6b43] opacity-35 blur-[120px]"
      />
      <div className="container-page pt-9 xl:max-w-[1400px] pb-10 md:pt-12 md:pb-14">
        <div className="mx-auto max-w-5xl text-center">
          <h1 className="text-[30px] leading-[1.15] font-extrabold tracking-[-0.02em] text-white sm:text-[40px] xl:text-[46px]">
            Compare the Best Schools in Uganda <span className="whitespace-nowrap">for {year}</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[15.5px] leading-[1.6] text-white/85 md:text-[17px]">
            Find and compare verified schools, universities and colleges, with real fees, reviews and results,
            all checked by our team.
          </p>
        </div>

        {stats.length > 0 && (
          <ul className="mt-5 flex flex-wrap justify-center gap-2.5">
            {stats.map(({ n, label, Icon }) => (
              <li
                key={label}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1b1a1a] px-3.5 text-[13px] text-white/85"
              >
                <Icon className="size-4 text-[#5fc48a]" aria-hidden />
                <strong className="font-bold text-white tabular-nums">{n.toLocaleString()}</strong> {label}
              </li>
            ))}
            <li>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1b1a1a] px-3.5 text-[13px] text-white/85 hover:bg-[#262424] hover:text-white"
              >
                <BadgeCheck className="size-4 text-[#5fc48a]" aria-hidden /> How we check listings
              </Link>
            </li>
          </ul>
        )}

        <HeroSearch chips={false} className="mt-6 max-w-4xl" />

        {/* Banner: a real school photo fading into the dark, text and a white button. */}
        <div className="relative mt-7 overflow-hidden rounded-[18px] bg-[linear-gradient(90deg,#14532d_0%,#1c3a26_45%,#141212_100%)] ring-1 ring-white/10">
          {cover && (
            <div className="absolute inset-y-0 left-0 hidden w-[34%] md:block">
              <ImageOrPlaceholder src={cover} alt="" className="size-full object-cover" />
              <span className="absolute inset-0 bg-[linear-gradient(90deg,transparent_40%,#14532d_100%)]" />
            </div>
          )}
          <div
            className={
              'relative flex flex-col gap-5 p-6 md:flex-row md:items-center md:justify-between md:py-8 md:pr-10 ' +
              (cover ? 'md:pl-[38%]' : 'md:pl-10')
            }
          >
            <div>
              <p className="text-[14px] font-medium text-white/85">For schools and colleges</p>
              <p className="mt-1 text-[24px] leading-tight font-bold text-white md:text-[28px]">
                List your school <span className="text-[#ffc46e]">for free</span>
                <br className="max-sm:hidden" /> and reach parents across Uganda
              </p>
            </div>
            <Link
              href="/for-schools"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-bold text-[#14110f] hover:bg-[#f1f7f3]"
            >
              List your school <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>

        {/* Best-rated schools: green-to-orange edge, eight small cards. */}
        {top.length > 0 && (
          <div className="mt-7 rounded-[18px] bg-[linear-gradient(135deg,#2a7a4f,#14532d_45%,#f39c32)] p-px">
            <div className="rounded-[17px] bg-[#161314] p-3 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[#1f2a22] px-3 text-[12.5px] font-semibold text-white">
                  <Gift className="size-3.5 text-[#5fc48a]" aria-hidden /> Free for parents
                </span>
                <h2 className="inline-flex items-center gap-2 text-[16px] font-bold text-white">
                  <Trophy className="size-4 text-[#ffc46e]" aria-hidden /> Best rated schools
                </h2>
                <Link
                  href="/schools?sort=rating"
                  className="inline-flex min-h-8 items-center gap-1 text-[13px] font-semibold text-white/85 hover:text-white"
                >
                  See all <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {top.map((s) => (
                  <li key={s.id} className="min-w-0">
                    <Link
                      href={`/schools/${s.slug}`}
                      className="flex items-center gap-3 rounded-[12px] bg-[#1e1b1c] p-2.5 transition-colors hover:bg-[#272324]"
                    >
                      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white text-[14px] font-bold text-navy">
                        {s.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- small logo from our own storage
                          <img src={s.logoUrl} alt="" className="size-full object-contain p-1" />
                        ) : (
                          initials(s.name)
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14.5px] font-bold text-white">{s.name}</span>
                        {s.reviewCount > 0 ? (
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#1f2a22] px-2 py-0.5 text-[11.5px] font-semibold text-white">
                            {s.rating.toFixed(1)}
                            <Star className="size-3 fill-[#f39c32] text-[#f39c32]" aria-hidden />
                            <span className="font-normal text-white/85">({s.reviewCount})</span>
                          </span>
                        ) : (
                          <span className="mt-1 block truncate text-[11.5px] text-white/85">
                            {s.district}
                          </span>
                        )}
                      </span>
                      <span className="w-[74px] shrink-0 overflow-hidden rounded-[8px] bg-[#1f2a22] text-center ring-1 ring-[#2a7a4f]">
                        <span className="block px-1 py-1 text-[11px] leading-tight text-white/85">
                          {s.feesFrom ? (
                            <>
                              <strong className="text-[12.5px] font-bold text-white">
                                {short(s.feesFrom)}
                              </strong>{' '}
                              /term
                            </>
                          ) : (
                            'Ask fees'
                          )}
                        </span>
                        <span className="block bg-[linear-gradient(90deg,#2a7a4f,#1f6b43)] py-0.5 text-[10.5px] font-bold tracking-wide text-white uppercase">
                          View
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="mt-6">
          <Directory />
        </div>
      </div>
    </section>
  );
}
