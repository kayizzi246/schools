import type { SiteContent } from '@edu/shared';
import { HeroSearch } from '@/components/search/search-box';
import { Directory } from './directory';
import { HeroIcons } from './hero-icons';
import { ListSchoolButton } from './list-school-button';

/**
 * Home hero, black and green (owner's reference, 2026-12-12): a near-black band with soft green light at the sides,
 * the title ("right school" in light green with a hand-drawn orange stroke; owner
 * 2026-12-14 "redesign the words, smaller") and subtitle, then the directory as a dark panel.
 * The words come from Dashboard → Website (owner, 2026-12-19).
 */
export function Hero({ content }: { content: SiteContent }) {
  return (
    <section className="relative isolate -mt-[var(--header-h)] bg-hero pt-[var(--header-h)] text-white">
      <HeroIcons />
      <div className="container-page pt-10 pb-12 md:pt-14 md:pb-16 lg:pt-20 lg:pb-20">
        <div className="mx-auto text-center">
          <h1 className="text-[29px] leading-[1.1] font-[800] tracking-[-0.02em] text-balance text-white sm:text-[34px] lg:text-[42px] xl:text-[48px]">
            {content.heroBefore}{' '}
            <span className="relative inline-block whitespace-nowrap text-[#6ee7a0]">
              {content.heroHighlight}
              {/* Hand-drawn orange stroke under the words. */}
              <svg
                aria-hidden
                viewBox="0 0 300 14"
                preserveAspectRatio="none"
                className="absolute inset-x-0 -bottom-[0.16em] h-[0.22em] w-full text-orange"
              >
                <path
                  d="M3 9.5C60 3.5 150 1.8 297 6.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>
            </span>{' '}
            {content.heroAfter}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[16px] leading-relaxed text-white/85 md:mt-4 md:text-[18px]">
            <span className="sm:hidden">{content.heroTextPhone}</span>
            <span className="max-sm:hidden">{content.heroText}</span>
          </p>
        </div>

        {/* Many people come with a school's name in mind: the search is the first thing to use. */}
        <HeroSearch category="schools" params={{}} live={false} />
        <ListSchoolButton />

        <div className="mt-6 md:mt-10">
          <Directory />
        </div>
      </div>
    </section>
  );
}
