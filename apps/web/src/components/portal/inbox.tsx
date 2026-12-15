'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Archive,
  CalendarCheck,
  GraduationCap,
  Inbox,
  MessageCircleReply,
  Search,
  type LucideIcon,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { ENQUIRY_STATUSES, type EnquiryStatus } from '@edu/shared';
import { RollNumber } from '@/components/dashboard/animated';
import type { EnquirySummary } from '@/components/dashboard/enquiry-thread';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { Empty, Loading, LoadError, PageHeader } from '@/components/dashboard/ui';
import { Input } from '@/components/ui/input';
import { label } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { LeadCard, STEPS } from './lead-card';
import { base, people, type Kind } from './types';

/** One colour per step; the dark text on each is 4.5:1 or more. */
const STAGE: Record<string, { icon: LucideIcon; tone: string; text: string }> = {
  NEW: { icon: Inbox, tone: 'orange', text: 'text-[#9a4a00]' },
  REPLIED: { icon: MessageCircleReply, tone: 'blue', text: 'text-[#2741b8]' },
  VISIT_BOOKED: { icon: CalendarCheck, tone: 'pink', text: 'text-[#b4162b]' },
  ADMITTED: { icon: GraduationCap, tone: 'green', text: 'text-[#13703a]' },
};
const BG: Record<string, string> = {
  orange: 'bg-[#ffe6cc]',
  blue: 'bg-[#dfe6ff]',
  pink: 'bg-[#ffdde2]',
  green: 'bg-[#d6f5e2]',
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
  const most = Math.max(1, ...STEPS.map((s) => counts[s] ?? 0));
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Leads by step">
      {STEPS.map((s, i) => {
        const t = STAGE[s]!;
        const n = counts[s] ?? 0;
        const on = active === s;
        return (
          <li key={s}>
            <Link
              // A second tap on the same card shows all leads again.
              href={hrefOf(on ? '' : s)}
              scroll={false}
              aria-current={on ? 'page' : undefined}
              data-tone={t.tone}
              className={cn(
                'stat-card relative block overflow-hidden rounded-[18px] p-4 transition-[transform,box-shadow] hover:-translate-y-0.5',
                BG[t.tone],
                on && 'shadow-[inset_0_0_0_2.5px_#14532d]',
              )}
            >
              <span className={cn('stat-label flex items-center gap-2 text-[13px] font-semibold', t.text)}>
                <t.icon className="size-[18px] shrink-0" aria-hidden />
                <span className="truncate">{label(s)}</span>
              </span>
              <span className="mt-2 block text-[26px] leading-none font-bold text-ink tabular-nums">
                <RollNumber value={n} />
              </span>
              <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-full bg-black/[0.08]">
                <motion.span
                  className={cn('stat-label block h-full rounded-full bg-current', t.text)}
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${(n / most) * 100}%` }}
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
  const path = `/enquiries/inbox/${kind}?${new URLSearchParams({ ...(status && { status }), ...(query && { q: query }) })}`;
  const { data, error, loading, reload } = useApi<{
    items: EnquirySummary[];
    counts: Record<string, number>;
  }>(path);
  const b = base(kind);
  const counts = data?.counts ?? {};
  const total = Object.values(counts).reduce((a, c) => a + c, 0);
  const hrefOf = (s: string) => `${b}/enquiries${s ? `?status=${s}` : ''}`;

  // Search by itself a moment after the last letter.
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <PageHeader
        title="Leads"
        intro={
          <>
            {people(kind).Many} who messaged you. New ones also come to your{' '}
            <span className="inline-flex items-center gap-1 align-[-2px] font-semibold text-ok">
              <WhatsAppIcon /> WhatsApp
            </span>
            . Reply fast: {people(kind).many} pick the {kind === 'school' ? 'school' : 'place'} that answers
            first.
          </>
        }
      />
      <Pipeline counts={counts} active={status} hrefOf={hrefOf} />

      <div className="mt-5 mb-4 flex flex-wrap items-center gap-3">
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
            placeholder="Search by name or message"
            className="pl-10"
          />
        </form>
        <nav aria-label="More lists" className="flex gap-2">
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
                'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors',
                status === s ? 'bg-navy text-white' : 'text-ink ring-1 ring-[#dfe5ea] hover:bg-page',
              )}
            >
              <Icon className="size-4" aria-hidden /> {text}
              <span className="tabular-nums">{n}</span>
            </Link>
          ))}
        </nav>
      </div>

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} retry={reload} />
      ) : data.items.length === 0 ? (
        <Empty>
          {query
            ? `No lead matches “${query}”.`
            : status
              ? `No ${label(status).toLowerCase()} leads.`
              : 'No leads yet. A complete profile with photos and fees gets more.'}
        </Empty>
      ) : (
        <ul className="grid items-stretch gap-3 md:gap-4 xl:grid-cols-2" aria-label="Leads">
          {data.items.map((e, i) => (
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
      )}
    </>
  );
}
