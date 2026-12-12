import Link from 'next/link';
import { BadgeCheck, ChevronRight, Receipt, ShieldCheck, Star } from 'lucide-react';
import { Directory } from './directory';

const POINTS = [
  { icon: ShieldCheck, strong: 'Verified', text: 'schools & universities' },
  { icon: Receipt, strong: 'Real fees', text: 'per term' },
  { icon: Star, strong: 'Parent', text: 'reviews' },
  { icon: BadgeCheck, strong: 'Free', text: 'to search' },
];

/**
 * Home hero, black and green (owner's reference, 2026-12-12): a near-black band with soft green light at the sides,
 * the title and subtitle, a row of short points, then the directory as a dark panel.
 */
export function Hero() {
  const year = new Date().getFullYear();

  return (
    <section
      className="-mt-[var(--header-h)] bg-[#060c08] pt-[var(--header-h)] text-white"
      style={{
        backgroundImage:
          'radial-gradient(55% 70% at 0% 60%, rgba(34,139,74,.38), transparent 70%), radial-gradient(45% 60% at 100% 20%, rgba(34,139,74,.30), transparent 70%), radial-gradient(40% 40% at 50% 100%, rgba(20,83,45,.45), transparent 75%)',
      }}
    >
      <div className="container-page pt-8 pb-10 md:pt-12 md:pb-14 xl:max-w-[1400px]">
        <div className="mx-auto text-center">
          <h1 className="text-[26px] leading-tight font-[900] tracking-[-0.01em] text-white sm:text-[32px] md:whitespace-nowrap lg:text-[38px]">
            Compare the best schools in Uganda for {year}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-white/85 md:text-[16.5px]">
            Find and compare verified schools, universities and colleges, with real fees, reviews and results,
            all checked by our team.
          </p>

          <ul className="mt-5 flex flex-wrap justify-center gap-2">
            {POINTS.map(({ icon: Icon, strong, text }) => (
              <li
                key={strong}
                className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/10 bg-white/[.05] px-3.5 text-[13.5px] text-white/85"
              >
                <Icon className="size-4 text-[#4ade80]" aria-hidden />
                <span>
                  <strong className="font-bold text-white">{strong}</strong> {text}
                </span>
              </li>
            ))}
            <li>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/10 bg-white/[.05] px-3.5 text-[13.5px] text-white/85 hover:bg-white/10 hover:text-white"
              >
                <span className="grid size-5 place-items-center rounded-full ring-1 ring-[#4ade80]">
                  <ChevronRight className="size-3.5 text-[#4ade80]" aria-hidden />
                </span>
                How we check listings
              </Link>
            </li>
          </ul>
        </div>

        <div className="mt-6 md:mt-8">
          <Directory />
        </div>
      </div>
    </section>
  );
}
