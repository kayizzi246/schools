'use client';

import { useEffect } from 'react';
import { track } from '@/lib/analytics';
import { api } from '@/lib/api';

/**
 * Counts the taps on Call and WhatsApp of this school or institution, so its team sees on "My numbers" what the page
 * brings (2026-12-29). Only that somebody tapped, never who. Our own contacts in the footer do not count.
 */
export function CountContacts({
  targetType,
  targetId,
}: {
  targetType: 'SCHOOL' | 'INSTITUTION';
  targetId: string;
}) {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="tel:"], a[href^="https://wa.me/"]');
      if (!a || a.closest('footer')) return;
      track('contact_listing', { item_type: targetType.toLowerCase(), item_id: targetId });
      // keepalive: the phone app opens at once and may put this page to sleep.
      void api('/track/contact', { method: 'POST', json: { targetType, targetId }, keepalive: true }).catch(
        () => undefined,
      );
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [targetType, targetId]);
  return null;
}
