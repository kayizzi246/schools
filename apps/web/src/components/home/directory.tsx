'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  Baby,
  BookText,
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Gift,
  GraduationCap,
  HandCoins,
  Landmark,
  PlayCircle,
  School,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { searchHref } from '@/lib/search-url';
import { cn } from '@/lib/utils';

type Tile = { label: string; group: string; href: string; Icon: LucideIcon };

const TILES: Tile[] = [
  { label: 'Nursery', group: 'Schools', href: '/schools/nursery', Icon: Baby },
  { label: 'Primary', group: 'Schools', href: '/schools/primary', Icon: School },
  { label: 'Secondary', group: 'Schools', href: '/schools/secondary', Icon: Building2 },
  { label: 'Universities', group: 'Higher education', href: '/universities', Icon: GraduationCap },
  { label: 'Institutions', group: 'Higher education', href: '/institutions', Icon: Landmark },
  { label: 'Vocational', group: 'Higher education', href: '/vocational', Icon: Wrench },
  { label: 'Bursaries', group: 'Help with fees', href: '/bursaries', Icon: HandCoins },
  { label: 'Past papers', group: 'E-Learning', href: '/materials/past-papers', Icon: FileText },
  { label: 'Notes & e-books', group: 'E-Learning', href: '/materials/notes', Icon: BookText },
  { label: 'Video lessons', group: 'E-Learning', href: '/materials/videos', Icon: PlayCircle },
  {
    label: 'Free materials',
    group: 'E-Learning',
    href: searchHref({ price: 'FREE' }, 'materials'),
    Icon: Gift,
  },
];

const PER_PAGE = 8;

/**
 * Home: the directory as a white panel on the green hero (owner, 2026-12-12: it needs its own background colour). Header row: a chip, the title,
 * and arrows with dots; then 8 cards a page (4 across on wide screens): icon box, name, group pill, and an
 * "Open / Browse" box.
 */
export function Directory() {
  const pages = Math.ceil(TILES.length / PER_PAGE);
  const [page, setPage] = useState(0);
  const shown = TILES.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const go = (n: number) => setPage((n + pages) % pages);

  return (
    <div className="rounded-[18px] shadow-[0_18px_40px_-20px_rgba(0,0,0,.45)]">
      <nav aria-labelledby="directory" className="rounded-[18px] bg-white p-3 text-left sm:p-4">
        <div className="mb-3 grid grid-cols-[1fr_auto] items-center gap-2 px-1 sm:grid-cols-[1fr_auto_1fr]">
          <span className="inline-flex min-h-8 w-fit items-center gap-1.5 rounded-full bg-[#e6f4e9] px-3 text-[12.5px] font-semibold text-navy max-sm:hidden">
            {TILES.length} ways to start
          </span>
          <h2
            id="directory"
            className="inline-flex items-center gap-2 text-[16px] font-bold text-ink sm:justify-self-center"
          >
            <Compass className="size-4 text-orange-text" aria-hidden /> Browse the directory
          </h2>
          <div className="flex items-center gap-1.5 justify-self-end">
            <button
              type="button"
              onClick={() => go(page - 1)}
              aria-label="Previous"
              className="grid size-9 place-items-center rounded-full border border-line bg-white text-navy hover:bg-[#e6f4e9] focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <span className="flex gap-1" aria-hidden>
              {Array.from({ length: pages }, (_, i) => (
                <span
                  key={i}
                  className={cn('size-1.5 rounded-full', i === page ? 'bg-navy' : 'bg-navy/25')}
                />
              ))}
            </span>
            <span className="sr-only" aria-live="polite">
              Page {page + 1} of {pages}
            </span>
            <button
              type="button"
              onClick={() => go(page + 1)}
              aria-label="Next"
              className="grid size-9 place-items-center rounded-full border border-line bg-white text-navy hover:bg-[#e6f4e9] focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        <ul className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          {shown.map(({ label, group, href, Icon }) => (
            <li key={label} className="min-w-0">
              <Link
                href={href}
                className="flex h-full items-center gap-2.5 rounded-[12px] bg-page p-2 ring-1 ring-line transition-colors hover:bg-[#e6f4e9] hover:ring-navy/25 focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/50 focus-visible:outline-none sm:gap-3 sm:p-2.5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-navy text-white sm:size-12">
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] leading-tight font-bold text-ink sm:truncate sm:text-[14.5px]">
                    {label}
                  </span>
                  <span className="mt-1 hidden max-w-full truncate rounded-full sm:inline-block bg-white px-2 py-0.5 text-[11.5px] font-semibold text-muted ring-1 ring-line">
                    {group}
                  </span>
                </span>
                <span className="hidden w-[74px] shrink-0 overflow-hidden sm:block rounded-[8px] bg-white text-center ring-1 ring-navy/30">
                  <span className="flex items-center justify-center gap-1 px-1 py-1 text-[12px] font-bold text-navy">
                    Open <ArrowRight className="size-3" aria-hidden />
                  </span>
                  <span className="block bg-navy py-0.5 text-[10.5px] font-bold tracking-wide text-white uppercase">
                    Browse
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
