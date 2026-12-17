import type { SearchResult } from '@edu/shared';
import { RankedHeader, RankScroll, ResultCard } from './result-card';

export type TableKind = 'school' | 'programme' | 'institution' | 'material';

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
    <RankScroll className="space-y-3">
      {head && <RankedHeader category={HEADER_CATEGORY[kind]} />}
      <ol className="space-y-3" aria-label="Results">
        {results.map((r, i) => (
          <li key={r.id}>
            <ResultCard result={r} rank={numbers[i] ?? null} />
          </li>
        ))}
      </ol>
    </RankScroll>
  );
}

/** "41 more schools" under the list of a visitor without a pass. */
export const lockedName = (kind: TableKind, n: number) =>
  ({
    school: n === 1 ? 'school' : 'schools',
    programme: n === 1 ? 'programme' : 'programmes',
    institution: n === 1 ? 'university or college' : 'universities and colleges',
    material: n === 1 ? 'material' : 'materials',
  })[kind];

export function tableKind(category: string, view: string | undefined): TableKind {
  return category === 'schools'
    ? 'school'
    : category === 'materials'
      ? 'material'
      : view === 'institutions'
        ? 'institution'
        : 'programme';
}
