import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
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
import type { SchoolResult, SearchResult } from '@edu/shared';
import { HeroSearch } from '@/components/search/hero-search';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { ugx } from '@/lib/format';
import { searchHref } from '@/lib/search-url';
import type { HomeData } from './types';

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

const TAG: Record<SearchResult['kind'], string> = {
  school: 'School',
  institution: 'University',
  programme: 'Course',
  material: 'Material',
};

function hrefOf(r: SearchResult) {
  const base =
    r.kind === 'school'
      ? 'schools'
      : r.kind === 'programme'
        ? 'programmes'
        : r.kind === 'material'
          ? 'materials'
          : 'institutions';
  return `/${base}/${r.slug}`;
}

/** A few of each kind, interleaved, so the ticker mixes schools, universities and materials. */
function mix(lists: SearchResult[][], each = 6) {
  const out: SearchResult[] = [];
  for (let i = 0; i < each; i++)
    for (const l of lists) {
      const r = l[i];
      if (r) out.push(r);
    }
  return out;
}

/**
 * Home hero (owner's reference): a deep forest green starfield under the floating white header, a scrolling ticker of
 * top-rated listings, then title, search, quick-link tiles, district chips and two buttons on the left and a
 * "Top on EducationListing" panel of real top-rated schools on the right. All names, pictures and fees are real
 * (from /search/top); the panel and ticker are left out when there is no data.
 */
export function Hero({
  counts,
  lists,
}: {
  counts?: HomeData['counts'];
  /** Top-rated results per category: schools, institutions, materials. */
  lists: SearchResult[][];
}) {
  const ticker = mix(lists);
  const schools = (lists[0] ?? []).filter((r): r is SchoolResult => r.kind === 'school');
  const pictured = schools.filter((s) => s.imageUrl);
  const lead = pictured[0] ?? schools[0];
  const thumbs = (pictured.length > 1 ? pictured : schools).filter((s) => s !== lead).slice(0, 3);
  const fees = schools.filter((s) => s.feesFrom).slice(0, 3);

  return (
    <section className="hero-stars on-green relative isolate -mt-[var(--header-h)] overflow-hidden pt-[var(--header-h)] text-white">
      {ticker.length > 0 && <Ticker items={ticker} />}

      <div className="container-page grid gap-10 pt-10 pb-14 md:pt-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-12 lg:pb-20">
        {/* Left: title, search, tiles, districts, buttons */}
        <div className="min-w-0">
          <h1 className="text-white text-[36px] leading-[1.08] font-extrabold tracking-[-0.025em] sm:text-[52px] xl:text-[60px]">
            <span className="text-orange">Verified</span> Schools
            <br className="max-sm:hidden" /> &amp; Colleges Directory<span className="text-orange">.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[16px] leading-[1.7] text-white/90 md:text-[17px]">
            Nursery, primary and secondary schools, universities, colleges and study materials across Uganda,
            all checked by our team. <strong className="font-bold text-white">Start exploring now.</strong>
          </p>

          <HeroSearch chips={false} className="mt-7 max-w-none" />

          <ul className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
            {TILES.map(({ label, href, Icon }) => (
              <li key={label} className="min-w-0">
                <Link
                  href={href}
                  className="flex h-full min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[12px] bg-white/[.08] px-1.5 py-2.5 text-center text-[12.5px] leading-tight font-semibold text-white ring-1 ring-white/10 transition-colors hover:bg-white/[.16] focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none"
                >
                  <Icon className="size-5 text-[#ffc46e]" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-2">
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

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/for-schools"
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-[10px] bg-orange px-6 text-[15.5px] font-bold text-on-orange transition-transform hover:-translate-y-0.5"
            >
              List your school free <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-[52px] items-center justify-center rounded-[10px] bg-white px-6 text-[15.5px] font-bold text-navy hover:bg-[#f1f7f3]"
            >
              Sign up free
            </Link>
          </div>
        </div>

        {/* Right: top-rated schools panel */}
        {lead && (
          <div className="min-w-0 rounded-[20px] bg-white/[.06] p-4 ring-1 ring-white/10 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[17px] font-bold text-white">
                Top on <span className="text-orange">EducationListing</span>
              </h2>
              <Link
                href="/schools?sort=rating"
                className="inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold text-white/90 hover:text-white"
              >
                See all <ArrowUpRight className="size-4" aria-hidden />
              </Link>
            </div>

            {(counts || fees.length > 0) && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {counts && (
                  <div className="rounded-[14px] bg-white p-3.5 text-ink">
                    <p className="text-[12px] font-semibold text-muted">Verified listings</p>
                    <p className="mt-1 text-[24px] leading-none font-extrabold text-navy tabular-nums">
                      {(counts.schools + counts.institutions).toLocaleString()}
                    </p>
                    <p className="mt-1.5 text-[12px] text-muted">
                      {counts.schools.toLocaleString()} schools · {counts.institutions.toLocaleString()}{' '}
                      universities &amp; colleges
                    </p>
                  </div>
                )}
                {fees.length > 0 && (
                  <div className="rounded-[14px] bg-white p-3.5 text-ink">
                    <p className="text-[12px] font-semibold text-muted">Fees from (per term)</p>
                    <ul className="mt-1.5 space-y-1">
                      {fees.map((s) => (
                        <li key={s.id} className="flex items-baseline justify-between gap-2 text-[12.5px]">
                          <span className="truncate">{s.name}</span>
                          <span className="shrink-0 font-bold text-navy tabular-nums">
                            {ugx(s.feesFrom!)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <Link href={hrefOf(lead)} className="group relative mt-3 block overflow-hidden rounded-[16px]">
              <ImageOrPlaceholder
                src={lead.imageUrl}
                alt=""
                className="aspect-[16/9] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(7,29,16,.85))]" />
              <span className="absolute bottom-0 left-0 p-4">
                <span className="inline-block rounded-full bg-orange px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-on-orange uppercase">
                  Top rated school
                </span>
                <span className="mt-1.5 block text-[18px] leading-tight font-bold text-white">
                  {lead.name}
                </span>
                <span className="block text-[13px] text-white/90">{lead.district}</span>
              </span>
            </Link>

            {thumbs.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-3">
                {thumbs.map((s) => (
                  <li key={s.id}>
                    <Link href={hrefOf(s)} className="group block">
                      <span className="block overflow-hidden rounded-[12px]">
                        <ImageOrPlaceholder
                          src={s.imageUrl}
                          alt=""
                          className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                        />
                      </span>
                      <span className="mt-1.5 line-clamp-2 block text-[12.5px] leading-snug font-semibold text-white/90 group-hover:text-white">
                        {s.name}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** Endless strip of top listings; pauses on hover, stays still for reduced motion. */
function Ticker({ items }: { items: SearchResult[] }) {
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 gap-3 pr-3" aria-hidden={hidden || undefined}>
      {items.map((r) => (
        <li key={`${r.kind}-${r.id}`}>
          <Link
            href={hrefOf(r)}
            tabIndex={hidden ? -1 : undefined}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white/[.08] py-1.5 pr-3.5 pl-1.5 text-[13.5px] font-medium whitespace-nowrap text-white ring-1 ring-white/10 hover:bg-white/[.16]"
          >
            <span className="rounded-full bg-orange px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-on-orange uppercase">
              {TAG[r.kind]}
            </span>
            {r.name}
            <ArrowUpRight className="size-3.5 text-white/85" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <nav aria-label="Top rated listings" className="ticker mt-4 overflow-hidden">
      <div className="ticker-track flex w-max">
        {row(false)}
        {row(true)}
      </div>
    </nav>
  );
}
