'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Baby,
  BookText,
  Building2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Gift,
  Globe2,
  GraduationCap,
  HandCoins,
  Landmark,
  PlayCircle,
  School,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { searchHref } from '@/lib/search-url';

type Tile = { label: string; group: string; href: string; Icon: LucideIcon };

const TILES: Tile[] = [
  { label: 'Nursery', group: 'Schools', href: '/schools/nursery', Icon: Baby },
  { label: 'Primary', group: 'Schools', href: '/schools/primary', Icon: School },
  { label: 'Secondary', group: 'Schools', href: '/schools/secondary', Icon: Building2 },
  { label: 'International', group: 'Schools', href: '/schools/international', Icon: Globe2 },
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
 * Home: the directory as a dark glassy panel on the black-and-green hero (owner's reference, 2026-12-12): a heading
 * with page arrows, then 8 dark tiles a page (4 across on wide screens): icon, name, a small group label and an arrow.
 */
export function Directory() {
  const pages = Math.ceil(TILES.length / PER_PAGE);
  const [page, setPage] = useState(0);
  const shown = TILES.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const go = (n: number) => setPage((n + pages) % pages);
  const arrow =
    'grid size-10 cursor-pointer place-items-center rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-[#4ade80]/50 focus-visible:outline-none';

  return (
    <nav
      aria-labelledby="directory"
      className="rounded-[18px] border border-white/10 bg-[linear-gradient(100deg,#15361f_0%,#1d4d2f_50%,#15361f_100%)] px-3 py-3 text-left text-white sm:p-3"
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1 sm:mb-3">
        <h2
          id="directory"
          className="text-[16px] font-extrabold whitespace-nowrap min-[380px]:text-[17px] text-white md:text-[18px]"
        >
          Browse the directory
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-[14px] whitespace-nowrap text-white/80 tabular-nums" aria-live="polite">
            {page + 1} / {pages}
          </span>
          <button type="button" onClick={() => go(page - 1)} aria-label="Previous" className={arrow}>
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={() => go(page + 1)} aria-label="Next" className={arrow}>
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-x-2 gap-y-2.5 sm:gap-2 xl:grid-cols-4">
        {shown.map(({ label, group, href, Icon }) => (
          <li key={label} className="min-w-0">
            <Link
              href={href}
              className="group flex h-full min-h-[72px] items-center gap-2 rounded-[12px] border border-white/10 bg-white/[.06] px-2 py-2 sm:min-h-[72px] sm:gap-3.5 sm:px-3.5 sm:py-3 transition-colors hover:border-white/25 hover:bg-white/[.11] focus-visible:ring-2 focus-visible:ring-[#4ade80]/50 focus-visible:outline-none"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-white text-navy sm:size-11">
                <Icon className="size-5 sm:size-[22px]" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] leading-tight font-bold text-white min-[390px]:text-[15px] sm:truncate sm:text-[18px]">
                  {label}
                </span>
                <span className="mt-0.5 block truncate text-[15px] text-white/85 max-sm:hidden">{group}</span>
              </span>
              <ChevronRight
                className="size-5 shrink-0 text-white/70 transition-transform max-sm:hidden group-hover:translate-x-0.5 group-hover:text-white"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
