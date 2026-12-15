'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Clock, MessageSquareText } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { EnquiryStatus } from '@edu/shared';
import { WhatsAppReply } from '@/components/dashboard/whatsapp-reply';
import { ApiError, api } from '@/lib/api';
import { ago, initials, label } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface Lead {
  id: string;
  name: string;
  phone: string;
  message: string;
  about: string | null;
  status: string;
  /** When the parent wrote. */
  createdAt: string;
  /** Last message in the conversation. */
  at: string;
  unread?: boolean;
}

/** The way of a lead, left to right. "Closed" is not a step: it ends a lead anywhere. */
export const STEPS: EnquiryStatus[] = ['NEW', 'REPLIED', 'VISIT_BOOKED', 'ADMITTED'];
const NEXT: Partial<Record<string, { to: EnquiryStatus; text: string }>> = {
  NEW: { to: 'REPLIED', text: 'I have replied' },
  REPLIED: { to: 'VISIT_BOOKED', text: 'Visit booked' },
  VISIT_BOOKED: { to: 'ADMITTED', text: 'Admitted' },
};

/** White letters on these are 4.5:1 or more. The same name always gets the same colour. */
const AVATAR = ['#3b5bdb', '#0f766e', '#7c3aed', '#b45309', '#15803d', '#be185d'];
const colour = (name: string) =>
  AVATAR[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % AVATAR.length];

/** "5 hours", "3 days": how long a parent has waited. */
function waited(iso: string) {
  const h = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 36e5));
  if (h < 1) return { text: 'less than an hour', late: false };
  if (h < 48) return { text: `${h} ${h === 1 ? 'hour' : 'hours'}`, late: h >= 24 };
  return { text: `${Math.floor(h / 24)} days`, late: true };
}

/**
 * One parent message as a card (owner, 2026-12-15: "advanced designs"): who, which class, the message, where the lead
 * stands on the way to admission, and the next step as one button. The name opens the conversation.
 */
export function LeadCard({
  lead,
  href,
  from,
  index = 0,
  onChange,
}: {
  lead: Lead;
  href: string;
  /** The school / institution name for the WhatsApp greeting. */
  from?: string;
  index?: number;
  onChange?: () => void;
}) {
  const reduce = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fresh = lead.status === 'NEW';
  const closed = lead.status === 'CLOSED';
  const at = STEPS.indexOf(lead.status as EnquiryStatus);
  const next = NEXT[lead.status];
  const wait = fresh ? waited(lead.createdAt) : null;

  const move = async (to: EnquiryStatus) => {
    setBusy(true);
    setError(null);
    try {
      await api(`/enquiries/${lead.id}/status`, { method: 'PATCH', json: { status: to } });
      onChange?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.li
      layout={reduce ? false : 'position'}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index, 8) * 0.04 }}
      className="lead-card relative flex flex-col rounded-[18px] bg-white p-4 md:p-5"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="relative grid size-12 shrink-0 place-items-center rounded-[14px] text-[14px] font-bold text-white"
          style={{ background: colour(lead.name) }}
        >
          {initials(lead.name) || '?'}
          {lead.unread && <span className="lead-dot" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              href={href}
              className="text-[15px] font-bold text-ink after:absolute after:inset-0 after:rounded-[18px] after:content-['']"
            >
              {lead.name}
            </Link>
            {lead.about && (
              <span className="rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-[12px] font-semibold text-[#14532d]">
                {lead.about}
              </span>
            )}
            {lead.unread && <span className="sr-only">(unread)</span>}
          </p>
          <p className="mt-0.5 text-[12.5px] text-muted">
            <span className="tabular-nums">{lead.phone}</span> · {ago(lead.at)}
          </p>
        </div>
        {wait && (
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold',
              wait.late ? 'bg-[#fbe3e1] text-[#a3261b]' : 'bg-[#fdf0df] text-[#8a4b00]',
            )}
          >
            <Clock className="size-3.5" aria-hidden />
            <span className="sr-only">Waiting for </span>
            {wait.text}
          </span>
        )}
        {closed && (
          <span className="shrink-0 rounded-full bg-[#eceff3] px-2.5 py-1 text-[12px] font-semibold text-muted">
            Closed
          </span>
        )}
      </div>

      <p className="mt-3 line-clamp-3 text-[14px] leading-relaxed text-ink">{lead.message}</p>

      {!closed && (
        <div className="mt-4">
          <p className="sr-only">
            Step {at + 1} of {STEPS.length}: {label(lead.status)}
          </p>
          <div aria-hidden className="grid grid-cols-4 gap-1.5">
            {STEPS.map((s, i) => (
              <div key={s}>
                <span className="dark-track block h-1.5 overflow-hidden rounded-full bg-[#e6ebf0]">
                  <motion.span
                    className="block h-full rounded-full bg-[#22a559]"
                    initial={false}
                    animate={{ width: i <= at ? '100%' : '0%' }}
                    transition={reduce ? { duration: 0 } : { duration: 0.45 }}
                  />
                </span>
                <span
                  className={cn(
                    'mt-1 block truncate text-[12px]',
                    i === at ? 'font-semibold text-ink' : 'text-muted max-sm:invisible',
                  )}
                >
                  {label(s)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-[13px] text-bad">
          {error}
        </p>
      )}

      {/* Above the card-wide link, so the buttons stay clickable. */}
      <div className="relative z-10 mt-auto flex flex-wrap gap-2 pt-4">
        <WhatsAppReply
          phone={lead.phone}
          parent={lead.name}
          from={from}
          enquiryId={lead.id}
          status={lead.status}
          onReplied={onChange}
          size="sm"
          className="max-sm:w-full"
        />
        {next ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void move(next.to)}
            className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#e6f4ea] px-3 text-[12.5px] font-bold text-[#14532d] transition-colors hover:bg-[#d3ecdb] disabled:cursor-default disabled:opacity-70 sm:flex-none"
          >
            <Check className="size-4" strokeWidth={2.5} aria-hidden />
            {busy ? 'Saving…' : next.text}
            <span className="sr-only"> (mark {lead.name})</span>
          </button>
        ) : null}
        <Link
          href={href}
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-semibold text-ink ring-1 ring-[#dfe5ea] transition-colors hover:bg-page sm:flex-none"
        >
          <MessageSquareText className="size-4" aria-hidden /> Open
          <span className="sr-only"> the conversation with {lead.name}</span>
        </Link>
      </div>
    </motion.li>
  );
}
