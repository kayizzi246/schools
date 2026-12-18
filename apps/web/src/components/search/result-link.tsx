'use client';

import Link from 'next/link';
import { createContext, useContext } from 'react';
import { useRouter } from 'next/navigation';
import { useSearchContext } from './search-context';
import { useAccess } from '@/components/access/access-provider';
import { api } from '@/lib/api';

/** Profiles that need a parent / student pass (materials have their own prices). */
const GATED = /^\/(schools|institutions|programmes)\//;

/**
 * Where a click on a locked profile goes instead of the pass pop-up (owner, 2026-12-18: on the home page a visitor
 * without a pass is taken to the full list of schools / universities). Not set elsewhere: the pop-up opens.
 */
const LockedHrefContext = createContext<string | null>(null);
export const LockedHrefProvider = LockedHrefContext.Provider;

/**
 * Link that records which result was clicked for this search (SearchLog.clickedId). Without a pass, a click on a
 * profile opens the pass pop-up first and goes on to the profile once paid.
 */
export function ResultLink({
  id,
  href,
  children,
  onClick,
  popup = false,
  ...rest
}: {
  id: string;
  href: string;
  children: React.ReactNode;
  /** Always the pass pop-up when locked, even where other clicks open the full list (the View button). */
  popup?: boolean;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const { searchId } = useSearchContext();
  const { ready, unlocked, requirePass } = useAccess();
  const router = useRouter();
  const lockedHref = useContext(LockedHrefContext);
  return (
    <Link
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (searchId)
          void api('/search/click', {
            method: 'POST',
            json: { searchId, clickedId: id },
            keepalive: true,
          }).catch(() => undefined);
        // New-tab clicks and an unknown pass status go straight on: the profile page asks for a pass itself.
        if (!ready || unlocked || !GATED.test(href) || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
          return;
        e.preventDefault();
        if (lockedHref && !popup) router.push(lockedHref);
        else requirePass(() => router.push(href));
      }}
      {...rest}
    >
      {children}
    </Link>
  );
}
