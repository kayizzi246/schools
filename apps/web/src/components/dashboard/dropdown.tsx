'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type Opt = { value: string; label: string; icon?: LucideIcon };
type Place = { left: number; width: number; top?: number; bottom?: number; maxHeight: number };

/** Lists longer than this get a search box at the top of the panel. */
const SEARCH_FROM = 8;

/**
 * Dropdown for forms (replaces the browser's own select): a field-looking button that opens a floating panel with an
 * optional search box, icons, a tick on the chosen row and a highlighted row that follows the keyboard.
 * The panel is a popover in the browser's top layer, so tables, cards and dialogs never cut it off.
 * ARIA: select-only combobox + listbox/option; arrows, Home/End, Enter, Escape, Tab and type-ahead work.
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
  compact,
  className,
  'aria-label': ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  options: Opt[];
  placeholder?: string;
  icon?: LucideIcon;
  invalid?: boolean;
  disabled?: boolean;
  /** Lower box, for table rows and cards. */
  compact?: boolean;
  className?: string;
  /** When there is no <label> for `id`. */
  'aria-label'?: string;
}) {
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const panel = useRef<HTMLDivElement>(null);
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
  const Lead = current?.icon ?? Icon;

  /** Under the field, or above it when there is more room there; never outside the screen. */
  function measure() {
    const el = button.current;
    if (!el) return;
    // Wide screens draw the page zoomed (globals.css): screen pixels → the panel's own pixels.
    const box = el.getBoundingClientRect();
    const zoom = (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
    const r = {
      left: box.left / zoom,
      top: box.top / zoom,
      bottom: box.bottom / zoom,
      width: box.width / zoom,
    };
    const screen = { w: window.innerWidth / zoom, h: window.innerHeight / zoom };
    const below = screen.h - r.bottom;
    const up = below < 300 && r.top > below;
    const width = Math.min(Math.max(r.width, 190), screen.w - 16);
    setPlace({
      left: Math.max(8, Math.min(r.left, screen.w - width - 8)),
      width,
      ...(up ? { bottom: screen.h - r.top + 6 } : { top: r.bottom + 6 }),
      maxHeight: Math.max(140, Math.min(330, (up ? r.top : below) - 14)),
    });
  }
  function openPanel() {
    if (disabled) return;
    measure();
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

  // Into the top layer, and along with the field when the page or a table scrolls.
  useLayoutEffect(() => {
    if (!open) return;
    const el = panel.current;
    // Browsers without popovers still get a fixed panel.
    if (el && typeof el.showPopover === 'function' && !el.matches(':popover-open')) el.showPopover();
    const move = (e: Event) => {
      if (!(e.target instanceof Node) || !el?.contains(e.target)) measure();
    };
    // Escape closes the list only, not the dialog the form is in.
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    window.addEventListener('scroll', move, true);
    window.addEventListener('resize', move);
    window.addEventListener('keydown', onEsc, true);
    return () => {
      window.removeEventListener('scroll', move, true);
      window.removeEventListener('resize', move);
      window.removeEventListener('keydown', onEsc, true);
    };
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
        role="combobox"
        aria-label={ariaLabel}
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
        className={cn('dd-trigger', compact && 'dd-compact', className)}
      >
        {Lead && (
          <Lead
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

      {open && place && (
        <div
          ref={panel}
          popover="manual"
          className={cn('dd-panel', place.bottom === undefined ? 'dd-down' : 'dd-up')}
          style={{ ...place, top: place.top ?? 'auto', bottom: place.bottom ?? 'auto' }}
        >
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
            aria-labelledby={ariaLabel ? undefined : id}
            aria-label={ariaLabel}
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
                  {o.icon && <o.icon aria-hidden className="dd-icon" />}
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

/** The same dropdown in a plain GET form (bursary search): keeps its own value and sends it under `name`. */
export function DropdownInput({
  name,
  defaultValue = '',
  ...rest
}: { name: string; defaultValue?: string } & Omit<
  React.ComponentProps<typeof Dropdown>,
  'value' | 'onChange'
>) {
  const [value, setValue] = useState(defaultValue);
  return (
    <>
      <input type="hidden" name={name} value={value} />
      <Dropdown {...rest} value={value} onChange={setValue} />
    </>
  );
}
