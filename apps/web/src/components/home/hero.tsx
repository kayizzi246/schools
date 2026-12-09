import { Directory } from './directory';
import { HeroSearch } from '@/components/search/hero-search';

/**
 * Home hero (owner's reference): warm near-black `#100e0f` with soft green glows at the sides. Centred title,
 * subtitle, the search and the "Browse the directory" panel.
 */
export function Hero() {
  const year = new Date().getFullYear();

  return (
    <section className="relative isolate -mt-[var(--header-h)] overflow-hidden bg-[#100e0f] pt-[var(--header-h)] text-white">
      {/* Green glow at the left and right edges; drifts slowly, still with reduced motion. */}
      <span
        aria-hidden
        className="glow-blob pointer-events-none absolute top-[0%] -left-[140px] -z-10 h-[640px] w-[500px] rounded-full bg-[#22a35a] opacity-60 blur-[120px]"
      />
      <span
        aria-hidden
        className="glow-blob glow-blob-2 pointer-events-none absolute top-[20%] -right-[140px] -z-10 h-[640px] w-[500px] rounded-full bg-[#22a35a] opacity-55 blur-[120px]"
      />
      <div className="container-page pt-9 pb-10 md:pt-12 md:pb-14 xl:max-w-[1400px]">
        <div className="mx-auto text-center">
          <h1 className="text-[30px] leading-[1.15] font-[900] tracking-[-0.015em] text-white sm:text-[42px] lg:text-[clamp(34px,3.4vw,52px)] lg:whitespace-nowrap">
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
          <p className="mx-auto mt-3 max-w-2xl text-[15.5px] leading-[1.6] text-white/85 md:text-[17px]">
            Find and compare verified schools, universities and colleges, with real fees, reviews and results,
            all checked by our team.
          </p>
        </div>

        <HeroSearch chips={false} className="mt-6 max-w-4xl" />

        <div className="mt-6">
          <Directory />
        </div>
      </div>
    </section>
  );
}
