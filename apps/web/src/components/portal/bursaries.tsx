'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CalendarClock, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { BURSARY_COVERS, BURSARY_LEVELS, bursarySchema, label } from '@edu/shared';
import { CheckGroup, RadioGroup, TextField } from '@/components/dashboard/fields';
import { ConfirmButton, Empty, Loading, PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { coverText } from '@/lib/bursary';
import { date, labels } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { actingSchool } from '@/lib/acting';
import { NeedsListing } from './pages';
import type { Kind } from './types';
import { useListing } from './use-listing';

export interface BursaryRow {
  id: string;
  slug: string;
  title: string;
  levels: string[];
  cover: 'FULL' | 'PARTIAL';
  percentOff: number | null;
  amountUGX: number | null;
  places: number | null;
  deadline: string | null;
  eligibility: string;
  howToApply: string;
  status: 'PENDING' | 'PUBLISHED' | 'REJECTED';
  rejectionReason: string | null;
}
type Form = {
  title: string;
  levels: string[];
  cover: 'FULL' | 'PARTIAL';
  percentOff: string;
  amountUGX: string;
  places: string;
  deadline: string;
  eligibility: string;
  howToApply: string;
};
const EMPTY: Form = {
  title: '',
  levels: [],
  cover: 'PARTIAL',
  percentOff: '',
  amountUGX: '',
  places: '',
  deadline: '',
  eligibility: '',
  howToApply: '',
};
const toForm = (b: BursaryRow): Form => ({
  title: b.title,
  levels: b.levels,
  cover: b.cover,
  percentOff: b.percentOff?.toString() ?? '',
  amountUGX: b.amountUGX?.toString() ?? '',
  places: b.places?.toString() ?? '',
  deadline: b.deadline ?? '',
  eligibility: b.eligibility,
  howToApply: b.howToApply,
});
const clean = (v: string) => v.replace(/[,\s]/g, '');

const STATUS_TEXT: Record<BursaryRow['status'], string> = {
  PENDING: 'Waiting for our check',
  PUBLISHED: 'Listed',
  REJECTED: 'Needs changes',
};

/** Dashboard: the bursaries a school or institution offers. Every save is checked by our team before it is listed. */
export function PortalBursaries({ kind }: { kind: Kind }) {
  const listing = useListing(kind);
  const list = useApi<BursaryRow[]>(listing.data ? `/manage/${kind}/bursaries` : null);
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);
  const submit = useSubmit();

  if (listing.loading && !listing.data) return <Loading />;
  if (listing.error || !listing.data)
    return <NeedsListing kind={kind} error={listing.error} retry={listing.reload} />;

  const f = editing?.form;
  const set = (patch: Partial<Form>) =>
    editing && setEditing({ ...editing, form: { ...editing.form, ...patch } });
  const e = { ...submit.fieldErrors, ...errs };

  const save = async () => {
    if (!editing) return;
    setDone(null);
    const { form } = editing;
    const check = bursarySchema.safeParse({
      ...form,
      percentOff: clean(form.percentOff),
      amountUGX: clean(form.amountUGX),
      places: clean(form.places),
    });
    if (!check.success) {
      setErrs(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      submit.setError('Please check the highlighted fields.');
      return;
    }
    setErrs({});
    const ok = await submit.run(() =>
      editing.id
        ? api(`/manage/${kind}/bursaries/${editing.id}`, { method: 'PUT', json: check.data })
        : api(`/manage/${kind}/bursaries`, { method: 'POST', json: check.data }),
    );
    if (ok) {
      setEditing(null);
      setDone(
        actingSchool()
          ? 'Saved. It is live.'
          : 'Saved. Our team checks bursaries within 2 working days; we will let you know.',
      );
      await list.reload();
    }
  };

  const remove = async (b: BursaryRow) => {
    await api(`/manage/${kind}/bursaries/${b.id}`, { method: 'DELETE' });
    setDone(`"${b.title}" removed.`);
    await list.reload();
  };

  return (
    <>
      <PageHeader
        title="Bursaries"
        intro={
          actingSchool()
            ? 'They go live when you save.'
            : 'Our team checks each one, and every change, before it shows.'
        }
      />
      <div className="space-y-4">
        <Toast>{done}</Toast>

        {!editing && (
          <Panel>
            {list.loading && !list.data ? (
              <Loading />
            ) : !list.data?.length ? (
              <Empty>No bursaries yet.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {list.data.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[16px] font-bold text-ink">{b.title}</h3>
                        <Badge status={b.status}>{STATUS_TEXT[b.status]}</Badge>
                      </div>
                      <p className="mt-0.5 text-sm text-muted">
                        {coverText(b)} · {labels(b.levels)}
                        {b.places ? ` · ${b.places} places` : ''}
                        {b.deadline ? ` · apply by ${date(b.deadline)}` : ' · open all year'}
                      </p>
                      {b.status === 'REJECTED' && b.rejectionReason && (
                        <p className="mt-1 text-sm text-bad">{b.rejectionReason}</p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {b.status === 'PUBLISHED' && (
                        <Link
                          href="/bursaries"
                          className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-navy hover:underline"
                        >
                          View <ExternalLink className="size-3.5" aria-hidden />
                        </Link>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setErrs({});
                          submit.setError(null);
                          setEditing({ id: b.id, form: toForm(b) });
                        }}
                      >
                        <Pencil className="size-4" aria-hidden /> Edit
                      </Button>
                      <ConfirmButton variant="danger" confirmLabel="Remove" onConfirm={() => remove(b)}>
                        <Trash2 className="size-4" aria-hidden />
                        <span className="sr-only">Remove {b.title}</span>
                      </ConfirmButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Button
              className="mt-3"
              onClick={() => {
                setErrs({});
                submit.setError(null);
                setEditing({ id: null, form: EMPTY });
              }}
            >
              <Plus className="size-4" aria-hidden /> Add a bursary
            </Button>
          </Panel>
        )}

        {editing && f && (
          <Panel title={editing.id ? 'Edit bursary' : 'New bursary'}>
            <FormAlert>{submit.error}</FormAlert>
            {editing.id && (
              <p className="mb-3 rounded-[9px] bg-warn-bg px-3 py-2 text-sm text-warn">
                {actingSchool()
                  ? 'Your changes go live when you save.'
                  : 'Saving changes takes this bursary out of the directory until our team checks it again.'}
              </p>
            )}
            <div className="grid gap-3">
              <TextField
                label="Name of the bursary"
                value={f.title}
                onChange={(v) => set({ title: v })}
                error={e.title}
                placeholder="e.g. Needy pupils bursary 2027"
              />
              <CheckGroup
                legend="For which level"
                columns={4}
                options={BURSARY_LEVELS.map((l) => ({ value: l, label: label(l) }))}
                value={f.levels}
                onChange={(v) => set({ levels: v })}
                error={e.levels}
              />
              <RadioGroup
                legend="What it covers"
                options={BURSARY_COVERS.map((c) => ({ value: c, label: label(c) }))}
                value={f.cover}
                onChange={(v) => set({ cover: v as Form['cover'] })}
              />
              {f.cover === 'PARTIAL' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Share of fees covered (%)"
                    inputMode="numeric"
                    value={f.percentOff}
                    onChange={(v) => set({ percentOff: v })}
                    error={e.percentOff}
                    placeholder="e.g. 50"
                  />
                  <TextField
                    label="Or a fixed amount a year (UGX)"
                    inputMode="numeric"
                    value={f.amountUGX}
                    onChange={(v) => set({ amountUGX: v })}
                    error={e.amountUGX}
                    placeholder="e.g. 500,000"
                  />
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label="Places (optional)"
                  inputMode="numeric"
                  value={f.places}
                  onChange={(v) => set({ places: v })}
                  error={e.places}
                  placeholder="e.g. 5"
                />
                <TextField
                  label="Apply by (optional)"
                  type="date"
                  value={f.deadline}
                  onChange={(v) => set({ deadline: v })}
                  error={e.deadline}
                  hint="Empty = open all year."
                />
              </div>
              <TextField
                label="Who can apply"
                multiline
                rows={4}
                value={f.eligibility}
                onChange={(v) => set({ eligibility: v })}
                error={e.eligibility}
                placeholder="e.g. Pupils in P4 to P7 from families who cannot pay full fees; good conduct; at least 70% in last term's exams."
              />
              <TextField
                label="How to apply"
                multiline
                rows={3}
                value={f.howToApply}
                onChange={(v) => set({ howToApply: v })}
                error={e.howToApply}
                placeholder="e.g. Write a letter to the head teacher with the last report card. Interviews in January."
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button onClick={() => void save()} disabled={submit.pending}>
                <CalendarClock className="size-4" aria-hidden />
                {submit.pending
                  ? 'Saving…'
                  : actingSchool()
                    ? 'Save and go live'
                    : 'Save and send for checking'}
              </Button>
              <Button variant="outline" onClick={() => setEditing(null)} disabled={submit.pending}>
                Cancel
              </Button>
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}
