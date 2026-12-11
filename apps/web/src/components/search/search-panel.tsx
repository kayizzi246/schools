'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Loader2, RotateCcw, Search } from 'lucide-react';
import {
  AWARD_LEVELS,
  BOARDING_TYPES,
  GENDERS,
  INSTITUTION_TYPES,
  label,
  MATERIAL_LEVELS,
  MATERIAL_TYPES,
  RELIGIONS,
  SCHOOL_LEVELS,
  STUDY_MODES,
  type Category,
} from '@edu/shared';
import { searchHref } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { PanelSelect, type Opt } from './panel-select';
import { RollingHint } from './rolling-hint';
import type { Lists } from './lists';

type Field = { key: string; label: string; any: string; options: Opt[] | 'districts' | 'subjects' };

const o = (vals: readonly string[]): Opt[] => vals.map((v) => ({ value: v, label: label(v) }));

/**
 * The one search on every search page (owner, 2026-12-11): four dropdowns with their label on the border, then the
 * name search and the button. Schools: level, type (day / boarding), gender, religion, district.
 */
const FIELDS: Record<Category, Field[]> = {
  schools: [
    { key: 'level', label: 'Level', any: 'All levels', options: o(SCHOOL_LEVELS) },
    { key: 'boarding', label: 'Type', any: 'Day or boarding', options: o(BOARDING_TYPES) },
    { key: 'gender', label: 'Gender', any: 'Boys and girls', options: o(GENDERS) },
    { key: 'religion', label: 'Religion', any: 'All religions', options: o(RELIGIONS) },
    { key: 'district', label: 'District', any: 'All districts', options: 'districts' },
  ],
  institutions: [
    { key: 'type', label: 'Type', any: 'All types', options: o(INSTITUTION_TYPES) },
    { key: 'award', label: 'Award', any: 'All awards', options: o(AWARD_LEVELS) },
    { key: 'mode', label: 'Study mode', any: 'All study modes', options: o(STUDY_MODES) },
    { key: 'district', label: 'District', any: 'All districts', options: 'districts' },
  ],
  materials: [
    { key: 'type', label: 'Type', any: 'All types', options: o(MATERIAL_TYPES) },
    { key: 'level', label: 'Level', any: 'All levels', options: o(MATERIAL_LEVELS) },
    {
      key: 'price',
      label: 'Price',
      any: 'Free or paid',
      options: [
        { value: 'FREE', label: 'Free' },
        { value: 'PAID', label: 'Paid' },
      ],
    },
    { key: 'subject', label: 'Subject', any: 'All subjects', options: 'subjects' },
  ],
};

/** Short hints that take turns in the empty name box (each fits a 360px phone). */
const HINTS: Record<Category, string[]> = {
  schools: ['Search school name…', 'e.g. St. Joseph’s', 'e.g. Greenfields', 'Type any part of a name'],
  institutions: ['Search university…', 'Or a college…', 'Or a course: Nursing', 'e.g. Business Admin'],
  materials: ['Search materials…', 'e.g. S4 Biology notes', 'e.g. PLE past papers', 'e.g. Chemistry videos'],
};

const box =
  'h-12 w-full rounded-[10px] border-2 border-[#cdd6df] bg-white px-3.5 text-[15px] text-ink transition-colors hover:border-navy/50 focus-visible:border-[#2a7a4f] focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/15 focus-visible:outline-none';

export function SearchPanel({
  category,
  params,
  keep,
  lists,
}: {
  category: Category;
  /** The page's params with the section's fixed filter (the dropdowns start from these). */
  params: Record<string, string | undefined>;
  /** Params a new search keeps (sort, other filters, the section's filter). */
  keep: Record<string, string>;
  lists: Lists;
}) {
  const router = useRouter();
  const id = useId();
  const [pending, start] = useTransition();
  const fields = FIELDS[category];
  const optionsOf = (f: Field): Opt[] =>
    f.options === 'districts'
      ? lists.districts.map((d) => ({ value: d.slug, label: d.name }))
      : f.options === 'subjects'
        ? lists.subjects.map((s) => ({ value: s.slug, label: s.name }))
        : f.options;
  const initial = Object.fromEntries(
    fields.map((f) => {
      const v = params[f.key] ?? '';
      return [f.key, optionsOf(f).some((x) => x.value === v) ? v : ''];
    }),
  );
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [q, setQ] = useState(params.q ?? '');
  const dirty = Object.values(values).some(Boolean) || q.trim() !== '';

  const go = (next: Record<string, string>, query: string) => {
    const rest = Object.fromEntries(Object.entries(keep).filter(([k]) => !fields.some((f) => f.key === k)));
    const href = searchHref({ ...rest, ...next, q: query.trim() || undefined, page: undefined }, category);
    start(() => router.push(href));
  };

  return (
    <form
      role="search"
      aria-label={`Search ${category}`}
      data-testid="search-panel"
      onSubmit={(e) => {
        e.preventDefault();
        go(values, q);
      }}
      className="border-y-2 border-[#e3e8ee] bg-white px-4 py-3 md:rounded-[16px] md:border-2 md:p-5"
    >
      {/* Phones: one row that scrolls sideways (the panel sticks under the header); wider: a grid. */}
      <div
        className={cn(
          '-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pt-2.5 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:gap-3 md:overflow-visible md:px-0 md:pb-0',
          fields.length === 5 ? 'md:grid-cols-5' : 'md:grid-cols-4',
        )}
      >
        {fields.map((f) => (
          <PanelSelect
            key={f.key}
            label={f.label}
            any={f.any}
            options={optionsOf(f)}
            value={values[f.key] ?? ''}
            onChange={(v) => {
              const next = { ...values, [f.key]: v };
              setValues(next);
              go(next, q);
            }}
            className="w-max min-w-[132px] shrink-0 snap-start md:w-full md:min-w-0"
          />
        ))}
      </div>

      <div className="mt-3 flex gap-2 md:mt-4">
        <label htmlFor={`${id}-q`} className="sr-only">
          Name
        </label>
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            id={`${id}-q`}
            type="search"
            name="q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoComplete="off"
            enterKeyHint="search"
            className={cn(box, 'pl-10 font-semibold')}
          />
          <RollingHint hints={HINTS[category]} show={q === ''} />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-navy px-4 min-[420px]:px-7 text-[15px] font-bold text-white transition-colors hover:bg-navy-deep focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/30 focus-visible:outline-none disabled:opacity-80"
          >
            {pending ? (
              <Loader2 className="size-[18px] animate-spin" aria-hidden />
            ) : (
              <Search className="size-[18px]" aria-hidden />
            )}
            <span className="max-[419px]:sr-only">Search</span>
          </button>
          {dirty && (
            <button
              type="button"
              onClick={() => {
                const empty = Object.fromEntries(fields.map((f) => [f.key, '']));
                setValues(empty);
                setQ('');
                go(empty, '');
              }}
              className="inline-flex h-12 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border-2 border-[#cdd6df] px-3.5 md:px-4 text-[14px] font-semibold text-navy hover:bg-page"
            >
              <RotateCcw className="size-4" aria-hidden />
              <span className="max-md:sr-only">Clear</span>
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
