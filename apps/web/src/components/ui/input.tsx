import * as React from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Text fields, dropdowns and text areas. A soft glow and accent border on focus (the glow replaces the focus
 * outline, so focus is still clearly visible), a darker border on hover, a red border when aria-invalid.
 * Accent colours come from --field-accent / --field-ring (globals.css), which dashboard dark mode swaps.
 */
const base =
  'w-full min-h-11 rounded-[10px] border border-[var(--field-border)] bg-white px-3 text-[14px] text-ink placeholder:text-muted/80 transition-[border-color,box-shadow] duration-150 hover:border-[var(--field-border)] focus:border-[var(--field-accent)] focus:ring-4 focus:ring-[var(--field-ring)] focus:outline-none disabled:cursor-not-allowed disabled:bg-page disabled:opacity-70 aria-[invalid=true]:border-bad aria-[invalid=true]:focus:ring-bad/15';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(base, className)} {...props} />,
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(base, 'py-2.5 leading-relaxed', className)} {...props} />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select ref={ref} className={cn(base, 'field-select cursor-pointer pr-9', className)} {...props} />
  ),
);
Select.displayName = 'Select';

/** Field label; `required` adds a red star (hidden from screen readers, which read the field's own required). */
export function Label({
  className,
  required,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label className={cn('mb-1.5 block text-sm font-semibold text-ink', className)} {...props}>
      {children}
      {required && (
        <span className="ml-0.5 text-bad" aria-hidden>
          *
        </span>
      )}
    </label>
  );
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-sm text-bad">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
