'use client';

import type { SiteContent } from '@edu/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight } from 'lucide-react';

/** [left %, top %, size px, colour, delay s, small screens too]: kept to the sides, away from the words. */
const BURSTS: [number, number, number, string, number, boolean][] = [
  [4, 46, 58, '#ffd27a', 0, true],
  [11, 62, 40, '#7ee2a8', 1.3, false],
  [17, 36, 48, '#ff9d5c', 2.4, false],
  [96, 50, 58, '#ffd27a', 0.8, true],
  [89, 34, 42, '#ff9d5c', 2, false],
  [83, 62, 48, '#7ee2a8', 3, false],
];
const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);
/** [left %, top %, delay s]: gold dust that twinkles. */
const DUST = [
  [2, 24, 0.2],
  [9, 78, 1.1],
  [17, 20, 0.6],
  [25, 70, 1.8],
  [31, 26, 2.3],
  [69, 76, 0.9],
  [75, 22, 1.5],
  [83, 80, 0.4],
  [91, 18, 2.1],
  [98, 74, 1.3],
] as const;

/**
 * Strip above the header in a New Year 2027 style (owner, 2026-12-15): small fireworks and gold dust on deep green, and
 * a gold year whose last number rolls from 6 to 7. The whole line is one link. It always stays: there is no close
 * button. Keep the message true (no invented offers). Home page only (owner, 2026-12-14). Still with reduced motion.
 * The words, and showing it at all, come from Dashboard → Website (owner, 2026-12-19).
 */
export type Strip = Pick<
  SiteContent,
  'stripOn' | 'stripTitle' | 'stripText' | 'stripTextPhone' | 'stripButton'
>;

export function AnnouncementBar({ strip }: { strip: Strip }) {
  if (usePathname() !== '/' || !strip.stripOn) return null;
  return (
    <div className="relative isolate overflow-hidden bg-[linear-gradient(90deg,#0b3a22_0%,#06251a_30%,#06251a_70%,#0b3a22_100%)] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {DUST.map(([left, top, delay]) => (
          <span
            key={left}
            className="ny-dust absolute size-[3px] rounded-full bg-[#ffd27a]"
            style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s` }}
          />
        ))}
        {BURSTS.map(([left, top, size, colour, delay, phone]) => (
          <svg
            key={left}
            viewBox="-24 -24 48 48"
            className={`ny-burst absolute -translate-x-1/2 -translate-y-1/2 ${phone ? '' : 'max-xl:hidden'}`}
            style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, color: colour }}
          >
            {RAYS.map((deg) => (
              <line
                key={deg}
                x1="0"
                y1="-4"
                x2="0"
                y2={deg % 60 ? -17 : -23}
                pathLength={1}
                transform={`rotate(${deg})`}
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                style={{ animationDelay: `${delay}s` }}
              />
            ))}
          </svg>
        ))}
      </div>

      <Link
        href="/register?type=SCHOOL_ADMIN"
        className="group container-page flex min-h-14 items-center justify-center gap-2.5 py-1.5 text-[15px] focus-visible:-outline-offset-4 sm:gap-4 sm:text-[16.5px]"
      >
        <span className="shrink-0 text-[26px] leading-none font-[800] tracking-[-0.03em] tabular-nums sm:text-[31px]">
          <span className="sr-only">2027: </span>
          <span aria-hidden className="inline-flex h-[1em] overflow-hidden">
            <span className="ny-year">202</span>
            <span className="ny-roll">
              <span>6</span>
              <span>7</span>
            </span>
          </span>
        </span>
        <span className="min-w-0 leading-tight">
          <span className="sm:hidden">
            {strip.stripTitle} {strip.stripTextPhone}
          </span>
          <span className="max-sm:hidden">
            <span className="font-[600]">{strip.stripTitle}</span>{' '}
            <span className="lg:hidden">{strip.stripTextPhone}</span>
            <span className="max-lg:hidden">{strip.stripText}</span>
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-orange py-1.5 pr-2.5 pl-3.5 text-[15px] font-[600] text-on-orange transition-colors group-hover:bg-orange-hover max-sm:size-9 max-sm:justify-center max-sm:p-0">
          <span className="max-sm:sr-only">{strip.stripButton}</span>
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
            aria-hidden
          />
        </span>
      </Link>
    </div>
  );
}
