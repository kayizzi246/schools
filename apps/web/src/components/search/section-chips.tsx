'use client';

import Link from 'next/link';
import { ChevronRight, LayoutGrid } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export type Chip = { label: string; href: string; count: number | null; active: boolean; all?: boolean };

/** "All" plus one chip per section with its count; scrolls sideways, with an arrow when there is more. */
export function SectionChips({ chips }: { chips: Chip[] }) {
  const box = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const check = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    check();
    el.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      el.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);
  return (
    <div className="relative flex min-w-0 flex-1 items-center gap-2">
      <ul
        ref={box}
        className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none]"
        aria-label="Sections"
      >
        {chips.map((c) => (
          <li key={c.href} className="shrink-0">
            <Link
              href={c.href}
              aria-current={c.active ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold whitespace-nowrap transition-colors',
                c.active
                  ? 'border-ink bg-ink text-white'
                  : 'border-line bg-white text-ink hover:border-navy/40',
              )}
            >
              {c.all && <LayoutGrid className="size-3.5" aria-hidden />}
              {c.label}
              {c.count !== null && !c.all && (
                <span className={cn('text-[11.5px] font-bold', c.active ? 'text-white/75' : 'text-muted')}>
                  {c.count.toLocaleString()}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      {more && (
        <button
          type="button"
          onClick={() => box.current?.scrollBy({ left: 240, behavior: 'smooth' })}
          className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-white text-ink hover:border-navy/40"
          aria-label="More sections"
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
