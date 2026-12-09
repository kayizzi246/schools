import Link from 'next/link';
import {
  ArrowRight,
  Baby,
  BedDouble,
  BookText,
  Building2,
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
import { HeroSearch } from '@/components/search/hero-search';
import { searchHref } from '@/lib/search-url';

type Tile = { label: string; href: string; Icon: LucideIcon };

/** Quick links under the search bar (two rows on large screens). */
const TILES: Tile[] = [
  { label: 'Nursery', href: '/schools/nursery', Icon: Baby },
  { label: 'Primary', href: '/schools/primary', Icon: School },
  { label: 'Secondary', href: '/schools/secondary', Icon: Building2 },
  { label: 'Boarding', href: searchHref({ boarding: 'BOARDING' }, 'schools'), Icon: BedDouble },
  { label: 'Universities', href: '/universities', Icon: GraduationCap },
  { label: 'Colleges', href: '/colleges', Icon: Landmark },
  { label: 'Vocational', href: '/vocational', Icon: Wrench },
  { label: 'Past papers', href: '/materials/past-papers', Icon: FileText },
  { label: 'Notes & e-books', href: '/materials/notes', Icon: BookText },
  { label: 'Video lessons', href: '/materials/videos', Icon: PlayCircle },
  { label: 'Free materials', href: searchHref({ price: 'FREE' }, 'materials'), Icon: Gift },
  { label: 'Bursaries', href: '/bursaries', Icon: HandCoins },
];

const DISTRICTS = ['Kampala', 'Wakiso', 'Mukono', 'Jinja', 'Mbarara', 'Gulu'];

/**
 * Home hero (owner's reference): deep forest green with small stars under the floating white header. Everything is
 * centred: title, search, quick-link tiles, district chips and two buttons.
 */
export function Hero() {
  return (
    <section className="hero-stars on-green relative isolate -mt-[var(--header-h)] overflow-hidden pt-[var(--header-h)] text-white">
      <div className="container-page mx-auto max-w-5xl pt-8 pb-10 text-center md:pt-12 md:pb-14">
        <h1 className="text-[32px] leading-[1.1] font-extrabold tracking-[-0.025em] text-white sm:text-[44px] xl:text-[52px]">
          <span className="text-orange">Verified</span> Schools &amp; Colleges Directory
          <span className="text-orange">.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-[15.5px] leading-[1.65] text-white/90 md:text-[16.5px]">
          Nursery, primary and secondary schools, universities, colleges and study materials across Uganda,
          all checked by our team. <strong className="font-bold text-white">Start exploring now.</strong>
        </p>

        <HeroSearch chips={false} className="mt-6 max-w-4xl" />

        <ul className="mx-auto mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {TILES.map(({ label, href, Icon }) => (
            <li key={label} className="min-w-0">
              <Link
                href={href}
                className="flex h-full min-h-[64px] flex-col items-center justify-center gap-1 rounded-[12px] bg-white/[.08] px-1.5 py-2 text-center text-[12.5px] leading-tight font-semibold text-white ring-1 ring-white/10 transition-colors hover:bg-white/[.16] focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none"
              >
                <Icon className="size-5 text-[#ffc46e]" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 text-[13.5px] font-semibold text-white/90">Schools by district:</span>
          {DISTRICTS.map((d) => (
            <Link
              key={d}
              href={`/schools/${d.toLowerCase()}`}
              className="inline-flex min-h-9 items-center rounded-full bg-white/[.08] px-3.5 text-[13px] font-medium text-white ring-1 ring-white/15 hover:bg-white/[.16]"
            >
              {d}
            </Link>
          ))}
        </div>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/for-schools"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-orange px-6 text-[15.5px] font-bold text-on-orange transition-transform hover:-translate-y-0.5"
          >
            List your school free <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link
            href="/register"
            className="inline-flex min-h-12 items-center justify-center rounded-[10px] bg-white px-6 text-[15.5px] font-bold text-navy hover:bg-[#f1f7f3]"
          >
            Sign up free
          </Link>
        </div>
      </div>
    </section>
  );
}
