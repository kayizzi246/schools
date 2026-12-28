'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

/** Rolls up to the number once when it appears (dashboard only). Shows it at once with reduced motion. */
export function RollNumber({ value, ms = 900 }: { value: number; ms?: number }) {
  const reduce = useReducedMotion();
  const from = useRef(0);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const start = performance.now();
    const first = from.current;
    let frame = requestAnimationFrame(function step(t) {
      const p = Math.max(0, Math.min(1, (t - start) / ms));
      const now = Math.round(first + (value - first) * (1 - (1 - p) ** 3));
      from.current = now;
      setN(now);
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, ms, reduce]);
  return (
    <>
      <span aria-hidden>{(reduce ? value : n).toLocaleString()}</span>
      <span className="sr-only">{value.toLocaleString()}</span>
    </>
  );
}

/** A bar that fills when it comes into view. Decorative: put the number in text next to it. */
export function FillBar({ value, className, track }: { value: number; className: string; track: string }) {
  const reduce = useReducedMotion();
  const width = `${Math.max(0, Math.min(100, value))}%`;
  return (
    <span aria-hidden className={`block h-2 overflow-hidden rounded-full ${track}`}>
      <motion.span
        className={`block h-full rounded-full ${className}`}
        initial={reduce ? false : { width: 0 }}
        animate={{ width }}
        transition={{ duration: 0.9, delay: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
      />
    </span>
  );
}

/** A semicircle gauge (speedometer): a green→gold→orange arc filled to `value`% (owner, 2026-12-26: Promage look). */
export function GaugeMeter({ value, children }: { value: number; children?: React.ReactNode }) {
  const reduce = useReducedMotion();
  const v = Math.max(0, Math.min(100, value));
  const path = 'M 14 104 A 90 90 0 0 1 194 104';
  return (
    <div className="relative mx-auto w-full max-w-[280px]">
      <svg viewBox="0 0 208 118" className="w-full" aria-hidden>
        <defs>
          <linearGradient id="gauge-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1d6b37" />
            <stop offset="0.55" stopColor="#f7b03f" />
            <stop offset="1" stopColor="#f39c32" />
          </linearGradient>
        </defs>
        <path
          d={path}
          fill="none"
          stroke="var(--dash-edge, #e7ddcf)"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <motion.path
          d={path}
          fill="none"
          stroke="url(#gauge-grad)"
          strokeWidth="16"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          initial={reduce ? false : { strokeDashoffset: 100 }}
          animate={{ strokeDashoffset: 100 - v }}
          transition={{ duration: 1, delay: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0.5 flex flex-col items-center text-center">{children}</div>
    </div>
  );
}

/** Rings inside each other that fill up, the first one outside. Decorative. */
export function Rings({
  rings,
  size = 168,
  stroke = 13,
  children,
}: {
  rings: { value: number; color: string }[];
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg aria-hidden viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90">
        {rings.map((r, i) => {
          const radius = size / 2 - stroke / 2 - i * (stroke + 4);
          const v = Math.max(0, Math.min(1, r.value));
          return (
            <g key={i} fill="none" stroke={r.color} strokeWidth={stroke}>
              <circle cx={size / 2} cy={size / 2} r={radius} opacity={0.2} />
              {v > 0 && (
                <motion.circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  strokeLinecap="round"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: v }}
                  transition={{ duration: 1.1, delay: 0.15 + i * 0.15, ease: [0.2, 0.8, 0.2, 1] }}
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

const COLORS = ['#f39c32', '#6ee7a0', '#ffe08a', '#7cc4ff', '#ff9db0'];
/** One short burst of paper over its parent (which must be relative). Nothing with reduced motion. */
export function Confetti() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {Array.from({ length: 36 }, (_, i) => {
        const spread = ((i * 37) % 100) - 50;
        return (
          <motion.span
            key={i}
            className="absolute top-[45%] left-1/2 h-3 w-1.5 rounded-[2px]"
            style={{ background: COLORS[i % COLORS.length] }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
            animate={{
              x: spread * 9,
              y: [0, -90 - ((i * 53) % 110), 260],
              opacity: [1, 1, 0],
              rotate: (i % 2 ? 1 : -1) * 540,
            }}
            transition={{ duration: 1.9 + (i % 5) * 0.18, ease: 'easeOut', times: [0, 0.35, 1] }}
          />
        );
      })}
    </div>
  );
}
