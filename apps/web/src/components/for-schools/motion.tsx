'use client';

import { useDaysToNewYear } from '@/components/home/new-year';

/** The real number of days to New Year; gone by itself on the day. Keeps its line, so nothing jumps when it appears. */
export function NewYearCountdown() {
  const days = useDaysToNewYear();
  if (days !== null && days <= 0) return null;
  return (
    <p className="mt-4 min-h-7 text-[16px] text-balance text-white/90">
      {days !== null && (
        <>
          <strong className="text-[19px] font-[800] text-[#ffd77f] tabular-nums">{days}</strong>{' '}
          {days === 1 ? 'day' : 'days'} to 2027. Be ready for new students.
        </>
      )}
    </p>
  );
}

const line = {
  fill: 'none',
  strokeWidth: 4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

/** Small looping drawing for each step: a form fills in, a tick is drawn, messages pop up (globals.css: step-*). */
export function StepArt({ step }: { step: number }) {
  return (
    <span
      aria-hidden
      className="grid size-16 shrink-0 place-items-center rounded-[18px] bg-ok-bg md:size-24 md:rounded-[24px]"
    >
      <svg viewBox="0 0 64 64" className="size-12 md:size-[72px]">
        {step === 0 && (
          <>
            <rect x="13" y="9" width="38" height="46" rx="6" fill="#fff" stroke="#14532d" strokeWidth="3" />
            <rect x="24" y="5" width="16" height="8" rx="3" fill="#f39c32" />
            {[24, 34, 44].map((y, i) => (
              <path
                key={y}
                d={`M21 ${y}H${43 - i * 5}`}
                {...line}
                stroke="#2a7a4f"
                pathLength={1}
                className="step-draw"
                style={{ animationDelay: `${i * 0.45}s` }}
              />
            ))}
          </>
        )}
        {step === 1 && (
          <>
            <circle
              cx="32"
              cy="32"
              r="22"
              fill="none"
              stroke="#2a7a4f"
              strokeWidth="3"
              className="step-ring"
            />
            <circle cx="32" cy="32" r="22" fill="#14532d" />
            <path d="M22 33l7 7 14-15" {...line} stroke="#fff" pathLength={1} className="step-draw" />
          </>
        )}
        {step === 2 && (
          <>
            <rect x="8" y="10" width="28" height="46" rx="6" fill="#14532d" />
            <rect x="12" y="16" width="20" height="32" rx="2" fill="#fff" />
            <g className="step-pop">
              <path d="M26 12h26a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H36l-6 5v-5h-4z" fill="#f39c32" />
              <path d="M34 21h14" {...line} strokeWidth={3} stroke="#fff" />
            </g>
            <g className="step-pop" style={{ animationDelay: '0.7s' }}>
              <path
                d="M30 37h20a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5v4l-5-4H30a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z"
                fill="#2a7a4f"
              />
              <path d="M34 44h12" {...line} strokeWidth={3} stroke="#fff" />
            </g>
          </>
        )}
      </svg>
    </span>
  );
}
