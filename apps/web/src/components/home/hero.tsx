import { Directory } from './directory';
import { HeroIcons } from './hero-icons';

/**
 * Home hero, black and green (owner's reference, 2026-12-12): a near-black band with soft green light at the sides,
 * a small pill with the year, the title ("right school" in light green with a hand-drawn orange stroke; owner
 * 2026-12-14 "redesign the words, smaller") and subtitle, then the directory as a dark panel.
 */
export function Hero() {
  const year = new Date().getFullYear();

  return (
    <section className="relative isolate -mt-[var(--header-h)] bg-hero pt-[var(--header-h)] text-white">
      <HeroIcons />
      <div className="container-page pt-14 pb-16 md:pt-24 md:pb-28 lg:pt-28 lg:pb-32">
        <div className="mx-auto text-center">
          {/* Small pill above the title: what the site is, and the year. */}
          <p className="inline-flex items-center gap-2 rounded-full bg-white/[.08] py-1 pr-3.5 pl-1 text-[13px] font-semibold text-white ring-1 ring-white/15 md:text-[14px]">
            <span className="rounded-full bg-orange px-2.5 py-0.5 text-[12.5px] font-[800] text-on-orange">
              {year}
            </span>
            Uganda&apos;s verified school guide
          </p>
          <h1 className="mt-4 text-[26px] leading-[1.12] font-[900] text-white sm:text-[32px] lg:text-[40px] xl:text-[46px]">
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
          <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-white/85 md:text-[16.5px]">
            Compare schools, universities and colleges across Uganda, with real fees, reviews and results, all
            checked by our team.
          </p>
        </div>

        <div className="mt-9 md:mt-14">
          <Directory />
        </div>
      </div>
    </section>
  );
}
