import { instituteLabel, label, TIMEZONE } from '@edu/shared';

export const ugx = (n: number | null | undefined) =>
  n === null || n === undefined ? EMPTY : `UGX ${Math.round(n).toLocaleString('en-US')}`;
/** Course tuition: 0 means it is not known yet. */
export const tuition = (n: number | null | undefined) => (n ? ugx(n) : 'Ask for tuition');
/** A school that has not given its fees: what to do, not "Not given". */
export const ASK_FEES = 'Ask the school';
export { label };

/** Shown where a value is missing (no dashes in the UI). */
export const EMPTY = 'Not given';
export const labels = (vals: readonly string[] | null | undefined) => (vals ?? []).map(label).join(' · ');

/** `code`: a length from the owner's list (institute-fields.ts); needed for courses of a few weeks. */
export function duration(months: number, code?: string | null) {
  if (code) return instituteLabel('duration', code);
  if (!months) return ''; // not known yet
  if (months % 12 === 0) return `${months / 12} year${months === 12 ? '' : 's'}`;
  return `${months} months`;
}

export function minutes(sec: number | null | undefined) {
  if (!sec) return '';
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

export function responseTime(mins: number | null | undefined) {
  if (mins === null || mins === undefined) return null;
  if (mins < 60) return 'within an hour';
  const n = Math.round(mins < 60 * 24 ? mins / 60 : mins / 1440);
  const unit = mins < 60 * 24 ? 'hour' : 'day';
  return `within ${n} ${unit}${n === 1 ? '' : 's'}`;
}

export function date(
  d: string | Date | null | undefined,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
) {
  if (!d) return EMPTY;
  return new Intl.DateTimeFormat('en-UG', { timeZone: TIMEZONE, ...opts }).format(new Date(d));
}

export function dateTime(d: string | Date | null | undefined) {
  return date(d, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", then the date. */
export function ago(d: string | Date | null | undefined, now = Date.now()) {
  if (!d) return EMPTY;
  const mins = Math.round((now - new Date(d).getTime()) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return date(d);
}

/** +256772123456 → 0772 123456 (how numbers are written in Uganda). */
export const displayPhone = (p: string) => p.replace(/^\+256(\d{3})(\d{6})$/, '0$1 $2');
