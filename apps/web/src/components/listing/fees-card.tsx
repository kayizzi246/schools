'use client';

import { useState } from 'react';
import { ArrowRight, Info, Wallet } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

type Fee = { classLabel: string; boardingType: string; tuitionUGX: number; requirementsUGX: number | null };

/** "UGX 2.98M" for the tight rows; the full figure stays in the title attribute. */
function short(n: number) {
  if (n >= 1_000_000) return `UGX ${parseFloat((n / 1_000_000).toFixed(2))}M`;
  if (n >= 1_000) return `UGX ${Math.round(n / 1_000)}K`;
  return `UGX ${n}`;
}

/**
 * The side bar's fees card: the lowest fee in a dark band, a Boarding/Day switch, every class with its
 * per-term total and a bar showing how it compares, then the way to the full table and to ask.
 */
export function FeesCard({
  fees,
  year,
  minFee,
}: {
  fees: Fee[];
  year: number | null;
  minFee: number | null;
}) {
  const reduce = useReducedMotion();
  const types = (['BOARDING', 'DAY'] as const).filter((t) => fees.some((f) => f.boardingType === t));
  const [type, setType] = useState<string>(types[0] ?? 'DAY');
  const rows = fees
    .filter((f) => f.boardingType === type)
    .map((f) => ({ ...f, total: f.tuitionUGX + (f.requirementsUGX ?? 0) }));
  const max = Math.max(1, ...rows.map((r) => r.total));

  return (
    <section
      aria-labelledby="fees-card-title"
      className="overflow-hidden rounded-[22px] border border-line bg-white"
    >
      {/* Dark band: the headline figure */}
      <div className="relative overflow-hidden bg-navy px-5 pt-5 pb-6 text-white">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-12 size-44 rounded-full bg-orange/30 blur-3xl"
        />
        <div className="relative flex items-center justify-between gap-2">
          <h2
            id="fees-card-title"
            className="inline-flex items-center gap-2 text-[15px] font-bold text-white"
          >
            <span className="grid size-7 place-items-center rounded-[9px] bg-orange text-on-orange">
              <Wallet className="size-4" aria-hidden />
            </span>
            School fees
          </h2>
          {year && (
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] font-bold text-white/85">
              {year}
            </span>
          )}
        </div>
        <p className="relative mt-4 text-[12.5px] font-medium text-white/85">Fees from</p>
        <p className="relative font-display text-[28px] leading-tight font-extrabold tabular-nums">
          {minFee !== null ? ugx(minFee) : 'Ask the school'}
        </p>
        <p className="relative text-[12.5px] text-white/85">per term</p>
      </div>

      <div className="p-5">
        {fees.length === 0 ? (
          <p className="flex gap-2 text-[14px] text-muted">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            This school has not published its fees yet. Send them a message to ask.
          </p>
        ) : (
          <>
            {types.length > 1 && (
              <div
                role="group"
                aria-label="Fees for"
                className="mb-4 grid grid-cols-2 rounded-full border border-line bg-page p-1"
              >
                {types.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={type === t}
                    onClick={() => setType(t)}
                    className={cn(
                      'relative isolate h-9 rounded-full font-display text-[13px] font-bold transition-colors duration-200',
                      type === t ? 'text-white' : 'text-muted hover:text-ink',
                    )}
                  >
                    {type === t && (
                      <motion.span
                        layoutId="fees-card-type"
                        aria-hidden
                        transition={
                          reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 40 }
                        }
                        className="absolute inset-0 -z-10 rounded-full bg-navy"
                      />
                    )}
                    {t === 'BOARDING' ? 'Boarding' : 'Day'}
                  </button>
                ))}
              </div>
            )}

            <p className="mb-2 flex justify-between text-[12px] font-semibold tracking-wide text-muted uppercase">
              <span>Class</span>
              <span>Per term</span>
            </p>
            <ul className="space-y-3.5">
              {rows.map((r) => (
                <li key={r.classLabel}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[14px] font-semibold text-ink">{r.classLabel}</span>
                    <span
                      className="shrink-0 text-[14px] font-bold text-ink tabular-nums"
                      title={ugx(r.total)}
                    >
                      {short(r.total)}
                    </span>
                  </div>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-page">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-orange to-[#ffbf6b] transition-[width] duration-500"
                      style={{ width: `${(r.total / max) * 100}%` }}
                    />
                  </span>
                  {r.requirementsUGX ? (
                    <span className="mt-1 block text-[12px] text-muted tabular-nums">
                      Tuition {short(r.tuitionUGX)} · Requirements {short(r.requirementsUGX)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="mt-5 grid gap-2">
          <a
            href="#enquiry"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-orange px-4 text-[14px] font-bold text-on-orange transition-[background-color,transform] duration-200 hover:bg-orange-hover active:scale-[.97]"
          >
            Ask about fees
          </a>
          {fees.length > 0 && (
            <a
              href="#fees"
              className="group inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-[13.5px] font-semibold text-navy transition-colors hover:bg-page"
            >
              See the full fee table
              <ArrowRight
                className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden
              />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
