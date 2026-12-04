import { describe, expect, it } from 'vitest';
import { normalizeUgPhone, maskPhone, splitEarning, searchParamsSchema, DISTRICTS } from './index';

describe('normalizeUgPhone', () => {
  it.each([
    ['0772123456', '+256772123456'],
    ['+256 772 123 456', '+256772123456'],
    ['256701234567', '+256701234567'],
    ['772-123-456', '+256772123456'],
  ])('%s → %s', (input, out) => expect(normalizeUgPhone(input)).toBe(out));
  it.each(['12345', '0872123456', '+254712345678', 'abc'])('rejects %s', (v) =>
    expect(normalizeUgPhone(v)).toBeNull(),
  );
  it('masks', () => expect(maskPhone('+256772123456')).toBe('+256 772 ••• 456'));
});

describe('splitEarning', () => {
  it('provider bears fee', () =>
    expect(splitEarning(10_000, 20, 3.5, 'PROVIDER')).toEqual({
      gross: 10000,
      commission: 2000,
      fee: 350,
      net: 7650,
    }));
  it('platform bears fee', () => expect(splitEarning(10_000, 20, 3.5, 'PLATFORM').net).toBe(8000));
  it('integers only', () => expect(Number.isInteger(splitEarning(3333, 17, 3.5, 'PROVIDER').net)).toBe(true));
});

describe('searchParamsSchema', () => {
  it('defaults and drops invalid values', () => {
    const p = searchParamsSchema.parse({ feesMax: 'abc', level: 'PRIMARY,BAD', sort: 'nope', page: '-3' });
    expect(p.category).toBe('schools');
    expect(p.feesMax).toBeUndefined();
    expect(p.level).toEqual(['PRIMARY']);
    expect(p.sort).toBe('relevance');
    expect(p.page).toBe(1);
  });
  it('accepts repeated keys', () =>
    expect(searchParamsSchema.parse({ curriculum: ['UNEB', 'CAMBRIDGE'] }).curriculum).toEqual([
      'UNEB',
      'CAMBRIDGE',
    ]));
});

it('has districts with unique slugs', () => {
  expect(DISTRICTS.length).toBeGreaterThan(130);
  expect(new Set(DISTRICTS.map((d) => d.slug)).size).toBe(DISTRICTS.length);
});
