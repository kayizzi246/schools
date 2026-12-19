'use client';

import { useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

export type FeeRow = {
  classLabel: string;
  boardingType: string;
  tuitionUGX: number;
  requirementsUGX?: number | null;
};

/** "Senior 1" → "S1", "Primary 4" → "P4". */
export const shortClass = (c: string) => c.replace(/\bSenior\s+/g, 'S').replace(/\bPrimary\s+/g, 'P');

const TERMS_PER_YEAR = 3;
const COL_LABEL: Record<string, string> = { DAY: 'Day', BOARDING: 'Boarding' };
/** One colour per column (owner, 2026-12-14: "different colours"): Day blue, Boarding purple; text on each 7:1+. */
const TONE: Record<string, { head: string; chip: string; pill: string }> = {
  DAY: { head: 'bg-[#0369a1]', chip: 'bg-[#e0f2fe] text-[#075985]', pill: 'bg-[#e0f2fe] text-[#075985]' },
  BOARDING: {
    head: 'bg-[#6d28d9]',
    chip: 'bg-[#ede9fe] text-[#4c1d95]',
    pill: 'bg-[#ede9fe] text-[#4c1d95]',
  },
};

/**
 * School fees as a full table (owner, 2026-12-12: "advanced tables"; colours 2026-12-14): a Per term / Per year switch
 * (orange when chosen), each column in its own colour (header and amount chips), class names as green pills, the
 * cheapest class in each column in green with a "Lowest" badge, a "Boarding extra" column when the school has both,
 * and coloured "from" pills in a warm footer. Phones: tight cells, so Day and Boarding are both on the screen at once
 * (the "Lowest" badge and "UGX" are left out there; the lowest amount is still green).
 */
export function FeesTable({
  fees,
  year,
  requirements = false,
}: {
  fees: FeeRow[];
  year: number | null;
  requirements?: boolean;
}) {
  const [perYear, setPerYear] = useState(false);
  const k = perYear ? TERMS_PER_YEAR : 1;
  const classes = [...new Set(fees.map((f) => f.classLabel))];
  const cols = (['DAY', 'BOARDING'] as const).filter((t) => fees.some((f) => f.boardingType === t));
  const cell = (c: string, t: string) => fees.find((f) => f.classLabel === c && f.boardingType === t);
  const both = cols.length === 2;
  const anyReq = requirements && fees.some((f) => f.requirementsUGX);
  const lowest = Object.fromEntries(
    cols.map((t) => [t, Math.min(...fees.filter((f) => f.boardingType === t).map((f) => f.tuitionUGX))]),
  ) as Record<string, number>;
  const money = (n: number) => (n * k).toLocaleString();
  const th =
    'px-2.5 py-3.5 text-[13px] font-extrabold tracking-[0.06em] text-white uppercase max-sm:tracking-normal sm:px-4';

  return (
    <div className="overflow-hidden rounded-[18px] bg-white shadow-[0_10px_30px_-18px_rgba(15,63,34,.45)] ring-1 ring-black/5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#f4f7f5] px-3 py-3 sm:px-4">
        <div role="group" aria-label="Show fees" className="inline-flex rounded-full bg-white p-1 shadow-sm">
          {[
            [false, 'Per term'],
            [true, 'Per year'],
          ].map(([v, text]) => (
            <button
              key={String(text)}
              type="button"
              aria-pressed={perYear === v}
              onClick={() => setPerYear(v as boolean)}
              className={cn(
                'min-h-9 rounded-full px-4 text-[14.5px] font-bold transition-colors',
                perYear === v ? 'bg-orange text-on-orange shadow-sm' : 'text-muted hover:text-ink',
              )}
            >
              {text}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[13.5px] text-muted">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#15803d] px-2 py-0.5 text-[12.5px] font-bold text-white">
            <BadgeCheck className="size-3.5" aria-hidden /> Lowest
          </span>
          <span className="max-sm:hidden">cheapest class in each column</span>
          <span className="sm:hidden">is in green</span>
        </span>
      </div>

      <div tabIndex={0} className="overflow-x-auto" aria-label="Fees per class">
        <table className="w-full text-left text-[15px] tabular-nums">
          <caption className="sr-only">
            School fees per class, {perYear ? 'per year (3 terms)' : 'per term'}, in UGX
          </caption>
          <thead>
            <tr>
              <th scope="col" className={cn(th, 'bg-navy')}>
                Class
              </th>
              {cols.map((t) => (
                <th key={t} scope="col" className={cn(th, 'text-right', TONE[t]!.head)}>
                  {COL_LABEL[t]}
                </th>
              ))}
              {both && (
                <th scope="col" className={cn(th, 'bg-[#b45309] text-right max-sm:hidden')}>
                  Boarding extra
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {classes.map((c, i) => {
              const day = cell(c, 'DAY');
              const board = cell(c, 'BOARDING');
              return (
                <tr
                  key={c}
                  className={cn('transition-colors hover:bg-[#fff7ea]', i % 2 === 1 && 'bg-[#f8faf9]')}
                >
                  <th scope="row" className="px-2.5 py-3 sm:px-4 sm:whitespace-nowrap">
                    <span className="inline-flex min-w-12 justify-center rounded-[14px] bg-[#dcfce7] px-2.5 py-1 text-[14px] leading-snug sm:rounded-full sm:px-3 font-extrabold text-[#14532d]">
                      {shortClass(c)}
                    </span>
                  </th>
                  {cols.map((t) => {
                    const f = cell(c, t);
                    return (
                      <td
                        key={t}
                        className="px-1.5 py-3 text-right align-middle last:pr-2.5 sm:px-4 sm:last:pr-4"
                      >
                        {f ? (
                          <>
                            <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                              {f.tuitionUGX === lowest[t] && classes.length > 1 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#15803d] px-2 py-0.5 text-[12px] font-bold text-white max-sm:sr-only">
                                  <BadgeCheck className="size-3" aria-hidden /> Lowest
                                </span>
                              )}
                              <span
                                className={cn(
                                  'inline-flex items-baseline gap-1 rounded-[10px] px-2 py-1.5 sm:px-3',
                                  f.tuitionUGX === lowest[t] && classes.length > 1
                                    ? 'bg-[#dcfce7] text-[#14532d] ring-1 ring-[#16a34a]/30'
                                    : TONE[t]!.chip,
                                )}
                              >
                                <span className="text-[12px] font-semibold max-sm:sr-only">UGX</span>
                                <span className="font-extrabold">{money(f.tuitionUGX)}</span>
                              </span>
                            </span>
                            {requirements && f.requirementsUGX ? (
                              <span className="block text-[13px] whitespace-nowrap text-muted">
                                + {f.requirementsUGX.toLocaleString()} req.
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <span className="text-muted" aria-label="Not offered">
                            —
                          </span>
                        )}
                      </td>
                    );
                  })}
                  {both && (
                    <td className="px-4 py-3 text-right font-bold whitespace-nowrap text-[#b45309] max-sm:hidden sm:px-4">
                      {day && board ? `+ ${money(board.tuitionUGX - day.tuitionUGX)}` : '—'}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-2 bg-[#fff7ea] px-4 py-3.5 text-[13.5px] text-[#6b4a1f] sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <p>
          {year ? `${year} fees. ` : ''}Amounts in UGX,{' '}
          {perYear ? 'per year (3 terms, estimate)' : 'per term'}, as given by the school.
          {anyReq ? ' “req.” is the extra cost of requirements (uniform, books, etc.), per term.' : ''}
        </p>
        <p className="flex flex-wrap gap-1.5">
          {cols.map((t) => (
            <span key={t} className={cn('rounded-full px-3 py-1 text-[13.5px] font-bold', TONE[t]!.pill)}>
              {COL_LABEL[t]} from UGX {money(lowest[t]!)}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
