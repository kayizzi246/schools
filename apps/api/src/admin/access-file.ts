import type MDBReader from 'mdb-reader';
import {
  CATEGORY_OPTIONS,
  COMB_TYPES,
  COURSE_AWARDS,
  COURSE_CATEGORIES,
  COURSE_DURATIONS,
  CURRICULUM_OPTIONS,
  DISTRICTS,
  FAITH_OPTIONS,
  INSTITUTE_CATEGORIES,
  INSTITUTE_TYPES,
  OWNERSHIP_OPTIONS,
  SCHOOL_TYPES,
  STUDY_FORMATS,
  STUDY_PROGRAMMES,
  VOCATIONAL_STATUSES,
  categoryParts,
  curriculaOf,
  instituteLabel,
  institutionGroup,
  isArtsCombination,
  label,
  levelsOfType,
  normalizeUgPhone,
  typeAsksLevels,
  type SchoolLevel,
  niceName,
} from '@edu/shared';

/**
 * Reads the owner's Access file (.accdb / .mdb; owner, 2026-12-28): schools, institutes and courses, with every answer
 * turned into the code the site uses for it. Only the tables named here are opened: the file also has the logins of
 * the Access program, which are never read. Nothing here touches the database.
 */

type Row = Record<string, unknown>;

export interface FileSchool {
  /** SchoolID of the file. Ours start at 20001, so the two never meet. */
  schoolNo: number;
  data: {
    name: string;
    type: (typeof SCHOOL_TYPES)[number] | null;
    levels: SchoolLevel[];
    boardingType: 'DAY' | 'BOARDING' | 'BOTH';
    gender: 'MIXED' | 'GIRLS' | 'BOYS';
    categoryKnown: boolean;
    curricula: ('UNEB' | 'CAMBRIDGE' | 'OXFORD' | 'IB' | 'OTHER')[];
    religion: (typeof FAITH_OPTIONS)[number]['value'] | null;
    ownership: (typeof OWNERSHIP_OPTIONS)[number]['value'] | null;
    address: string | null;
    phone: string | null;
    bursarPhone: string | null;
    directorPhone: string | null;
    email: string | null;
    website: string | null;
    bursariesNote: string | null;
    unebCentre: string | null;
    unebCentreNo: string | null;
    unebRanking: string | null;
    subjectsOLevel: string[];
    combinationsALevel: string[];
    combinationsArts: string[];
    combType: (typeof COMB_TYPES)[number] | null;
    vocationalStatus: (typeof VOCATIONAL_STATUSES)[number] | null;
    vocationalSubjects: string[];
  };
  district: string | null;
  fees: { classLabel: string; tuitionUGX: number }[];
}

export interface FileCourse {
  programId: number;
  name: string;
  code: string | null;
  category: (typeof COURSE_CATEGORIES)[number] | null;
  award: (typeof COURSE_AWARDS)[number];
  duration: (typeof COURSE_DURATIONS)[number] | null;
  studyModes: (typeof STUDY_PROGRAMMES)[number]['value'][];
  /** 0 = not in the file; the site says "Ask for tuition". */
  tuition: number;
  entryRequirements: string | null;
  description: string | null;
  careers: string | null;
  remarks: string | null;
}

export interface FileInstitute {
  instituteNo: number;
  data: {
    name: string;
    type: 'UNIVERSITY' | 'COLLEGE' | 'TECHNICAL';
    instituteType: string | null;
    category: string | null;
    ownership: FileSchool['data']['ownership'];
    address: string | null;
    phone: string | null;
    registrarPhone: string | null;
    vcPhone: string | null;
    deanPhone: string | null;
    email: string | null;
    website: string | null;
    academicUnits: string[];
    awards: string[];
  };
  district: string | null;
  courses: FileCourse[];
}

export interface LeftOut {
  name: string;
  reason: 'No district' | 'Twice in the file' | 'No name' | 'More than one page here has this name';
}
export interface AccessFile {
  schools: FileSchool[];
  institutes: FileInstitute[];
  leftOut: LeftOut[];
}

// ───────────────────────── small readers ─────────────────────────

/** One line, plain quotes and dashes, no double spaces. */
export const clean = (v: unknown): string =>
  String(v ?? '')
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
const text = (v: unknown, max = 200) => clean(v).slice(0, max).trim() || null;

/** For comparing words: lower case, no accents, dots or signs; "&" is "and". */
export const norm = (v: unknown): string =>
  clean(v)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/&/g, ' and ')
    .replace(/['.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** The same school under two spellings: "St. Mary's P/S" and "Saint Marys Primary School". */
export const sameName = (v: unknown): string =>
  ` ${norm(clean(v).replace(/\bp\s?[/.]\s?s\b\.?/gi, 'primary school'))} `
    .replace(/ ps /g, ' primary school ')
    .replace(/ sss? /g, ' secondary school ')
    .replace(/ st /g, ' saint ')
    .trim();

/** One school under its different spellings: "Seeta H.S", "SEETA HIGH SCHOOL". */
export const nameKey = (name: string): string =>
  ` ${sameName(name)} `
    .replace(/ h s(?= )/g, ' high school')
    .replace(/ s s s?(?= )/g, ' secondary school')
    .replace(/ (sec|sen sec|senior secondary)(?= )/g, ' secondary')
    .replace(/ (sch|scho|schoo)(?= )/g, ' school')
    .replace(/ p s(?= )/g, ' primary school')
    .replace(/ hs(?= )/g, ' high school')
    .replace(/ school(?= )/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const list = (v: unknown, max = 60): string[] =>
  [
    ...new Set(
      String(v ?? '')
        // Commas and semicolons, but not the ones inside brackets.
        .split(/[;,\n](?![^(]*\))/)
        .map((x) => clean(x).replace(/\.$/, '').slice(0, 60))
        .filter(Boolean),
    ),
  ].slice(0, max);

/** The file keeps school phones as numbers, so the first 0 is gone; text cells can hold several. */
export function phoneOf(v: unknown): string | null {
  if (typeof v === 'number') return normalizeUgPhone(String(v));
  for (const part of String(v ?? '').split(/[;,/]/)) {
    const p = normalizeUgPhone(part.trim());
    if (p) return p;
  }
  return null;
}
const emailOf = (v: unknown) => {
  const e = clean(v).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e) ? e : null;
};
const websiteOf = (v: unknown) => {
  // Access keeps links as "text#address#".
  const raw = clean(v)
    .split('#')
    .find((x) => /\.[a-z]{2,}/i.test(x));
  if (!raw || /\s/.test(raw)) return null;
  const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return URL.canParse(url) ? url : null;
};
/** Money comes as "270000.0000"; 0 means nobody filled it in. */
const money = (v: unknown) => {
  const n = Math.round(Number(String(v ?? '').replace(/[,\s]/g, '')));
  return n > 0 && n <= 20_000_000 ? n : 0;
};

type Words<T> = Map<string, T>;
const words = <T extends string>(
  codes: readonly T[],
  say: (c: T) => string,
  also: Record<string, NoInfer<T>> = {},
): Words<T> =>
  new Map([
    ...codes.map((c) => [norm(say(c)), c] as [string, T]),
    ...(Object.entries(also) as [string, T][]),
  ]);
const options = <T extends string>(
  o: readonly { value: T; label: string }[],
  also: Record<string, NoInfer<T>> = {},
): Words<T> =>
  new Map([
    ...o.map((x) => [norm(x.label), x.value] as [string, T]),
    ...(Object.entries(also) as [string, T][]),
  ]);
const find = <T>(m: Words<T>, v: unknown): T | null => m.get(norm(v)) ?? null;

// The drop-downs of the file, with the spelling mistakes in them.
const TYPE = words(SCHOOL_TYPES, label);
const CATEGORY = options(CATEGORY_OPTIONS, {
  'mixed days': 'MIXED_DAY',
  'grils day and boarding': 'GIRLS_DAY_BOARDING',
  'grils boarding': 'GIRLS_BOARDING',
});
const FAITH = options(FAITH_OPTIONS, {
  angalican: 'ANGLICAN',
  pentacostal: 'PENTECOSTAL',
  islamic: 'ISLAMIC',
  other: 'OTHER',
});
const CURRICULUM = options(CURRICULUM_OPTIONS, {
  'international oxyford': 'INTL_OXFORD',
  'uneb and oxyford': 'UNEB_OXFORD',
});
const OWNERSHIP = options(OWNERSHIP_OPTIONS, { community: 'COMMUNITY' });
const COMB = words(COMB_TYPES, label, {
  'arts and sciences': 'ARTS_SCIENCES',
  'arts only': 'ARTS_ONLY',
  'sciences only': 'SCIENCES_ONLY',
  'not applicable': 'NOT_APPLICABLE',
});
const VOCATIONAL = words(VOCATIONAL_STATUSES, label, {
  vocational: 'VOCATIONAL',
  'non vocational': 'NON_VOCATIONAL',
  'not applicable': 'NOT_APPLICABLE',
});
/** "Technical Colleges" and "Technical College" are one type. */
const single = (v: string) =>
  norm(v)
    .replace(/bussiness/g, 'business')
    .replace(/s\b/g, '');
const INSTITUTE_TYPE: Words<(typeof INSTITUTE_TYPES)[number]> = new Map([
  ...INSTITUTE_TYPES.map((c) => [single(instituteLabel('type', c)), c] as const),
  [single('Provisionally Licensed'), 'PROVISIONALLY_LICENSED'] as const,
]);
const INSTITUTE_CATEGORY = words(INSTITUTE_CATEGORIES, (c) => instituteLabel('category', c));
const COURSE_CATEGORY = words(COURSE_CATEGORIES, (c) => instituteLabel('course', c), {
  'fisharies and aquaculture': 'FISHERIES_AQUACULTURE',
});
const AWARD = words(COURSE_AWARDS, (c) => instituteLabel('award', c));
const DURATION = words(COURSE_DURATIONS, (c) => instituteLabel('duration', c), { '1 years': 'YEARS_1' });
const MODE = new Map([...options(STUDY_FORMATS), ...options(STUDY_PROGRAMMES)]);

/** The same answers in an Excel sheet or a PDF (school-import.ts). Null: not one of the list. */
export const answers = {
  type: (v: string) => find(TYPE, v),
  category: (v: string) => find(CATEGORY, v),
  curriculum: (v: string) => find(CURRICULUM, v),
  faith: (v: string) => find(FAITH, v),
  ownership: (v: string) => find(OWNERSHIP, v),
  combType: (v: string) => find(COMB, v),
  vocational: (v: string) => find(VOCATIONAL, v),
  list,
};

// ───────────────────────── districts ─────────────────────────

const PLACES: [string, string][] = [
  ...DISTRICTS.map((d) => [norm(d.name), d.slug] as [string, string]),
  // Spellings and towns that stand for a district.
  ['luwero', 'luweero'],
  ['ssembabule', 'sembabule'],
  ['kabong', 'kaabong'],
  ['adjuman', 'adjumani'],
  ['kapchora', 'kapchorwa'],
  ['fort portal', 'kabarole'],
  ['entebbe', 'wakiso'],
  ['ishaka', 'bushenyi'],
];

/**
 * The district a text names: the last part that names one wins ("Kagulu, Buyende" is Buyende). In one part, the one
 * named last. Whole words only: the file's own column has "Kagulu, Buyende" down as Gulu.
 */
export function districtIn(v: unknown): string | null {
  const parts = clean(v)
    .split(/[,/;]/)
    .map((p) => ` ${norm(p)} `);
  for (const p of parts.reverse()) {
    let best: { at: number; len: number; slug: string } | null = null;
    for (const [name, slug] of PLACES) {
      const at = p.lastIndexOf(` ${name} `);
      if (at >= 0 && (!best || at > best.at || (at === best.at && name.length > best.len)))
        best = { at, len: name.length, slug };
    }
    if (best) return best.slug;
  }
  return null;
}

// ───────────────────────── schools ─────────────────────────

/** For a type that does not tell the levels ("International school") or a blank one: what the name says. */
function levelsInName(name: string): SchoolLevel[] {
  const n = ` ${sameName(name)} `;
  const out: SchoolLevel[] = [];
  if (/ (nursery|kindergarten|infant|daycare|day care|junior|pre school|preschool) /.test(n))
    out.push('KINDERGARTEN');
  if (/ (primary|junior|preparatory|prep) /.test(n)) out.push('PRIMARY');
  if (/ (secondary|high) /.test(n)) out.push('O_LEVEL');
  return out;
}

function schoolOf(r: Row): FileSchool | null {
  const name = niceName(text(r.School_Name, 120) ?? '');
  const schoolNo = Number(r.SchoolID);
  if (!name || !Number.isInteger(schoolNo)) return null;
  const type = find(TYPE, r.School_Type);
  const category = find(CATEGORY, r.School_Category);
  const curriculum = find(CURRICULUM, r.School_Curriculum);
  const combinationsALevel = list(r.Combinations, 40);
  const combType = find(COMB, r.Comb_Type);
  const hint = levelsInName(name);
  const low = money(r.Lower_Fees);
  const high = money(r.Upper_Fees);
  return {
    schoolNo,
    data: {
      name,
      type,
      levels:
        type && !typeAsksLevels(type)
          ? levelsOfType(type, { combinations: combinationsALevel, combType })
          : hint,
      ...(category ? categoryParts(category) : { boardingType: 'DAY' as const, gender: 'MIXED' as const }),
      categoryKnown: Boolean(category),
      curricula: curriculum ? curriculaOf(curriculum) : [],
      religion: find(FAITH, r.School_Faith),
      ownership: find(OWNERSHIP, r.School_Ownership),
      address: text(r.Address),
      phone: phoneOf(r.HM_Phone),
      bursarPhone: phoneOf(r.Bursar_Phone),
      directorPhone: phoneOf(r.Director_Phone),
      email: emailOf(r.Email),
      website: websiteOf(r.Website),
      bursariesNote: text(r.Bursaries),
      unebCentre: text(r.UNEB_Centre, 120),
      unebCentreNo: text(r.Uneb_CentreNo, 40),
      unebRanking: text(r.Uneb_Ranking, 120),
      subjectsOLevel: list(r.Subjects),
      combinationsALevel,
      combinationsArts: combinationsALevel.filter(isArtsCombination),
      combType,
      vocationalStatus: find(VOCATIONAL, r.Vocational),
      vocationalSubjects: list(r.Voc_Subjects),
    },
    // Where the two disagree the address is right (the file's column was filled in by a loose match).
    district: districtIn(r.Address) ?? districtIn(r.School_District),
    fees:
      low && high && low !== high
        ? [
            { classLabel: 'Lowest class', tuitionUGX: Math.min(low, high) },
            { classLabel: 'Highest class', tuitionUGX: Math.max(low, high) },
          ]
        : low || high
          ? [{ classLabel: 'All classes', tuitionUGX: low || high }]
          : [],
  };
}

/**
 * The older sheet "Schools" has schools that never reached TblSchools. TblSchools gave each the number
 * ID + a fixed step; the missing ones get theirs the same way. Phone 2 and 3 went to the bursar and director columns,
 * which are private.
 */
function olderSchools(old: Row[], now: Row[]): Row[] {
  const byId = new Map(now.map((r) => [Number(r.SchoolID), norm(r.School_Name)]));
  const steps = new Map<number, number>();
  const byName = new Map(now.map((r) => [norm(r.School_Name), Number(r.SchoolID)]));
  for (const r of old) {
    const no = byName.get(norm(r['School name']));
    if (no) steps.set(no - Number(r.ID), (steps.get(no - Number(r.ID)) ?? 0) + 1);
  }
  const [step, times] = [...steps].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
  if (times < old.length / 2) return []; // the two sheets do not belong together
  return old
    .filter((r) => !byId.has(Number(r.ID) + step))
    .map((r) => ({
      SchoolID: Number(r.ID) + step,
      School_Name: r['School name'],
      School_Type: r.Type,
      School_Curriculum: 'UNEB',
      School_District: r.District,
      Address: r['Location (Locality)'],
      HM_Phone: r['Phone 1'],
      Bursar_Phone: r['Phone 2'],
      Director_Phone: r['Phone 3'],
      Lower_Fees: r['Lowest fees (UGX)'],
      Upper_Fees: r['Highest fees (UGX)'],
    }));
}

/** Rows of one place with one name and no second phone number are one school typed twice. */
function once<T extends { district: string | null; data: { name: string; phone: string | null } }>(
  rows: T[],
  leftOut: LeftOut[],
): T[] {
  const seen = new Map<string, Set<string>>();
  const out: T[] = [];
  // Rows with a phone first, so the fuller of the two stays.
  for (const r of [...rows].sort((a, b) => Number(Boolean(b.data.phone)) - Number(Boolean(a.data.phone)))) {
    const key = `${sameName(r.data.name)}|${r.district}`;
    const phones = seen.get(key);
    if (phones && (!r.data.phone || phones.has(r.data.phone))) {
      leftOut.push({ name: r.data.name, reason: 'Twice in the file' });
      continue;
    }
    seen.set(key, (phones ?? new Set()).add(r.data.phone ?? ''));
    out.push(r);
  }
  return out;
}

// ───────────────────────── institutes and courses ─────────────────────────

/** The name says it better than the column: "Bachelor of Science…" is down as a Masters in the file. */
function awardOf(p: Row): FileCourse['award'] | null {
  const n = norm(p.Program_Name);
  if (/^(bachelor|bsc|ba) /.test(n)) return 'BACHELORS';
  if (/^(masters?|msc|mba) /.test(n)) return 'MASTERS';
  if (/^(higher|advanced) diploma /.test(n)) return 'HIGHER_DIPLOMA';
  if (/^(national )?diploma /.test(n)) return 'DIPLOMA_AWARD';
  if (/^(national )?certificate /.test(n)) return 'CERTIFICATE_AWARD';
  return find(AWARD, p.Program_Award);
}

function courseOf(p: Row, link: Row = {}): FileCourse | null {
  const name = niceName(text(p.Program_Name, 160) ?? '');
  const award = awardOf(p);
  const duration = find(DURATION, link.Program_Duration) ?? find(DURATION, p.Program_Duration);
  if (!name || !award) return null;
  const mode = find(MODE, link.Study_Program);
  return {
    programId: Number(p.ProgramID),
    name,
    code: text(link.Course_Code, 30) ?? text(p.Program_Code, 30),
    category: find(COURSE_CATEGORY, p.Program_Category),
    award,
    duration,
    studyModes: mode ? [mode] : [],
    tuition: money(link.Program_Fees),
    entryRequirements: text(p.Entry_Requirements, 2000),
    description: text(p.Program_Description, 4000),
    careers: text(p.Employment_Prospects, 2000),
    remarks: text(link.Remarks, 500),
  };
}

/** One row per course: the file repeats a course for every way it is taught. */
function addCourse(to: FileCourse[], c: FileCourse | null) {
  if (!c) return;
  const same = to.find((x) => x.programId === c.programId);
  if (!same) return void to.push(c);
  same.studyModes = [...new Set([...same.studyModes, ...c.studyModes])];
  same.tuition = same.tuition && c.tuition ? Math.min(same.tuition, c.tuition) : same.tuition || c.tuition;
}

function instituteOf(r: Row): FileInstitute | null {
  const name = niceName(text(clean(r.Institute_Name).replace(/\s*-$/, ''), 120) ?? '');
  const instituteNo = Number(r.InstituteID);
  if (!name || !Number.isInteger(instituteNo)) return null;
  const type = INSTITUTE_TYPE.get(single(String(r.Institute_Type ?? ''))) ?? null;
  return {
    instituteNo,
    data: {
      name,
      type: (type && institutionGroup(type)) ?? (/universit/i.test(name) ? 'UNIVERSITY' : 'COLLEGE'),
      instituteType: type,
      category: find(INSTITUTE_CATEGORY, r.Category),
      // "PUBLIC" in capitals is on every row of whole types, private ones too: filled in for all, so not an answer.
      ownership: r.Institute_Ownership === 'PUBLIC' ? null : find(OWNERSHIP, r.Institute_Ownership),
      address: text(r.Address),
      phone: phoneOf(r.Inquiries_Phone),
      registrarPhone: phoneOf(r.Registrar_Phone),
      vcPhone: phoneOf(r.VC_Phone),
      deanPhone: phoneOf(r.Dean_Phone),
      email: emailOf(r.Email),
      website: websiteOf(r.Website),
      academicUnits: list(r.Academic_Units),
      awards: list(r.Awards, 20),
    },
    district: districtIn(r.District) ?? districtIn(r.Address) ?? districtIn(name),
    courses: [],
  };
}

function institutes(rows: Row[], programs: Row[], links: Row[]): FileInstitute[] {
  const byId = new Map(programs.map((p) => [Number(p.ProgramID), p]));
  // "NCA/NCAP" is one course with two codes; "C/J" is one code.
  const codes = (v: unknown) =>
    String(v ?? '')
      .replace(/\bC\/J\b/g, 'CJ')
      .split(/[;,/.\n]/)
      .map(norm)
      .filter(Boolean);
  const byCode = new Map(programs.flatMap((p) => codes(p.Program_Code).map((c) => [c, p] as const)));
  return rows.flatMap((r) => {
    const i = instituteOf(r);
    if (!i) return [];
    for (const l of links.filter((x) => Number(x.InstutiteID) === i.instituteNo)) {
      const p = byId.get(Number(l.ProgramID));
      if (p) addCourse(i.courses, courseOf(p, l));
    }
    // "Courses" holds short codes ("NCBC; NCWT"); TblPrograms says what they stand for.
    for (const code of codes(r.Courses)) {
      const p = byCode.get(code);
      if (p) addCourse(i.courses, courseOf(p));
    }
    return [i];
  });
}

// ───────────────────────── the file ─────────────────────────

export const isAccessFile = (buf: Buffer) =>
  buf.length > 24 &&
  buf.readUInt32BE(0) === 0x00010000 &&
  /^Standard (ACE|Jet) DB/.test(buf.subarray(4, 24).toString('latin1'));

/** mdb-reader is an ES module; this is a CommonJS build, and Jest cannot load one by itself. */
const open = (buf: Buffer): MDBReader => {
  const { createRequire } = process.getBuiltinModule('node:module');
  const { default: Reader } = createRequire(__filename)('mdb-reader') as { default: typeof MDBReader };
  return new Reader(buf);
};

/** The rows of the tables we use, by table name. Tables that are not there are empty. */
export type Tables = Record<
  'TblSchools' | 'Schools' | 'TblInstitutes' | 'TblPrograms' | 'TblInstitutes_Programs',
  Row[]
>;

export function tablesOf(buf: Buffer): Tables {
  const db = open(buf);
  const names = new Set(db.getTableNames());
  const rows = (n: string) => (names.has(n) ? (db.getTable(n).getData() as Row[]) : []);
  return {
    TblSchools: rows('TblSchools'),
    Schools: rows('Schools'),
    TblInstitutes: rows('TblInstitutes'),
    TblPrograms: rows('TblPrograms'),
    TblInstitutes_Programs: rows('TblInstitutes_Programs'),
  };
}

export function readTables(t: Tables): AccessFile {
  const leftOut: LeftOut[] = [];
  const placed = <T extends { district: string | null; data: { name: string } }>(r: T | null): T[] => {
    if (!r) return [];
    if (r.district) return [r];
    leftOut.push({ name: r.data.name, reason: 'No district' });
    return [];
  };
  const rows = [...t.TblSchools, ...(t.TblSchools.length ? olderSchools(t.Schools, t.TblSchools) : [])];
  const schools = once(
    rows.flatMap((r) => placed(schoolOf(r))),
    leftOut,
  );
  const inst = institutes(t.TblInstitutes, t.TblPrograms, t.TblInstitutes_Programs);
  return { schools, institutes: once(inst.flatMap(placed), leftOut), leftOut };
}
