'use client'; // the page then carries each result once, as data, instead of every row's markup a second time

import type { SearchResult } from '@edu/shared';
import type { TableKind } from './results-kind';
import { RankedHeader, RankScroll, ResultCard } from './result-card';

const HEADER_CATEGORY: Record<TableKind, string> = {
  school: 'schools',
  programme: 'institutions',
  institution: 'institution-list',
  material: 'materials',
};

/**
 * Search results as the ranked card list used on the home page (number, logo, name and rating, chips, price,
 * View / Compare / Shortlist). Featured (paid) results show "Featured" instead of a number, so payment never
 * looks like a rank.
 */
export function ResultsTable({
  kind,
  results,
  numbers,
  head = true,
}: {
  kind: TableKind;
  results: SearchResult[];
  /** Number per result; null for featured results. */
  numbers: (number | null)[];
  head?: boolean;
}) {
  return (
    <RankScroll className="space-y-2">
      {head && <RankedHeader category={HEADER_CATEGORY[kind]} />}
      <ol className="space-y-2" aria-label="Results">
        {results.map((r, i) => (
          <li key={r.id}>
            <ResultCard result={r} rank={numbers[i] ?? null} />
          </li>
        ))}
      </ol>
    </RankScroll>
  );
}
