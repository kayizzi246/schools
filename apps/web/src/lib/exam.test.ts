import { describe, expect, it } from 'vitest';
import { examRank } from './exam';

describe('examRank', () => {
  it('reads a published rank', () => {
    expect(examRank('PLE 2025: 10 of 15,329')).toEqual({
      code: 'PLE',
      exam: 'Primary leaving exam',
      year: '2025',
      rank: 10,
      of: 15329,
      top: 'Top 1%',
    });
    expect(examRank('UACE 2025: 266 of 2,400')).toMatchObject({ rank: 266, of: 2400, top: null });
    expect(examRank('UACE 2025: 240 of 2,400')?.top).toBe('Top 10%');
  });
  it('leaves other words alone', () => {
    for (const t of [null, '', '12th in the district', 'PLE 2025: 20 of 10']) expect(examRank(t)).toBeNull();
  });
});
