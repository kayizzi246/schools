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
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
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
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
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
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div
        className={cn(
          'grid gap-x-4',
          columns === 2
            ? 'sm:grid-cols-2'
            : columns === 3
              ? 'grid-cols-2 sm:grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-4',
        )}
      >
        {options.map((o) => (
          <label key={o.value} className="flex min-h-10 cursor-pointer items-center gap-2 text-[15px]">
            <input
              type="checkbox"
              className="size-4 accent-navy"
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
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-x-5">
        {options.map((o) => (
          <label key={o.value} className="flex min-h-10 cursor-pointer items-center gap-2 text-[15px]">
            <input
              type="radio"
              name={name}
              className="size-4 accent-navy"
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
    <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[15px]">
      <input
        type="checkbox"
        className="size-4 accent-navy"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

/** Numbers come back from inputs as strings; keep "" as null. */
export const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(/[,\s]/g, '')));
