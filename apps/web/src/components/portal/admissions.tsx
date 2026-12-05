'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { admissionsSchema } from '@edu/shared';
import { TextField, num } from '@/components/dashboard/fields';
import { Empty, Loading, PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { NeedsListing } from './pages';
import type { Admission } from './types';
import { useListing } from './use-listing';

const year = new Date().getFullYear();

export function SchoolAdmissions() {
  const { data, error, loading, reload } = useListing('school');
  const [items, setItems] = useState<Admission[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const { pending, error: saveError, fieldErrors, run, setError } = useSubmit();
  const [errs, setErrs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data) setItems(data.admissions);
  }, [data]);

  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind="school" error={error} retry={reload} />;

  const update = (i: number, patch: Partial<Admission>) =>
    setItems(items.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const save = async () => {
    setDone(null);
    const payload = {
      items: items.map((a) => ({
        ...a,
        placesLeft: typeof a.placesLeft === 'string' ? num(a.placesLeft) : a.placesLeft,
        interviewDate: a.interviewDate || null,
        reportingDate: a.reportingDate || null,
      })),
    };
    const check = admissionsSchema.safeParse(payload);
    if (!check.success) {
      setErrs(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      setError('Please check the highlighted fields.');
      return;
    }
    setErrs({});
    const ok = await run(() => api('/manage/school/admissions', { method: 'PUT', json: check.data }));
    if (ok) {
      setDone('Admissions saved and live now.');
      await reload();
    }
  };
  const e = { ...fieldErrors, ...errs };

  return (
    <>
      <PageHeader
        title="Admissions"
        intro="Tell parents which classes have places, what to bring and when to come."
      />
      <Panel>
        <FormAlert>{saveError}</FormAlert>
        {items.length === 0 && <Empty>No admissions information yet.</Empty>}
        <div className="space-y-4">
          {items.map((a, i) => (
            <fieldset key={i} className="grid gap-3 rounded-[14px] border border-line p-4 md:grid-cols-4">
              <legend className="px-1 text-sm font-semibold">{a.classLabel || `Class ${i + 1}`}</legend>
              <TextField
                label="Class"
                value={a.classLabel}
                onChange={(v) => update(i, { classLabel: v })}
                error={e[`items.${i}.classLabel`]}
              />
              <TextField
                label="Year"
                inputMode="numeric"
                value={a.year}
                onChange={(v) => update(i, { year: Number(v) || year })}
                error={e[`items.${i}.year`]}
              />
              <TextField
                label="Places left"
                inputMode="numeric"
                value={a.placesLeft}
                onChange={(v) => update(i, { placesLeft: v })}
                error={e[`items.${i}.placesLeft`]}
              />
              <div className="flex items-end">
                <Button variant="outline" onClick={() => setItems(items.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" aria-hidden /> Remove
                </Button>
              </div>
              <TextField
                label="Interview date"
                type="date"
                value={a.interviewDate}
                onChange={(v) => update(i, { interviewDate: v })}
                error={e[`items.${i}.interviewDate`]}
              />
              <TextField
                label="Reporting date"
                type="date"
                value={a.reportingDate}
                onChange={(v) => update(i, { reportingDate: v })}
                error={e[`items.${i}.reportingDate`]}
              />
              <TextField
                label="Requirements"
                multiline
                rows={2}
                value={a.requirements}
                onChange={(v) => update(i, { requirements: v })}
                className="md:col-span-2"
                placeholder="e.g. Birth certificate, last report card, 2 passport photos"
              />
            </fieldset>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() =>
              setItems([
                ...items,
                {
                  classLabel: '',
                  requirements: '',
                  interviewDate: null,
                  reportingDate: null,
                  placesLeft: '',
                  year,
                },
              ])
            }
          >
            <Plus className="size-4" aria-hidden /> Add class
          </Button>
          <Button onClick={() => void save()} disabled={pending}>
            {pending ? 'Saving…' : 'Save admissions'}
          </Button>
        </div>
        <div className="mt-3">
          <Toast>{done}</Toast>
        </div>
      </Panel>
    </>
  );
}
