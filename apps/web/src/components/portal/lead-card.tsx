'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { WhatsAppReply } from '@/components/dashboard/whatsapp-reply';
import { Badge } from '@/components/ui/badge';
import { ago, initials, label } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface Lead {
  id: string;
  name: string;
  phone: string;
  message: string;
  about: string | null;
  status: string;
  at: string;
  unread?: boolean;
}

/**
 * One parent message as a card: who, for which class, the message, how long ago, and the two things a school
 * does with it: reply on WhatsApp (one tap) or open the conversation.
 */
export function LeadCard({
  lead,
  href,
  from,
  onChange,
}: {
  lead: Lead;
  href: string;
  /** The school / institution name for the WhatsApp greeting. */
  from?: string;
  onChange?: () => void;
}) {
  const fresh = lead.status === 'NEW';
  return (
    <li
      className={cn(
        'relative flex flex-col gap-3 rounded-[14px] border bg-white p-4 transition-shadow hover:shadow-[0_8px_24px_-12px_rgba(16,24,40,0.25)] sm:flex-row sm:items-center',
        fresh ? 'border-[#2a7a4f]/35' : 'border-line',
      )}
    >
      {fresh && (
        <span aria-hidden className="absolute top-4 bottom-4 left-0 w-1 rounded-r-full bg-[#2a7a4f]" />
      )}
      <div className="flex min-w-0 flex-1 gap-3">
        <span
          aria-hidden
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-full text-[14px] font-bold',
            fresh ? 'bg-navy text-white' : 'bg-page text-navy',
          )}
        >
          {initials(lead.name) || '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              href={href}
              className="text-[15.5px] font-bold text-ink after:absolute after:inset-0 after:content-[''] hover:text-navy"
            >
              {lead.name}
            </Link>
            {lead.about && <span className="text-[13.5px] font-semibold text-navy">· {lead.about}</span>}
            {lead.unread && <span className="sr-only">(unread)</span>}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[14px] text-ink/80">{lead.message}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <Badge status={lead.status}>{fresh ? 'New' : label(lead.status)}</Badge>
            <span>{ago(lead.at)}</span>
            <span className="tabular-nums">{lead.phone}</span>
          </p>
        </div>
      </div>
      {/* Above the card-wide link, so both stay clickable. */}
      <div className="relative z-10 flex gap-2 sm:shrink-0">
        <WhatsAppReply
          phone={lead.phone}
          parent={lead.name}
          from={from}
          enquiryId={lead.id}
          status={lead.status}
          onReplied={onChange}
          size="sm"
          className="flex-1 sm:flex-none"
        />
        <Link
          href={href}
          aria-label={`Open the conversation with ${lead.name}`}
          className="inline-flex min-h-10 items-center gap-1 rounded-[10px] border border-line px-3 text-[13.5px] font-semibold text-navy hover:bg-page"
        >
          Open <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
    </li>
  );
}
