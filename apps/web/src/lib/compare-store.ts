'use client';

import { useSyncExternalStore } from 'react';

/** Compare tray stored in localStorage: up to 3 items of one category (no login needed). */
export type CompareCategory = 'schools' | 'programmes' | 'institutions' | 'materials';
export interface CompareItem {
  id: string;
  name: string;
  category: CompareCategory;
}
const KEY = 'edu-compare';
const MAX = 3;
const listeners = new Set<() => void>();
let cache: CompareItem[] | null = null;

function read(): CompareItem[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '[]') as CompareItem[];
  } catch {
    cache = [];
  }
  return cache;
}
function write(items: CompareItem[]) {
  cache = items;
  localStorage.setItem(KEY, JSON.stringify(items));
  listeners.forEach((l) => l());
}

/** Fired on window when the user adds an item, so the compare tray can pop open. */
export const COMPARE_ADDED = 'compare:added';

export function toggleCompare(item: CompareItem): { ok: boolean; message?: string } {
  const items = read();
  if (items.some((i) => i.id === item.id)) {
    write(items.filter((i) => i.id !== item.id));
    return { ok: true };
  }
  if (items.length && items[0]!.category !== item.category) {
    return {
      ok: false,
      message: 'You can only compare items of the same kind. Clear the compare list first.',
    };
  }
  if (items.length >= MAX) return { ok: false, message: `You can compare up to ${MAX} at a time.` };
  write([...items, item]);
  window.dispatchEvent(new Event(COMPARE_ADDED));
  return { ok: true };
}
export const clearCompare = () => write([]);

/**
 * Compare is a pop-up only (owner, 2026-12-12: no /compare page). Any link to `#compare` opens it, and so does
 * this event; the old /compare address redirects to /#compare.
 */
export const OPEN_COMPARE = 'compare:open';
export const COMPARE_HASH = '#compare';
export const openCompare = () => window.dispatchEvent(new Event(OPEN_COMPARE));

/** Puts these in the tray instead of what was there, and opens Compare. */
export function compareThese(items: CompareItem[]) {
  write(items.slice(0, MAX));
  openCompare();
}

const EMPTY: CompareItem[] = [];
export function useCompare() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          cache = null;
          cb();
        }
      };
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener('storage', onStorage);
      };
    },
    read,
    () => EMPTY,
  );
}
