import Link from 'next/link';
import type { Category } from '@edu/shared';
import { CATEGORY_PATH, type Section } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { GlowBand } from '@/components/layout/glow-band';

export const CATEGORY_HEADING: Record<Category, { tab: string; title: string; sub: string }> = {
  schools: {
    tab: 'Schools',
    title: 'Find a school',
    sub: 'Nursery, primary and secondary, all verified.',
  },
  institutions: {
    tab: 'Universities & colleges',
    title: 'Universities & colleges',
    sub: 'Courses, tuition and intakes.',
  },
  materials: {
    tab: 'E-Learning',
    title: 'E-Learning materials',
    sub: 'Past papers, notes and video lessons.',
  },
};

/**
 * Dark glow band on top of every search page: a switch between the three directories and the page title. The search
 * itself is the panel under it (`SearchPanel`, owner 2026-12-11: one search per page).
 */
export function SearchHero({
  category,
  section,
  title,
  sub,
  crumb,
  search,
}: {
  category: Category;
  section: Section | null;
  /** Landing pages (e.g. "Schools in Kampala") give their own title, text and breadcrumb. */
  title?: string;
  sub?: string;
  crumb?: boolean;
  /** The big search box, rendered on the band under the title (SearchHero stays a server component). */
  search?: React.ReactNode;
}) {
  const head = CATEGORY_HEADING[category];
  return (
    <GlowBand>
      <div className="container-page py-4 md:py-7 md:text-center">
        <nav
          aria-label="Directories"
          className="grid grid-cols-3 gap-1 rounded-[14px] bg-white/[.06] p-1 ring-1 ring-white/10 md:mx-auto md:inline-flex md:max-w-full md:rounded-full"
        >
          {(Object.keys(CATEGORY_HEADING) as Category[]).map((c) => (
            <Link
              key={c}
              href={CATEGORY_PATH[c]}
              aria-current={c === category ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-10 min-w-0 items-center justify-center rounded-[10px] px-2 text-center text-[13.5px] leading-tight font-semibold transition-colors md:min-h-9 md:shrink-0 md:rounded-full md:px-4 md:text-[14px]',
                c === category
                  ? 'bg-[#2a7a4f] text-white'
                  : 'text-white/85 hover:bg-white/10 hover:text-white',
              )}
            >
              {/* Phones: "Universities" on one line; the full name stays for screen readers. */}
              <span>
                {CATEGORY_HEADING[c].tab.split(' & ')[0]}
                {CATEGORY_HEADING[c].tab.includes(' & ') && (
                  <span className="max-md:sr-only"> & {CATEGORY_HEADING[c].tab.split(' & ')[1]}</span>
                )}
              </span>
            </Link>
          ))}
        </nav>
        {crumb && title && (
          <nav aria-label="Breadcrumb" className="mt-3 text-[14px] text-white/85">
            <Link href="/" className="hover:text-white hover:underline">
              Home
            </Link>{' '}
            /{' '}
            <Link href={CATEGORY_PATH[category]} className="hover:text-white hover:underline">
              {head.tab}
            </Link>{' '}
            / <span aria-current="page">{title}</span>
          </nav>
        )}
        <h1
          className="mt-4 text-[24px] leading-tight font-[800] tracking-[-0.025em] text-white md:text-[34px]"
          data-testid="search-heading"
        >
          {title ?? section?.title ?? head.title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-[15px] text-white/85 md:mx-auto md:text-[16px]">
          {sub ?? (section ? `${section.sub}.` : head.sub)}
        </p>
        {search}
      </div>
    </GlowBand>
  );
}
