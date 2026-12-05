'use client';

import Link from 'next/link';
import { Empty, Loading, LoadError, PageHeader, Panel } from '@/components/dashboard/ui';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';

interface N {
  id: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export default function Notifications() {
  const { data, error, loading, reload } = useApi<{ items: N[]; unread: number }>('/notifications');
  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          data?.unread ? (
            <Button
              variant="outline"
              onClick={async () => {
                await api('/notifications/read-all', { method: 'POST' });
                await reload();
              }}
            >
              Mark all as read
            </Button>
          ) : null
        }
      />
      <Panel>
        {loading && !data ? (
          <Loading />
        ) : error || !data ? (
          <LoadError error={error} retry={reload} />
        ) : data.items.length === 0 ? (
          <Empty>No notifications yet.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {data.items.map((n) => (
              <li key={n.id} className={cn('py-3', !n.readAt && 'font-semibold')}>
                <Link
                  href={n.link ?? '#'}
                  onClick={() => void api(`/notifications/${n.id}/read`, { method: 'POST' })}
                  className="block rounded-[9px] px-2 py-1 hover:bg-page"
                >
                  <p>{n.title}</p>
                  <p className="text-sm font-normal text-muted">{n.body}</p>
                  <p className="text-xs font-normal text-muted">{dateTime(n.createdAt)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
