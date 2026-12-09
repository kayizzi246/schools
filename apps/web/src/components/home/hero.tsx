import ShinyText from '@/components/react-bits/ShinyText';
import { GlowBand } from '@/components/layout/glow-band';
import { HeroSearch } from '@/components/search/hero-search';
import { Directory } from './directory';
import { QuickStart } from './quick-start';

/**
 * Home hero on a white band with soft drifting light: centred headline, search, big start buttons, then one frosted
 * panel with the full directory (types of schools, institutions and materials; hidden on phones).
 */
export function Hero() {
  const year = new Date().getFullYear();

  return (
    <GlowBand>
      <section className="container-page pt-10 pb-12 md:pt-14 md:pb-14">
        <div className="mx-auto max-w-5xl text-center">
          <h1 className="text-[30px] leading-[1.1] font-extrabold tracking-tight text-navy md:text-[36px] lg:whitespace-nowrap xl:text-[40px]">
            Search the best schools in Uganda,{' '}
            <ShinyText
              text={String(year)}
              color="#c96a0a"
              shineColor="#ffd49a"
              speed={2.4}
              delay={2.5}
              shineWidth={30}
            />
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-muted md:text-[17.5px]">
            Verified schools, universities, colleges and study materials, with fees, reviews and admissions in
            one place. Every listing is checked by our team before it goes live.
          </p>
        </div>

        <HeroSearch tone="light" chips={false} className="mt-6" />
        <QuickStart />

        {/* Frosted panel: the lights show through softly behind the tiles. Phones get the big start buttons only. */}
        <section
          aria-labelledby="directory"
          className="mt-8 rounded-[18px] bg-white/65 p-3 ring-1 ring-navy/10 backdrop-blur-md max-sm:hidden sm:p-4"
        >
          <Directory />
        </section>
      </section>
    </GlowBand>
  );
}
