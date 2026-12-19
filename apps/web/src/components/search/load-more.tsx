'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { PAGE_SIZE, type Category, type SearchResponse, type SearchResult } from '@edu/shared';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { ranks, type TableKind } from './results-kind';
import { ResultsTable } from './results-table';

/** Phones: "Load more" appends the next page instead of numbered pagination. */
export function LoadMore({
  category,
  lock = {},
  kind,
  page,
  totalPages,
}: {
  category: Category;
  /** Fixed filter of a section page (not in the URL). */
  lock?: Record<string, string>;
  kind: TableKind;
  page: number;
  totalPages: number;
}) {
  const params = useSearchParams();
  const [extra, setExtra] = useState<{ r: SearchResult; rank: number | null }[]>([]);
  const [next, setNext] = useState(page + 1);
  const [busy, setBusy] = useState(false);
  if (next > totalPages && !extra.length) return null;
  return (
    <div className="space-y-2 md:hidden">
      {extra.length > 0 && (
        <ResultsTable
          kind={kind}
          results={extra.map((x) => x.r)}
          numbers={extra.map((x) => x.rank)}
          head={false}
        />
      )}
      {next <= totalPages && (
        <Button
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const q = new URLSearchParams(params.toString());
            q.set('category', category);
            for (const [k, v] of Object.entries(lock)) q.set(k, v);
            // Same default as the page: institutions unless the Programmes view is picked.
            if (category === 'institutions' && q.get('view') !== 'programmes') q.set('view', 'institutions');
            q.set('page', String(next));
            try {
              const r = await api<SearchResponse>(`/search?${q}`);
              const rk = ranks(r.results, next, PAGE_SIZE);
              setExtra((e) => [...e, ...r.results.map((x, i) => ({ r: x, rank: rk[i] ?? null }))]);
              setNext(next + 1);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </div>
  );
}
