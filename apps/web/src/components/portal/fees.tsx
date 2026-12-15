'use client';

import { useEffect, useState } from 'react';
import { BedDouble, Plus, Sun, Trash2 } from 'lucide-react';
import { CLASS_LABELS, feesSchema, formatUGX, type SchoolLevel } from '@edu/shared';
import { Loading, PageHeader, Panel, TableBox, Td, Th, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Dropdown } from '@/components/dashboard/dropdown';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { NeedsListing } from './pages';
import type { FeeRow } from './types';
import { useListing } from './use-listing';

const thisYear = new Date().getFullYear();
const BOARDING = [
  { value: 'DAY', label: 'Day', icon: Sun },
  { value: 'BOARDING', label: 'Boarding', icon: BedDouble },
];
/** 850000 → 850,000 while typing. */
const grouped = (v: string | number | null | undefined) => {
  const d = String(v ?? '').replace(/\D/g, '');
  return d ? Number(d).toLocaleString('en-US') : '';
};

/** Fees per class and per term. On a verified school the new fees wait for review; parents see the old ones until then. */
export function SchoolFees() {
  const { data, error, loading, reload } = useListing('school');
  const [year, setYear] = useState(thisYear);
  const [rows, setRows] = useState<FeeRow[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const { pending, error: saveError, run, setError } = useSubmit();

  useEffect(() => {
    if (!data) return;
    const src = data.pendingFees ?? (data.feesYear ? { year: data.feesYear, fees: data.fees } : null);
    if (src) {
      setYear(src.year);
      setRows(
        src.fees.map((f) => ({
          ...f,
          tuitionUGX: String(f.tuitionUGX),
          requirementsUGX: f.requirementsUGX === null ? '' : String(f.requirementsUGX),
        })),
      );
    } else {
      // Start with one row per class for the levels the school offers.
      const levels = ((data.profile.levels as SchoolLevel[] | undefined) ?? []).filter(
        (l) => l in CLASS_LABELS,
      );
      const classes = levels.flatMap((l) => CLASS_LABELS[l as keyof typeof CLASS_LABELS]);
      const types: ('DAY' | 'BOARDING')[] =
        data.profile.boardingType === 'BOTH'
          ? ['DAY', 'BOARDING']
          : [data.profile.boardingType === 'BOARDING' ? 'BOARDING' : 'DAY'];
      setRows(
        classes.flatMap((c) =>
          types.map((t) => ({ classLabel: c, boardingType: t, tuitionUGX: '', requirementsUGX: '' })),
        ),
      );
    }
  }, [data]);

  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind="school" error={error} retry={reload} />;

  const update = (i: number, patch: Partial<FeeRow>) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const clean = (v: string | number | null) =>
    v === null || v === '' ? '' : String(v).replace(/[,\s]/g, '');

  const save = async () => {
    setDone(null);
    const payload = {
      year,
      fees: rows
        .filter((r) => clean(r.tuitionUGX) !== '')
        .map((r) => ({ ...r, tuitionUGX: clean(r.tuitionUGX), requirementsUGX: clean(r.requirementsUGX) })),
    };
    const check = feesSchema.safeParse(payload);
    if (!check.success) {
      setRowErrors(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      setError(
        check.error.issues[0]?.path[0] === 'fees' && check.error.issues[0].path.length === 1
          ? 'Add at least one class with a fee.'
          : 'Please check the highlighted amounts (whole shillings, no decimals).',
      );
      return;
    }
    setRowErrors({});
    const r = await run(() =>
      api<{ applied: boolean; pending: boolean }>('/manage/school/fees', { method: 'PUT', json: check.data }),
    );
    if (r) {
      setDone(
        r.pending
          ? 'Sent for review. Parents keep seeing your current fees until our team approves the new ones.'
          : 'Fees saved.',
      );
      await reload();
    }
  };

  return (
    <>
      <PageHeader
        title="Fees & classes"
        intro="Fees per term in UGX. Parents filter by fees, so complete fees bring more messages."
      />
      <Panel
        title={
          <span className="flex items-center gap-2">
            Fees for
            <label htmlFor="fee-year" className="sr-only">
              Year
            </label>
            <span className="w-28">
              <Dropdown
                id="fee-year"
                compact
                value={String(year)}
                onChange={(v) => setYear(Number(v))}
                options={[thisYear - 1, thisYear, thisYear + 1].map((y) => ({
                  value: String(y),
                  label: String(y),
                }))}
              />
            </span>
          </span>
        }
        actions={
          data.pendingFees ? (
            <span className="rounded-full bg-info-bg px-3 py-1 text-sm font-semibold text-info">
              Showing your update that is waiting for review
            </span>
          ) : null
        }
      >
        <FormAlert>{saveError}</FormAlert>
        <TableBox minWidth={680}>
          <thead>
            <tr>
              <Th>Class</Th>
              <Th>Day / boarding</Th>
              <Th>Tuition per term (UGX)</Th>
              <Th>Requirements (UGX, optional)</Th>
              <Th>
                <span className="sr-only">Remove</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const tErr = rowErrors[`fees.${i}.tuitionUGX`];
              return (
                <tr key={i}>
                  <Td>
                    <Input
                      aria-label={`Class, row ${i + 1}`}
                      value={r.classLabel}
                      onChange={(e) => update(i, { classLabel: e.target.value })}
                      className="min-h-9"
                    />
                  </Td>
                  <Td>
                    <Dropdown
                      aria-label={`Day or boarding, row ${i + 1}`}
                      compact
                      value={r.boardingType}
                      onChange={(v) => update(i, { boardingType: v as 'DAY' | 'BOARDING' })}
                      options={BOARDING}
                    />
                  </Td>
                  <Td>
                    <Input
                      aria-label={`Tuition, ${r.classLabel} ${r.boardingType.toLowerCase()}`}
                      inputMode="numeric"
                      value={grouped(r.tuitionUGX)}
                      onChange={(e) => update(i, { tuitionUGX: e.target.value })}
                      aria-invalid={Boolean(tErr) || undefined}
                      className="min-h-9"
                      placeholder="e.g. 850,000"
                    />
                    {clean(r.tuitionUGX) !== '' && !tErr && (
                      <p className="mt-0.5 text-xs text-muted">{formatUGX(Number(clean(r.tuitionUGX)))}</p>
                    )}
                    {tErr && <p className="mt-0.5 text-xs text-bad">{tErr}</p>}
                  </Td>
                  <Td>
                    <Input
                      aria-label={`Requirements, ${r.classLabel}`}
                      inputMode="numeric"
                      value={grouped(r.requirementsUGX)}
                      onChange={(e) => update(i, { requirementsUGX: e.target.value })}
                      className="min-h-9"
                    />
                  </Td>
                  <Td>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-9 px-0"
                      aria-label={`Remove row ${i + 1}`}
                      onClick={() => setRows(rows.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </TableBox>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() =>
              setRows([...rows, { classLabel: '', boardingType: 'DAY', tuitionUGX: '', requirementsUGX: '' }])
            }
          >
            <Plus className="size-4" aria-hidden /> Add class
          </Button>
          <Button onClick={() => void save()} disabled={pending}>
            {pending ? 'Saving…' : data.status === 'VERIFIED' ? 'Send fees for review' : 'Save fees'}
          </Button>
        </div>
        <p className="mt-2 text-sm text-muted">Rows without a tuition amount are skipped.</p>
        <div className="mt-3">
          <Toast>{done}</Toast>
        </div>
      </Panel>
    </>
  );
}
