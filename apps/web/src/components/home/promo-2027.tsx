'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/** 1 January 2027, 00:00 in Kampala. */
const NEW_YEAR = Date.UTC(2026, 11, 31, 21);
const RAYS = Array.from({ length: 16 }, (_, i) => i * 22.5);
/** [left %, top %, size px, colour, delay s] */
const BURSTS: [number, number, number, string, number][] = [
  [58, 24, 90, '#ffd27a', 0],
  [94, 30, 120, '#ff9d5c', 1.1],
  [74, 14, 70, '#7ee2a8', 2.1],
];

/**
 * Animated promo for the new school year (owner, 2026-12-15): a gold 2027 whose digits hop one after the
 * other while the last one rolls from 6 to 7, fireworks, and a school bus that drives along the bottom. The countdown is the real number of days to New Year and
 * goes away by itself on the day. No invented offers. With reduced motion everything stands still.
 */
export function Promo2027() {
  // Counted in the browser: the page itself is cached.
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => setDays(Math.ceil((NEW_YEAR - Date.now()) / 864e5)), []);

  return (
    <div className="on-green relative isolate mt-3 flex flex-col overflow-hidden rounded-[28px] bg-[linear-gradient(115deg,#052a1b_0%,#0b3f26_55%,#14532d_100%)] text-white md:mt-5 md:min-h-[380px] xl:min-h-[460px]">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {BURSTS.map(([left, top, size, colour, delay]) => (
          <svg
            key={left}
            viewBox="-24 -24 48 48"
            className="ny-burst absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, color: colour }}
          >
            {RAYS.map((deg, i) => (
              <line
                key={deg}
                x1="0"
                y1="-5"
                x2="0"
                y2={i % 2 ? -16 : -23}
                pathLength={1}
                transform={`rotate(${deg})`}
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                style={{ animationDelay: `${delay}s` }}
              />
            ))}
          </svg>
        ))}
      </div>

      <div className="flex flex-1 flex-col gap-2 px-5 pt-6 pb-24 md:flex-row md:items-center md:justify-between md:gap-10 md:px-10 md:pt-10 md:pb-28 xl:px-16">
        <div className="md:max-w-[520px] xl:max-w-[640px]">
          <h3 className="text-[28px] text-white leading-[1.1] font-[900] tracking-[-0.02em] text-balance md:text-[44px] xl:text-[58px]">
            Start 2027 at the right school
          </h3>
          <p className="mt-3 text-[16.5px] leading-relaxed text-white/85 md:text-[19.5px] xl:mt-5 xl:text-[22.5px]">
            See real fees, read what parents say and ask the school before the new year begins.
          </p>
          <div className="mt-5 flex flex-wrap xl:mt-8 items-center gap-x-5 gap-y-3">
            <Link
              href="/schools"
              className="group inline-flex min-h-12 items-center gap-2 rounded-full bg-orange px-6 text-[16.5px] font-bold xl:min-h-14 xl:px-8 xl:text-[18.5px] text-on-orange hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-white/60 focus-visible:outline-none"
            >
              Find a school
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
                aria-hidden
              />
            </Link>
            {days !== null && days > 0 && (
              <p className="text-[16.5px] text-white/90 xl:text-[19.5px]">
                <strong className="text-[21.5px] font-[800] xl:text-[28px] tabular-nums">{days}</strong>{' '}
                {days === 1 ? 'day' : 'days'} to go
              </p>
            )}
          </div>
        </div>
        <p
          aria-hidden
          className="text-[100px] leading-none font-[900] tracking-[-0.05em] tabular-nums max-md:order-first md:text-[130px] lg:text-[190px] xl:text-[250px]"
        >
          <span className="inline-flex">
            {['2', '0', '2'].map((d, i) => (
              <span key={i} className="promo-digit" style={{ animationDelay: `${i * 0.14}s` }}>
                <span className="ny-year">{d}</span>
              </span>
            ))}
            <span className="promo-digit" style={{ animationDelay: '0.42s' }}>
              {/* 7, 6, 7: the loop starts and ends on the same number, so it never jumps. */}
              <span className="block h-[1em] overflow-hidden">
                <span className="promo-flip">
                  <span>7</span>
                  <span>6</span>
                  <span>7</span>
                </span>
              </span>
            </span>
          </span>
        </p>
      </div>

      {/* Road and school bus. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 h-6 xl:h-8 bg-[#03180f]" />
        <div className="promo-road absolute inset-x-0 bottom-[11px] h-[2px] xl:bottom-[15px]" />
        <div className="promo-bus absolute bottom-[9px] left-0 xl:bottom-[12px]">
          <svg
            viewBox="0 0 120 56"
            className="promo-bus-body h-[52px] w-[112px] md:h-[66px] md:w-[142px] xl:h-[80px] xl:w-[172px]"
          >
            <rect x="2" y="6" width="104" height="38" rx="8" fill="#f9b233" />
            <path d="M92 20h16a8 8 0 0 1 8 8v16H92z" fill="#f9b233" />
            <rect x="2" y="30" width="114" height="4" fill="#7a3d00" />
            {[10, 30, 50, 70].map((x) => (
              <rect key={x} x={x} y="12" width="15" height="13" rx="3" fill="#e8f6ff" />
            ))}
            <rect x="91" y="12" width="13" height="13" rx="3" fill="#e8f6ff" />
            <circle cx="112" cy="38" r="2.5" fill="#fff4c2" />
            {[26, 90].map((x) => (
              <g key={x}>
                <circle cx={x} cy="45" r="9" fill="#111827" />
                <g className="promo-wheel" style={{ transformOrigin: `${x}px 45px` }}>
                  <circle cx={x} cy="45" r="4" fill="#cbd5e1" />
                  <path d={`M${x - 4} 45h8M${x} 41v8`} stroke="#475569" strokeWidth="1.5" />
                </g>
              </g>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}
