'use client';

import Link from 'next/link';
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowRight, Check, Plus, Scale, Star, Trash2, X, Zap } from 'lucide-react';
import { useAccess } from '@/components/access/access-provider';
import { Button, buttonVariants } from '@/components/ui/button';
import { ExamBadge } from '@/components/ui/exam-badge';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { ApiError, api } from '@/lib/api';
import { clearCompare, toggleCompare, useCompare, type CompareCategory } from '@/lib/compare-store';
import { examRank } from '@/lib/exam';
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

/** Shown elsewhere on the card, or only on the profile. */
const NOT_FACTS = ['Rating', 'Reviews', 'Facilities', 'District', 'Students', 'Founded'];
/** Facilities named on a card before "+7". */
const FACILITIES = 6;
/** "Fees from (per term)" → "Per term": the amount already says it is money. */
const priceLabel = (k: string) => {
  const per = /\((per \w+)\)/.exec(k)?.[1];
  return per ? per[0]!.toUpperCase() + per.slice(1) : k;
};

/** True on screens wide enough for three facts side by side in a card (the pop-up only renders in the browser). */
const WIDE = '(min-width: 1280px)';
const useWide = () =>
  useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );

/**
 * Compare: one card per item with its photo, price against the others, facts and ticked facilities. On laptops the
 * cards stand side by side with their rows lined up (subgrid) and the photo gives up height first, so everything
 * fits one screen. On phones and tablets the same cards are a swipe carousel with name tabs.
 * Few words (owner, 2026-12-21): the district sits on the photo, students and founding year stay on the profile, and
 * each card names only the facilities it has, the special ones first, with the rest behind "+7".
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
      <header className="flex shrink-0 items-center gap-1.5 px-3 pt-3 pb-2 sm:gap-2 sm:px-4">
        <Scale className="size-5 shrink-0 text-navy max-sm:hidden" aria-hidden />
        <h2
          id="compare-modal-title"
          tabIndex={-1}
          className="min-w-0 flex-1 truncate text-[19px] font-[800] outline-none"
        >
          Compare<span className="max-sm:sr-only"> side by side</span>
        </h2>
        {ready && cols!.length > 1 && (
          <button
            type="button"
            role="switch"
            aria-checked={onlyDiff}
            onClick={() => setOnlyDiff((v) => !v)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-[14px] font-medium text-ink hover:bg-page sm:px-3"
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
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-[14px] font-medium text-ink hover:bg-page sm:px-3"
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
        <p role="alert" className="px-4 py-8 text-center text-bad">
          {error}
        </p>
      ) : !cols ? (
        <p role="status" className="px-4 py-8 text-center text-muted">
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
    <div className="flex flex-col items-center px-5 pt-6 pb-8 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-1 mb-3 text-muted">{text}</p>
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
  const perRow = useWide() ? 3 : 2;
  // The fact or facility under the mouse lights up in every card.
  const [hover, setHover] = useState<string | null>(null);
  const [allShown, setAllShown] = useState(false);

  const keys = [...new Set(cols.flatMap((c) => Object.keys(c.rows)))];
  const priceKey = keys.find((k) => /fees|tuition|price/i.test(k) && !/highest/i.test(k));
  const topKey = keys.find((k) => /highest/i.test(k));
  const prices = cols.map((c) => (priceKey ? num(c.rows[priceKey]) : null));
  const tops = cols.map((c, i) => (topKey ? num(c.rows[topKey]) : null) ?? prices[i] ?? null);
  const maxPrice = Math.max(0, ...tops.map((v) => v ?? 0));
  // The lowest price, unless there is nothing to compare or all cost the same. Two can share it.
  const known = prices.filter((v): v is number => v !== null);
  const lowest = new Set(known).size > 1 ? Math.min(...known) : null;
  const shared = known.filter((v) => v === lowest).length > 1;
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
      !NOT_FACTS.includes(k) &&
      cols.some((c) => show(k, c.rows[k] ?? null) !== EMPTY) &&
      (!onlyDiff || differs(k)),
  );
  const isLong = (k: string) => /entry/i.test(k);
  const short = facts.filter((k) => !isLong(k));
  const factRows: string[][] = [];
  for (let i = 0; i < short.length; i += perRow) factRows.push(short.slice(i, i + perRow));
  factRows.push(...facts.filter(isLong).map((k) => [k]));

  const repliesKey = keys.find((k) => /replies/i.test(k));
  const fastest = repliesKey
    ? winner(
        cols.map((c) => num(c.rows[repliesKey])),
        'min',
      )
    : null;

  const allFacilities = [...new Set(cols.flatMap((c) => list(c.rows.Facilities)))].sort();
  const countWith = (f: string) => cols.filter((c) => list(c.rows.Facilities).includes(f)).length;
  const best = winner(
    cols.map((c) => list(c.rows.Facilities).length),
    'max',
  );
  const facilities = allFacilities.filter((f) => !onlyDiff || countWith(f) < cols.length);

  // Photo (takes the space that is left), price, fact rows, facilities, button.
  const rest = `auto repeat(${factRows.length + (facilities.length ? 1 : 0)}, auto) auto`;
  const rows = {
    '--rows': `minmax(80px, 1fr) ${rest}`,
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
        <div role="group" aria-label="Go to" className="flex shrink-0 gap-1.5 px-3 pb-2.5 sm:px-4 lg:hidden">
          {cols.map((c, i) => (
            <button
              key={c.id}
              type="button"
              aria-current={i === at}
              aria-label={`Show ${c.name}`}
              onClick={() => go(i)}
              className={cn(
                'min-h-11 min-w-0 flex-1 rounded-full px-3 text-[13.5px] leading-tight transition-colors',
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
        onMouseLeave={() => setHover(null)}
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
          'relative flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto bg-[#eef3f0] p-3 [scrollbar-width:none] lg:p-3',
          'lg:grid lg:snap-none lg:[grid-template-rows:var(--rows-lg)] lg:gap-x-3 lg:gap-y-0 lg:overflow-x-hidden lg:overflow-y-auto',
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
          // What only this one has first, what they all have last.
          const mine = facilities
            .filter((f) => has.includes(f))
            .sort((a, b) => countWith(a) - countWith(b) || a.localeCompare(b));
          const named = allShown ? mine : mine.slice(0, FACILITIES);
          const district = show('District', c.rows.District ?? null);
          return (
            <li
              key={c.id}
              data-testid="compare-col"
              className={cn(
                'grid shrink-0 snap-center [grid-template-rows:var(--rows)] content-start overflow-x-hidden overflow-y-auto rounded-[26px] bg-white [scrollbar-width:none]',
                cols.length > 1 ? 'w-[88%] max-w-[400px]' : 'w-full',
                'lg:row-span-full lg:w-auto lg:max-w-none lg:grid-rows-subgrid lg:overflow-hidden',
              )}
            >
              <div className="relative isolate m-1.5 mb-0 flex min-h-[74px] lg:min-h-[86px] flex-col justify-end overflow-hidden rounded-[20px] px-3.5 py-3 text-white">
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
                  <span className="grid size-8 place-items-center rounded-full bg-black/45 backdrop-blur-md transition-colors hover:bg-black/75">
                    <X className="size-4" aria-hidden />
                  </span>
                </button>
                <h3 className="pr-9 text-[18px] leading-tight font-[600] text-white">
                  <Link href={href} onClick={onClose} className="line-clamp-2 hover:underline">
                    {c.name}
                  </Link>
                </h3>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-white">
                  <span className="inline-flex items-center gap-1">
                    <Star className="size-3.5 fill-[#ffc46e] text-[#ffc46e]" aria-hidden />
                    {rating ? `${rating.toFixed(1)}${reviews ? ` (${reviews})` : ''}` : 'No reviews'}
                    {!!rating && !!reviews && <span className="sr-only"> reviews</span>}
                  </span>
                  {district !== EMPTY && <span>· {district}</span>}
                  {topRated === i && <Badge>Top rated</Badge>}
                </p>
              </div>

              <div className="px-4 pt-3 pb-1.5 roomy:pt-3 roomy:pb-3">
                {priceKey && (
                  <>
                    <p className="flex min-h-5 items-center justify-between gap-2 text-[13.5px] text-muted">
                      <span>
                        <span className="sr-only">{priceKey}</span>
                        <span aria-hidden>{priceLabel(priceKey)}</span>
                      </span>
                      {lowest !== null && price === lowest ? (
                        <Badge>{shared ? 'Joint lowest' : 'Lowest'}</Badge>
                      ) : (
                        lowest !== null &&
                        price !== null && (
                          <span className="whitespace-nowrap tabular-nums">
                            <span aria-hidden>+{ugx(price - lowest).replace(/^UGX\s*/, '')}</span>
                            <span className="sr-only">{ugx(price - lowest)} more than the lowest</span>
                          </span>
                        )
                      )}
                    </p>
                    <p className="flex flex-wrap items-baseline gap-x-1.5 text-[26px] leading-[1.2] font-[600] tracking-[-0.03em] text-ink tabular-nums">
                      {show(priceKey, price)}
                      {price !== null && top !== null && top > price && (
                        <span className="text-[14px] font-normal tracking-normal text-muted">
                          to {ugx(top).replace(/^UGX\s*/, '')}
                        </span>
                      )}
                    </p>
                    {/* From the lowest to the highest fee, on one scale for all the cards; one price is a dot. */}
                    <div aria-hidden className="relative mt-2 h-1 rounded-full bg-[#e6ece8]">
                      {price !== null && top !== null && maxPrice > 0 && (
                        <span
                          className={cn(
                            'absolute -inset-y-[2px] min-w-2 origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none starting:scale-x-0',
                            price === lowest ? 'bg-[#22a35a]' : 'bg-[#24352b]',
                          )}
                          style={{
                            left: `min(${(price / maxPrice) * 100}%, 100% - 8px)`,
                            width: `${((top - price) / maxPrice) * 100}%`,
                          }}
                        />
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Facts: plain label and value. What all of them share is grey, so the differences stand out. */}
              {factRows.map((row) => (
                <dl
                  key={row[0]}
                  className={cn(
                    'grid gap-x-1 px-2 roomy:py-0.5',
                    !isLong(row[0]!) && (perRow === 3 ? 'grid-cols-3' : 'grid-cols-2'),
                  )}
                >
                  {row.map((k) => {
                    const v = show(k, c.rows[k] ?? null).replace(/^within /, '');
                    const exam = k === 'UNEB ranking' ? examRank(v) : null;
                    const top1 = k === repliesKey && fastest === i;
                    const same = cols.length > 1 && !differs(k);
                    return (
                      <div
                        key={k}
                        onMouseEnter={() => setHover(k)}
                        className={cn(
                          'min-w-0 rounded-[12px] px-2 py-0.5 transition-colors roomy:py-1',
                          hover === k && 'bg-[#eef3f0]',
                        )}
                      >
                        <dt className="truncate text-[12.5px] leading-tight text-muted" title={k}>
                          {k === repliesKey ? 'Replies in' : k === 'UNEB ranking' ? 'National exam' : k}
                        </dt>
                        <dd
                          className={cn(
                            'text-[14.5px] leading-[1.25] roomy:mt-0.5 tracking-[-0.01em] break-words',
                            top1
                              ? 'font-[600] text-ok'
                              : same || v === EMPTY
                                ? 'text-muted'
                                : 'font-[600] text-ink',
                          )}
                        >
                          {top1 && (
                            <Zap className="mr-0.5 -mt-0.5 inline size-3.5 fill-current" aria-hidden />
                          )}
                          {exam ? (
                            <>
                              <ExamBadge
                                rank={exam.rank}
                                name={`${exam.code} ${exam.year}`}
                                className="mt-0.5"
                              />
                              <span className="block text-[12.5px] font-normal whitespace-nowrap text-muted tabular-nums">
                                of {exam.of.toLocaleString()} schools
                              </span>
                            </>
                          ) : (
                            v.split(' · ').map((part, n) => (
                              <Fragment key={n}>
                                {n > 0 && ' · '}
                                <span className={cn(part.length < 12 && 'whitespace-nowrap')}>{part}</span>
                              </Fragment>
                            ))
                          )}
                          {top1 && <span className="sr-only"> (fastest)</span>}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              ))}

              {facilities.length > 0 && (
                <div className="px-4 pt-2 roomy:pt-3">
                  <p className="flex min-h-5 items-center gap-2 text-[14.5px] font-[600] text-ink">
                    Facilities
                    <span className="text-[13.5px] font-normal text-muted tabular-nums">{has.length}</span>
                    {best === i && <Badge>Most</Badge>}
                    {mine.length > FACILITIES && (
                      <button
                        type="button"
                        aria-expanded={allShown}
                        onClick={() => setAllShown((v) => !v)}
                        className="-my-3 ml-auto min-h-11 rounded-full px-2 text-[13.5px] font-medium text-navy hover:underline"
                      >
                        {allShown ? 'Less' : `+${mine.length - FACILITIES}`}
                        <span className="sr-only"> facilities</span>
                      </button>
                    )}
                  </p>
                  <ul className="mt-1 -ml-1 grid grid-cols-2 gap-x-1 xl:grid-cols-[repeat(3,auto)] roomy:mt-1.5 roomy:gap-y-0.5">
                    {named.map((f) => {
                      const only = cols.length > 1 && countWith(f) === 1;
                      return (
                        <li
                          key={f}
                          onMouseEnter={() => setHover(f)}
                          className={cn(
                            'flex min-w-0 items-center gap-1 rounded-full px-1 py-px text-[13.5px] text-ink leading-[1.5] tracking-[-0.015em] transition-colors',
                            only && 'font-medium',
                            hover === f && 'bg-[#eef3f0]',
                          )}
                        >
                          <span
                            aria-hidden
                            className={cn(
                              'grid size-4 shrink-0 place-items-center rounded-full',
                              only ? 'bg-[#1d7a45] text-white' : 'bg-[#d9f2e2] text-[#1d6b37]',
                            )}
                          >
                            <Check className="size-2.5" strokeWidth={3.5} />
                          </span>
                          <span className="truncate" title={f}>
                            {f}
                          </span>
                          {only && <span className="sr-only">: only here</span>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="sticky bottom-0 self-end bg-white px-3 pt-2 pb-3 roomy:pt-3">
                <Link
                  href={href}
                  onClick={onClose}
                  aria-label={`View ${c.name}`}
                  className={cn(buttonVariants({ variant: 'navy' }), 'w-full rounded-full')}
                >
                  View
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
        <div className="shrink-0 px-3 pb-3 sm:px-4 lg:hidden">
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
      className="flex h-full min-h-14 items-center justify-center gap-2 rounded-[26px] border border-dashed border-[#8a96a3] px-4 text-[15px] font-medium text-navy hover:bg-white"
    >
      <Plus className="size-4" aria-hidden /> Add another {NOUN[category]}
    </Link>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="-my-1 rounded-full bg-[#d9f2e2] px-2.5 py-0.5 text-[12.5px] leading-4 font-semibold whitespace-nowrap text-ok">
      {children}
    </span>
  );
}
