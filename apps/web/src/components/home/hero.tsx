import { Directory } from './directory';
import { HeroIcons } from './hero-icons';

/**
 * Home hero, black and green (owner's reference, 2026-12-12): a near-black band with soft green light at the sides,
 * the title ("best schools" in light green on a highlighter bar, the year on a tilted orange tag; owner 2026-12-12)
 * and subtitle, then the directory as a dark panel.
 */
export function Hero() {
  const year = new Date().getFullYear();

  return (
    <section className="relative isolate -mt-[var(--header-h)] bg-hero pt-[var(--header-h)] text-white">
      <HeroIcons />
      <div className="container-page pt-14 pb-16 md:pt-24 md:pb-28 lg:pt-28 lg:pb-32">
        <div className="mx-auto text-center">
          <h1 className="relative isolate text-[27px] leading-tight font-[900] tracking-[-0.015em] text-white sm:text-[34px] md:whitespace-nowrap lg:text-[44px] xl:text-[56px] 2xl:text-[62px]">
            Compare the{' '}
            <span className="relative inline-block text-[#6ee7a0]">
              best schools
              {/* A soft green bar behind the lower half of the words, like a highlighter. */}
              <span
                aria-hidden
                className="absolute inset-x-[-4px] bottom-[0.08em] -z-10 h-[0.38em] -skew-x-6 rounded-[4px] bg-[#1d6b37]"
              />
            </span>{' '}
            in Uganda for{' '}
            <span className="inline-block -rotate-2 rounded-[10px] bg-orange px-[0.28em] pb-[0.04em] leading-[1.15] text-on-orange">
              {year}
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-white/85 md:text-[16.5px]">
            Find and compare verified schools, universities and colleges, with real fees, reviews and results,
            all checked by our team.
          </p>
        </div>

        <div className="mt-9 md:mt-14">
          <Directory />
        </div>
      </div>
    </section>
  );
}
