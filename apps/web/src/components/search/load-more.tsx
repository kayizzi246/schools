'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { SearchResponse, SearchResult } from '@edu/shared';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { ResultCard } from './result-card';

/** Phones: "Load more" appends the next page instead of numbered pagination. */
export function LoadMore({ page, totalPages }: { page: number; totalPages: number }) {
  const params = useSearchParams();
  const [extra, setExtra] = useState<SearchResult[]>([]);
  const [next, setNext] = useState(page + 1);
  const [busy, setBusy] = useState(false);
  if (next > totalPages && !extra.length) return null;
  return (
    <div className="space-y-3 md:hidden">
      {extra.map((r) => (
        <ResultCard key={r.id} result={r} />
      ))}
      {next <= totalPages && (
        <Button
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const q = new URLSearchParams(params.toString());
            q.set('page', String(next));
            try {
              const r = await api<SearchResponse>(`/search?${q}`);
              setExtra((e) => [...e, ...r.results]);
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
