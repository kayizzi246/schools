'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  intro,
  actions,
}: {
  title: string;
  intro?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {intro && <p className="mt-1 max-w-2xl text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">{children}</div>;
}

export function Kpi({
  label,
  value,
  hint,
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
}) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold md:text-[24px]">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </>
  );
  return href ? (
    <Link
      href={href}
      className="rounded-[14px] border border-line bg-card p-4 hover:border-navy focus-visible:border-navy"
    >
      {body}
    </Link>
  ) : (
    <Card className="p-4">{body}</Card>
  );
}

export function Panel({
  title,
  actions,
  children,
  className,
  id,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <Card className={cn('p-4 md:p-5', className)} id={id}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </Card>
  );
}

/** Tables scroll horizontally inside their own box on phones (never the page). */
export function TableBox({ children, minWidth = 640 }: { children: React.ReactNode; minWidth?: number }) {
  return (
    <div tabIndex={0} className="overflow-x-auto rounded-[9px] border border-line">
      <table className="w-full bg-white text-left text-sm" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}
export const Th = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <th
    scope="col"
    className={cn(
      'border-b border-line bg-page px-3 py-2.5 font-semibold whitespace-nowrap text-muted',
      className,
    )}
  >
    {children}
  </th>
);
export const Td = ({
  children,
  className,
  colSpan,
}: {
  children?: React.ReactNode;
  className?: string;
  colSpan?: number;
}) => (
  <td colSpan={colSpan} className={cn('border-b border-line px-3 py-2.5 align-top', className)}>
    {children}
  </td>
);

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p className="flex items-center gap-2 py-10 text-muted" role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden /> {label}
    </p>
  );
}

export function LoadError({ error, retry }: { error: ApiError | null; retry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-[14px] border border-bad/30 bg-bad-bg p-4 text-bad"
    >
      <AlertTriangle className="size-5" aria-hidden />
      <span>{error?.message ?? 'Could not load this page.'}</span>
      {retry && (
        <Button variant="outline" size="sm" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-[9px] border border-dashed border-line bg-page p-6 text-center text-muted">
      {children}
    </p>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-neutral-bg"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
        aria-label={label}
      >
        <div
          className={cn('h-full rounded-full', v >= 80 ? 'bg-ok' : v >= 50 ? 'bg-orange' : 'bg-bad')}
          style={{ width: `${v}%` }}
        />
      </div>
    </div>
  );
}

/** Simple accessible bar chart (SVG) with a visually hidden data table for screen readers. */
export function BarChart({
  data,
  label,
  format = (n) => n.toLocaleString(),
  height = 160,
}: {
  data: { label: string; value: number }[];
  label: string;
  format?: (n: number) => string;
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / Math.max(1, data.length);
  return (
    <figure>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="h-40 w-full" aria-hidden>
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 4);
          return (
            <rect
              key={d.label}
              x={i * w + w * 0.15}
              y={height - h}
              width={w * 0.7}
              height={Math.max(h, d.value ? 1 : 0)}
              rx={0.8}
              className="fill-navy"
            />
          );
        })}
      </svg>
      <div className="mt-1 flex text-[10px] text-muted" aria-hidden>
        {data.map((d, i) => (
          <span key={d.label} className="flex-1 truncate text-center">
            {data.length > 10 && i % Math.ceil(data.length / 8) !== 0 ? '' : d.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Link-style tabs (filters that live in the URL). */
export function Tabs({
  items,
  active,
}: {
  items: { key: string; label: string; href: string; count?: number }[];
  active: string;
}) {
  return (
    <nav aria-label="Filter" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === active ? 'page' : undefined}
          className={cn(
            '-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold whitespace-nowrap',
            t.key === active ? 'border-orange text-navy' : 'border-transparent text-muted hover:text-ink',
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className="rounded-full bg-neutral-bg px-1.5 text-xs">{t.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** A button that asks "are you sure?" inline before doing something destructive. */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = 'Yes, do it',
  variant = 'outline',
  size = 'sm',
  disabled,
}: {
  onConfirm: () => void | Promise<void>;
  children: React.ReactNode;
  confirmLabel?: string;
  variant?: 'outline' | 'danger' | 'navy';
  size?: 'sm' | 'md';
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking)
    return (
      <Button
        variant={variant === 'danger' ? 'outline' : variant}
        size={size}
        onClick={() => setAsking(true)}
        disabled={disabled}
      >
        {children}
      </Button>
    );
  return (
    <span className="inline-flex gap-1">
      <Button
        variant={variant === 'danger' ? 'danger' : 'navy'}
        size={size}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            setBusy(false);
            setAsking(false);
          }
        }}
      >
        {busy ? 'Working…' : confirmLabel}
      </Button>
      <Button variant="outline" size={size} onClick={() => setAsking(false)}>
        Cancel
      </Button>
    </span>
  );
}

export function Toast({
  children,
  tone = 'success',
}: {
  children?: React.ReactNode;
  tone?: 'success' | 'info';
}) {
  if (!children) return null;
  return (
    <p
      role="status"
      className={cn(
        'rounded-[9px] px-3 py-2 text-sm font-medium',
        tone === 'success' ? 'bg-ok-bg text-ok' : 'bg-info-bg text-info',
      )}
    >
      {children}
    </p>
  );
}
