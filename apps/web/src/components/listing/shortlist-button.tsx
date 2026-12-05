'use client';

import { track } from '@/lib/analytics';
import { Heart } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

let idsPromise: Promise<string[]> | null = null;
const loadIds = () => (idsPromise ??= api<string[]>('/shortlist/ids').catch(() => []));

export function ShortlistButton({
  targetType,
  targetId,
  size = 'sm',
  className,
}: {
  targetType: 'SCHOOL' | 'INSTITUTION' | 'PROGRAMME' | 'MATERIAL';
  targetId: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) void loadIds().then((ids) => setOn(ids.includes(targetId)));
  }, [user, targetId]);

  async function toggle() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(path)}`);
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ shortlisted: boolean }>('/shortlist/toggle', {
        method: 'POST',
        json: { targetType, targetId },
      });
      setOn(r.shortlisted);
      if (r.shortlisted) track('shortlist', { item_type: targetType, item_id: targetId });
      idsPromise = null;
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
      {on ? 'Shortlisted' : 'Shortlist'}
    </Button>
  );
}
