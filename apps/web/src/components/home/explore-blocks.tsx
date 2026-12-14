import Link from 'next/link';
import {
  ArrowRight,
  Baby,
  BookOpen,
  Building2,
  CheckCheck,
  GraduationCap,
  HandCoins,
  School,
  Star,
} from 'lucide-react';
import type { InstitutionResult, MaterialResult, SchoolResult } from '@edu/shared';
import { coverText } from '@/lib/bursary';
import { label } from '@/lib/format';
import { cn } from '@/lib/utils';

export type HomeBursary = {
  id: string;
  title: string;
  cover: string;
  percentOff: number | null;
  amountUGX: number | null;
  provider: {
    kind: 'school' | 'institution';
    name: string;
    slug: string;
    district: string;
    logoUrl: string | null;
  } | null;
};

/**
 * Under the home hero (owner's reference, 2026-12-14): a heading and a bento of tiles in three columns: schools
 * (photo) over a parent-school chat card, universities (tall photo with floating rows) over e-learning, and a
 * full-height bursaries tile. Photos come from real listings; without one a tile falls back to brand green.
 * Phones: one column; tablets: two, with the bursaries tile across the bottom.
 */
export function ExploreBlocks({
  schools,
  institutions,
  materials,
  bursaries,
}: {
  schools: SchoolResult[];
  institutions: InstitutionResult[];
  materials: MaterialResult[];
  bursaries: HomeBursary[];
}) {
  const photo = (list: { imageUrl: string | null }[], i: number) =>
    list[i]?.imageUrl ?? list.find((x) => x.imageUrl)?.imageUrl ?? null;
  const bursary = bursaries[0];

  return (
    <section aria-labelledby="explore-title" className="container-page pt-10 md:pt-14">
      <div className="mx-auto max-w-2xl text-center">
        <h2
          id="explore-title"
          className="text-[28px] leading-[1.1] font-[900] tracking-[-0.02em] text-navy md:text-[40px]"
        >
          Everything for school in one place
        </h2>
        <p className="mt-3 text-[15px] text-muted md:text-[16.5px]">
          Find a school, ask questions, compare fees, get help with fees and buy study materials, all checked
          by our team.
        </p>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-3 md:mt-9 md:grid-cols-2 md:gap-4 lg:h-[600px] lg:grid-cols-[1fr_1fr_0.82fr]">
        {/* Column 1: schools photo over the chat card */}
        <div className="flex min-w-0 flex-col gap-3 md:gap-4">
          <PhotoTile
            href="/schools"
            image={photo(schools, 0)}
            title="Find the right school. Compare fees. Visit."
            className="min-h-[190px] lg:min-h-0 lg:flex-[0.85]"
          >
            <ul className="mt-auto flex flex-wrap gap-1.5">
              {[
                [Baby, 'Nursery'],
                [School, 'Primary'],
                [Building2, 'Secondary'],
              ].map(([Icon, text]) => {
                const I = Icon as typeof Baby;
                return (
                  <li key={text as string} className={glass}>
                    <I className="size-3.5" aria-hidden /> {text as string}
                  </li>
                );
              })}
            </ul>
          </PhotoTile>

          <ChatCard image={photo(schools, 1)} className="lg:flex-[1.15]" />
        </div>

        {/* Column 2: universities (tall) over e-learning */}
        <div className="flex min-w-0 flex-col gap-3 md:gap-4">
          <PhotoTile
            href="/institutions"
            image={photo(institutions, 0)}
            title="Universities & colleges"
            sub="Programmes, tuition and intakes."
            className="min-h-[340px] lg:min-h-0 lg:flex-[1.3]"
          >
            {institutions.length > 0 && (
              <ul className="relative mt-auto space-y-[-6px]">
                {institutions.slice(0, 3).map((i, n) => (
                  <li
                    key={i.id}
                    className={cn(
                      'relative flex items-center gap-2.5 rounded-[12px] bg-white px-3 py-2 text-ink shadow-[0_8px_24px_-8px_rgb(0_0_0/0.35)]',
                      n === 0 ? 'z-30' : n === 1 ? 'z-20 mx-2 opacity-95' : 'z-10 mx-4 opacity-90',
                    )}
                  >
                    <span className="size-8 shrink-0 overflow-hidden rounded-full bg-page ring-1 ring-line">
                      {(i.logoUrl ?? i.imageUrl) && (
                        // eslint-disable-next-line @next/next/no-img-element -- small logo from storage
                        <img src={(i.logoUrl ?? i.imageUrl)!} alt="" className="h-full w-full object-cover" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold">{i.name}</span>
                      <span className="block truncate text-[11.5px] text-muted">
                        {label(i.type)} · {i.district}
                      </span>
                    </span>
                    {i.reviewCount > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-[12.5px] font-bold">
                        <Star className="size-3.5 fill-orange text-orange" aria-hidden />
                        {i.rating.toFixed(1)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </PhotoTile>

          <PhotoTile
            href="/materials"
            image={photo(materials, 0)}
            title="Past papers & notes"
            sub="Study materials from verified teachers."
            className="min-h-[190px] lg:min-h-0 lg:flex-[0.7]"
          >
            <span className={cn(glass, 'mt-auto self-start')}>
              <BookOpen className="size-3.5" aria-hidden /> Free and paid
            </span>
          </PhotoTile>
        </div>

        {/* Column 3: bursaries, full height */}
        <PhotoTile
          href="/bursaries"
          image={photo(schools, 2)}
          title="Bursaries"
          sub="Help with school fees, from verified schools."
          className="min-h-[420px] md:col-span-2 lg:col-span-1 lg:min-h-0"
        >
          <div className="mt-auto space-y-3">
            <div className="flex items-center gap-2.5 rounded-[14px] bg-white/95 p-3 text-ink shadow-[0_8px_24px_-8px_rgb(0_0_0/0.35)]">
              <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-[#fdf0df] text-[#8a4b00]">
                <HandCoins className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13.5px] font-bold">
                  {bursary ? bursary.title : 'New bursaries every term'}
                </span>
                <span className="block truncate text-[12px] text-muted">
                  {bursary
                    ? [bursary.provider?.name, coverText(bursary)].filter(Boolean).join(' · ')
                    : 'See past ones and how to apply'}
                </span>
              </span>
            </div>
            {/* Level buttons, like the controls under a call */}
            <ul className="flex items-end justify-between gap-1 rounded-[18px] bg-[#0b1a10]/55 px-2 py-2.5 backdrop-blur-md">
              {[
                [Baby, 'Nursery'],
                [School, 'Primary'],
                [Building2, 'Secondary'],
                [GraduationCap, 'University'],
              ].map(([Icon, text], n) => {
                const I = Icon as typeof Baby;
                return (
                  <li key={text as string} className="flex flex-1 flex-col items-center gap-1">
                    <span
                      className={cn(
                        'grid size-10 place-items-center rounded-full',
                        n === 3 ? 'bg-orange text-on-orange' : 'bg-white/20 text-white',
                      )}
                    >
                      <I className="size-[18px]" aria-hidden />
                    </span>
                    <span className="text-[11px] font-semibold text-white">{text as string}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </PhotoTile>
      </div>
    </section>
  );
}

const glass =
  'inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white/20 px-3 text-[12.5px] font-semibold text-white ring-1 ring-white/30 backdrop-blur';

/** A rounded photo tile; the whole tile is one link. Title on a dark-green fade at the top. */
function PhotoTile({
  href,
  image,
  title,
  sub,
  className,
  children,
}: {
  href: string;
  image: string | null;
  title: string;
  sub?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'group relative isolate flex min-w-0 flex-col overflow-hidden rounded-[20px] bg-[linear-gradient(135deg,#0f3f22_0%,#1d6b37_100%)] p-4 text-white ring-1 ring-black/5 focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none md:p-5',
        className,
      )}
    >
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- listing photo from storage
        <img
          src={image}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      )}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(11_26_16/0.78)_0%,rgb(11_26_16/0.25)_45%,rgb(11_26_16/0.55)_100%)]"
      />
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block max-w-[22ch] text-[21px] leading-[1.15] font-[900] tracking-[-0.01em] md:text-[23px]">
            {title}
          </span>
          {sub && <span className="mt-1 block text-[13.5px] text-white/90">{sub}</span>}
        </span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/20 ring-1 ring-white/30 backdrop-blur transition-colors group-hover:bg-orange group-hover:text-on-orange">
          <ArrowRight className="size-4" aria-hidden />
        </span>
      </span>
      {children}
    </Link>
  );
}

/** Light card: a short parent ↔ school chat, then the message it carries. */
function ChatCard({ image, className }: { image: string | null; className?: string }) {
  return (
    <div
      className={cn(
        'relative flex min-w-0 flex-col overflow-hidden rounded-[20px] bg-[#e6f2ea] p-4 ring-1 ring-[#cfe5d7] md:p-5',
        className,
      )}
    >
      <div className="relative flex min-h-[150px] flex-1 items-center">
        <span className="absolute top-1/2 left-0 size-24 -translate-y-1/2 sm:size-28 overflow-hidden rounded-full bg-white ring-4 ring-white md:size-32">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- listing photo from storage
            <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <School className="m-auto mt-8 size-12 text-navy md:mt-10" aria-hidden />
          )}
        </span>
        <ul className="relative ml-auto w-[68%] space-y-1.5 text-[12.5px] leading-snug" aria-hidden>
          <li className="w-fit max-w-full rounded-[12px] rounded-bl-[4px] bg-white px-3 py-2 text-ink shadow-sm">
            Hello! Do you have places in P.4 for next year?
          </li>
          <li className="ml-auto w-fit max-w-full rounded-[12px] rounded-br-[4px] bg-navy px-3 py-2 text-white shadow-sm">
            Yes. Interviews are on 12 January. You can apply online.
          </li>
          <li className="flex w-fit max-w-full items-end gap-1.5 rounded-[12px] rounded-bl-[4px] bg-white px-3 py-2 text-ink shadow-sm">
            Great, we will visit on Saturday.
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] text-muted">
              10:42 <CheckCheck className="size-3 text-[#1d6b37]" />
            </span>
          </li>
        </ul>
      </div>
      <h3 className="mt-4 text-[21px] leading-[1.15] font-[900] tracking-[-0.01em] text-navy md:text-[23px]">
        Ask. Visit. Apply.
      </h3>
      <p className="mt-1 text-[14px] text-muted">
        Message a school, book a visit and apply, all from the school&rsquo;s page.
      </p>
      <Link
        href="/schools"
        className="mt-3 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-[9px] bg-navy px-4 text-[14px] font-bold text-white hover:bg-navy-deep focus-visible:ring-4 focus-visible:ring-navy/30 focus-visible:outline-none"
      >
        Find a school <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
