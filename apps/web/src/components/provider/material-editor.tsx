'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, ExternalLink, FileUp, ImageUp } from 'lucide-react';
import { MATERIAL_LEVELS, MATERIAL_TYPES, UPLOAD_KINDS, label, materialSchema } from '@edu/shared';
import { SelectField, TextField } from '@/components/dashboard/fields';
import { ConfirmButton, Loading, LoadError, PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';
import { ugx } from '@/lib/format';
import { MB, uploadFile } from '@/lib/upload';
import { useApi } from '@/lib/use-api';
import { STATUS_LABEL, type MyMaterial } from './types';

type Draft = {
  title: string;
  type: string;
  level: string;
  classLabel: string;
  subjectSlug: string;
  curriculum: string;
  year: string;
  description: string;
  priceUGX: string;
  pages: string;
};
const blank: Draft = {
  title: '',
  type: 'NOTES',
  level: 'O_LEVEL',
  classLabel: '',
  subjectSlug: '',
  curriculum: 'UNEB',
  year: '',
  description: '',
  priceUGX: '0',
  pages: '',
};
const toDraft = (m: MyMaterial): Draft => ({
  title: m.title,
  type: m.type,
  level: m.level,
  classLabel: m.classLabel ?? '',
  subjectSlug: m.subjectSlug,
  curriculum: m.curriculum,
  year: m.year?.toString() ?? '',
  description: m.description ?? '',
  priceUGX: String(m.priceUGX),
  pages: m.pages?.toString() ?? '',
});
const opts = (v: readonly string[]) => v.map((x) => ({ value: x, label: label(x) }));
const back = (
  <Link
    href="/dashboard/provider/materials"
    className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-navy"
  >
    <ArrowLeft className="size-4" aria-hidden /> My materials
  </Link>
);

export function NewMaterialPage() {
  const router = useRouter();
  return (
    <>
      {back}
      <PageHeader
        title="Upload a material"
        intro="Step 1: describe it. Step 2: upload the file. Step 3: send it for review — we check every material before learners see it."
      />
      <MaterialForm
        initial={blank}
        onSaved={(id) => router.push(`/dashboard/provider/materials/${id}?created=1`)}
      />
    </>
  );
}

export function EditMaterialPage({ id }: { id: string }) {
  const { data: m, error, loading, reload } = useApi<MyMaterial | null>(`/provider/materials/${id}`);
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  if (loading && !m) return <Loading />;
  if (error || !m) return <LoadError error={error} retry={reload} />;

  const submit = async () => {
    setProblem(null);
    try {
      await api(`/provider/materials/${id}/submit`, { method: 'POST' });
      setNote('Sent for review. We usually check materials within 2 working days.');
      await reload();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : 'Could not submit');
    }
  };
  const remove = async () => {
    await api(`/provider/materials/${id}`, { method: 'DELETE' });
    router.push('/dashboard/provider/materials');
  };

  return (
    <>
      {back}
      <PageHeader
        title={m.title}
        intro={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge status={m.status}>{STATUS_LABEL[m.status]}</Badge>
            {m.hasPendingEdit && <Badge tone="blue">Edit in review</Badge>}
            {m.priceUGX ? ugx(m.priceUGX) : 'Free'} ·{' '}
            {m.priceUGX ? `${m.salesCount} sold` : `${m.downloadCount} downloads`}
          </span>
        }
        actions={
          m.status === 'PUBLISHED' ? (
            <Link
              href={`/materials/${m.slug}`}
              className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy underline"
              target="_blank"
            >
              View public page <ExternalLink className="size-4" aria-hidden />
            </Link>
          ) : undefined
        }
      />
      <div className="space-y-5">
        {m.status === 'REJECTED' && m.rejectionReason && (
          <p className="rounded-[9px] bg-bad-bg p-3 text-sm text-bad">
            <strong>Not approved:</strong> {m.rejectionReason} — fix it below and send it again.
          </p>
        )}
        {m.status === 'PUBLISHED' && (
          <p className="rounded-[9px] bg-info-bg p-3 text-sm text-info">
            This material is live. Changes you save are checked by our team first; learners keep seeing the
            current version until then.
          </p>
        )}
        <Toast>{note}</Toast>
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <MaterialForm
            id={id}
            key={m.updatedAt}
            initial={toDraft(m)}
            onSaved={async (_id, pending) => {
              setNote(pending ? 'Your changes were sent for review.' : 'Saved.');
              await reload();
            }}
          />
          <div className="space-y-5">
            <FilePanel
              m={m}
              onDone={async (msg) => {
                setNote(msg);
                await reload();
              }}
            />
            {(m.status === 'DRAFT' || m.status === 'REJECTED') && (
              <Panel title="Ready?">
                <FormAlert>{problem}</FormAlert>
                <p className="mb-3 text-sm text-muted">
                  {m.hasFile
                    ? 'Send it to our team. You get an SMS when it is live.'
                    : 'Upload the file first.'}
                </p>
                <Button className="w-full" disabled={!m.hasFile} onClick={() => void submit()}>
                  Send for review
                </Button>
              </Panel>
            )}
            <Panel title="Remove">
              <p className="mb-3 text-sm text-muted">
                Removes it from search. Learners who already bought it keep access.
              </p>
              <ConfirmButton variant="danger" confirmLabel="Yes, remove it" onConfirm={remove}>
                Remove material
              </ConfirmButton>
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}

function FilePanel({ m, onDone }: { m: MyMaterial; onDone: (msg: string) => void | Promise<void> }) {
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const send = async (kind: 'materialFile' | 'cover', file: File) => {
    setErr(null);
    const rule = UPLOAD_KINDS[kind];
    if (!(rule.types as readonly string[]).includes(file.type))
      return setErr(`Allowed: ${kind === 'cover' ? 'JPG, PNG or WebP image' : 'PDF or MP4 video'}.`);
    if (file.size > rule.maxMB * MB) return setErr(`The file must be under ${rule.maxMB} MB.`);
    try {
      setPct(0);
      const key = await uploadFile(`/provider/materials/${m.id}/uploads`, kind, file, setPct);
      const r = await api<{ pending: boolean }>(`/provider/materials/${m.id}/attach`, {
        method: 'POST',
        json: { kind, key },
      });
      await onDone(
        r.pending
          ? 'New file uploaded and sent for review.'
          : kind === 'cover'
            ? 'Cover image updated.'
            : 'File uploaded. We are making the free preview (first 3 pages).',
      );
    } catch (e) {
      setErr(e instanceof ApiError || e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setPct(null);
    }
  };

  const picker = (kind: 'materialFile' | 'cover', text: string, Icon: typeof FileUp, accept: string) => (
    <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[9px] border border-navy px-4 font-semibold text-navy hover:bg-page focus-within:ring-2 focus-within:ring-orange">
      <Icon className="size-4" aria-hidden /> {text}
      <input
        type="file"
        accept={accept}
        className="sr-only"
        disabled={pct !== null}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void send(kind, f);
        }}
      />
    </label>
  );

  return (
    <Panel title="File & cover">
      <div className="space-y-3">
        <p className="text-sm">
          {m.hasFile ? (
            <>
              <strong>File:</strong> {m.fileMime === 'video/mp4' ? 'Video' : 'PDF'}
              {m.fileSize ? `, ${(m.fileSize / MB).toFixed(1)} MB` : ''}
              {m.pages ? `, ${m.pages} pages` : ''}
            </>
          ) : (
            'No file yet. PDF (notes, papers, books) or MP4 video, up to 500 MB.'
          )}
        </p>
        {picker(
          'materialFile',
          m.hasFile ? 'Replace file' : 'Upload file',
          FileUp,
          '.pdf,application/pdf,video/mp4',
        )}
        {m.previewUrl && (
          <a
            href={m.previewUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-navy underline"
          >
            See the free preview learners get <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
        <div className="flex items-center gap-3 border-t border-line pt-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs already sized by the image worker / short-lived signed URLs */}
          {m.coverUrl ? (
            <img src={m.coverUrl} alt="" className="h-20 w-16 rounded-md border border-line object-cover" />
          ) : (
            <div className="grid h-20 w-16 place-items-center rounded-md bg-page text-xs text-muted">
              No cover
            </div>
          )}
          <div className="flex-1">
            {picker(
              'cover',
              m.coverUrl ? 'Change cover' : 'Add cover',
              ImageUp,
              'image/jpeg,image/png,image/webp',
            )}
          </div>
        </div>
        {pct !== null && (
          <div
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Upload progress"
            className="h-2.5 overflow-hidden rounded-full bg-page"
          >
            <div className="h-full bg-orange transition-all" style={{ width: `${pct}%` }} />
          </div>
        )}
        <FormAlert>{err}</FormAlert>
      </div>
    </Panel>
  );
}

function MaterialForm({
  id,
  initial,
  onSaved,
}: {
  id?: string;
  initial: Draft;
  onSaved: (id: string, pending: boolean) => void | Promise<void>;
}) {
  const lists = useApi<{ subjects: { slug: string; name: string }[] }>('/lists');
  const [f, setF] = useState<Draft>(initial);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const { pending, error, fieldErrors, run, setError } = useSubmit();
  const set = (k: keyof Draft) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const e = { ...fieldErrors, ...errs };
  const price = Number(f.priceUGX.replace(/[,\s]/g, '')) || 0;

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const check = materialSchema.safeParse({
      ...f,
      priceUGX: f.priceUGX.replace(/[,\s]/g, ''),
      year: f.year || null,
      pages: f.pages || null,
      classLabel: f.classLabel || null,
    });
    if (!check.success) {
      setErrs(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      return setError('Please check the highlighted fields.');
    }
    setErrs({});
    const r = await run(() =>
      api<{ id?: string; pending?: boolean }>(id ? `/provider/materials/${id}` : '/provider/materials', {
        method: id ? 'PUT' : 'POST',
        json: check.data,
      }),
    );
    if (r) await onSaved(r.id ?? id ?? '', Boolean(r.pending));
  };

  return (
    <Panel title="Details">
      <form onSubmit={save} className="grid gap-4 md:grid-cols-2" noValidate>
        <div className="md:col-span-2">
          <FormAlert>{error}</FormAlert>
        </div>
        <TextField
          label="Title"
          value={f.title}
          onChange={set('title')}
          error={e.title}
          className="md:col-span-2"
          placeholder="e.g. S.4 Biology revision notes — all topics"
        />
        <SelectField
          label="Type"
          value={f.type}
          onChange={set('type')}
          options={opts(MATERIAL_TYPES)}
          error={e.type}
        />
        <SelectField
          label="Level"
          value={f.level}
          onChange={set('level')}
          options={opts(MATERIAL_LEVELS)}
          error={e.level}
        />
        <SelectField
          label="Subject"
          value={f.subjectSlug}
          onChange={set('subjectSlug')}
          placeholder="Choose…"
          options={(lists.data?.subjects ?? []).map((s) => ({ value: s.slug, label: s.name }))}
          error={e.subjectSlug}
        />
        <TextField
          label="Class (optional)"
          value={f.classLabel}
          onChange={set('classLabel')}
          error={e.classLabel}
          placeholder="e.g. P.7, S.4, Year 1"
        />
        <SelectField
          label="Curriculum"
          value={f.curriculum}
          onChange={set('curriculum')}
          options={[
            { value: 'UNEB', label: 'UNEB' },
            { value: 'CAMBRIDGE', label: 'Cambridge' },
            { value: 'OTHER', label: 'Other' },
          ]}
          error={e.curriculum}
        />
        <TextField
          label="Year (past papers)"
          inputMode="numeric"
          value={f.year}
          onChange={set('year')}
          error={e.year}
        />
        <TextField
          label="Price (UGX)"
          inputMode="numeric"
          value={f.priceUGX}
          onChange={set('priceUGX')}
          error={e.priceUGX}
          hint={
            price === 0
              ? 'Free — learners download it after signing in.'
              : 'Minimum UGX 500. You receive the price less commission and the payment fee.'
          }
        />
        <TextField
          label="Pages (optional)"
          inputMode="numeric"
          value={f.pages}
          onChange={set('pages')}
          error={e.pages}
          hint="Filled in automatically for PDFs"
        />
        <TextField
          label="What is inside"
          multiline
          rows={5}
          value={f.description}
          onChange={set('description')}
          error={e.description}
          className="md:col-span-2"
          placeholder="Topics covered, number of questions, marking guides included…"
        />
        <div className="md:col-span-2">
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : id ? 'Save changes' : 'Save and continue'}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
