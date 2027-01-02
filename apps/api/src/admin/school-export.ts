import type { Writable } from 'node:stream';
import ExcelJS from 'exceljs';
import type { Prisma } from '@edu/db';
import {
  CATEGORY_OPTIONS,
  CURRICULUM_CHOICES,
  CURRICULUM_OPTIONS,
  FAITH_OPTIONS,
  OWNERSHIP_OPTIONS,
  PLAN_NAMES,
  categoryOf,
  curriculaOf,
  label,
} from '@edu/shared';
import { TEMPLATE_COLUMNS } from './school-template';

/**
 * Every school in one Excel file (owner, 2026-12-30: "download in Excel, fill all the information"). It is the
 * template with the answers filled in, plus some more columns. The super admin fills the empty cells and uploads the
 * same file: the "SchoolsPortal ID" says which school a row is, and only the cells that were changed are saved
 * (AdminSchoolsService.fillFile).
 */
export const exportSelect = {
  id: true,
  schoolNo: true,
  name: true,
  slug: true,
  districtId: true,
  type: true,
  gender: true,
  boardingType: true,
  categoryKnown: true,
  curricula: true,
  religion: true,
  ownership: true,
  address: true,
  phone: true,
  otherPhones: true,
  bursarPhone: true,
  directorPhone: true,
  whatsapp: true,
  email: true,
  website: true,
  bursariesNote: true,
  unebCentre: true,
  unebCentreNo: true,
  unebRanking: true,
  subjectsOLevel: true,
  combinationsALevel: true,
  combType: true,
  vocationalStatus: true,
  vocationalSubjects: true,
  otherFacilities: true,
  description: true,
  foundedYear: true,
  status: true,
  planCode: true,
  freeFeatures: true,
  avgRating: true,
  reviewCount: true,
  district: { select: { name: true } },
  facilities: { select: { name: true }, orderBy: { name: 'asc' } },
  fees: { select: { year: true, tuitionUGX: true } },
  _count: { select: { photos: true, memberships: true } },
} satisfies Prisma.SchoolSelect;
export type ExportSchool = Prisma.SchoolGetPayload<{ select: typeof exportSelect }>;

type Cell = string | number | null;
const one = (options: readonly { value: string; label: string }[], v: string | null) =>
  v ? (options.find((o) => o.value === v)?.label ?? label(v)) : null;
/** 0772123456, as people type it. */
const local = (p: string | null) => p?.replace(/^\+256(?=\d{9}$)/, '0') ?? null;
const listed = (xs: string[]) => xs.join(', ') || null;
const curriculum = (codes: string[]) => {
  const key = (xs: string[]) => [...xs].sort().join();
  const c = CURRICULUM_CHOICES.find((x) => key(curriculaOf(x)) === key(codes));
  return c ? one(CURRICULUM_OPTIONS, c) : listed(codes.map((x) => label(x)));
};
const fees = (s: ExportSchool, pick: (...n: number[]) => number) => {
  const year = Math.max(...s.fees.map((f) => f.year));
  const now = s.fees.filter((f) => f.year === year).map((f) => f.tuitionUGX);
  return now.length ? pick(...now) : null;
};

/** The cell of a school under each heading of the template. */
const VALUES: Record<string, (s: ExportSchool) => Cell> = {
  'School name': (s) => s.name,
  District: (s) => s.district.name,
  'School type': (s) => (s.type ? label(s.type) : null),
  'School category': (s) =>
    s.categoryKnown ? one(CATEGORY_OPTIONS, categoryOf(s.gender, s.boardingType)) : null,
  Curriculum: (s) => curriculum(s.curricula),
  Faith: (s) => one(FAITH_OPTIONS, s.religion),
  Ownership: (s) => one(OWNERSHIP_OPTIONS, s.ownership),
  Address: (s) => s.address,
  Phone: (s) => local(s.phone),
  'Bursar’s phone': (s) => local(s.bursarPhone),
  'Director’s phone': (s) => local(s.directorPhone),
  WhatsApp: (s) => local(s.whatsapp),
  Email: (s) => s.email,
  Website: (s) => s.website,
  'Lowest fees (UGX)': (s) => fees(s, Math.min),
  'Highest fees (UGX)': (s) => fees(s, Math.max),
  Bursaries: (s) => s.bursariesNote,
  'UNEB centre': (s) => s.unebCentre,
  'UNEB centre no': (s) => s.unebCentreNo,
  'UNEB ranking': (s) => s.unebRanking,
  Subjects: (s) => listed(s.subjectsOLevel),
  Combinations: (s) => listed(s.combinationsALevel),
  'Combination type': (s) => (s.combType ? label(s.combType) : null),
  Vocational: (s) => (s.vocationalStatus ? label(s.vocationalStatus) : null),
  'Vocational subjects': (s) => listed(s.vocationalSubjects),
};

export interface ExportColumn {
  heading: string;
  width: number;
  choices?: string[];
  /** Only to read: what is typed here is not saved. */
  fixed?: boolean;
  value: (s: ExportSchool, site: string) => Cell;
}
export const ID_HEADING = 'SchoolsPortal ID';
export const EXPORT_COLUMNS: ExportColumn[] = [
  { heading: ID_HEADING, width: 17, fixed: true, value: (s) => s.schoolNo },
  ...TEMPLATE_COLUMNS.flatMap((c): ExportColumn[] => [
    { heading: c.heading, width: c.width, choices: c.choices, value: VALUES[c.heading]! },
    ...(c.heading === 'Phone'
      ? [
          {
            heading: 'Other phones',
            width: 24,
            value: (s: ExportSchool) => listed(s.otherPhones.map((p) => local(p)!)),
          },
        ]
      : []),
  ]),
  {
    heading: 'Facilities',
    width: 34,
    value: (s) => listed([...s.facilities.map((f) => f.name), ...s.otherFacilities]),
  },
  { heading: 'Year started', width: 13, value: (s) => s.foundedYear },
  { heading: 'About', width: 50, value: (s) => s.description },
  { heading: 'Photos', width: 9, fixed: true, value: (s) => s._count.photos },
  {
    heading: 'Rating',
    width: 9,
    fixed: true,
    value: (s) => (s.reviewCount ? Math.round(s.avgRating * 10) / 10 : null),
  },
  { heading: 'Reviews', width: 9, fixed: true, value: (s) => s.reviewCount },
  { heading: 'Plan', width: 11, fixed: true, value: (s) => PLAN_NAMES[s.planCode] },
  { heading: 'Status', width: 11, fixed: true, value: (s) => label(s.status) },
  { heading: 'Claimed', width: 10, fixed: true, value: (s) => (s._count.memberships ? 'Yes' : 'No') },
  { heading: 'Link', width: 46, fixed: true, value: (s, site) => `${site}/schools/${s.slug}` },
];

/** Just the schools and how to reach them (owner, 2027-01-02: "download all schools and numbers"). */
const NUMBERS = [
  'School name',
  'District',
  'Address',
  'Phone',
  'Other phones',
  'Bursar’s phone',
  'Director’s phone',
  'WhatsApp',
  'Email',
  'Status',
  'Claimed',
];
export const NUMBER_COLUMNS = [ID_HEADING, ...NUMBERS].map((h) =>
  EXPORT_COLUMNS.find((c) => c.heading === h)!,
);

const GREEN = 'FF14532D';
const GREY = 'FF5B6774';
/** exceljs has it, its types do not: one rule for a whole column. */
type WithRules = { dataValidations: { add(range: string, rule: ExcelJS.DataValidation): void } };

/** Writes the file row by row, so 20,000 schools do not have to fit in memory at once. */
export async function writeSchools(
  out: Writable,
  pages: AsyncIterable<ExportSchool[]>,
  total: number,
  districts: string[],
  site: string,
  columns: ExportColumn[] = EXPORT_COLUMNS,
) {
  const wb = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: out,
    useStyles: true,
    useSharedStrings: false,
  });
  const main = wb.addWorksheet('Schools', { views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }] });
  main.columns = columns.map((c) => ({
    header: c.heading,
    width: c.width,
    // Phones as text, or Excel drops the first 0.
    style: {
      numFmt: /phone|whatsapp/i.test(c.heading) ? '@' : /fees/i.test(c.heading) ? '#,##0' : 'General',
    },
  }));
  const head = main.getRow(1);
  head.height = 24;
  columns.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.fixed ? GREY : GREEN } };
    cell.alignment = { vertical: 'middle' };
  });
  head.commit();
  main.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };

  const choices = columns.map((c) => (c.heading === 'District' ? districts : c.choices));
  const lists = choices.filter((l) => l?.length) as string[][];
  let n = 0;
  choices.forEach((list, i) => {
    if (!list?.length) return;
    const from = main.getColumn(++n).letter;
    const to = main.getColumn(i + 1).letter;
    (main as unknown as WithRules).dataValidations.add(`${to}2:${to}${total + 200}`, {
      type: 'list',
      allowBlank: true,
      formulae: [`Lists!$${from}$2:$${from}$${list.length + 1}`],
      showErrorMessage: true,
      errorStyle: 'warning',
      errorTitle: columns[i]!.heading,
      error: 'This is not in the list. Choose from the list to be sure it is read.',
    });
  });

  for await (const page of pages)
    for (const s of page) main.addRow(columns.map((c) => c.value(s, site))).commit();
  main.commit();

  const help = wb.addWorksheet('Help');
  help.columns = [{ width: 100 }];
  for (const line of [
    'Fill in the empty cells on the sheet “Schools”. You can also correct what is there.',
    'Save the file, then upload it: Dashboard → Schools → Upload.',
    'Only the cells you changed are saved. An empty cell never removes anything.',
    `Do not change the ${ID_HEADING}: it says which school the row is. A new row without it is a new school.`,
    'The grey columns are only to read. A school with its own team is not changed.',
    'Fees are saved only for a school that has none yet. Change the others on the school’s own page.',
  ])
    help.addRow([line]).commit();
  help.commit();

  const sheet = wb.addWorksheet('Lists');
  sheet.columns = lists.map(() => ({ width: 34 }));
  const headings = columns.filter((_, i) => choices[i]?.length).map((c) => c.heading);
  sheet.addRow(headings).commit();
  for (let r = 0; r < Math.max(...lists.map((l) => l.length)); r++)
    sheet.addRow(lists.map((l) => l[r] ?? null)).commit();
  sheet.commit();
  await wb.commit();
}
