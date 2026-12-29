'use client';

import * as Dialog from '@radix-ui/react-dialog';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, LocateFixed, MapPin, Search, X, type LucideIcon } from 'lucide-react';
import { Fragment, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { api } from '@/lib/api';
import { INTER_TEXT } from '@/lib/inter';
import { cn } from '@/lib/utils';
import { showText, useCount } from './use-count';

export type Opt = { value: string; label: string };

/** A place from the API. Google's rows have an id and no point; the point is asked for when one is picked. */
export interface PlaceRow {
  id?: string;
  name: string;
  area: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  source: 'google' | 'osm';
}

/** Extra rows for the Location box: "Near me" and places on the map ("Mengo · Kampala"). */
export interface PlaceSearch {
  /** Use the phone's location. */
  nearMe: () => void;
  /** Search round a named place. */
  pickPlace: (place: PlaceRow, session: string) => void;
  /** What the box says while one of them is in use ("Near me", "Mengo"). */
  current?: string | null;
}

type Row = Opt & {
  kind: 'opt' | 'near' | 'place';
  place?: PlaceRow;
  /** Location box: a small heading above this row. */
  head?: string;
  /** Location box: says beside the name that it is a district. */
  tag?: boolean;
};

/** Most looked for, so they stand first in the Location box. */
const POPULAR = ['kampala', 'wakiso', 'mukono', 'jinja', 'mbarara', 'gulu'];
/** "Luwero" finds Luweero and "Ssembabule" finds Sembabule: capitals, spaces and double letters do not count. */
const plain = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/(.)\1+/g, '$1');

/** Letters typed and the pick after them belong to one Google search (a new id each time the box opens). */
const newSession = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * The search panel's dropdown: a bold box with its label on the top border. It opens a list with a tick on the
 * chosen item and a "find" box when the list is long (districts, subjects). Arrow keys, Enter and Escape work;
 * picking an item calls `onChange` (the panel searches straight away).
 *
 * Phones (under 768px, owner 2026-12-14): the list opens as a panel pinned to the top of the screen instead of a
 * dropdown, so it never flips off-screen, and the keyboard opens only when the "find" box is tapped.
 *
 * `many` (owner, 2026-12-29: "choose two religions at the same time"): every row has a tick box, a tap ticks it and the
 * list stays open. The big button under the list says how many there are ("Show 12 schools") and searches; so does
 * closing the list in any other way.
 */
export function PanelSelect({
  label,
  any,
  options,
  value,
  onChange,
  className,
  places,
  Icon,
  many = false,
  counted,
}: {
  label: string;
  /** The "no filter" choice, shown first, e.g. "All districts". */
  any: string;
  options: Opt[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  places?: PlaceSearch;
  /** From md up: a segment of the joined search bar, with this icon beside the label (without it: a box of its own). */
  Icon?: LucideIcon;
  /** More than one can be ticked; `value` is then a comma list ("CATHOLIC,ANGLICAN"). */
  many?: boolean;
  /** `many`: the search a choice would make and the words for its results, for "Show 12 schools". */
  counted?: { query: (value: string) => Record<string, string | undefined>; noun: [string, string] };
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const findRef = useRef<HTMLInputElement>(null);
  const searchable = options.length > 8 || Boolean(places);
  const all = useMemo<Opt[]>(() => [{ value: '', label: any }, ...options], [any, options]);
  const [found, setFound] = useState<PlaceRow[]>([]);
  const [looking, setLooking] = useState(false);
  const session = useRef('');
  const hasPlaces = Boolean(places);
  // Places on the map for what is typed (from 3 letters, a moment after the last one).
  useEffect(() => {
    const f = filter.trim();
    if (!hasPlaces || f.length < 3) {
      setFound([]);
      setLooking(false);
      return;
    }
    let stale = false; // an answer for older letters never replaces a newer one
    setLooking(true);
    const t = window.setTimeout(() => {
      api<PlaceRow[]>(`/search/places?q=${encodeURIComponent(f)}&session=${session.current}`)
        .catch(() => [])
        .then((r) => {
          if (stale) return;
          setFound(r);
          setLooking(false);
        });
    }, 300);
    return () => {
      stale = true;
      window.clearTimeout(t);
    };
  }, [filter, hasPlaces]);
  /** The Location box before anything is typed: near me, all, the popular districts, then every district. */
  const start = useMemo<Row[]>(() => {
    const rows = all.map((o): Row => ({ ...o, kind: 'opt' }));
    if (!hasPlaces) return rows;
    const popular = POPULAR.flatMap((p) => rows.filter((o) => o.value === p));
    const rest = rows.slice(1).filter((o) => !popular.includes(o));
    return [
      { value: '__near', label: 'Near me', kind: 'near' },
      rows[0]!,
      ...popular.map((o, i) => (i ? o : { ...o, head: 'Popular districts' })),
      ...rest.map((o, i) => (i ? o : { ...o, head: 'All districts' })),
    ];
  }, [all, hasPlaces]);
  const shown = useMemo<Row[]>(() => {
    const f = plain(filter);
    if (!f) return start;
    // Names that begin with what is typed come first.
    const opts = all
      .filter((o) => o.value && plain(o.label).includes(f))
      .sort((a, b) => Number(plain(b.label).startsWith(f)) - Number(plain(a.label).startsWith(f)))
      .map((o): Row => ({ ...o, kind: 'opt', tag: hasPlaces }));
    if (!hasPlaces) return opts;
    const names = new Set(opts.map((o) => o.label.toLowerCase()));
    const spots: Row[] = found
      .filter((x) => !names.has(x.name.toLowerCase()))
      .map((x, i) => ({ value: `__place${i}`, label: x.name, place: x, kind: 'place' }));
    return [...opts, ...spots];
  }, [all, filter, hasPlaces, found, start]);
  // ── more than one ──
  const [ticks, setTicks] = useState<string[]>([]);
  const chosenNow = many && !open ? atoms(value) : ticks;
  /** In the order of the list, so the same choice always gives the same address. */
  const ticked = [...new Set(options.flatMap((o) => atoms(o.value)))]
    .filter((v) => ticks.includes(v))
    .join(',');
  const count = useCount(many && open && Boolean(counted), counted?.query(ticked) ?? {});
  const isOn = (o: Row) => {
    if (places?.current && !(many && ticks.length)) return o.label === places.current && o.kind !== 'opt';
    if (o.kind !== 'opt') return false;
    if (!many) return o.value === value;
    return o.value ? atoms(o.value).every((v) => ticks.includes(v)) : !ticks.length;
  };
  /** Closes the list and searches when the ticks changed. */
  const finish = () => {
    setOpen(false);
    if (ticked !== value && !(places?.current && !ticked)) onChange(ticked);
  };
  const source = shown.find((o) => o.place)?.place?.source;
  const current = places?.current
    ? { value: '__current', label: places.current }
    : many
      ? { value, label: inWords(options, chosenNow) || any }
      : (all.find((o) => o.value === value) ?? all[0]!);
  const chosen = value !== '' || Boolean(places?.current);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const onOpenChange = (o: boolean) => {
    if (!o && many) return finish();
    setOpen(o);
    if (o) {
      setFilter('');
      setTicks(atoms(value));
      session.current = newSession();
      setActive(
        places?.current
          ? 0
          : Math.max(
              0,
              start.findIndex((x) => x.value === value),
            ),
      );
    }
  };
  const pick = (o: Row) => {
    if (many && o.kind === 'opt') {
      // "All districts" also takes away a place on the map, so it searches at once.
      if (!o.value && places?.current) {
        setOpen(false);
        return onChange('');
      }
      const mine = atoms(o.value);
      if (!o.value) setTicks([]);
      else setTicks((t) => (isOn(o) ? t.filter((v) => !mine.includes(v)) : [...new Set([...t, ...mine])]));
      return;
    }
    setOpen(false);
    if (o.kind === 'near') return places?.nearMe();
    if (o.kind === 'place') return o.place && places?.pickPlace(o.place, session.current);
    if (o.value !== value || places?.current) onChange(o.value);
  };
  const onKey = (e: KeyboardEvent) => {
    const last = shown.length - 1;
    if (e.key === 'ArrowDown') setActive((i) => Math.min(last, i + 1));
    else if (e.key === 'ArrowUp') setActive((i) => Math.max(0, i - 1));
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(last);
    else if (e.key === 'Enter' || (e.key === ' ' && !searchable)) {
      const o = shown[active];
      if (o) pick(o);
    } else return;
    e.preventDefault();
  };
  const optionId = (i: number) => `${id}-o${i}`;

  /** The same inside for the phone's panel and the dropdown. */
  const body = (
    <>
      {many && (
        <p className="shrink-0 px-3 pb-1.5 text-[15px] font-semibold text-ink md:pt-1.5">
          You can tick more than one.
        </p>
      )}
      {searchable && (
        <div className="relative mb-1.5 shrink-0">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            ref={findRef}
            type="text"
            role="combobox"
            aria-expanded
            aria-controls={`${id}-list`}
            aria-activedescendant={shown[active] ? optionId(active) : undefined}
            aria-label={`Find ${label.toLowerCase()}`}
            placeholder={places ? 'Type a district or town' : `Find ${label.toLowerCase()}…`}
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKey}
            autoComplete="off"
            className="h-11 w-full rounded-[10px] border-2 border-transparent bg-page pr-3 pl-9 text-[16px] md:text-[15px] font-normal text-ink placeholder:text-muted focus:border-navy/40 focus:outline-none"
          />
        </div>
      )}
      <ul
        ref={listRef}
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        aria-multiselectable={many || undefined}
        tabIndex={searchable ? -1 : 0}
        aria-activedescendant={!searchable && shown[active] ? optionId(active) : undefined}
        onKeyDown={searchable ? undefined : onKey}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none md:max-h-[330px]"
      >
        {shown.map((o, i) => {
          const sel = isOn(o);
          return (
            <Fragment key={`${o.kind}${o.value || '_any'}`}>
              {o.head && <RowHead text={o.head} />}
              <li
                id={optionId(i)}
                data-i={i}
                role="option"
                aria-selected={sel}
                onClick={() => pick(o)}
                onMouseMove={() => setActive(i)}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-2 rounded-[9px] px-3',
                  many && 'min-h-12 gap-3',
                  'text-[16px] md:text-[15px] font-normal',
                  i === active ? 'bg-[#e6f4e9] text-navy' : 'text-ink',
                  sel && (many ? 'font-[800] text-navy' : 'font-medium text-navy'),
                  o.kind === 'opt' && !o.value && !sel && 'text-muted',
                )}
              >
                {many && o.kind === 'opt' && <TickBox on={sel} />}
                <RowLabel o={o} />
                {sel && !(many && o.kind === 'opt') && (
                  <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />
                )}
              </li>
            </Fragment>
          );
        })}
        {shown.length === 0 && (
          <li role="presentation" className="px-3 py-3 text-[15px] text-muted">
            {looking ? 'Searching the map…' : `No match for “${filter}”`}
          </li>
        )}
      </ul>
      {source && <PlaceCredit source={source} />}
      {many && (
        <div className="mt-1.5 flex shrink-0 items-center gap-2 border-t border-line pt-2">
          {ticks.length > 0 && (
            <button
              type="button"
              onClick={() => setTicks([])}
              className="min-h-12 cursor-pointer rounded-[10px] px-3 text-[16px] font-bold text-navy underline underline-offset-4 hover:bg-page focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/50 focus-visible:outline-none"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={finish}
            className="min-h-12 flex-1 cursor-pointer rounded-[10px] bg-orange px-4 text-[17px] whitespace-nowrap max-[339px]:text-[15px] font-extrabold text-on-orange tabular-nums hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none"
          >
            <span aria-live="polite">{counted ? showText(count, counted.noun) : 'Done'}</span>
          </button>
        </div>
      )}
    </>
  );

  if (phone)
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        {/* Label on the box's top border on phones; above the box, like a form field, from md up. */}
        <div className={cn('relative md:flex md:flex-col md:gap-1.5', className)}>
          <Dialog.Trigger asChild>
            <button
              type="button"
              aria-haspopup="listbox"
              aria-labelledby={`${id}-label ${id}-value`}
              className={cn(
                'group relative flex h-12 w-full cursor-pointer items-center gap-2 rounded-full border-2 bg-white pr-3 pl-3.5 max-md:border-[1.5px] text-left text-[16px] md:text-[15px] font-[800] transition-colors focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/20 focus-visible:outline-none',
                chosen
                  ? 'border-navy text-navy max-md:border-[#2a7a4f]'
                  : 'border-[var(--field-border)] text-[#111111] hover:border-navy max-md:border-[#8a95a1]',
                open && 'border-navy max-md:border-[#2a7a4f]',
              )}
            >
              <span id={`${id}-value`} className="min-w-0 flex-1 truncate">
                {current.label}
              </span>
              <ChevronDown
                className={cn(
                  'size-[18px] shrink-0 text-navy transition-transform duration-200',
                  open && 'rotate-180',
                )}
                strokeWidth={2.5}
                aria-hidden
              />
            </button>
          </Dialog.Trigger>
          <span
            id={`${id}-label`}
            className="pointer-events-none absolute -top-2.5 left-4 bg-white px-1 text-[14px] leading-4 font-[800] text-ink md:static md:order-first md:bg-transparent md:px-0 md:text-[13.5px] md:leading-5"
          >
            {label}
          </span>
        </div>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0a0a0a]/45 backdrop-blur-[3px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content
            aria-describedby={undefined}
            onOpenAutoFocus={(e) => {
              // No keyboard until the "find" box is tapped; focus the list so arrow keys still work.
              e.preventDefault();
              listRef.current?.focus();
            }}
            className={`${INTER_TEXT} fixed inset-x-2 top-[max(8px,env(safe-area-inset-top))] z-50 flex max-h-[min(620px,calc(100dvh-16px))] flex-col rounded-[16px] border-2 border-navy/20 bg-white p-2 shadow-xl focus:outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-4`}
          >
            <div className="mb-1.5 flex shrink-0 items-center justify-between gap-2 pl-2">
              <Dialog.Title className="text-[17px] font-extrabold text-ink">{label}</Dialog.Title>
              <Dialog.Close
                aria-label="Close"
                className="grid size-11 cursor-pointer place-items-center rounded-[10px] text-ink hover:bg-page focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none"
              >
                <X className="size-5" aria-hidden />
              </Dialog.Close>
            </div>
            {body}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      {/* Label on the box's top border on phones; above the box, like a form field, from md up. */}
      <div className={cn('relative', Icon ? 'md:px-1' : 'md:flex md:flex-col md:gap-1.5', className)}>
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-haspopup="listbox"
            aria-labelledby={`${id}-label ${id}-value`}
            className={cn(
              'group relative flex h-12 w-full cursor-pointer items-center gap-2 rounded-full border-2 bg-white pr-3 pl-3.5 max-md:border-[1.5px] text-left text-[16px] md:text-[15px] font-[800] transition-colors focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/20 focus-visible:outline-none',
              chosen
                ? 'border-navy text-navy max-md:border-[#2a7a4f]'
                : 'border-[var(--field-border)] text-[#111111] hover:border-navy max-md:border-[#8a95a1]',
              open && 'border-navy max-md:border-[#2a7a4f]',
              Icon && [
                'md:h-[54px] md:items-end md:rounded-[10px] md:border-0 md:pr-2.5 md:pb-2 md:pl-3 md:hover:bg-[#f1f7f3] md:focus-visible:ring-2 md:focus-visible:ring-[#2a7a4f]/50',
                (chosen || open) && 'md:bg-[#e6f4e9] md:hover:bg-[#e6f4e9]',
              ],
            )}
          >
            <span id={`${id}-value`} className="min-w-0 flex-1 truncate">
              {current.label}
            </span>
            <ChevronDown
              className={cn(
                'size-[18px] shrink-0 text-navy transition-transform duration-200',
                Icon && 'md:self-center',
                open && 'rotate-180',
              )}
              strokeWidth={2.5}
              aria-hidden
            />
          </button>
        </Popover.Trigger>
        <span
          id={`${id}-label`}
          className={cn(
            'pointer-events-none absolute -top-2.5 left-4 bg-white px-1 text-[14px] leading-4 font-[800] text-ink md:bg-transparent md:px-0',
            Icon
              ? 'md:top-1.5 md:right-3 md:left-4 md:flex md:items-center md:gap-1.5 md:text-[13px] md:whitespace-nowrap'
              : 'md:static md:order-first md:text-[13.5px] md:leading-5',
          )}
        >
          {Icon && <Icon className="hidden size-3.5 shrink-0 text-navy md:block" aria-hidden />}
          {label}
        </span>
      </div>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (searchable ? findRef.current : listRef.current)?.focus();
          }}
          className={cn(
            INTER_TEXT,
            'z-50 flex max-h-[var(--radix-popover-content-available-height)] max-w-[calc(100vw-16px)] flex-col rounded-[14px] border-2 border-navy/20 bg-white p-1.5 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
            many
              ? 'w-[max(var(--radix-popover-trigger-width),330px)]'
              : 'w-[max(var(--radix-popover-trigger-width),240px)]',
          )}
        >
          {body}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** "O_LEVEL,A_LEVEL" (Secondary) stands for two values. */
const atoms = (v: string) => v.split(',').filter(Boolean);

/** The choice on the button: "Catholic", or "Catholic + 1 more". "Secondary" stands for O-Level and A-Level. */
function inWords(options: Opt[], picked: string[]) {
  const on = options.filter((o) => atoms(o.value).every((v) => picked.includes(v)));
  const names = on.filter(
    (o) =>
      !on.some(
        (x) =>
          atoms(x.value).length > atoms(o.value).length &&
          atoms(o.value).every((v) => atoms(x.value).includes(v)),
      ),
  );
  if (!names.length) return '';
  return names.length === 1 ? names[0]!.label : `${names[0]!.label} + ${names.length - 1} more`;
}

/** A big square tick box, the kind people know from paper forms. */
function TickBox({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-6 shrink-0 place-items-center rounded-[6px] border-2',
        on ? 'border-navy bg-navy text-white' : 'border-[#6b7885] bg-white',
      )}
    >
      {on && <Check className="size-4" strokeWidth={3.5} />}
    </span>
  );
}

/** Where the places come from; both services ask for this line. */
function PlaceCredit({ source }: { source: PlaceRow['source'] }) {
  return (
    <p className="shrink-0 px-3 pt-1.5 pb-0.5 text-right text-[12px] text-muted">
      {source === 'google' ? 'Google Maps' : '© OpenStreetMap contributors'}
    </p>
  );
}

/** "Popular districts" above the first of them. */
function RowHead({ text }: { text: string }) {
  return (
    <li role="presentation" className="px-3 pt-3 pb-1 text-[13px] font-bold text-muted">
      {text}
    </li>
  );
}

/** One row: "Near me" with a locate icon, a place with its area under it, or a plain choice. */
function RowLabel({ o }: { o: Row }) {
  if (o.kind === 'near')
    return (
      <span className="flex min-w-0 flex-1 items-center gap-2 text-navy">
        <LocateFixed className="size-4 shrink-0 text-orange-text" aria-hidden /> Near me
      </span>
    );
  if (o.kind === 'place')
    return (
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <MapPin className="size-4 shrink-0 text-orange-text" aria-hidden />
        <span className="min-w-0 truncate">
          {o.label}
          {o.place?.area && <span className="font-normal text-muted"> · {o.place.area}</span>}
        </span>
      </span>
    );
  return (
    <>
      <span className="min-w-0 flex-1 truncate">{o.label}</span>
      {o.tag && <span className="shrink-0 text-[13px] text-muted">District</span>}
    </>
  );
}
