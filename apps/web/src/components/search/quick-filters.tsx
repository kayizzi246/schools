'use client';

import { useRouter } from 'next/navigation';
import { useId } from 'react';
import {
  AWARD_LEVELS,
  BOARDING_TYPES,
  GENDERS,
  label,
  MATERIAL_LEVELS,
  MATERIAL_TYPES,
  STUDY_MODES,
  type Category,
} from '@edu/shared';
import { searchHref } from '@/lib/search-url';
import type { Lists } from './lists';

type Opt = { value: string; label: string };
type Drop = { key: string; label: string; any: string; options: Opt[] | 'districts' };

const o = (vals: readonly string[]): Opt[] => vals.map((v) => ({ value: v, label: label(v) }));

/** The three dropdowns above the results (owner's choice, 2026-12-10): for schools day/boarding, gender, location. */
const DROPS: Record<Category, Drop[]> = {
  schools: [
    {
      key: 'boarding',
      label: 'Day or boarding',
      any: 'Day or boarding',
      options: BOARDING_TYPES.map((v) => ({ value: v, label: v === 'BOTH' ? 'Day & boarding' : label(v) })),
    },
    { key: 'gender', label: 'Gender', any: 'Any gender', options: o(GENDERS) },
    { key: 'district', label: 'Location', any: 'All of Uganda', options: 'districts' },
  ],
  institutions: [
    { key: 'award', label: 'Award', any: 'Any award', options: o(AWARD_LEVELS) },
    { key: 'mode', label: 'Study mode', any: 'Any study mode', options: o(STUDY_MODES) },
    { key: 'district', label: 'Location', any: 'All of Uganda', options: 'districts' },
  ],
  materials: [
    { key: 'level', label: 'Level', any: 'Any level', options: o(MATERIAL_LEVELS) },
    { key: 'type', label: 'Type', any: 'Any type', options: o(MATERIAL_TYPES) },
    {
      key: 'price',
      label: 'Price',
      any: 'Free or paid',
      options: [
        { value: 'FREE', label: 'Free' },
        { value: 'PAID', label: 'Paid' },
      ],
    },
  ],
};

/** Three dropdowns; picking one reloads the results with that filter (the section page's own filter stays). */
export function QuickFilters({
  category,
  params,
  lists,
}: {
  category: Category;
  /** The page's params, including the section's fixed filter. */
  params: Record<string, string | undefined>;
  lists: Lists;
}) {
  const router = useRouter();
  const id = useId();
  const pick = (key: string, value: string) =>
    router.push(searchHref({ ...params, [key]: value || undefined, page: undefined }, category));

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="quick-filters">
      {DROPS[category].map((d, i) => {
        const options =
          d.options === 'districts'
            ? lists.districts.map((x) => ({ value: x.slug, label: x.name }))
            : d.options;
        const value = params[d.key] ?? '';
        return (
          <div key={d.key} className={i === 2 ? 'col-span-2 sm:col-span-1' : undefined}>
            <label htmlFor={`${id}-${d.key}`} className="sr-only">
              {d.label}
            </label>
            <select
              id={`${id}-${d.key}`}
              value={options.some((x) => x.value === value) ? value : ''}
              onChange={(e) => pick(d.key, e.target.value)}
              className="field-select h-12 w-full cursor-pointer rounded-[12px] border border-line bg-white pr-9 pl-3.5 text-[15px] font-semibold text-ink hover:border-navy/40 focus-visible:border-[#2a7a4f] focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/15 focus-visible:outline-none"
            >
              <option value="">{d.any}</option>
              {options.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  );
}
