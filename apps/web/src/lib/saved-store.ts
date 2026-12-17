'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useAuth } from '@/components/auth-provider';
import { track } from '@/lib/analytics';
import { api } from '@/lib/api';

export type SavedType = 'SCHOOL' | 'INSTITUTION' | 'PROGRAMME' | 'MATERIAL';

/** Ids of everything the user saved, shared by all Save buttons and the Saved panel so they always agree. */
let ids: ReadonlySet<string> | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function write(next: ReadonlySet<string>) {
  ids = next;
  listeners.forEach((l) => l());
}

function load(): Promise<void> {
  loading ??= api<string[]>('/shortlist/ids')
    .then((r) => write(new Set(r)))
    .catch(() => {
      loading = null; // try again with the next button
    });
  return loading;
}

/** Save or remove an item. Returns true when it is now saved. */
export async function toggleSaved(targetType: SavedType, targetId: string): Promise<boolean> {
  const { shortlisted } = await api<{ shortlisted: boolean }>('/shortlist/toggle', {
    method: 'POST',
    json: { targetType, targetId },
  });
  await load();
  const next = new Set(ids);
  if (shortlisted) next.add(targetId);
  else next.delete(targetId);
  write(next);
  if (shortlisted) track('shortlist', { item_type: targetType, item_id: targetId });
  return shortlisted;
}

/** Save an item right after signing in: asks for the list first, so something saved before is not removed again. */
export async function ensureSaved(targetType: SavedType, targetId: string) {
  loading = null;
  await load();
  if (!ids?.has(targetId)) await toggleSaved(targetType, targetId);
}

export function useIsSaved(targetId: string): boolean {
  const { user } = useAuth();
  useEffect(() => {
    if (user) void load();
  }, [user]);
  const saved = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => ids?.has(targetId) ?? false,
    () => false,
  );
  return Boolean(user) && saved;
}

/**
 * Saved is a panel on the right only (owner, 2026-12-15: no saved page). `openSaved()` opens it, and so does an
 * address ending in #saved; the old /dashboard/shortlist address redirects to /#saved.
 */
export const OPEN_SAVED = 'saved:open';
export const SAVED_HASH = '#saved';
export const openSaved = () => window.dispatchEvent(new Event(OPEN_SAVED));
