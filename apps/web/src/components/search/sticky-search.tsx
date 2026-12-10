'use client';

import Link from 'next/link';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Category } from '@edu/shared';
import { searchHref } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { TAB_COPY } from './search-bar';

export type QuickLink = { label: string; href: string; active: boolean; count?: number | null };

/** Section links first, then the category's popular picks (Boarding, Diplomas, Past papers…) not already there. */
function quickLinks(
  category: Category,
  sections: QuickLink[],
  base: Record<string, string | undefined>,
  current: Record<string, string | undefined>,
): QuickLink[] {
  const seen = new Set(sections.map((l) => l.href));
  const picks = TAB_COPY[category].chips
    .map((c) => ({
      label: c.label,
      href: searchHref({ ...base, ...c.params }, category),
      active: Object.entries(c.params).every(([k, v]) => current[k] === v),
    }))
    .filter((l) => !seen.has(l.href));
  return [...sections, ...picks];
}

/**
 * Search strip that pins under the header once the page's own search bar has scrolled away: one search box,
 * a Filters button (opens the page's filter sheet) and quick links (sections, then popular picks) that scroll sideways.
 */
export function StickySearch({
  category,
  q,
  keep,
  sections,
  base,
  current,
}: {
  category: Category;
  q: string;
  /** Params a new search keeps (place, filters, the section's fixed filter). */
  keep: Record<string, string>;
  /** "All" and the category's sections, with counts. */
  sections: QuickLink[];
  /** Params the popular picks start from (keyword, place, the section's fixed filter). */
  base: Record<string, string | undefined>;
  /** The page's params, to mark the active pick. */
  current: Record<string, string | undefined>;
}) {
  const links = quickLinks(category, sections, base, current);
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [text, setText] = useState(q);
  const marker = useRef<HTMLDivElement>(null);

  useEffect(() => setText(q), [q]);
  useEffect(() => {
    const el = marker.current;
    if (!el) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const headerH =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64;
      setShow(el.getBoundingClientRect().top < headerH);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(searchHref({ ...keep, where: base.where, q: text.trim() || undefined }, category));
  };
  const openFilters = () =>
    document.querySelector<HTMLButtonElement>('[data-testid="filters-button"]')?.click();

  return (
    <>
      {/* Where the page's own search ends: the strip shows once this has passed under the header. */}
      <div ref={marker} aria-hidden />
      <div
        className={cn(
          'container-page fixed inset-x-0 top-[var(--header-h)] z-20 pt-2 transition-[transform,opacity] duration-200',
          show ? 'translate-y-0 opacity-100' : 'invisible -translate-y-3 opacity-0',
        )}
        data-testid="sticky-search"
      >
        <div className="rounded-[14px] bg-white p-2 ring-1 ring-black/5 sm:rounded-[16px]">
          <div className="flex items-center gap-2">
            <form
              role="search"
              aria-label="Search again"
              onSubmit={submit}
              className="flex min-w-0 flex-1 items-center"
            >
              <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-l-[11px] border border-r-0 border-line bg-page pl-3 focus-within:border-[#2a7a4f] focus-within:bg-white">
                <Search className="size-4 shrink-0 text-muted" aria-hidden />
                <span className="sr-only">{TAB_COPY[category].what}</span>
                <input
                  type="search"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={TAB_COPY[category].what}
                  className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
                  enterKeyHint="search"
                />
              </label>
              <button
                type="submit"
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-r-[11px] bg-orange px-3.5 text-[14px] font-bold text-on-orange hover:bg-orange-hover"
              >
                <Search className="size-4 sm:hidden" aria-hidden />
                <span className="max-sm:sr-only">Search</span>
              </button>
            </form>
            <button
              type="button"
              onClick={openFilters}
              className="inline-flex size-11 shrink-0 items-center justify-center gap-2 rounded-[11px] bg-navy text-[14px] font-bold text-white hover:bg-navy-deep sm:w-auto sm:px-4"
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              <span className="max-sm:sr-only">Filters</span>
            </button>
          </div>
          <nav aria-label="Quick links" className="mt-2">
            <ul className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
              {links.map((l) => (
                <li key={l.href + l.label} className="shrink-0">
                  <Link
                    href={l.href}
                    aria-current={l.active ? 'page' : undefined}
                    className={cn(
                      'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold whitespace-nowrap transition-colors',
                      l.active
                        ? 'border-navy bg-navy text-white'
                        : 'border-line bg-white text-ink hover:border-navy/40',
                    )}
                  >
                    {l.label}
                    {l.count != null && (
                      <span
                        className={cn('text-[11.5px] font-bold', l.active ? 'text-white/90' : 'text-muted')}
                      >
                        {l.count.toLocaleString()}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </>
  );
}
