'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Search, X } from 'lucide-react';
import type { Category } from '@edu/shared';
import { searchHref } from '@/lib/search-url';
import { INTER_TEXT } from '@/lib/inter';
import { cn } from '@/lib/utils';
import { RollingHint } from './rolling-hint';
import { NAME_TAKEN } from './typed-name';

/** The name search that sits in the hero band; the dropdowns and Filters are the bar below (SearchPanel). */
const NAME_LABEL: Record<Category, string> = {
  schools: 'School name',
  institutions: 'University or college name',
  materials: 'Notes, past papers, a topic',
};
const HINTS: Record<Category, string[]> = {
  schools: ['Search school name…', 'e.g. St. Joseph’s', 'e.g. Greenfields', 'Type any part of a name'],
  institutions: ['Find a university…', 'e.g. Makerere', 'e.g. nursing', 'A name or a course'],
  materials: ['Notes, past papers…', 'e.g. Biology S4', 'e.g. UACE past papers', 'A subject or class'],
};
const NO_LOC = { lat: '', lng: '', radiusKm: '', where: '' };
const NEAR_ME_KM = '5';
const NEAR_ME = /\b(near ?me|near ?by|close to me)\b/i;

/**
 * The big search box on the dark hero band (owner, 2026-12-26): a white pill with the name box and an orange
 * Search button. It keeps every other filter from the address and only changes the name, so it stays in step
 * with the dropdown bar below. Typing "near me" asks the phone for its location, like before.
 */
export function HeroSearch({
  category,
  params,
  live = true,
}: {
  category: Category;
  params: Record<string, string | undefined>;
  /** Search while typing. Off on the home page: moving to the results page mid-word would close the keyboard. */
  live?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState(params.q ?? '');
  const [sentQ, setSentQ] = useState(params.q ?? '');
  const [pending, setPending] = useState(false);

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
    const taken = () => setSentQ(q);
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
        // "Primary near me": ask the phone where it is and search for the rest.
        if (category !== 'materials' && NEAR_ME.test(q)) {
          const query = q.replace(NEAR_ME, ' ').replace(/\s+/g, ' ').trim();
          setQ(query);
          return locate(query);
        }
        go(q);
      }}
      className={cn(INTER_TEXT, 'mt-4 md:mx-auto md:mt-5 md:max-w-[660px]')}
    >
      <label htmlFor={`${id}-q`} className="sr-only">
        {NAME_LABEL[category]}
      </label>
      <div className="flex items-center gap-1.5 rounded-full bg-white p-1.5 shadow-[0_14px_34px_-14px_rgba(0,0,0,.5)] ring-1 ring-black/5">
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
            onChange={(e) => setQ(e.target.value)}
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
    </form>
  );
}
