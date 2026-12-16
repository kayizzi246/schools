/**
 * Bulk import of schools, institutions and programmes from the Excel template (docs/templates/import-template.xlsx).
 *
 *   pnpm db:import path/to/file.xlsx --dry-run   # check every row, write nothing
 *   pnpm db:import path/to/file.xlsx             # import
 *   pnpm db:import-template                      # (re)create the empty template with instructions
 *
 * Rules (CLAUDE.md: every listing is verified by an admin before it goes live):
 *  - New schools and institutions are created as PENDING and appear in Admin → Verification queue. Nothing is public
 *    until an admin verifies it.
 *  - A row whose listing already exists (same name + district) is skipped, never overwritten.
 *  - Programmes are added only to institutions that are not yet VERIFIED (new or pending). Programme changes for a
 *    live institution must go through its dashboard so they are re-checked.
 *  - Money is whole UGX. Lists (levels, curricula, study modes, intakes) are comma-separated.
 * Prints one line per row (ok / skipped / error) and exits 1 if any row has an error (nothing is written then).
 */
import 'dotenv/config';
import path from 'node:path';
import ExcelJS from 'exceljs';
import {
  AwardLevel,
  BoardingType,
  Curriculum,
  Gender,
  InstitutionType,
  Intake,
  Prisma,
  PrismaClient,
  Religion,
  SchoolLevel,
  StudyMode,
} from '@prisma/client';
import { slugify } from '@edu/shared';

type Row = Record<string, string>;
interface Column {
  key: string;
  header: string;
  required?: boolean;
  help: string;
  example: string;
  width?: number;
}

export const SHEETS: Record<'Schools' | 'Institutions' | 'Programmes', Column[]> = {
  Schools: [
    {
      key: 'name',
      header: 'Name',
      required: true,
      help: 'Full school name',
      example: 'St. Mary’s Primary School',
      width: 32,
    },
    { key: 'district', header: 'District', required: true, help: 'Ugandan district name', example: 'Wakiso' },
    {
      key: 'levels',
      header: 'Levels',
      required: true,
      help: `Comma list: ${Object.values(SchoolLevel).join(', ')}`,
      example: 'PRIMARY',
      width: 22,
    },
    {
      key: 'boarding',
      header: 'Boarding',
      required: true,
      help: Object.values(BoardingType).join(' / '),
      example: 'BOTH',
    },
    {
      key: 'gender',
      header: 'Gender',
      help: `${Object.values(Gender).join(' / ')} (default MIXED)`,
      example: 'MIXED',
    },
    {
      key: 'curricula',
      header: 'Curricula',
      help: `Comma list: ${Object.values(Curriculum).join(', ')} (default UNEB)`,
      example: 'UNEB',
    },
    { key: 'religion', header: 'Religion', help: Object.values(Religion).join(' / '), example: 'CATHOLIC' },
    {
      key: 'address',
      header: 'Address',
      help: 'Street, area',
      example: 'Plot 12, Entebbe Road, Kajjansi',
      width: 30,
    },
    { key: 'lat', header: 'Latitude', help: 'Decimal degrees, e.g. 0.2236', example: '0.2236' },
    { key: 'lng', header: 'Longitude', help: 'Decimal degrees, e.g. 32.5480', example: '32.5480' },
    { key: 'phone', header: 'Phone', help: '07XX XXX XXX or +256…', example: '0772 123456' },
    { key: 'email', header: 'Email', help: 'Contact email', example: 'info@stmarys.ac.ug', width: 24 },
    { key: 'website', header: 'Website', help: 'https://…', example: 'https://stmarys.ac.ug', width: 24 },
    { key: 'foundedYear', header: 'Founded year', help: 'e.g. 1995', example: '1995' },
    { key: 'studentsCount', header: 'Students', help: 'Number of learners', example: '850' },
    {
      key: 'registrationNo',
      header: 'Registration no.',
      help: 'Ministry of Education registration number',
      example: 'ME/P/12345',
    },
    {
      key: 'description',
      header: 'Description',
      help: 'Short profile text',
      example: 'A mixed day and boarding primary school…',
      width: 40,
    },
  ],
  Institutions: [
    {
      key: 'name',
      header: 'Name',
      required: true,
      help: 'Full institution name',
      example: 'Kampala Institute of Health Sciences',
      width: 34,
    },
    { key: 'shortName', header: 'Short name', help: 'Used to link programmes, e.g. KIHS', example: 'KIHS' },
    {
      key: 'type',
      header: 'Type',
      required: true,
      help: Object.values(InstitutionType).join(' / '),
      example: 'COLLEGE',
    },
    {
      key: 'district',
      header: 'District',
      required: true,
      help: 'Ugandan district name',
      example: 'Kampala',
    },
    { key: 'isAccredited', header: 'Accredited', help: 'YES / NO (NCHE or other body)', example: 'YES' },
    { key: 'accreditationNo', header: 'Accreditation no.', help: 'NCHE / UBTEB number', example: 'NCHE/123' },
    { key: 'hostels', header: 'Hostels', help: 'YES / NO', example: 'YES' },
    { key: 'address', header: 'Address', help: 'Street, area', example: 'Mulago Hill Road', width: 28 },
    { key: 'lat', header: 'Latitude', help: 'Decimal degrees', example: '0.3380' },
    { key: 'lng', header: 'Longitude', help: 'Decimal degrees', example: '32.5760' },
    { key: 'phone', header: 'Phone', help: '07XX XXX XXX or +256…', example: '0414 123456' },
    { key: 'email', header: 'Email', help: 'Admissions email', example: 'admissions@kihs.ac.ug', width: 24 },
    { key: 'website', header: 'Website', help: 'https://…', example: 'https://kihs.ac.ug', width: 24 },
    { key: 'foundedYear', header: 'Founded year', help: 'e.g. 2001', example: '2001' },
    { key: 'studentsCount', header: 'Students', help: 'Number of students', example: '2400' },
    {
      key: 'description',
      header: 'Description',
      help: 'Short profile text',
      example: 'Health sciences college…',
      width: 40,
    },
  ],
  Programmes: [
    {
      key: 'institution',
      header: 'Institution',
      required: true,
      help: 'Name or short name exactly as on the Institutions sheet (or an existing pending institution)',
      example: 'KIHS',
      width: 30,
    },
    {
      key: 'name',
      header: 'Programme name',
      required: true,
      help: 'e.g. Diploma in Nursing',
      example: 'Diploma in Clinical Medicine',
      width: 34,
    },
    { key: 'code', header: 'Code', help: 'Institution course code', example: 'DCM' },
    {
      key: 'awardLevel',
      header: 'Award',
      required: true,
      help: Object.values(AwardLevel).join(' / '),
      example: 'DIPLOMA',
    },
    {
      key: 'durationMonths',
      header: 'Duration (months)',
      required: true,
      help: 'Whole months, e.g. 36',
      example: '36',
    },
    {
      key: 'tuitionPerSemesterUGX',
      header: 'Tuition per semester (UGX)',
      required: true,
      help: 'Whole shillings, no commas needed',
      example: '1450000',
      width: 24,
    },
    {
      key: 'studyModes',
      header: 'Study modes',
      help: `Comma list: ${Object.values(StudyMode).join(', ')} (default DAY)`,
      example: 'DAY,EVENING',
    },
    {
      key: 'intakes',
      header: 'Intakes',
      help: `Comma list: ${Object.values(Intake).join(', ')}`,
      example: 'JAN,AUG',
    },
    {
      key: 'entryRequirements',
      header: 'Entry requirements',
      help: 'Plain text',
      example: 'UACE with 2 principal passes in Biology and Chemistry',
      width: 40,
    },
    {
      key: 'careers',
      header: 'Careers',
      help: 'Plain text',
      example: 'Clinical officer, health centre in-charge',
      width: 30,
    },
    {
      key: 'description',
      header: 'Description',
      help: 'Plain text',
      example: 'Three-year diploma…',
      width: 40,
    },
  ],
};

// ---------- template ----------
async function writeTemplate(file: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SchoolsPortal UG';
  const info = wb.addWorksheet('Read me');
  info.columns = [{ width: 110 }];
  [
    'Bulk import template — schools, institutions and programmes',
    '',
    '1. Fill one row per listing on the Schools, Institutions and Programmes sheets. Keep the header row; delete the grey example row.',
    '2. Columns marked * are required. Use the codes shown in row 2 (hover the header for help), e.g. PRIMARY, BOARDING, DIPLOMA.',
    '3. Lists such as Levels or Intakes are comma-separated: PRIMARY,O_LEVEL.',
    '4. Money is whole Uganda shillings (1450000). Coordinates are decimal degrees (0.3476, 32.5825).',
    '5. Check first:   pnpm db:import file.xlsx --dry-run      Then import:   pnpm db:import file.xlsx',
    '6. Imported listings are PENDING: an admin must verify each one (Admin → Verification queue) before it is public.',
    '7. Rows for a listing that already exists (same name and district) are skipped, never overwritten.',
    '8. Owners claim their listing later through "For schools" → sign up; an admin links the account (see docs/ADMIN_GUIDE.md).',
  ].forEach((t, i) => {
    const r = info.addRow([t]);
    if (i === 0) r.font = { bold: true, size: 14 };
  });
  for (const [name, cols] of Object.entries(SHEETS)) {
    const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 2 }] });
    ws.columns = cols.map((c) => ({
      header: c.header + (c.required ? ' *' : ''),
      key: c.key,
      width: c.width ?? 18,
    }));
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF091E6C' } };
    cols.forEach((c, i) => (head.getCell(i + 1).note = c.help));
    const help = ws.addRow(cols.map((c) => c.help));
    help.font = { italic: true, size: 9, color: { argb: 'FF5B6774' } };
    help.alignment = { wrapText: true, vertical: 'top' };
    const ex = ws.addRow(cols.map((c) => c.example));
    ex.font = { color: { argb: 'FF8A8A8A' } };
    // Drop-downs for single-choice code columns.
    const choices: Record<string, string[]> = {
      boarding: Object.values(BoardingType),
      gender: Object.values(Gender),
      religion: Object.values(Religion),
      type: Object.values(InstitutionType),
      awardLevel: Object.values(AwardLevel),
      isAccredited: ['YES', 'NO'],
      hostels: ['YES', 'NO'],
    };
    cols.forEach((c, i) => {
      const list = choices[c.key];
      if (!list) return;
      const letter = ws.getColumn(i + 1).letter;
      for (let r = 3; r <= 2000; r++)
        ws.getCell(`${letter}${r}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: [`"${list.join(',')}"`],
        };
    });
  }
  await wb.xlsx.writeFile(file);
  console.log(`Template written: ${file}`);
}

// ---------- parsing ----------
const isExample = (cols: Column[], r: Row) => cols.every((c) => !r[c.key] || r[c.key] === c.example);

async function readSheets(file: string) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const out: Record<string, { line: number; row: Row }[]> = {};
  for (const [name, cols] of Object.entries(SHEETS)) {
    const ws = wb.getWorksheet(name);
    out[name] = [];
    if (!ws) continue;
    const headers = (ws.getRow(1).values as unknown[]).map((v) =>
      String(v ?? '')
        .replace(/\s*\*$/, '')
        .trim(),
    );
    ws.eachRow((r, n) => {
      if (n === 1) return;
      const row: Row = {};
      cols.forEach((c) => {
        const idx = headers.indexOf(c.header);
        const cell = idx > 0 ? r.getCell(idx) : null;
        const v = cell?.text ?? '';
        row[c.key] = String(v).trim();
      });
      if (Object.values(row).every((v) => !v)) return;
      if (n === 2 && row[cols[0]!.key] === cols[0]!.help) return; // help row
      if (isExample(cols, row)) return;
      out[name]!.push({ line: n, row });
    });
  }
  return out;
}

class RowError extends Error {}
const req = (r: Row, k: string, label: string) => {
  if (!r[k]) throw new RowError(`${label} is required`);
  return r[k]!;
};
function oneOf<T extends string>(
  values: Record<string, T>,
  v: string | undefined,
  label: string,
): T | undefined {
  if (!v) return undefined;
  const u = v.toUpperCase().replace(/[\s-]+/g, '_') as T;
  if (!Object.values(values).includes(u))
    throw new RowError(`${label} "${v}" must be one of ${Object.values(values).join(', ')}`);
  return u;
}
function list<T extends string>(values: Record<string, T>, v: string | undefined, label: string): T[] {
  return (v ?? '')
    .split(/[,;]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => oneOf(values, x, label)!);
}
function int(v: string | undefined, label: string, min = 0, max = 2_000_000_000): number | undefined {
  if (!v) return undefined;
  const n = Number(v.replace(/[,\s]|UGX/gi, ''));
  if (!Number.isInteger(n) || n < min || n > max)
    throw new RowError(`${label} "${v}" must be a whole number`);
  return n;
}
function coord(v: string | undefined, label: string, min: number, max: number) {
  if (!v) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max)
    throw new RowError(`${label} "${v}" is not a valid coordinate`);
  return n;
}
const yes = (v?: string) => /^(y|yes|true|1)$/i.test(v ?? '');
function phone(v?: string) {
  if (!v) return undefined;
  const d = v.replace(/\D/g, '');
  if (/^0\d{9}$/.test(d)) return `+256${d.slice(1)}`;
  if (/^256\d{9}$/.test(d)) return `+${d}`;
  throw new RowError(`Phone "${v}" is not a Ugandan number`);
}
function email(v?: string) {
  if (!v) return undefined;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new RowError(`Email "${v}" is not valid`);
  return v.toLowerCase();
}
function url(v?: string) {
  if (!v) return undefined;
  const u = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    return new URL(u).toString();
  } catch {
    throw new RowError(`Website "${v}" is not valid`);
  }
}

// ---------- import ----------
async function run(file: string, dryRun: boolean) {
  const prisma = new PrismaClient();
  const sheets = await readSheets(file);
  const districts = await prisma.district.findMany({ select: { id: true, name: true, slug: true } });
  const district = (v: string) => {
    const s = slugify(v);
    const d = districts.find((x) => x.slug === s || x.name.toLowerCase() === v.toLowerCase());
    if (!d) throw new RowError(`District "${v}" not found`);
    return d;
  };
  const errors: string[] = [];
  const report = (sheet: string, line: number, status: string, msg: string) =>
    console.log(`${sheet.padEnd(12)} row ${String(line).padStart(4)}  ${status.padEnd(7)} ${msg}`);

  const schools: Prisma.SchoolCreateInput[] = [];
  const institutions: (Prisma.InstitutionCreateInput & { key: string[] })[] = [];
  const programmes: { inst: string; data: Omit<Prisma.ProgrammeCreateInput, 'institution'>; line: number }[] =
    [];
  const takenSlugs = new Set<string>();
  const uniqueSlug = async (base: string, model: 'school' | 'institution' | 'programme') => {
    let s = slugify(base);
    for (let i = 2; ; i++) {
      const exists =
        takenSlugs.has(s) ||
        (model === 'school'
          ? await prisma.school.findUnique({ where: { slug: s }, select: { id: true } })
          : model === 'institution'
            ? await prisma.institution.findUnique({ where: { slug: s }, select: { id: true } })
            : await prisma.programme.findUnique({ where: { slug: s }, select: { id: true } }));
      if (!exists) break;
      s = `${slugify(base)}-${i}`;
    }
    takenSlugs.add(s);
    return s;
  };

  for (const { line, row: r } of sheets.Schools ?? []) {
    try {
      const name = req(r, 'name', 'Name');
      const d = district(req(r, 'district', 'District'));
      const levels = list(SchoolLevel, req(r, 'levels', 'Levels'), 'Level');
      if (!levels.length) throw new RowError('Levels is required');
      const boarding = oneOf(BoardingType, req(r, 'boarding', 'Boarding'), 'Boarding')!;
      const exists = await prisma.school.findFirst({
        where: { districtId: d.id, name: { equals: name, mode: 'insensitive' } },
        select: { id: true },
      });
      if (exists) {
        report('Schools', line, 'skipped', `${name} (${d.name}) already exists`);
        continue;
      }
      const curricula = list(Curriculum, r.curricula, 'Curriculum');
      schools.push({
        name,
        slug: await uniqueSlug(`${name} ${d.name}`, 'school'),
        district: { connect: { id: d.id } },
        levels,
        boardingType: boarding,
        gender: oneOf(Gender, r.gender, 'Gender') ?? 'MIXED',
        curricula: curricula.length ? curricula : ['UNEB'],
        religion: oneOf(Religion, r.religion, 'Religion'),
        address: r.address || undefined,
        lat: coord(r.lat, 'Latitude', -1.5, 4.3),
        lng: coord(r.lng, 'Longitude', 29.5, 35.1),
        phone: phone(r.phone),
        email: email(r.email),
        website: url(r.website),
        foundedYear: int(r.foundedYear, 'Founded year', 1850, new Date().getUTCFullYear()),
        studentsCount: int(r.studentsCount, 'Students', 0, 100_000),
        registrationNo: r.registrationNo || undefined,
        description: r.description || undefined,
        status: 'PENDING',
      });
      report('Schools', line, 'ok', `${name} (${d.name})`);
    } catch (e) {
      if (!(e instanceof RowError)) throw e;
      errors.push(`Schools row ${line}: ${e.message}`);
      report('Schools', line, 'ERROR', e.message);
    }
  }

  for (const { line, row: r } of sheets.Institutions ?? []) {
    try {
      const name = req(r, 'name', 'Name');
      const type = oneOf(InstitutionType, req(r, 'type', 'Type'), 'Type')!;
      const d = district(req(r, 'district', 'District'));
      const exists = await prisma.institution.findFirst({
        where: { districtId: d.id, name: { equals: name, mode: 'insensitive' } },
        select: { id: true },
      });
      if (exists) {
        report('Institutions', line, 'skipped', `${name} (${d.name}) already exists`);
        continue;
      }
      institutions.push({
        key: [name.toLowerCase(), r.shortName?.toLowerCase()].filter(Boolean) as string[],
        name,
        shortName: r.shortName || undefined,
        slug: await uniqueSlug(r.shortName ? `${r.shortName} ${name}` : name, 'institution'),
        type,
        district: { connect: { id: d.id } },
        isAccredited: yes(r.isAccredited),
        accreditationNo: r.accreditationNo || undefined,
        hostels: yes(r.hostels),
        address: r.address || undefined,
        lat: coord(r.lat, 'Latitude', -1.5, 4.3),
        lng: coord(r.lng, 'Longitude', 29.5, 35.1),
        phone: phone(r.phone),
        email: email(r.email),
        website: url(r.website),
        foundedYear: int(r.foundedYear, 'Founded year', 1850, new Date().getUTCFullYear()),
        studentsCount: int(r.studentsCount, 'Students', 0, 500_000),
        description: r.description || undefined,
        status: 'PENDING',
      });
      report('Institutions', line, 'ok', `${name} (${d.name})`);
    } catch (e) {
      if (!(e instanceof RowError)) throw e;
      errors.push(`Institutions row ${line}: ${e.message}`);
      report('Institutions', line, 'ERROR', e.message);
    }
  }

  for (const { line, row: r } of sheets.Programmes ?? []) {
    try {
      const inst = req(r, 'institution', 'Institution').toLowerCase();
      const name = req(r, 'name', 'Programme name');
      const inFile = institutions.find((i) => i.key.includes(inst));
      if (!inFile) {
        const existing = await prisma.institution.findFirst({
          where: {
            OR: [
              { name: { equals: inst, mode: 'insensitive' } },
              { shortName: { equals: inst, mode: 'insensitive' } },
            ],
          },
          select: { id: true, status: true, name: true },
        });
        if (!existing)
          throw new RowError(
            `Institution "${r.institution}" is not on the Institutions sheet or in the database`,
          );
        if (existing.status === 'VERIFIED')
          throw new RowError(
            `${existing.name} is already live: add programmes from its dashboard so they are re-checked`,
          );
        const dup = await prisma.programme.findFirst({
          where: { institutionId: existing.id, name: { equals: name, mode: 'insensitive' } },
          select: { id: true },
        });
        if (dup) {
          report('Programmes', line, 'skipped', `${name} — ${r.institution} already exists`);
          continue;
        }
      }
      const data = {
        name,
        slug: await uniqueSlug(`${name} ${r.institution}`, 'programme'),
        code: r.code || undefined,
        awardLevel: oneOf(AwardLevel, req(r, 'awardLevel', 'Award'), 'Award')!,
        durationMonths: int(req(r, 'durationMonths', 'Duration'), 'Duration', 1, 120)!,
        tuitionPerSemesterUGX: int(req(r, 'tuitionPerSemesterUGX', 'Tuition'), 'Tuition', 0, 100_000_000)!,
        studyModes: (() => {
          const m = list(StudyMode, r.studyModes, 'Study mode');
          return m.length ? m : (['DAY'] as StudyMode[]);
        })(),
        intakes: list(Intake, r.intakes, 'Intake'),
        entryRequirements: r.entryRequirements || undefined,
        careers: r.careers || undefined,
        description: r.description || undefined,
        status: 'PUBLISHED' as const, // public only once the institution is verified
      };
      programmes.push({ inst, data, line });
      report('Programmes', line, 'ok', `${name} — ${r.institution}`);
    } catch (e) {
      if (!(e instanceof RowError)) throw e;
      errors.push(`Programmes row ${line}: ${e.message}`);
      report('Programmes', line, 'ERROR', e.message);
    }
  }

  console.log(
    `\n${schools.length} schools, ${institutions.length} institutions, ${programmes.length} programmes ready; ${errors.length} errors.`,
  );
  if (errors.length) {
    console.log('Fix the errors above and run again. Nothing was written.');
    await prisma.$disconnect();
    process.exit(1);
  }
  if (dryRun) {
    console.log('Dry run: nothing was written.');
    await prisma.$disconnect();
    return;
  }
  await prisma.$transaction(
    async (tx) => {
      for (const s of schools) await tx.school.create({ data: s });
      const ids = new Map<string, string>();
      for (const { key, ...i } of institutions) {
        const created = await tx.institution.create({ data: i, select: { id: true } });
        key.forEach((k) => ids.set(k, created.id));
      }
      for (const p of programmes) {
        const id =
          ids.get(p.inst) ??
          (
            await tx.institution.findFirstOrThrow({
              where: {
                OR: [
                  { name: { equals: p.inst, mode: 'insensitive' } },
                  { shortName: { equals: p.inst, mode: 'insensitive' } },
                ],
              },
              select: { id: true },
            })
          ).id;
        await tx.programme.create({ data: { ...p.data, institution: { connect: { id } } } });
      }
    },
    { timeout: 120_000 },
  );
  console.log('Imported. New listings are PENDING — verify them in Admin → Verification queue.');
  await prisma.$disconnect();
}

const args = process.argv.slice(2);
if (args[0] === '--template') {
  void writeTemplate(
    path.resolve(args[1] ?? path.join(__dirname, '../../../docs/templates/import-template.xlsx')),
  );
} else if (!args[0]) {
  console.error('Usage: pnpm db:import <file.xlsx> [--dry-run]   |   pnpm db:import-template');
  process.exit(1);
} else {
  run(path.resolve(process.env.INIT_CWD ?? process.cwd(), args[0]), args.includes('--dry-run')).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
