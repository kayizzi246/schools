'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Category } from '@edu/shared';
import { CategoryPicker } from './category-picker';
import { SearchBar, TAB_COPY } from './search-bar';

/** Home hero search: category dropdown, "What", "Where" and Search in one glowing bar, quick chips below. */
export function HeroSearch() {
  const [cat, setCat] = useState<Category>('schools');
  return (
    <div className="mx-auto mt-10 max-w-5xl text-left">
      <SearchBar category={cat} glow leading={<CategoryPicker value={cat} onChange={setCat} />} />
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {TAB_COPY[cat].chips.map((c) => (
          <Link
            key={c.label}
            href={`/search?${new URLSearchParams({ category: cat, ...c.params })}`}
            className="inline-flex min-h-9 items-center rounded-full border border-white/20 px-3 text-sm text-white/90 hover:border-white/40 hover:bg-white/10"
          >
            {c.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
