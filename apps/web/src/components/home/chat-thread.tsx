'use client';

import { useEffect, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

const MESSAGES = [
  { from: 'parent', text: 'Hello! Do you have places in P.4 for next year?' },
  { from: 'school', text: 'Yes. Interviews are on 12 January. You can apply online.' },
  { from: 'parent', text: 'Great, we will visit on Saturday.', time: '10:42' },
] as const;

/** Steps: typing → message, three times; hold, then start again. */
const SHOWN = [0, 1, 1, 2, 2, 3, 3, 3, 3, 3];
const TYPING = [0, -1, 1, -1, 2, -1, -1, -1, -1, -1];

/**
 * The home chat card's conversation, played like a real chat (owner, 2026-12-14 "make this animate"): a typing bubble,
 * then the message slides in, for each of the three messages; it holds, then plays again. Every bubble keeps its
 * space from the start, so the card never changes height. Still (all messages shown) with reduced motion.
 */
export function ChatThread() {
  const [step, setStep] = useState(SHOWN.length - 1);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setStep(0);
    const t = setInterval(() => setStep((s) => (s + 1) % SHOWN.length), 1100);
    return () => clearInterval(t);
  }, []);
  const shown = SHOWN[step]!;
  const typing = TYPING[step]!;

  return (
    <ul className="mt-3 flex-1 space-y-1.5 text-[12px] leading-snug" aria-hidden>
      {MESSAGES.map((m, i) => {
        const school = m.from === 'school';
        return (
          <li key={i} className={cn('relative w-fit max-w-[88%]', school && 'ml-auto')}>
            <div
              className={cn(
                'rounded-[12px] px-3 py-2 shadow-sm transition-all duration-500 ease-out motion-reduce:transition-none',
                school ? 'rounded-br-[4px] bg-[#0369a1] text-white' : 'rounded-bl-[4px] bg-white text-ink',
                'time' in m && 'flex items-end gap-1.5',
                i < shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
              )}
            >
              {m.text}
              {'time' in m && (
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] text-muted">
                  {m.time} <CheckCheck className="size-3 text-[#0369a1]" />
                </span>
              )}
            </div>
            {typing === i && (
              <span
                className={cn(
                  'absolute top-0 inline-flex h-8 items-center gap-1 rounded-[12px] px-3 shadow-sm',
                  school ? 'right-0 rounded-br-[4px] bg-[#0369a1]' : 'left-0 rounded-bl-[4px] bg-white',
                )}
              >
                {[0, 1, 2].map((d) => (
                  <span
                    key={d}
                    className={cn('chat-dot size-1.5 rounded-full', school ? 'bg-white/90' : 'bg-[#8a96a3]')}
                    style={{ animationDelay: `${d * 0.15}s` }}
                  />
                ))}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
