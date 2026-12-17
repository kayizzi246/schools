import Link from 'next/link';
import { ArrowRight, BookOpen, GraduationCap, HandCoins, School, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Promo2027 } from './promo-2027';

/** One strong, plain colour per tile (owner, 2026-12-14), deep text in the same family. */
const TILES: { href: string; title: string; text: string; icon: LucideIcon; tone: string }[] = [
  {
    href: '/schools',
    title: 'Schools',
    text: 'Nursery to A-Level',
    icon: School,
    tone: 'bg-[#facc15] text-[#422006]',
  },
  {
    href: '/institutions',
    title: 'Universities & colleges',
    text: 'Courses, tuition and intakes',
    icon: GraduationCap,
    tone: 'bg-[#38bdf8] text-[#082f49]',
  },
  {
    href: '/materials',
    title: 'Past papers & notes',
    text: 'From verified teachers',
    icon: BookOpen,
    tone: 'bg-[#f472b6] text-[#500724]',
  },
  {
    href: '/bursaries',
    title: 'Bursaries',
    text: 'Help with school fees',
    icon: HandCoins,
    tone: 'bg-[#fb923c] text-[#431407]',
  },
];

/**
 * Under the home hero (owner, 2026-12-15: "feels congested, I want something clear and simple"): four large tiles, each
 * one link with an icon, a title and one line, then the 2027 promo. Real listings are in the ranking further down.
 */
export function ExploreBlocks() {
  return (
    // An off-white band behind the strong tiles, the same as on the profile pages (owner, 2026-12-15).
    <section aria-labelledby="explore-title" className="bg-[#f8f7f3] py-8 md:py-12">
      <div className="container-page">
        <h2
          id="explore-title"
          className="text-center text-[25.5px] leading-[1.15] font-[900] tracking-[-0.02em] text-[#111111] md:text-[34px]"
        >
          What are you looking for?
        </h2>
        {/* Larger since 2026-12-17 (owner: "make it bigger"); it was 1200px with lower tiles. */}
        <div className="mx-auto max-w-[1480px]">
          <ul className="mt-5 grid grid-cols-2 gap-3 md:mt-8 md:gap-5 lg:grid-cols-4">
            {TILES.map((t) => (
              <li key={t.href}>
                <Link
                  href={t.href}
                  className={cn(
                    'group relative isolate flex h-full min-h-[180px] flex-col overflow-hidden rounded-[24px] p-4 transition-transform duration-300 hover:-translate-y-1 focus-visible:ring-4 focus-visible:ring-navy/50 focus-visible:outline-none motion-reduce:transition-none md:min-h-[230px] md:p-6 xl:min-h-[260px] xl:p-7',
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
                  <span className="mt-auto block pt-5 text-[18.5px] leading-[1.15] font-[800] tracking-[-0.01em] md:text-[22.5px] xl:text-[27px]">
                    {t.title}
                  </span>
                  <span className="mt-1 flex items-end justify-between gap-2">
                    <span className="text-[14.5px] leading-snug font-medium md:text-[16.5px] xl:text-[18.5px]">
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
          <Promo2027 />
        </div>
      </div>
    </section>
  );
}
