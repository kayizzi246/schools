'use client';

import { useEffect, useState } from 'react';
import { feesSchema, type SchoolLevel } from '@edu/shared';
import { Loading, PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Dropdown } from '@/components/dashboard/dropdown';
import { api } from '@/lib/api';
import { actingId } from '@/lib/acting';
import { NeedsListing } from './pages';
import { FeeLines, feesOf, fillClasses, linesOf, type FeeLine } from './fee-lines';
import { useListing } from './use-listing';

const thisYear = new Date().getFullYear();

/** Fees per class and per term. On a verified school the new fees wait for review; parents see the old ones until then. */
export function SchoolFees({ onSaved }: { /** In a pop-up: it closes. */ onSaved?: () => void }) {
  const { data, error, loading, reload } = useListing('school');
  const [year, setYear] = useState(thisYear);
  const [rows, setRows] = useState<FeeLine[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const { pending, error: saveError, run, setError } = useSubmit();

  useEffect(() => {
    if (!data) return;
    const src = data.pendingFees ?? (data.feesYear ? { year: data.feesYear, fees: data.fees } : null);
    if (src) {
      setYear(src.year);
      setRows(linesOf(src.fees));
    } else setRows(fillClasses([], (data.profile.levels as SchoolLevel[] | undefined) ?? []));
  }, [data]);

  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind="school" error={error} retry={reload} />;

  const boardingType = String(data.profile.boardingType);
  const save = async () => {
    setDone(null);
    const check = feesSchema.safeParse({ year, fees: feesOf(rows) });
    if (!check.success) {
      const at = check.error.issues[0]?.path ?? [];
      setError(
        at.length < 2
          ? 'Add at least one class with its fees.'
          : at[2] === 'classLabel'
            ? 'Choose the class for every amount.'
            : 'Check the amounts: whole shillings, at most 20,000,000.',
      );
      return;
    }
    const r = await run(() =>
      api<{ applied: boolean; pending: boolean }>('/manage/school/fees', { method: 'PUT', json: check.data }),
    );
    if (r) {
      setDone(
        r.pending
          ? 'Sent for review. Parents keep seeing your current fees until our team approves the new ones.'
          : 'Fees saved.',
      );
      if (onSaved && !r.pending) return onSaved();
      await reload();
    }
  };

  return (
    <>
      <PageHeader title="School fees" intro="Each class and its fees for one term." />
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
        <FeeLines
          lines={rows}
          onChange={setRows}
          levels={(data.profile.levels as SchoolLevel[] | undefined) ?? []}
          boardingType={boardingType}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={() => void save()} disabled={pending}>
            {pending
              ? 'Saving…'
              : data.status === 'VERIFIED' && !actingId()
                ? 'Send fees for review'
                : 'Save fees'}
          </Button>
          <p className="text-sm text-muted">Classes without fees are left out.</p>
        </div>
        <div className="mt-3">
          <Toast>{done}</Toast>
        </div>
      </Panel>
    </>
  );
}
