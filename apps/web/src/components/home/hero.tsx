import { HeroSearch } from './hero-search';

/**
 * Home hero: a plain deep-green band (`bg-hero`), a short title and subtitle, then the search box with tabs and
 * popular searches. Kept low and simple: no glows, gradient text or drawn underline (owner, 2026-12-12).
 */
export function Hero() {
  const year = new Date().getFullYear();

  return (
    <section className="-mt-[var(--header-h)] bg-hero pt-[var(--header-h)] text-white">
      <div className="container-page pt-8 pb-8 md:pt-12 md:pb-12 xl:max-w-[1400px]">
        <div className="mx-auto text-center">
          <h1 className="text-[26px] leading-tight font-[900] tracking-[-0.01em] text-white sm:text-[32px] md:whitespace-nowrap lg:text-[36px]">
            Compare the best schools in Uganda for {year}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-white/90 md:text-[16.5px]">
            Find and compare verified schools, universities and colleges, with real fees, reviews and results,
            all checked by our team.
          </p>
        </div>

        <div className="mt-6 md:mt-7">
          <HeroSearch />
        </div>
      </div>
    </section>
  );
}
