'use client';

import { track } from '@/lib/analytics';
import { ChevronDown, LocateFixed, SlidersHorizontal, X } from 'lucide-react';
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

function getAll(p: Draft, key: string) {
  return p
    .getAll(key)
    .flatMap((v) => v.split(','))
    .filter(Boolean);
}

/** One set of filter controls, editing a URLSearchParams draft. */
function FilterFields({
  category,
  draft,
  onChange,
  lists,
  idPrefix,
}: {
  category: Category;
  draft: Draft;
  onChange: (next: Draft) => void;
  lists: Lists;
  idPrefix: string;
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
      {FILTERS[category].map((f) => {
        const id = `${idPrefix}-${f.kind === 'range' ? f.keys[0] : f.key}`;
        if (f.kind === 'bool') {
          return (
            <div key={f.key} className="py-3">
              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  className="size-4 accent-navy"
                  checked={draft.get(f.key) === 'true'}
                  onChange={(e) => set((p) => (e.target.checked ? p.set(f.key, 'true') : p.delete(f.key)))}
                />
                {f.label}
              </label>
            </div>
          );
        }
        return (
          <Section
            key={id}
            title={f.label}
            defaultOpen={!('collapsed' in f && f.collapsed) || ('key' in f && draft.has(f.key))}
          >
            {f.kind === 'multi' && (
              <MultiField
                id={id}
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
              <div className="space-y-1" role="radiogroup" aria-label={f.label}>
                {[{ value: '', label: 'Any' }, ...f.options].map((opt) => (
                  <label
                    key={opt.value}
                    className="flex min-h-9 cursor-pointer items-center gap-2 text-[13px]"
                  >
                    <input
                      type="radio"
                      name={id}
                      className="size-4 accent-navy"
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
                  <p className="mb-2 text-sm text-muted">Enter a place or use your location first.</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {RADII.map((r) => {
                    const on = draft.get('radiusKm') === String(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        disabled={!hasPlace}
                        aria-pressed={on}
                        onClick={() => set((p) => (on ? p.delete('radiusKm') : p.set('radiusKm', String(r))))}
                        className={cn(
                          'min-h-9 rounded-full border px-3 text-sm font-medium disabled:opacity-40',
                          on ? 'border-navy bg-navy text-white' : 'border-line bg-white',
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
  defaultOpen,
  children,
}: {
  title: string;
  defaultOpen: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="py-3">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-1 text-left text-[13px] font-semibold"
      >
        {title}
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}

function MultiField({
  id,
  options,
  selected,
  onToggle,
}: {
  id: string;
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
  return (
    <div>
      {long && (
        <Input
          aria-label="Filter options"
          placeholder="Type to filter…"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="mb-2 min-h-9"
        />
      )}
      <div className={cn('space-y-1', long && 'max-h-56 overflow-y-auto pr-1')}>
        {shown.map((o) => (
          <label
            key={o.value}
            htmlFor={`${id}-${o.value}`}
            className="flex min-h-9 cursor-pointer items-center gap-2 text-[13px]"
          >
            <input
              id={`${id}-${o.value}`}
              type="checkbox"
              className="size-4 accent-navy"
              checked={selected.includes(o.value)}
              onChange={(e) => onToggle(o.value, e.target.checked)}
            />
            {o.label}
          </label>
        ))}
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
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        commit();
      }}
    >
      <Input
        id={`${id}-min`}
        aria-label={`${def.label} minimum`}
        inputMode="numeric"
        placeholder={def.placeholder[0]}
        value={min}
        onChange={(e) => setMin(e.target.value)}
        onBlur={commit}
        className="min-h-10"
      />
      <span aria-hidden>–</span>
      <Input
        id={`${id}-max`}
        aria-label={`${def.label} maximum`}
        inputMode="numeric"
        placeholder={def.placeholder[1]}
        value={max}
        onChange={(e) => setMax(e.target.value)}
        onBlur={commit}
        className="min-h-10"
      />
      <button type="submit" className="sr-only">
        Apply
      </button>
    </form>
  );
}

/** Desktop: filters apply as soon as they change. Phone: bottom sheet with a live result count. */
export function Filters({ category, lists, total }: { category: Category; lists: Lists; total: number }) {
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
      q.set('preview', '1');
      q.delete('page');
      void api<{ total: number }>(`/search?${q}`)
        .then((r) => setPreviewCount(r.total))
        .catch(() => setPreviewCount(null));
    }, 250);
    return () => clearTimeout(t);
  }, [draft, open]);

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
      <aside
        aria-label="Filters"
        className="hidden rounded-[14px] border border-line bg-white px-4 py-2 lg:sticky lg:top-[108px] lg:block lg:max-h-[calc(100dvh-124px)] lg:self-start lg:overflow-y-auto lg:overscroll-contain"
      >
        <div className="flex items-center justify-between py-2">
          <h2 className="text-base font-bold">Filters</h2>
          {category !== 'materials' && (
            <Button variant="link" size="sm" onClick={() => void nearMe()}>
              <LocateFixed className="size-4" aria-hidden /> Near me
            </Button>
          )}
        </div>
        <FilterFields
          category={category}
          draft={new URLSearchParams(params.toString())}
          onChange={go}
          lists={lists}
          idPrefix="d"
        />
      </aside>

      {/* Phone trigger */}
      <div className="flex gap-2 lg:hidden">
        <Button variant="outline" onClick={() => setOpen(true)} className="flex-1" aria-haspopup="dialog">
          <SlidersHorizontal className="size-4" aria-hidden /> Filters{activeCount ? ` (${activeCount})` : ''}
        </Button>
        {category !== 'materials' && (
          <Button variant="outline" onClick={() => void nearMe()}>
            <LocateFixed className="size-4" aria-hidden /> Near me
          </Button>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div
            ref={sheetRef}
            tabIndex={-1}
            className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[18px] bg-white outline-none"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-lg font-bold">Filters</h2>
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
              />
            </div>
            <div className="flex gap-2 border-t border-line p-4">
              <Button
                variant="outline"
                onClick={() => {
                  const p = new URLSearchParams();
                  for (const k of ['category', 'q', 'where', 'sort'])
                    if (draft.get(k)) p.set(k, draft.get(k)!);
                  setDraft(p);
                }}
              >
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
