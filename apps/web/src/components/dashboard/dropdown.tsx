'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type Opt = { value: string; label: string };

/** Lists longer than this get a search box at the top of the panel. */
const SEARCH_FROM = 8;

/**
 * Dropdown for dashboard forms (replaces the browser's own select): a field-looking button that opens a floating
 * panel with an optional search box, a tick on the chosen row and a highlighted row that follows the keyboard.
 * ARIA: button (aria-haspopup=listbox) + listbox/option; arrows, Home/End, Enter, Escape, Tab and type-ahead work.
 */
export function Dropdown({
  id,
  value,
  onChange,
  options,
  placeholder,
  icon: Icon,
  invalid,
  disabled,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  options: Opt[];
  placeholder?: string;
  icon?: LucideIcon;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });

  const all = useMemo<Opt[]>(
    () => (placeholder !== undefined ? [{ value: '', label: placeholder }, ...options] : options),
    [options, placeholder],
  );
  const searchable = options.length >= SEARCH_FROM;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    // Names that start with the typed letters first, then the ones that only contain them.
    const hits = all.filter((o) => o.value !== '' && o.label.toLowerCase().includes(q));
    const starts = (o: Opt) => (o.label.toLowerCase().startsWith(q) ? 0 : 1);
    return hits.sort((a, b) => starts(a) - starts(b));
  }, [all, query]);
  const current = options.find((o) => o.value === value);

  function openPanel() {
    if (disabled) return;
    const r = button.current?.getBoundingClientRect();
    setUp(Boolean(r && window.innerHeight - r.bottom < 300 && r.top > window.innerHeight - r.bottom));
    setQuery('');
    setActive(
      Math.max(
        0,
        all.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  }
  function close(focus = true) {
    setOpen(false);
    if (focus) button.current?.focus();
  }
  function pick(o: Opt | undefined) {
    if (!o) return;
    onChange(o.value);
    close();
  }

  // Close on a click or tap outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  // Focus: the search box if there is one, else the list.
  useEffect(() => {
    if (open) (searchable ? search.current : list.current)?.focus({ preventScroll: true });
  }, [open, searchable]);

  // Keep the highlighted row in view.
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  function onListKey(e: React.KeyboardEvent) {
    const last = shown.length - 1;
    if (e.key === 'ArrowDown') setActive((a) => Math.min(last, a + 1));
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1));
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(last);
    else if (e.key === 'PageDown') setActive((a) => Math.min(last, a + 6));
    else if (e.key === 'PageUp') setActive((a) => Math.max(0, a - 6));
    else if (e.key === 'Enter') pick(shown[active]);
    else if (e.key === 'Escape') close();
    else if (e.key === 'Tab') {
      setOpen(false);
      return;
    } else if (!searchable && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      // Type-ahead: jump to the first row starting with the letters typed in the last second.
      const now = Date.now();
      const t = typed.current;
      t.text = (now - t.at > 800 ? '' : t.text) + e.key.toLowerCase();
      t.at = now;
      const i = shown.findIndex((o) => o.value !== '' && o.label.toLowerCase().startsWith(t.text));
      if (i >= 0) setActive(i);
    } else return;
    e.preventDefault();
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-invalid={invalid || undefined}
        data-open={open || undefined}
        onClick={() => (open ? close() : openPanel())}
        onKeyDown={(e) => {
          if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
            e.preventDefault();
            openPanel();
          }
        }}
        className={cn('dd-trigger', Icon && 'pl-10')}
      >
        {Icon && (
          <Icon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-[#8a96a3] transition-colors group-focus-within/field:text-[var(--field-accent)]"
          />
        )}
        <span className={cn('min-w-0 flex-1 truncate text-left', !current && 'dd-placeholder')}>
          {current?.label ?? placeholder ?? 'Choose…'}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            'dd-chevron size-[18px] shrink-0 transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && (
        <div className={cn('dd-panel', up ? 'dd-up' : 'dd-down')}>
          {searchable && (
            <div className="dd-search">
              <Search aria-hidden className="size-4 shrink-0 opacity-60" />
              <input
                ref={search}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onListKey}
                placeholder="Search…"
                aria-label="Search the list"
                aria-controls={listId}
                aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
                autoComplete="off"
                className="dd-q"
              />
            </div>
          )}
          <ul
            ref={list}
            id={listId}
            role="listbox"
            tabIndex={searchable ? -1 : 0}
            aria-labelledby={id}
            aria-activedescendant={!searchable && shown[active] ? `${listId}-${active}` : undefined}
            onKeyDown={searchable ? undefined : onListKey}
            className="dd-list"
          >
            {shown.length === 0 && <li className="dd-empty">Nothing matches “{query}”</li>}
            {shown.map((o, i) => {
              const selected = o.value === value && (o.value !== '' || !current);
              return (
                <li
                  key={o.value || '__none'}
                  id={`${listId}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={selected}
                  data-active={i === active || undefined}
                  data-none={o.value === '' || undefined}
                  onPointerMove={() => setActive(i)}
                  onClick={() => pick(o)}
                  className="dd-option"
                >
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {selected && o.value !== '' && <Check aria-hidden className="dd-tick size-4 shrink-0" />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
