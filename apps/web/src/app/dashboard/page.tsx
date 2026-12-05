'use client';

import Link from 'next/link';
import { Search } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import {
  Kpi,
  KpiGrid,
  Loading,
  LoadError,
  PageHeader,
  Panel,
  TableBox,
  Td,
  Th,
  Empty,
} from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { EMPTY, dateTime, label } from '@/lib/format';
import { useApi } from '@/lib/use-api';

interface Overview {
  kpis: { shortlisted: number; openEnquiries: number; newReplies: number; library: number };
  recentEnquiries: {
    id: string;
    to: string;
    about: string | null;
    status: string;
    lastMessageAt: string;
    unread: boolean;
  }[];
}

export default function LearnerHome() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<Overview>('/me/overview');
  return (
    <>
      <PageHeader
        title={`Hello${user ? `, ${user.name.split(' ')[0]}` : ''}`}
        intro="Your shortlist, enquiries and learning materials in one place."
        actions={
          <Link href="/search" className={buttonVariants()}>
            <Search className="size-4" aria-hidden /> Find schools & courses
          </Link>
        }
      />
      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} retry={reload} />
      ) : (
        <div className="space-y-5">
          <KpiGrid>
            <Kpi label="Shortlisted" value={data.kpis.shortlisted} href="/dashboard/shortlist" />
            <Kpi label="Open enquiries" value={data.kpis.openEnquiries} href="/dashboard/enquiries" />
            <Kpi label="New replies" value={data.kpis.newReplies} href="/dashboard/enquiries" />
            <Kpi label="My Library" value={data.kpis.library} href="/dashboard/library" />
          </KpiGrid>
          <Panel
            title="Recent enquiries"
            actions={
              <Link href="/dashboard/enquiries" className="text-sm font-semibold text-navy underline">
                See all
              </Link>
            }
          >
            {data.recentEnquiries.length === 0 ? (
              <Empty>
                You haven’t asked any school yet.{' '}
                <Link href="/search" className="font-semibold text-navy underline">
                  Search
                </Link>{' '}
                and press “Ask this school”.
              </Empty>
            ) : (
              <TableBox minWidth={520}>
                <thead>
                  <tr>
                    <Th>To</Th>
                    <Th>About</Th>
                    <Th>Last message</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentEnquiries.map((e) => (
                    <tr key={e.id}>
                      <Td>
                        <Link
                          href={`/dashboard/enquiries/${e.id}`}
                          className="font-semibold text-navy hover:underline"
                        >
                          {e.to}
                        </Link>
                        {e.unread && (
                          <Badge tone="amber" className="ml-2">
                            New reply
                          </Badge>
                        )}
                      </Td>
                      <Td>{e.about ?? EMPTY}</Td>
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
        </div>
      )}
    </>
  );
}
