'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { api } from '@/lib/api';
import { clearCompare, toggleCompare, useCompare, type CompareCategory } from '@/lib/compare-store';
import { EMPTY, label, labels, responseTime, ugx } from '@/lib/format';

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
    return v.toLocaleString();
  }
  return /^[A-Z_]+$/.test(v) ? label(v) : v;
}

export function CompareTable() {
  const items = useCompare();
  const [cols, setCols] = useState<Column[] | null>(null);
  const [error, setError] = useState<string | null>(null);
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
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={clearCompare}
          className="min-h-11 px-2 font-semibold text-navy underline"
        >
          Clear all
        </button>
      </div>
      <div
        tabIndex={0}
        className="overflow-x-auto rounded-[14px] border border-line bg-white"
        data-testid="compare-table"
      >
        <table className="w-full min-w-[640px] table-fixed text-left text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-44 p-3">
                <span className="sr-only">Feature</span>
              </th>
              {cols.map((c) => (
                <th key={c.id} scope="col" className="p-3 align-top" data-testid="compare-col">
                  <div className="mb-2 h-24 overflow-hidden rounded-[9px]">
                    <ImageOrPlaceholder src={c.imageUrl} alt={c.name} />
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`${HREF[category!]}${c.slug}`}
                      className="font-bold text-navy hover:underline"
                    >
                      {c.name}
                    </Link>
                    <button
                      type="button"
                      aria-label={`Remove ${c.name}`}
                      className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-page"
                      onClick={() => toggleCompare({ id: c.id, name: c.name, category: category! })}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => (
              <tr key={k} className="border-t border-line">
                <th scope="row" className="bg-page p-3 font-semibold text-muted">
                  {k}
                </th>
                {cols.map((c) => (
                  <td key={c.id} className="p-3">
                    {show(k, c.rows[k] ?? null)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
