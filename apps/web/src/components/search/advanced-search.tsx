'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  AWARD_LEVELS,
  BOARDING_TYPES,
  CATEGORIES,
  FACULTIES,
  GENDERS,
  MATERIAL_LEVELS,
  MATERIAL_TYPES,
  SCHOOL_LEVELS,
  STUDY_MODES,
  label,
  type Category,
} from '@edu/shared';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { SearchBar } from './search-bar';

type Opt = { value: string; label: string };
type Quick = { key: string; label: string; any: string; options: Opt[] };

const o = (vals: readonly string[]): Opt[] => vals.map((v) => ({ value: v, label: label(v) }));
const money = (vals: number[]): Opt[] => vals.map((v) => ({ value: String(v), label: `Up to ${ugx(v)}` }));
const rating: Quick = {
  key: 'ratingMin',
  label: 'Rating',
  any: 'Any rating',
  options: [
    { value: '3', label: '3★ and up' },
    { value: '4', label: '4★ and up' },
    { value: '4.5', label: '4.5★ and up' },
  ],
};

/** The filters people use most, right in the search box. The full set stays in the Filters panel. */
const QUICK: Record<Category, Quick[]> = {
  schools: [
    { key: 'level', label: 'Level', any: 'All levels', options: o(SCHOOL_LEVELS) },
    { key: 'boarding', label: 'Day or boarding', any: 'Day or boarding', options: o(BOARDING_TYPES) },
    { key: 'gender', label: 'Boys or girls', any: 'Boys and girls', options: o(GENDERS) },
    {
      key: 'feesMax',
      label: 'Fees per term',
      any: 'Any fees',
      options: money([300_000, 500_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000]),
    },
    rating,
  ],
  institutions: [
    { key: 'award', label: 'Award', any: 'All awards', options: o(AWARD_LEVELS) },
    {
      key: 'faculty',
      label: 'Field',
      any: 'All fields',
      options: FACULTIES.map((f) => ({ value: f.slug, label: f.name })),
    },
    { key: 'mode', label: 'Study mode', any: 'Any study mode', options: o(STUDY_MODES) },
    {
      key: 'tuitionMax',
      label: 'Tuition per semester',
      any: 'Any tuition',
      options: money([1_000_000, 1_500_000, 2_000_000, 3_000_000, 4_000_000]),
    },
    rating,
  ],
  materials: [
    { key: 'level', label: 'Level', any: 'All levels', options: o(MATERIAL_LEVELS) },
    { key: 'type', label: 'Type', any: 'All types', options: o(MATERIAL_TYPES) },
    {
      key: 'price',
      label: 'Price',
      any: 'Free and paid',
      options: [
        { value: 'FREE', label: 'Free' },
        { value: 'PAID', label: 'Paid' },
      ],
    },
    rating,
  ],
};

const TAB_LABEL: Record<Category, string> = {
  schools: 'Schools',
  institutions: 'Universities & Colleges',
  materials: 'E-Learning',
};

/** Value of a filter in the URL ("a,b" when several are chosen in the Filters panel). */
function current(params: URLSearchParams, key: string) {
  return params
    .getAll(key)
    .flatMap((v) => v.split(','))
    .filter(Boolean)
    .join(',');
}

/**
 * Advanced search for the results page: category, keyword and place, plus the most-used filters for that
 * category. A quick filter applies at once (keeping the keyword, place and other filters); a new keyword
 * search keeps the quick filters.
 */
export function AdvancedSearch({
  category,
  counts,
  q,
  where,
}: {
  category: Category;
  counts: Partial<Record<Category, number>>;
  q: string;
  where: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const quick = QUICK[category];
  const values = Object.fromEntries(quick.map((f) => [f.key, current(params, f.key)]));
  const active = Object.values(values).filter(Boolean).length;

  function apply(key: string, value: string) {
    const p = new URLSearchParams(params.toString());
    p.delete(key);
    p.delete('page');
    if (value) p.set(key, value);
    if (key === 'feesMax') p.delete('feesMin');
    if (key === 'tuitionMax') p.delete('tuitionMin');
    router.push(`/search?${p}`, { scroll: false });
  }

  const tabHref = (c: Category) => {
    const p = new URLSearchParams({ category: c });
    if (q) p.set('q', q);
    if (where && c !== 'materials') p.set('where', where);
    return `/search?${p}`;
  };

  return (
    <section
      aria-label="Advanced search"
      className="rounded-[22px] border border-line bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,.04),0_18px_40px_-28px_rgba(9,30,108,.4)] md:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Categories" className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {CATEGORIES.map((c) => (
            <Link
              key={c}
              href={tabHref(c)}
              aria-current={c === category ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-colors',
                c === category ? 'bg-navy text-white' : 'bg-[#f1f4f9] text-ink hover:bg-[#e6ebf3]',
              )}
              data-testid={`tab-${c}`}
            >
              {TAB_LABEL[c]}
              <span
                className={cn(
                  'rounded-full px-2 text-xs',
                  c === category ? 'bg-white/20' : 'bg-white text-muted',
                )}
              >
                {counts[c] ?? 0}
              </span>
            </Link>
          ))}
        </nav>
        <p className="hidden items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase md:inline-flex">
          <SlidersHorizontal className="size-4" aria-hidden /> Advanced search
        </p>
      </div>

      <div className="mt-3">
        <SearchBar
          key={category}
          category={category}
          variant="compact"
          initialQ={q}
          initialWhere={where}
          extraParams={
            Object.fromEntries(Object.entries(values).filter(([, v]) => v)) as Record<string, string>
          }
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end">
        {quick.map((f) => {
          const v = values[f.key] ?? '';
          const known = !v || f.options.some((x) => x.value === v);
          return (
            <label key={f.key} className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-muted">{f.label}</span>
              <select
                value={v}
                onChange={(e) => apply(f.key, e.target.value)}
                className={cn(
                  'min-h-11 w-full rounded-[12px] border px-3 text-sm',
                  v ? 'border-navy bg-info-bg/50 font-semibold text-navy' : 'border-line bg-white text-ink',
                )}
              >
                <option value="">{f.any}</option>
                {!known && <option value={v}>{v.split(',').length} selected</option>}
                {f.options.map((x) => (
                  <option key={x.value} value={x.value}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
        {active > 0 && (
          <Link
            href={`/search?${new URLSearchParams({ category, ...(q ? { q } : {}), ...(where ? { where } : {}) })}`}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[12px] px-3 text-sm font-semibold text-navy hover:bg-page"
          >
            <RotateCcw className="size-4" aria-hidden /> Clear all
          </Link>
        )}
      </div>
    </section>
  );
}
