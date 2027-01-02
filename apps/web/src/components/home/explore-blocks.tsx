import Link from 'next/link';
import { ArrowRight, BookOpen, GraduationCap, HandCoins, School, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { HomeHeading } from './heading';

/** One strong, plain colour per tile, deep text in the same family (owner, 2026-12-14; back on 2026-12-29). */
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
 * "Start here": four coloured tiles, each one link with an icon, a title and one line. The owner tried them in white
 * and wanted the colours back (2026-12-29); heading, width, corners and distances are those of the whole page
 * (heading.tsx). Fixed links, never loaded from the API: they show also when the site has no listings.
 */
export function ExploreBlocks() {
  return (
    <section aria-labelledby="explore-title" className="section-t container-page">
      <HomeHeading id="explore-title" before="Start" mark="here" />
      <ul className="mt-3.5 grid grid-cols-2 gap-2.5 md:mt-5 md:gap-3 lg:grid-cols-4">
        {TILES.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              className={cn(
                'group relative isolate flex h-full min-h-[112px] flex-col overflow-hidden rounded-[20px] p-3.5 transition-transform duration-300 hover:-translate-y-1 focus-visible:ring-4 focus-visible:ring-navy/50 focus-visible:outline-none motion-reduce:transition-none md:min-h-[150px] md:p-4',
                t.tone,
              )}
            >
              {/* The same icon, very large and faint, turns a little under the pointer. */}
              <t.icon
                aria-hidden
                strokeWidth={1.25}
                className="absolute -right-5 -bottom-6 -z-10 size-24 opacity-[0.14] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6 motion-reduce:transition-none md:-right-6 md:-bottom-8 md:size-36"
              />
              <span className="grid size-10 place-items-center rounded-[12px] bg-white md:size-12 md:rounded-[14px]">
                <t.icon className="size-5 md:size-6" aria-hidden />
              </span>
              <span className="mt-auto block pt-2 text-[16px] leading-[1.15] font-[800] tracking-[-0.01em] md:text-[23px]">
                {t.title}
              </span>
              <span className="mt-1 flex items-end justify-between gap-2">
                <span className="text-[14px] leading-snug font-medium md:text-[16.5px]">{t.text}</span>
                <ArrowRight
                  className="size-6 shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transition-none max-md:hidden"
                  aria-hidden
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
