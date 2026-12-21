'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, FileUp, TriangleAlert, Upload, X } from 'lucide-react';
import { PageHeader, Panel } from '@/components/dashboard/ui';
import { TextField } from '@/components/dashboard/fields';
import { FormAlert, useSubmit } from '@/components/forms';
import { ProfileForm } from '@/components/portal/profile-form';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { downloadFile } from '@/lib/download';
import { label, ugx } from '@/lib/format';

const digits = (v: string) => Number(v.replace(/[^\d]/g, '')) || 0;

// ───────────────────────── add one school ─────────────────────────

/** The super admin adds a school; it is live at once (owner, 2026-12-18). */
export function AdminAddSchool() {
  const [day, setDay] = useState('');
  const [boarding, setBoarding] = useState('');
  const [added, setAdded] = useState<{ name: string; slug: string }[]>([]);
  const fees = () => {
    const rows = [
      ...(digits(day) ? [{ classLabel: 'All classes', boardingType: 'DAY', tuitionUGX: digits(day) }] : []),
      ...(digits(boarding)
        ? [{ classLabel: 'All classes', boardingType: 'BOARDING', tuitionUGX: digits(boarding) }]
        : []),
    ];
    return rows.length ? { fees: rows, feeYear: new Date().getFullYear() } : {};
  };
  return (
    <>
      <PageHeader
        title="Add a school"
        intro="Fill in what you know. The school shows on the site as soon as you press Add. Many schools at once? Use Upload schools."
        actions={
          <Link href="/dashboard/admin/schools/upload" className={buttonVariants({ variant: 'outline' })}>
            <Upload className="size-4" aria-hidden /> Upload schools
          </Link>
        }
      />
      {added.length > 0 && (
        <div className="mb-4">
          <FormAlert tone="success">
            Added today:{' '}
            {added.map((s, i) => (
              <span key={s.slug}>
                {i > 0 && ', '}
                <Link href={`/schools/${s.slug}`} target="_blank" className="font-semibold underline">
                  {s.name}
                </Link>
              </span>
            ))}
          </FormAlert>
        </div>
      )}
      <ProfileForm
        kind="school"
        mode="admin"
        onSaved={(c) => {
          if (c) setAdded((a) => [{ name: c.name, slug: c.slug }, ...a]);
          setDay('');
          setBoarding('');
        }}
        extraPayload={fees}
        extra={
          <Panel
            title="Fees per term"
            subtitle="Optional. Whole shillings, e.g. 450,000. Add class by class later."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Day fees (UGX)"
                inputMode="numeric"
                value={day}
                onChange={(v) => setDay(v.replace(/[^\d,]/g, ''))}
              />
              <TextField
                label="Boarding fees (UGX)"
                inputMode="numeric"
                value={boarding}
                onChange={(v) => setBoarding(v.replace(/[^\d,]/g, ''))}
              />
            </div>
          </Panel>
        }
      />
    </>
  );
}

// ───────────────────────── upload many ─────────────────────────

interface PreviewRow {
  line: number;
  name: string;
  district: string;
  errors: string[];
  warnings: string[];
  ready: boolean;
  duplicate: boolean;
  levels: string[];
  feeUGX: number | null;
}
interface Preview {
  headings: { text: string; use: string | null }[];
  rows: PreviewRow[];
  total: number;
  ready: number;
}
interface Result {
  added: number;
  schools: { name: string; slug: string }[];
  skipped: { line: number; name: string; reason: string }[];
}

const USE: Record<string, string> = {
  name: 'Name',
  district: 'District',
  levels: 'Level',
  boarding: 'Day / boarding',
  gender: 'Gender',
  curricula: 'Curriculum',
  religion: 'Religion',
  ownership: 'Ownership',
  address: 'Address',
  phone: 'Phone',
  whatsapp: 'WhatsApp',
  email: 'Email',
  website: 'Website',
  fees: 'Fees',
  feesDay: 'Day fees',
  feesBoarding: 'Boarding fees',
  lat: 'Latitude',
  lng: 'Longitude',
  foundedYear: 'Year founded',
  studentsCount: 'Learners',
  registrationNo: 'Registration no.',
  description: 'About',
};

/** Upload a PDF or Excel table of schools, check each row, then add the good ones (live at once). */
export function AdminUploadSchools() {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [pick, setPick] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<Result | null>(null);
  const { pending, error, run, setError } = useSubmit();

  const send = (path: string, lines?: number[]) => {
    const body = new FormData();
    body.append('file', file!);
    if (lines) body.append('lines', lines.join(','));
    return api(path, { method: 'POST', body });
  };

  const [saving, setSaving] = useState(false);
  const template = async () => {
    setSaving(true);
    setError(null);
    try {
      await downloadFile('/admin/schools/upload/template', 'schools-template.xlsx');
    } catch {
      setError('Could not download the template. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const check = async (f: File) => {
    setFile(f);
    setPreview(null);
    setResult(null);
    const body = new FormData();
    body.append('file', f);
    const p = await run(() => api<Preview>('/admin/schools/upload/preview', { method: 'POST', body }));
    if (p) {
      setPreview(p);
      setPick(new Set(p.rows.filter((r) => r.ready).map((r) => r.line)));
    }
  };

  const add = async () => {
    const r = await run(() => send('/admin/schools/upload', [...pick]) as Promise<Result>);
    if (r) {
      setResult(r);
      setPreview(null);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    if (input.current) input.current.value = '';
  };

  const problems = preview ? preview.rows.filter((r) => !r.ready && !r.duplicate).length : 0;
  const dupes = preview ? preview.rows.filter((r) => r.duplicate).length : 0;

  return (
    <>
      <PageHeader
        title="Upload schools"
        intro="A PDF or Excel file with a table: one row per school. You see every row before anything is added."
      />
      <div className="space-y-4">
        {!preview && !result && (
          <Panel title="1. Choose the file">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 text-[15px] text-ink">
                <span className="font-medium">No file yet?</span> Fill in our Excel template: it has the right
                headings, lists to choose from and examples.
              </p>
              <Button variant="outline" onClick={() => void template()} disabled={saving}>
                <Download className="size-4" aria-hidden />
                {saving ? 'Preparing…' : 'Download Excel template'}
              </Button>
            </div>
            <label
              className="flex cursor-pointer flex-col items-center gap-3 rounded-[14px] border-2 border-dashed border-line bg-page px-4 py-7 text-center hover:border-navy/40 focus-within:ring-4 focus-within:ring-[#2a7a4f]/20"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f) void check(f);
              }}
            >
              <FileUp className="size-9 text-navy" aria-hidden />
              <span className="text-[17px] font-medium text-ink">
                {pending ? `Reading ${file?.name ?? 'the file'}…` : 'Choose a PDF or Excel file'}
              </span>
              <span className="text-[14px] text-muted">or drop it here · up to 10 MB, 1,000 schools</span>
              <input
                ref={input}
                type="file"
                accept=".pdf,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                disabled={pending}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void check(f);
                }}
              />
            </label>
            <div className="mt-3 text-[14.5px] text-muted">
              <p className="font-medium text-ink">The first row of the table must be headings. Needed:</p>
              <p className="mt-1">
                <b>Name</b>, <b>District</b> and <b>Level</b> (Nursery, Primary, O-Level, A-Level). Also read
                when there: Curriculum, Day / Boarding, Fees, Phone, WhatsApp, Email, Website, Address,
                Gender, Religion.
              </p>
              <p className="mt-1">
                A scanned PDF (a photo of paper) has no text to read: type the table in Excel instead.
              </p>
            </div>
            {error && (
              <div className="mt-3">
                <FormAlert>{error}</FormAlert>
              </div>
            )}
          </Panel>
        )}

        {preview && (
          <>
            <Panel
              title={`2. Check the rows: ${file?.name ?? ''}`}
              subtitle="Columns found in the file"
              actions={
                <Button variant="outline" size="sm" onClick={reset} disabled={pending}>
                  <X className="size-4" aria-hidden /> Other file
                </Button>
              }
            >
              <ul className="flex flex-wrap gap-2">
                {preview.headings.map((h, i) => (
                  <li key={i}>
                    <Badge tone={h.use ? 'green' : 'grey'}>
                      {h.text || '—'}
                      {h.use ? ` → ${USE[h.use] ?? h.use}` : ' (not used)'}
                    </Badge>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[15px]">
                <span className="font-semibold text-ok">{preview.ready} ready</span>
                {dupes > 0 && <span className="text-muted">{dupes} already listed</span>}
                {problems > 0 && <span className="font-semibold text-bad">{problems} with problems</span>}
              </p>
            </Panel>

            <ul className="grid gap-3 md:grid-cols-2">
              {preview.rows.map((r) => (
                <li
                  key={r.line}
                  className="dash-card flex gap-3 p-3"
                  data-state={r.ready ? 'ready' : r.duplicate ? 'duplicate' : 'error'}
                >
                  <input
                    type="checkbox"
                    aria-label={`Add ${r.name || `row ${r.line}`}`}
                    className="mt-1 size-5 shrink-0 accent-[#14532d]"
                    disabled={!r.ready}
                    checked={pick.has(r.line)}
                    onChange={(e) =>
                      setPick((s) => {
                        const n = new Set(s);
                        if (e.target.checked) n.add(r.line);
                        else n.delete(r.line);
                        return n;
                      })
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{r.name || <i>No name</i>}</p>
                    <p className="text-[14px] text-muted">
                      Row {r.line} · {r.district || 'no district'}
                      {r.levels.length > 0 && ` · ${r.levels.map((l) => label(l)).join(', ')}`}
                      {r.feeUGX ? ` · ${ugx(r.feeUGX)}` : ''}
                    </p>
                    {r.duplicate && (
                      <Badge tone="grey" className="mt-2">
                        Already listed: skipped
                      </Badge>
                    )}
                    {r.errors.map((e) => (
                      <p key={e} className="mt-1.5 flex items-start gap-1.5 text-[14px] text-bad">
                        <X className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {e}
                      </p>
                    ))}
                    {r.warnings.map((w) => (
                      <p key={w} className="mt-1.5 flex items-start gap-1.5 text-[14px] text-warn">
                        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {w}
                      </p>
                    ))}
                  </div>
                </li>
              ))}
            </ul>

            <div className="save-bar sticky bottom-3 z-20 flex flex-wrap items-center gap-3 rounded-[12px] p-2.5 pl-5 shadow-[0_0_0_1px_rgb(16_24_40/0.06),0_16px_36px_-14px_rgb(16_24_40/0.35)]">
              <p className="text-[14.5px] font-semibold">
                {pick.size} of {preview.total} will be added and go live
              </p>
              {error && <span className="text-[14px] text-bad">{error}</span>}
              <Button className="ml-auto" onClick={add} disabled={pending || pick.size === 0}>
                {pending ? 'Adding…' : `Add ${pick.size} school${pick.size === 1 ? '' : 's'}`}
              </Button>
            </div>
          </>
        )}

        {result && (
          <Panel
            title={
              <span className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-ok" aria-hidden /> {result.added} school
                {result.added === 1 ? '' : 's'} added and live
              </span>
            }
            actions={
              <Button variant="outline" size="sm" onClick={reset}>
                Upload another file
              </Button>
            }
          >
            {result.schools.length > 0 && (
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {result.schools.map((s) => (
                  <li key={s.slug}>
                    <Link
                      href={`/schools/${s.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 text-navy underline"
                    >
                      {s.name} <ExternalLink className="size-3.5" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {result.skipped.length > 0 && (
              <>
                <p className="mt-4 font-medium text-ink">Not added ({result.skipped.length})</p>
                <ul className="mt-2 space-y-1 text-[14.5px] text-muted">
                  {result.skipped.map((s) => (
                    <li key={s.line}>
                      Row {s.line} · {s.name || 'no name'}: {s.reason}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>
        )}
      </div>
    </>
  );
}
