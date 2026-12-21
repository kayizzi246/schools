'use client';

import { useId, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The tabs of the super admin's dashboard (owner, 2026-12-21): a soft bar with a dark pill that slides to the chosen
 * tab, with icons and live counts. Arrow keys, Home and End move between the tabs. On phones the bar scrolls sideways.
 * The content it switches needs `id={panelId}` and role="tabpanel".
 */
export function SuperTabs<T extends string>({
  label,
  value,
  onChange,
  tabs,
  panelId,
  className,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  tabs: { value: T; label: string; icon?: LucideIcon; count?: number }[];
  panelId: string;
  className?: string;
}) {
  const pill = useId();
  const reduce = useReducedMotion();
  const refs = useRef(new Map<T, HTMLButtonElement>());

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    if (!next) return;
    onChange(next.value);
    const el = refs.current.get(next.value);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  return (
    <motion.div layoutScroll role="tablist" aria-label={label} className={cn('super-tabs', className)}>
      {tabs.map(({ value: v, label: text, icon: Icon, count }, i) => {
        const on = v === value;
        return (
          <button
            key={v}
            ref={(el) => {
              if (el) refs.current.set(v, el);
              else refs.current.delete(v);
            }}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={panelId}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(v)}
            onKeyDown={(e) => onKey(e, i)}
            className="super-tab"
          >
            {on && (
              <motion.span
                aria-hidden
                layoutId={pill}
                className="super-tab-pill"
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 480, damping: 40 }}
              />
            )}
            {Icon && <Icon className="relative size-4 shrink-0" strokeWidth={1.9} aria-hidden />}
            <span className="relative">{text}</span>
            {count !== undefined && <span className="super-count relative">{count.toLocaleString()}</span>}
          </button>
        );
      })}
    </motion.div>
  );
}
