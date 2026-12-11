import Link from 'next/link';
import type { Category } from '@edu/shared';
import { CATEGORY_PATH, type Section } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { GlowBand } from '@/components/layout/glow-band';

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
 * Dark glow band on top of every search page: a switch between the three directories and the page title. The search
 * itself is the panel under it (`SearchPanel`, owner 2026-12-11: one search per page).
 */
export function SearchHero({ category, section }: { category: Category; section: Section | null }) {
  const head = CATEGORY_HEADING[category];
  return (
    <GlowBand>
      <div className="container-page py-4 md:py-6 md:text-center">
        <nav
          aria-label="Directories"
          className="-mx-3 flex gap-1 overflow-x-auto px-3 [scrollbar-width:none] md:mx-auto md:inline-flex md:max-w-full md:rounded-full md:bg-white/[.06] md:p-1 md:ring-1 md:ring-white/10"
        >
          {(Object.keys(CATEGORY_HEADING) as Category[]).map((c) => (
            <Link
              key={c}
              href={CATEGORY_PATH[c]}
              aria-current={c === category ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-9 shrink-0 items-center rounded-full px-4 text-[13px] font-semibold transition-colors max-md:ring-1 max-md:ring-white/15',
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
          className="mt-3 text-[24px] leading-tight font-[900] tracking-[-0.01em] text-white md:text-[34px]"
          data-testid="search-heading"
        >
          {section?.title ?? head.title}
        </h1>
        <p className="mt-1 max-w-2xl text-[13.5px] text-white/85 md:mx-auto md:text-[15px]">
          {section ? `${section.sub}.` : head.sub}
        </p>
      </div>
    </GlowBand>
  );
}
