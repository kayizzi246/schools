import Link from 'next/link';
import { BadgeCheck, BookText, GraduationCap, Library, ShieldCheck } from 'lucide-react';
import { Directory } from './directory';
import { HeroSearch } from '@/components/search/hero-search';
import type { HomeData } from './types';

/**
 * Home hero (owner's reference): warm near-black `#100e0f` with soft green glows at the sides. Centred title,
 * subtitle, a row of real counts, the search and the "Browse the directory" panel.
 */
export function Hero({ counts }: { counts?: HomeData['counts'] }) {
  const year = new Date().getFullYear();
  const stats = counts
    ? [
        { n: counts.schools, label: 'Verified schools', Icon: ShieldCheck },
        { n: counts.institutions, label: 'Universities & colleges', Icon: GraduationCap },
        { n: counts.programmes, label: 'Courses', Icon: Library },
        { n: counts.materials, label: 'Study materials', Icon: BookText },
      ].filter((s) => s.n > 0)
    : [];

  return (
    <section className="relative isolate -mt-[var(--header-h)] overflow-hidden bg-[#100e0f] pt-[var(--header-h)] text-white">
      {/* Green glow at the left and right edges; drifts slowly, still with reduced motion. */}
      <span
        aria-hidden
        className="glow-blob pointer-events-none absolute top-[0%] -left-[140px] -z-10 h-[640px] w-[500px] rounded-full bg-[#22a35a] opacity-60 blur-[120px]"
      />
      <span
        aria-hidden
        className="glow-blob glow-blob-2 pointer-events-none absolute top-[20%] -right-[140px] -z-10 h-[640px] w-[500px] rounded-full bg-[#22a35a] opacity-55 blur-[120px]"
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

        <div className="mt-6">
          <Directory />
        </div>
      </div>
    </section>
  );
}
