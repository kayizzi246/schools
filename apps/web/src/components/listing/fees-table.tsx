'use client';

import { useState } from 'react';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

type Fee = { classLabel: string; boardingType: string; tuitionUGX: number; requirementsUGX: number | null };

export function FeesTable({ fees, year }: { fees: Fee[]; year: number | null }) {
  const types = (['BOARDING', 'DAY'] as const).filter((t) => fees.some((f) => f.boardingType === t));
  const [type, setType] = useState<string>(types[0] ?? 'DAY');
  if (!fees.length)
    return (
      <p className="text-muted">This school has not published its fees yet. Send them a message to ask.</p>
    );
  const rows = fees.filter((f) => f.boardingType === type);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{year ? `${year} fees, per term` : 'Per term'}</p>
        {types.length > 1 && (
          <div
            className="inline-flex overflow-hidden rounded-[9px] border border-line bg-white"
            role="group"
            aria-label="Fees for"
          >
            {types.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={type === t}
                onClick={() => setType(t)}
                className={cn('min-h-10 px-4 text-sm font-semibold', type === t ? 'bg-navy text-white' : '')}
              >
                {t === 'BOARDING' ? 'Boarding' : 'Day'}
              </button>
            ))}
          </div>
        )}
      </div>
      <div tabIndex={0} className="overflow-x-auto rounded-[14px] border border-line">
        <table className="w-full min-w-[480px] bg-white text-left">
          <thead>
            <tr className="border-b border-line text-sm text-muted">
              <th scope="col" className="px-4 py-3 font-semibold">
                Class
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Tuition
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Requirements
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((f) => (
              <tr key={f.classLabel} className="border-b border-line last:border-0">
                <th scope="row" className="px-4 py-3 font-medium">
                  {f.classLabel}
                </th>
                <td className="px-4 py-3 font-bold text-orange-text">{ugx(f.tuitionUGX)}</td>
                <td className="px-4 py-3">{ugx(f.requirementsUGX)}</td>
                <td className="px-4 py-3">{ugx(f.tuitionUGX + (f.requirementsUGX ?? 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
