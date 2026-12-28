'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, GripVertical } from 'lucide-react';
import type { EnquiryStatus } from '@edu/shared';
import type { EnquirySummary } from '@/components/dashboard/enquiry-thread';
import { WhatsAppReply } from '@/components/dashboard/whatsapp-reply';
import { ApiError, api } from '@/lib/api';
import { ago, initials, label } from '@/lib/format';
import { cn } from '@/lib/utils';
import { STEPS } from './lead-card';

/**
 * Messages as a board (owner, 2026-12-28: "advanced"): one column per step. A card is dragged to another step, or
 * moved with its arrow button (keyboard and touch screens). The columns take the colours of the number cards.
 */
export function LeadBoard({
  items,
  hrefOf,
  onChange,
}: {
  items: EnquirySummary[];
  hrefOf: (id: string) => string;
  onChange: () => void;
}) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  /** Moved here already, before the server has answered. */
  const [moved, setMoved] = useState<Record<string, EnquiryStatus>>({});
  const [error, setError] = useState<string | null>(null);
  // The server's answer counts again as soon as it is in.
  const steps = items.map((e) => `${e.id}:${e.status}`).join();
  useEffect(() => setMoved({}), [steps]);
  const stepOf = (e: EnquirySummary) => moved[e.id] ?? e.status;

  const move = async (id: string, to: EnquiryStatus) => {
    const e = items.find((x) => x.id === id);
    if (!e || stepOf(e) === to) return;
    setError(null);
    setMoved((m) => ({ ...m, [id]: to }));
    try {
      await api(`/enquiries/${id}/status`, { method: 'PATCH', json: { status: to } });
      onChange();
    } catch (err) {
      setMoved(({ [id]: _, ...rest }) => rest);
      setError(err instanceof ApiError ? err.message : 'Could not move it. Try again.');
    }
  };

  return (
    <>
      {error && (
        <p role="alert" className="mb-3 rounded-[12px] bg-bad-bg px-3.5 py-2.5 text-[15px] text-bad">
          {error}
        </p>
      )}
      <ul className="kpi-grid grid grid-cols-4 items-start gap-4" aria-label="Messages by step, as a board">
        {STEPS.map((s, i) => {
          const cards = items.filter((e) => stepOf(e) === s);
          const next = STEPS[i + 1];
          return (
            <li
              key={s}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(s);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                if (drag) void move(drag, s);
              }}
              className={cn('lead-column', over === s && drag && 'is-over')}
            >
              <h2 className="flex items-center justify-between gap-2 px-1 text-[15.5px] text-[var(--k-ink)]">
                {label(s)}
                <span className="rounded-full bg-[var(--panel)] px-2.5 py-0.5 text-[14px] tabular-nums">
                  {cards.length}
                </span>
              </h2>
              <ul className="mt-3 max-h-[62vh] min-h-24 space-y-2.5 overflow-y-auto" aria-label={label(s)}>
                {cards.map((e) => (
                  <li
                    key={e.id}
                    draggable
                    onDragStart={(ev) => {
                      ev.dataTransfer.effectAllowed = 'move';
                      ev.dataTransfer.setData('text/plain', e.id);
                      setDrag(e.id);
                    }}
                    onDragEnd={() => {
                      setDrag(null);
                      setOver(null);
                    }}
                    className={cn('lead-chip', drag === e.id && 'opacity-50')}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="dash-face !size-9 !text-[14px]" aria-hidden>
                        {initials(e.contactName) || '?'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <Link
                          href={hrefOf(e.id)}
                          draggable={false}
                          className="block truncate text-[15px] font-bold text-ink hover:underline"
                        >
                          {e.contactName}
                        </Link>
                        <span className="block text-[13px] text-muted">{ago(e.lastMessageAt)}</span>
                      </span>
                      <GripVertical className="size-4 shrink-0 text-muted" aria-hidden />
                    </div>
                    <p className="mt-2 line-clamp-2 text-[14px] leading-snug text-ink">{e.message}</p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <WhatsAppReply
                        phone={e.contactPhone}
                        parent={e.contactName}
                        from={e.target?.name}
                        enquiryId={e.id}
                        status={e.status}
                        onReplied={onChange}
                        size="sm"
                        short
                      />
                      {next && (
                        <button
                          type="button"
                          onClick={() => void move(e.id, next)}
                          title={`Move to ${label(next)}`}
                          className="dash-tint ml-auto grid size-10 cursor-pointer place-items-center rounded-[10px]"
                        >
                          <ArrowRight className="size-4" aria-hidden />
                          <span className="sr-only">
                            Move {e.contactName} to {label(next)}
                          </span>
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </>
  );
}
