'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { Teaser } from '@/lib/server-api';
import { useAccess } from './access-provider';

/**
 * A profile opened without a pass. There is no locked page any more (owner, 2026-12-18): the visitor goes to the full
 * list (`back`), where the pass pop-up opens from any View. The API sends the profile data only with a pass, so
 * nothing is hidden here. Someone who does have a pass (the server saw an expired session) just reloads the profile.
 */
export function LockedProfile({ back = '/schools' }: { teaser?: Teaser; back?: string }) {
  const router = useRouter();
  const { ready, unlocked } = useAccess();
  const done = useRef(false);

  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    if (unlocked) router.refresh();
    else router.replace(back);
  }, [ready, unlocked, back, router]);

  return (
    <div className="container-page grid min-h-[50vh] place-items-center py-10" aria-live="polite">
      <span className="size-8 animate-spin rounded-full border-[3px] border-line border-t-navy" />
      <span className="sr-only">Opening the list…</span>
    </div>
  );
}
