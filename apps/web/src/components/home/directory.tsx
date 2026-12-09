'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  Baby,
  BedDouble,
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
  Sparkles,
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
  {
    label: 'Boarding',
    group: 'Schools',
    href: searchHref({ boarding: 'BOARDING' }, 'schools'),
    Icon: BedDouble,
  },
  { label: 'Universities', group: 'Higher education', href: '/universities', Icon: GraduationCap },
  { label: 'Colleges', group: 'Higher education', href: '/colleges', Icon: Landmark },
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
 * Home: the directory as a dark panel with a green-to-orange edge (owner's reference). Header row: a chip, the title,
 * and arrows with dots; then 8 cards a page (4 across on wide screens): icon box, name, group pill, and an
 * "Open / Browse" box.
 */
export function Directory() {
  const pages = Math.ceil(TILES.length / PER_PAGE);
  const [page, setPage] = useState(0);
  const shown = TILES.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const go = (n: number) => setPage((n + pages) % pages);

  return (
    <div className="rounded-[18px] bg-[linear-gradient(135deg,#5fc48a,#2a7a4f_45%,#5fc48a)] p-px">
      <nav
        aria-labelledby="directory"
        className="rounded-[17px] bg-[linear-gradient(160deg,#1c4a30_0%,#123222_45%,#0e1f16_100%)] p-3 sm:p-4"
      >
        <div className="mb-3 grid grid-cols-[1fr_auto] items-center gap-2 px-1 sm:grid-cols-[1fr_auto_1fr]">
          <span className="inline-flex min-h-8 w-fit items-center gap-1.5 rounded-full bg-[#0c1a12] px-3 text-[12.5px] font-semibold text-white max-sm:hidden">
            <Sparkles className="size-3.5 text-[#5fc48a]" aria-hidden /> {TILES.length} ways to start
          </span>
          <h2
            id="directory"
            className="inline-flex items-center gap-2 text-[16px] font-bold text-white sm:justify-self-center"
          >
            <Compass className="size-4 text-[#ffc46e]" aria-hidden /> Browse the directory
          </h2>
          <div className="flex items-center gap-1.5 justify-self-end">
            <button
              type="button"
              onClick={() => go(page - 1)}
              aria-label="Previous"
              className="grid size-9 place-items-center rounded-full bg-[#0c1a12] text-white hover:bg-[#132a1d] focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <span className="flex gap-1" aria-hidden>
              {Array.from({ length: pages }, (_, i) => (
                <span
                  key={i}
                  className={cn('size-1.5 rounded-full', i === page ? 'bg-white' : 'bg-white/35')}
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
              className="grid size-9 place-items-center rounded-full bg-[#0c1a12] text-white hover:bg-[#132a1d] focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none"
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
                className="flex h-full items-center gap-2.5 rounded-[12px] bg-[#0c1a12] ring-1 ring-white/5 p-2 sm:gap-3 sm:p-2.5 transition-colors hover:bg-[#132a1d] focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-white text-navy sm:size-12">
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] leading-tight font-bold text-white sm:truncate sm:text-[14.5px]">
                    {label}
                  </span>
                  <span className="mt-1 hidden max-w-full truncate rounded-full sm:inline-block bg-[#0c1a12] px-2 py-0.5 text-[11.5px] font-semibold text-white/85 ring-1 ring-[#2a7a4f]/60">
                    {group}
                  </span>
                </span>
                <span className="hidden w-[74px] shrink-0 overflow-hidden sm:block rounded-[8px] bg-[#0c1a12] text-center ring-1 ring-[#3f9d68]">
                  <span className="flex items-center justify-center gap-1 px-1 py-1 text-[12px] font-bold text-white">
                    Open <ArrowRight className="size-3" aria-hidden />
                  </span>
                  <span className="block bg-[linear-gradient(90deg,#2a7a4f,#3f9d68)] py-0.5 text-[10.5px] font-bold tracking-wide text-white uppercase">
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
