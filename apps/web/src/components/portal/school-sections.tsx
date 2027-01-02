'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2, UserRound } from 'lucide-react';
import {
  EXAM_KINDS,
  UPLOAD_KINDS,
  activitiesSchema,
  label,
  personnelSchema,
  resultsSchema,
} from '@edu/shared';
import { SelectField, TextField, num } from '@/components/dashboard/fields';
import { Empty, Loading, PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';
import { MB, uploadFile } from '@/lib/upload';
import { NeedsListing } from './pages';
import type { Activity, ExamResult, Person } from './types';
import { PlanGate } from './plan-lock';
import { useListing } from './use-listing';

/** In the pop-up of a step on the home page: it closes when saved, and starts with a first line to fill in. */
type InPopup = { onSaved?: () => void };
type Errors = Record<string, string>;
const issues = (e: { issues: { path: PropertyKey[]; message: string }[] }): Errors =>
  Object.fromEntries(e.issues.map((i) => [i.path.join('.'), i.message]));
const year = new Date().getFullYear();

/** Shared save bar + messages for the list editors below. */
function useListEditor() {
  const [done, setDone] = useState<string | null>(null);
  const [errs, setErrs] = useState<Errors>({});
  const submit = useSubmit();
  return { done, setDone, errs, setErrs, ...submit };
}

// ───────────────────────── personnel ─────────────────────────

/** "School personnel": head teacher, deputy, director of studies … with a photo and a short caption. */
export function SchoolPersonnel({ onSaved }: InPopup) {
  const popup = Boolean(onSaved);
  const { data, error, loading, reload } = useListing('school');
  const [items, setItems] = useState<Person[]>([]);
  const ed = useListEditor();
  useEffect(() => {
    if (data)
      setItems(
        popup && !data.personnel.length
          ? [{ name: '', title: '', caption: null, photoKey: null, photoUrl: null }]
          : data.personnel,
      );
  }, [data, popup]);
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind="school" error={error} retry={reload} />;

  const update = (i: number, patch: Partial<Person>) =>
    setItems(items.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const save = async () => {
    ed.setDone(null);
    const check = personnelSchema.safeParse({
      items: items.map(({ name, title, caption, photoKey }) => ({ name, title, caption, photoKey })),
    });
    if (!check.success) {
      ed.setErrs(issues(check.error));
      ed.setError('Please check the highlighted fields.');
      return;
    }
    ed.setErrs({});
    const ok = await ed.run(() => api('/manage/school/personnel', { method: 'PUT', json: check.data }));
    if (ok) {
      if (onSaved) return onSaved();
      ed.setDone('Saved. The people are on your school page now.');
      await reload();
    }
  };
  const e = { ...ed.fieldErrors, ...ed.errs };

  return (
    <>
      <PageHeader title="School personnel" intro="Head teacher, deputy, matron…" />
      <Panel>
        <FormAlert>{ed.error}</FormAlert>
        {items.length === 0 && <Empty>No one added yet.</Empty>}
        <ul className="space-y-3">
          {items.map((p, i) => (
            <li key={i} className="grid gap-3 rounded-[12px] border border-line p-3 md:grid-cols-[120px_1fr]">
              <PersonPhoto
                person={p}
                onUploaded={(photoKey, photoUrl) => update(i, { photoKey, photoUrl })}
                onRemove={() => update(i, { photoKey: null, photoUrl: null })}
                onError={ed.setError}
              />
              <div className="grid gap-3 md:grid-cols-2">
                <TextField
                  label="Name"
                  value={p.name}
                  onChange={(v) => update(i, { name: v })}
                  error={e[`items.${i}.name`]}
                  required
                />
                <TextField
                  label="Role"
                  value={p.title}
                  onChange={(v) => update(i, { title: v })}
                  error={e[`items.${i}.title`]}
                  placeholder="e.g. Head teacher"
                  required
                />
                <TextField
                  label="Caption"
                  value={p.caption}
                  onChange={(v) => update(i, { caption: v })}
                  error={e[`items.${i}.caption`]}
                  className="md:col-span-2"
                  maxLength={200}
                  placeholder="e.g. 20 years teaching; leads our science department"
                />
                <div className="flex flex-wrap gap-2 md:col-span-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={i === 0}
                    onClick={() => setItems(swap(items, i, i - 1))}
                  >
                    Move up
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setItems(items.filter((_, j) => j !== i))}
                  >
                    <Trash2 className="size-4" aria-hidden /> Remove
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={items.length >= 30}
            onClick={() =>
              setItems([...items, { name: '', title: '', caption: null, photoKey: null, photoUrl: null }])
            }
          >
            <Plus className="size-4" aria-hidden /> Add a person
          </Button>
          <Button onClick={() => void save()} disabled={ed.pending}>
            {ed.pending ? 'Saving…' : 'Save personnel'}
          </Button>
        </div>
        <div className="mt-3">
          <Toast>{ed.done}</Toast>
        </div>
      </Panel>
    </>
  );
}

function swap<T>(xs: T[], a: number, b: number) {
  const out = [...xs];
  [out[a], out[b]] = [out[b]!, out[a]!];
  return out;
}

function PersonPhoto({
  person,
  onUploaded,
  onRemove,
  onError,
}: {
  person: Person;
  onUploaded: (key: string, url: string) => void;
  onRemove: () => void;
  onError: (m: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    const rule = UPLOAD_KINDS.person;
    if (!(rule.types as readonly string[]).includes(file.type) || file.size > rule.maxMB * MB) {
      onError(`Photos must be JPG, PNG or WebP and under ${rule.maxMB} MB.`);
      return;
    }
    try {
      setPct(0);
      const key = await uploadFile('/manage/school/uploads', 'person', file, setPct);
      onUploaded(key, URL.createObjectURL(file));
    } catch (e) {
      onError(e instanceof ApiError || e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setPct(null);
    }
  };
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="grid size-24 place-items-center overflow-hidden rounded-full border border-line bg-page">
        {person.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- storage URL or a local preview
          <img src={person.photoUrl} alt="" className="size-full object-cover" />
        ) : (
          <UserRound className="size-10 text-muted" aria-hidden />
        )}
      </div>
      <input
        ref={input}
        aria-label="Choose a photo"
        type="file"
        accept={UPLOAD_KINDS.person.types.join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      <Button variant="outline" size="sm" onClick={() => input.current?.click()} disabled={pct !== null}>
        <ImagePlus className="size-4" aria-hidden />
        {pct !== null ? `${pct}%` : person.photoUrl ? 'Change' : 'Add photo'}
      </Button>
      {person.photoUrl && pct === null && (
        <button
          type="button"
          onClick={onRemove}
          className="min-h-9 text-xs font-semibold text-muted underline"
        >
          Remove photo
        </button>
      )}
    </div>
  );
}

// ───────────────────────── co-curricular activities & games ─────────────────────────

/** Activities with a fee per term (empty = free), and games (always free). */
export function SchoolActivities({ onSaved }: InPopup) {
  const popup = Boolean(onSaved);
  const { data, error, loading, reload } = useListing('school');
  const [items, setItems] = useState<Activity[]>([]);
  const ed = useListEditor();
  useEffect(() => {
    if (data)
      setItems(
        popup && !data.activities.length ? [{ kind: 'ACTIVITY', name: '', feeUGX: '' }] : data.activities,
      );
  }, [data, popup]);
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind="school" error={error} retry={reload} />;

  const update = (i: number, patch: Partial<Activity>) =>
    setItems(items.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const save = async () => {
    ed.setDone(null);
    const check = activitiesSchema.safeParse({
      items: items.map((a) => ({ ...a, feeUGX: typeof a.feeUGX === 'string' ? num(a.feeUGX) : a.feeUGX })),
    });
    if (!check.success) {
      ed.setErrs(issues(check.error));
      ed.setError('Please check the highlighted fields.');
      return;
    }
    ed.setErrs({});
    const ok = await ed.run(() => api('/manage/school/activities', { method: 'PUT', json: check.data }));
    if (ok) {
      if (onSaved) return onSaved();
      ed.setDone('Saved. Activities and games are on your school page now.');
      await reload();
    }
  };
  const e = { ...ed.fieldErrors, ...ed.errs };
  const rows = (kind: Activity['kind']) => items.map((a, i) => ({ a, i })).filter((x) => x.a.kind === kind);

  return (
    <>
      <PageHeader title="Co-curricular activities" intro="Leave the fee empty if it is free." />
      <FormAlert>{ed.error}</FormAlert>
      <div className="space-y-4">
        <Panel title="Activities">
          {rows('ACTIVITY').length === 0 && <Empty>None yet, e.g. piano, chess.</Empty>}
          <ul className="space-y-3">
            {rows('ACTIVITY').map(({ a, i }) => (
              <li key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_220px_auto]">
                <TextField
                  label="Activity"
                  value={a.name}
                  onChange={(v) => update(i, { name: v })}
                  error={e[`items.${i}.name`]}
                  placeholder="e.g. Piano lessons"
                />
                <TextField
                  label="Fee per term (UGX)"
                  inputMode="numeric"
                  value={a.feeUGX}
                  onChange={(v) => update(i, { feeUGX: v })}
                  error={e[`items.${i}.feeUGX`]}
                  placeholder="Empty = free"
                />
                <Button variant="outline" onClick={() => setItems(items.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" aria-hidden /> <span className="sm:sr-only">Remove</span>
                </Button>
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => setItems([...items, { kind: 'ACTIVITY', name: '', feeUGX: '' }])}
          >
            <Plus className="size-4" aria-hidden /> Add activity
          </Button>
        </Panel>
        <Panel title="Games">
          {rows('GAME').length === 0 && <Empty>None yet, e.g. football, netball.</Empty>}
          <ul className="grid gap-3 sm:grid-cols-2">
            {rows('GAME').map(({ a, i }) => (
              <li key={i} className="flex items-end gap-2">
                <TextField
                  label="Game"
                  value={a.name}
                  onChange={(v) => update(i, { name: v })}
                  error={e[`items.${i}.name`]}
                  className="flex-1"
                  placeholder="e.g. Football"
                />
                <Button
                  variant="outline"
                  aria-label={`Remove ${a.name || 'game'}`}
                  onClick={() => setItems(items.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => setItems([...items, { kind: 'GAME', name: '', feeUGX: null }])}
          >
            <Plus className="size-4" aria-hidden /> Add game
          </Button>
        </Panel>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void save()} disabled={ed.pending}>
            {ed.pending ? 'Saving…' : 'Save activities and games'}
          </Button>
          <Toast>{ed.done}</Toast>
        </div>
      </div>
    </>
  );
}

// ───────────────────────── UNEB performance ─────────────────────────

const blankResult = (taught: unknown): ExamResult => {
  const levels = (taught as string[] | undefined) ?? [];
  const exam = levels.includes('A_LEVEL') ? 'UACE' : levels.includes('O_LEVEL') ? 'UCE' : 'PLE';
  return { exam, year: year - 1, candidates: '', firstGrades: '' };
};

/** UNEB results per exam and year: candidates and first grades. Live straight away (no review). */
export function SchoolResults({ onSaved }: InPopup) {
  const popup = Boolean(onSaved);
  const { data, error, loading, reload } = useListing('school');
  const [items, setItems] = useState<ExamResult[]>([]);
  const ed = useListEditor();
  useEffect(() => {
    if (data) setItems(popup && !data.results.length ? [blankResult(data.profile.levels)] : data.results);
  }, [data, popup]);
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind="school" error={error} retry={reload} />;

  const update = (i: number, patch: Partial<ExamResult>) =>
    setItems(items.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const save = async () => {
    ed.setDone(null);
    const check = resultsSchema.safeParse({
      items: items.map((r) => ({
        ...r,
        candidates: typeof r.candidates === 'string' ? num(r.candidates) : r.candidates,
      })),
    });
    if (!check.success) {
      ed.setErrs(issues(check.error));
      ed.setError(
        check.error.issues.find((x) => x.path.length === 1)?.message ??
          'Please check the highlighted fields.',
      );
      return;
    }
    ed.setErrs({});
    const ok = await ed.run(() => api('/manage/school/results', { method: 'PUT', json: check.data }));
    if (ok) {
      if (onSaved) return onSaved();
      ed.setDone('Saved. Results are on your school page now.');
      await reload();
    }
  };
  const e = { ...ed.fieldErrors, ...ed.errs };

  return (
    <>
      <PageHeader title="UNEB performance" intro="Parents see the two latest years." />
      <PlanGate
        plan={data?.editPlan ?? 'FEATURED'}
        feature="results"
        title="Show your UNEB results"
        text="The two latest years for each exam."
      >
        <Panel>
          <FormAlert>{ed.error}</FormAlert>
          {items.length === 0 && <Empty>No results yet.</Empty>}
          <ul className="space-y-3">
            {items.map((r, i) => (
              <li
                key={i}
                className="grid items-end gap-3 rounded-[12px] border border-line p-3 sm:grid-cols-[1.2fr_1fr_1fr_1fr_auto]"
              >
                <SelectField
                  label="Exam"
                  value={r.exam}
                  onChange={(v) => update(i, { exam: v as ExamResult['exam'] })}
                  options={EXAM_KINDS.map((x) => ({ value: x, label: label(x) }))}
                />
                <TextField
                  label="Year"
                  inputMode="numeric"
                  value={r.year}
                  onChange={(v) => update(i, { year: v })}
                  error={e[`items.${i}.year`]}
                />
                <TextField
                  label="Candidates"
                  inputMode="numeric"
                  value={r.candidates}
                  onChange={(v) => update(i, { candidates: v })}
                  error={e[`items.${i}.candidates`]}
                />
                <TextField
                  label="First grades"
                  inputMode="numeric"
                  value={r.firstGrades}
                  onChange={(v) => update(i, { firstGrades: v })}
                  error={e[`items.${i}.firstGrades`]}
                />
                <Button variant="outline" onClick={() => setItems(items.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" aria-hidden /> <span className="sm:sr-only">Remove</span>
                </Button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setItems([...items, blankResult(data.profile.levels)])}>
              <Plus className="size-4" aria-hidden /> Add a year
            </Button>
            <Button onClick={() => void save()} disabled={ed.pending}>
              {ed.pending ? 'Saving…' : 'Save results'}
            </Button>
          </div>
          <div className="mt-3">
            <Toast>{ed.done}</Toast>
          </div>
        </Panel>
      </PlanGate>
    </>
  );
}
