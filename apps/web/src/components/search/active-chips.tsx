'use client';

import { X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { chipLabel } from './filter-config';
import type { Lists } from './lists';

const SKIP = new Set(['category', 'q', 'sort', 'page', 'view', 'display', 'lat', 'lng', 'preview']);

export function ActiveChips({ lists }: { lists: Lists }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const lookup = (key: string, value: string) =>
    key === 'district'
      ? lists.districts.find((d) => d.slug === value)?.name
      : key === 'subject'
        ? lists.subjects.find((s) => s.slug === value)?.name
        : undefined;

  const chips: { key: string; value: string; text: string }[] = [];
  for (const [key, raw] of params.entries()) {
    if (SKIP.has(key)) continue;
    // A place on the map and how far round it are one chip: "Kireka, within 3 km".
    const km = params.get('radiusKm');
    const onMap = params.has('where') && params.has('lat') && km;
    if (key === 'radiusKm' && onMap) continue;
    if (key === 'where' && onMap) {
      chips.push({ key, value: raw, text: `${chipLabel(key, raw, lookup)}, within ${km} km` });
      continue;
    }
    for (const value of raw.split(',').filter(Boolean))
      chips.push({ key, value, text: chipLabel(key, value, lookup) });
  }
  if (params.has('lat') && !params.has('where')) chips.push({ key: 'lat', value: '', text: 'Near me' });
  if (!chips.length) return null;

  const remove = (key: string, value: string) => {
    const p = new URLSearchParams(params.toString());
    if (key === 'lat') {
      p.delete('lat');
      p.delete('lng');
      p.delete('radiusKm');
      if (p.get('sort') === 'distance') p.delete('sort');
    } else {
      const rest = (p.get(key) ?? '').split(',').filter((v) => v && v !== value);
      p.delete(key);
      if (rest.length) p.set(key, rest.join(','));
      // A place goes with its point.
      if (key === 'where') {
        for (const k of ['lat', 'lng', 'radiusKm']) p.delete(k);
        if (p.get('sort') === 'distance') p.delete('sort');
      }
    }
    p.delete('page');
    router.push(`${pathname}?${p}`, { scroll: false });
  };

  const clearAll = () => {
    const p = new URLSearchParams();
    for (const k of ['category', 'q']) if (params.get(k)) p.set(k, params.get(k)!);
    router.push(`${pathname}?${p}`, { scroll: false });
  };

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((c) => (
        <button
          key={`${c.key}-${c.value}`}
          type="button"
          onClick={() => remove(c.key, c.value)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm font-medium hover:border-navy"
          aria-label={`Remove filter: ${c.text}`}
          data-testid="filter-chip"
        >
          {c.text} <X className="size-3.5" aria-hidden />
        </button>
      ))}
      <button
        type="button"
        onClick={clearAll}
        className="min-h-9 px-2 text-sm font-semibold text-navy underline-offset-4 hover:underline"
      >
        Clear all
      </button>
    </div>
  );
}
