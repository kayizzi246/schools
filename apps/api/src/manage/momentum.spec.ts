import { momentum, weekStart, type Lead } from './momentum';

// Wednesday 16 December 2026, 12:00 in Kampala.
const now = new Date('2026-12-16T09:00:00Z');
const ago = (hours: number) => new Date(now.getTime() - hours * 36e5);
const lead = (
  hoursAgo: number,
  replyAfter: number | null,
  status = replyAfter === null ? 'NEW' : 'REPLIED',
): Lead => ({
  createdAt: ago(hoursAgo),
  firstResponseAt: replyAfter === null ? null : new Date(ago(hoursAgo).getTime() + replyAfter * 36e5),
  status,
});
const run = (leads: Lead[], more: Partial<Parameters<typeof momentum>[0]> = {}) =>
  momentum({
    now,
    views: Array<number>(84).fill(0),
    leads,
    profileScore: 80,
    totals: { views: 0, leads: 0, reviews: 0 },
    ...more,
  });
const WEEK = 7 * 24;

describe('momentum', () => {
  it('weeks start on Monday in Kampala', () => {
    expect(weekStart(now).toISOString()).toBe('2026-12-13T21:00:00.000Z');
    expect(weekStart(new Date('2026-12-13T20:59:00Z')).toISOString()).toBe('2026-12-06T21:00:00.000Z');
    expect(weekStart(new Date('2026-12-13T21:00:00Z')).toISOString()).toBe('2026-12-13T21:00:00.000Z');
  });

  it('answer goal: this week plus every older lead that still waits', () => {
    const m = run([lead(10, 2), lead(5, null), lead(3 * WEEK, null), lead(3 * WEEK, 2)]);
    expect(m.goals.answered).toEqual({ done: 1, total: 3 });
  });

  it('fast goal leaves out leads that still have time; a lead closed without a reply is fine', () => {
    const m = run([lead(5, null), lead(60, null), lead(100, 10), lead(200, 72), lead(150, null, 'CLOSED')]);
    expect(m.goals.fast).toEqual({ done: 2, total: 4 });
  });

  it('streak: quiet weeks do not break it, a late reply does', () => {
    expect(run([]).streak).toBe(0);
    expect(run([lead(5, 1), lead(WEEK, 3), lead(3 * WEEK, 4)]).streak).toBe(3);
    expect(run([lead(5, 1), lead(WEEK, 3), lead(2 * WEEK, 90), lead(3 * WEEK, 4)]).streak).toBe(2);
    expect(run([lead(60, null), lead(WEEK, 3)]).streak).toBe(0);
    expect(run([lead(5, null), lead(WEEK, 3)]).streak).toBe(1); // still has time
  });

  it('compares 7 days with the 7 before, and spots the best week', () => {
    const views = [...Array<number>(70).fill(1), ...Array<number>(7).fill(2), ...Array<number>(7).fill(3)];
    expect(run([lead(5, 1), lead(WEEK + 5, 1)], { views })).toMatchObject({
      views: 21,
      viewsBefore: 14,
      leads: 1,
      leadsBefore: 1,
      bestWeek: true,
    });
    expect(run([], { views: [...views].reverse() }).bestWeek).toBe(false);
    expect(run([], { views: [...Array<number>(83).fill(0), 5] }).bestWeek).toBe(false); // nothing to compare to
  });

  it('milestones: the last one reached and the next one', () => {
    const m = run([], { totals: { views: 640, leads: 0, reviews: 1000 } }).milestones;
    expect(m).toEqual([
      { key: 'views', value: 640, reached: 500, next: 1000 },
      { key: 'leads', value: 0, reached: null, next: 1 },
      { key: 'reviews', value: 1000, reached: 100, next: null },
    ]);
  });
});
