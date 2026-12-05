'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ENQUIRY_STATUSES } from '@edu/shared';
import type { EnquirySummary } from '@/components/dashboard/enquiry-thread';
import {
  Empty,
  Loading,
  LoadError,
  PageHeader,
  Panel,
  TableBox,
  Tabs,
  Td,
  Th,
} from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { EMPTY, dateTime, label } from '@/lib/format';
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
        title="Enquiries"
        intro="Reply quickly: parents see your usual reply time, and it helps your ranking."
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
          className="mb-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
          }}
        >
          <label htmlFor="inbox-q" className="sr-only">
            Search enquiries
          </label>
          <Input
            id="inbox-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or message"
            className="max-w-sm"
          />
        </form>
        {loading && !data ? (
          <Loading />
        ) : error || !data ? (
          <LoadError error={error} retry={reload} />
        ) : data.items.length === 0 ? (
          <Empty>No enquiries here.</Empty>
        ) : (
          <TableBox minWidth={640}>
            <thead>
              <tr>
                <Th>From</Th>
                <Th>{kind === 'school' ? 'Class' : 'Programme'}</Th>
                <Th>Message</Th>
                <Th>Last activity</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id} className={e.unreadForTarget ? 'bg-warn-bg/30' : undefined}>
                  <Td>
                    <Link href={`${b}/enquiries/${e.id}`} className="font-semibold text-navy hover:underline">
                      {e.contactName}
                    </Link>
                    {e.unreadForTarget && <span className="sr-only"> (unread)</span>}
                  </Td>
                  <Td>{e.programme?.name ?? e.classLabel ?? EMPTY}</Td>
                  <Td className="max-w-xs">
                    <span className="line-clamp-2">{e.message}</span>
                  </Td>
                  <Td className="whitespace-nowrap">{dateTime(e.lastMessageAt)}</Td>
                  <Td>
                    <Badge status={e.status}>{label(e.status)}</Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        )}
      </Panel>
    </>
  );
}
