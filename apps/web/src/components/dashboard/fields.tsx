'use client';

import { useId } from 'react';
import { FieldError, Input, Label, Select, Textarea } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type Opt = { value: string; label: string };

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
  ...rest
}: {
  label: string;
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
        <Input
          {...common}
          {...rest}
          type={type}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
        />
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
}: {
  label: string;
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
      <Select
        id={id}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error) || undefined}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
      <FieldError>{error}</FieldError>
    </div>
  );
}

/** Multi-choice as real checkboxes in a fieldset. */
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
  return (
    <fieldset aria-describedby={error ? `${id}-err` : undefined}>
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      <div
        className={cn(
          'grid gap-2',
          columns === 2
            ? 'sm:grid-cols-2'
            : columns === 3
              ? 'grid-cols-2 sm:grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-4',
        )}
      >
        {options.map((o) => (
          <label
            key={o.value}
            className={
              'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[10px] border border-line px-3 text-[14px] transition-colors hover:border-ink/25 has-checked:border-[var(--field-accent)] has-checked:bg-[var(--field-pick)] has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-orange'
            }
          >
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-[var(--field-accent)]"
              checked={value.includes(o.value)}
              onChange={(e) =>
                onChange(e.target.checked ? [...value, o.value] : value.filter((v) => v !== o.value))
              }
            />
            {o.label}
          </label>
        ))}
      </div>
      <span id={`${id}-err`}>
        <FieldError>{error}</FieldError>
      </span>
    </fieldset>
  );
}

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
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={
              'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[10px] border border-line px-3 text-[14px] transition-colors hover:border-ink/25 has-checked:border-[var(--field-accent)] has-checked:bg-[var(--field-pick)] has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-orange'
            }
          >
            <input
              type="radio"
              name={name}
              className="size-4 shrink-0 accent-[var(--field-accent)]"
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
      <FieldError>{error}</FieldError>
    </fieldset>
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
