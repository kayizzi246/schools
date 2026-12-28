import { describe, expect, it } from 'vitest';
import { feesOf, fillClasses, linesOf, newLine } from './fee-lines';

const fee = (classLabel: string, boardingType: 'DAY' | 'BOARDING', tuitionUGX: number) => ({
  classLabel,
  boardingType,
  tuitionUGX,
  requirementsUGX: boardingType === 'DAY' ? 5000 : null,
});

describe('fees table: class, day, boarding', () => {
  it('puts day and boarding of a class on one line, and back again unchanged', () => {
    const fees = [
      fee('P1', 'DAY', 300000),
      fee('P1', 'BOARDING', 900000),
      fee('Senior 1 – Senior 2', 'DAY', 1),
    ];
    const lines = linesOf(fees);
    expect(lines.map((l) => [l.classLabel, l.DAY, l.BOARDING])).toEqual([
      ['P1', '300000', '900000'],
      ['Senior 1 – Senior 2', '1', ''],
    ]);
    expect(feesOf(lines)).toEqual(fees.map((f) => ({ ...f, tuitionUGX: String(f.tuitionUGX) })));
  });
  it('loses nothing when a class is there twice', () => {
    const fees = [fee('P1', 'DAY', 1), fee('P1', 'DAY', 2)];
    expect(feesOf(linesOf(fees))).toHaveLength(2);
  });
  it('follows the levels and keeps the amounts typed', () => {
    const typed = { ...newLine('P7'), DAY: '100' };
    const lines = fillClasses([typed, newLine('P1')], ['O_LEVEL']);
    expect(lines.map((l) => l.classLabel)).toEqual(['S1', 'S2', 'S3', 'S4', 'P7']);
    expect(fillClasses(lines, ['PRIMARY']).find((l) => l.classLabel === 'P7')?.DAY).toBe('100');
    expect(fillClasses([newLine('P1')], [])).toEqual([newLine()]);
  });
});
