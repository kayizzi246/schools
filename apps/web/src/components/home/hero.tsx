import Link from 'next/link';
import { ArrowRight, BadgeCheck, ChevronRight, HandCoins, Receipt, ShieldCheck, Star } from 'lucide-react';
import { Directory } from './directory';

const POINTS = [
  { icon: ShieldCheck, strong: 'Verified', text: 'schools & universities' },
  { icon: Receipt, strong: 'Real fees', text: 'per term' },
  { icon: Star, strong: 'Parent', text: 'reviews' },
  { icon: BadgeCheck, strong: 'Free', text: 'to search' },
];

/**
 * Home hero, black and green (owner's reference, 2026-12-12): a near-black band with soft green light at the sides,
 * the title and subtitle, a row of short points, a slim bursaries banner, then the directory as a dark panel.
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

        <div className="mt-6 flex flex-col gap-4 overflow-hidden rounded-[18px] border border-white/10 bg-[linear-gradient(100deg,#14532d_0%,#0f3f22_40%,#0a1a10_100%)] p-4 sm:flex-row sm:items-center sm:justify-between md:mt-8 md:p-5">
          <div className="flex items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-[14px] bg-white/10 ring-1 ring-white/15">
              <HandCoins className="size-7 text-[#4ade80]" aria-hidden />
            </span>
            <div className="text-left">
              <p className="text-[13.5px] text-white/80">Help with school fees</p>
              <p className="text-[20px] leading-tight font-[900] md:text-[24px]">
                Bursaries and scholarships <span className="text-[#4ade80]">for {year}</span>
              </p>
            </div>
          </div>
          <Link
            href="/bursaries"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-5 text-[14.5px] font-bold text-[#0f3f22] hover:bg-white/90 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
          >
            See bursaries <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="mt-4">
          <Directory />
        </div>
      </div>
    </section>
  );
}
