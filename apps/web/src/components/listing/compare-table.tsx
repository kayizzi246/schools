'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  BedDouble,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Building2,
  CalendarDays,
  Church,
  CircleDot,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Landmark,
  Laptop,
  MapPin,
  ShieldCheck,
  Star,
  Tag,
  Timer,
  TrendingUp,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { useAccess } from '@/components/access/access-provider';
import { ApiError, api } from '@/lib/api';
import { clearCompare, toggleCompare, useCompare, type CompareCategory } from '@/lib/compare-store';
import { EMPTY, label, labels, responseTime, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

type Value = string | number | boolean | string[] | null;
interface Column {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  rows: Record<string, Value>;
}

const HREF: Record<CompareCategory, string> = {
  schools: '/schools/',
  programmes: '/programmes/',
  institutions: '/institutions/',
  materials: '/materials/',
};

function show(key: string, v: Value): string {
  if (v === null || v === undefined || (Array.isArray(v) && v.length === 0)) return EMPTY;
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return labels(v);
  if (typeof v === 'number') {
    if (/fees|tuition|price/i.test(key)) return v === 0 && /price/i.test(key) ? 'Free' : ugx(v);
    if (/rating/i.test(key)) return `${v.toFixed(1)} ★`;
    if (/replies/i.test(key)) return responseTime(v) ?? EMPTY;
    if (!Number.isFinite(v)) return EMPTY;
    if (/founded|year/i.test(key)) return String(v);
    return v.toLocaleString();
  }
  return /^[A-Z_]+$/.test(v) ? label(v) : v;
}

export function CompareTable() {
  const items = useCompare();
  const [cols, setCols] = useState<Column[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const { unlocked, requirePass } = useAccess();
  // Which column stands out (the first by default).
  const [main, setMain] = useState(0);
  const category = items[0]?.category;
  const ids = items.map((i) => i.id).join(',');

  useEffect(() => {
    if (!category || !ids) return setCols([]);
    let live = true;
    setError(null);
    setLocked(false);
    api<Column[]>(`/compare?category=${category}&ids=${ids}`)
      .then((r) => live && setCols(r))
      .catch((e: unknown) => {
        if (!live) return;
        if (e instanceof ApiError && e.status === 402) setLocked(true);
        else setError('Could not load the comparison. Try again.');
      });
    return () => {
      live = false;
    };
    // `unlocked`: load again once a pass is bought.
  }, [category, ids, unlocked]);

  if (!items.length) {
    return (
      <Card className="p-8 text-center">
        <p className="text-lg font-semibold">Nothing to compare yet</p>
        <p className="mt-1 text-muted">
          Search and press “+ Compare” on up to 3 schools, programmes or materials.
        </p>
        <Link href="/schools" className={buttonVariants({ className: 'mt-4' })}>
          Start searching
        </Link>
      </Card>
    );
  }
  if (locked)
    return (
      <Card className="p-8 text-center">
        <p className="text-lg font-semibold">Compare needs a pass</p>
        <p className="mt-1 text-muted">A day, week or month pass opens Compare and every full profile.</p>
        <Button className="mt-4" onClick={() => requirePass(() => setLocked(false))}>
          Get a pass
        </Button>
      </Card>
    );
  if (error)
    return (
      <p role="alert" className="text-bad">
        {error}
      </p>
    );
  if (!cols) return <p className="text-muted">Loading…</p>;

  const keys = [...new Set(cols.flatMap((c) => Object.keys(c.rows)))];
  const hi = Math.min(main, cols.length - 1);
  const line = 'border-t border-[#e3e8ee]'; // drawn on purpose here (the flat rule only hides border-line)
  const at = (row: number, col: number) => ({ gridRow: row, gridColumn: col });

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <span className="sm:hidden">Swipe to see each one.</span>
          <span className="max-sm:hidden">Tap “Highlight” to make a column stand out.</span>
        </p>
        <button
          type="button"
          onClick={clearCompare}
          className="min-h-11 shrink-0 px-2 font-semibold whitespace-nowrap text-navy underline"
        >
          Clear all
        </button>
      </div>
      <Carousel cols={cols} keys={keys} category={category!} />

      {/* The highlighted column rises above and below the card, so the scroller keeps room for it. */}
      <div tabIndex={0} className="overflow-x-auto py-7 max-sm:hidden" data-testid="compare-table">
        <div
          role="table"
          aria-label="Comparison"
          className="relative grid rounded-[26px] bg-white"
          style={{
            gridTemplateColumns: `minmax(140px,220px) repeat(${cols.length}, minmax(170px,1fr))`,
            minWidth: 150 + cols.length * 180,
          }}
        >
          <div
            aria-hidden
            className="pointer-events-none -my-7 rounded-[24px] border border-[#b9dfc6] bg-[#e7f5ec]"
            style={{ gridColumn: hi + 2, gridRow: `1 / span ${keys.length + 1}` }}
          />

          <div role="row" className="contents">
            <div
              role="columnheader"
              className="sticky left-0 z-20 flex items-end rounded-tl-[26px] bg-white px-4 pt-6 pb-4 sm:px-6"
              style={at(1, 1)}
            >
              <span className="text-[15px] font-bold text-ink">What matters</span>
            </div>
            {cols.map((c, i) => (
              <div
                key={c.id}
                role="columnheader"
                data-testid="compare-col"
                className="relative z-10 flex flex-col items-center px-4 pt-6 pb-4 text-center"
                style={at(1, i + 2)}
              >
                <span className="grid size-14 place-items-center overflow-hidden rounded-[14px] bg-white">
                  <ImageOrPlaceholder src={c.imageUrl} alt="" />
                </span>
                <Link
                  href={`${HREF[category!]}${c.slug}`}
                  className={cn(
                    'mt-2 line-clamp-2 leading-snug font-normal hover:underline',
                    i === hi ? 'text-[17px] text-navy' : 'text-[15px] text-ink',
                  )}
                >
                  {c.name}
                </Link>
                <div className="mt-1 flex items-center gap-1">
                  {i !== hi && (
                    <button
                      type="button"
                      onClick={() => setMain(i)}
                      className="min-h-9 rounded-full px-3 text-xs font-semibold text-orange-text hover:bg-orange/10"
                    >
                      Highlight
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${c.name}`}
                    className="grid size-9 place-items-center rounded-full text-muted hover:bg-page hover:text-bad"
                    onClick={() => toggleCompare({ id: c.id, name: c.name, category: category! })}
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {keys.map((k, r) => {
            const Icon = iconFor(k);
            const last = r === keys.length - 1;
            return (
              <div key={k} role="row" className="contents">
                <div
                  role="rowheader"
                  className={cn(
                    line,
                    'sticky left-0 z-20 flex items-start gap-2.5 bg-white px-4 py-4 sm:px-6',
                    last && 'rounded-bl-[26px]',
                  )}
                  style={at(r + 2, 1)}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#fff1de] text-orange-text">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="pt-0.5 text-[13.5px] leading-snug font-semibold text-ink">{k}</span>
                </div>
                {cols.map((c, i) => (
                  <div
                    key={c.id}
                    role="cell"
                    className={cn(
                      i === hi ? 'border-t border-[#c9e6d3]' : line,
                      'relative z-10 px-4 py-4 text-center text-[13.5px] leading-relaxed',
                      i === hi ? 'font-medium text-ink' : 'text-muted',
                      last && i === cols.length - 1 && i !== hi && 'rounded-br-[26px]',
                    )}
                    style={at(r + 2, i + 2)}
                  >
                    {show(k, c.rows[k] ?? null)}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Phones: one card per item in a swipe carousel (scroll snap), with arrows and dots. Each card lists every row
 * of the comparison for that item, so nothing needs sideways scrolling inside a card.
 */
function Carousel({ cols, keys, category }: { cols: Column[]; keys: string[]; category: CompareCategory }) {
  const track = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const go = (i: number) => {
    const t = track.current;
    const el = t?.children[i] as HTMLElement | undefined;
    if (!t || !el) return;
    // Only sideways: scrollIntoView would also scroll the pop-up down to the card.
    t.scrollTo({ left: el.offsetLeft - (t.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  };
  return (
    <div className="sm:hidden" aria-roledescription="carousel" aria-label="Comparison">
      {cols.length > 1 && (
        <div className="mb-3 flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="Previous"
            disabled={at <= 0}
            onClick={() => go(at - 1)}
            className="grid size-10 place-items-center rounded-full bg-white text-navy ring-1 ring-[#d9e2dc] disabled:opacity-40"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <span className="flex gap-1.5" aria-hidden>
            {cols.map((c, i) => (
              <span
                key={c.id}
                className={cn(
                  'h-2 rounded-full transition-all',
                  i === at ? 'w-5 bg-navy' : 'w-2 bg-[#c9d3cc]',
                )}
              />
            ))}
          </span>
          <span className="sr-only" aria-live="polite">
            {at + 1} of {cols.length}
          </span>
          <button
            type="button"
            aria-label="Next"
            disabled={at >= cols.length - 1}
            onClick={() => go(at + 1)}
            className="grid size-10 place-items-center rounded-full bg-white text-navy ring-1 ring-[#d9e2dc] disabled:opacity-40"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>
      )}
      <ul
        ref={track}
        onScroll={(e) => {
          const t = e.currentTarget;
          const w = (t.firstElementChild as HTMLElement | null)?.offsetWidth ?? t.clientWidth;
          setAt(Math.round(t.scrollLeft / (w + 12)));
        }}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]"
      >
        {cols.map((c, i) => (
          <li
            key={c.id}
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${cols.length}: ${c.name}`}
            className="w-[86%] shrink-0 snap-center rounded-[18px] bg-white p-4 ring-1 ring-[#e3e8ee]"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-page">
                <ImageOrPlaceholder src={c.imageUrl} alt="" />
              </span>
              <Link
                href={`${HREF[category]}${c.slug}`}
                className="min-w-0 flex-1 text-[16px] leading-snug font-normal text-[#0f2418] hover:underline"
              >
                {c.name}
              </Link>
              <button
                type="button"
                aria-label={`Remove ${c.name}`}
                className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-page hover:text-bad"
                onClick={() => toggleCompare({ id: c.id, name: c.name, category })}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <dl className="mt-3 divide-y divide-[#eef1f4]">
              {keys.map((k) => {
                const Icon = iconFor(k);
                return (
                  <div key={k} className="flex items-start gap-2.5 py-2.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#fff1de] text-orange-text">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <dt className="w-[42%] shrink-0 pt-0.5 text-[13px] font-semibold text-ink">{k}</dt>
                    <dd className="min-w-0 flex-1 pt-0.5 text-right text-[13.5px] text-ink">
                      {show(k, c.rows[k] ?? null)}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ICONS: [RegExp, LucideIcon][] = [
  [/fees|tuition|price/i, Wallet],
  [/rating|reviews/i, Star],
  [/replies/i, Clock],
  [/boarding|hostel/i, BedDouble],
  [/level|class|award/i, GraduationCap],
  [/curriculum|subject|programmes|pages/i, BookOpen],
  [/district/i, MapPin],
  [/facilit/i, Building2],
  [/founded|intake/i, CalendarDays],
  [/gender|students/i, Users],
  [/religion/i, Church],
  [/accredited/i, ShieldCheck],
  [/duration/i, Timer],
  [/entry/i, ClipboardCheck],
  [/mode/i, Laptop],
  [/institution|provider/i, Landmark],
  [/sales/i, TrendingUp],
  [/type/i, Tag],
];
function iconFor(key: string): LucideIcon {
  return ICONS.find(([re]) => re.test(key))?.[1] ?? CircleDot;
}
