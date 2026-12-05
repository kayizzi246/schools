'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Category } from '@edu/shared';
import { cn } from '@/lib/utils';
import { SearchBar, TAB_COPY } from './search-bar';

const TABS: { id: Category; label: string }[] = [
  { id: 'schools', label: 'Schools' },
  { id: 'institutions', label: 'Universities & Colleges' },
  { id: 'materials', label: 'E-Learning' },
];

export function HeroSearch() {
  const [tab, setTab] = useState<Category>('schools');
  return (
    <div>
      <div role="tablist" aria-label="What are you looking for?" className="mt-6 mb-3 flex flex-wrap gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            aria-controls="hero-panel"
            id={`tab-${t.id}`}
            onClick={() => setTab(t.id)}
            className={cn(
              'min-h-11 rounded-[9px] px-4 text-[15px] font-semibold transition-colors',
              tab === t.id ? 'bg-white text-navy' : 'bg-white/10 text-white hover:bg-white/20',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="hero-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        <SearchBar key={tab} category={tab} />
        <div className="mt-4 flex flex-wrap gap-2">
          {TAB_COPY[tab].chips.map((c) => (
            <Link
              key={c.label}
              href={`/search?${new URLSearchParams({ category: tab, ...c.params })}`}
              className="inline-flex min-h-9 items-center rounded-full border border-white/35 px-3 text-sm text-white hover:bg-white/10"
            >
              {c.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
