import { CLAIM_LIST } from '@/components/layout/claim-list';
import Link from 'next/link';
import { ArrowRight, CircleHelp, GraduationCap, School, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { homeButton, homeCard, homeIcon } from './heading';

type Card = { icon: LucideIcon; title: string; text: string; href: string; button: string };

/** The first card: for parents and students. The home page says "Find a school" higher up already. */
const FIRST: Record<'home' | 'schools' | 'institutions', Card> = {
  home: {
    icon: CircleHelp,
    title: 'New here?',
    text: 'See how to find, compare and call a school.',
    href: '/how-it-works',
    button: 'How it works',
  },
  schools: {
    icon: School,
    title: 'Find a school',
    text: 'Compare fees, category and religion. Free.',
    href: '/schools',
    button: 'See schools',
  },
  institutions: {
    icon: GraduationCap,
    title: 'Find a course',
    text: 'Compare fees, award and duration. Free.',
    href: '/institutions',
    button: 'See courses',
  },
};
const SECOND: Card = {
  icon: School,
  title: 'Do you run a school?',
  text: 'Claim its page or list it free. Parents see your fees and call you.',
  href: '/for-schools',
  button: CLAIM_LIST,
};

/**
 * The end of the home page and of the lists (owner, 2026-12-29: uniform; before: a coloured band with a card inside):
 * two equal cards, one for parents and students, one for schools.
 */
export function HomeCta({ audience = 'schools' }: { audience?: keyof typeof FIRST }) {
  return (
    <section aria-label="What next" className="section-t container-page">
      <ul className="grid gap-3 md:gap-4 lg:grid-cols-2">
        {[FIRST[audience], SECOND].map((c, i) => (
          <li
            key={c.href}
            className={cn(
              homeCard,
              'flex flex-wrap items-center gap-x-4 gap-y-3.5 p-4 sm:flex-nowrap md:gap-5 md:p-6',
            )}
          >
            <span className={homeIcon}>
              <c.icon className="size-6 md:size-7" strokeWidth={1.9} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[19px] leading-tight font-[800] tracking-[-0.02em] text-ink md:text-[23px]">
                {c.title}
              </h2>
              <p className="mt-1 text-[15px] leading-snug text-muted md:text-[16px]">{c.text}</p>
            </div>
            <Link
              href={c.href}
              className={cn(
                homeButton,
                'shrink-0 max-sm:w-full',
                i === 0 && 'bg-navy text-white hover:bg-navy-deep',
              )}
            >
              {c.button} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
