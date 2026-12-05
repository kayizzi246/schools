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

/** Home search with category tabs. tone="light" sits on a white hero, "dark" on navy. */
export function HeroSearch({ tone = 'dark' }: { tone?: 'light' | 'dark' }) {
  const light = tone === 'light';
  const [tab, setTab] = useState<Category>('schools');
  return (
    <div>
      <div
        role="tablist"
        aria-label="What are you looking for?"
        className="mt-6 mb-3 flex flex-wrap justify-center gap-1"
      >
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
              'min-h-11 rounded-[9px] px-4 text-[14px] font-semibold transition-colors',
              light
                ? tab === t.id
                  ? 'bg-navy text-white'
                  : 'border border-line bg-white text-ink hover:bg-page'
                : tab === t.id
                  ? 'bg-white text-navy'
                  : 'bg-white/10 text-white hover:bg-white/20',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="hero-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        <SearchBar key={tab} category={tab} stacked />
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {TAB_COPY[tab].chips.map((c) => (
            <Link
              key={c.label}
              href={`/search?${new URLSearchParams({ category: tab, ...c.params })}`}
              className={cn(
                'inline-flex min-h-9 items-center rounded-full border px-3 text-sm',
                light
                  ? 'border-line bg-white text-ink hover:bg-page'
                  : 'border-white/35 text-white hover:bg-white/10',
              )}
            >
              {c.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
