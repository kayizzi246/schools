'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BookOpen, ChevronDown, GraduationCap, School } from 'lucide-react';
import type { Category } from '@edu/shared';
import { SearchBar, TAB_COPY } from './search-bar';

const OPTIONS: { id: Category; label: string; Icon: typeof School }[] = [
  { id: 'schools', label: 'Schools', Icon: School },
  { id: 'institutions', label: 'Universities & Colleges', Icon: GraduationCap },
  { id: 'materials', label: 'E-Learning', Icon: BookOpen },
];

/** Home hero search: category picker, "What", "Where" and Search in one glowing bar, quick chips below. */
export function HeroSearch() {
  const [cat, setCat] = useState<Category>('schools');
  const Icon = OPTIONS.find((o) => o.id === cat)!.Icon;

  const picker = (
    <label className="relative block">
      <span className="sr-only">What are you looking for?</span>
      <Icon
        className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-white/80"
        aria-hidden
      />
      <select
        value={cat}
        onChange={(e) => setCat(e.target.value as Category)}
        className="min-h-12 w-full appearance-none truncate rounded-full border border-white/10 bg-white/[0.07] pr-10 pl-11 text-[14px] font-semibold text-white hover:bg-white/[0.12] [&_option]:text-ink"
      >
        {OPTIONS.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-white/80"
        aria-hidden
      />
    </label>
  );

  return (
    <div className="mx-auto mt-10 max-w-5xl text-left">
      <SearchBar key={cat} category={cat} glow leading={picker} />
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
