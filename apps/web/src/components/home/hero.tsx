import ShinyText from '@/components/react-bits/ShinyText';
import { HeroSearch } from '@/components/search/hero-search';
import { Directory } from './directory';

/**
 * Home hero on a dark band: centred headline, search, then one panel with the directory (types of schools,
 * institutions and materials).
 */
export function Hero() {
  const year = new Date().getFullYear();

  return (
    // Slides up under the see-through header (93px: 56 + 36 + the 1px edge), so the glow reaches the top.
    <section className="relative isolate -mt-[93px] overflow-hidden bg-[#0b0910] pt-[93px] text-white">
      {/* Soft purple light coming in from both edges, strongest low on the
          left and high on the right; the middle stays near-black so the
          words read cleanly. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: [
            'radial-gradient(38% 70% at 0% 75%, rgba(124, 58, 237, 0.42), transparent 70%)',
            'radial-gradient(30% 55% at 100% 15%, rgba(168, 85, 247, 0.28), transparent 70%)',
            'radial-gradient(40% 40% at 50% 0%, rgba(147, 51, 234, 0.10), transparent 75%)',
          ].join(', '),
        }}
      />
      <div className="container-page pt-8 pb-10 md:pt-12 md:pb-12">
        <div className="mx-auto max-w-5xl text-center">
          <h1 className="text-[30px] leading-[1.1] font-extrabold tracking-tight text-white md:text-[36px] lg:whitespace-nowrap xl:text-[40px]">
            Search the best schools in Uganda,{' '}
            <ShinyText
              text={String(year)}
              color="#f39c32"
              shineColor="#ffffff"
              speed={2.4}
              delay={2.5}
              shineWidth={30}
            />
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-white/80 md:text-[17.5px]">
            Verified schools, universities, colleges and study materials, with fees, reviews and admissions in
            one place. Every listing is checked by our team before it goes live.
          </p>
        </div>

        <HeroSearch tone="dark" className="mt-6" />

        {/* Gradient border (orange into purple) around a deep plum panel. */}
        <section
          aria-labelledby="directory"
          className="mt-8 rounded-[18px] bg-[linear-gradient(120deg,#f39c32,#c084fc_45%,#7c3aed)] p-px shadow-[0_10px_40px_-12px_rgb(124_58_237/.45)]"
        >
          <div className="rounded-[17px] bg-[linear-gradient(180deg,#2a1631_0%,#1d1023_55%,#170c1c_100%)] p-2.5 sm:p-3">
            <div className="p-1.5 sm:p-2">
              <Directory />
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
