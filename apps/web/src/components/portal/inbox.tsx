'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Archive,
  Columns3,
  List,
  MailOpen,
  CalendarCheck,
  GraduationCap,
  Inbox,
  MessageCircleReply,
  Search,
  type LucideIcon,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { ENQUIRY_STATUSES, type EnquiryStatus } from '@edu/shared';
import { Dropdown } from '@/components/dashboard/dropdown';
import { RollNumber } from '@/components/dashboard/animated';
import type { EnquirySummary } from '@/components/dashboard/enquiry-thread';
import { Empty, KpiHead, Loading, LoadError, PageHeader } from '@/components/dashboard/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { label } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { LeadBoard } from './lead-board';
import { LeadCard, STEPS } from './lead-card';
import { NoMessages } from './share-page';
import { base, type Kind } from './types';

/** One icon per step; the colours come from .kpi-grid. */
const STAGE: Record<string, LucideIcon> = {
  NEW: Inbox,
  REPLIED: MessageCircleReply,
  VISIT_BOOKED: CalendarCheck,
  ADMITTED: GraduationCap,
};

/** The way from first message to admission: four cards with counts that also filter the list. */
function Pipeline({
  counts,
  active,
  hrefOf,
}: {
  counts: Record<string, number>;
  active: string;
  hrefOf: (s: string) => string;
}) {
  const reduce = useReducedMotion();
  const sum = STEPS.reduce((a, s) => a + (counts[s] ?? 0), 0);
  return (
    <ul className="kpi-grid grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" aria-label="Messages by step">
      {STEPS.map((s, i) => {
        const n = counts[s] ?? 0;
        const on = active === s;
        return (
          <li key={s}>
            <Link
              // A second tap on the same card shows all leads again.
              href={hrefOf(on ? '' : s)}
              scroll={false}
              aria-current={on ? 'page' : undefined}
              className={cn('kpi', on && 'is-on')}
            >
              <KpiHead icon={STAGE[s]} label={label(s)} />
              <span className="mt-3 block text-[25px] leading-none font-extrabold sm:mt-4 tracking-[-0.03em] text-ink tabular-nums md:text-[32px]">
                <RollNumber value={n} />
                {sum > 0 && (
                  <span className="ml-2 text-[15px] font-bold tracking-normal text-[var(--k-ink)]">
                    {Math.round((n / sum) * 100)}%
                  </span>
                )}
              </span>
              <span
                aria-hidden
                className="kpi-bar mt-3 block h-1.5 max-sm:hidden overflow-hidden rounded-full"
              >
                <motion.span
                  className="block h-full rounded-full"
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${sum ? (n / sum) * 100 : 0}%` }}
                  transition={{ duration: 0.8, delay: i * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
                />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function PortalInbox({ kind }: { kind: Kind }) {
  const params = useSearchParams();
  const raw = params.get('status') ?? '';
  const status = (ENQUIRY_STATUSES as readonly string[]).includes(raw) ? (raw as EnquiryStatus) : '';
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState('newest');
  const [unread, setUnread] = useState(false);
  /** Ten at a time: a long list is hard on a phone. */
  const [many, setMany] = useState(10);
  useEffect(() => setMany(10), [status, query, unread, order]);
  // List or board; remembered on this device. The board needs a wide screen.
  const [board, setBoard] = useState(false);
  useEffect(() => setBoard(localStorage.getItem('inbox-view') === 'board'), []);
  const show = (b: boolean) => {
    setBoard(b);
    localStorage.setItem('inbox-view', b ? 'board' : 'list');
  };
  const path = `/enquiries/inbox/${kind}?${new URLSearchParams({ ...(status && { status }), ...(query && { q: query }) })}`;
  const { data, error, loading, reload } = useApi<{
    items: EnquirySummary[];
    counts: Record<string, number>;
  }>(path);
  const b = base(kind);
  const counts = data?.counts ?? {};
  const total = Object.values(counts).reduce((a, c) => a + c, 0);
  const hrefOf = (s: string) => `${b}/enquiries${s ? `?status=${s}` : ''}`;

  const items = (data?.items ?? [])
    .filter((e) => !unread || e.unreadForTarget)
    .sort((a, b2) => {
      const d = Date.parse(b2.lastMessageAt) - Date.parse(a.lastMessageAt);
      return order === 'newest' ? d : -d;
    });
  const shown = items.slice(0, many);
  const waiting = (data?.items ?? []).filter((e) => e.unreadForTarget).length;

  // Search by itself a moment after the last letter.
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <PageHeader title="Messages" intro="New ones also come to your WhatsApp." />
      <Pipeline counts={counts} active={status} hrefOf={hrefOf} />

      <div className="mt-4 mb-3 flex flex-wrap items-center gap-3">
        <form
          role="search"
          className="relative min-w-0 flex-1 basis-64 md:max-w-md"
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
            placeholder="Name or message"
            className="pl-10"
          />
        </form>
        <nav
          aria-label="More lists"
          className="flex gap-2 max-sm:w-full max-sm:*:flex-1 max-sm:*:justify-center max-sm:*:px-2"
        >
          {(
            [
              ['', 'All', total, Inbox],
              ['CLOSED', 'Closed', counts.CLOSED ?? 0, Archive],
            ] as const
          ).map(([s, text, n, Icon]) => (
            <Link
              key={text}
              href={hrefOf(s)}
              scroll={false}
              aria-current={status === s ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-colors',
                status === s ? 'bg-navy text-white' : 'text-ink ring-1 ring-[#dfe5ea] hover:bg-page',
              )}
            >
              <Icon className="size-4" aria-hidden /> {text}
              <span className="tabular-nums">{n}</span>
            </Link>
          ))}
          <button
            type="button"
            aria-pressed={unread}
            onClick={() => setUnread((x) => !x)}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-colors',
              unread ? 'bg-navy text-white' : 'text-ink ring-1 ring-[#dfe5ea] hover:bg-page',
            )}
          >
            <MailOpen className="size-4" aria-hidden /> Unread
            <span className="tabular-nums">{waiting}</span>
          </button>
        </nav>
        <div className="flex items-center gap-2 lg:ml-auto">
          <div className="w-[150px]">
            <Dropdown
              aria-label="Order"
              compact
              value={order}
              onChange={setOrder}
              options={[
                { value: 'newest', label: 'Newest first' },
                { value: 'oldest', label: 'Oldest first' },
              ]}
            />
          </div>
          <div
            role="group"
            aria-label="View"
            className="flex rounded-full p-1 ring-1 ring-[var(--dash-edge)] max-lg:hidden"
          >
            {(
              [
                [false, 'List', List],
                [true, 'Board', Columns3],
              ] as const
            ).map(([b2, text, Icon]) => (
              <button
                key={text}
                type="button"
                aria-pressed={board === b2}
                onClick={() => show(b2)}
                className={cn(
                  'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[14px] font-bold transition-colors',
                  board === b2 ? 'bg-navy text-white' : 'text-ink',
                )}
              >
                <Icon className="size-4" aria-hidden /> {text}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} retry={reload} />
      ) : total === 0 ? (
        <NoMessages kind={kind} />
      ) : items.length === 0 ? (
        <Empty>
          {query
            ? `No match for “${query}”`
            : unread
              ? 'All read'
              : status
                ? `No ${label(status).toLowerCase()} messages`
                : 'No messages'}
        </Empty>
      ) : (
        <>
          {board && !status && (
            <div className="max-lg:hidden">
              <LeadBoard
                items={items}
                hrefOf={(id) => `${b}/enquiries/${id}`}
                onChange={() => void reload()}
              />
            </div>
          )}
          <ul
            className={cn(board && !status && 'lg:hidden', 'grid items-stretch gap-3 xl:grid-cols-2')}
            aria-label="Messages"
          >
            {shown.map((e, i) => (
              <LeadCard
                key={e.id}
                index={i}
                href={`${b}/enquiries/${e.id}`}
                from={e.target?.name}
                onChange={() => void reload()}
                lead={{
                  id: e.id,
                  name: e.contactName,
                  phone: e.contactPhone,
                  message: e.message,
                  about: e.programme?.name ?? e.classLabel,
                  status: e.status,
                  createdAt: e.createdAt,
                  at: e.lastMessageAt,
                  unread: e.unreadForTarget,
                }}
              />
            ))}
          </ul>
          {items.length > shown.length && (
            <div className={cn(board && !status && 'lg:hidden', 'mt-4 text-center')}>
              <Button variant="outline" onClick={() => setMany((n) => n + 20)}>
                Show more ({items.length - shown.length})
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
