'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Quick links to the parts of a long form (owner, 2026-12-28; one tidy bar since 2026-12-29): one step per
 * `FormSection`, all in one white bar that sticks to the top. They share the width when there is room; on phones the
 * bar scrolls sideways and keeps the step on screen in the middle. The parts are read from the page itself, so a new
 * section shows up here by itself.
 */
export function SectionJump({
  watch,
  of = 'form-section',
}: {
  watch?: unknown;
  of?: 'form-section' | 'part';
}) {
  const [parts, setParts] = useState<{ id: string; title: string }[]>([]);
  const [active, setActive] = useState('');
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // Once per id: while the page still streams in, its parts can be in the document twice.
    const els = [...document.querySelectorAll<HTMLElement>(`[data-${of}]`)].filter(
      (e) => document.getElementById(e.id) === e,
    );
    setParts(els.map((e) => ({ id: e.id, title: e.getAttribute(`data-${of}`)! })));
    const io = new IntersectionObserver(
      (seen) => {
        const on = seen.find((x) => x.isIntersecting);
        if (on) setActive(on.target.id);
      },
      { rootMargin: '-20% 0px -70% 0px' },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [watch, of]);
  // Only the bar moves, never the page.
  useEffect(() => {
    const ul = row.current;
    const on = ul?.querySelector<HTMLElement>('[aria-current]')?.parentElement;
    if (ul && on)
      ul.scrollTo({ left: on.offsetLeft - (ul.clientWidth - on.clientWidth) / 2, behavior: 'smooth' });
  }, [active, parts]);
  if (parts.length < 3) return null;
  return (
    <nav aria-label="Parts of this page" className="section-jump sticky top-16 z-20 lg:top-0">
      <ul
        ref={row}
        className="dash-card relative flex gap-1 overflow-x-auto rounded-[16px] p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {parts.map((p, i) => {
          const on = (active || parts[0]!.id) === p.id;
          return (
            <li key={p.id} className="flex-auto">
              <a
                href={`#${p.id}`}
                aria-current={on ? 'true' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(p.id)?.scrollIntoView({
                    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                  });
                }}
                className={cn(
                  'flex min-h-11 items-center justify-center gap-2 rounded-[11px] px-3 text-[15px] font-semibold whitespace-nowrap transition-colors',
                  on ? 'bg-[#14532d] text-white' : 'text-ink hover:bg-[var(--dash-soft)]',
                )}
              >
                <span
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full text-[13px] font-bold tabular-nums',
                    on ? 'bg-white text-[#14532d]' : 'bg-[var(--dash-soft)] text-muted',
                  )}
                >
                  {i + 1}
                </span>
                {p.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
