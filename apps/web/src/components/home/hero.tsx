import { Directory } from './directory';
import { HeroIcons } from './hero-icons';

/**
 * Home hero, black and green (owner's reference, 2026-12-12): a near-black band with soft green light at the sides,
 * the title ("right school" in light green with a hand-drawn orange stroke; owner
 * 2026-12-14 "redesign the words, smaller") and subtitle, then the directory as a dark panel.
 */
export function Hero() {
  return (
    <section className="relative isolate -mt-[var(--header-h)] bg-hero pt-[var(--header-h)] text-white">
      <HeroIcons />
      <div className="container-page pt-16 pb-20 md:pt-24 md:pb-28 lg:pt-28 lg:pb-32">
        <div className="mx-auto text-center">
          <h1 className="text-[26px] leading-[1.12] font-[900] text-white sm:text-[32px] lg:text-[40px] xl:text-[46px]">
            Find the{' '}
            <span className="relative inline-block whitespace-nowrap text-[#6ee7a0]">
              right school
              {/* Hand-drawn orange stroke under the words. */}
              <svg
                aria-hidden
                viewBox="0 0 300 14"
                preserveAspectRatio="none"
                className="absolute inset-x-0 -bottom-[0.18em] h-[0.26em] w-full text-orange"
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
            for <span className="whitespace-nowrap">your child</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[14.5px] leading-relaxed text-white/85 md:text-[16.5px]">
            <span className="sm:hidden">Real fees, reviews and results, checked by our team.</span>
            <span className="max-sm:hidden">
              Compare schools, universities and colleges across Uganda, with real fees, reviews and results,
              all checked by our team.
            </span>
          </p>
        </div>

        <div className="mt-9 md:mt-12">
          <Directory />
        </div>
      </div>
    </section>
  );
}
