'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Pencil, Plus, Upload } from 'lucide-react';
import {
  COURSE_CLASS_OPTIONS,
  INTAKES,
  STUDY_FORMATS,
  STUDY_PROGRAMMES,
  classOfAward,
  durationOf,
  fieldOfCategory,
  instituteLabel,
  instituteOptions,
  label,
  monthsOf,
  programmeSchema,
  type CourseAward,
  type CourseCategory,
  type CourseDuration,
} from '@edu/shared';
import { CheckGroup, SelectField, TextField } from '@/components/dashboard/fields';
import {
  ConfirmButton,
  Empty,
  Loading,
  PageHeader,
  Panel,
  TableBox,
  Td,
  Th,
  Toast,
} from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { duration, labels, ugx } from '@/lib/format';
import { NeedsListing } from './pages';
import { base, type Programme } from './types';
import { useListing } from './use-listing';

const opts = (v: readonly string[]) => v.map((x) => ({ value: x, label: label(x) }));
type Draft = Omit<
  Programme,
  'id' | 'slug' | 'status' | 'hasPendingEdit' | 'durationMonths' | 'tuitionPerSemesterUGX'
> & { durationMonths: string | number; tuitionPerSemesterUGX: string | number };
const blank: Draft = {
  name: '',
  code: '',
  facultyName: '',
  facultyField: '',
  category: '',
  award: '',
  duration: '',
  keySubjects: '',
  remarks: '',
  awardLevel: 'DEGREE',
  durationMonths: '',
  studyModes: ['DAY'],
  intakes: ['AUG'],
  tuitionPerSemesterUGX: '',
  entryRequirements: '',
  description: '',
  careers: '',
};

export function ProgrammesManager() {
  const { data, error, loading, reload } = useListing('institution');
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind="institution" error={error} retry={reload} />;

  const list = data.programmes.filter((p) => !filter || p.name.toLowerCase().includes(filter.toLowerCase()));
  const archive = async (p: Programme) => {
    await api(`/manage/institution/programmes/${p.id}`, { method: 'DELETE' });
    setDone(`${p.name} removed.`);
    await reload();
  };

  return (
    <>
      <PageHeader
        title="Programmes"
        intro={
          data.status === 'VERIFIED'
            ? 'We check changes before they show.'
            : 'They go live with your institution.'
        }
        actions={
          <>
            <Link
              href={`${base('institution')}/programmes/import`}
              className={buttonVariants({ variant: 'outline' })}
            >
              <Upload className="size-4" aria-hidden /> Import from Excel
            </Link>
            <Button onClick={() => setEditing({ id: null, draft: blank })}>
              <Plus className="size-4" aria-hidden /> Add programme
            </Button>
          </>
        }
      />
      <div className="space-y-4">
        <Toast>{done}</Toast>
        {editing && (
          <ProgrammeForm
            key={editing.id ?? 'new'}
            id={editing.id}
            initial={editing.draft}
            faculties={data.faculties.map((f) => f.name)}
            onCancel={() => setEditing(null)}
            onSaved={async (m) => {
              setEditing(null);
              setDone(m);
              await reload();
            }}
          />
        )}
        <Panel title={`All programmes (${data.programmes.length})`}>
          <label htmlFor="prog-filter" className="sr-only">
            Filter programmes
          </label>
          <input
            id="prog-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by name"
            className="mb-3 min-h-10 w-full max-w-sm rounded-[9px] border border-line px-3"
          />
          {list.length === 0 ? (
            <Empty>No programmes yet. Add them one by one or import a spreadsheet.</Empty>
          ) : (
            <TableBox minWidth={820}>
              <thead>
                <tr>
                  <Th>Programme</Th>
                  <Th>Award</Th>
                  <Th>Duration</Th>
                  <Th>Modes · intakes</Th>
                  <Th>Per semester</Th>
                  <Th>Status</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id}>
                    <Td>
                      <p className="font-semibold">{p.name}</p>
                      {p.facultyName && <p className="text-xs text-muted">{p.facultyName}</p>}
                    </Td>
                    <Td>{p.award ? instituteLabel('award', p.award) : label(p.awardLevel)}</Td>
                    <Td className="whitespace-nowrap">{duration(p.durationMonths, p.duration)}</Td>
                    <Td>
                      {labels(p.studyModes)}
                      <br />
                      <span className="text-xs text-muted">{labels(p.intakes)}</span>
                    </Td>
                    <Td className="whitespace-nowrap">{ugx(p.tuitionPerSemesterUGX)}</Td>
                    <Td>
                      <Badge status={p.status}>{p.status === 'PUBLISHED' ? 'Live' : label(p.status)}</Badge>
                      {p.hasPendingEdit && p.status === 'PUBLISHED' && (
                        <Badge tone="blue" className="mt-1">
                          Edit in review
                        </Badge>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <span className="inline-flex gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setEditing({
                              id: p.id,
                              draft: {
                                ...blank,
                                ...p,
                                code: p.code ?? '',
                                facultyName: p.facultyName ?? '',
                                facultyField: p.facultyField ?? '',
                                category: p.category ?? '',
                                award: p.award ?? '',
                                duration: p.duration ?? durationOf(p.durationMonths) ?? '',
                                keySubjects: p.keySubjects ?? '',
                                remarks: p.remarks ?? '',
                                entryRequirements: p.entryRequirements ?? '',
                                description: p.description ?? '',
                                careers: p.careers ?? '',
                              },
                            })
                          }
                        >
                          <Pencil className="size-4" aria-hidden /> Edit
                        </Button>
                        <ConfirmButton variant="danger" confirmLabel="Remove" onConfirm={() => archive(p)}>
                          Remove
                        </ConfirmButton>
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableBox>
          )}
        </Panel>
      </div>
    </>
  );
}

function ProgrammeForm({
  id,
  initial,
  faculties,
  onCancel,
  onSaved,
}: {
  id: string | null;
  initial: Draft;
  faculties: string[];
  onCancel: () => void;
  onSaved: (msg: string) => void;
}) {
  const [f, setF] = useState<Draft>(initial);
  const { pending, error, fieldErrors, run, setError } = useSubmit();
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set =
    <K extends keyof Draft>(k: K) =>
    (v: Draft[K]) =>
      setF((p) => ({ ...p, [k]: v }));
  const e = { ...fieldErrors, ...errs };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const payload = {
      ...f,
      durationMonths: String(f.durationMonths),
      tuitionPerSemesterUGX: String(f.tuitionPerSemesterUGX).replace(/[,\s]/g, ''),
      facultyField: f.facultyField || null,
    };
    const check = programmeSchema.safeParse(payload);
    if (!check.success) {
      setErrs(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      setError('Please check the highlighted fields.');
      return;
    }
    setErrs({});
    const r = await run(() =>
      api<{ status?: string; pending?: boolean }>(
        id ? `/manage/institution/programmes/${id}` : '/manage/institution/programmes',
        { method: id ? 'PUT' : 'POST', json: check.data },
      ),
    );
    if (r)
      onSaved(
        r.pending || r.status === 'PENDING' ? `“${f.name}” was sent for review.` : `“${f.name}” saved.`,
      );
  };

  return (
    <Panel title={id ? 'Edit programme' : 'New programme'}>
      <form onSubmit={save} className="space-y-3" noValidate>
        <FormAlert>{error}</FormAlert>
        <div className="grid gap-3 md:grid-cols-3">
          <TextField
            label="Programme name"
            value={f.name}
            onChange={set('name')}
            error={e.name}
            className="md:col-span-2"
            placeholder="e.g. Bachelor of Nursing Science"
          />
          <TextField label="Code (optional)" value={f.code} onChange={set('code')} error={e.code} />
          <SelectField
            label="Category"
            value={f.category ?? ''}
            onChange={(v) =>
              setF((p) => ({
                ...p,
                category: v,
                facultyField: v ? fieldOfCategory(v as CourseCategory) : p.facultyField,
              }))
            }
            placeholder="Choose…"
            options={instituteOptions('course')}
            error={e.category}
          />
          <SelectField
            label="Award"
            value={f.award ?? ''}
            onChange={(v) =>
              setF((p) => ({
                ...p,
                award: v,
                awardLevel: v ? classOfAward(v as CourseAward) : p.awardLevel,
              }))
            }
            placeholder="Choose…"
            options={instituteOptions('award')}
            error={e.award}
          />
          <SelectField
            label="Class"
            value={f.awardLevel}
            onChange={set('awardLevel')}
            options={COURSE_CLASS_OPTIONS}
            error={e.awardLevel}
          />
          <SelectField
            label="Duration"
            value={f.duration ?? ''}
            onChange={(v) =>
              setF((p) => ({
                ...p,
                duration: v,
                durationMonths: v ? monthsOf(v as CourseDuration) : p.durationMonths,
              }))
            }
            placeholder={f.durationMonths ? duration(Number(f.durationMonths)) : 'Choose…'}
            options={instituteOptions('duration')}
            error={e.duration ?? (e.durationMonths && 'Choose the duration')}
          />
          <TextField
            label="Tuition per semester (UGX)"
            inputMode="numeric"
            value={f.tuitionPerSemesterUGX}
            onChange={set('tuitionPerSemesterUGX')}
            error={e.tuitionPerSemesterUGX}
          />
          <TextField
            label="Faculty / school"
            value={f.facultyName}
            onChange={set('facultyName')}
            list="faculty-names"
            placeholder="e.g. School of Health Sciences"
          />
          <datalist id="faculty-names">
            {faculties.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <TextField
            label="Key subjects"
            value={f.keySubjects}
            onChange={set('keySubjects')}
            error={e.keySubjects}
            placeholder="e.g. Biology, Chemistry"
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <CheckGroup
            legend="Study programmes"
            options={STUDY_PROGRAMMES}
            value={f.studyModes}
            onChange={set('studyModes')}
            error={e.studyModes}
          />
          <CheckGroup
            legend="Study format"
            options={STUDY_FORMATS}
            value={f.studyModes}
            onChange={set('studyModes')}
            columns={3}
          />
          <CheckGroup
            legend="Intakes"
            options={opts(INTAKES)}
            value={f.intakes}
            onChange={set('intakes')}
            error={e.intakes}
            columns={3}
          />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <TextField
            label="Entry requirements"
            multiline
            rows={3}
            value={f.entryRequirements}
            onChange={set('entryRequirements')}
            error={e.entryRequirements}
            placeholder="e.g. UACE with 2 principal passes in Biology and Chemistry"
          />
          <TextField
            label="Employment prospects"
            multiline
            rows={3}
            value={f.careers}
            onChange={set('careers')}
            error={e.careers}
          />
          <TextField
            label="Description"
            multiline
            rows={4}
            value={f.description}
            onChange={set('description')}
            error={e.description}
          />
          <TextField
            label="Remarks"
            multiline
            rows={4}
            value={f.remarks}
            onChange={set('remarks')}
            error={e.remarks}
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : id ? 'Save changes' : 'Add programme'}
          </Button>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}
