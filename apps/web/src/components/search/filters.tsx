'use client';

import { track } from '@/lib/analytics';
import { Check, ChevronDown, LocateFixed, Search, SlidersHorizontal, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Category } from '@edu/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { FILTERS, RADII, type FilterDef, type Opt } from './filter-config';

export interface Lists {
  districts: { slug: string; name: string }[];
  subjects: { slug: string; name: string }[];
}

type Draft = URLSearchParams;
const NON_FILTER = new Set(['category', 'q', 'sort', 'page', 'view', 'display', 'lat', 'lng', 'where']);

/** Drop every filter but keep the search itself (category, words, place, sort). */
function clearAll(p: Draft) {
  const next = new URLSearchParams();
  for (const k of ['category', 'q', 'where', 'sort']) if (p.get(k)) next.set(k, p.get(k)!);
  return next;
}

function getAll(p: Draft, key: string) {
  return p
    .getAll(key)
    .flatMap((v) => v.split(','))
    .filter(Boolean);
}

/** A pill that wraps a real checkbox or radio (visually hidden), so keyboard, screen readers and tests still see it. */
const pill =
  'inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white px-2.5 text-[13px] lg:min-h-9 lg:px-3 lg:text-[13.5px] font-medium text-ink transition-colors select-none hover:border-navy/40 has-checked:border-navy has-checked:bg-navy has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-orange has-focus-visible:ring-offset-1';

/** One set of filter controls, editing a URLSearchParams draft. */
function FilterFields({
  category,
  draft,
  onChange,
  lists,
  idPrefix,
  hide = [],
}: {
  category: Category;
  draft: Draft;
  onChange: (next: Draft) => void;
  lists: Lists;
  idPrefix: string;
  /** Filters fixed by a section page, not shown. */
  hide?: string[];
}) {
  const set = (mut: (p: Draft) => void) => {
    const next = new URLSearchParams(draft);
    mut(next);
    next.delete('page');
    onChange(next);
  };
  const resolve = (opts: FilterDef & { kind: 'multi' }): Opt[] =>
    opts.options === 'districts'
      ? lists.districts.map((d) => ({ value: d.slug, label: d.name }))
      : opts.options === 'subjects'
        ? lists.subjects.map((s) => ({ value: s.slug, label: s.name }))
        : opts.options;
  const hasPlace = draft.has('lat') || draft.has('where');

  return (
    <div className="divide-y divide-line">
      {FILTERS[category]
        .filter((f) => f.kind === 'range' || !hide.includes(f.key))
        .map((f) => {
          const id = `${idPrefix}-${f.kind === 'range' ? f.keys[0] : f.key}`;
          if (f.kind === 'bool') {
            const on = draft.get(f.key) === 'true';
            return (
              <div key={f.key} className="py-2 lg:py-3">
                <label
                  className={cn(
                    'flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-[10px] px-2 text-[14px] font-medium transition-colors hover:bg-page',
                    on && 'text-navy',
                  )}
                >
                  {f.label}
                  <input
                    type="checkbox"
                    role="switch"
                    className="peer sr-only"
                    checked={on}
                    onChange={(e) => set((p) => (e.target.checked ? p.set(f.key, 'true') : p.delete(f.key)))}
                  />
                  <span
                    aria-hidden
                    className="relative h-5 w-9 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-navy peer-focus-visible:ring-2 peer-focus-visible:ring-orange after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4"
                  />
                </label>
              </div>
            );
          }
          const keys = f.kind === 'range' ? f.keys : [f.key];
          const count =
            f.kind === 'multi' ? getAll(draft, f.key).length : keys.filter((k) => draft.get(k)).length;
          return (
            <Section
              key={id}
              title={f.label}
              count={count}
              onClear={() => set((p) => keys.forEach((k) => p.delete(k)))}
              defaultOpen={!('collapsed' in f && f.collapsed) || count > 0}
            >
              {f.kind === 'multi' && (
                <MultiField
                  id={id}
                  label={f.label}
                  options={resolve(f)}
                  selected={getAll(draft, f.key)}
                  onToggle={(v, on) =>
                    set((p) => {
                      const cur = getAll(p, f.key).filter((x) => x !== v);
                      if (on) cur.push(v);
                      p.delete(f.key);
                      if (cur.length) p.set(f.key, cur.join(','));
                    })
                  }
                />
              )}
              {f.kind === 'single' && (
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={f.label}>
                  {[{ value: '', label: 'Any' }, ...f.options].map((opt) => (
                    <label key={opt.value} className={pill}>
                      <input
                        type="radio"
                        name={id}
                        className="sr-only"
                        checked={(draft.get(f.key) ?? '') === opt.value}
                        onChange={() => set((p) => (opt.value ? p.set(f.key, opt.value) : p.delete(f.key)))}
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
              )}
              {f.kind === 'range' && <RangeField id={id} def={f} draft={draft} set={set} />}
              {f.kind === 'radius' && (
                <div>
                  {!hasPlace && (
                    <p className="mb-2 rounded-[10px] bg-page px-3 py-2 text-[13px] text-muted">
                      Enter a place or use <span className="font-semibold text-ink">Near me</span> first.
                    </p>
                  )}
                  <div className="grid grid-cols-5 gap-1.5">
                    {RADII.map((r) => {
                      const on = draft.get('radiusKm') === String(r);
                      return (
                        <button
                          key={r}
                          type="button"
                          disabled={!hasPlace}
                          aria-pressed={on}
                          onClick={() =>
                            set((p) => (on ? p.delete('radiusKm') : p.set('radiusKm', String(r))))
                          }
                          className={cn(
                            'min-h-9 rounded-[10px] border text-[13px] font-semibold transition-colors disabled:opacity-40',
                            on
                              ? 'border-navy bg-navy text-white'
                              : 'border-line bg-white hover:border-navy/40',
                          )}
                        >
                          {r} km
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </Section>
          );
        })}
    </div>
  );
}

function Section({
  title,
  count,
  onClear,
  defaultOpen,
  children,
}: {
  title: string;
  count: number;
  onClear: () => void;
  defaultOpen: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="py-2 lg:py-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex min-h-9 flex-1 items-center gap-2 text-left text-[14px] font-bold text-ink"
        >
          {title}
          {count > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-navy px-1.5 text-[11px] font-bold text-white">
              {count}
            </span>
          )}
        </button>
        {count > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="min-h-9 px-1 text-[12.5px] font-semibold text-orange-text hover:underline"
          >
            Clear
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-hidden
          tabIndex={-1}
          className="grid size-7 place-items-center rounded-full text-muted hover:bg-page"
        >
          <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
        </button>
      </div>
      {open && <div className="mt-1.5 lg:mt-2">{children}</div>}
    </div>
  );
}

function MultiField({
  id,
  label,
  options,
  selected,
  onToggle,
}: {
  id: string;
  label: string;
  options: Opt[];
  selected: string[];
  onToggle: (value: string, on: boolean) => void;
}) {
  const [term, setTerm] = useState('');
  const long = options.length > 10;
  const shown = useMemo(() => {
    const t = term.toLowerCase();
    const list = t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
    // Selected first, so they are visible in long lists.
    return [
      ...list.filter((o) => selected.includes(o.value)),
      ...list.filter((o) => !selected.includes(o.value)),
    ];
  }, [options, selected, term]);

  // Short lists (levels, types…): pills that wrap.
  if (!long) {
    return (
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((o) => (
          <label key={o.value} htmlFor={`${id}-${o.value}`} className={pill}>
            <input
              id={`${id}-${o.value}`}
              type="checkbox"
              className="peer sr-only"
              checked={selected.includes(o.value)}
              onChange={(e) => onToggle(o.value, e.target.checked)}
            />
            <Check className="hidden size-3.5 peer-checked:block" aria-hidden />
            {o.label}
          </label>
        ))}
      </div>
    );
  }

  // Long lists (districts, subjects): search box and a scrolling checklist.
  return (
    <div>
      <div className="relative mb-2">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <Input
          aria-label={`Search ${label.toLowerCase()}`}
          placeholder={`Search ${label.toLowerCase()}…`}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="min-h-10 rounded-full pl-9"
        />
      </div>
      <div className="max-h-44 space-y-0.5 overflow-y-auto pr-1 lg:max-h-64">
        {shown.length === 0 && <p className="px-2 py-3 text-[13px] text-muted">No match for “{term}”.</p>}
        {shown.map((o) => {
          const on = selected.includes(o.value);
          return (
            <label
              key={o.value}
              htmlFor={`${id}-${o.value}`}
              className={cn(
                'flex min-h-9 cursor-pointer items-center gap-2.5 rounded-[10px] px-2 text-[14px] transition-colors hover:bg-page',
                on && 'bg-navy/[.06] font-semibold text-navy',
              )}
            >
              <input
                id={`${id}-${o.value}`}
                type="checkbox"
                className="size-4 accent-navy"
                checked={on}
                onChange={(e) => onToggle(o.value, e.target.checked)}
              />
              {o.label}
            </label>
          );
        })}
      </div>
    </div>
  );
}

function RangeField({
  id,
  def,
  draft,
  set,
}: {
  id: string;
  def: FilterDef & { kind: 'range' };
  draft: Draft;
  set: (m: (p: Draft) => void) => void;
}) {
  const [min, setMin] = useState(draft.get(def.keys[0]) ?? '');
  const [max, setMax] = useState(draft.get(def.keys[1]) ?? '');
  useEffect(() => {
    setMin(draft.get(def.keys[0]) ?? '');
    setMax(draft.get(def.keys[1]) ?? '');
  }, [draft, def.keys]);
  const commit = () =>
    set((p) => {
      const clean = (v: string) => v.replace(/[^\d]/g, '');
      if (clean(min)) p.set(def.keys[0], clean(min));
      else p.delete(def.keys[0]);
      if (clean(max)) p.set(def.keys[1], clean(max));
      else p.delete(def.keys[1]);
    });
  return (
    <form
      className="grid grid-cols-2 gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        commit();
      }}
    >
      <label htmlFor={`${id}-min`} className="text-[12px] font-semibold text-muted">
        Min
        <Input
          id={`${id}-min`}
          aria-label={`${def.label} minimum`}
          inputMode="numeric"
          placeholder={def.placeholder[0]}
          value={min}
          onChange={(e) => setMin(e.target.value)}
          onBlur={commit}
          className="mt-1 min-h-10"
        />
      </label>
      <label htmlFor={`${id}-max`} className="text-[12px] font-semibold text-muted">
        Max
        <Input
          id={`${id}-max`}
          aria-label={`${def.label} maximum`}
          inputMode="numeric"
          placeholder={def.placeholder[1]}
          value={max}
          onChange={(e) => setMax(e.target.value)}
          onBlur={commit}
          className="mt-1 min-h-10"
        />
      </label>
      <button type="submit" className="sr-only">
        Apply
      </button>
    </form>
  );
}

/** Desktop: filters apply as soon as they change. Phone: bottom sheet with a live result count. */
export function Filters({
  category,
  lists,
  total,
  lock = {},
  drawer = false,
}: {
  category: Category;
  lists: Lists;
  total: number;
  /** No side panel: a "Filters" button opens the filters as a drawer on every screen size. */
  drawer?: boolean;
  /** Fixed filter of a section page (not in the URL, not shown as a choice). */
  lock?: Record<string, string>;
}) {
  const hide = Object.keys(lock);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => new URLSearchParams(params.toString()));
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => setDraft(new URLSearchParams(params.toString())), [params]);

  const activeCount = [...new Set([...params.keys()])].filter((k) => !NON_FILTER.has(k)).length;
  const go = (p: Draft) => {
    const used = [...new Set([...p.keys()])].filter((k) => !NON_FILTER.has(k) && k !== 'preview');
    if (used.length) track('filter_used', { category, filters: used.join(',') });
    router.push(`${pathname}?${p.toString()}`, { scroll: false });
  };

  // Live count for the phone sheet (preview requests are not logged).
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      const q = new URLSearchParams(draft);
      q.set('category', category);
      for (const [k, v] of Object.entries(lock)) q.set(k, v);
      q.set('preview', '1');
      q.delete('page');
      void api<{ total: number }>(`/search?${q}`)
        .then((r) => setPreviewCount(r.total))
        .catch(() => setPreviewCount(null));
    }, 250);
    return () => clearTimeout(t);
  }, [draft, open, category, lock]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    sheetRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  async function nearMe() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const p = new URLSearchParams(params.toString());
      p.set('lat', pos.coords.latitude.toFixed(4));
      p.set('lng', pos.coords.longitude.toFixed(4));
      p.delete('where');
      if (!p.has('radiusKm')) p.set('radiusKm', '10');
      p.set('sort', 'distance');
      p.delete('page');
      go(p);
    });
  }

  return (
    <>
      {/* Desktop panel */}
      {!drawer && (
        <aside
          aria-label="Filters"
          className="hidden rounded-[16px] border border-line bg-white lg:sticky lg:top-[108px] lg:flex lg:max-h-[calc(100dvh-124px)] lg:flex-col lg:self-start"
        >
          <div className="border-b border-line p-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-[10px] bg-navy text-orange">
                <SlidersHorizontal className="size-4" aria-hidden />
              </span>
              <h2 className="flex-1 text-[16px] font-extrabold text-ink">
                Filters
                {activeCount > 0 && (
                  <span className="ml-2 rounded-full bg-orange/15 px-2 py-0.5 align-middle text-[12px] font-bold text-orange-text">
                    {activeCount} on
                  </span>
                )}
              </h2>
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => go(clearAll(params))}
                  className="min-h-9 px-1 text-[13px] font-semibold text-navy hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>
            {category !== 'materials' && (
              <button
                type="button"
                onClick={() => void nearMe()}
                className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-line text-[13.5px] font-semibold text-navy transition-colors hover:border-navy/40 hover:bg-page"
              >
                <LocateFixed className="size-4" aria-hidden /> Near me
              </button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">
            <FilterFields
              category={category}
              draft={new URLSearchParams(params.toString())}
              onChange={go}
              lists={lists}
              idPrefix="d"
              hide={hide}
            />
          </div>
        </aside>
      )}

      {/* Phone trigger (every size in drawer mode) */}
      <div className={cn('flex gap-2', !drawer && 'lg:hidden')}>
        <Button
          variant={drawer ? 'navy' : 'outline'}
          onClick={() => setOpen(true)}
          className={cn('flex-1', drawer && 'rounded-full px-4')}
          aria-haspopup="dialog"
          data-testid="filters-button"
        >
          <SlidersHorizontal className="size-4" aria-hidden /> {drawer ? 'Advanced filters' : 'Filters'}
          {activeCount ? ` (${activeCount})` : ''}
        </Button>
        {category !== 'materials' && (
          <Button
            variant="outline"
            onClick={() => void nearMe()}
            className={cn(drawer && 'rounded-full px-4')}
          >
            <LocateFixed className="size-4" aria-hidden /> Near me
          </Button>
        )}
      </div>

      {open && (
        <div
          className={cn('fixed inset-0 z-50', !drawer && 'lg:hidden')}
          role="dialog"
          aria-modal="true"
          aria-label="Filters"
        >
          <div className="absolute inset-0 bg-[#04170e]/40" onClick={() => setOpen(false)} />
          <div
            ref={sheetRef}
            tabIndex={-1}
            className={cn(
              'absolute inset-x-0 bottom-0 flex max-h-[80dvh] flex-col rounded-t-[18px] bg-white outline-none',
              drawer &&
                'md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[420px] md:rounded-t-none md:rounded-l-[18px]',
            )}
          >
            <div className="flex items-center justify-between border-b border-line py-1 pr-1 pl-4">
              <h2 className="text-[16px] font-bold">Filters</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex size-11 items-center justify-center"
                aria-label="Close filters"
              >
                <X />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4">
              <FilterFields
                category={category}
                draft={draft}
                onChange={setDraft}
                lists={lists}
                idPrefix="m"
                hide={hide}
              />
            </div>
            <div className="flex gap-2 border-t border-line px-4 py-2.5">
              <Button variant="outline" onClick={() => setDraft(clearAll(draft))}>
                Clear
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  setOpen(false);
                  go(draft);
                }}
              >
                Show {previewCount ?? total} results
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
