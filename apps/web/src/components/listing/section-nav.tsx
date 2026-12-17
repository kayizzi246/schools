'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export interface NavSection {
  id: string;
  label: string;
  /** A small count shown beside the label in the pill tabs: reviews, fee rows, … */
  count?: number | string;
}

/** Which section is on screen now. */
function useActive(sections: NavSection[]) {
  const [active, setActive] = useState(sections[0]?.id);
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActive(vis.target.id);
      },
      { rootMargin: '-280px 0px -55% 0px' },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [sections]);
  return active;
}

/**
 * On-page navigation, three ways:
 * - bar: the sticky strip (default)
 * - pills: big rounded tabs with a count badge, under the profile header
 * - side: a sticky vertical list beside the content, an orange mark on the current one
 */
export function SectionNav({
  sections,
  variant = 'bar',
  className,
}: {
  sections: NavSection[];
  variant?: 'bar' | 'pills' | 'side';
  className?: string;
}) {
  const active = useActive(sections);

  if (variant === 'pills')
    return (
      <nav
        aria-label="Sections"
        className={cn('-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:-mx-4 md:px-4', className)}
      >
        <ul className="flex gap-2.5">
          {sections.map((s) => {
            const on = active === s.id;
            return (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  aria-current={on ? 'location' : undefined}
                  className={cn(
                    'inline-flex h-11 items-center gap-2 rounded-full border px-5 text-[16.5px] font-bold whitespace-nowrap transition-[background-color,border-color,color,transform] duration-200 active:scale-[.97]',
                    on
                      ? 'border-navy bg-navy text-white'
                      : 'border-line bg-white text-ink hover:border-navy/30 hover:text-navy',
                  )}
                >
                  {s.label}
                  {s.count !== undefined && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[14px] font-bold tabular-nums',
                        on ? 'bg-orange text-on-orange' : 'bg-orange/15 text-orange-text',
                      )}
                    >
                      {s.count}
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    );

  if (variant === 'side')
    return (
      <nav
        aria-label="On this page"
        className={cn('sticky top-[calc(var(--header-offset)+16px+var(--strip-h,0px))]', className)}
      >
        <ul className="space-y-0.5 border-l border-line">
          {sections.map((s) => {
            const on = active === s.id;
            return (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  aria-current={on ? 'location' : undefined}
                  className={cn(
                    '-ml-px flex min-h-10 items-center border-l-2 pl-4 text-[16.5px] transition-colors duration-200',
                    on
                      ? 'border-orange font-bold text-ink'
                      : 'border-transparent font-medium text-muted hover:border-navy/30 hover:text-ink',
                  )}
                >
                  {s.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    );

  return (
    <nav
      aria-label="On this page"
      className="sticky top-[var(--header-offset)] z-20 -mx-4 overflow-x-auto bg-page px-4 py-2 md:mx-0 md:border md:border-line md:bg-white/90 md:p-1.5"
    >
      <ul className="flex gap-1">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? 'location' : undefined}
              className={cn(
                'inline-flex min-h-10 items-center px-4 text-[15.5px] font-semibold whitespace-nowrap transition-colors',
                active === s.id ? 'bg-navy text-white' : 'text-muted hover:bg-page hover:text-ink',
              )}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
