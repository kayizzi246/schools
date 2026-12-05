'use client';

import Link from 'next/link';
import { useSearchContext } from './search-context';
import { api } from '@/lib/api';

/** Link that records which result was clicked for this search (SearchLog.clickedId). */
export function ResultLink({
  id,
  href,
  children,
  ...rest
}: { id: string; href: string; children: React.ReactNode } & Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  'href'
>) {
  const { searchId } = useSearchContext();
  return (
    <Link
      href={href}
      onClick={() => {
        if (searchId)
          void api('/search/click', {
            method: 'POST',
            json: { searchId, clickedId: id },
            keepalive: true,
          }).catch(() => undefined);
      }}
      {...rest}
    >
      {children}
    </Link>
  );
}
