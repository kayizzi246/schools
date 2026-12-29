'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Quick links to the parts of a long form (owner, 2026-12-28: "advanced and easy to use"): one chip per
 * `FormSection`, sticking to the top; the part on screen is marked. The parts are read from the page itself, so a new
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
  if (parts.length < 3) return null;
  return (
    <nav aria-label="Parts of this page" className="section-jump sticky top-16 z-20 lg:top-0">
      <ul className="flex gap-2 overflow-x-auto p-px [scrollbar-width:none]">
        {parts.map((p, i) => {
          const on = (active || parts[0]!.id) === p.id;
          return (
            <li key={p.id} className="shrink-0">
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
                  'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold whitespace-nowrap ring-1 transition-colors',
                  on
                    ? 'bg-navy text-white ring-transparent'
                    : 'bg-[var(--panel)] text-ink ring-[var(--dash-edge)] hover:bg-[var(--dash-soft)]',
                )}
              >
                <span className="tabular-nums opacity-70">{i + 1}</span> {p.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
