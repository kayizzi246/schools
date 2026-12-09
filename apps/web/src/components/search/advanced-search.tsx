'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  AWARD_LEVELS,
  BOARDING_TYPES,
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
import { searchHref, sectionsOf, type Section } from '@/lib/search-url';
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

const HEADING: Record<Category, { title: string; sub: string }> = {
  schools: { title: 'Find a school', sub: 'Nursery, primary and secondary schools across Uganda' },
  institutions: {
    title: 'Find a university or college',
    sub: 'Programmes and courses at universities, colleges and institutes',
  },
  materials: {
    title: 'E-Learning materials',
    sub: 'Notes, past papers, revision guides, e-books and video lessons',
  },
};

const ALL_LABEL: Record<Category, string> = {
  schools: 'All schools',
  institutions: 'All institutions',
  materials: 'All materials',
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
 * Advanced search for a category page or section page (e.g. /schools/primary): links to the category's
 * sections, keyword and place, plus the most-used filters for that category (a section's fixed filter is
 * left out). A quick filter applies at once (keeping the keyword, place and other filters); a new keyword
 * search keeps the quick filters.
 */
export function AdvancedSearch({
  category,
  section = null,
  total,
  q,
  where,
}: {
  category: Category;
  section?: Section | null;
  total: number;
  q: string;
  where: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const quick = QUICK[category].filter((f) => f.key !== section?.key);
  const lock: Record<string, string> = section ? { [section.key]: section.value } : {};
  const heading = section ?? HEADING[category];
  const keep = { q, where: category === 'materials' ? '' : where };
  const values = Object.fromEntries(quick.map((f) => [f.key, current(params, f.key)]));
  const active = Object.values(values).filter(Boolean).length;

  function apply(key: string, value: string) {
    const p = new URLSearchParams(params.toString());
    p.delete(key);
    p.delete('page');
    if (value) p.set(key, value);
    if (key === 'feesMax') p.delete('feesMin');
    if (key === 'tuitionMax') p.delete('tuitionMin');
    for (const [k, v] of Object.entries(lock)) p.set(k, v);
    router.push(searchHref(p, category), { scroll: false });
  }

  return (
    <section aria-label="Advanced search" className="rounded-[22px] border border-line bg-white p-3 md:p-4">
      <nav
        aria-label={`${HEADING[category].title}: sections`}
        className="-mx-1 mb-3 flex gap-1 overflow-x-auto px-1 pb-1"
        data-testid="section-nav"
      >
        {[null, ...sectionsOf(category)].map((s) => {
          const on = (s?.path ?? null) === (section?.path ?? null);
          return (
            <Link
              key={s?.path ?? 'all'}
              href={searchHref(s ? { ...keep, [s.key]: s.value } : keep, category)}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-[14px] font-semibold transition-colors',
                on ? 'bg-navy text-white' : 'bg-[#f1f4f9] text-ink hover:bg-[#e6ebf3]',
              )}
            >
              {s?.label ?? ALL_LABEL[category]}
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold text-navy md:text-2xl" data-testid="search-heading">
            {heading.title}
          </h1>
          <p className="text-sm text-muted">
            {heading.sub} · {total.toLocaleString()} found
          </p>
        </div>
        <p className="hidden items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase md:inline-flex">
          <SlidersHorizontal className="size-4" aria-hidden /> Advanced search
        </p>
      </div>

      <div className="mt-3">
        <SearchBar
          key={section?.path ?? category}
          category={category}
          variant="compact"
          initialQ={q}
          initialWhere={where}
          extraParams={{
            ...(Object.fromEntries(Object.entries(values).filter(([, v]) => v)) as Record<string, string>),
            ...lock,
          }}
        />
      </div>

      <div className="mt-3 hidden grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-3 md:grid lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end">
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
            href={searchHref({ q, where, ...lock }, category)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[12px] px-3 text-sm font-semibold text-navy hover:bg-page"
          >
            <RotateCcw className="size-4" aria-hidden /> Clear all
          </Link>
        )}
      </div>
    </section>
  );
}
