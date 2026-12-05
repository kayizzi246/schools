'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Download, FileSpreadsheet } from 'lucide-react';
import { PROGRAMME_CSV_HEADERS, label } from '@edu/shared';
import { PageHeader, Panel, TableBox, Td, Th, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { ugx } from '@/lib/format';

interface DryRun {
  valid: number;
  skippedExisting: number;
  errors: { line: number; message: string }[];
  preview: { name: string; awardLevel: string; durationMonths: number; tuitionPerSemesterUGX: number }[];
}

const SAMPLE = [
  PROGRAMME_CSV_HEADERS.join(','),
  'Bachelor of Nursing Science,BNS,School of Health Sciences,health,DEGREE,48,DAY,AUG,"1,850,000","UACE: 2 principal passes in Biology and Chemistry",Four-year nursing degree with clinical placements,"Nurse, midwife, public health officer"',
  'Diploma in Accounting,DAC,School of Business,business,DIPLOMA,24,DAY|EVENING|WEEKEND,JAN|AUG,"950,000",UCE with 5 passes or a certificate,,',
].join('\r\n');

export function ProgrammeImport() {
  const [csv, setCsv] = useState('');
  const [file, setFile] = useState<string | null>(null);
  const [dry, setDry] = useState<DryRun | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, run, setError } = useSubmit();

  const template = () => {
    const blob = new Blob(['\uFEFF' + SAMPLE], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'programmes-template.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const pick = async (f: File) => {
    setDry(null);
    setDone(null);
    if (/\.xlsx?$/i.test(f.name))
      return setError(
        'This is an Excel file. In Excel choose File → Save As → “CSV UTF-8”, then upload the .csv file.',
      );
    if (f.size > 2 * 1024 * 1024)
      return setError('The file is larger than 2 MB. Split it into smaller files.');
    const text = await f.text();
    setCsv(text);
    setFile(f.name);
    const r = await run(() =>
      api<DryRun>('/manage/institution/programmes/import', {
        method: 'POST',
        json: { csv: text, dryRun: true },
      }),
    );
    if (r) setDry(r);
  };

  const confirm = async () => {
    const r = await run(() =>
      api<{ created: number; errors: unknown[] }>('/manage/institution/programmes/import', {
        method: 'POST',
        json: { csv, dryRun: false },
      }),
    );
    if (r) {
      setDone(`${r.created} programmes imported.`);
      setDry(null);
    }
  };

  return (
    <>
      <Link
        href="/dashboard/institution/programmes"
        className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-navy"
      >
        <ArrowLeft className="size-4" aria-hidden /> Programmes
      </Link>
      <PageHeader
        title="Import programmes"
        intro="Add many programmes at once from a spreadsheet. We check every row before anything is saved."
      />
      <div className="space-y-5">
        <Panel title="1. Get the template">
          <p className="mb-3 text-sm text-muted">
            One programme per row. Columns:{' '}
            <code className="text-xs">{PROGRAMME_CSV_HEADERS.join(', ')}</code>. Separate several study modes
            or intakes with “|” (e.g. <code>DAY|EVENING</code>). Award: CERTIFICATE, DIPLOMA, DEGREE or
            POSTGRAD.
          </p>
          <Button variant="outline" onClick={template}>
            <Download className="size-4" aria-hidden /> Download template (CSV)
          </Button>
        </Panel>
        <Panel title="2. Upload your file">
          <p className="mb-3 text-sm text-muted">
            From Excel: File → Save As → “CSV UTF-8 (comma delimited)”.
          </p>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[9px] bg-navy px-4 font-semibold text-white hover:bg-navy-deep focus-within:ring-2 focus-within:ring-orange">
            <FileSpreadsheet className="size-4" aria-hidden /> Choose CSV file
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => e.target.files?.[0] && void pick(e.target.files[0])}
            />
          </label>
          {file && <span className="ml-3 text-sm text-muted">{file}</span>}
          <div className="mt-3">
            <FormAlert>{error}</FormAlert>
          </div>
        </Panel>
        {dry && (
          <Panel title="3. Check and confirm">
            <p className="mb-3">
              <strong>{dry.valid}</strong> new programmes ready to import
              {dry.skippedExisting ? `, ${dry.skippedExisting} skipped because they already exist` : ''}
              {dry.errors.length ? (
                <>
                  , <strong className="text-bad">{dry.errors.length} rows with problems</strong>
                </>
              ) : null}
              .
            </p>
            {dry.errors.length > 0 && (
              <ul className="mb-4 max-h-60 list-disc space-y-1 overflow-y-auto rounded-[9px] bg-bad-bg py-3 pr-3 pl-8 text-sm text-bad">
                {dry.errors.map((e) => (
                  <li key={e.line}>
                    Row {e.line}: {e.message}
                  </li>
                ))}
              </ul>
            )}
            {dry.preview.length > 0 && (
              <TableBox minWidth={520}>
                <thead>
                  <tr>
                    <Th>Programme</Th>
                    <Th>Award</Th>
                    <Th>Months</Th>
                    <Th>Per semester</Th>
                  </tr>
                </thead>
                <tbody>
                  {dry.preview.map((p) => (
                    <tr key={p.name}>
                      <Td>{p.name}</Td>
                      <Td>{label(p.awardLevel)}</Td>
                      <Td>{p.durationMonths}</Td>
                      <Td>{ugx(p.tuitionPerSemesterUGX)}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableBox>
            )}
            <div className="mt-4 flex gap-2">
              <Button onClick={() => void confirm()} disabled={pending || dry.valid === 0}>
                {pending ? 'Importing…' : `Import ${dry.valid} programmes`}
              </Button>
              <p className="self-center text-sm text-muted">
                Rows with problems are skipped — fix them and import the file again.
              </p>
            </div>
          </Panel>
        )}
        <Toast>{done}</Toast>
      </div>
    </>
  );
}
