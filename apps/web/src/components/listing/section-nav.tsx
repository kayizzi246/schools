'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export function SectionNav({ sections }: { sections: { id: string; label: string }[] }) {
  const [active, setActive] = useState(sections[0]?.id);
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActive(vis.target.id);
      },
      { rootMargin: '-120px 0px -60% 0px' },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [sections]);
  return (
    <nav
      aria-label="On this page"
      className="sticky top-16 z-20 -mx-4 overflow-x-auto bg-page/90 px-4 py-2 backdrop-blur md:mx-0 md:rounded-full md:border md:border-line md:bg-white/90 md:p-1.5 md:shadow-[0_8px_24px_-16px_rgba(9,30,108,.35)]"
    >
      <ul className="flex gap-1">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? 'location' : undefined}
              className={cn(
                'inline-flex min-h-10 items-center rounded-full px-4 text-[14px] font-semibold whitespace-nowrap transition-colors',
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
