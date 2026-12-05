'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertTriangle, ChevronRight, Loader2 } from 'lucide-react';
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
        <h1 className="text-2xl font-extrabold text-navy">{title}</h1>
        {intro && <p className="mt-1 max-w-2xl text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/**
 * Stat tiles in pastel colours, in turn blue, pink, orange, green (as the approved dashboard design). Each text
 * colour has at least 4.5:1 contrast on its tile.
 */
export function KpiGrid({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4',
        '[&>*:nth-child(4n+2)]:bg-[#fde2e5] [&>*:nth-child(4n+2)]:[--kpi:#a3261b]',
        '[&>*:nth-child(4n+3)]:bg-[#fdebd6] [&>*:nth-child(4n+3)]:[--kpi:#8a4b00]',
        '[&>*:nth-child(4n+4)]:bg-[#dcf3e4] [&>*:nth-child(4n+4)]:[--kpi:#1d6b37]',
      )}
    >
      {children}
    </div>
  );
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
  const cls =
    "group relative isolate block overflow-hidden rounded-[18px] bg-[#e0e7fe] p-4 [--kpi:#2a3f9e] shadow-[inset_0_1px_0_rgba(255,255,255,.7)] transition-shadow before:absolute before:-top-10 before:-right-8 before:-z-10 before:size-32 before:rounded-full before:bg-white/45 before:content-[''] md:p-5";
  const body = (
    <>
      <p className="pr-6 text-sm font-semibold text-[var(--kpi)]">{label}</p>
      <p className="mt-2 font-display text-[26px] leading-none font-extrabold tracking-tight text-ink md:text-[30px]">
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-[var(--kpi)]">{hint}</p>}
      {href && (
        <ChevronRight
          className="absolute top-4 right-3 size-5 text-[var(--kpi)] transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      )}
    </>
  );
  return href ? (
    <Link href={href} className={cn(cls, 'hover:shadow-[0_10px_24px_-14px_rgba(9,30,108,.45)]')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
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
    <Card
      className={cn(
        'rounded-[18px] p-4 shadow-[0_1px_2px_rgba(16,24,40,.04),0_12px_32px_-20px_rgba(9,30,108,.25)] md:p-6',
        className,
      )}
      id={id}
    >
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold text-navy">{title}</h2>}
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
    <div tabIndex={0} className="overflow-x-auto rounded-[14px] border border-line">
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
      'border-b border-line bg-[#f4f6fa] px-4 py-3 font-semibold whitespace-nowrap text-muted',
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
  <td colSpan={colSpan} className={cn('border-b border-line px-4 py-3 align-top', className)}>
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
