'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CornerDownLeft,
  GraduationCap,
  MapPin,
  School,
  Search,
  type LucideIcon,
} from 'lucide-react';
import type { Suggestion } from '@edu/shared';
import { track } from '@/lib/analytics';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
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

type Row = { key: string; label: string; hint?: string; href: string; Icon: LucideIcon };

function hrefFor(s: Suggestion) {
  if (s.href) return s.href;
  const p = new URLSearchParams({
    category: s.type === 'subject' || s.type === 'material' ? 'materials' : 'schools',
  });
  if (s.type === 'district') p.set('where', s.label.toLowerCase());
  else p.set('q', s.label);
  return `/search?${p}`;
}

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
  const [active, setActive] = useState(0);
  const [mac, setMac] = useState(false);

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
    }, 160);
    return () => clearTimeout(t);
  }, [q]);

  const term = q.trim();
  const rows: Row[] = term
    ? [
        {
          key: 'all',
          label: `Search for “${term}”`,
          hint: 'All schools, courses and materials',
          href: `/search?${new URLSearchParams({ category: 'schools', q: term })}`,
          Icon: Search,
        },
        ...items.map((s, i) => ({
          key: `${s.type}-${s.value}-${i}`,
          label: s.label,
          hint: TYPE_LABEL[s.type],
          href: hrefFor(s),
          Icon: TYPE_ICON[s.type],
        })),
      ]
    : QUICK_LINKS.map((l) => ({ key: l.href, label: l.label, href: l.href, Icon: l.Icon }));

  useEffect(() => setActive(0), [term, items.length]);

  function go(row: Row) {
    if (row.key === 'all') track('search', { search_term: term, category: 'schools' });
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
      if (row) go(row);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        {compact ? (
          <button
            type="button"
            aria-label="Search"
            className="inline-flex size-11 items-center justify-center rounded-full text-white hover:bg-white/10"
          >
            <Search className="size-5" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            className="group inline-flex h-10 w-full items-center gap-2 rounded-full border border-white/15 bg-white/[.06] pr-1.5 pl-3.5 text-[14px] text-white/60 transition-colors hover:border-white/30 hover:bg-white/10"
          >
            <Search className="size-4 text-white/70" aria-hidden />
            <span className="flex-1 truncate text-left">Search</span>
            <kbd className="ml-1 rounded-md border border-white/15 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-white/60">
              {mac ? '⌘' : 'Ctrl'} K
            </kbd>
          </button>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="cmdk-overlay fixed inset-0 z-50 bg-navy-deep/40 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="cmdk-panel fixed top-[12vh] left-1/2 z-50 w-[calc(100%-24px)] max-w-[620px] -translate-x-1/2 overflow-hidden rounded-[20px] bg-white shadow-[0_40px_100px_-30px_rgba(6,20,80,.6)] ring-1 ring-navy/10"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <div className="flex items-center gap-3 border-b border-line px-4">
            <Search className="size-5 shrink-0 text-navy" aria-hidden />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKey}
              placeholder="Search schools, universities, courses, past papers…"
              aria-label="Search"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined}
              className="h-14 min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-muted"
            />
            <Dialog.Close className="rounded-md border border-line px-1.5 py-0.5 text-[11px] font-semibold text-muted hover:bg-page">
              Esc
            </Dialog.Close>
          </div>
          <p className="px-5 pt-3 pb-1 text-[11px] font-bold tracking-wider text-muted uppercase">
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
                onClick={() => go(r)}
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
                  <span className="block truncate text-[14px] font-semibold">{r.label}</span>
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
          <div className="hidden items-center gap-4 border-t border-line bg-page/60 px-5 py-2.5 text-[11px] text-muted sm:flex">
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
