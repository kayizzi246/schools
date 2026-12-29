import { useEffect, useState } from 'react';
import type { SearchResponse } from '@edu/shared';
import { api } from '@/lib/api';

export const NOUN: Record<string, [string, string]> = {
  schools: ['school', 'schools'],
  institutions: ['university or college', 'universities and colleges'],
  programmes: ['programme', 'programmes'],
  materials: ['material', 'materials'],
};

/** The button of a filter: "Show 12 schools". */
export function showText(count: number | null, [one, many]: [string, string]) {
  if (count === null) return 'Show results';
  return count === 0 ? 'No matches yet' : `Show ${count.toLocaleString()} ${count === 1 ? one : many}`;
}

/** How many results the choices give, asked a moment after the last change (preview=1: counted, not logged). */
export function useCount(open: boolean, query: Record<string, string | undefined>) {
  const [count, setCount] = useState<number | null>(null);
  const qs = new URLSearchParams(
    Object.entries(query).filter((e): e is [string, string] => Boolean(e[1])),
  ).toString();
  useEffect(() => {
    if (!open) return;
    let live = true;
    const t = window.setTimeout(() => {
      api<SearchResponse>(`/search?${qs}&preview=1`)
        .then((r) => live && setCount(r.total))
        .catch(() => live && setCount(null)); // the button then just says "Show results"
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [open, qs]);
  return count;
}
