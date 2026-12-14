import Link from 'next/link';
import type { Category } from '@edu/shared';
import { CATEGORY_PATH, type Section } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { GlowBand } from '@/components/layout/glow-band';

export const CATEGORY_HEADING: Record<
  Category,
  { tab: string; title: string; sub: string; lead: string; mark: string }
> = {
  schools: {
    tab: 'Schools',
    title: 'Find a school',
    lead: 'Find the',
    mark: 'best schools',
    sub: 'Nursery, primary and secondary schools across Uganda, checked by our team.',
  },
  institutions: {
    tab: 'Universities & colleges',
    title: 'Universities & colleges',
    lead: 'Compare the',
    mark: 'best universities & colleges',
    sub: 'Programmes and courses at universities, colleges and institutes, with tuition and intakes.',
  },
  materials: {
    tab: 'E-Learning',
    title: 'E-Learning materials',
    lead: 'Learn with the',
    mark: 'best study materials',
    sub: 'Notes, past papers, revision guides, e-books and video lessons from verified teachers.',
  },
};

/**
 * Dark glow band on top of every search page, styled like the home hero (owner, 2026-12-14: "make the schools page look
 * like the home page"): a switch between the three directories, then the big title with the key words on a green
 * highlighter bar and the year on a tilted orange tag. The search itself is the panel under it (`SearchPanel`, owner
 * 2026-12-11: one search per page).
 */
export function SearchHero({ category, section }: { category: Category; section: Section | null }) {
  const head = CATEGORY_HEADING[category];
  return (
    <GlowBand>
      <div className="container-page pt-6 pb-9 text-center md:pt-10 md:pb-14">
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
                'inline-flex min-h-10 min-w-0 items-center justify-center rounded-[10px] px-2 text-center text-[12.5px] leading-tight font-semibold transition-colors md:min-h-9 md:shrink-0 md:rounded-full md:px-4 md:text-[13px]',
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
          className="relative isolate mt-6 text-[23px] leading-tight font-[900] tracking-[-0.01em] text-white sm:text-[30px] md:mt-8 lg:text-[36px]"
          data-testid="search-heading"
        >
          {head.lead}{' '}
          <span className="relative inline-block text-[#6ee7a0]">
            {section ? `best ${section.title.toLowerCase()}` : head.mark}
            {/* A soft green bar behind the lower half of the words, like a highlighter (as on the home hero). */}
            <span
              aria-hidden
              className="absolute inset-x-[-4px] bottom-[0.08em] -z-10 h-[0.38em] -skew-x-6 rounded-[4px] bg-[#1d6b37]"
            />
          </span>{' '}
          in Uganda for{' '}
          <span className="inline-block -rotate-2 rounded-[10px] bg-orange px-[0.28em] pb-[0.04em] leading-[1.15] text-on-orange">
            {new Date().getFullYear()}
          </span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-white/85 md:text-[16.5px]">
          {section ? `${section.sub}.` : head.sub}
        </p>
      </div>
    </GlowBand>
  );
}
