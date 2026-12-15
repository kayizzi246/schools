'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  Church,
  CircleDot,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Landmark,
  Laptop,
  MapPin,
  Minus,
  Plus,
  Scale,
  ShieldCheck,
  Star,
  Tag,
  Timer,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAccess } from '@/components/access/access-provider';
import { Button, buttonVariants } from '@/components/ui/button';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { ApiError, api } from '@/lib/api';
import { clearCompare, toggleCompare, useCompare, type CompareCategory } from '@/lib/compare-store';
import { EMPTY, label, labels, responseTime, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

type Value = string | number | boolean | string[] | null;
interface Column {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  rows: Record<string, Value>;
}

const HREF: Record<CompareCategory, string> = {
  schools: '/schools',
  programmes: '/programmes',
  institutions: '/institutions',
  materials: '/materials',
};
/** Programmes are found on the universities search page. */
const SEARCH: Record<CompareCategory, string> = { ...HREF, programmes: '/institutions' };
const NOUN: Record<CompareCategory, string> = {
  schools: 'school',
  programmes: 'programme',
  institutions: 'university or college',
  materials: 'material',
};

function show(key: string, v: Value): string {
  if (v === null || v === undefined || (Array.isArray(v) && v.length === 0)) return EMPTY;
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return labels(v);
  if (typeof v === 'number') {
    if (/fees|tuition|price/i.test(key)) return v === 0 && /price/i.test(key) ? 'Free' : ugx(v);
    if (/replies/i.test(key)) return responseTime(v) ?? EMPTY;
    if (!Number.isFinite(v)) return EMPTY;
    if (/founded|year/i.test(key)) return String(v);
    return v.toLocaleString();
  }
  return /^[A-Z_]+$/.test(v) ? label(v) : v;
}

const num = (v: Value | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const list = (v: Value | undefined) => (Array.isArray(v) ? v : []);
/** The value only one column has at the top (or bottom); null when two share it or there is nothing to compare. */
function winner(values: (number | null)[], pick: 'min' | 'max'): number | null {
  const known = values.filter((v): v is number => v !== null);
  if (known.length < 2) return null;
  const best = Math[pick](...known);
  return known.filter((v) => v === best).length === 1 ? values.indexOf(best) : null;
}

/**
 * Compare: one card per item with its photo, price against the others, facts and ticked facilities. On laptops the
 * cards stand side by side with their rows lined up (subgrid) and the photo gives up height first, so everything
 * fits one screen. On phones and tablets the same cards are a swipe carousel with name tabs.
 */
export function CompareTable({ onClose }: { onClose: () => void }) {
  const items = useCompare();
  const [cols, setCols] = useState<Column[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const { unlocked, requirePass } = useAccess();
  const category = items[0]?.category;
  const ids = items.map((i) => i.id).join(',');

  useEffect(() => {
    if (!category || !ids) return setCols([]);
    let live = true;
    setError(null);
    setLocked(false);
    api<Column[]>(`/compare?category=${category}&ids=${ids}`)
      .then((r) => {
        // In the order they were picked.
        const order = ids.split(',');
        if (live) setCols([...r].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)));
      })
      .catch((e: unknown) => {
        if (!live) return;
        if (e instanceof ApiError && e.status === 402) setLocked(true);
        else setError('Could not load the comparison. Try again.');
      });
    return () => {
      live = false;
    };
    // `unlocked`: load again once a pass is bought.
  }, [category, ids, unlocked]);

  const ready = Boolean(items.length && cols?.length && !locked && !error);

  return (
    <>
      <header className="flex shrink-0 items-center gap-1.5 px-3 pt-3 pb-2 sm:gap-2 sm:px-5">
        <Scale className="size-5 shrink-0 text-navy max-sm:hidden" aria-hidden />
        <h2
          id="compare-modal-title"
          tabIndex={-1}
          className="min-w-0 flex-1 truncate text-[18px] font-[800] outline-none"
        >
          Compare<span className="max-sm:sr-only"> side by side</span>
        </h2>
        {ready && cols!.length > 1 && (
          <button
            type="button"
            role="switch"
            aria-checked={onlyDiff}
            onClick={() => setOnlyDiff((v) => !v)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-[13px] font-medium text-ink hover:bg-page sm:px-3"
          >
            <span
              aria-hidden
              className={cn(
                'relative h-5 w-9 shrink-0 rounded-full transition-colors',
                onlyDiff ? 'bg-navy' : 'bg-[#8a96a3]',
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform motion-reduce:transition-none',
                  onlyDiff && 'translate-x-4',
                )}
              />
            </span>
            <span>
              <span className="max-sm:sr-only">Only </span>
              <span className="max-sm:capitalize">differences</span>
            </span>
          </button>
        )}
        {items.length > 0 && (
          <button
            type="button"
            onClick={clearCompare}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-[13px] font-medium text-ink hover:bg-page sm:px-3"
          >
            <Trash2 className="size-4" aria-hidden />
            <span className="max-sm:sr-only">Clear all</span>
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close compare"
          className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-page hover:text-ink"
        >
          <X className="size-5" aria-hidden />
        </button>
      </header>

      {!items.length ? (
        <Note
          title="Nothing to compare yet"
          text="Search and press “+ Compare” on up to 3 schools, programmes or materials."
        >
          <Link href="/schools" onClick={onClose} className={buttonVariants()}>
            Start searching
          </Link>
        </Note>
      ) : locked ? (
        <Note
          title="Compare needs a pass"
          text="A day, week or month pass opens Compare and every full profile."
        >
          <Button onClick={() => requirePass(() => setLocked(false))}>Get a pass</Button>
        </Note>
      ) : error ? (
        <p role="alert" className="px-5 py-12 text-center text-bad">
          {error}
        </p>
      ) : !cols ? (
        <p role="status" className="px-5 py-12 text-center text-muted">
          Loading…
        </p>
      ) : (
        <Cards cols={cols} category={category!} onlyDiff={onlyDiff && cols.length > 1} onClose={onClose} />
      )}
    </>
  );
}

function Note({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 pt-8 pb-12 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-1 mb-4 text-muted">{text}</p>
      {children}
    </div>
  );
}

function Cards({
  cols,
  category,
  onlyDiff,
  onClose,
}: {
  cols: Column[];
  category: CompareCategory;
  onlyDiff: boolean;
  onClose: () => void;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);

  const keys = [...new Set(cols.flatMap((c) => Object.keys(c.rows)))];
  const priceKey = keys.find((k) => /fees|tuition|price/i.test(k) && !/highest/i.test(k));
  const topKey = keys.find((k) => /highest/i.test(k));
  const prices = cols.map((c) => (priceKey ? num(c.rows[priceKey]) : null));
  const tops = cols.map((c, i) => (topKey ? num(c.rows[topKey]) : null) ?? prices[i] ?? null);
  const maxPrice = Math.max(0, ...tops.map((v) => v ?? 0));
  const cheapest = winner(prices, 'min');
  const lowest = cheapest === null ? null : prices[cheapest]!;
  const topRated = winner(
    cols.map((c) => num(c.rows.Rating) || null),
    'max',
  );

  // Everything without its own place on the card is a fact; facts nobody filled in are left out.
  const differs = (k: string) => new Set(cols.map((c) => show(k, c.rows[k] ?? null))).size > 1;
  const facts = keys.filter(
    (k) =>
      k !== priceKey &&
      k !== topKey &&
      !['Rating', 'Reviews', 'Facilities'].includes(k) &&
      cols.some((c) => show(k, c.rows[k] ?? null) !== EMPTY) &&
      (!onlyDiff || differs(k)),
  );
  const isLong = (k: string) => /entry/i.test(k);
  const short = facts.filter((k) => !isLong(k));
  const factRows: string[][] = [];
  for (let i = 0; i < short.length; i += 2) factRows.push(short.slice(i, i + 2));
  factRows.push(...facts.filter(isLong).map((k) => [k]));

  const facilities = [...new Set(cols.flatMap((c) => list(c.rows.Facilities)))]
    .sort()
    .filter((f) => !onlyDiff || !cols.every((c) => list(c.rows.Facilities).includes(f)));

  // Photo (takes the space that is left), price, fact rows, facilities, button.
  const rest = `auto repeat(${factRows.length + (facilities.length ? 1 : 0)}, auto) auto`;
  const rows = {
    '--rows': `minmax(92px, 1fr) ${rest}`,
    '--rows-lg': `minmax(92px, 210px) ${rest}`,
  } as React.CSSProperties;

  const go = (i: number) => {
    const t = track.current;
    const el = t?.children[i] as HTMLElement | undefined;
    if (!t || !el) return;
    // Only sideways: scrollIntoView would also move the pop-up.
    t.scrollTo({ left: el.offsetLeft - (t.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  };

  return (
    <>
      {/* Phones and tablets: name tabs that follow the swipe. */}
      {cols.length > 1 && (
        <div role="group" aria-label="Go to" className="flex shrink-0 gap-1.5 px-3 pb-2.5 sm:px-5 lg:hidden">
          {cols.map((c, i) => (
            <button
              key={c.id}
              type="button"
              aria-current={i === at}
              aria-label={`Show ${c.name}`}
              onClick={() => go(i)}
              className={cn(
                'min-h-11 min-w-0 flex-1 rounded-[10px] px-2 text-[12.5px] leading-tight transition-colors',
                i === at ? 'bg-navy text-white' : 'bg-page text-ink',
              )}
            >
              <span className="line-clamp-2">{c.name}</span>
            </button>
          ))}
        </div>
      )}
      <ul
        ref={track}
        aria-label="Comparison"
        tabIndex={0}
        onScroll={(e) => {
          const t = e.currentTarget;
          const mid = t.scrollLeft + t.clientWidth / 2;
          const gaps = [...t.children].slice(0, cols.length).map((x) => {
            const el = x as HTMLElement;
            return Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
          });
          // At either end the first / last card counts, also when two fit on a tablet.
          const end = t.scrollLeft + t.clientWidth >= t.scrollWidth - 2;
          setAt(t.scrollLeft <= 2 ? 0 : end ? cols.length - 1 : gaps.indexOf(Math.min(...gaps)));
        }}
        style={rows}
        className={cn(
          'relative flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-3 [scrollbar-width:none] sm:px-5 sm:pb-5',
          'lg:grid lg:snap-none lg:[grid-template-rows:var(--rows-lg)] lg:gap-x-3 lg:gap-y-0 lg:overflow-x-hidden lg:overflow-y-auto lg:[scrollbar-width:thin]',
          cols.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2',
        )}
      >
        {cols.map((c, i) => {
          const price = prices[i] ?? null;
          const top = tops[i] ?? null;
          const rating = num(c.rows.Rating);
          const reviews = num(c.rows.Reviews);
          const href = `${HREF[category]}/${c.slug}`;
          const has = list(c.rows.Facilities);
          return (
            <li
              key={c.id}
              data-testid="compare-col"
              className={cn(
                'grid shrink-0 snap-center [grid-template-rows:var(--rows)] content-start overflow-x-hidden overflow-y-auto rounded-[18px] bg-page [scrollbar-width:none]',
                cols.length > 1 ? 'w-[88%] max-w-[400px]' : 'w-full',
                'lg:row-span-full lg:w-auto lg:max-w-none lg:grid-rows-subgrid lg:overflow-hidden',
              )}
            >
              <div className="relative isolate flex min-h-[92px] flex-col justify-end overflow-hidden px-3.5 py-3 text-white">
                <div className="absolute inset-0 -z-10 bg-navy">
                  {c.imageUrl && <ImageOrPlaceholder src={c.imageUrl} alt="" />}
                  <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/50 to-black/15" />
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${c.name}`}
                  onClick={() => toggleCompare({ id: c.id, name: c.name, category })}
                  className="absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-full"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-black/55 hover:bg-black/80">
                    <X className="size-4" aria-hidden />
                  </span>
                </button>
                <h3 className="pr-9 text-[17px] leading-tight font-[600] text-white">
                  <Link href={href} onClick={onClose} className="line-clamp-2 hover:underline">
                    {c.name}
                  </Link>
                </h3>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-white">
                  <span className="inline-flex items-center gap-1">
                    <Star className="size-3.5 fill-[#ffc46e] text-[#ffc46e]" aria-hidden />
                    {rating
                      ? `${rating.toFixed(1)}${reviews ? ` (${reviews} review${reviews === 1 ? '' : 's'})` : ''}`
                      : 'No reviews yet'}
                  </span>
                  {topRated === i && <Badge>Top rated</Badge>}
                </p>
              </div>

              <div className="px-3.5 pt-3 pb-1.5">
                {priceKey && (
                  <>
                    <p className="flex min-h-5 items-center justify-between gap-2 text-[12px] text-muted">
                      {priceKey}
                      {cheapest === i ? (
                        <Badge>Lowest</Badge>
                      ) : (
                        lowest !== null &&
                        price !== null && (
                          <span className="whitespace-nowrap">
                            <span aria-hidden>+ {ugx(price - lowest)}</span>
                            <span className="sr-only">{ugx(price - lowest)} more than the lowest</span>
                          </span>
                        )
                      )}
                    </p>
                    <p className="text-[19px] leading-snug font-bold text-ink tabular-nums">
                      {show(priceKey, price)}
                      {price !== null && top !== null && top > price && (
                        <span className="text-[12.5px] font-normal text-muted"> to {ugx(top)}</span>
                      )}
                    </p>
                    {/* Where the price range sits against the dearest one. */}
                    <div
                      aria-hidden
                      className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-[#dde4ea]"
                    >
                      {price !== null && top !== null && maxPrice > 0 && (
                        <span
                          className={cn(
                            'absolute inset-y-0 left-0 rounded-full',
                            cheapest === i ? 'bg-[#2a7a4f]' : 'bg-orange',
                          )}
                          style={{ width: `${Math.max(3, (price / maxPrice) * 100)}%` }}
                        />
                      )}
                    </div>
                  </>
                )}
              </div>

              {factRows.map((pair) => (
                <dl
                  key={pair[0]}
                  className={cn(
                    'grid gap-x-3 px-3.5 py-1 [@media(max-height:760px)]:py-0.5',
                    pair.length > 1 && 'grid-cols-2',
                  )}
                >
                  {pair.map((k) => {
                    const Icon = iconFor(k);
                    const v = show(k, c.rows[k] ?? null);
                    return (
                      <div key={k} className="flex min-w-0 gap-2">
                        <Icon className="mt-0.5 size-4 shrink-0 text-orange-text" aria-hidden />
                        <div className="min-w-0">
                          <dt className="text-[11.5px] leading-tight text-muted">{k}</dt>
                          <dd
                            className={cn(
                              'text-[13px] leading-snug break-words',
                              v === EMPTY ? 'text-muted' : 'font-medium text-ink',
                            )}
                          >
                            {v}
                          </dd>
                        </div>
                      </div>
                    );
                  })}
                </dl>
              ))}

              {facilities.length > 0 && (
                <div className="px-3.5 pt-1.5">
                  <p className="text-[11.5px] text-muted">Facilities ({has.length})</p>
                  <ul className="mt-0.5 grid grid-cols-2 gap-x-2 xl:grid-cols-[repeat(3,auto)]">
                    {facilities.map((f) => {
                      const yes = has.includes(f);
                      const Icon = yes ? Check : Minus;
                      return (
                        <li
                          key={f}
                          className={cn(
                            'flex min-w-0 items-center gap-1 text-[12px] leading-[1.5]',
                            yes ? 'text-ink' : 'text-muted',
                          )}
                        >
                          <Icon className={cn('size-3.5 shrink-0', yes && 'text-ok')} aria-hidden />
                          <span className="truncate" title={f}>
                            {f}
                          </span>
                          <span className="sr-only">{yes ? ': yes' : ': no'}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="sticky bottom-0 self-end bg-page px-3.5 pt-2 pb-3">
                <Link
                  href={href}
                  onClick={onClose}
                  aria-label={`View ${c.name}`}
                  className={cn(buttonVariants({ variant: 'navy' }), 'w-full')}
                >
                  View {category === 'institutions' ? 'profile' : NOUN[category]}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </li>
          );
        })}
        {cols.length === 1 && (
          <li className="row-span-full hidden lg:block">
            <AddAnother category={category} onClose={onClose} />
          </li>
        )}
      </ul>
      {cols.length === 1 && (
        <div className="shrink-0 px-3 pb-3 sm:px-5 lg:hidden">
          <AddAnother category={category} onClose={onClose} />
        </div>
      )}
    </>
  );
}

function AddAnother({ category, onClose }: { category: CompareCategory; onClose: () => void }) {
  return (
    <Link
      href={SEARCH[category]}
      onClick={onClose}
      className="flex h-full min-h-14 items-center justify-center gap-2 rounded-[18px] border border-dashed border-[#8a96a3] px-4 text-[14px] font-medium text-navy hover:bg-page"
    >
      <Plus className="size-4" aria-hidden /> Add another {NOUN[category]}
    </Link>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-ok-bg px-2 py-px text-[11.5px] font-semibold whitespace-nowrap text-ok">
      {children}
    </span>
  );
}

const ICONS: [RegExp, LucideIcon][] = [
  [/fees|tuition|price/i, Wallet],
  [/rating|reviews/i, Star],
  [/replies/i, Clock],
  [/boarding|hostel/i, BedDouble],
  [/level|class|award/i, GraduationCap],
  [/curriculum|subject|programmes|pages/i, BookOpen],
  [/district/i, MapPin],
  [/facilit/i, Building2],
  [/founded|intake/i, CalendarDays],
  [/gender|students/i, Users],
  [/religion/i, Church],
  [/accredited/i, ShieldCheck],
  [/duration/i, Timer],
  [/entry/i, ClipboardCheck],
  [/mode/i, Laptop],
  [/institution|provider/i, Landmark],
  [/sales/i, TrendingUp],
  [/type/i, Tag],
];
function iconFor(key: string): LucideIcon {
  return ICONS.find(([re]) => re.test(key))?.[1] ?? CircleDot;
}
