import Link from 'next/link';
import {
  Baby,
  BedDouble,
  BookMarked,
  BookOpen,
  BookText,
  Building2,
  FileText,
  Gift,
  Globe2,
  GraduationCap,
  Landmark,
  Laptop,
  ListChecks,
  NotebookPen,
  PlayCircle,
  School,
  Sun,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { searchHref } from '@/lib/search-url';

type Tile = { label: string; href: string; Icon: LucideIcon };
type Group = { title: string; all: string; tiles: Tile[] };

/** Each tile opens a page with only that type (section pages, or the category page with one filter). */
const GROUPS: Group[] = [
  {
    title: 'Schools',
    all: '/schools',
    tiles: [
      { label: 'Nursery & kindergarten', href: '/schools/nursery', Icon: Baby },
      { label: 'Primary schools', href: '/schools/primary', Icon: School },
      { label: 'Secondary schools', href: '/schools/secondary', Icon: Building2 },
      { label: 'O-Level (UCE)', href: '/schools/o-level', Icon: BookOpen },
      { label: 'A-Level (UACE)', href: '/schools/a-level', Icon: BookMarked },
      { label: 'Boarding schools', href: searchHref({ boarding: 'BOARDING' }, 'schools'), Icon: BedDouble },
      { label: 'Day schools', href: searchHref({ boarding: 'DAY' }, 'schools'), Icon: Sun },
      {
        label: 'International schools',
        href: searchHref({ curriculum: 'CAMBRIDGE,IB' }, 'schools'),
        Icon: Globe2,
      },
    ],
  },
  {
    title: 'Universities & colleges',
    all: '/institutions',
    tiles: [
      { label: 'Universities', href: '/universities', Icon: GraduationCap },
      { label: 'Colleges', href: '/colleges', Icon: Landmark },
      { label: 'Vocational institutes', href: '/vocational', Icon: Wrench },
    ],
  },
  {
    title: 'E-Learning',
    all: '/materials',
    tiles: [
      { label: 'Past papers', href: '/materials/past-papers', Icon: FileText },
      { label: 'Notes', href: '/materials/notes', Icon: NotebookPen },
      { label: 'Revision guides', href: '/materials/revision-guides', Icon: ListChecks },
      { label: 'E-books', href: '/materials/e-books', Icon: BookText },
      { label: 'Video lessons', href: '/materials/videos', Icon: PlayCircle },
      { label: 'Short courses', href: '/materials/short-courses', Icon: Laptop },
      { label: 'Free materials', href: searchHref({ price: 'FREE' }, 'materials'), Icon: Gift },
    ],
  },
];

/** Home: directory of school, institution and material types as icon tiles. */
export function Directory() {
  return (
    <nav aria-labelledby="directory" className="space-y-4">
      <h2
        id="directory"
        className="text-center font-display text-[16px] font-extrabold text-white md:text-[17.5px]"
      >
        Browse the directory
      </h2>
      {GROUPS.map((g) => (
        <div key={g.title}>
          <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
            <h3 className="text-[12px] font-bold tracking-wide text-white/60 uppercase">{g.title}</h3>
            <Link
              href={g.all}
              className="text-[12.5px] font-semibold text-white/70 hover:text-white hover:underline"
            >
              See all
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {g.tiles.map(({ label, href, Icon }) => (
              <li key={label} className="min-w-0">
                <Link
                  href={href}
                  className="flex h-full min-h-12 items-center gap-2 rounded-[10px] border border-white/10 bg-white/[.06] px-2.5 py-1.5 text-[13px] leading-tight sm:gap-2.5 font-semibold text-white transition-colors hover:border-orange/60 hover:bg-white/[.12] focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none sm:px-4 sm:text-[15px]"
                >
                  <Icon className="size-5 shrink-0 text-orange" aria-hidden />
                  <span className="min-w-0 sm:whitespace-nowrap">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
