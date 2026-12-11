'use client';

import * as Popover from '@radix-ui/react-popover';
import {
  BedDouble,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  GraduationCap,
  Laptop,
  Loader2,
  MapPin,
  Search,
  Tag,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useRef, useState, useTransition, type KeyboardEvent } from 'react';
import {
  AWARD_LEVELS,
  BOARDING_TYPES,
  GENDERS,
  label,
  MATERIAL_LEVELS,
  MATERIAL_TYPES,
  STUDY_MODES,
  type Category,
} from '@edu/shared';
import { searchHref } from '@/lib/search-url';
import type { Lists } from './lists';

type Opt = { value: string; label: string };
type Drop = { key: string; label: string; any: string; icon: LucideIcon; options: Opt[] | 'districts' };

const o = (vals: readonly string[]): Opt[] => vals.map((v) => ({ value: v, label: label(v) }));

/** The three dropdowns above the results (owner's choice, 2026-12-10): for schools day/boarding, gender, location. */
const DROPS: Record<Category, Drop[]> = {
  schools: [
    {
      key: 'boarding',
      label: 'Day or boarding',
      any: 'Day or boarding',
      icon: BedDouble,
      options: BOARDING_TYPES.map((v) => ({ value: v, label: v === 'BOTH' ? 'Day & boarding' : label(v) })),
    },
    { key: 'gender', label: 'Gender', any: 'Any gender', icon: Users, options: o(GENDERS) },
    { key: 'district', label: 'Location', any: 'All of Uganda', icon: MapPin, options: 'districts' },
  ],
  institutions: [
    { key: 'award', label: 'Award', any: 'Any award', icon: GraduationCap, options: o(AWARD_LEVELS) },
    { key: 'mode', label: 'Study mode', any: 'Any study mode', icon: Laptop, options: o(STUDY_MODES) },
    { key: 'district', label: 'Location', any: 'All of Uganda', icon: MapPin, options: 'districts' },
  ],
  materials: [
    { key: 'level', label: 'Level', any: 'Any level', icon: BookOpen, options: o(MATERIAL_LEVELS) },
    { key: 'type', label: 'Type', any: 'Any type', icon: FileText, options: o(MATERIAL_TYPES) },
    {
      key: 'price',
      label: 'Price',
      any: 'Free or paid',
      icon: Tag,
      options: [
        { value: 'FREE', label: 'Free' },
        { value: 'PAID', label: 'Paid' },
      ],
    },
  ],
};

/** Lists longer than this get a search box at the top of the pop-up. */
const SEARCH_FROM = 8;

/** Three dropdowns; picking one reloads the results with that filter (the section page's own filter stays). */
export function QuickFilters({
  category,
  params,
  lists,
}: {
  category: Category;
  /** The page's params, including the section's fixed filter. */
  params: Record<string, string | undefined>;
  lists: Lists;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const pick = (key: string, value: string) => {
    setBusyKey(key);
    start(() => router.push(searchHref({ ...params, [key]: value || undefined, page: undefined }, category)));
  };

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="quick-filters">
      {DROPS[category].map((d, i) => {
        const options =
          d.options === 'districts'
            ? lists.districts.map((x) => ({ value: x.slug, label: x.name }))
            : d.options;
        const raw = params[d.key] ?? '';
        const value = options.some((x) => x.value === raw) ? raw : '';
        return (
          <div key={d.key} className={i === 2 ? 'col-span-2 sm:col-span-1' : undefined}>
            <FilterDrop
              drop={d}
              options={options}
              value={value}
              busy={pending && busyKey === d.key}
              onPick={(v) => pick(d.key, v)}
            />
          </div>
        );
      })}
    </div>
  );
}

function FilterDrop({
  drop,
  options,
  value,
  busy,
  onPick,
}: {
  drop: Drop;
  options: Opt[];
  value: string;
  busy: boolean;
  onPick: (value: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const Icon = drop.icon;
  const active = value !== '';
  const current = options.find((x) => x.value === value)?.label ?? drop.any;
  const searchable = options.length > SEARCH_FROM;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all: Opt[] = [{ value: '', label: drop.any }, ...options];
    return q ? all.filter((x) => x.value !== '' && x.label.toLowerCase().includes(q)) : all;
  }, [query, options, drop.any]);

  const choose = (v: string) => {
    setOpen(false);
    setQuery('');
    if (v !== value) onPick(v);
  };

  const optionEls = () => Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
  const focusOption = (which: 'first' | 'last' | 'selected') => {
    const els = optionEls();
    const el =
      which === 'selected'
        ? (els.find((e) => e.getAttribute('aria-selected') === 'true') ?? els[0])
        : which === 'first'
          ? els[0]
          : els[els.length - 1];
    el?.focus();
    el?.scrollIntoView({ block: 'nearest' });
  };

  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const els = optionEls();
    const at = els.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      const el = els[Math.max(0, Math.min(els.length - 1, n))];
      el?.focus();
      el?.scrollIntoView({ block: 'nearest' });
    };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') {
      if (at <= 0 && searchable) {
        e.preventDefault();
        searchRef.current?.focus();
      } else go(at - 1);
    } else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(els.length - 1);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setQuery('');
      }}
    >
      <div className="relative">
        <Popover.Trigger
          aria-label={`${drop.label}: ${current}`}
          aria-haspopup="listbox"
          className={[
            'group flex h-14 w-full cursor-pointer items-center gap-2.5 rounded-[12px] border bg-white pr-9 pl-2.5 text-left transition',
            'focus-visible:border-[#2a7a4f] focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/15 focus-visible:outline-none',
            active ? 'border-[#2a7a4f]/60 bg-[#f3faf5]' : 'border-line hover:border-navy/40',
            open ? 'border-[#2a7a4f] ring-4 ring-[#2a7a4f]/15' : '',
          ].join(' ')}
          data-testid={`drop-${drop.key}`}
        >
          <span
            aria-hidden
            className={[
              'grid size-9 shrink-0 place-items-center rounded-[10px] transition',
              active ? 'bg-navy text-white' : 'bg-ok-bg text-navy group-hover:bg-[#cdebd8]',
            ].join(' ')}
          >
            {busy ? <Loader2 className="size-[18px] animate-spin" /> : <Icon className="size-[18px]" />}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[11px] font-semibold tracking-wide text-muted uppercase">
              {drop.label}
            </span>
            <span
              className={['block truncate text-[15px] font-semibold', active ? 'text-navy' : 'text-ink'].join(
                ' ',
              )}
            >
              {current}
            </span>
          </span>
          {!active && (
            <ChevronDown
              aria-hidden
              className={[
                'pointer-events-none absolute right-3 size-4 text-muted transition-transform',
                open ? 'rotate-180' : '',
              ].join(' ')}
            />
          )}
        </Popover.Trigger>
        {active && (
          <button
            type="button"
            onClick={() => onPick('')}
            aria-label={`Clear ${drop.label.toLowerCase()}`}
            className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-navy hover:bg-navy/10 focus-visible:ring-2 focus-visible:ring-[#2a7a4f] focus-visible:outline-none"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
      </div>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (searchable) searchRef.current?.focus();
            else focusOption('selected');
          }}
          className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[220px] overflow-hidden rounded-[14px] border border-line bg-white shadow-[0_12px_32px_-8px_rgba(20,83,45,0.28)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-top-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
        >
          {searchable && (
            <div className="border-b border-line p-2">
              <label htmlFor={`${id}-q`} className="sr-only">
                Search {drop.label.toLowerCase()}
              </label>
              <div className="relative">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                />
                <input
                  ref={searchRef}
                  id={`${id}-q`}
                  type="search"
                  value={query}
                  autoComplete="off"
                  placeholder={`Search ${drop.label.toLowerCase()}…`}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      focusOption('first');
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const first = shown[0];
                      if (first) choose(first.value);
                    }
                  }}
                  className="h-11 w-full rounded-[9px] border border-line bg-page pr-3 pl-9 text-[15px] text-ink placeholder:text-muted focus-visible:border-[#2a7a4f] focus-visible:bg-white focus-visible:outline-none"
                />
              </div>
            </div>
          )}
          <div
            ref={listRef}
            role="listbox"
            aria-label={drop.label}
            onKeyDown={onListKey}
            className="max-h-72 overflow-y-auto overscroll-contain p-1.5"
          >
            {shown.length === 0 ? (
              <p className="px-3 py-4 text-center text-sm text-muted">No match for “{query.trim()}”</p>
            ) : (
              shown.map((x) => {
                const selected = x.value === value;
                return (
                  <div
                    key={x.value || '__any'}
                    role="option"
                    aria-selected={selected}
                    tabIndex={-1}
                    onClick={() => choose(x.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        choose(x.value);
                      }
                    }}
                    className={[
                      'flex min-h-11 cursor-pointer items-center gap-2 rounded-[9px] px-3 text-[15px] outline-none',
                      'hover:bg-page focus-visible:bg-ok-bg focus-visible:text-navy',
                      selected ? 'font-semibold text-navy' : 'text-ink',
                      x.value === '' ? 'text-muted' : '',
                    ].join(' ')}
                  >
                    <span className="min-w-0 flex-1 truncate">{x.label}</span>
                    {selected && <Check aria-hidden className="size-4 shrink-0 text-navy" />}
                  </div>
                );
              })
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
