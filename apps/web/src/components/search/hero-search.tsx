'use client';

import Link from 'next/link';
import { searchHref } from '@/lib/search-url';
import { useState } from 'react';
import type { Category } from '@edu/shared';
import { cn } from '@/lib/utils';
import { CategoryPicker } from './category-picker';
import { SearchBar, TAB_COPY } from './search-bar';

/** Home hero search: category dropdown, "What", "Where" and Search in one glowing bar, quick chips below. */
export function HeroSearch({
  tone = 'dark',
  chips = true,
  className,
}: {
  tone?: 'dark' | 'light';
  /** Quick chips under the bar (the home page shows big start buttons instead). */
  chips?: boolean;
  className?: string;
}) {
  const [cat, setCat] = useState<Category>('schools');
  return (
    <div className={cn('mx-auto mt-10 max-w-5xl text-left', className)}>
      <SearchBar category={cat} glow leading={<CategoryPicker value={cat} onChange={setCat} />} />
      {chips && (
        <div className={cn('mt-5 flex flex-wrap justify-center gap-2')}>
          {TAB_COPY[cat].chips.map((c) => (
            <Link
              key={c.label}
              href={searchHref({ ...c.params }, cat)}
              className={cn(
                'inline-flex min-h-9 items-center rounded-full border px-3 text-sm',
                tone === 'dark'
                  ? 'border-white/20 text-white/90 hover:border-white/40 hover:bg-white/10'
                  : 'border-navy/15 bg-white/80 font-medium text-navy backdrop-blur-sm hover:border-navy/40 hover:bg-white',
              )}
            >
              {c.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
