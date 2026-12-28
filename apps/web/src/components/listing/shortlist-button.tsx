'use client';

import { Heart } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAccess } from '@/components/access/access-provider';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { ensureSaved, saveAfterLogin, toggleSaved, useIsSaved, type SavedType } from '@/lib/saved-store';
import { cn } from '@/lib/utils';

/**
 * The heart. Without a pass it opens the same pop-up as "View" (owner, 2026-12-17) and saves the item right after.
 * Schools and materials need no pass, so there it only asks to log in. Taking something off the list is always possible.
 */
export function ShortlistButton({
  targetType,
  targetId,
  size = 'sm',
  className,
}: {
  targetType: SavedType;
  targetId: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const on = useIsSaved(targetId);
  const { requirePass } = useAccess();
  const [busy, setBusy] = useState(false);

  /** A new visitor makes an account (with a link to log in), comes back to the same list, and the item is saved. */
  const toAccount = () => {
    saveAfterLogin(targetType, targetId);
    router.push(`/register?next=${encodeURIComponent(path + window.location.search)}`);
  };

  async function save(change: typeof toggleSaved | typeof ensureSaved) {
    setBusy(true);
    try {
      await change(targetType, targetId);
    } catch (e) {
      // The pass is switched off on the server and nobody is logged in: no pop-up came, so log in first.
      if (e instanceof ApiError && e.status === 401) toAccount();
    } finally {
      setBusy(false);
    }
  }

  function press() {
    if (on) return void save(toggleSaved);
    if (targetType === 'MATERIAL' || targetType === 'SCHOOL')
      return user ? void save(toggleSaved) : toAccount();
    requirePass(() => void save(ensureSaved));
  }

  return (
    <Button
      variant="outline"
      size={size}
      aria-pressed={on}
      disabled={busy || loading}
      onClick={press}
      className={className}
    >
      <Heart className={cn('size-4', on && 'fill-bad text-bad')} aria-hidden />
      {on ? 'Saved' : 'Save'}
    </Button>
  );
}
