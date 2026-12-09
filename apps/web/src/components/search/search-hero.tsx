import Link from 'next/link';
import type { Category } from '@edu/shared';
import { CATEGORY_PATH, type Section } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { GlowBand } from '@/components/layout/glow-band';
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
 * Dark glow band on top of every search page: a switch between the three directories, the page title and one search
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
    <GlowBand>
      <div className="container-page py-7 text-center md:py-9">
        <nav
          aria-label="Directories"
          className="mx-auto inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-white/[.06] p-1 ring-1 ring-white/10"
        >
          {(Object.keys(CATEGORY_HEADING) as Category[]).map((c) => (
            <Link
              key={c}
              href={CATEGORY_PATH[c]}
              aria-current={c === category ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-9 shrink-0 items-center rounded-full px-4 text-[13px] font-semibold transition-colors',
                c === category
                  ? 'bg-[#2a7a4f] text-white'
                  : 'text-white/85 hover:bg-white/10 hover:text-white',
              )}
            >
              {CATEGORY_HEADING[c].tab}
            </Link>
          ))}
        </nav>
        <h1
          className="mt-4 text-[28px] leading-tight font-[900] tracking-[-0.01em] text-white md:text-[36px]"
          data-testid="search-heading"
        >
          {section?.title ?? head.title}
        </h1>
        <p className="mx-auto mt-1.5 max-w-2xl text-[14px] text-white/85 md:text-[15px]">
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
    </GlowBand>
  );
}
