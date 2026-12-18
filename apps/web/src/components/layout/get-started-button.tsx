'use client';

import { ArrowRight } from 'lucide-react';
import { useAccess } from '@/components/access/access-provider';

/**
 * The footer's one call to action (owner, 2026-12-18: "just say Get started"): opens the pass pop-up, which starts
 * with the phone number for a new visitor (the account is made there) and shows "My pass" for someone logged in.
 */
export function GetStartedButton() {
  const { openMyPass } = useAccess();
  return (
    <button
      type="button"
      onClick={openMyPass}
      className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-orange px-8 font-display text-[15px] font-bold text-on-orange hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
    >
      Get started <ArrowRight className="size-4" aria-hidden />
    </button>
  );
}
