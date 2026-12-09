/** Profiles the visitor opened lately, kept in this browser only (localStorage), newest first. */
export type RecentKind = 'School' | 'University / college' | 'Programme' | 'Material';
export type RecentItem = {
  href: string;
  name: string;
  kind: RecentKind;
  imageUrl: string | null;
  at: number;
};

const KEY = 'recently-viewed';
const MAX = 8;
const EVENT = 'recently-viewed-change';

export function readRecent(): RecentItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? (v as RecentItem[]).filter((x) => x && typeof x.href === 'string') : [];
  } catch {
    return [];
  }
}

function write(items: RecentItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Private mode or storage full: nothing to remember.
  }
}

export function rememberView(item: Omit<RecentItem, 'at'>) {
  write([{ ...item, at: Date.now() }, ...readRecent().filter((x) => x.href !== item.href)].slice(0, MAX));
}

export function clearRecent() {
  write([]);
}

export function onRecentChange(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener('storage', fn);
  };
}

/** "just now", "5 min ago", "3 hours ago", "2 days ago". */
export function ago(at: number, now = Date.now()) {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}
