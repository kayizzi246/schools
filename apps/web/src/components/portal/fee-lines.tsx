'use client';

import { Plus, Trash2 } from 'lucide-react';
import { CLASS_LABELS, feeClassText, readFeeClass, type SchoolLevel } from '@edu/shared';
import { TableBox, Td, Th } from '@/components/dashboard/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { FeeRow } from './types';

/** One line of the school fees structure (owner's Access form, 2026-12-28): a class and its fees for one term. */
export interface FeeLine {
  classText: string;
  amount: string;
  /** Older schools also gave the cost of requirements: no longer asked, but not lost when the fees are saved. */
  requirementsUGX: FeeRow['requirementsUGX'];
}

const digits = (v: string | number | null | undefined) => String(v ?? '').replace(/\D/g, '');
/** 850000 → 850,000 while typing. */
const grouped = (v: string) => (digits(v) ? Number(digits(v)).toLocaleString('en-US') : '');

export const linesOf = (fees: FeeRow[], boardingType: string): FeeLine[] =>
  fees.map((f) => ({
    classText: feeClassText(f, boardingType),
    amount: digits(f.tuitionUGX),
    requirementsUGX: f.requirementsUGX,
  }));

/** One empty line for each class the school teaches; two when it has day and boarding pupils. */
export function emptyLines(levels: SchoolLevel[], boardingType: string): FeeLine[] {
  const kinds = boardingType === 'BOTH' ? ['DAY', 'BOARDING'] : [boardingType];
  return levels
    .flatMap((l) => [...CLASS_LABELS[l]])
    .flatMap((classLabel) =>
      kinds.map((k) => ({
        classText: feeClassText({ classLabel, boardingType: k }, boardingType),
        amount: '',
        requirementsUGX: null,
      })),
    );
}

/** The lines with an amount, as the API takes them. */
export const feesOf = (lines: FeeLine[], boardingType: string) =>
  lines
    .filter((l) => digits(l.amount))
    .map((l) => ({
      ...readFeeClass(l.classText, boardingType),
      tuitionUGX: digits(l.amount),
      requirementsUGX: l.requirementsUGX === '' ? null : l.requirementsUGX,
    }));

export function FeeLines({
  lines,
  onChange,
  both,
}: {
  lines: FeeLine[];
  onChange: (lines: FeeLine[]) => void;
  /** Day and boarding pupils: say how to write the class. */
  both: boolean;
}) {
  const update = (i: number, patch: Partial<FeeLine>) =>
    onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <>
      <TableBox minWidth={300}>
        <thead>
          <tr>
            <Th>Class</Th>
            <Th>Term fees (UGX)</Th>
            <Th>
              <span className="sr-only">Remove</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <Td>
                <Input
                  aria-label={`Class, row ${i + 1}`}
                  value={l.classText}
                  maxLength={70}
                  onChange={(e) => update(i, { classText: e.target.value })}
                  aria-invalid={(Boolean(digits(l.amount)) && !l.classText.trim()) || undefined}
                  placeholder={both ? 'P1 Boarding' : 'P1'}
                />
              </Td>
              <Td>
                <Input
                  aria-label={`Term fees, ${l.classText || `row ${i + 1}`}`}
                  inputMode="numeric"
                  value={grouped(l.amount)}
                  onChange={(e) => update(i, { amount: digits(e.target.value) })}
                  placeholder="0"
                  className="font-semibold tabular-nums"
                />
              </Td>
              <Td>
                <Button
                  variant="outline"
                  className="w-11 px-0"
                  aria-label={`Remove row ${i + 1}`}
                  onClick={() => onChange(lines.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </Td>
            </tr>
          ))}
        </tbody>
      </TableBox>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          onClick={() => onChange([...lines, { classText: '', amount: '', requirementsUGX: null }])}
        >
          <Plus className="size-4" aria-hidden /> Add class
        </Button>
        {both && (
          <p className="text-[13.5px] text-muted">Write “P1 Day” and “P1 Boarding” when the fees differ.</p>
        )}
      </div>
    </>
  );
}
