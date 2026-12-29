'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * New Year 2027 pieces shared by the home promo and the For schools page: fireworks, a gold year, a school bus and a
 * countdown. Drawn in SVG and CSS (globals.css: ny-*, promo-*), so there is no animation file or player to download.
 * All of them are decoration (aria-hidden) and stand still with "reduce motion".
 */

/** 1 January 2027, 00:00 in Kampala. */
const NEW_YEAR = Date.UTC(2026, 11, 31, 21);

/** Days left to New Year, counted in the browser (the pages are cached); null until then, 0 or less once it is here. */
export function useDaysToNewYear() {
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => setDays(Math.ceil((NEW_YEAR - Date.now()) / 864e5)), []);
  return days;
}

const RAYS = Array.from({ length: 16 }, (_, i) => i * 22.5);
/** left %, top %, size px, colour, delay s, hidden on phones */
export type Burst = [number, number, number, string, number, boolean?];

export function Fireworks({ bursts }: { bursts: Burst[] }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {bursts.map(([left, top, size, colour, delay, wide]) => (
        <svg
          key={left}
          viewBox="-24 -24 48 48"
          className={cn('ny-burst absolute -translate-x-1/2 -translate-y-1/2', wide && 'max-md:hidden')}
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
  );
}

/** A gold 2027 whose digits hop one after the other while the last one rolls from 6 to 7. */
export function GoldYear({ className }: { className?: string }) {
  return (
    <p
      aria-hidden
      className={cn(className, 'font-heading leading-none font-[900] tracking-[-0.05em] tabular-nums')}
    >
      <span className="inline-flex">
        {['2', '0', '2'].map((d, i) => (
          <span key={i} className="promo-digit" style={{ animationDelay: `${i * 0.14}s` }}>
            <span className="ny-year">{d}</span>
          </span>
        ))}
        <span className="promo-digit" style={{ animationDelay: '0.42s' }}>
          {/* 7, 6, 7: the loop starts and ends on the same number, so it never jumps. */}
          <span className="-mx-[0.1em] block h-[1em] overflow-hidden px-[0.1em]">
            <span className="promo-flip">
              <span>7</span>
              <span>6</span>
              <span>7</span>
            </span>
          </span>
        </span>
      </span>
    </p>
  );
}

/** A road along the bottom of its (relative) parent, with a school bus driving past. Needs about 96px of room. */
export function SchoolBus() {
  return (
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
  );
}
