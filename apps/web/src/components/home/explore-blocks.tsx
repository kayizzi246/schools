import Link from 'next/link';
import { ArrowRight, BookOpen, GraduationCap, HandCoins, School, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Promo2027 } from './promo-2027';

/** One strong, plain colour per tile (owner, 2026-12-14), deep text in the same family. */
const TILES: { href: string; title: string; text: string; icon: LucideIcon; tone: string }[] = [
  {
    href: '/schools',
    title: 'Schools',
    text: 'Daycare to A-Level',
    icon: School,
    tone: 'bg-[#facc15] text-[#422006]',
  },
  {
    href: '/institutions',
    title: 'Universities & institutes',
    text: 'Courses and fees',
    icon: GraduationCap,
    tone: 'bg-[#38bdf8] text-[#082f49]',
  },
  {
    href: '/materials',
    title: 'Past papers & notes',
    text: 'PLE, UCE, UACE',
    icon: BookOpen,
    tone: 'bg-[#f472b6] text-[#500724]',
  },
  {
    href: '/bursaries',
    title: 'Bursaries',
    text: 'Half or full',
    icon: HandCoins,
    tone: 'bg-[#fb923c] text-[#431407]',
  },
];

/**
 * Under the home hero (owner, 2026-12-15: "feels congested, I want something clear and simple"): four large tiles, each
 * one link with an icon, a title and one line, then the 2027 promo. Real listings are in the ranking further down.
 * The tiles are fixed links, never loaded from the API: they show also when the site has no listings (owner, 2026-12-29).
 */
export function ExploreBlocks() {
  return (
    // An off-white band behind the strong tiles, the same as on the profile pages (owner, 2026-12-15).
    <section aria-labelledby="explore-title" className="section-y bg-[#f8f7f3]">
      <div className="container-page">
        {/* Designed words (owner, 2026-12-28): "here" on an orange brush stroke, and an arrow drawn to the tiles. */}
        <h2
          id="explore-title"
          className="flex items-end justify-center text-[38px] leading-none font-[900] tracking-[-0.045em] text-[#111111] md:text-[56px]"
        >
          <span>
            Start{' '}
            <span className="relative isolate inline-block px-[0.12em] text-navy">
              <svg
                aria-hidden
                viewBox="0 0 200 60"
                preserveAspectRatio="none"
                className="absolute inset-x-0 bottom-[0.02em] -z-10 h-[0.46em] w-full text-orange"
              >
                <path
                  d="M4 34 C 40 20, 120 12, 197 18 C 190 26, 196 34, 188 44 C 130 40, 60 46, 8 56 C 12 48, 2 42, 4 34 Z"
                  fill="currentColor"
                />
              </svg>
              here
            </span>
          </span>
          <svg
            aria-hidden
            viewBox="0 0 64 72"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="-mr-[1.1em] ml-[0.18em] h-[1em] w-[0.9em] translate-y-[0.35em] text-navy"
          >
            <path d="M6 10 C 34 4, 52 22, 44 60" />
            <path d="M28 48 L 43 63 L 57 46" />
          </svg>
        </h2>
        {/* Larger since 2026-12-17 (owner: "make it bigger"); it was 1200px with lower tiles. */}
        <div className="mx-auto max-w-[1480px]">
          <ul className="mt-7 grid grid-cols-2 gap-3 md:mt-9 md:gap-4 lg:grid-cols-4">
            {TILES.map((t) => (
              <li key={t.href}>
                <Link
                  href={t.href}
                  className={cn(
                    'group relative isolate flex h-full min-h-[180px] flex-col overflow-hidden rounded-[24px] p-3 transition-transform duration-300 hover:-translate-y-1 focus-visible:ring-4 focus-visible:ring-navy/50 focus-visible:outline-none motion-reduce:transition-none md:min-h-[230px] md:p-5 xl:min-h-[260px] xl:p-5',
                    t.tone,
                  )}
                >
                  {/* The same icon, very large and faint, turns a little under the pointer. */}
                  <t.icon
                    aria-hidden
                    strokeWidth={1.25}
                    className="absolute -right-5 -bottom-6 -z-10 size-28 opacity-[0.14] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6 motion-reduce:transition-none md:-right-6 md:-bottom-8 md:size-44 xl:size-52"
                  />
                  <span className="grid size-11 place-items-center rounded-[14px] bg-white md:size-14 md:rounded-[18px] xl:size-16">
                    <t.icon className="size-5 md:size-7 xl:size-8" aria-hidden />
                  </span>
                  <span className="mt-auto block pt-4 text-[18px] leading-[1.15] font-[800] tracking-[-0.01em] md:text-[22px] xl:text-[26px]">
                    {t.title}
                  </span>
                  <span className="mt-1 flex items-end justify-between gap-2">
                    <span className="text-[14px] leading-snug font-medium md:text-[16px] xl:text-[18px]">
                      {t.text}
                    </span>
                    <ArrowRight
                      className="size-6 shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transition-none max-md:hidden"
                      aria-hidden
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 md:mt-4">
            <Promo2027 />
          </div>
        </div>
      </div>
    </section>
  );
}
