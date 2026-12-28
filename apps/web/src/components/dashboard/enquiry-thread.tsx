'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Phone } from 'lucide-react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { dateTime, label } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { Loading, LoadError, Panel } from './ui';
import { WhatsAppReply } from './whatsapp-reply';

export interface Thread {
  id: string;
  status: string;
  classLabel: string | null;
  contactName: string;
  contactPhone: string;
  message: string;
  createdAt: string;
  side: 'sender' | 'target' | 'admin';
  target: { kind: 'school' | 'institution'; name: string; slug: string } | null;
  programme: { name: string; slug: string } | null;
  messages: { id: string; body: string; fromTarget: boolean; author: string; createdAt: string }[];
}

/** Next steps a school/institution can take (mirrors the API's allowed transitions). */
const ACTIONS: Record<string, { to: string; label: string }[]> = {
  NEW: [
    { to: 'VISIT_BOOKED', label: 'Mark visit booked' },
    { to: 'ADMITTED', label: 'Mark admitted' },
    { to: 'CLOSED', label: 'Close' },
  ],
  REPLIED: [
    { to: 'VISIT_BOOKED', label: 'Mark visit booked' },
    { to: 'ADMITTED', label: 'Mark admitted' },
    { to: 'CLOSED', label: 'Close' },
  ],
  VISIT_BOOKED: [
    { to: 'ADMITTED', label: 'Mark admitted' },
    { to: 'CLOSED', label: 'Close' },
  ],
  ADMITTED: [{ to: 'CLOSED', label: 'Close' }],
  CLOSED: [],
};

export function EnquiryThread({ id, back }: { id: string; back: string }) {
  const { data, error, loading, reload } = useApi<Thread>(`/enquiries/${id}`);
  const [body, setBody] = useState('');
  const { pending, error: sendError, run } = useSubmit();

  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={reload} />;

  // The super admin sees it as the school does, without writing in its name.
  const mineIsTarget = data.side !== 'sender';
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    const ok = await run(() => api(`/enquiries/${id}/messages`, { method: 'POST', json: { body } }));
    if (ok !== undefined) {
      setBody('');
      await reload();
    }
  };
  const setStatus = async (status: string) => {
    const ok = await run(() => api(`/enquiries/${id}/status`, { method: 'PATCH', json: { status } }));
    if (ok !== undefined) await reload();
  };
  const all = [
    {
      id: 'first',
      body: data.message,
      fromTarget: false,
      author: data.contactName,
      createdAt: data.createdAt,
    },
    ...data.messages,
  ];

  return (
    <div className="space-y-3">
      <Link href={back} className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy">
        <ArrowLeft className="size-4" aria-hidden /> Back
      </Link>
      <Panel
        title={
          <span className="flex flex-wrap items-center gap-2">
            {mineIsTarget ? data.contactName : data.target?.name}
            <Badge status={data.status}>{label(data.status)}</Badge>
          </span>
        }
        actions={
          mineIsTarget ? (
            <>
              <WhatsAppReply
                phone={data.contactPhone}
                parent={data.contactName}
                from={data.target?.name}
                enquiryId={data.id}
                status={data.status}
                onReplied={() => void reload()}
              />
              <a
                href={`tel:${data.contactPhone}`}
                className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11')}
              >
                <Phone className="size-4" aria-hidden /> Call {data.contactPhone}
              </a>
            </>
          ) : data.target ? (
            <Link
              href={`/${data.target.kind === 'school' ? 'schools' : 'institutions'}/${data.target.slug}`}
              className="text-sm font-semibold text-navy underline"
            >
              View {data.target.kind}
            </Link>
          ) : null
        }
      >
        <p className="text-sm text-muted">
          {data.programme
            ? `Programme: ${data.programme.name}`
            : data.classLabel
              ? `Class: ${data.classLabel}`
              : 'General enquiry'}{' '}
          · sent {dateTime(data.createdAt)}
        </p>
        <ol className="mt-3 space-y-3" aria-label="Messages">
          {all.map((m) => {
            const mine = m.fromTarget === mineIsTarget;
            return (
              <li key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[85%] rounded-[12px] px-4 py-3',
                    mine ? 'bg-navy text-white' : 'border border-line bg-page',
                  )}
                >
                  <p className="whitespace-pre-line">{m.body}</p>
                  <p className={cn('mt-1 text-xs', mine ? 'text-white/85' : 'text-muted')}>
                    {m.author} · {dateTime(m.createdAt)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        {data.side === 'admin' && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <FormAlert>{sendError}</FormAlert>
            {(ACTIONS[data.status] ?? []).map((a) => (
              <Button
                key={a.to}
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => void setStatus(a.to)}
              >
                {a.label}
              </Button>
            ))}
          </div>
        )}
        {data.side !== 'admin' && (
          <form onSubmit={send} className="mt-3 space-y-2">
            <FormAlert>{sendError}</FormAlert>
            <label htmlFor="reply" className="sr-only">
              Your reply
            </label>
            <Textarea
              id="reply"
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                mineIsTarget ? 'Or write your reply here. The parent gets it by SMS too.' : 'Write a message'
              }
              maxLength={3000}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={pending || !body.trim()}>
                {pending ? 'Sending…' : 'Send reply'}
              </Button>
              {mineIsTarget &&
                (ACTIONS[data.status] ?? []).map((a) => (
                  <Button
                    key={a.to}
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() => void setStatus(a.to)}
                  >
                    {a.label}
                  </Button>
                ))}
              {mineIsTarget && data.status === 'CLOSED' && (
                <span className="text-sm text-muted">Closed. Sending a reply re-opens it.</span>
              )}
            </div>
          </form>
        )}
      </Panel>
    </div>
  );
}

export interface EnquirySummary {
  id: string;
  status: string;
  classLabel: string | null;
  contactName: string;
  contactPhone: string;
  message: string;
  createdAt: string;
  lastMessageAt: string;
  unreadForTarget: boolean;
  unreadForSender: boolean;
  target: { kind: string; name: string; slug: string } | null;
  programme: { name: string } | null;
}
