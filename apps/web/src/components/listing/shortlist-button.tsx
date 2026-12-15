'use client';

import { Heart } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { toggleSaved, useIsSaved, type SavedType } from '@/lib/saved-store';
import { cn } from '@/lib/utils';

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
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(path)}`);
      return;
    }
    setBusy(true);
    try {
      await toggleSaved(targetType, targetId);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="outline"
      size={size}
      aria-pressed={on}
      disabled={busy || loading}
      onClick={() => void toggle()}
      className={className}
    >
      <Heart className={cn('size-4', on && 'fill-bad text-bad')} aria-hidden />
      {on ? 'Saved' : 'Save'}
    </Button>
  );
}
