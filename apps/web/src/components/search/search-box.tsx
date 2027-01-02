'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import * as Popover from '@radix-ui/react-popover';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building2, Loader2, LocateFixed, MapPin, School, Search, X } from 'lucide-react';
import type { Category, Suggestion } from '@edu/shared';
import { api } from '@/lib/api';
import { splitPlace, usePlaces, type PlaceRow } from '@/lib/places';
import { searchHref } from '@/lib/search-url';
import { GEIST_TEXT } from '@/lib/geist';
import { cn } from '@/lib/utils';
import { PlaceCredit } from './panel-select';
import { RollingHint } from './rolling-hint';
import { NAME_TAKEN } from './typed-name';

/** The name search that sits in the hero band; the dropdowns and Filters are the bar below (SearchPanel). */
const NAME_LABEL: Record<Category, string> = {
  schools: 'School name',
  institutions: 'University or college name',
  materials: 'Notes, past papers, a topic',
};
const HINTS: Record<Category, string[]> = {
  schools: ['Search school name…', 'Or your district', 'e.g. boarding Gulu', 'e.g. primary Ntinda'],
  institutions: ['Find a university…', 'e.g. Makerere', 'e.g. nursing', 'A name or a course'],
  materials: ['Notes, past papers…', 'e.g. Biology S4', 'e.g. UACE past papers', 'A subject or class'],
};
const NO_LOC = { lat: '', lng: '', radiusKm: '', where: '' };
const QUICK =
  'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] font-bold whitespace-nowrap focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none';
const NEAR_ME_KM = '5';
const NEAR_ME = /\b(near ?me|near ?by|close to me)\b/i;

/**
 * The big search box on the dark hero band (owner, 2026-12-26): a white pill with the name box and an orange
 * Search button. It keeps every other filter from the address and only changes the name, so it stays in step
 * with the dropdown bar below. Typing "near me" asks the phone for its location, like before.
 * While typing it offers places on the map (Google Maps; owner, 2026-12-30) and, on the home page, the schools with that
 * name. Enter without picking one searches for the words, as always.
 */
export function HeroSearch({
  category,
  params,
  live = true,
  quick,
}: {
  category: Category;
  params: Record<string, string | undefined>;
  /** Search while typing. Off on the home page: moving to the results page mid-word would close the keyboard. */
  live?: boolean;
  /** One-tap places under the box, after "Near me" (home page). */
  quick?: { href: string; label: string }[];
}) {
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState(params.q ?? '');
  const [sentQ, setSentQ] = useState(params.q ?? '');
  const [pending, setPending] = useState(false);
  /** The list under the box; -1 = no row picked, so Enter searches for the words. */
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const typed = splitPlace(q);
  const hasPlaces = category !== 'materials' && listOpen;
  const { rows: spots, pick: roundPlace } = usePlaces(typed.place, hasPlaces && !NEAR_ME.test(q));
  // "Primary in Ntinda" is about a place, not a name.
  const named = useNamed(q, category !== 'materials' && listOpen && typed.place === q.trim());
  const has = new Set(named.map((s) => s.href));
  // A school the map found that is on our site: its page, like the ones we found ourselves.
  const mapped = spots.filter((p) => p.href && !has.has(p.href));
  const rows: Row[] = [
    ...named.map((s) => ({
      key: `${s.type}-${s.value}`,
      label: s.label,
      hint: s.hint ?? '',
      school: { type: s.type, href: s.href! },
    })),
    ...mapped.map((p) => ({
      key: p.href!,
      label: p.name,
      hint: p.area,
      school: { type: 'school' as const, href: p.href! },
    })),
    ...spots
      .filter((p) => !p.href)
      .slice(0, named.length + mapped.length ? 5 : 8)
      .map((p, i) => ({ key: `place-${i}`, label: p.name, hint: p.area, place: p })),
  ];
  const shown = listOpen && rows.length > 0;
  const [lastRows, setLastRows] = useState(0);
  if (lastRows !== rows.length) {
    setLastRows(rows.length);
    setActive(-1);
  }

  // Follow the address: a new search from the bar below (or Back) updates the box.
  const urlQ = params.q ?? '';
  const [lastQ, setLastQ] = useState(urlQ);
  if (lastQ !== urlQ) {
    setLastQ(urlQ);
    setPending(false);
    if (urlQ !== sentQ.trim()) {
      setQ(urlQ);
      setSentQ(urlQ);
    }
  }
  // The bar below took the letters along with its own choice: do not send them a second time.
  useEffect(() => {
    const taken = () => {
      setSentQ(q);
      setListOpen(false);
    };
    window.addEventListener(NAME_TAKEN, taken);
    return () => window.removeEventListener(NAME_TAKEN, taken);
  }, [q]);
  useEffect(() => {
    if (!pending) return;
    const t = window.setTimeout(() => setPending(false), 15_000);
    return () => window.clearTimeout(t);
  }, [pending]);

  const go = (query: string, more: Record<string, string> = {}, typing = false) => {
    const href = searchHref({ ...params, ...more, q: query.trim() || undefined, page: undefined }, category);
    setPending(href !== window.location.pathname + window.location.search);
    setSentQ(query);
    if (typing) router.replace(href, { scroll: false });
    else router.push(href);
  };

  const locate = (query: string) => {
    if (!navigator.geolocation) {
      window.alert('This browser cannot share your location. Please type a town or area.');
      return;
    }
    setPending(true);
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        go(query, {
          ...NO_LOC,
          district: '',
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
  };

  const pick = async (r: Row) => {
    setListOpen(false);
    if (r.school) {
      setPending(true);
      return router.push(r.school.href);
    }
    if (!r.place) return;
    setPending(true);
    setQ(typed.rest);
    setSentQ(typed.rest); // or the letters typed would search by themselves meanwhile
    go(typed.rest, await roundPlace(r.place));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && shown) setListOpen(false);
    else if (e.key === 'ArrowDown' && shown) setActive((i) => (i + 1) % rows.length);
    else if (e.key === 'ArrowUp' && shown) setActive((i) => (i <= 0 ? rows.length - 1 : i - 1));
    else if (e.key === 'Enter' && shown && rows[active]) void pick(rows[active]);
    else return;
    e.preventDefault();
  };

  // Searches by itself a moment after the last letter (owner, 2026-12-15), from two letters on; also when emptied.
  const searchTyped = useRef(() => {});
  useEffect(() => {
    searchTyped.current = () => go(q, {}, true);
  });
  useEffect(() => {
    const text = q.trim();
    if (!live || text === sentQ.trim() || text.length === 1) return;
    const t = window.setTimeout(() => searchTyped.current(), 450);
    return () => window.clearTimeout(t);
  }, [q, sentQ, live]);

  return (
    <form
      aria-label={`Search ${category}`}
      data-testid="hero-search"
      onSubmit={(e) => {
        e.preventDefault();
        setListOpen(false);
        // "Primary near me": ask the phone where it is and search for the rest.
        if (category !== 'materials' && NEAR_ME.test(q)) {
          const query = q.replace(NEAR_ME, ' ').replace(/\s+/g, ' ').trim();
          setQ(query);
          return locate(query);
        }
        go(q);
      }}
      className={cn(GEIST_TEXT, 'mt-3 md:mx-auto md:max-w-[660px]')}
    >
      <label htmlFor={`${id}-q`} className="sr-only">
        {NAME_LABEL[category]}
      </label>
      <Popover.Root open={shown} onOpenChange={(o) => !o && setListOpen(false)}>
        <Popover.Anchor asChild>
          <div
            ref={box}
            className="flex items-center gap-1.5 rounded-full bg-white p-1.5 shadow-[0_14px_34px_-14px_rgba(0,0,0,.5)] ring-1 ring-black/5"
          >
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                id={`${id}-q`}
                type="search"
                name="q"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setListOpen(true);
                }}
                onKeyDown={onKey}
                // Leaving the box closes the list, or it lies over the filters.
                onBlur={() => setListOpen(false)}
                role="combobox"
                aria-expanded={shown}
                aria-controls={`${id}-list`}
                aria-autocomplete="list"
                aria-activedescendant={shown && active >= 0 ? `${id}-o${active}` : undefined}
                autoComplete="off"
                enterKeyHint="search"
                className="h-11 w-full rounded-full bg-transparent pr-10 pl-11 text-[16px] font-[600] text-ink outline-none [&::-webkit-search-cancel-button]:appearance-none"
              />
              <RollingHint hints={HINTS[category]} show={q === ''} />
              {q !== '' && (
                <button
                  type="button"
                  aria-label="Clear text"
                  onClick={() => setQ('')}
                  className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-ink hover:bg-page focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none"
                >
                  <X className="size-[18px]" strokeWidth={2.25} aria-hidden />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-orange px-4 text-[15px] font-bold text-on-orange transition-colors hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none disabled:opacity-80 min-[420px]:px-5"
            >
              {pending ? (
                <Loader2 className="size-[18px] animate-spin" aria-hidden />
              ) : (
                <Search className="size-[18px]" aria-hidden />
              )}
              <span className="max-[380px]:sr-only">Search</span>
            </button>
          </div>
        </Popover.Anchor>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={8}
            // The letters keep going into the box, and a tap on the box is not a tap outside.
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={(e) => box.current?.contains(e.target as Node) && e.preventDefault()}
            className={cn(
              GEIST_TEXT,
              'z-50 max-h-[min(420px,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] overflow-y-auto rounded-[18px] bg-white p-1.5 text-ink shadow-[0_24px_48px_-20px_rgba(10,40,24,.45)] ring-1 ring-[#dfe6e1]',
            )}
          >
            <ul id={`${id}-list`} role="listbox" aria-label="Suggestions">
              {rows.map((r, i) => {
                const Icon = r.place ? MapPin : r.school?.type === 'institution' ? Building2 : School;
                return (
                  <li
                    key={r.key}
                    id={`${id}-o${i}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseMove={() => setActive(i)}
                    onClick={() => void pick(r)}
                    className={cn(
                      'flex min-h-12 cursor-pointer items-center gap-2.5 rounded-[12px] px-3 py-1.5',
                      i === active && 'bg-[#e6f4e9]',
                    )}
                  >
                    <Icon
                      className={cn('size-[18px] shrink-0', r.place ? 'text-orange-text' : 'text-navy')}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15.5px] font-semibold">
                        {r.place && <span className="font-normal">Near </span>}
                        {r.label}
                      </span>
                      {r.hint && <span className="block truncate text-[13.5px] text-muted">{r.hint}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
            {spots[0] && <PlaceCredit sources={spots.map((s) => s.source)} />}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {quick && (
        <div
          role="group"
          aria-label="Find by place"
          data-testid="quick-places"
          className="-mx-4 mt-2.5 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:justify-center md:px-0"
        >
          <button
            type="button"
            disabled={pending}
            onClick={() => locate('')}
            className={cn(QUICK, 'cursor-pointer bg-white text-navy hover:bg-[#e6f4e9]')}
          >
            <LocateFixed className="size-4 text-orange-text" aria-hidden /> Near me
          </button>
          {quick.map((x) => (
            <Link
              key={x.href}
              href={x.href}
              className={cn(QUICK, 'bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/20')}
            >
              {x.label}
            </Link>
          ))}
        </div>
      )}
    </form>
  );
}

interface Row {
  key: string;
  label: string;
  hint: string;
  school?: { type: Suggestion['type']; href: string };
  place?: PlaceRow;
}

/** Schools and institutions of ours with this name (owner, 2026-12-30: exact results from the database, in every box). */
function useNamed(text: string, on: boolean) {
  const [found, setFound] = useState<Suggestion[]>([]);
  const q = text.trim();
  useEffect(() => {
    if (!on || q.length < 2) return setFound([]);
    let stale = false;
    const t = window.setTimeout(() => {
      api<Suggestion[]>(`/search/suggest?q=${encodeURIComponent(q)}`)
        .catch(() => [])
        .then((r) => {
          if (!stale)
            setFound(
              r.filter((s) => s.href && (s.type === 'school' || s.type === 'institution')).slice(0, 4),
            );
        });
    }, 200);
    return () => {
      stale = true;
      window.clearTimeout(t);
    };
  }, [q, on]);
  return found;
}
