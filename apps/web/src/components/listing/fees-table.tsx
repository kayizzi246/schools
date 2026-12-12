'use client';

import { useState } from 'react';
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

/**
 * School fees as a full table (owner, 2026-12-12: "advanced tables"): a Per term / Per year switch, a green header,
 * striped rows, UGX amounts, the lowest class in each column tagged, a "Boarding extra" column when the school has
 * both, and a summary in the footer. Scrolls sideways in its box on narrow phones.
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
  const th = 'px-4 py-3 text-[12px] font-bold tracking-[0.05em] uppercase sm:px-5';

  return (
    <div className="overflow-hidden rounded-[12px] border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
        <div role="group" aria-label="Show fees" className="inline-flex rounded-[10px] bg-page p-1">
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
                'min-h-9 rounded-[8px] px-3.5 text-[13.5px] font-bold transition-colors',
                perYear === v ? 'bg-navy text-white' : 'text-muted hover:text-ink',
              )}
            >
              {text}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted">
          <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[11.5px] font-bold text-ok">Lowest</span>
          cheapest class in each column
        </span>
      </div>

      <div tabIndex={0} className="overflow-x-auto" aria-label="Fees per class">
        <table className="w-full min-w-[340px] text-left text-[14px] tabular-nums">
          <caption className="sr-only">
            School fees per class, {perYear ? 'per year (3 terms)' : 'per term'}, in UGX
          </caption>
          <thead className="bg-navy text-white">
            <tr>
              <th scope="col" className={th}>
                Class
              </th>
              {cols.map((t) => (
                <th key={t} scope="col" className={cn(th, 'text-right')}>
                  {COL_LABEL[t]}
                </th>
              ))}
              {both && (
                <th scope="col" className={cn(th, 'text-right max-sm:hidden')}>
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
                  className={cn(
                    'border-t border-line transition-colors hover:bg-page',
                    i % 2 === 1 && 'bg-[#fafbfd]',
                  )}
                >
                  <th scope="row" className="px-4 py-3 font-bold whitespace-nowrap text-ink sm:px-5">
                    {shortClass(c)}
                  </th>
                  {cols.map((t) => {
                    const f = cell(c, t);
                    return (
                      <td key={t} className="px-4 py-3 text-right align-top sm:px-5">
                        {f ? (
                          <>
                            <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                              {f.tuitionUGX === lowest[t] && classes.length > 1 && (
                                <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[11px] font-bold text-ok">
                                  Lowest
                                </span>
                              )}
                              <span className="text-[11.5px] font-semibold text-muted">UGX</span>
                              <span className="font-bold text-ink">{money(f.tuitionUGX)}</span>
                            </span>
                            {requirements && f.requirementsUGX ? (
                              <span className="block text-[12px] whitespace-nowrap text-muted">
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
                    <td className="px-4 py-3 text-right whitespace-nowrap text-muted max-sm:hidden sm:px-5">
                      {day && board ? `+ ${money(board.tuitionUGX - day.tuitionUGX)}` : '—'}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-1 border-t border-line bg-[#fafbfd] px-4 py-3 text-[12.5px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p>
          {year ? `${year} fees. ` : ''}Amounts in UGX,{' '}
          {perYear ? 'per year (3 terms, estimate)' : 'per term'}, as given by the school.
          {anyReq ? ' “req.” is the extra cost of requirements (uniform, books, etc.), per term.' : ''}
        </p>
        <p className="font-semibold text-ink">
          {cols.map((t) => `${COL_LABEL[t]} from UGX ${money(lowest[t]!)}`).join(' · ')}
        </p>
      </div>
    </div>
  );
}
