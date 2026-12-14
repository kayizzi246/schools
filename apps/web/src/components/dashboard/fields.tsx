'use client';

import { useId, useRef, useState } from 'react';
import { Check, X, type LucideIcon } from 'lucide-react';
import { FieldError, Input, Label, Select, Textarea } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type Opt = { value: string; label: string; icon?: LucideIcon };

/** Labelled input with its error message linked for screen readers. */
export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  type = 'text',
  multiline,
  rows = 4,
  className,
  icon: Icon,
  suffix,
  ...rest
}: {
  label: string;
  /** Small icon inside the field, on the left (single-line fields only). */
  icon?: LucideIcon;
  /** Short unit text inside the field, on the right (e.g. "students"). */
  suffix?: string;
  value: string | number | null | undefined;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  type?: string;
  multiline?: boolean;
  rows?: number;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  const common = { id, 'aria-invalid': Boolean(error) || undefined, 'aria-describedby': describedBy };
  const length = String(value ?? '').length;
  const max = rest.maxLength;
  return (
    <div className={className}>
      <Label htmlFor={id} required={rest.required}>
        {label}
      </Label>
      {multiline ? (
        <Textarea
          {...common}
          rows={rows}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          maxLength={rest.maxLength}
          placeholder={rest.placeholder}
          required={rest.required}
        />
      ) : (
        <div className="group/field relative">
          {Icon && <FieldIcon icon={Icon} />}
          <Input
            {...common}
            {...rest}
            type={type}
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            className={cn(Icon && 'pl-10', suffix && 'pr-20')}
          />
          {suffix && (
            <span
              aria-hidden
              className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[13px] font-medium text-muted"
            >
              {suffix}
            </span>
          )}
        </div>
      )}
      {(hint || max) && (
        <div className="mt-1.5 flex items-start justify-between gap-3 text-xs text-muted">
          {hint ? <p id={`${id}-hint`}>{hint}</p> : <span />}
          {max && (
            <span
              className={cn('shrink-0 tabular-nums', length >= max && 'font-semibold text-bad')}
              aria-hidden
            >
              {length}/{max}
            </span>
          )}
        </div>
      )}
      <span id={`${id}-err`}>
        <FieldError>{error}</FieldError>
      </span>
    </div>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  error,
  placeholder,
  className,
  icon: Icon,
}: {
  label: string;
  icon?: LucideIcon;
  value: string | null | undefined;
  onChange: (v: string) => void;
  options: Opt[];
  error?: string;
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <div className="group/field relative">
        {Icon && <FieldIcon icon={Icon} />}
        <Select
          id={id}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error) || undefined}
          className={cn(Icon && 'pl-10', !value && 'text-muted')}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      <FieldError>{error}</FieldError>
    </div>
  );
}

/** Icon inside a field, on the left; turns the accent colour while the field has focus. */
function FieldIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <Icon
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-[#8a96a3] transition-colors group-focus-within/field:text-[var(--field-accent)]"
    />
  );
}

/**
 * Multi-choice as real checkboxes in a fieldset, drawn as cards: an optional icon tile, the label and a round-cornered
 * tick box on the right that fills with the accent colour. The real checkbox stays in the page (visually hidden), so
 * keyboards and screen readers work as before; the card shows the focus ring. Long lists get "Select all" / "Clear".
 */
export function CheckGroup({
  legend,
  options,
  value,
  onChange,
  error,
  columns = 2,
}: {
  legend: string;
  options: Opt[];
  value: string[];
  onChange: (v: string[]) => void;
  error?: string;
  columns?: 2 | 3 | 4;
}) {
  const id = useId();
  const picked = options.filter((o) => value.includes(o.value)).length;
  const bulk = options.length > 6;
  return (
    <fieldset aria-describedby={error ? `${id}-err` : undefined}>
      <legend className="float-left mb-2 flex min-h-7 items-center gap-2 text-sm font-semibold">
        {legend}
        {picked > 0 && (
          <span className="rounded-full bg-[var(--field-pick-strong)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--field-accent)]">
            {picked} selected
          </span>
        )}
      </legend>
      {bulk && (
        <div className="float-right mb-2 flex min-h-7 gap-1 text-[12.5px] font-semibold">
          <button
            type="button"
            className="rounded-md px-2 py-0.5 text-[var(--field-accent)] hover:bg-[var(--field-pick)] disabled:opacity-40"
            disabled={picked === options.length}
            onClick={() => onChange(options.map((o) => o.value))}
          >
            Select all
          </button>
          <button
            type="button"
            className="rounded-md px-2 py-0.5 text-muted hover:bg-[var(--field-pick)] hover:text-ink disabled:opacity-40"
            disabled={picked === 0}
            onClick={() => onChange([])}
          >
            Clear
          </button>
        </div>
      )}
      <div
        className={cn(
          'clear-both grid gap-2.5',
          columns === 2
            ? 'grid-cols-2'
            : columns === 3
              ? 'min-[400px]:grid-cols-2 xl:grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-4',
        )}
      >
        {options.map((o) => {
          const Icon = o.icon;
          return (
            <label key={o.value} className="choice-card group">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={value.includes(o.value)}
                onChange={(e) =>
                  onChange(e.target.checked ? [...value, o.value] : value.filter((v) => v !== o.value))
                }
              />
              {Icon && (
                <span aria-hidden className="choice-icon">
                  <Icon className="size-[17px]" />
                </span>
              )}
              <span className="min-w-0 flex-1 leading-snug peer-checked:font-bold">{o.label}</span>
              <span aria-hidden className="choice-tick rounded-[7px]">
                <Check className="size-3.5" strokeWidth={3.25} />
              </span>
            </label>
          );
        })}
      </div>
      <span id={`${id}-err`}>
        <FieldError>{error}</FieldError>
      </span>
    </fieldset>
  );
}

/**
 * One choice as a segmented control: a soft track with the options side by side; the picked one is a raised white
 * segment. Real radio buttons underneath (visually hidden), so arrow keys move between options.
 */
export function RadioGroup({
  legend,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  options: Opt[];
  value: string | null | undefined;
  onChange: (v: string) => void;
  error?: string;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="seg-track">
        {options.map((o) => {
          const Icon = o.icon;
          return (
            <label key={o.value} className="seg-option">
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={value === o.value}
                onChange={() => onChange(o.value)}
              />
              {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
              {o.label}
            </label>
          );
        })}
      </div>
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}

const splitTags = (v: string) =>
  v
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

/**
 * A list typed as chips: type a word and press Enter or comma (pasting a comma list works too); Backspace in the
 * empty box removes the last chip. Suggestions below add with one click. The value stays a comma-separated string.
 */
export function TagField({
  label,
  value,
  onChange,
  error,
  hint,
  placeholder,
  suggestions = [],
  className,
}: {
  label: string;
  value: string | null | undefined;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  suggestions?: readonly string[];
  className?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState('');
  const [more, setMore] = useState(false);
  const tags = splitTags(String(value ?? ''));
  const has = (t: string) => tags.some((x) => x.toLowerCase() === t.toLowerCase());
  const add = (...items: string[]) => {
    const next = [...tags];
    for (const t of items.map((x) => x.trim()).filter(Boolean))
      if (!next.some((x) => x.toLowerCase() === t.toLowerCase())) next.push(t);
    onChange(next.join(', '));
  };
  const remove = (i: number) => onChange(tags.filter((_, j) => j !== i).join(', '));
  const left = suggestions.filter((x) => !has(x));
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <div
        className="tag-box"
        data-invalid={Boolean(error) || undefined}
        onClick={(e) => e.target === e.currentTarget && input.current?.focus()}
      >
        {tags.map((t, i) => (
          <span key={t + i} className="tag-chip">
            {t}
            <button
              type="button"
              aria-label={`Remove ${t}`}
              onClick={() => remove(i)}
              className="grid size-6 place-items-center rounded-full transition-colors hover:bg-black/10"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </span>
        ))}
        <input
          ref={input}
          id={id}
          value={draft}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          placeholder={tags.length ? 'Add another…' : placeholder}
          onChange={(e) => {
            const v = e.target.value;
            if (/[,;\n]/.test(v)) {
              const parts = v.split(/[,;\n]/);
              setDraft(parts.pop() ?? '');
              add(...parts);
            } else setDraft(v);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
              setDraft('');
            } else if (e.key === 'Backspace' && !draft && tags.length) remove(tags.length - 1);
          }}
          onBlur={() => {
            if (draft.trim()) add(draft);
            setDraft('');
          }}
          className="tag-input"
        />
      </div>
      {left.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 text-[12px] font-semibold text-muted">Quick add:</span>
          {(more ? left : left.slice(0, 8)).map((x) => (
            <button key={x} type="button" className="tag-suggest" onClick={() => add(x)}>
              + {x}
            </button>
          ))}
          {left.length > 8 && (
            <button
              type="button"
              className="px-1.5 text-[12.5px] font-semibold text-[var(--field-accent)] hover:underline"
              onClick={() => setMore(!more)}
              aria-expanded={more}
            >
              {more ? 'Fewer' : `${left.length - 8} more`}
            </button>
          )}
        </div>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
      <span id={`${id}-err`}>
        <FieldError>{error}</FieldError>
      </span>
    </div>
  );
}

const TONES = {
  green: 'bg-[#2a7a4f] text-white',
  blue: 'bg-[#3d5ef0] text-white',
  purple: 'bg-[#7c5cf0] text-white',
  orange: 'bg-orange text-on-orange',
  pink: 'bg-[#e8467c] text-white',
} as const;

/**
 * A form section as a card: on wide screens the title, a coloured icon tile, the step number and a short
 * explanation sit in a column on the left (staying in view while the fields scroll), the fields on the right.
 */
export function FormSection({
  icon: Icon,
  tone = 'green',
  step,
  title,
  description,
  children,
  id,
}: {
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  step?: number;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  const hid = useId();
  return (
    <section id={id} aria-labelledby={hid} className="dash-card min-w-0 rounded-[20px] bg-card">
      <div className="grid gap-5 p-5 md:p-7 xl:grid-cols-[250px_minmax(0,1fr)] xl:gap-10">
        <header className="flex items-start gap-3.5 xl:sticky xl:top-24 xl:block xl:self-start">
          <span
            aria-hidden
            className={cn('grid size-11 shrink-0 place-items-center rounded-[13px] shadow-sm', TONES[tone])}
          >
            <Icon className="size-5" />
          </span>
          <div className="min-w-0 xl:mt-3.5">
            {step !== undefined && (
              <p className="text-[11.5px] font-bold tracking-[0.08em] text-muted uppercase">Step {step}</p>
            )}
            <h2 id={hid} className="text-[17px] leading-tight font-[900] text-ink md:text-[18px]">
              {title}
            </h2>
            {description && <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{description}</p>}
          </div>
        </header>
        <div className="min-w-0 space-y-5">{children}</div>
      </div>
    </section>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[14px]">
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden
        className="relative h-6 w-11 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-[var(--field-accent)] peer-focus-visible:ring-2 peer-focus-visible:ring-orange after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
      />
      {label}
    </label>
  );
}

/** Numbers come back from inputs as strings; keep "" as null. */
export const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(/[,\s]/g, '')));
