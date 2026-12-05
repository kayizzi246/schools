'use client';

import { useEffect } from 'react';
import { api } from '@/lib/api';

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
    void api('/track/view', { method: 'POST', json: { targetType, targetId } }).catch(() => undefined);
  }, [targetType, targetId]);
  return null;
}
