'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { useAccess } from '@/components/access/access-provider';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { ugx } from '@/lib/format';

/**
 * Under the few results a visitor without a pass gets (owner, 2026-12-17): grey rows and one button that opens the
 * pass pop-up. The rows are empty shapes: the API does not send the other results.
 */
export function UnlockMore({ locked, total, noun }: { locked: number; total: number; noun: string }) {
  const router = useRouter();
  const { ready, unlocked, requirePass } = useAccess();
  const asked = useRef(false);
  // The cheapest pass, so the price is clear before anyone types a phone number.
  const [from, setFrom] = useState<number | null>(null);
  useEffect(() => {
    api<{ priceUGX: number }[]>('/access/plans')
      .then((plans) => setFrom(Math.min(...plans.map((x) => x.priceUGX))))
      .catch(() => undefined);
  }, []);

  // Paid meanwhile (on a profile, or the server saw an expired session): get the full list.
  useEffect(() => {
    if (!ready || !unlocked || asked.current) return;
    asked.current = true;
    router.refresh();
  }, [ready, unlocked, router]);

  const n = locked.toLocaleString();
  return (
    <section aria-labelledby="unlock-more" className="relative overflow-hidden rounded-[16px]">
      <div aria-hidden className="space-y-3">
        {[62, 48, 56].map((w) => (
          <div key={w} className="flex h-[104px] items-center gap-3 rounded-[16px] bg-white px-4">
            <span className="size-16 shrink-0 rounded-[14px] bg-[#e6ece8]" />
            <span className="flex-1 space-y-2.5">
              <span className="block h-3.5 rounded-full bg-[#dfe7e2]" style={{ width: `${w}%` }} />
              <span className="block h-3 w-1/3 rounded-full bg-[#e9efeb]" />
            </span>
            <span className="h-10 w-24 rounded-[10px] bg-[#e9efeb] max-sm:hidden" />
          </div>
        ))}
      </div>
      <div className="absolute inset-0 grid place-items-center bg-[linear-gradient(180deg,rgb(244_247_245/0.35),#f4f7f5_88%)] p-3">
        <div className="on-green w-full max-w-[520px] rounded-[20px] bg-hero p-4 text-center text-white shadow-[0_20px_50px_-18px_rgb(5_42_27/0.6)] sm:p-5">
          <h3
            id="unlock-more"
            className="flex items-center justify-center gap-2 text-[20px] font-[800] text-white sm:text-[22px]"
          >
            <Lock className="size-5 shrink-0 text-[#ffc46e]" aria-hidden />
            {n} more {noun}
          </h3>
          <p className="mt-1.5 text-[17px] text-white/90">
            {from !== null && Number.isFinite(from) ? (
              <>
                See them all from <strong className="whitespace-nowrap text-white">{ugx(from)}</strong>. Pay
                once.
              </>
            ) : (
              'One pass opens them all. Pay once.'
            )}
          </p>
          <Button
            className="mt-3 min-h-12 w-full rounded-full text-[16px] sm:w-auto sm:px-6"
            onClick={() => requirePass(() => router.refresh())}
          >
            View all {total.toLocaleString()}
          </Button>
        </div>
      </div>
    </section>
  );
}
