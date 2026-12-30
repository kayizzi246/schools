/** Schools and universities opened on this phone or computer, last one first. Nothing of it is sent to us. */
export interface RecentItem {
  id: string;
  kind: 'schools' | 'institutions';
  href: string;
  name: string;
  place: string;
  logoUrl: string | null;
}
const KEY = 'recent-listings';
const MAX = 8;

export function readRecent(): RecentItem[] {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? '[]') as RecentItem[];
    return Array.isArray(r) ? r.filter((x) => x?.id && x.href?.startsWith('/') && x.name) : [];
  } catch {
    return []; // no storage (private window) or broken text
  }
}

export function addRecent(item: RecentItem) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify([item, ...readRecent().filter((x) => x.id !== item.id)].slice(0, MAX)),
    );
  } catch {
    // no storage: the list is only a help
  }
}

export function clearRecent() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // no storage
  }
}
