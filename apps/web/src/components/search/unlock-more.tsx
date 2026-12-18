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
          <div key={w} className="flex h-[104px] items-center gap-4 rounded-[16px] bg-white px-5">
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
        <div className="on-green w-full max-w-[520px] rounded-[20px] bg-hero p-5 text-center text-white shadow-[0_20px_50px_-18px_rgb(5_42_27/0.6)] sm:p-6">
          <h3
            id="unlock-more"
            className="flex items-center justify-center gap-2 text-[20.5px] font-[800] text-white sm:text-[22.5px]"
          >
            <Lock className="size-5 shrink-0 text-[#ffc46e]" aria-hidden />
            {n} more {noun}
          </h3>
          <p className="mt-1.5 text-[15.5px] text-white/85">
            {from !== null && Number.isFinite(from)
              ? `One pass from ${ugx(from)} opens the full list, every profile and Compare. You pay once; it does not renew by itself.`
              : 'One pass opens the full list, every profile and Compare.'}
          </p>
          <Button
            className="mt-4 min-h-12 w-full rounded-full text-[16.5px] sm:w-auto sm:px-8"
            onClick={() => requirePass(() => router.refresh())}
          >
            Unlock all {total.toLocaleString()}
          </Button>
        </div>
      </div>
    </section>
  );
}
