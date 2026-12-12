import { Directory } from './directory';

/**
 * Home hero, black and green (owner's reference, 2026-12-12): a near-black band with soft green light at the sides,
 * the title and subtitle, then the directory as a dark panel.
 */
export function Hero() {
  const year = new Date().getFullYear();

  return (
    <section className="-mt-[var(--header-h)] bg-hero pt-[var(--header-h)] text-white">
      <div className="container-page pt-8 pb-10 md:pt-12 md:pb-14 xl:max-w-[1400px]">
        <div className="mx-auto text-center">
          <h1 className="text-[26px] leading-tight font-[900] tracking-[-0.01em] text-white sm:text-[32px] md:whitespace-nowrap lg:text-[38px]">
            Compare the best schools in Uganda for {year}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-white/85 md:text-[16.5px]">
            Find and compare verified schools, universities and colleges, with real fees, reviews and results,
            all checked by our team.
          </p>
        </div>

        <div className="mt-6 md:mt-8">
          <Directory />
        </div>
      </div>
    </section>
  );
}
