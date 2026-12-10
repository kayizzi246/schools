'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSearchContext } from './search-context';
import { useAccess } from '@/components/access/access-provider';
import { api } from '@/lib/api';

/** Profiles that need a parent / student pass (materials have their own prices). */
const GATED = /^\/(schools|institutions|programmes)\//;

/**
 * Link that records which result was clicked for this search (SearchLog.clickedId). Without a pass, a click on a
 * profile opens the pass pop-up first and goes on to the profile once paid.
 */
export function ResultLink({
  id,
  href,
  children,
  onClick,
  ...rest
}: { id: string; href: string; children: React.ReactNode } & Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  'href'
>) {
  const { searchId } = useSearchContext();
  const { ready, unlocked, requirePass } = useAccess();
  const router = useRouter();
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
        requirePass(() => router.push(href));
      }}
      {...rest}
    >
      {children}
    </Link>
  );
}
