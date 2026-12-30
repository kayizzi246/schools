import ExcelJS from 'exceljs';
import PDFParser from 'pdf2json';
import {
  adminSchoolSchema,
  categoryParts,
  curriculaOf,
  normalizeUgPhone,
  type AdminSchoolInput,
} from '@edu/shared';
import { answers } from './access-file';

/**
 * Reading a table of schools that the super admin uploads (owner, 2026-12-18): a PDF with a table, or an Excel sheet.
 * One row per school; the first row with a "Name" heading is the header. Column names are matched loosely
 * ("School name", "Fees (UGX)", "Tel" …) and values are read the way people write them ("Nursery & Primary",
 * "Day and boarding", "450,000"). Nothing here writes to the database: the admin checks the preview first.
 */

export type Key =
  | 'schoolNo'
  | 'otherPhones'
  | 'facilities'
  | 'name'
  | 'district'
  | 'type'
  | 'category'
  | 'levels'
  | 'boarding'
  | 'gender'
  | 'curricula'
  | 'religion'
  | 'ownership'
  | 'address'
  | 'phone'
  | 'bursarPhone'
  | 'directorPhone'
  | 'whatsapp'
  | 'email'
  | 'website'
  | 'fees'
  | 'feesHigh'
  | 'feesDay'
  | 'feesBoarding'
  | 'lat'
  | 'lng'
  | 'foundedYear'
  | 'studentsCount'
  | 'registrationNo'
  | 'bursariesNote'
  | 'unebCentre'
  | 'unebCentreNo'
  | 'unebRanking'
  | 'subjectsOLevel'
  | 'combinationsALevel'
  | 'combType'
  | 'vocationalStatus'
  | 'vocationalSubjects'
  | 'description';

/** Heading words → column. Checked in order: the first pattern that matches wins. */
const HEADINGS: [RegExp, Key | null][] = [
  // Our own download (school-export.ts): which school a row is.
  [/^schoolsportal id$/, 'schoolNo'],
  [/^other (phone|number|contact)/, 'otherPhones'],
  [/^facilit/, 'facilities'],
  // The column names of the owner's Access table first. The bursar's and director's numbers are private, so they must
  // never be taken for the school's own phone.
  [/^(school|institute)?[ _]?id$/, null],
  [/bursar(?!y|ies)/, 'bursarPhone'],
  [/director/, 'directorPhone'],
  [/bursar(y|ies)|scholarship/, 'bursariesNote'],
  [/^school[ _]type$/, 'type'],
  [/^school[ _]category$/, 'category'],
  [/uneb.*(no|number)\b|centre ?no|center ?no/, 'unebCentreNo'],
  [/uneb.*rank/, 'unebRanking'],
  [/uneb.*cent/, 'unebCentre'],
  [/voc.*subj/, 'vocationalSubjects'],
  [/^vocational/, 'vocationalStatus'],
  [/comb.*type/, 'combType'],
  [/^combination/, 'combinationsALevel'],
  [/^subjects/, 'subjectsOLevel'],
  [/(upper|highest|max).*fee/, 'feesHigh'],
  [/(lower|lowest|min).*fee/, 'fees'],
  [/^(no|#|s\/?n|sn|number)\.?$/, 'registrationNo'], // a row counter: ignored below
  [/day.*fee|fee.*day/, 'feesDay'],
  [/board.*fee|fee.*board/, 'feesBoarding'],
  [/fee|tuition|cost|price|ugx/, 'fees'],
  [/regist|reg\.? ?no|emis|centre no|center no/, 'registrationNo'],
  [/whats ?app/, 'whatsapp'],
  [/e-?mail/, 'email'],
  [/web|url|site/, 'website'],
  [/phone|tel|contact|mobile/, 'phone'],
  [/^lat/, 'lat'],
  [/^(lng|lon|long)/, 'lng'],
  [/district|city|town|region/, 'district'],
  [/level|class|section|category/, 'levels'],
  [/board|day|type|residen/, 'boarding'],
  [/gender|sex|boys|girls|mixed/, 'gender'],
  [/curric|syllab|system|exam/, 'curricula'],
  [/relig|faith|founded by|denom|church/, 'religion'],
  [/owner|govt|government|private/, 'ownership'],
  [/address|location|place|area|village|street|plot/, 'address'],
  [/found|estab|year/, 'foundedYear'],
  [/student|pupil|learner|enrol/, 'studentsCount'],
  [/descr|about|profile|note/, 'description'],
  [/name|school|institution/, 'name'],
];

export function headingKey(text: string): Key | null {
  const t = text.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!t) return null;
  for (const [re, key] of HEADINGS) if (re.test(t)) return key;
  return null;
}

/** A row counter column ("No.", "#") is not a registration number. */
const isCounter = (text: string) => /^(no|#|s\/?n|sn|number)\.?$/i.test(text.trim());

export interface Table {
  /** One entry per column: what it holds (null = not used). */
  columns: (Key | null)[];
  headings: string[];
  rows: { line: number; cells: string[] }[];
}

/**
 * A header line: it has Name and District, and most of its cells are headings. Data rows ("St Mary's Primary School",
 * "Day") can hold heading words too, but never mostly.
 */
export function isHeader(cells: string[], keys: (Key | null)[]) {
  const filled = cells.filter((c) => c.trim() && !isCounter(c)).length;
  const known = keys.filter(Boolean).length;
  return keys.includes('name') && keys.includes('district') && known >= Math.ceil(filled * 0.6);
}

/** Finds the header row (see isHeader). */
export function toTable(lines: string[][]): Table | null {
  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i]!.map((c) => (isCounter(c) ? null : headingKey(c)));
    if (!isHeader(lines[i]!, cols)) continue;
    // A heading used twice keeps the first; the second is ignored.
    const seen = new Set<Key>();
    const columns = cols.map((k) => (k && !seen.has(k) ? (seen.add(k), k) : null));
    const rows = lines
      .slice(i + 1)
      .map((cells, j) => ({ line: i + j + 2, cells: cells.map((c) => c.trim()) }))
      .filter((r) => r.cells.some(Boolean))
      // The header repeated on the next page.
      .filter((r) => !r.cells.every((c, k) => !c || headingKey(c) === columns[k]));
    return { columns, headings: lines[i]!, rows };
  }
  return null;
}

// ───────────────────────── reading files ─────────────────────────

export type FileKind = 'pdf' | 'excel';

export function fileKind(buf: Buffer): FileKind | null {
  if (buf.subarray(0, 4).toString('latin1') === '%PDF') return 'pdf';
  if (buf[0] === 0x50 && buf[1] === 0x4b) return 'excel'; // zip: .xlsx
  return null;
}

export async function linesFromExcel(buf: Buffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  // exceljs' Buffer type predates Node 22's generic Buffer; the bytes are the same.
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const sheet = wb.worksheets.find((w) => /school/i.test(w.name)) ?? wb.worksheets[0];
  if (!sheet) return [];
  const out: string[][] = [];
  sheet.eachRow({ includeEmpty: true }, (row) => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      cells[col - 1] = cellText(cell.value);
    });
    out.push(Array.from(cells, (c) => c ?? ''));
  });
  return out;
}

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if ('richText' in v) return v.richText.map((r) => r.text).join('');
    if ('text' in v) return String(v.text);
    if ('result' in v) return String(v.result ?? '');
    return '';
  }
  return String(v);
}

interface PdfText {
  x: number;
  y: number;
  w: number;
  R: { T: string }[];
}

/**
 * A PDF has no table, only words at places on the page. Words on one height make a line; the header line's words
 * give where each column starts, and every word below goes to the column it starts in. A line with nothing under
 * "District" is the rest of the row above (a name or address that wrapped).
 */
export async function linesFromPdf(buf: Buffer): Promise<string[][]> {
  const pages = await new Promise<{ Texts: PdfText[] }[]>((resolve, reject) => {
    const p = new PDFParser();
    p.on('pdfParser_dataError', (e: unknown) =>
      reject(e instanceof Error ? e : new Error('This PDF could not be read')),
    );
    p.on('pdfParser_dataReady', (d: { Pages: { Texts: PdfText[] }[] }) => resolve(d.Pages));
    p.parseBuffer(buf);
  });
  const words = (t: PdfText[]) =>
    // pdf2json gives x/y in page units (16 points each) but the width in points.
    t.map((w) => ({ x: w.x, y: w.y, w: w.w / 16, text: w.R.map((r) => decode(r.T)).join('') }));

  let starts: number[] | null = null; // column left edges, from the header (kept for the next pages)
  let districtCol = -1;
  let headerLine: string[] | null = null;
  const out: string[][] = [];
  for (const page of pages) {
    for (const line of groupLines(words(page.Texts))) {
      const header = splitHeader(line);
      if (header) {
        starts = header.starts;
        districtCol = header.keys.indexOf('district');
        headerLine = header.texts;
        out.push(headerLine);
        continue;
      }
      if (!starts) continue; // a title above the table
      const cells: string[] = starts.map(() => '');
      for (const w of line) {
        let col = 0;
        for (let k = 0; k < starts.length; k++) if (w.x >= starts[k]! - 0.6) col = k;
        cells[col] = cells[col] ? `${cells[col]} ${w.text}` : w.text;
      }
      const prev = out.at(-1);
      // Under a header line there is a row before this one; a line with no district carries on from it.
      if (districtCol >= 0 && !cells[districtCol] && prev && prev !== headerLine) {
        cells.forEach((c, k) => {
          if (c) prev[k] = prev[k] ? `${prev[k]} ${c}` : c;
        });
      } else out.push(cells);
    }
  }
  return out;
}

function decode(t: string) {
  try {
    return decodeURIComponent(t);
  } catch {
    return t;
  }
}

type Word = { x: number; y: number; w: number; text: string };

/** Words whose heights are within a small step make one line, left to right; neighbours are joined. */
export function groupLines(words: Word[]): Word[][] {
  const sorted = [...words].filter((w) => w.text.trim()).sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: Word[][] = [];
  for (const w of sorted) {
    const line = lines.at(-1);
    if (line && Math.abs(line[0]!.y - w.y) < 0.35) line.push(w);
    else lines.push([w]);
  }
  return lines.map((l) => {
    l.sort((a, b) => a.x - b.x);
    // Letters or words of one cell that the PDF stored apart: join when the gap is small.
    const merged: Word[] = [];
    for (const w of l) {
      const last = merged.at(-1);
      if (last && w.x - (last.x + last.w) < 0.4) {
        last.text = `${last.text}${w.x - (last.x + last.w) > 0.12 ? ' ' : ''}${w.text}`;
        last.w = w.x + w.w - last.x;
      } else merged.push({ ...w });
    }
    return merged;
  });
}

function splitHeader(line: Word[]) {
  const keys = line.map((w) => (isCounter(w.text) ? null : headingKey(w.text)));
  if (
    !isHeader(
      line.map((w) => w.text),
      keys,
    )
  )
    return null;
  return { starts: line.map((w) => w.x), keys, texts: line.map((w) => w.text) };
}

// ───────────────────────── reading values ─────────────────────────

export interface District {
  slug: string;
  name: string;
}

export interface ParsedRow {
  line: number;
  name: string;
  district: string;
  input: AdminSchoolInput | null;
  errors: string[];
  warnings: string[];
}

const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

type Levels = NonNullable<AdminSchoolInput['levels']>;
export function readLevels(s: string): Levels {
  const t = s.toLowerCase();
  const out = new Set<Levels[number]>();
  if (/nursery|kinder|\bkg\b|pre-?primary|day ?care|\becd\b|baby|top class/.test(t)) out.add('KINDERGARTEN');
  if (/primary|\bple\b|\bp\.? ?[1-7]\b/.test(t.replace(/pre-?primary/g, ''))) out.add('PRIMARY');
  if (/o[\s.-]*level|ordinary|\buce\b|\bs\.? ?[1-4]\b/.test(t)) out.add('O_LEVEL');
  if (/a[\s.-]*level|advanced|\buace\b|\bs\.? ?[56]\b/.test(t)) out.add('A_LEVEL');
  // "Secondary" with no O / A: O-Level (the admin can add A-Level on the school page).
  if (/secondary|high school|college/.test(t) && !out.has('O_LEVEL') && !out.has('A_LEVEL'))
    out.add('O_LEVEL');
  return [...out];
}

export function readBoarding(s: string): NonNullable<AdminSchoolInput['boardingType']> | null {
  const t = s.toLowerCase();
  const day = /\bday\b/.test(t);
  const board = /board/.test(t);
  if (/both|mixed/.test(t) || (day && board)) return 'BOTH';
  if (board) return 'BOARDING';
  if (day) return 'DAY';
  return null;
}

export function readGender(s: string): AdminSchoolInput['gender'] {
  const t = s.toLowerCase();
  const girls = /girl|female|ladies/.test(t);
  const boys = /\bboy|male\b/.test(t.replace(/female/g, ''));
  if (girls && !boys) return 'GIRLS';
  if (boys && !girls) return 'BOYS';
  return 'MIXED';
}

type Curricula = NonNullable<AdminSchoolInput['curricula']>;
export function readCurricula(s: string): Curricula {
  const t = s.toLowerCase();
  const out = new Set<Curricula[number]>();
  const listed = answers.curriculum(s);
  if (listed) return curriculaOf(listed);
  if (/uneb|\bnational|uganda|local|ncdc/.test(t)) out.add('UNEB');
  if (/cambridge|igcse|british/.test(t)) out.add('CAMBRIDGE');
  if (/oxford|oxyford/.test(t)) out.add('OXFORD');
  if (/\bib\b|baccalaureate/.test(t)) out.add('IB');
  if (!out.size && t.trim()) out.add('OTHER');
  return out.size ? [...out] : ['UNEB'];
}

export function readReligion(s: string): AdminSchoolInput['religion'] {
  const t = s.toLowerCase();
  if (!t.trim()) return null;
  const listed = answers.faith(s);
  if (listed) return listed;
  if (/catholic|\brc\b|roman/.test(t)) return 'CATHOLIC';
  if (/anglican|church of uganda|\bc\.?o\.?u\b|protestant/.test(t)) return 'ANGLICAN';
  if (/islam|muslim|moslem/.test(t)) return 'ISLAMIC';
  if (/\bsda\b|adventist/.test(t)) return 'SDA';
  if (/pentecost|born again|evangel/.test(t)) return 'PENTECOSTAL';
  if (/non|none|secular|inter|universal/.test(t)) return 'NON_DENOMINATIONAL';
  if (/christian/.test(t)) return 'CHRISTIAN';
  return 'OTHER';
}

export function readOwnership(s: string): AdminSchoolInput['ownership'] {
  const listed = answers.ownership(s);
  if (listed) return listed;
  const t = s.toLowerCase();
  if (/aided/.test(t)) return 'GOVERNMENT_AIDED';
  if (/gov|public|state|\buse\b|\bupe\b/.test(t)) return 'GOVERNMENT';
  if (/church/.test(t)) return 'CHURCH_OWNED';
  if (/cultural/.test(t)) return 'CULTURAL_INSTITUTION';
  if (/communit/.test(t)) return 'COMMUNITY';
  if (/private/.test(t)) return 'PRIVATE';
  return null;
}

/** "450,000" / "UGX 450k" / "1.2m" / "450,000 - 800,000" → the amounts, in whole UGX. */
export function readAmounts(s: string): number[] {
  const out: number[] = [];
  for (const m of s.toLowerCase().matchAll(/(\d[\d,. ]*\d|\d)\s*(k|m|million)?\b/g)) {
    const raw = m[1]!.replace(/[ ,]/g, '');
    let n = Number(raw);
    if (!Number.isFinite(n)) continue;
    if (m[2] === 'k') n *= 1_000;
    else if (m[2]) n *= 1_000_000;
    n = Math.round(n);
    if (n >= 1_000 && n <= 20_000_000) out.push(n);
  }
  return out;
}

const normDistrict = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(district|city|municipality|town|council)\b/g, '')
    .replace(/[^a-z]/g, '');

export function findDistrict(s: string, districts: District[]): District | null {
  const t = normDistrict(s);
  if (!t) return null;
  return (
    districts.find((d) => normDistrict(d.name) === t || d.slug.replace(/-/g, '') === t) ??
    // "Kampala Central", "Wakiso (Kira)": the first district named in the cell.
    districts.find((d) => {
      const n = normDistrict(d.name);
      return n.length >= 4 && t.startsWith(n);
    }) ??
    null
  );
}

/** One table row → a school ready to add, or the reasons it cannot be added. */
export function readRow(
  line: number,
  columns: (Key | null)[],
  cells: string[],
  districts: District[],
  year: number,
): ParsedRow {
  const v = (k: Key) => clean(columns.map((c, i) => (c === k ? cells[i] : '')).find(Boolean));
  const errors: string[] = [];
  const warnings: string[] = [];
  const name = v('name').replace(/^\d+[.)]\s+/, ''); // "1. St Mary's" → "St Mary's"
  const districtText = v('district');
  const district = findDistrict(districtText, districts);
  if (!name) errors.push('No school name');
  if (!districtText) errors.push('No district');
  else if (!district) errors.push(`District “${districtText}” not found`);

  // The lists of the owner's form: a type stands for levels, a category for day / boarding and boys / girls.
  const type = answers.type(v('type'));
  const category = answers.category(v('category'));
  let levels = readLevels(v('levels') || v('type'));
  if (!levels.length) levels = readLevels(name); // "St Mary's Primary School"
  if (!levels.length && !type) errors.push('No level (Nursery, Primary, O-Level or A-Level)');

  let boardingType = category
    ? categoryParts(category).boardingType
    : readBoarding(v('boarding') || v('category'));
  if (!boardingType) {
    boardingType = v('feesBoarding') ? (v('feesDay') ? 'BOTH' : 'BOARDING') : 'DAY';
    if (!v('feesBoarding') && !category) warnings.push('Day or boarding not given: set to Day');
  }

  const PHONES = {
    phone: 'Phone',
    whatsapp: 'WhatsApp',
    bursarPhone: 'Bursar’s phone',
    directorPhone: 'Director’s phone',
  };
  const numbers = (raw: string) => raw.split(/[/,;]| or /).flatMap((part) => normalizeUgPhone(part) ?? []);
  const contact = (k: keyof typeof PHONES) => {
    const raw = v(k);
    if (!raw) return null;
    const first = numbers(raw)[0];
    if (first) return first;
    warnings.push(`${PHONES[k]} “${raw}” is not a Ugandan number: left out`);
    return null;
  };

  const fees: AdminSchoolInput['fees'] = [];
  const day = readAmounts(v('feesDay'))[0];
  const board = readAmounts(v('feesBoarding'))[0];
  const any = readAmounts(v('fees'))[0];
  const high = readAmounts(v('feesHigh'))[0];
  if (day)
    fees.push({ classLabel: 'All classes', boardingType: 'DAY', tuitionUGX: day, requirementsUGX: null });
  if (board)
    fees.push({
      classLabel: 'All classes',
      boardingType: 'BOARDING',
      tuitionUGX: board,
      requirementsUGX: null,
    });
  const kind = boardingType === 'BOARDING' ? ('BOARDING' as const) : ('DAY' as const);
  const one = (classLabel: string, tuitionUGX: number) =>
    fees.push({ classLabel, boardingType: kind, tuitionUGX, requirementsUGX: null });
  if (!day && !board && any && high && any !== high) {
    one('Lowest class', Math.min(any, high));
    one('Highest class', Math.max(any, high));
  } else if (!day && !board && (any || high)) one('All classes', (any || high)!);
  if ((v('fees') || v('feesDay') || v('feesBoarding')) && !fees.length)
    warnings.push('Fees not read (write them like 450,000)');

  const email = v('email').split(/[\s,;/]+/)[0] ?? '';
  const website = v('website');
  const raw = {
    name,
    districtSlug: district?.slug ?? '',
    type,
    category,
    levels,
    boardingType,
    gender: readGender(v('gender') || v('category') || name),
    curricula: readCurricula(v('curricula')),
    religion: readReligion(v('religion')),
    ownership: readOwnership(v('ownership')),
    address: v('address') || null,
    phone: contact('phone'),
    // Two numbers in the cell "Phone": both are kept (owner, 2026-12-30).
    otherPhones: [...new Set([...numbers(v('phone')).slice(1), ...numbers(v('otherPhones'))])].slice(0, 5),
    bursarPhone: contact('bursarPhone'),
    directorPhone: contact('directorPhone'),
    bursariesNote: v('bursariesNote').slice(0, 255) || null,
    unebCentre: v('unebCentre').slice(0, 60) || null,
    unebCentreNo: v('unebCentreNo').slice(0, 20) || null,
    unebRanking: v('unebRanking').slice(0, 60) || null,
    subjectsOLevel: answers.list(v('subjectsOLevel'), 40),
    combinationsALevel: answers.list(v('combinationsALevel'), 40),
    combType: answers.combType(v('combType')),
    vocationalStatus: answers.vocational(v('vocationalStatus')),
    vocationalSubjects: answers.list(v('vocationalSubjects'), 30),
    whatsapp: contact('whatsapp'),
    email: /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email) ? email : null,
    website: /^(https?:\/\/)?[\w-]+(\.[\w-]+)+/i.test(website) ? website : null,
    lat: v('lat') || null,
    lng: v('lng') || null,
    foundedYear: v('foundedYear').match(/\b(1[89]\d\d|20\d\d)\b/)?.[1] ?? null,
    studentsCount: readAmountsLoose(v('studentsCount')),
    registrationNo: v('registrationNo').slice(0, 60) || null,
    description: v('description') || null,
    facilities: [],
    otherFacilities: answers.list(v('facilities'), 20),
    feeYear: fees.length ? year : undefined,
    fees,
  };
  if (v('otherPhones') && !numbers(v('otherPhones')).length)
    warnings.push(`Other phones “${v('otherPhones')}” left out`);
  if (v('email') && !raw.email) warnings.push(`Email “${v('email')}” left out`);
  if (website && !raw.website) warnings.push(`Website “${website}” left out`);

  if (errors.length) return { line, name, district: districtText, input: null, errors, warnings };
  const parsed = adminSchoolSchema.safeParse(raw);
  if (!parsed.success)
    return {
      line,
      name,
      district: districtText,
      input: null,
      errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'Row'}: ${i.message}`),
      warnings,
    };
  return { line, name, district: district!.name, input: parsed.data, errors, warnings };
}

function readAmountsLoose(s: string): number | null {
  const n = Number(s.replace(/[ ,]/g, '').match(/\d+/)?.[0]);
  return Number.isFinite(n) && n > 0 && n <= 200_000 ? n : null;
}
