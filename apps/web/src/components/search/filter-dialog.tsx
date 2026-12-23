'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Check, Star, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Category, SearchResponse } from '@edu/shared';
import { api } from '@/lib/api';
import { featureIcon } from '@/lib/feature-icons';
import { ugx } from '@/lib/format';
import { INTER_TEXT } from '@/lib/inter';
import { cn } from '@/lib/utils';
import { chipLabel, type FilterDef } from './filter-config';
import type { Opt } from './panel-select';

/** A filter the dialog can show: all but the distance filter. */
export type Extra = Exclude<FilterDef, { kind: 'radius' }>;
export const keysOf = (f: Extra) => (f.kind === 'range' ? f.keys : [f.key]);
type Range = Extract<FilterDef, { kind: 'range' }>;
type Draft = Record<string, string>;

const focus = 'focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/25 focus-visible:outline-none';
const chip = cn(
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[16px] transition-colors',
  focus,
);
const on = 'bg-navy text-white';
const off = 'bg-[#f0f4f2] text-ink hover:bg-[#e2ebe6]';

const NOUN: Record<string, [string, string]> = {
  schools: ['school', 'schools'],
  institutions: ['university or college', 'universities and colleges'],
  programmes: ['programme', 'programmes'],
  materials: ['material', 'materials'],
};

/** Slider end and quick picks of each range. The end of the slider means "no limit". */
const thisYear = new Date().getFullYear();
const RANGES: Record<string, { min: number; max: number; picks: [string, string, string][] }> = {
  feesMin: {
    min: 0,
    max: 5_000_000,
    picks: [
      ['Under 500,000', '', '500000'],
      ['500,000 to 1M', '500000', '1000000'],
      ['1M to 2M', '1000000', '2000000'],
      ['Over 2M', '2000000', ''],
    ],
  },
  tuitionMin: {
    min: 0,
    max: 5_000_000,
    picks: [
      ['Under 1M', '', '1000000'],
      ['1M to 2M', '1000000', '2000000'],
      ['2M to 3M', '2000000', '3000000'],
      ['Over 3M', '3000000', ''],
    ],
  },
  priceMin: {
    min: 0,
    max: 50_000,
    picks: [
      ['Under 5,000', '', '5000'],
      ['5,000 to 10,000', '5000', '10000'],
      ['Over 10,000', '10000', ''],
    ],
  },
  yearMin: {
    min: 2000,
    max: thisYear,
    picks: [
      ['Last 3 years', String(thisYear - 2), ''],
      ['Last 5 years', String(thisYear - 4), ''],
      ['Last 10 years', String(thisYear - 9), ''],
    ],
  },
};

/** How many results the choices give, asked a moment after the last change (preview=1: counted, not logged). */
function useCount(open: boolean, query: Record<string, string | undefined>) {
  const [count, setCount] = useState<number | null>(null);
  const qs = new URLSearchParams(
    Object.entries(query).filter((e): e is [string, string] => Boolean(e[1])),
  ).toString();
  useEffect(() => {
    if (!open) return;
    let live = true;
    const t = window.setTimeout(() => {
      api<SearchResponse>(`/search?${qs}&preview=1`)
        .then((r) => live && setCount(r.total))
        .catch(() => live && setCount(null)); // the button then just says "Show results"
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [open, qs]);
  return count;
}

/**
 * The advanced filters (owner, 2026-12-15: "make the filter advanced"): a list of sections on the left, the choices on
 * the right, what is chosen as removable chips on top, and a button that says how many results there will be.
 * Opens from md up (phones have every dropdown in the search bar instead).
 */
export function FilterDialog({
  open,
  category,
  view,
  extras,
  draft,
  setDraft,
  optionsOf,
  query,
  basics,
  onClear,
  onApply,
}: {
  open: boolean;
  category: Category;
  view?: string;
  extras: Extra[];
  draft: Draft;
  setDraft: (next: Draft) => void;
  optionsOf: (f: Extra) => Opt[];
  /** The whole search as it would be with these choices, for the live count. */
  query: Record<string, string | undefined>;
  /** Dropdowns that do not fit in the bar at this width. */
  basics?: React.ReactNode;
  onClear: () => void;
  onApply: () => void;
}) {
  const body = useRef<HTMLDivElement>(null);
  const lock = useRef(0);
  const [at, setAt] = useState(0);
  const count = useCount(open, query);
  const set = (patch: Draft) => setDraft({ ...draft, ...patch });

  // Yes / no filters share one section.
  const bools = extras.filter((f) => f.kind === 'bool');
  const sections = [
    ...extras
      .filter((f) => f.kind !== 'bool')
      .map((f) => ({ id: keysOf(f)[0]!, label: f.label, filters: [f] })),
    ...(bools.length ? [{ id: 'must', label: 'Must have', filters: bools }] : []),
  ];
  const chosenIn = (filters: Extra[]) =>
    filters.reduce(
      (n, f) =>
        n +
        (f.kind === 'multi'
          ? (draft[f.key] ?? '').split(',').filter(Boolean).length
          : Number(keysOf(f).some((k) => draft[k]))),
      0,
    );
  const clear = (filters: Extra[]) => set(Object.fromEntries(filters.flatMap(keysOf).map((k) => [k, ''])));

  const chosen = extras.flatMap((f) =>
    keysOf(f).flatMap((key) =>
      (draft[key] ?? '')
        .split(',')
        .filter(Boolean)
        .map((value) => ({
          key,
          value,
          text: chipLabel(key, value, (_, v) =>
            f.kind === 'multi' || f.kind === 'single'
              ? optionsOf(f).find((x) => x.value === v)?.label
              : undefined,
          ),
        })),
    ),
  );
  const [one, many] = NOUN[category === 'institutions' && view !== 'institutions' ? 'programmes' : category]!;

  const jump = (i: number) => {
    const b = body.current;
    const el = b?.querySelectorAll<HTMLElement>('[data-section]')[i];
    if (!b || !el) return;
    lock.current = Date.now() + 700; // the click decides, also for short sections at the end
    setAt(i);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    b.scrollTo({ top: el.offsetTop - 8, behavior: calm ? 'auto' : 'smooth' });
  };

  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0a0a0a]/45 backdrop-blur-[3px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      <Dialog.Content
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          // The title takes the focus, so no button shows a focus ring on opening.
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector('h2')?.focus();
        }}
        className={`${INTER_TEXT} fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-[24px] bg-white data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(720px,calc(100dvh-32px))] md:max-h-none md:w-[min(920px,calc(100vw-32px))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px] md:data-[state=open]:zoom-in-95`}
      >
        <div className="flex shrink-0 items-center gap-3 pt-3 pr-3 pb-2 pl-6">
          <Dialog.Title tabIndex={-1} className="shrink-0 text-[21px] font-[700] text-ink outline-none">
            Filters
          </Dialog.Title>
          {/* What is chosen, in one line that scrolls sideways. */}
          <ul
            aria-label="Chosen filters"
            className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]"
          >
            {chosen.map(({ key, value, text }) => (
              <li key={`${key}-${value}`} className="shrink-0">
                <button
                  type="button"
                  aria-label={`Remove ${text}`}
                  onClick={() =>
                    set({
                      [key]: (draft[key] ?? '')
                        .split(',')
                        .filter((v) => v && v !== value)
                        .join(','),
                    })
                  }
                  className={cn(
                    'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#d9f2e2] pr-2.5 pl-3.5 text-[14.5px] whitespace-nowrap text-[#14532d] hover:bg-[#c5e9d2]',
                    focus,
                  )}
                >
                  {text} <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <Dialog.Close
            aria-label="Close"
            className={cn(
              'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-page hover:text-ink',
              focus,
            )}
          >
            <X className="size-5" aria-hidden />
          </Dialog.Close>
        </div>

        <div className="flex min-h-0 flex-1">
          <nav aria-label="Filter sections" className="w-[230px] shrink-0 overflow-y-auto p-3 max-md:hidden">
            <ul className="space-y-0.5">
              {sections.map((s, i) => {
                const n = chosenIn(s.filters);
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      aria-current={i === at ? 'true' : undefined}
                      onClick={() => jump(i)}
                      className={cn(
                        'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] px-3 text-left text-[15.5px] leading-tight transition-colors',
                        i === at ? 'bg-[#f0f4f2] font-[600] text-ink' : 'text-muted hover:text-ink',
                        focus,
                      )}
                    >
                      {s.label.replace(/ \(.*\)$/, '')}
                      {n > 0 && (
                        <span className="grid min-w-5 place-items-center rounded-full bg-navy px-1.5 text-[13px] leading-5 font-[600] text-white">
                          {n}
                          <span className="sr-only"> chosen</span>
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div
            ref={body}
            onScroll={(e) => {
              if (Date.now() < lock.current) return;
              const b = e.currentTarget;
              const tops = [...b.querySelectorAll<HTMLElement>('[data-section]')].map((x) => x.offsetTop);
              const end = b.scrollTop + b.clientHeight >= b.scrollHeight - 2;
              setAt(
                end ? tops.length - 1 : Math.max(0, tops.filter((t) => t <= b.scrollTop + 60).length - 1),
              );
            }}
            className="relative min-w-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pt-3 pb-6"
          >
            {basics}
            {sections.map((s) => (
              <section key={s.id} data-section role="group" aria-labelledby={`f-${s.id}`} className="min-w-0">
                <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
                  <h3 id={`f-${s.id}`} className="text-[18px] font-[600] text-ink">
                    {s.label}
                  </h3>
                  {chosenIn(s.filters) > 0 && (
                    <button
                      type="button"
                      aria-label={`Clear ${s.label}`}
                      onClick={() => clear(s.filters)}
                      className={cn(
                        '-my-2 min-h-11 cursor-pointer rounded-full px-3 text-[15px] text-navy hover:underline',
                        focus,
                      )}
                    >
                      Clear
                    </button>
                  )}
                </div>
                {s.id === 'must' ? (
                  <div className="space-y-2">
                    {bools.map((f) => (
                      <Switch
                        key={f.key}
                        label={f.label}
                        checked={draft[f.key] === 'true'}
                        onChange={(v) => set({ [f.key]: v ? 'true' : '' })}
                      />
                    ))}
                  </div>
                ) : (
                  s.filters.map((f) =>
                    f.kind === 'range' ? (
                      <RangeFilter key={f.keys[0]} f={f} draft={draft} set={set} />
                    ) : f.kind === 'bool' ? null : (
                      <Options key={f.key} f={f} options={optionsOf(f)} draft={draft} set={set} />
                    ),
                  )
                )}
              </section>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 bg-white px-4 py-3 shadow-[0_-10px_24px_-18px_rgb(15_63_34/0.45)] sm:px-5">
          <button
            type="button"
            onClick={onClear}
            className={cn(
              'min-h-12 cursor-pointer rounded-full px-3 text-[16px] text-navy underline-offset-4 hover:underline',
              focus,
            )}
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={onApply}
            className="min-h-12 cursor-pointer rounded-full bg-orange px-5 text-[17px] font-[600] text-on-orange tabular-nums transition-colors hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
          >
            <span aria-live="polite">
              {count === null
                ? 'Show results'
                : count === 0
                  ? 'No matches yet'
                  : `Show ${count.toLocaleString()} ${count === 1 ? one : many}`}
            </span>
          </button>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}

function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-[16px] bg-[#f0f4f2] px-4 text-left text-[16.5px] text-ink',
        focus,
      )}
    >
      {label}
      <span
        aria-hidden
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full transition-colors',
          checked ? 'bg-[#1d7a45]' : 'bg-[#8a96a3]',
        )}
      >
        <span
          className={cn(
            'absolute top-1 left-1 size-5 rounded-full bg-white transition-transform motion-reduce:transition-none',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </button>
  );
}

function Options({
  f,
  options,
  draft,
  set,
}: {
  f: Extract<Extra, { kind: 'multi' | 'single' }>;
  options: Opt[];
  draft: Draft;
  set: (patch: Draft) => void;
}) {
  const cur = (draft[f.key] ?? '').split(',').filter(Boolean);
  const tiles = f.key === 'facilities';
  return (
    <div className={tiles ? 'grid grid-cols-2 gap-2 lg:grid-cols-3' : 'flex flex-wrap gap-2'}>
      {options.map((opt) => {
        const yes = cur.includes(opt.value);
        const Icon = featureIcon(opt.label);
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={yes}
            onClick={() =>
              set({
                [f.key]:
                  f.kind === 'single'
                    ? yes
                      ? ''
                      : opt.value
                    : (yes ? cur.filter((v) => v !== opt.value) : [...cur, opt.value]).join(','),
              })
            }
            className={cn(
              chip,
              tiles && 'min-h-13 gap-3 rounded-[16px] text-left leading-tight',
              yes ? on : off,
            )}
          >
            {tiles && <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />}
            {f.key === 'ratingMin' ? (
              <>
                <Star className="size-4 fill-orange text-orange" aria-hidden />
                {opt.value} and up
              </>
            ) : (
              <span className="min-w-0">{opt.label}</span>
            )}
            {yes && (
              <Check className={cn('size-4 shrink-0', tiles && 'ml-auto')} strokeWidth={2.5} aria-hidden />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** From / to: a slider with two handles, the same two numbers to type, and quick picks. */
function RangeFilter({ f, draft, set }: { f: Range; draft: Draft; set: (patch: Draft) => void }) {
  const [a, b] = f.keys;
  const { min, max, picks } = RANGES[a] ?? { min: 0, max: 100, picks: [] };
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const lo = draft[a] ? clamp(Number(draft[a])) : min;
  const hi = draft[b] ? clamp(Number(draft[b])) : max;
  const pct = (n: number) => ((n - min) / (max - min)) * 100;
  const say = (n: number) => (f.unit === 'year' ? String(n) : ugx(n));
  const grouped = (v: string) => (v && f.unit === 'ugx' ? Number(v).toLocaleString('en-US') : v);

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {picks.map(([text, from, to]) => {
          const yes = (draft[a] ?? '') === from && (draft[b] ?? '') === to;
          return (
            <button
              key={text}
              type="button"
              aria-pressed={yes}
              onClick={() => set(yes ? { [a]: '', [b]: '' } : { [a]: from, [b]: to })}
              className={cn(chip, yes ? on : off)}
            >
              {text}
            </button>
          );
        })}
      </div>

      <div className="range-two relative mx-3 mt-4 h-11">
        <span
          aria-hidden
          className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#dfe7e2]"
        />
        <span
          aria-hidden
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-navy"
          style={{ left: `${pct(Math.min(lo, hi))}%`, right: `${100 - pct(Math.max(lo, hi))}%` }}
        />
        <input
          type="range"
          aria-label={`${f.label}: lowest`}
          aria-valuetext={lo === min ? 'No lowest' : say(lo)}
          min={min}
          max={max}
          step={f.step}
          value={lo}
          onChange={(e) => {
            const n = Math.min(Number(e.target.value), hi - f.step);
            set({ [a]: n <= min ? '' : String(n) });
          }}
          // Near the end both handles can meet there: keep the lower one on top so it can be pulled back.
          style={{ zIndex: pct(lo) > 50 ? 2 : 1 }}
        />
        <input
          type="range"
          aria-label={`${f.label}: highest`}
          aria-valuetext={hi === max ? 'No highest' : say(hi)}
          min={min}
          max={max}
          step={f.step}
          value={hi}
          onChange={(e) => {
            const n = Math.max(Number(e.target.value), lo + f.step);
            set({ [b]: n >= max ? '' : String(n) });
          }}
          style={{ zIndex: 1 }}
        />
      </div>

      <div className="mt-2 grid grid-cols-2 gap-3">
        {f.keys.map((k, i) => (
          <label key={k} className="min-w-0">
            <span className="mb-1 block text-[14px] text-muted">{i === 0 ? 'From' : 'To'}</span>
            <input
              type="text"
              inputMode="numeric"
              aria-label={`${f.label}: ${f.placeholder[i]}`}
              placeholder={i === 0 ? 'No lowest' : 'No highest'}
              value={grouped(draft[k] ?? '')}
              onChange={(e) => set({ [k]: e.target.value.replace(/\D/g, '').slice(0, 9) })}
              className={cn(
                'h-12 w-full rounded-[14px] bg-[#f0f4f2] px-4 text-[17px] text-ink tabular-nums placeholder:text-muted',
                focus,
              )}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
