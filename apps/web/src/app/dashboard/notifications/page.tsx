'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Empty, Loading, LoadError, PageHeader, Panel } from '@/components/dashboard/ui';
import { Button } from '@/components/ui/button';
import { api, ApiError, NetworkError } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { NOTES_CHANGED } from '@/lib/notes';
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
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  const run = async (path: string, method: 'POST' | 'DELETE') => {
    setBusy(true);
    setFailed('');
    try {
      await api(path, { method });
      await reload();
      window.dispatchEvent(new Event(NOTES_CHANGED));
    } catch (e) {
      setFailed(e instanceof ApiError || e instanceof NetworkError ? e.message : 'Could not do this.');
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          data?.items.length ? (
            asking ? (
              <>
                <Button variant="outline" disabled={busy} onClick={() => setAsking(false)}>
                  Cancel
                </Button>
                <Button variant="danger" disabled={busy} onClick={() => run('/notifications', 'DELETE')}>
                  Yes, delete all
                </Button>
              </>
            ) : (
              <>
                {data.unread > 0 && (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => run('/notifications/read-all', 'POST')}
                  >
                    Mark all as read
                  </Button>
                )}
                <Button variant="outline" disabled={busy} onClick={() => setAsking(true)}>
                  <Trash2 className="size-4" aria-hidden /> Delete all
                </Button>
              </>
            )
          ) : null
        }
      />
      {failed && (
        <p role="alert" className="mb-3 rounded-[12px] bg-bad-bg px-4 py-3 text-bad">
          {failed}
        </p>
      )}
      <Panel>
        {loading && !data ? (
          <Loading />
        ) : error || !data ? (
          <LoadError error={error} retry={reload} />
        ) : data.items.length === 0 ? (
          <Empty>No notifications yet.</Empty>
        ) : (
          <ul className="divide-y divide-line" aria-label="Notifications">
            {data.items.map((n) => (
              <li key={n.id} className="flex items-center gap-2 py-1.5">
                <Link
                  href={n.link ?? '#'}
                  onClick={() => void api(`/notifications/${n.id}/read`, { method: 'POST' })}
                  className="flex min-w-0 flex-1 gap-3 rounded-[10px] px-2 py-2 hover:bg-page"
                >
                  <span
                    aria-hidden
                    className={cn('mt-2 size-2 shrink-0 rounded-full', !n.readAt && 'bg-[#2a7a4f]')}
                  />
                  <span className="min-w-0">
                    <span className={cn('block', n.readAt ? 'font-medium' : 'font-bold')}>
                      {n.title}
                      {!n.readAt && <span className="sr-only"> (new)</span>}
                    </span>
                    <span className="block text-sm break-words text-muted">{n.body}</span>
                    <span className="block text-[13px] text-muted">{dateTime(n.createdAt)}</span>
                  </span>
                </Link>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(`/notifications/${n.id}`, 'DELETE')}
                  className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-bad-bg hover:text-bad focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none disabled:opacity-50"
                >
                  <Trash2 className="size-[18px]" aria-hidden />
                  <span className="sr-only">Delete: {n.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
