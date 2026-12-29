import Link from 'next/link';
import { ArrowRight, BookOpen, GraduationCap, HandCoins, School, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { HomeHeading, homeCard, homeIcon } from './heading';

const CARDS: { href: string; title: string; text: string; icon: LucideIcon }[] = [
  { href: '/schools', title: 'Schools', text: 'Daycare to A-Level', icon: School },
  {
    href: '/institutions',
    title: 'Universities & institutes',
    text: 'Courses and fees',
    icon: GraduationCap,
  },
  { href: '/materials', title: 'Past papers & notes', text: 'PLE, UCE, UACE', icon: BookOpen },
  { href: '/bursaries', title: 'Bursaries', text: 'Half or full', icon: HandCoins },
];

/**
 * "Start here" (owner, 2026-12-29: calm and uniform; before: four tiles in yellow, blue, pink and orange): four equal
 * white cards with the same green icon. Fixed links, never loaded from the API: they show also when the site has no
 * listings.
 */
export function ExploreBlocks() {
  return (
    <section aria-labelledby="explore-title" className="section-t container-page">
      <HomeHeading id="explore-title" before="Start" mark="here" />
      <ul className="mt-6 grid grid-cols-2 gap-3 md:mt-8 md:gap-4 lg:grid-cols-4">
        {CARDS.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              className={cn(
                homeCard,
                'group flex h-full min-h-[68px] items-center gap-3 p-3 transition-shadow md:flex-col md:items-stretch md:gap-0 hover:ring-2 hover:ring-[#2a7a4f] focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none md:min-h-[190px] md:p-5',
              )}
            >
              <span className={cn(homeIcon, 'max-md:size-10 max-md:rounded-[12px]')}>
                <t.icon className="size-5 md:size-7" strokeWidth={1.9} aria-hidden />
              </span>
              <span className="block text-[15px] leading-[1.2] font-[800] tracking-[-0.01em] text-ink md:mt-auto md:pt-4 md:text-[21px]">
                {t.title}
              </span>
              <span className="mt-1 flex items-center justify-between gap-2 text-[16px] leading-snug text-muted max-md:hidden">
                {t.text}
                <ArrowRight
                  className="size-5 shrink-0 text-navy transition-transform group-hover:translate-x-1 motion-reduce:transition-none max-md:hidden"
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
