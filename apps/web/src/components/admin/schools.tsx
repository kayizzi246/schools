'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { SchoolLevel } from '@edu/shared';
import {
  Banknote,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileUp,
  GraduationCap,
  Loader2,
  School,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react';
import { FormSection } from '@/components/dashboard/fields';
import { PageHeader, Panel } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { FeeLines, feesOf, fillClasses, newLine, type FeeLine } from '@/components/portal/fee-lines';
import { ProfileForm } from '@/components/portal/profile-form';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { ADMIN_SCHOOLS } from '@/lib/acting';
import { api } from '@/lib/api';
import { downloadFile } from '@/lib/download';
import { label, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

// ───────────────────────── add one school ─────────────────────────

const NO_FEES: FeeLine[] = [newLine()];

/** The super admin adds a school; it is live at once (owner, 2026-12-18). */
export function AdminAddSchool() {
  const [lines, setLines] = useState<FeeLine[]>(NO_FEES);
  const [added, setAdded] = useState<{ id: string; name: string; slug: string }[]>([]);
  const fees = () => {
    const rows = feesOf(lines);
    return rows.length ? { fees: rows, feeYear: new Date().getFullYear() } : {};
  };
  return (
    <>
      <PageHeader
        title="Add a school"
        intro="It goes live when you save."
        actions={<AddTabs on="school" />}
      />
      <AddedToday list={added} path="/schools" />
      <ProfileForm
        kind="school"
        mode="admin"
        onSaved={(c) => {
          if (c) setAdded((a) => [{ id: c.id, name: c.name, slug: c.slug }, ...a]);
          setLines(NO_FEES);
        }}
        extraPayload={fees}
        extra={(school) => <NewSchoolFees {...school} lines={lines} onChange={setLines} />}
      />
    </>
  );
}

/** The classes follow the type chosen at the top of the form; what was typed stays. */
function NewSchoolFees({
  levels,
  boardingType,
  lines,
  onChange,
}: {
  levels: SchoolLevel[];
  boardingType: string;
  lines: FeeLine[];
  onChange: React.Dispatch<React.SetStateAction<FeeLine[]>>;
}) {
  const key = levels.join();
  useEffect(() => {
    onChange((now) => fillClasses(now, key ? (key.split(',') as SchoolLevel[]) : []));
  }, [key, onChange]);
  return (
    <FormSection
      icon={Banknote}
      tone="orange"
      step={2}
      title="School fees structure"
      description="For one term. Leave a class empty if it has no fees."
    >
      <FeeLines lines={lines} onChange={onChange} levels={levels} boardingType={boardingType} />
    </FormSection>
  );
}

/** The same for a university or institute (owner's Access form "FrmInstitutes"). */
export function AdminAddInstitution() {
  const [added, setAdded] = useState<{ name: string; slug: string }[]>([]);
  return (
    <>
      <PageHeader
        title="Add an institution"
        intro="It goes live when you save."
        actions={<AddTabs on="institution" />}
      />
      <AddedToday list={added} path="/institutions" />
      <ProfileForm
        kind="institution"
        mode="admin"
        onSaved={(c) => {
          if (c) setAdded((a) => [{ name: c.name, slug: c.slug }, ...a]);
        }}
      />
    </>
  );
}

/** School or institution: two buttons at the top of both forms. */
function AddTabs({ on }: { on: 'school' | 'institution' }) {
  return (
    <nav aria-label="What to add" className="flex flex-wrap gap-2">
      {(
        [
          ['school', 'School', '/dashboard/admin/schools/new', School],
          ['institution', 'Institution', '/dashboard/admin/institutions/new', GraduationCap],
          ['upload', 'Upload', '/dashboard/admin/schools/upload', Upload],
        ] as const
      ).map(([key, text, href, Icon]) => (
        <Link
          key={key}
          href={href}
          aria-current={key === on ? 'page' : undefined}
          className={buttonVariants({ variant: key === on ? 'primary' : 'outline' })}
        >
          <Icon className="size-4" aria-hidden /> {text}
        </Link>
      ))}
    </nav>
  );
}

function AddedToday({ list, path }: { list: { id?: string; name: string; slug: string }[]; path: string }) {
  if (!list.length) return null;
  return (
    <div className="mb-4">
      <FormAlert tone="success">
        Added:{' '}
        {list.map((s, i) => (
          <span key={s.slug}>
            {i > 0 && ', '}
            <Link href={`${path}/${s.slug}`} target="_blank" className="font-semibold underline">
              {s.name}
            </Link>
            {s.id && (
              <>
                {' '}
                (
                <Link href={`${ADMIN_SCHOOLS}/${s.id}/photos`} className="font-semibold underline">
                  add photos and more
                </Link>
                )
              </>
            )}
          </span>
        ))}
      </FormAlert>
    </div>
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

interface Counts {
  total: number;
  new: number;
  changed: number;
  same: number;
  managed: number;
}
/** What the owner's Access file does: numbers only, because it has thousands of rows. */
interface AccessResult {
  kind: 'access';
  schools: Counts;
  institutions: Counts;
  courses: { new: number };
  leftOut: { name: string; reason: string }[];
}
const isAccess = (r: Preview | Result | AccessResult): r is AccessResult => 'kind' in r;

/** Upload the Access file, an Excel sheet or a PDF: see what it adds, then put it on the site (live at once). */
export function AdminUploadSchools() {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [access, setAccess] = useState<{ data: AccessResult; done: boolean } | null>(null);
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
    setAccess(null);
    setResult(null);
    const body = new FormData();
    body.append('file', f);
    const p = await run(() =>
      api<Preview | AccessResult>('/admin/schools/upload/preview', { method: 'POST', body }),
    );
    if (p && isAccess(p)) setAccess({ data: p, done: false });
    else if (p) {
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

  const addAccess = async () => {
    const r = await run(() => send('/admin/schools/upload') as Promise<AccessResult>);
    if (r) setAccess({ data: r, done: true });
  };

  const reset = () => {
    setFile(null);
    setAccess(null);
    setPreview(null);
    setResult(null);
    if (input.current) input.current.value = '';
  };

  const problems = preview ? preview.rows.filter((r) => !r.ready && !r.duplicate).length : 0;
  const dupes = preview ? preview.rows.filter((r) => r.duplicate).length : 0;

  return (
    <>
      <PageHeader title="Upload" intro="Access, Excel or PDF." />
      <div className="space-y-4">
        {!preview && !result && !access && (
          <>
            <label
              className={cn(
                'dash-card relative flex cursor-pointer flex-col items-center gap-3 border-2 border-dashed border-transparent px-4 py-10 text-center transition-colors focus-within:ring-4 focus-within:ring-[#2a7a4f]/20 hover:border-navy/30 sm:py-16',
                pending && 'pointer-events-none',
              )}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f) void check(f);
              }}
            >
              <span className="grid size-20 place-items-center rounded-full bg-navy text-white">
                {pending ? (
                  <Loader2 className="size-9 animate-spin" aria-hidden />
                ) : (
                  <FileUp className="size-9" aria-hidden />
                )}
              </span>
              <span className="text-[23px] leading-tight font-extrabold text-ink" aria-live="polite">
                {pending ? 'Reading the file…' : 'Choose your file'}
              </span>
              <span className="flex flex-wrap justify-center gap-2 text-[14.5px] font-semibold text-ink">
                {['Access (.accdb)', 'Excel', 'PDF'].map((t) => (
                  <span key={t} className="rounded-full bg-white px-3 py-1">
                    {t}
                  </span>
                ))}
              </span>
              <input
                ref={input}
                type="file"
                accept=".accdb,.mdb,.xlsx,.pdf"
                className="sr-only"
                disabled={pending}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void check(f);
                }}
              />
            </label>
            {error && <FormAlert>{error}</FormAlert>}
            <Button variant="outline" onClick={() => void template()} disabled={saving}>
              <Download className="size-4" aria-hidden />
              {saving ? 'Preparing…' : 'Excel template'}
            </Button>
          </>
        )}

        {access && (
          <AccessSummary
            data={access.data}
            done={access.done}
            pending={pending}
            error={error}
            onAdd={() => void addAccess()}
            onReset={reset}
          />
        )}

        {preview && (
          <>
            <Panel
              title={file?.name ?? 'Your file'}
              actions={
                <Button variant="outline" size="sm" onClick={reset} disabled={pending}>
                  <X className="size-4" aria-hidden /> Other file
                </Button>
              }
            >
              {preview.headings.some((h) => h.text && !h.use) && (
                <p className="text-[14.5px] text-muted">
                  Not used:{' '}
                  {preview.headings
                    .filter((h) => h.text && !h.use)
                    .map((h) => h.text)
                    .join(', ')}
                </p>
              )}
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

const NUM = (n: number) => n.toLocaleString('en-US');

/** The Access file in a few big numbers, and one button. */
function AccessSummary({
  data,
  done,
  pending,
  error,
  onAdd,
  onReset,
}: {
  data: AccessResult;
  done: boolean;
  pending: boolean;
  error: string | null;
  onAdd: () => void;
  onReset: () => void;
}) {
  const { schools, institutions, courses, leftOut } = data;
  const adds = schools.new + institutions.new + courses.new;
  const changes = schools.changed + institutions.changed;
  const managed = schools.managed + institutions.managed;
  const cards = [
    { label: 'Schools', icon: School, n: schools.new, c: schools },
    { label: 'Universities & institutes', icon: GraduationCap, n: institutions.new, c: institutions },
    { label: 'Courses', icon: BookOpen, n: courses.new, c: null },
  ];
  return (
    <>
      <div className="on-green rounded-[22px] bg-hero p-5 text-white sm:p-7">
        <p className="flex items-center gap-2.5 text-[24px] leading-tight font-extrabold text-white sm:text-[30px]">
          {done && <CheckCircle2 className="size-8 shrink-0 text-[#ffc46e]" aria-hidden />}
          {done
            ? 'Done. It is on the site.'
            : adds + changes
              ? 'Your file is ready'
              : 'Nothing new in this file'}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {cards.map(({ label: text, icon: Icon, n, c }) => (
            <div key={text} className="rounded-[18px] bg-white/10 p-4">
              <p className="flex items-center gap-2 text-[15px] font-semibold text-white/90">
                <Icon className="size-5 text-[#ffc46e]" aria-hidden /> {text}
              </p>
              <p className="mt-2 text-[38px] leading-none font-black tabular-nums">{NUM(n)}</p>
              <p className="mt-1.5 text-[14.5px] text-white/90">
                {done ? 'added' : 'new'}
                {c && c.changed > 0 && ` · ${NUM(c.changed)} updated`}
                {c && c.same > 0 && ` · ${NUM(c.same)} already here`}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          {done ? (
            <Link
              href="/schools"
              target="_blank"
              className="inline-flex min-h-13 items-center gap-2 rounded-full bg-orange px-7 text-[17px] font-bold text-on-orange hover:bg-orange-hover"
            >
              See the schools <ExternalLink className="size-4" aria-hidden />
            </Link>
          ) : (
            adds + changes > 0 && (
              <button
                type="button"
                onClick={onAdd}
                disabled={pending}
                className="inline-flex min-h-13 cursor-pointer items-center gap-2 rounded-full bg-orange px-7 text-[17px] font-bold text-on-orange hover:bg-orange-hover disabled:opacity-70"
              >
                {pending && <Loader2 className="size-5 animate-spin" aria-hidden />}
                {pending ? 'Adding, please wait…' : 'Put on the site'}
              </button>
            )
          )}
          <button
            type="button"
            onClick={onReset}
            disabled={pending}
            className="inline-flex min-h-13 cursor-pointer items-center rounded-full px-5 text-[16px] font-semibold text-white ring-1 ring-white/40 hover:bg-white/10"
          >
            Other file
          </button>
        </div>
      </div>
      {error && <FormAlert>{error}</FormAlert>}
      {managed > 0 && (
        <p className="text-[15px] text-muted">{NUM(managed)} not changed: they manage their own page.</p>
      )}
      {leftOut.length > 0 && (
        <details className="dash-card group p-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[17px] font-bold [&::-webkit-details-marker]:hidden">
            <TriangleAlert className="size-5 shrink-0 text-warn" aria-hidden />
            <span className="flex-1">{NUM(leftOut.length)} left out</span>
            <span className="text-[15px] font-semibold text-navy group-open:hidden">Show</span>
          </summary>
          <p className="mt-1 text-[15px] text-muted">
            Add the district in Access, then upload again. The rest stays as it is.
          </p>
          <ul className="mt-3 max-h-[420px] divide-y divide-line overflow-y-auto text-[15px]">
            {leftOut.map((l, i) => (
              <li key={i} className="flex justify-between gap-3 py-2">
                <span className="min-w-0 break-words">{l.name}</span>
                <span className="shrink-0 text-muted">{l.reason}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
