'use client';

import { useEffect } from 'react';
import { rememberView, type RecentItem } from '@/lib/recently-viewed';

/** Put on a profile page: remembers it for "Pick up where you left off" on the search pages. */
export function RememberView({ item }: { item: Omit<RecentItem, 'at'> }) {
  const { href, name, kind, imageUrl } = item;
  useEffect(() => rememberView({ href, name, kind, imageUrl }), [href, name, kind, imageUrl]);
  return null;
}
