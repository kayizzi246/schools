'use client';

import { useEffect } from 'react';
import { track } from '@/lib/analytics';
import { api } from '@/lib/api';

/** Counts a profile view (our stats, once per session) and sends the GA4 view_listing event. */
export function TrackView({
  targetType,
  targetId,
}: {
  targetType: 'SCHOOL' | 'INSTITUTION' | 'PROGRAMME' | 'MATERIAL';
  targetId: string;
}) {
  useEffect(() => {
    const key = `viewed:${targetId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    track('view_listing', { item_type: targetType.toLowerCase(), item_id: targetId });
    void api('/track/view', { method: 'POST', json: { targetType, targetId } }).catch(() => undefined);
  }, [targetType, targetId]);
  return null;
}
