import type { SearchResult } from '@edu/shared';

export type TableKind = 'school' | 'programme' | 'institution' | 'material';

/** Rank of the i-th result on a page; featured results are skipped (they are not ranked). */
export function ranks(results: SearchResult[], page: number, pageSize: number): (number | null)[] {
  let n = (page - 1) * pageSize;
  return results.map((r) => (r.featured ? null : ++n));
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
