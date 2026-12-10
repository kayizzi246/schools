import { Directory } from './directory';
import { HeroSearch } from '@/components/search/hero-search';
import { GlowBg } from '@/components/layout/glow-bg';

/**
 * Home hero (owner's reference): warm near-black `#100e0f` with soft green glows at the sides. Centred title,
 * subtitle, the search and the "Browse the directory" panel.
 */
export function Hero() {
  const year = new Date().getFullYear();

  return (
    <section className="relative isolate -mt-[var(--header-h)] overflow-hidden bg-[#100e0f] pt-[var(--header-h)] text-white">
      <GlowBg />
      <div className="container-page pt-11 pb-12 md:pt-16 md:pb-18 xl:max-w-[1400px]">
        <div className="mx-auto text-center">
          <h1 className="text-[26px] leading-[1.2] font-[900] tracking-[-0.01em] text-white sm:text-[34px] lg:text-[clamp(30px,2.7vw,40px)] lg:whitespace-nowrap">
            Compare the{' '}
            <span className="bg-[linear-gradient(90deg,#5fc48a,#b9f2cf)] bg-clip-text text-transparent">
              Best Schools
            </span>{' '}
            in Uganda{' '}
            <span className="relative inline-block whitespace-nowrap">
              for <span className="text-[#ffc46e]">{year}</span>
              {/* Orange hand-drawn swoosh under the year. */}
              <svg
                aria-hidden
                viewBox="0 0 120 12"
                preserveAspectRatio="none"
                className="absolute -bottom-2 left-[38%] h-[10px] w-[62%] text-orange"
              >
                <path
                  d="M2 9 C 30 2, 70 2, 118 7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[15.5px] leading-[1.6] text-white/85 md:text-[17px]">
            Find and compare verified schools, universities and colleges, with real fees, reviews and results,
            all checked by our team.
          </p>
        </div>

        <HeroSearch chips={false} className="mt-7 max-w-4xl md:mt-8" />

        <div className="mt-7 md:mt-9">
          <Directory />
        </div>
      </div>
    </section>
  );
}
