'use client';

import { track } from '@/lib/analytics';
import { searchHref } from '@/lib/search-url';
import { MapPin, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { MATERIAL_LEVELS, type Category, type Suggestion } from '@edu/shared';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { label } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useTypingHint } from '@/lib/use-typing-hint';

export const TAB_COPY: Record<
  Category,
  {
    what: string;
    where: string;
    /** Examples typed one after another into the empty boxes. */
    tryWhat: string[];
    tryWhere: string[];
    chips: { label: string; params: Record<string, string> }[];
  }
> = {
  schools: {
    what: 'School or level',
    where: 'District or town',
    tryWhat: ['Primary boarding', 'Nursery school', 'A-Level science', 'International school'],
    tryWhere: ['Kampala', 'Wakiso', 'Near me', 'Mukono', 'Jinja'],
    chips: [
      { label: 'Nursery', params: { level: 'KINDERGARTEN' } },
      { label: 'Primary', params: { level: 'PRIMARY' } },
      { label: 'O-Level', params: { level: 'O_LEVEL' } },
      { label: 'A-Level', params: { level: 'A_LEVEL' } },
      { label: 'Boarding', params: { boarding: 'BOARDING' } },
      { label: 'International', params: { curriculum: 'CAMBRIDGE,IB' } },
    ],
  },
  institutions: {
    what: 'Course or institution',
    where: 'District',
    tryWhat: ['Nursing', 'Business diploma', 'Computer science', 'Teaching certificate'],
    tryWhere: ['Kampala', 'Anywhere', 'Mbarara', 'Gulu'],
    chips: [
      { label: 'Degrees', params: { award: 'DEGREE' } },
      { label: 'Diplomas', params: { award: 'DIPLOMA' } },
      { label: 'Certificates', params: { award: 'CERTIFICATE' } },
      { label: 'Evening', params: { mode: 'EVENING' } },
      { label: 'Online', params: { mode: 'ONLINE' } },
      { label: 'January intake', params: { intake: 'JAN' } },
    ],
  },
  materials: {
    what: 'Subject or title',
    where: 'Level',
    tryWhat: ['S4 Chemistry', 'PLE Maths', 'UACE Economics', 'P7 English'],
    tryWhere: [],
    chips: [
      { label: 'Past papers', params: { type: 'PAST_PAPER' } },
      { label: 'Free', params: { price: 'FREE' } },
      { label: 'PLE', params: { level: 'PRIMARY', type: 'PAST_PAPER' } },
      { label: 'UCE', params: { level: 'O_LEVEL', type: 'PAST_PAPER' } },
      { label: 'UACE', params: { level: 'A_LEVEL', type: 'PAST_PAPER' } },
      { label: 'Video lessons', params: { type: 'VIDEO' } },
    ],
  },
};

/** "What" + "Where" boxes with typo-tolerant autocomplete (after 2 letters). */
export function SearchBar({
  category,
  initialQ = '',
  initialWhere = '',
  variant = 'hero',
  extraParams,
  stacked = false,
  glow = false,
  pill = false,
  leading,
}: {
  category: Category;
  initialQ?: string;
  initialWhere?: string;
  variant?: 'hero' | 'compact';
  extraParams?: Record<string, string>;
  /** "What" on its own row, then "Where" + button: for narrow columns such as the split home hero. */
  stacked?: boolean;
  /** Dark single-row bar with a soft blue glow (home hero). */
  glow?: boolean;
  /** White rounded bar with an orange button, for the blue band on top of the search pages. */
  pill?: boolean;
  /** Extra control before the "What" box, e.g. the category picker in the home hero. */
  leading?: ReactNode;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialQ);
  const [where, setWhere] = useState(initialWhere);
  const [focus, setFocus] = useState<'q' | 'where' | null>(null);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const box = useRef<HTMLFormElement>(null);
  const copy = TAB_COPY[category];
  const whatRef = useRef<HTMLInputElement>(null);
  const whereRef = useRef<HTMLInputElement>(null);
  useTypingHint(whatRef, copy.what, 'Try: ', copy.tryWhat, !q && focus !== 'q');
  useTypingHint(whereRef, copy.where, 'In: ', copy.tryWhere, !where && focus !== 'where', 1400);

  useEffect(() => setQ(initialQ), [initialQ]);
  useEffect(() => setWhere(initialWhere), [initialWhere]);
  // "Where" means a place for schools/institutions but a level for materials: clear it when the category changes.
  const lastCategory = useRef(category);
  useEffect(() => {
    if (lastCategory.current === category) return;
    lastCategory.current = category;
    setWhere('');
    setItems([]);
  }, [category]);

  const term = focus === 'where' ? where : q;
  useEffect(() => {
    if (!focus || term.trim().length < 2 || (focus === 'where' && category === 'materials')) {
      setItems([]);
      return;
    }
    const t = setTimeout(() => {
      void api<Suggestion[]>(`/search/suggest?q=${encodeURIComponent(term)}`)
        .then((s) => {
          const list =
            focus === 'where'
              ? s.filter((x) => x.type === 'district')
              : s.filter((x) => x.type !== 'district' || category !== 'materials');
          setItems(list);
          setActive(-1);
        })
        .catch(() => setItems([]));
    }, 180);
    return () => clearTimeout(t);
  }, [term, focus, category]);

  function submit(overrides: { q?: string; where?: string } = {}) {
    const p = new URLSearchParams({ category, ...(extraParams ?? {}) });
    const qq = (overrides.q ?? q).trim();
    const ww = (overrides.where ?? where).trim();
    if (qq) p.set('q', qq);
    if (ww && !/^near me$/i.test(ww)) p.set('where', ww.toLowerCase());
    setItems([]);
    track('search', { search_term: qq || undefined, category, where: ww || undefined });
    if (/^near me$/i.test(ww) && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          p.set('lat', pos.coords.latitude.toFixed(4));
          p.set('lng', pos.coords.longitude.toFixed(4));
          p.set('radiusKm', '10');
          p.set('sort', 'distance');
          router.push(searchHref(p));
        },
        () => router.push(searchHref(p)),
      );
      return;
    }
    router.push(searchHref(p));
  }

  function pick(s: Suggestion) {
    if (s.href) {
      router.push(s.href);
      return;
    }
    if (s.type === 'district') {
      setWhere(s.label);
      setItems([]);
      if (focus === 'q') submit({ q: '', where: s.label });
      return;
    }
    setQ(s.label);
    submit({ q: s.label });
  }

  function onKey(e: React.KeyboardEvent) {
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a - 1 + items.length) % items.length);
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(items[active]!);
    } else if (e.key === 'Escape') setItems([]);
  }

  const hero = variant === 'hero' && !glow;
  const field = pill
    ? 'min-h-11 sm:min-h-12 w-full rounded-full border border-line bg-white pr-3 pl-10 text-[16px] md:text-[14px] text-ink placeholder:text-muted sm:border-0 sm:focus:bg-page'
    : glow
      ? 'min-h-11 md:min-h-12 w-full rounded-full border border-transparent bg-[#f1f7f3] pr-4 pl-11 text-[16px] md:text-[14px] text-ink placeholder:text-muted focus:border-navy/25 focus:bg-white'
      : 'min-h-11 sm:min-h-12 w-full rounded-[9px] border border-line bg-white pr-3 pl-10 text-[16px] md:text-[14px] text-ink placeholder:text-muted';
  const icon = cn(
    'pointer-events-none absolute top-1/2 size-5 -translate-y-1/2',
    glow ? 'left-4 text-navy/70' : 'left-3 text-muted',
  );
  return (
    <form
      ref={box}
      role="search"
      // Works before JavaScript loads (slow phones): a plain GET to the category page with the same params.
      action={searchHref({ ...extraParams }, category).split('?')[0]}
      method="get"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget as Node)) setTimeout(() => setFocus(null), 120);
      }}
      className={cn(
        'relative grid grid-cols-[minmax(0,1fr)_auto] gap-2',
        pill
          ? 'rounded-[22px] bg-white p-1.5 ring-1 ring-navy/10 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] sm:rounded-full sm:[&>label+label]:border-l sm:[&>label+label]:border-line'
          : glow
            ? 'rounded-[24px] bg-white p-1.5 ring-1 ring-navy/10 md:grid-cols-[168px_minmax(0,1.5fr)_minmax(0,1fr)_auto] md:rounded-full md:p-2'
            : stacked
              ? 'sm:grid-cols-[1fr_auto]'
              : 'sm:grid-cols-[1fr_1fr_auto]',
        hero && !pill ? 'rounded-[14px] bg-white p-2' : '',
      )}
    >
      {Object.entries(extraParams ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {leading && <div className="col-span-2 min-w-0 md:col-span-1">{leading}</div>}
      <label
        className={cn('relative col-span-2 block', glow ? 'md:col-span-1' : stacked ? '' : 'sm:col-span-1')}
      >
        <span className="sr-only">What</span>
        <Search className={icon} aria-hidden />
        <input
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocus('q')}
          onKeyDown={onKey}
          ref={whatRef}
          placeholder={copy.what}
          autoComplete="off"
          role="combobox"
          aria-expanded={focus === 'q' && items.length > 0}
          aria-controls={listId}
          aria-activedescendant={active >= 0 && focus === 'q' ? `${listId}-${active}` : undefined}
          className={field}
        />
      </label>
      <label className="relative block">
        <span className="sr-only">{category === 'materials' ? 'Level' : 'Where'}</span>
        <MapPin className={icon} aria-hidden />
        {category === 'materials' ? (
          <select name="where" value={where} onChange={(e) => setWhere(e.target.value)} className={field}>
            <option value="">Any level</option>
            {MATERIAL_LEVELS.map((l) => (
              <option key={l} value={l.toLowerCase()}>
                {label(l)}
              </option>
            ))}
          </select>
        ) : (
          <input
            name="where"
            value={where}
            onChange={(e) => setWhere(e.target.value)}
            onFocus={() => setFocus('where')}
            onKeyDown={onKey}
            ref={whereRef}
            placeholder={copy.where}
            autoComplete="off"
            list={`${listId}-near`}
            role="combobox"
            aria-expanded={focus === 'where' && items.length > 0}
            aria-controls={listId}
            className={field}
          />
        )}
        <datalist id={`${listId}-near`}>
          <option value="Near me" />
        </datalist>
      </label>
      <Button
        type="submit"
        size="lg"
        className={cn(
          'min-h-11',
          pill
            ? 'w-11 rounded-full px-0 sm:min-h-12 sm:w-auto sm:px-7'
            : glow
              ? 'w-11 rounded-full px-0 md:min-h-12 md:w-auto md:px-7'
              : 'w-11 px-0 sm:min-h-12 sm:w-auto sm:px-6',
        )}
      >
        <Search className={cn('size-5', glow ? 'md:hidden' : 'sm:hidden')} aria-hidden />
        <span className={glow ? 'max-md:sr-only' : 'max-sm:sr-only'}>Search</span>
      </Button>
      {focus && items.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full right-0 left-0 z-30 mt-1 overflow-hidden rounded-[14px] border border-line bg-white py-1 sm:right-auto sm:w-[calc(66%)]"
        >
          {items.map((s, i) => (
            <li
              key={`${s.type}-${s.value}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(s);
              }}
              className={cn(
                'flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-[14px]',
                i === active ? 'bg-page' : 'hover:bg-page',
              )}
            >
              <span className="truncate text-ink">{s.label}</span>
              <span className="shrink-0 text-xs text-muted capitalize">{s.type}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
