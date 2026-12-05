'use client';

import Link from 'next/link';
import { Empty, Loading, LoadError, PageHeader, Panel, TableBox, Td, Th } from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { dateTime, label, ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';

interface OrderRow {
  id: string;
  merchantRef: string;
  totalUGX: number;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED';
  createdAt: string;
  paidAt: string | null;
  method: string | null;
  retryUrl: string | null;
  items: { id: string; title: string; slug: string; priceUGX: number }[];
}

export default function PurchasesPage() {
  const { data, error, loading, reload } = useApi<OrderRow[]>('/orders/mine');
  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={reload} />;
  return (
    <>
      <PageHeader
        title="Purchases"
        intro="Paid materials stay in My Library for good. Receipts are also sent by email."
      />
      <Panel>
        {data.length === 0 ? (
          <Empty>
            No purchases yet.{' '}
            <Link href="/search?category=materials" className="font-semibold text-navy underline">
              Browse learning materials
            </Link>
          </Empty>
        ) : (
          <TableBox minWidth={640}>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Items</Th>
                <Th>Total</Th>
                <Th>Status</Th>
                <Th>Reference</Th>
              </tr>
            </thead>
            <tbody>
              {data.map((o) => (
                <tr key={o.id}>
                  <Td className="whitespace-nowrap">{dateTime(o.paidAt ?? o.createdAt)}</Td>
                  <Td>
                    <ul className="space-y-1">
                      {o.items.map((i) => (
                        <li key={i.id}>
                          {o.status === 'PAID' ? (
                            <Link
                              href={`/dashboard/library/${i.id}`}
                              className="font-semibold text-navy hover:underline"
                            >
                              {i.title}
                            </Link>
                          ) : (
                            i.title
                          )}
                        </li>
                      ))}
                    </ul>
                  </Td>
                  <Td className="whitespace-nowrap">{ugx(o.totalUGX)}</Td>
                  <Td>
                    <Badge status={o.status === 'PENDING' ? 'PENDING' : o.status}>
                      {o.status === 'PENDING' ? 'Waiting for payment' : label(o.status)}
                    </Badge>
                    {o.method && <p className="mt-1 text-xs text-muted">{o.method}</p>}
                    {o.retryUrl && (
                      <a href={o.retryUrl} className="mt-1 block text-sm font-semibold text-navy underline">
                        Complete payment
                      </a>
                    )}
                  </Td>
                  <Td className="font-mono text-xs">{o.merchantRef}</Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        )}
      </Panel>
    </>
  );
}
