import { searchParamsSchema, type SearchParams } from '@edu/shared';
import { env } from '../config/env';
import { SearchController } from './search.controller';

/** Owner, 2026-12-17: without a pass only a few schools in the list; the rest after paying. */
describe('search without a pass', () => {
  const all = Array.from({ length: 20 }, (_, i) => ({ id: `s${i}` }));
  const search = jest.fn(async (p: SearchParams) => ({
    category: p.category,
    total: 46,
    page: p.page,
    pageSize: 20,
    counts: {},
    results: all,
  }));
  const topRated = jest.fn();
  const canView = jest.fn();
  const c = new SearchController({ search, topRated } as never, { canView } as never, {} as never);
  const run = (q: object) =>
    c.run(searchParamsSchema.parse(q), { cookies: { sid: 'x' } } as never, {} as never);
  const was = env.ACCESS_PASS_REQUIRED;
  afterEach(() => {
    env.ACCESS_PASS_REQUIRED = was;
    jest.clearAllMocks();
  });

  it('gives the first 5 and says how many are left, also when page 2 is asked for', async () => {
    canView.mockResolvedValue(false);
    for (const page of [1, 2]) {
      const r = await run({ category: 'schools', page });
      expect(r.results.map((x) => x.id)).toEqual(['s0', 's1', 's2', 's3', 's4']);
      expect(r).toMatchObject({ page: 1, total: 46, locked: 41 });
    }
  });

  it('gives everything with a pass, and materials to everyone', async () => {
    canView.mockResolvedValue(true);
    const r = await run({ category: 'institutions', page: 2 });
    expect(r.results).toHaveLength(20);
    expect(r).toMatchObject({ page: 2 });
    expect(r.locked).toBeUndefined();
    canView.mockResolvedValue(false);
    expect((await run({ category: 'materials' })).results).toHaveLength(20);
  });

  it('the public "top" list is no way around it', () => {
    env.ACCESS_PASS_REQUIRED = true;
    c.top({ category: 'schools', limit: 50 });
    expect(topRated).toHaveBeenLastCalledWith('schools', 5);
    c.top({ category: 'materials', limit: 50 });
    expect(topRated).toHaveBeenLastCalledWith('materials', 50);
    env.ACCESS_PASS_REQUIRED = false;
    c.top({ category: 'schools', limit: 50 });
    expect(topRated).toHaveBeenLastCalledWith('schools', 50);
  });
});
