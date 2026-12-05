'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, GraduationCap, School } from 'lucide-react';
import type { Category } from '@edu/shared';
import { cn } from '@/lib/utils';

export const CATEGORY_OPTIONS: {
  id: Category;
  label: string;
  hint: string;
  Icon: typeof School;
  tone: string;
}[] = [
  {
    id: 'schools',
    label: 'Schools',
    hint: 'Nursery, primary and secondary',
    Icon: School,
    tone: 'bg-[#e0e7fe] text-[#2a3f9e]',
  },
  {
    id: 'institutions',
    label: 'Universities & Colleges',
    hint: 'Degrees, diplomas and certificates',
    Icon: GraduationCap,
    tone: 'bg-[#fdebd6] text-[#8a4b00]',
  },
  {
    id: 'materials',
    label: 'E-Learning',
    hint: 'Past papers, notes and video lessons',
    Icon: BookOpen,
    tone: 'bg-[#dcf3e4] text-[#1d6b37]',
  },
];

/**
 * Category dropdown for the dark hero search bar: a button that opens a listbox with icons and short hints.
 * Keyboard: Enter/Space/ArrowDown opens, Arrow keys move, Home/End jump, Enter picks, Escape or Tab closes.
 */
export function CategoryPicker({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const current = CATEGORY_OPTIONS.find((o) => o.id === value) ?? CATEGORY_OPTIONS[0]!;

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    list.current?.focus();
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  function show() {
    setActive(
      Math.max(
        0,
        CATEGORY_OPTIONS.findIndex((o) => o.id === value),
      ),
    );
    setOpen(true);
  }

  function pick(i: number) {
    onChange(CATEGORY_OPTIONS[i]!.id);
    setOpen(false);
    button.current?.focus();
  }

  function onListKey(e: React.KeyboardEvent) {
    const n = CATEGORY_OPTIONS.length;
    if (e.key === 'ArrowDown') setActive((a) => (a + 1) % n);
    else if (e.key === 'ArrowUp') setActive((a) => (a - 1 + n) % n);
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(n - 1);
    else if (e.key === 'Enter' || e.key === ' ') pick(active);
    else if (e.key === 'Escape') {
      setOpen(false);
      button.current?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
      return;
    } else return;
    e.preventDefault();
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            show();
          }
        }}
        className={cn(
          'flex min-h-12 w-full items-center gap-2.5 rounded-full border bg-white/[0.07] pr-4 pl-4 text-left text-[14px] font-semibold text-white transition-colors hover:bg-white/[0.12]',
          open ? 'border-orange bg-white/[0.12]' : 'border-white/10',
        )}
      >
        <current.Icon className="size-5 shrink-0 text-white/80" aria-hidden />
        <span className="sr-only">What are you looking for? </span>
        <span className="min-w-0 flex-1 truncate">{current.label}</span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-white/80 transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>

      {open && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-label="What are you looking for?"
          aria-activedescendant={`${id}-${active}`}
          onKeyDown={onListKey}
          className="absolute top-[calc(100%+10px)] left-0 z-40 w-[min(340px,calc(100vw-2.5rem))] rounded-[18px] border border-line bg-white p-2 shadow-[0_24px_60px_-20px_rgba(5,10,36,.55)] outline-none"
        >
          <li
            role="presentation"
            className="px-3 pt-1.5 pb-2 text-xs font-semibold tracking-wide text-muted uppercase"
          >
            Search in
          </li>
          {CATEGORY_OPTIONS.map((o, i) => {
            const selected = o.id === value;
            return (
              <li
                key={o.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={selected}
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(i)}
                className={cn(
                  'flex min-h-14 cursor-pointer items-center gap-3 rounded-[12px] px-3 py-2',
                  i === active && 'bg-page ring-1 ring-line',
                )}
              >
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-[10px]', o.tone)}>
                  <o.Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[14px] font-semibold text-ink">{o.label}</span>
                  <span className="block text-xs text-muted">{o.hint}</span>
                </span>
                {selected && <Check className="size-5 shrink-0 text-navy" aria-hidden />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
