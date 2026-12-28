'use client';

import { Plus, Trash2 } from 'lucide-react';
import { CLASS_LABELS, type SchoolLevel } from '@edu/shared';
import { Dropdown } from '@/components/dashboard/dropdown';
import { TableBox, Td, Th } from '@/components/dashboard/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { FeeRow } from './types';

type Kind = FeeRow['boardingType'];
const KINDS: { kind: Kind; title: string }[] = [
  { kind: 'DAY', title: 'Day' },
  { kind: 'BOARDING', title: 'Boarding' },
];

/** One line of the fees table (owner, 2026-12-28): a class, then its Day and its Boarding fees for one term. */
export interface FeeLine {
  classLabel: string;
  DAY: string;
  BOARDING: string;
  /** Older schools also gave the cost of requirements: no longer asked, but not lost when the fees are saved. */
  requirements: Partial<Record<Kind, FeeRow['requirementsUGX']>>;
}

const digits = (v: string | number | null | undefined) => String(v ?? '').replace(/\D/g, '');
/** 850000 → 850,000 while typing. */
const grouped = (v: string) => (digits(v) ? Number(digits(v)).toLocaleString('en-US') : '');
const hasFees = (l: FeeLine) => Boolean(l.DAY || l.BOARDING);

export const newLine = (classLabel = ''): FeeLine => ({
  classLabel,
  DAY: '',
  BOARDING: '',
  requirements: {},
});
export const classesOf = (levels: readonly SchoolLevel[]): string[] =>
  levels.flatMap((l) => [...CLASS_LABELS[l]]);

/** Saved fees: Day and Boarding of one class come together on one line. */
export function linesOf(fees: FeeRow[]): FeeLine[] {
  const lines: FeeLine[] = [];
  for (const f of fees) {
    // The same class and kind twice (older uploads) keeps a line of its own: nothing is lost.
    let line = lines.find((l) => l.classLabel === f.classLabel && !l[f.boardingType]);
    if (!line) lines.push((line = newLine(f.classLabel)));
    line[f.boardingType] = digits(f.tuitionUGX);
    line.requirements[f.boardingType] = f.requirementsUGX;
  }
  return lines;
}

/** A line for every class of these levels, with what was typed already; other lines stay only if they have fees. */
export function fillClasses(lines: FeeLine[], levels: readonly SchoolLevel[]): FeeLine[] {
  const classes = classesOf(levels);
  const rest = lines.filter((l) => hasFees(l) && !classes.includes(l.classLabel));
  const own = classes.map((c) => lines.find((l) => l.classLabel === c) ?? newLine(c));
  return own.length + rest.length ? [...own, ...rest] : [newLine()];
}

/** The amounts, as the API takes them: one row per class and kind. */
export const feesOf = (lines: FeeLine[]) =>
  lines.flatMap((l) =>
    KINDS.filter(({ kind }) => l[kind]).map(({ kind }) => ({
      classLabel: l.classLabel,
      boardingType: kind,
      tuitionUGX: l[kind],
      requirementsUGX: l.requirements[kind] || null,
    })),
  );

export function FeeLines({
  lines,
  onChange,
  levels,
  boardingType,
}: {
  lines: FeeLine[];
  onChange: (lines: FeeLine[]) => void;
  /** What the school teaches: the classes in the list. */
  levels: readonly SchoolLevel[];
  /** A day school has no Boarding column, and the other way round, unless there are such fees already. */
  boardingType: string;
}) {
  const classes = classesOf(levels);
  const taken = new Set(lines.map((l) => l.classLabel));
  const free = classes.filter((c) => !taken.has(c));
  const kinds = KINDS.filter(
    ({ kind }) => boardingType === 'BOTH' || boardingType === kind || lines.some((l) => l[kind]),
  );
  const update = (i: number, patch: Partial<FeeLine>) =>
    onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <>
      <TableBox minWidth={kinds.length > 1 ? 336 : 280}>
        <thead>
          <tr>
            <Th className="max-sm:px-2">Class</Th>
            {kinds.map(({ kind, title }) => (
              <Th key={kind} className="max-sm:px-2">
                {title}
                <span className="max-sm:sr-only"> (UGX)</span>
              </Th>
            ))}
            <Th>
              <span className="sr-only">Remove</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => {
            // Its own class, and those no other line has.
            const options = classes.filter((c) => c === l.classLabel || !taken.has(c));
            // Names from before the list, e.g. "Senior 1 – Senior 2".
            if (l.classLabel && !options.includes(l.classLabel)) options.unshift(l.classLabel);
            return (
              <tr key={i}>
                <Td className="max-sm:px-1">
                  <Dropdown
                    className="max-sm:!gap-1 max-sm:!px-2 max-sm:text-[14px]"
                    aria-label={`Class, row ${i + 1}`}
                    value={l.classLabel}
                    onChange={(classLabel) => update(i, { classLabel })}
                    options={options.map((c) => ({ value: c, label: c }))}
                    placeholder={classes.length ? 'Choose class' : 'Choose the type first'}
                    disabled={!options.length}
                    invalid={hasFees(l) && !l.classLabel}
                  />
                </Td>
                {kinds.map(({ kind, title }) => (
                  <Td key={kind} className="max-sm:px-1">
                    <Input
                      aria-label={`${title} fees, ${l.classLabel || `row ${i + 1}`}`}
                      inputMode="numeric"
                      value={grouped(l[kind])}
                      onChange={(e) => update(i, { [kind]: digits(e.target.value) })}
                      placeholder="0"
                      className="font-semibold tabular-nums max-sm:px-2 max-sm:text-[14px]"
                    />
                  </Td>
                ))}
                <Td className="max-sm:px-1">
                  <Button
                    variant="outline"
                    className="w-11 !px-0 max-sm:w-9"
                    aria-label={`Remove ${l.classLabel || `row ${i + 1}`}`}
                    onClick={() => onChange(lines.filter((_, j) => j !== i))}
                  >
                    <Trash2 className="size-4 shrink-0" aria-hidden />
                  </Button>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </TableBox>
      {free.length > 0 && (
        <Button variant="outline" className="mt-3" onClick={() => onChange([...lines, newLine(free[0])])}>
          <Plus className="size-4" aria-hidden /> Add class
        </Button>
      )}
    </>
  );
}
