'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  BedDouble,
  BookOpen,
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
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { api } from '@/lib/api';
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
  // Which column stands out (the first by default).
  const [main, setMain] = useState(0);
  const category = items[0]?.category;
  const ids = items.map((i) => i.id).join(',');

  useEffect(() => {
    if (!category || !ids) return setCols([]);
    let live = true;
    api<Column[]>(`/compare?category=${category}&ids=${ids}`)
      .then((r) => live && setCols(r))
      .catch(() => live && setError('Could not load the comparison. Try again.'));
    return () => {
      live = false;
    };
  }, [category, ids]);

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
        <p className="text-sm text-muted">Tap “Highlight” to make a column stand out.</p>
        <button
          type="button"
          onClick={clearCompare}
          className="min-h-11 shrink-0 px-2 font-semibold whitespace-nowrap text-navy underline"
        >
          Clear all
        </button>
      </div>
      {/* The highlighted column rises above and below the card, so the scroller keeps room for it. */}
      <div
        tabIndex={0}
        className="-mx-4 overflow-x-auto px-4 py-7 sm:mx-0 sm:px-0"
        data-testid="compare-table"
      >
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
            className="pointer-events-none -my-7 rounded-[24px] border border-[#f3c98b] bg-[#fff4e4]"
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
                    'mt-2 line-clamp-2 leading-snug font-bold hover:underline',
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
                      i === hi ? 'border-t border-[#f6d9ae]' : line,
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
