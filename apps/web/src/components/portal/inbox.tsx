'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ENQUIRY_STATUSES } from '@edu/shared';
import type { EnquirySummary } from '@/components/dashboard/enquiry-thread';
import { Search } from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { Empty, Loading, LoadError, PageHeader, Panel, Tabs } from '@/components/dashboard/ui';
import { Input } from '@/components/ui/input';
import { label } from '@/lib/format';
import { LeadCard } from './lead-card';
import { useApi } from '@/lib/use-api';
import { base, type Kind } from './types';

export function PortalInbox({ kind }: { kind: Kind }) {
  const params = useSearchParams();
  const status = params.get('status') ?? '';
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const path = `/enquiries/inbox/${kind}?${new URLSearchParams({ ...(status && { status }), ...(query && { q: query }) })}`;
  const { data, error, loading, reload } = useApi<{
    items: EnquirySummary[];
    counts: Record<string, number>;
  }>(path);
  const b = base(kind);
  const total = data ? Object.values(data.counts).reduce((a, c) => a + c, 0) : undefined;

  return (
    <>
      <PageHeader
        title="Leads"
        intro={
          <span className="inline-flex flex-wrap items-center gap-1.5">
            Parents who messaged you. New ones also come to your
            <span className="inline-flex items-center gap-1 font-semibold text-[#128c4a]">
              <WhatsAppIcon /> WhatsApp
            </span>
            . Reply fast: parents pick the school that answers first.
          </span>
        }
      />
      <Tabs
        active={status || 'ALL'}
        items={[
          { key: 'ALL', label: 'All', href: `${b}/enquiries`, count: total },
          ...ENQUIRY_STATUSES.map((s) => ({
            key: s,
            label: label(s),
            href: `${b}/enquiries?status=${s}`,
            count: data?.counts[s] ?? 0,
          })),
        ]}
      />
      <Panel>
        <form
          role="search"
          className="relative mb-4 max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
          }}
        >
          <label htmlFor="inbox-q" className="sr-only">
            Search messages
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            id="inbox-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or message, then Enter"
            className="pl-10"
          />
        </form>
        {loading && !data ? (
          <Loading />
        ) : error || !data ? (
          <LoadError error={error} retry={reload} />
        ) : data.items.length === 0 ? (
          <Empty>
            {status
              ? `No ${label(status).toLowerCase()} leads.`
              : 'No leads yet. A complete profile with photos and fees gets more.'}
          </Empty>
        ) : (
          <ul className="space-y-2.5" aria-label="Leads">
            {data.items.map((e) => (
              <LeadCard
                key={e.id}
                href={`${b}/enquiries/${e.id}`}
                from={e.target?.name}
                onChange={reload}
                lead={{
                  id: e.id,
                  name: e.contactName,
                  phone: e.contactPhone,
                  message: e.message,
                  about: e.programme?.name ?? e.classLabel,
                  status: e.status,
                  at: e.lastMessageAt,
                  unread: e.unreadForTarget,
                }}
              />
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
