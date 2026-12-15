'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Loader2, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  AWARD_LEVELS,
  BOARDING_TYPES,
  GENDERS,
  INSTITUTION_TYPES,
  label,
  MATERIAL_LEVELS,
  MATERIAL_TYPES,
  RELIGIONS,
  SCHOOL_LEVELS,
  STUDY_MODES,
  type Category,
} from '@edu/shared';
import { searchHref } from '@/lib/search-url';
import { cn } from '@/lib/utils';
import { FILTERS, type FilterDef } from './filter-config';
import { PanelSelect, type Opt } from './panel-select';
import { RollingHint } from './rolling-hint';
import type { Lists } from './lists';

/** From which width a dropdown sits in the bar itself; below that (md up) it moves into the Filters dialog. */
type At = 'md' | 'lg' | 'xl' | '2xl';
type Field = { key: string; label: string; any: string; options: Opt[] | 'districts' | 'subjects'; at: At };

const o = (vals: readonly string[]): Opt[] => vals.map((v) => ({ value: v, label: label(v) }));

/**
 * The one search on every search page (owner, 2026-12-11; one row like a property site's search bar, 2026-12-12):
 * name box, the dropdowns (as many as fit), "Filters" for the rest and the advanced filters, then Search.
 * Phones keep all dropdowns in one row that scrolls sideways, with the name box and buttons under it.
 */
const FIELDS: Record<Category, Field[]> = {
  schools: [
    { key: 'level', label: 'Level', any: 'All levels', options: o(SCHOOL_LEVELS), at: 'md' },
    { key: 'boarding', label: 'Type', any: 'Day or boarding', options: o(BOARDING_TYPES), at: 'lg' },
    { key: 'gender', label: 'Gender', any: 'Boys and girls', options: o(GENDERS), at: 'xl' },
    { key: 'religion', label: 'Religion', any: 'All religions', options: o(RELIGIONS), at: '2xl' },
    { key: 'district', label: 'District', any: 'All districts', options: 'districts', at: 'lg' },
  ],
  institutions: [
    { key: 'type', label: 'Type', any: 'All types', options: o(INSTITUTION_TYPES), at: 'md' },
    { key: 'award', label: 'Award', any: 'All awards', options: o(AWARD_LEVELS), at: 'lg' },
    { key: 'mode', label: 'Study mode', any: 'All study modes', options: o(STUDY_MODES), at: 'xl' },
    { key: 'district', label: 'District', any: 'All districts', options: 'districts', at: 'lg' },
  ],
  materials: [
    { key: 'type', label: 'Type', any: 'All types', options: o(MATERIAL_TYPES), at: 'md' },
    { key: 'level', label: 'Level', any: 'All levels', options: o(MATERIAL_LEVELS), at: 'lg' },
    {
      key: 'price',
      label: 'Price',
      any: 'Free or paid',
      options: [
        { value: 'FREE', label: 'Free' },
        { value: 'PAID', label: 'Paid' },
      ],
      at: 'xl',
    },
    { key: 'subject', label: 'Subject', any: 'All subjects', options: 'subjects', at: 'lg' },
  ],
};

/** In the bar: hidden between md and the field's width (always shown in the phones' scrolling row). */
const IN_BAR: Record<At, string> = {
  md: '',
  lg: 'md:max-lg:hidden',
  xl: 'md:max-xl:hidden',
  '2xl': 'md:max-2xl:hidden',
};
/** The same dropdown in the Filters dialog: only while it is not in the bar. */
const IN_DIALOG: Record<At, string> = {
  md: 'hidden',
  lg: 'hidden md:max-lg:flex',
  xl: 'hidden md:max-xl:flex',
  '2xl': 'hidden md:max-2xl:flex',
};
/** The dialog's dropdown section: shown while any of the category's dropdowns is out of the bar. */
const DIALOG_GRID: Record<At, string> = {
  md: 'hidden',
  lg: 'hidden md:max-lg:grid',
  xl: 'hidden md:max-xl:grid',
  '2xl': 'hidden md:max-2xl:grid',
};
const ORDER: At[] = ['md', 'lg', 'xl', '2xl'];

const NAME_LABEL: Record<Category, string> = {
  schools: 'School name',
  institutions: 'University, college or course',
  materials: 'Title or topic',
};

/** Short hints that take turns in the empty name box (each fits a 360px phone). */
const HINTS: Record<Category, string[]> = {
  schools: ['Search school name…', 'e.g. St. Joseph’s', 'e.g. Greenfields', 'Type any part of a name'],
  institutions: ['Search university…', 'Or a college…', 'Or a course: Nursing', 'e.g. Business Admin'],
  materials: ['Search materials…', 'e.g. S4 Biology notes', 'e.g. PLE past papers', 'e.g. Chemistry videos'],
};

const box =
  'h-12 w-full rounded-full border-2 border-[var(--field-border)] bg-white px-4 text-[15px] text-ink transition-colors hover:border-navy/50 focus-visible:border-[#2a7a4f] focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/15 focus-visible:outline-none';
const outlineBtn =
  'inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-navy bg-white px-4 text-[17px] font-normal text-navy transition-colors hover:bg-[#e6f4e9] focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/30 focus-visible:outline-none';
const chip =
  'inline-flex min-h-10 cursor-pointer items-center rounded-full border-2 px-3.5 text-[14px] font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/25 focus-visible:outline-none';

/** Advanced filters (only in the dialog): every filter of the category that is not a bar dropdown. */
type Extra = Exclude<FilterDef, { kind: 'radius' }>;
const keysOf = (f: Extra) => (f.kind === 'range' ? f.keys : [f.key]);

export function SearchPanel({
  category,
  params,
  keep,
  lists,
}: {
  category: Category;
  /** The page's params with the section's fixed filter (the dropdowns start from these). */
  params: Record<string, string | undefined>;
  /** Params a new search keeps (sort, other filters, the section's filter). */
  keep: Record<string, string>;
  lists: Lists;
}) {
  const router = useRouter();
  const id = useId();
  const [pending, start] = useTransition();
  const fields = FIELDS[category];
  const extras = FILTERS[category].filter(
    (f): f is Extra => f.kind !== 'radius' && !fields.some((b) => keysOf(f as Extra).includes(b.key)),
  );
  const extraKeys = extras.flatMap(keysOf);
  const optionsOf = (f: Field): Opt[] =>
    f.options === 'districts'
      ? lists.districts.map((d) => ({ value: d.slug, label: d.name }))
      : f.options === 'subjects'
        ? lists.subjects.map((s) => ({ value: s.slug, label: s.name }))
        : f.options;
  const initial = Object.fromEntries(
    fields.map((f) => {
      const v = params[f.key] ?? '';
      return [f.key, optionsOf(f).some((x) => x.value === v) ? v : ''];
    }),
  );
  const extrasFromParams = () => Object.fromEntries(extraKeys.map((k) => [k, params[k] ?? '']));
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [q, setQ] = useState(params.q ?? '');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>(extrasFromParams);
  const dirty = Object.values(values).some(Boolean) || q.trim() !== '';
  const activeExtras = extras.filter((f) => keysOf(f).some((k) => params[k])).length;
  // Dropdowns not in the bar at md–2xl count too, so the badge says what the dialog holds at that width.
  const hiddenActive = (at: At) =>
    fields.filter((f) => ORDER.indexOf(f.at) >= ORDER.indexOf(at) && values[f.key]).length;
  const lastAt = fields.reduce<At>((m, f) => (ORDER.indexOf(f.at) > ORDER.indexOf(m) ? f.at : m), 'md');

  const go = (next: Record<string, string>, query: string, more: Record<string, string> = {}) => {
    const rest = Object.fromEntries(Object.entries(keep).filter(([k]) => !fields.some((f) => f.key === k)));
    const href = searchHref(
      { ...rest, ...more, ...next, q: query.trim() || undefined, page: undefined },
      category,
    );
    start(() => router.push(href));
  };

  const optsOf = (f: Extra): Opt[] =>
    f.kind === 'multi' || f.kind === 'single'
      ? f.options === 'subjects'
        ? lists.subjects.map((s) => ({ value: s.slug, label: s.name }))
        : f.options === 'districts'
          ? []
          : f.options
      : [];

  const apply = () => {
    const more = { ...draft };
    // A range typed the wrong way round is swapped, not refused.
    for (const f of extras)
      if (f.kind === 'range') {
        const [a, b] = f.keys;
        if (more[a] && more[b] && Number(more[a]) > Number(more[b]))
          [more[a], more[b]] = [more[b]!, more[a]!];
      }
    setOpen(false);
    go(values, q, more);
  };

  const badge = (n: number) =>
    n > 0 && (
      <span className="grid min-w-5 place-items-center rounded-full bg-orange px-1.5 text-[12px] leading-5 font-extrabold text-on-orange">
        {n}
      </span>
    );

  return (
    <form
      role="search"
      aria-label={`Search ${category}`}
      data-testid="search-panel"
      onSubmit={(e) => {
        e.preventDefault();
        go(values, q);
      }}
      className="py-3 md:flex md:items-end md:gap-2 md:py-3.5 xl:gap-2.5"
    >
      {/* Phones: one row that scrolls sideways; md up: each dropdown is a column of the one-row bar. */}
      <div className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pt-2.5 pb-1 [scrollbar-width:none] md:contents">
        {fields.map((f) => (
          <PanelSelect
            key={f.key}
            label={f.label}
            any={f.any}
            options={optionsOf(f)}
            value={values[f.key] ?? ''}
            onChange={(v) => {
              const next = { ...values, [f.key]: v };
              setValues(next);
              go(next, q);
            }}
            className={cn(
              'w-max min-w-[132px] shrink-0 snap-start md:w-auto md:max-w-[240px] md:min-w-[120px] md:flex-[0_1_auto] md:shrink',
              IN_BAR[f.at],
            )}
          />
        ))}
      </div>

      <div className="mt-3 flex gap-2 md:contents">
        <div className="relative min-w-0 flex-1 md:order-first md:flex md:min-w-[200px] md:flex-[1_1_240px] md:flex-col md:gap-1.5">
          <label
            htmlFor={`${id}-q`}
            className="max-md:sr-only md:text-[12px] md:leading-5 md:font-semibold md:text-ink"
          >
            {NAME_LABEL[category]}
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              id={`${id}-q`}
              type="search"
              name="q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoComplete="off"
              enterKeyHint="search"
              className={cn(
                box,
                'pr-11 pl-11 text-[17px] font-normal text-[#111111] [&::-webkit-search-cancel-button]:appearance-none',
              )}
            />
            <RollingHint hints={HINTS[category]} show={q === ''} />
            {q !== '' && (
              <button
                type="button"
                aria-label="Clear text"
                onClick={() => setQ('')}
                className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-ink hover:bg-page focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none"
              >
                <X className="size-[18px]" strokeWidth={2.25} aria-hidden />
              </button>
            )}
          </div>
        </div>

        <Dialog.Root
          open={open}
          onOpenChange={(v) => {
            if (v) setDraft(extrasFromParams());
            setOpen(v);
          }}
        >
          <Dialog.Trigger asChild>
            <button type="button" className={cn(outlineBtn, 'max-md:hidden')} data-testid="filters-button">
              <SlidersHorizontal className="size-[18px]" aria-hidden />
              <span className="max-lg:sr-only">Filters</span>
              {/* One badge per width range, matching what the dialog holds there. */}
              <span className="md:hidden">{badge(activeExtras)}</span>
              {ORDER.slice(1).map((at, i) => (
                <span
                  key={at}
                  className={cn(
                    'hidden',
                    i === 0 && 'md:max-lg:inline',
                    i === 1 && 'lg:max-xl:inline',
                    i === 2 && 'xl:max-2xl:inline',
                  )}
                >
                  {badge(activeExtras + hiddenActive(at))}
                </span>
              ))}
              <span className="hidden 2xl:inline">{badge(activeExtras)}</span>
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0a0a0a]/45 backdrop-blur-[3px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-[18px] bg-white data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[86dvh] md:w-[min(640px,calc(100vw-32px))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[16px] md:data-[state=closed]:slide-out-to-bottom-0 md:data-[state=closed]:zoom-out-95 md:data-[state=open]:slide-in-from-bottom-0 md:data-[state=open]:zoom-in-95"
            >
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <Dialog.Title className="text-[18px] font-extrabold text-ink">Filters</Dialog.Title>
                <Dialog.Close
                  aria-label="Close"
                  className="grid size-11 cursor-pointer place-items-center rounded-[9px] text-ink hover:bg-page focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none"
                >
                  <X className="size-5" aria-hidden />
                </Dialog.Close>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5">
                {/* Bar dropdowns that do not fit at this width (from md up; phones have them all in the row). */}
                <div className={cn('grid gap-4 sm:grid-cols-2', DIALOG_GRID[lastAt])}>
                  {fields.map((f) => (
                    <PanelSelect
                      key={f.key}
                      label={f.label}
                      any={f.any}
                      options={optionsOf(f)}
                      value={values[f.key] ?? ''}
                      onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))}
                      className={cn('w-full', IN_DIALOG[f.at])}
                    />
                  ))}
                </div>

                {extras.map((f) => (
                  <fieldset key={keysOf(f).join('-')}>
                    <legend className="mb-2.5 text-[14px] font-bold text-ink">{f.label}</legend>
                    {f.kind === 'range' ? (
                      <div className="flex items-center gap-2">
                        {f.keys.map((k, i) => (
                          <label key={k} className="min-w-0 flex-1">
                            <span className="sr-only">
                              {f.label}: {f.placeholder[i]}
                            </span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              step={f.step}
                              placeholder={f.placeholder[i]}
                              value={draft[k] ?? ''}
                              onChange={(e) =>
                                setDraft((s) => ({ ...s, [k]: e.target.value.replace(/\D/g, '') }))
                              }
                              className={cn(
                                box,
                                'font-semibold placeholder:font-medium placeholder:text-muted',
                              )}
                            />
                          </label>
                        ))}
                      </div>
                    ) : f.kind === 'bool' ? (
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold text-ink">
                        <input
                          type="checkbox"
                          checked={draft[f.key] === 'true'}
                          onChange={(e) =>
                            setDraft((s) => ({ ...s, [f.key]: e.target.checked ? 'true' : '' }))
                          }
                          className="size-5 accent-[#14532d]"
                        />
                        Yes, only these
                      </label>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {optsOf(f).map((opt) => {
                          const cur = (draft[f.key] ?? '').split(',').filter(Boolean);
                          const on = cur.includes(opt.value);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={on}
                              onClick={() =>
                                setDraft((s) => ({
                                  ...s,
                                  [f.key]:
                                    f.kind === 'single'
                                      ? on
                                        ? ''
                                        : opt.value
                                      : (on ? cur.filter((v) => v !== opt.value) : [...cur, opt.value]).join(
                                          ',',
                                        ),
                                }))
                              }
                              className={cn(
                                chip,
                                on
                                  ? 'border-navy bg-navy text-white'
                                  : 'border-[#cdd6df] bg-white text-ink hover:border-navy/50',
                              )}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </fieldset>
                ))}
              </div>

              <div className="flex gap-2 border-t border-line px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(Object.fromEntries(extraKeys.map((k) => [k, ''])));
                    setValues(Object.fromEntries(fields.map((f) => [f.key, ''])));
                  }}
                  className="inline-flex h-12 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[15px] font-bold text-navy underline-offset-4 hover:underline"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={apply}
                  data-testid="filters-apply"
                  className="ml-auto inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-orange px-6 text-[15px] font-bold text-on-orange transition-colors hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
                >
                  {pending && <Loader2 className="size-[18px] animate-spin" aria-hidden />}
                  Show results
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-navy px-5 text-[15px] font-extrabold text-white transition-colors hover:bg-navy-deep focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/30 focus-visible:outline-none disabled:opacity-80 min-[420px]:px-6"
        >
          {pending ? (
            <Loader2 className="size-[18px] animate-spin" aria-hidden />
          ) : (
            <Search className="size-[18px]" aria-hidden />
          )}
          <span className="max-[419px]:sr-only">Search</span>
        </button>
        {dirty && (
          <button
            type="button"
            title="Clear search"
            onClick={() => {
              const empty = Object.fromEntries(fields.map((f) => [f.key, '']));
              setValues(empty);
              setQ('');
              go(empty, '');
            }}
            className="inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--field-border)] text-navy hover:bg-page max-md:hidden"
          >
            <RotateCcw className="size-4" aria-hidden />
            <span className="sr-only">Clear search</span>
          </button>
        )}
      </div>
    </form>
  );
}
