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
      className="sticky top-16 z-20 -mx-4 overflow-x-auto border-b border-line bg-page/95 px-4 backdrop-blur md:mx-0 md:px-0"
    >
      <ul className="flex gap-6">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? 'location' : undefined}
              className={cn(
                'inline-block border-b-3 py-3 text-[15px] font-semibold whitespace-nowrap',
                active === s.id ? 'border-orange text-navy' : 'border-transparent text-muted hover:text-ink',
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
