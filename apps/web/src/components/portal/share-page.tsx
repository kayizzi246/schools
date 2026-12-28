'use client';

import { useContext, useState } from 'react';
import { Check, Copy, Inbox } from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { Empty } from '@/components/dashboard/ui';
import { SalesContext } from './sales';
import { base, people, type Kind } from './types';

/** No messages yet: the page is online, so share it; before that, finish it. */
export function NoMessages({ kind }: { kind: Kind }) {
  const listing = useContext(SalesContext)?.overview?.listing;
  const [copied, setCopied] = useState(false);
  if (listing?.status !== 'VERIFIED')
    return (
      <Empty icon={Inbox} action={{ href: `${base(kind)}/profile`, label: 'Finish your page' }}>
        No messages yet
      </Empty>
    );
  const url = `${window.location.origin}/${kind === 'school' ? 'schools' : 'institutions'}/${listing.slug}`;
  const text = encodeURIComponent(`${listing.name}: fees, photos and contacts. ${url}`);
  return (
    <Empty icon={Inbox}>
      <p className="text-[19px] font-extrabold">No messages yet</p>
      <p className="mt-1 text-[15px] font-normal text-muted">Share your page with {people(kind).many}.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
        <a
          href={`https://wa.me/?text=${text}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#25d366] px-5 text-[15px] font-bold text-[#06371b] hover:bg-[#1ebe5b]"
        >
          <WhatsAppIcon className="size-[18px]" /> Share on WhatsApp
        </a>
        <button
          type="button"
          onClick={() =>
            void navigator.clipboard
              .writeText(url)
              .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
              })
              .catch(() => window.prompt('Copy this link', url))
          }
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-[var(--panel)] px-5 text-[15px] font-bold text-ink ring-1 ring-[var(--dash-edge)] hover:bg-[var(--dash-soft)]"
        >
          {copied ? (
            <Check className="size-4 text-ok" aria-hidden />
          ) : (
            <Copy className="size-4" aria-hidden />
          )}
          <span aria-live="polite">{copied ? 'Copied' : 'Copy link'}</span>
        </button>
      </div>
    </Empty>
  );
}
