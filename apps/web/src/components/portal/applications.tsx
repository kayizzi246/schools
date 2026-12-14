'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Check, ChevronDown, Lock, Phone, X } from 'lucide-react';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@edu/shared';
import { TextField } from '@/components/dashboard/fields';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { Empty, Loading, LoadError, PageHeader, Panel, Tabs, Toast } from '@/components/dashboard/ui';
import { FormAlert } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';
import { ago, date, label } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { waLink } from '@/lib/whatsapp';
import { cn } from '@/lib/utils';

export interface Application {
  id: string;
  status: ApplicationStatus;
  childName: string;
  childDob: string | null;
  childGender: 'MALE' | 'FEMALE' | null;
  classLabel: string;
  boarding: 'DAY' | 'BOARDING' | null;
  previousSchool: string | null;
  parentName: string;
  parentPhone: string;
  note: string | null;
  schoolNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  school: { name: string; slug: string };
}

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  NEW: 'New',
  IN_REVIEW: 'In review',
  ACCEPTED: 'Accepted',
  REJECTED: 'Declined',
};

/** Online applications from parents (Standard / Premium). Accept or decline; the parent is told by email + in-app. */
export function SchoolApplications() {
  const params = useSearchParams();
  const status = params.get('status') ?? '';
  const openId = params.get('open');
  const { data, error, loading, reload } = useApi<{
    items: Application[];
    counts: Record<string, number>;
    accepting: boolean;
    planName: string;
  }>(`/applications/school${status ? `?status=${status}` : ''}`);
  const total = data ? Object.values(data.counts).reduce((a, c) => a + c, 0) : undefined;
  const b = '/dashboard/school/applications';

  return (
    <>
      <PageHeader
        title="Applications"
        intro="Parents who applied online from your school page. Call or WhatsApp them, then accept or decline: they get a message either way."
      />
      {data && !data.accepting && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] border border-[#f1d3a8] bg-[#fdf0df] px-3.5 py-2.5 text-[14px] text-[#8a4b00]">
          <Lock className="size-4 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">
            <strong>Standard plan and up.</strong> Parents can apply online only when you are on Standard or
            Premium. You are on {data.planName}.
          </p>
          <Link
            href="/dashboard/school/plans"
            className="inline-flex min-h-9 items-center rounded-[9px] bg-orange px-3 text-[13.5px] font-bold text-on-orange hover:bg-orange-hover"
          >
            Upgrade
          </Link>
        </div>
      )}
      <Tabs
        active={status || 'ALL'}
        items={[
          { key: 'ALL', label: 'All', href: b, count: total },
          ...APPLICATION_STATUSES.map((s) => ({
            key: s,
            label: STATUS_LABEL[s],
            href: `${b}?status=${s}`,
            count: data?.counts[s] ?? 0,
          })),
        ]}
      />
      <Panel>
        {loading && !data ? (
          <Loading />
        ) : error || !data ? (
          <LoadError error={error} retry={reload} />
        ) : data.items.length === 0 ? (
          <Empty>
            {status
              ? `No ${STATUS_LABEL[status as ApplicationStatus]?.toLowerCase() ?? ''} applications.`
              : 'No applications yet. Parents apply with the “Apply online” button on your school page.'}
          </Empty>
        ) : (
          <ul className="space-y-2.5" aria-label="Applications">
            {data.items.map((a) => (
              <ApplicationRow key={a.id} a={a} startOpen={a.id === openId} onChange={reload} />
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

function ApplicationRow({
  a,
  startOpen,
  onChange,
}: {
  a: Application;
  startOpen: boolean;
  onChange: () => void;
}) {
  const [open, setOpen] = useState(startOpen);
  const [note, setNote] = useState(a.schoolNote ?? '');
  const [busy, setBusy] = useState<ApplicationStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const set = async (next: ApplicationStatus) => {
    setErr(null);
    setOk(null);
    setBusy(next);
    try {
      await api(`/applications/school/${a.id}`, {
        method: 'PATCH',
        json: { status: next, schoolNote: note.trim() || null },
      });
      setOk(
        next === 'ACCEPTED'
          ? 'Accepted. We told the parent.'
          : next === 'REJECTED'
            ? 'Declined. We told the parent.'
            : 'Saved',
      );
      onChange();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not save');
    } finally {
      setBusy(null);
    }
  };

  const facts: [string, string | null][] = [
    ['Class', a.classLabel],
    ['Day / boarding', a.boarding ? label(a.boarding) : null],
    ['Date of birth', a.childDob ? date(a.childDob) : null],
    ['Gender', a.childGender === 'MALE' ? 'Boy' : a.childGender === 'FEMALE' ? 'Girl' : null],
    ['Previous school', a.previousSchool],
    ['Parent', a.parentName],
    ['Phone', a.parentPhone],
    ['Applied', date(a.createdAt)],
  ];

  return (
    <li
      className={cn(
        'overflow-hidden rounded-[12px] border bg-white',
        a.status === 'NEW' ? 'border-[#f1d3a8]' : 'border-line',
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left hover:bg-page focus-visible:ring-4 focus-visible:ring-navy/20 focus-visible:outline-none md:px-4"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#dff3e6] text-[15px] font-bold text-[#1d6b37]">
          {a.childName.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate font-bold text-ink">{a.childName}</span>
            <Badge status={a.status}>{STATUS_LABEL[a.status]}</Badge>
          </span>
          <span className="block truncate text-[13px] text-muted">
            {a.classLabel} · {a.parentName} · {ago(a.createdAt)}
          </span>
        </span>
        <ChevronDown
          className={cn('size-5 shrink-0 text-muted transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open && (
        <div className="border-t border-line px-3.5 py-4 md:px-4">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-[14px] sm:grid-cols-2">
            {facts
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="w-32 shrink-0 text-muted">{k}</dt>
                  <dd className="min-w-0 font-semibold break-words text-ink">{v}</dd>
                </div>
              ))}
          </dl>
          {a.note && (
            <p className="mt-3 rounded-[9px] bg-page px-3 py-2 text-[14px] text-ink">
              <span className="font-semibold">Note from the parent: </span>
              {a.note}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`tel:${a.parentPhone}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-[9px] border border-line px-4 text-[14px] font-semibold text-ink hover:bg-page"
            >
              <Phone className="size-4" aria-hidden /> Call
            </a>
            <a
              href={waLink(
                a.parentPhone,
                `Hello ${a.parentName}, thank you for applying to ${a.school.name} for ${a.childName} (${a.classLabel}).`,
              )}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-11 items-center gap-2 rounded-[9px] border border-line px-4 text-[14px] font-semibold text-[#128c4a] hover:bg-page"
            >
              <WhatsAppIcon /> WhatsApp
            </a>
          </div>
          <div className="mt-4">
            <TextField
              label="Note to the parent (optional)"
              value={note}
              onChange={setNote}
              multiline
              rows={2}
              maxLength={1000}
              hint="Sent with your answer, e.g. the interview date or what to bring."
            />
          </div>
          <FormAlert>{err}</FormAlert>
          <Toast>{ok}</Toast>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="navy" disabled={Boolean(busy)} onClick={() => void set('ACCEPTED')}>
              <Check className="size-4" aria-hidden /> {busy === 'ACCEPTED' ? 'Saving…' : 'Accept'}
            </Button>
            <Button variant="outline" disabled={Boolean(busy)} onClick={() => void set('REJECTED')}>
              <X className="size-4" aria-hidden /> {busy === 'REJECTED' ? 'Saving…' : 'Decline'}
            </Button>
            {a.status === 'NEW' && (
              <Button variant="ghost" disabled={Boolean(busy)} onClick={() => void set('IN_REVIEW')}>
                Mark in review
              </Button>
            )}
          </div>
          {a.decidedAt && (
            <p className="mt-2 text-[13px] text-muted">
              {STATUS_LABEL[a.status]} on {date(a.decidedAt)}.
            </p>
          )}
        </div>
      )}
    </li>
  );
}
