'use client';

import { Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useAccess } from './access-provider';

/** Opens the pass pop-up for details the API left out, and loads the page again once a pass is bought. */
export function UnlockButton({ label, title }: { label: string; title?: string }) {
  const router = useRouter();
  const { ready, unlocked, requirePass } = useAccess();
  const asked = useRef(false);
  // A pass bought elsewhere meanwhile, or an expired session on the server: get the open page.
  useEffect(() => {
    if (!ready || !unlocked || asked.current) return;
    asked.current = true;
    router.refresh();
  }, [ready, unlocked, router]);
  return (
    <button
      type="button"
      onClick={() => requirePass(() => router.refresh())}
      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[10px] bg-orange px-4 text-[15px] font-bold whitespace-nowrap text-on-orange transition-colors hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
    >
      <Lock className="size-4" aria-hidden /> {label}
      {title && <span className="sr-only">: {title}</span>}
    </button>
  );
}
