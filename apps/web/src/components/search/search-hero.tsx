import Link from 'next/link';
import type { Category } from '@edu/shared';
import { CATEGORY_PATH, type Section } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { SearchBar } from './search-bar';

export const CATEGORY_HEADING: Record<Category, { tab: string; title: string; sub: string }> = {
  schools: {
    tab: 'Schools',
    title: 'Find a school',
    sub: 'Nursery, primary and secondary schools across Uganda, checked by our team.',
  },
  institutions: {
    tab: 'Universities & colleges',
    title: 'Universities & colleges',
    sub: 'Programmes and courses at universities, colleges and institutes, with tuition and intakes.',
  },
  materials: {
    tab: 'E-Learning',
    title: 'E-Learning materials',
    sub: 'Notes, past papers, revision guides, e-books and video lessons from verified teachers.',
  },
};

/**
 * Blue band on top of every search page: a switch between the three directories, the page title and one search
 * bar. A search here stays on this page (section pages keep their fixed filter, other filters are kept too).
 */
export function SearchHero({
  category,
  section,
  q,
  where,
  keep,
}: {
  category: Category;
  section: Section | null;
  q: string;
  where: string;
  /** Params a new search keeps (filters, sort, the section's fixed filter). */
  keep: Record<string, string>;
}) {
  const head = CATEGORY_HEADING[category];
  return (
    <div className="relative isolate overflow-hidden bg-[linear-gradient(135deg,#1747b8_0%,#0d2c8f_45%,#091e6c_100%)] text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_15%_0%,rgba(255,255,255,.14),transparent_60%),radial-gradient(40%_60%_at_100%_100%,rgba(243,156,50,.12),transparent_70%)]"
      />
      <div className="container-page py-7 text-center md:py-9">
        <nav
          aria-label="Directories"
          className="mx-auto inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-white/10 p-1 ring-1 ring-white/15"
        >
          {(Object.keys(CATEGORY_HEADING) as Category[]).map((c) => (
            <Link
              key={c}
              href={CATEGORY_PATH[c]}
              aria-current={c === category ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-9 shrink-0 items-center rounded-full px-4 text-[13px] font-semibold transition-colors',
                c === category ? 'bg-white text-navy' : 'text-white/85 hover:bg-white/10 hover:text-white',
              )}
            >
              {CATEGORY_HEADING[c].tab}
            </Link>
          ))}
        </nav>
        <h1
          className="mt-4 text-[28px] leading-tight font-black tracking-tight text-white md:text-[36px]"
          data-testid="search-heading"
        >
          {section?.title ?? head.title}
        </h1>
        <p className="mx-auto mt-1.5 max-w-2xl text-[14px] text-white/80 md:text-[15px]">
          {section ? `${section.sub}.` : head.sub}
        </p>
        <div className="mx-auto mt-5 max-w-3xl text-left">
          <SearchBar
            key={section?.path ?? category}
            category={category}
            variant="compact"
            pill
            initialQ={q}
            initialWhere={where}
            extraParams={keep}
          />
        </div>
      </div>
    </div>
  );
}
