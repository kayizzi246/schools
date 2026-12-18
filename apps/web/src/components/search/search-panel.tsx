'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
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
import { FILTERS } from './filter-config';
import { FilterDialog, keysOf, type Extra } from './filter-dialog';
import { PanelSelect, type Opt, type PlaceSearch } from './panel-select';

/** Where the search is: the phone's location (lat/lng) or a place name. Kept when other boxes change. */
const LOC_KEYS = ['lat', 'lng', 'radiusKm', 'where'] as const;
const NO_LOC = { lat: '', lng: '', radiusKm: '', where: '' };
/** "Near me" covers this many km round the phone. */
const NEAR_ME_KM = '5';
import { RollingHint } from './rolling-hint';
import type { Lists } from './lists';

/** From which width a dropdown sits in the bar itself; below that (md up) it moves into the Filters dialog. */
type At = 'md' | 'lg' | 'xl' | '2xl';
type Field = { key: string; label: string; any: string; options: Opt[] | 'districts' | 'subjects'; at: At };

const o = (vals: readonly string[]): Opt[] => vals.map((v) => ({ value: v, label: label(v) }));

/**
 * The one search on every search page (owner, 2026-12-11; one row like a property site's search bar, 2026-12-12):
 * name box, the dropdowns (as many as fit), "Filters" for the rest and the advanced filters, then Search.
 * Phones keep all dropdowns in one row (no Filters button, owner 2026-12-12/18) that scrolls sideways, with the name box under it; the
 * name box floats at the top once scrolled past.
 */
const FIELDS: Record<Category, Field[]> = {
  schools: [
    { key: 'level', label: 'Level', any: 'All levels', options: o(SCHOOL_LEVELS), at: 'md' },
    { key: 'district', label: 'District', any: 'All districts', options: 'districts', at: 'lg' },
    { key: 'boarding', label: 'Type', any: 'Day or boarding', options: o(BOARDING_TYPES), at: 'lg' },
    { key: 'gender', label: 'Gender', any: 'Boys and girls', options: o(GENDERS), at: 'xl' },
    { key: 'religion', label: 'Religion', any: 'All religions', options: o(RELIGIONS), at: '2xl' },
  ],
  institutions: [
    { key: 'type', label: 'Type', any: 'All types', options: o(INSTITUTION_TYPES), at: 'md' },
    { key: 'district', label: 'District', any: 'All districts', options: 'districts', at: 'lg' },
    { key: 'award', label: 'Award', any: 'All awards', options: o(AWARD_LEVELS), at: 'lg' },
    { key: 'mode', label: 'Study mode', any: 'All study modes', options: o(STUDY_MODES), at: 'xl' },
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
  md: 'hidden md:hidden',
  lg: 'hidden md:flex lg:hidden',
  xl: 'hidden md:flex xl:hidden',
  '2xl': 'hidden md:flex 2xl:hidden',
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
  'inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-navy bg-white px-4 text-[15px] font-extrabold text-navy transition-colors hover:bg-[#e6f4e9] focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/30 focus-visible:outline-none';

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
  // Shown until the page comes back with the new search.
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const t = window.setTimeout(() => setPending(false), 15_000); // the spinner never stays on by mistake
    return () => window.clearTimeout(t);
  }, [pending]);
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
  // Phones: once the name box scrolls away it floats at the top of the screen (owner, 2026-12-18).
  const slot = useRef<HTMLDivElement>(null);
  const [floating, setFloating] = useState(false);
  useEffect(() => {
    const el = slot.current;
    if (!el) return;
    const phone = window.matchMedia('(max-width: 767px)');
    const io = new IntersectionObserver(([e]) =>
      setFloating(phone.matches && !e!.isIntersecting && e!.boundingClientRect.top < 0),
    );
    io.observe(el);
    const off = () => !phone.matches && setFloating(false);
    phone.addEventListener('change', off);
    return () => {
      io.disconnect();
      phone.removeEventListener('change', off);
    };
  }, []);
  const [draft, setDraft] = useState<Record<string, string>>(extrasFromParams);
  // The name last searched for, so results that arrive while someone is still typing do not undo their letters.
  const [sentQ, setSentQ] = useState(params.q ?? '');
  // A new search (from here, a removed chip, Back): the boxes follow the address.
  const seen = JSON.stringify(params);
  const [lastSeen, setLastSeen] = useState(seen);
  if (lastSeen !== seen) {
    setLastSeen(seen);
    setPending(false);
    setValues(initial);
    if ((params.q ?? '') !== sentQ.trim()) {
      setQ(params.q ?? '');
      setSentQ(params.q ?? '');
    }
  }
  const dirty = Object.values(values).some(Boolean) || q.trim() !== '';
  const activeExtras = extras.filter((f) => keysOf(f).some((k) => params[k])).length;
  // Dropdowns not in the bar at md–2xl count too, so the badge says what the dialog holds at that width.
  const hiddenActive = (at: At) =>
    fields.filter((f) => ORDER.indexOf(f.at) >= ORDER.indexOf(at) && values[f.key]).length;
  const lastAt = fields.reduce<At>((m, f) => (ORDER.indexOf(f.at) > ORDER.indexOf(m) ? f.at : m), 'md');

  const go = (
    next: Record<string, string>,
    query: string,
    more: Record<string, string> = {},
    typing = false,
  ) => {
    const rest = Object.fromEntries(Object.entries(keep).filter(([k]) => !fields.some((f) => f.key === k)));
    const loc = Object.fromEntries(LOC_KEYS.map((k) => [k, params[k] ?? '']));
    const href = searchHref(
      { ...rest, ...loc, ...more, ...next, q: query.trim() || undefined, page: undefined },
      category,
    );
    setPending(href !== window.location.pathname + window.location.search);
    setSentQ(query);
    // While typing, one step in the history, and the page does not jump.
    if (typing) router.replace(href, { scroll: false });
    else router.push(href);
  };

  // Searches by itself a moment after the last letter (owner, 2026-12-15), from two letters on; also when emptied.
  const searchTyped = useRef(() => {});
  useEffect(() => {
    searchTyped.current = () => go(values, q, {}, true);
  });
  useEffect(() => {
    const text = q.trim();
    if (text === sentQ.trim() || text.length === 1) return;
    const t = window.setTimeout(() => searchTyped.current(), 450);
    return () => window.clearTimeout(t);
  }, [q, sentQ]);

  // The District box also finds places on the map and the phone's location (owner, 2026-12-18).
  const placeLabel = params.lat
    ? 'Near me'
    : params.where && !params.district
      ? params.where.replace(/\b\w/g, (c) => c.toUpperCase())
      : null;
  const places: PlaceSearch = {
    current: placeLabel,
    nearMe: () => {
      if (!navigator.geolocation) {
        window.alert('This browser cannot share your location. Please pick a district or type a place.');
        return;
      }
      setPending(true);
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          go({ ...values, district: '' }, q, {
            ...NO_LOC,
            lat: pos.coords.latitude.toFixed(5),
            lng: pos.coords.longitude.toFixed(5),
            radiusKm: NEAR_ME_KM,
            sort: 'distance',
          }),
        () => {
          setPending(false);
          window.alert(
            'We could not get your location. Allow location for this site in your browser, or type a place such as Mengo.',
          );
        },
        { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 },
      );
    },
    pickPlace: (name) =>
      go({ ...values, district: '' }, q, { ...NO_LOC, where: name.toLowerCase(), sort: 'distance' }),
  };
  const sortAfterLoc = keep.sort === 'distance' ? '' : (keep.sort ?? '');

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
              // A district replaces "Near me" or a place.
              go(next, q, f.key === 'district' ? { ...NO_LOC, sort: sortAfterLoc } : {});
            }}
            places={f.key === 'district' ? places : undefined}
            className={cn(
              'w-max min-w-[132px] shrink-0 snap-start md:w-auto md:max-w-[240px] md:min-w-[120px] md:flex-[0_1_auto] md:shrink',
              IN_BAR[f.at],
            )}
          />
        ))}
      </div>

      {/* Phones: this slot keeps its place while the row inside floats. */}
      <div ref={slot} className="mt-3 h-12 md:contents">
        <div
          className={cn(
            'flex gap-2 md:contents',
            floating &&
              'fixed inset-x-2.5 top-[max(8px,env(safe-area-inset-top))] z-40 rounded-full bg-white p-1.5 shadow-[0_10px_28px_-8px_rgba(15,63,34,.45)] ring-1 ring-black/5 motion-safe:animate-[float-in_.2s_ease-out]',
          )}
        >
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
                  'pr-11 pl-11 text-[15px] font-extrabold text-[#111111] [&::-webkit-search-cancel-button]:appearance-none',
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
              else setValues(initial); // closed without "Show results": nothing changes
              setOpen(v);
            }}
          >
            <Dialog.Trigger asChild>
              <button type="button" className={cn(outlineBtn, 'max-md:hidden')} data-testid="filters-button">
                <SlidersHorizontal className="size-[18px]" aria-hidden />
                <span className="md:max-lg:sr-only">Filters</span>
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
            <FilterDialog
              open={open}
              category={category}
              view={params.view}
              extras={extras}
              draft={draft}
              setDraft={setDraft}
              optionsOf={optsOf}
              query={{
                ...params,
                ...values,
                ...draft,
                q: q.trim(),
                category,
                page: undefined,
                display: undefined,
              }}
              basics={
                /* Bar dropdowns that do not fit at this width (from md up; phones have them all in the row). */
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
              }
              onClear={() => {
                setDraft(Object.fromEntries(extraKeys.map((k) => [k, ''])));
                setValues(Object.fromEntries(fields.map((f) => [f.key, ''])));
              }}
              onApply={apply}
            />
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
      </div>
    </form>
  );
}
