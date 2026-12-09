'use client';

import Link from 'next/link';
import type { EnquirySummary } from '@/components/dashboard/enquiry-thread';
import { Empty, Loading, LoadError, PageHeader, Panel, TableBox, Td, Th } from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { EMPTY, dateTime, label } from '@/lib/format';
import { useApi } from '@/lib/use-api';

export default function MyEnquiries() {
  const { data, error, loading, reload } = useApi<EnquirySummary[]>('/enquiries/mine');
  return (
    <>
      <PageHeader title="My enquiries" intro="Replies also come to you by SMS." />
      <Panel>
        {loading && !data ? (
          <Loading />
        ) : error || !data ? (
          <LoadError error={error} retry={reload} />
        ) : data.length === 0 ? (
          <Empty>
            No enquiries yet.{' '}
            <Link href="/schools" className="font-semibold text-navy underline">
              Find a school
            </Link>
            .
          </Empty>
        ) : (
          <TableBox minWidth={560}>
            <thead>
              <tr>
                <Th>To</Th>
                <Th>About</Th>
                <Th>Last message</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {data.map((e) => (
                <tr key={e.id}>
                  <Td>
                    <Link
                      href={`/dashboard/enquiries/${e.id}`}
                      className="font-semibold text-navy hover:underline"
                    >
                      {e.target?.name ?? 'Enquiry'}
                    </Link>
                    {e.unreadForSender && (
                      <Badge tone="amber" className="ml-2">
                        New reply
                      </Badge>
                    )}
                  </Td>
                  <Td>{e.programme?.name ?? e.classLabel ?? EMPTY}</Td>
                  <Td>{dateTime(e.lastMessageAt)}</Td>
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
