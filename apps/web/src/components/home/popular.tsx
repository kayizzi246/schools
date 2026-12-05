'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  MapPin,
  Star,
} from 'lucide-react';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { duration, initials, label, labels, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

export type PopularSchool = {
  slug: string;
  name: string;
  rating: number;
  reviewCount: number;
  feesFrom: number | null;
  levels: string[];
  district: string;
  imageUrl: string | null;
};
export type PopularProgramme = {
  slug: string;
  name: string;
  awardLevel: string;
  tuitionPerSemesterUGX: number;
  durationMonths: number;
  institutionName: string;
};
export type PopularMaterial = {
  slug: string;
  title: string;
  priceUGX: number;
  type: string;
  avgRating: number;
  subject?: string;
  coverUrl: string | null;
};

type Tab = 'schools' | 'programmes' | 'materials';

const AWARD_TONE: Record<string, string> = {
  DEGREE: 'from-[#1d3fb8] to-[#4b2fa3]',
  DIPLOMA: 'from-[#0f6b5c] to-[#1d3fb8]',
  CERTIFICATE: 'from-[#8a4b00] to-[#b8457a]',
};
const TYPE_TONE = [
  'from-[#4b2fa3] to-[#b8457a]',
  'from-[#1d4ed8] to-[#0f6b5c]',
  'from-[#b25a00] to-[#a3261b]',
  'from-[#22488f] to-[#4b2fa3]',
];

function Rating({ value, count }: { value: number; count?: number }) {
  if (!value) return <span className="text-xs text-muted">No reviews yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-ink">
      <Star className="size-4 fill-orange text-orange" aria-hidden />
      {value.toFixed(1)}
      {count !== undefined && <span className="font-normal text-muted">({count})</span>}
    </span>
  );
}

function SchoolCard({ s }: { s: PopularSchool }) {
  return (
    <Link
      href={`/schools/${s.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-[18px] border border-line bg-white transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(9,30,108,.45)]"
    >
      <div className="relative h-40">
        <ImageOrPlaceholder src={s.imageUrl} alt={s.name} />
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm">
          <MapPin className="size-3.5 text-navy" aria-hidden /> {s.district}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-display text-[15px] leading-snug font-bold text-ink group-hover:text-navy">
          {s.name}
        </h3>
        <p className="mt-1 line-clamp-1 text-[13px] text-muted">{labels(s.levels)}</p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <p className="text-[13px] text-muted">
            From
            <strong className="block font-display text-[15px] text-ink">{ugx(s.feesFrom)}</strong>
          </p>
          <Rating value={s.rating} count={s.reviewCount} />
        </div>
      </div>
    </Link>
  );
}

function ProgrammeCard({ p }: { p: PopularProgramme }) {
  return (
    <Link
      href={`/programmes/${p.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-[18px] border border-line bg-white transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(9,30,108,.45)]"
    >
      <div
        className={cn(
          'relative flex h-40 flex-col justify-between bg-gradient-to-br p-4 text-white',
          AWARD_TONE[p.awardLevel] ?? 'from-[#091e6c] to-[#22488f]',
        )}
      >
        <span className="self-start rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold">
          {label(p.awardLevel)}
        </span>
        <GraduationCap className="absolute top-4 right-4 size-12 opacity-25" aria-hidden />
        <p className="line-clamp-2 text-[13px] font-medium text-white/90">{p.institutionName}</p>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-display text-[15px] leading-snug font-bold text-ink group-hover:text-navy">
          {p.name}
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <p className="text-[13px] text-muted">
            Per semester
            <strong className="block font-display text-[15px] text-ink">
              {ugx(p.tuitionPerSemesterUGX)}
            </strong>
          </p>
          <span className="inline-flex items-center gap-1 text-[13px] text-muted">
            <Clock className="size-4" aria-hidden /> {duration(p.durationMonths)}
          </span>
        </div>
      </div>
    </Link>
  );
}

function MaterialCard({ m, i }: { m: PopularMaterial; i: number }) {
  return (
    <Link
      href={`/materials/${m.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-[18px] border border-line bg-white transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(9,30,108,.45)]"
    >
      <div className={cn('relative h-40 bg-gradient-to-br', TYPE_TONE[i % TYPE_TONE.length])}>
        {m.coverUrl ? (
          <ImageOrPlaceholder src={m.coverUrl} alt={m.title} />
        ) : (
          <div
            className="flex h-full items-center justify-center font-display text-4xl font-extrabold text-white/30"
            aria-hidden
          >
            {initials(m.subject ?? m.title)}
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm">
          {label(m.type)}
        </span>
        <BookOpen className="absolute right-4 bottom-4 size-8 text-white/50" aria-hidden />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-display text-[15px] leading-snug font-bold text-ink group-hover:text-navy">
          {m.title}
        </h3>
        {m.subject && <p className="mt-1 text-[13px] text-muted">{m.subject}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          {m.priceUGX === 0 ? (
            <span className="rounded-full bg-ok-bg px-2.5 py-1 text-[13px] font-bold text-ok">Free</span>
          ) : (
            <strong className="font-display text-[15px] text-ink">{ugx(m.priceUGX)}</strong>
          )}
          <Rating value={m.avgRating} />
        </div>
      </div>
    </Link>
  );
}

/** "Popular right now": tabs over a snap-scrolling row of cards with previous/next buttons. */
export function Popular({
  schools,
  programmes,
  materials,
}: {
  schools: PopularSchool[];
  programmes: PopularProgramme[];
  materials: PopularMaterial[];
}) {
  const tabs = (
    [
      {
        id: 'schools',
        label: 'Schools',
        title: 'Popular schools in and around Kampala',
        href: '/search?category=schools&where=kampala',
        n: schools.length,
      },
      {
        id: 'programmes',
        label: 'Programmes',
        title: 'Popular programmes',
        href: '/search?category=institutions',
        n: programmes.length,
      },
      {
        id: 'materials',
        label: 'Study materials',
        title: 'Popular study materials',
        href: '/search?category=materials',
        n: materials.length,
      },
    ] as const
  ).filter((t) => t.n > 0);
  const [tab, setTab] = useState<Tab>(tabs[0]?.id ?? 'schools');
  const row = useRef<HTMLUListElement>(null);
  if (!tabs.length) return null;
  const current = tabs.find((t) => t.id === tab) ?? tabs[0]!;

  const scroll = (dir: 1 | -1) =>
    row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: 'smooth' });

  const items =
    tab === 'schools'
      ? schools.map((s) => <SchoolCard key={s.slug} s={s} />)
      : tab === 'programmes'
        ? programmes.map((p) => <ProgrammeCard key={p.slug} p={p} />)
        : materials.map((m, i) => <MaterialCard key={m.slug} m={m} i={i} />);

  return (
    <section aria-labelledby="popular-title" className="py-16">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-[#8f4800] uppercase">Popular right now</p>
            <h2
              id="popular-title"
              className="mt-2 text-[26px] font-extrabold tracking-tight text-navy md:text-[32px]"
            >
              What families are looking at
            </h2>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => scroll(-1)}
              aria-label="Previous"
              className="grid size-11 place-items-center rounded-full border border-line bg-white text-navy hover:bg-page"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => scroll(1)}
              aria-label="Next"
              className="grid size-11 place-items-center rounded-full border border-line bg-white text-navy hover:bg-page"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Popular"
            className="flex gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-line"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls="popular-panel"
                onClick={() => {
                  setTab(t.id);
                  row.current?.scrollTo({ left: 0 });
                }}
                className={cn(
                  'min-h-11 shrink-0 rounded-full px-4 text-[14px] font-semibold transition-colors',
                  tab === t.id ? 'bg-navy text-white' : 'text-ink hover:bg-page',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Link
            href={current.href}
            className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-navy hover:underline"
          >
            <span className="sr-only">{current.title}: </span>See all{' '}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <div id="popular-panel" role="tabpanel" aria-label={current.title}>
          <ul
            ref={row}
            className="-mx-4 mt-6 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto scroll-smooth px-4 pt-1 pb-6 [scrollbar-width:none] md:-mx-6 md:scroll-px-6 md:px-6 [&::-webkit-scrollbar]:hidden"
          >
            {items.map((card, i) => (
              <li
                key={i}
                className="w-[78%] shrink-0 snap-start sm:w-[calc((100%-1rem)/2)] md:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3rem)/4)]"
              >
                {card}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
