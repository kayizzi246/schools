'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { searchHref } from '@/lib/search-url';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CornerDownLeft,
  GraduationCap,
  MapPin,
  School,
  Search,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { Category, SearchMatches, Suggestion } from '@edu/shared';
import { MATCH_NOUN, matchHref } from '@/components/search/matches';
import { track } from '@/lib/analytics';
import { api } from '@/lib/api';
import { splitPlace, usePlaces, type PlaceRow } from '@/lib/places';
import { cn } from '@/lib/utils';
import { useTypingHint } from '@/lib/use-typing-hint';
import { QUICK_LINKS } from './nav-data';

const TYPE_ICON: Record<Suggestion['type'], LucideIcon> = {
  school: School,
  institution: Building2,
  programme: GraduationCap,
  subject: BookOpen,
  material: BookOpen,
  district: MapPin,
};
const TYPE_LABEL: Record<Suggestion['type'], string> = {
  school: 'School',
  institution: 'Institution',
  programme: 'Programme',
  subject: 'Subject',
  material: 'Material',
  district: 'District',
};

const DIRECTORIES: { category: Category; label: string; Icon: LucideIcon }[] = [
  { category: 'schools', label: 'Schools', Icon: School },
  { category: 'institutions', label: 'Courses', Icon: GraduationCap },
  { category: 'materials', label: 'Notes and past papers', Icon: BookOpen },
];

type Row = { key: string; label: string; hint?: string; href: string; Icon: LucideIcon; place?: PlaceRow };

function hrefFor(s: Suggestion) {
  if (s.href) return s.href;
  const p = new URLSearchParams({
    category: s.type === 'subject' || s.type === 'material' ? 'materials' : 'schools',
  });
  if (s.type === 'district') p.set('where', s.label.toLowerCase());
  else p.set('q', s.label);
  return searchHref(p);
}

/** Examples typed into the empty search box, one after another. */
const TRY = [
  'Primary boarding in Wakiso',
  'Nursing diploma',
  'S4 Chemistry past paper',
  'Makerere',
  'Free notes',
];

/**
 * Search box in the dark header that opens a command palette (also Ctrl/⌘ K and "/").
 * Live suggestions come from GET /search/suggest after 2 characters; Enter searches everything.
 */
export function CommandSearch({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Suggestion[]>([]);
  /** Numbers per directory, with the words they are for (an older answer must not lead the way). */
  const [matches, setMatches] = useState<(SearchMatches & { q: string }) | null>(null);
  const [active, setActive] = useState(0);
  const [mac, setMac] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useTypingHint(input, 'Search schools, courses, papers', 'Try: ', TRY, open && !q, -600);

  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) {
      setQ('');
      setItems([]);
    }
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setItems([]);
      return;
    }
    const t = setTimeout(() => {
      void api<Suggestion[]>(`/search/suggest?q=${encodeURIComponent(term)}`)
        .then(setItems)
        .catch(() => setItems([]));
      void api<SearchMatches>(`/search/matches?q=${encodeURIComponent(term)}`)
        .then((m) => setMatches({ ...m, q: term }))
        .catch(() => setMatches(null));
    }, 160);
    return () => clearTimeout(t);
  }, [q]);

  const term = q.trim();
  // Places on the map: picking one shows the schools round it, nearest first (owner, 2026-12-30).
  const typed = splitPlace(term);
  const { rows: spots, pick: roundPlace } = usePlaces(typed.place, open);
  // A school the map found that is on our site: its page.
  const mapped = spots.filter((p) => p.href && !items.some((s) => s.href === p.href));
  // The directory the words most likely mean comes first, so Enter opens it; then the others that have something.
  const known = matches?.q === term ? matches : null;
  const directories = known
    ? DIRECTORIES.filter((d) => known.counts[d.category] > 0).sort(
        (a, b) => Number(b.category === known.best) - Number(a.category === known.best),
      )
    : [];
  const rows: Row[] = term
    ? [
        ...(directories.length
          ? directories.map((d) => {
              const n = known!.counts[d.category];
              return {
                key: `all-${d.category}`,
                label: `${d.label} for “${term}”`,
                hint: `${n.toLocaleString()} ${MATCH_NOUN[d.category][n === 1 ? 0 : 1]}`,
                href: matchHref(d.category, term),
                Icon: d.Icon,
              };
            })
          : [
              {
                key: 'all-schools',
                label: `Search for “${term}”`,
                hint: 'Schools, courses and materials',
                href: searchHref({ q: term }, 'schools'),
                Icon: Search,
              },
            ]),
        ...items.map((s, i) => ({
          key: `${s.type}-${s.value}-${i}`,
          label: s.label,
          hint: s.hint ? TYPE_LABEL[s.type] + ' · ' + s.hint : TYPE_LABEL[s.type],
          href: hrefFor(s),
          Icon: TYPE_ICON[s.type],
        })),
        ...mapped.map((p) => ({
          key: p.href!,
          label: p.name,
          hint: 'School · ' + p.area,
          href: p.href!,
          Icon: School,
        })),
        ...spots
          .filter((p) => !p.href)
          .slice(0, 5)
          .map((p, i) => ({
            key: `place-${i}`,
            label: `Schools near ${p.name}`,
            hint: [p.area, p.source === 'google' ? 'Google Maps' : '© OpenStreetMap']
              .filter(Boolean)
              .join(' · '),
            href: '',
            Icon: MapPin,
            place: p,
          })),
      ]
    : QUICK_LINKS.map((l) => ({ key: l.href, label: l.label, href: l.href, Icon: l.Icon }));

  useEffect(() => setActive(0), [term, items.length]);

  async function go(row: Row) {
    if (row.place) {
      const search = await roundPlace(row.place);
      setOpen(false);
      return router.push(searchHref({ ...search, q: typed.rest || undefined }, 'schools'));
    }
    if (row.key.startsWith('all-')) {
      track('search', { search_term: term, category: row.key.slice(4) });
      // Enter before the numbers came: ask first, so "nursing certificate" never lands among the schools.
      if (!known && term.length > 1) {
        const m = await api<SearchMatches>(`/search/matches?q=${encodeURIComponent(term)}`).catch(() => null);
        if (m) row = { ...row, href: matchHref(m.best, term) };
      }
    }
    setOpen(false);
    router.push(row.href);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % rows.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a - 1 + rows.length) % rows.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const row = rows[active];
      if (row) void go(row);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        {compact ? (
          <button
            type="button"
            aria-label="Search"
            className="inline-flex size-10 items-center justify-center rounded-[10px] text-navy ring-1 ring-[#d9e2dc] hover:bg-[#f1f7f3]"
          >
            <Search className="size-5" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            className="group inline-flex h-11 w-full items-center gap-2.5 rounded-full border border-white/15 bg-white/[.06] pr-2 pl-4 text-[15px] text-white/85 transition-colors hover:border-white/30 hover:bg-white/10"
          >
            <Search className="size-4 text-white/85" aria-hidden />
            <span className="flex-1 truncate text-left">Search</span>
            <kbd className="ml-1 rounded-md border border-white/15 px-1.5 py-0.5 font-sans text-[13px] font-semibold text-white/85">
              {mac ? '⌘' : 'Ctrl'} K
            </kbd>
          </button>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="cmdk-overlay fixed inset-0 z-50 bg-[#0a0a0a]/45 backdrop-blur-[3px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="cmdk-panel fixed top-[12vh] left-1/2 z-50 w-[calc(100%-24px)] max-w-[620px] -translate-x-1/2 overflow-hidden rounded-[20px] bg-white ring-1 ring-navy/10"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <div className="flex items-center gap-3 border-b border-line px-4">
            <Search className="size-5 shrink-0 text-navy" aria-hidden />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKey}
              ref={input}
              placeholder="Search schools, courses, papers"
              aria-label="Search"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined}
              className="h-14 min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-muted"
            />
            <Dialog.Close
              aria-label="Close"
              className="grid min-h-11 min-w-11 place-items-center rounded-md text-[13px] font-semibold text-muted hover:bg-page"
            >
              <X className="size-5 md:hidden" aria-hidden />
              <span aria-hidden className="rounded-md border border-line px-1.5 py-0.5 max-md:hidden">
                Esc
              </span>
            </Dialog.Close>
          </div>
          <p className="px-4 pt-3 pb-1 text-[13px] font-bold tracking-wider text-muted uppercase">
            {term ? 'Results' : 'Popular searches'}
          </p>
          <ul
            id={listId}
            role="listbox"
            aria-label="Suggestions"
            className="max-h-[50vh] overflow-y-auto px-2 pb-2"
          >
            {rows.map((r, i) => (
              <li
                key={r.key}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void go(r)}
                className={cn(
                  'flex min-h-12 cursor-pointer items-center gap-3 rounded-[12px] px-3',
                  i === active ? 'bg-page text-navy' : 'text-ink',
                )}
              >
                <span
                  className={cn(
                    'grid size-9 shrink-0 place-items-center rounded-[10px]',
                    i === active ? 'bg-navy text-white' : 'bg-page text-navy',
                  )}
                >
                  <r.Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{r.label}</span>
                  {r.hint && <span className="block truncate text-xs text-muted">{r.hint}</span>}
                </span>
                {i === active ? (
                  <CornerDownLeft className="size-4 text-muted" aria-hidden />
                ) : (
                  <ArrowRight className="size-4 text-line" aria-hidden />
                )}
              </li>
            ))}
          </ul>
          <div className="hidden items-center gap-3 border-t border-line bg-page/60 px-4 py-2.5 text-[13px] text-muted sm:flex">
            <span>
              <kbd className="font-semibold">↑ ↓</kbd> to move
            </span>
            <span>
              <kbd className="font-semibold">Enter</kbd> to open
            </span>
            <span>
              <kbd className="font-semibold">Esc</kbd> to close
            </span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
