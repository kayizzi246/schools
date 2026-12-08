'use client';

import { List, Map as MapIcon } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SORT_LABELS, SORTS, type Category, type Sort } from '@edu/shared';
import { cn } from '@/lib/utils';

export function SortAndView({ category }: { category: Category }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const hasPlace = params.has('lat') || params.has('where');
  const sorts = SORTS.filter(
    (s) =>
      (s !== 'distance' || (hasPlace && category !== 'materials')) &&
      !(category === 'materials' && s === 'distance'),
  );
  const display = params.get('display') === 'map' ? 'map' : 'list';
  const update = (k: string, v: string | null) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    if (k === 'sort') p.delete('page');
    router.push(`${pathname}?${p}`, { scroll: false });
  };
  return (
    <div className="flex items-center gap-2">
      <label className="sr-only" htmlFor="sort">
        Sort by
      </label>
      <select
        id="sort"
        value={(params.get('sort') as Sort) ?? 'relevance'}
        onChange={(e) => update('sort', e.target.value === 'relevance' ? null : e.target.value)}
        className="min-h-11 rounded-[9px] border border-line bg-white px-3 text-[13px] font-medium"
      >
        {sorts.map((s) => (
          <option key={s} value={s}>
            {SORT_LABELS[s]}
          </option>
        ))}
      </select>
      {category !== 'materials' && (
        <div
          className="inline-flex overflow-hidden rounded-[9px] border border-line bg-white"
          role="group"
          aria-label="View"
        >
          {(['list', 'map'] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={display === d}
              onClick={() => update('display', d === 'map' ? 'map' : null)}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 px-3 text-sm font-semibold',
                display === d ? 'bg-navy text-white' : 'text-ink',
              )}
            >
              {d === 'map' ? (
                <MapIcon className="size-4" aria-hidden />
              ) : (
                <List className="size-4" aria-hidden />
              )}
              <span className="sr-only sm:not-sr-only">{d === 'map' ? 'Map' : 'List'}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
