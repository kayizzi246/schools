import ExcelJS from 'exceljs';
import {
  CATEGORY_OPTIONS,
  COMB_TYPES,
  CURRICULUM_OPTIONS,
  FAITH_OPTIONS,
  OWNERSHIP_OPTIONS,
  SCHOOL_TYPES,
  VOCATIONAL_STATUSES,
  label,
} from '@edu/shared';
import type { District } from './school-import';

/**
 * The Excel file the super admin fills in and uploads (owner, 2026-12-21). The upload reads the sheet called "Schools"
 * (linesFromExcel), so that sheet has only the headings; the made-up examples are on a sheet of their own and can
 * never go live. Every heading and every choice in the lists is one that school-import.ts understands (tested).
 */
export const TEMPLATE_COLUMNS: { heading: string; width: number; help: string; choices?: string[] }[] = [
  { heading: 'School name', width: 34, help: 'Needed. The full name of the school.' },
  { heading: 'District', width: 18, help: 'Needed. Choose from the list.' },
  {
    heading: 'School type',
    width: 30,
    help: 'Needed. Choose from the list.',
    choices: SCHOOL_TYPES.map((t) => label(t)),
  },
  {
    heading: 'School category',
    width: 26,
    help: 'Boys, girls or mixed; day or boarding.',
    choices: CATEGORY_OPTIONS.map((o) => o.label),
  },
  {
    heading: 'Curriculum',
    width: 24,
    help: 'Empty means UNEB.',
    choices: CURRICULUM_OPTIONS.map((o) => o.label),
  },
  {
    heading: 'Religion',
    width: 16,
    help: 'Choose from the list.',
    choices: FAITH_OPTIONS.map((o) => o.label),
  },
  {
    heading: 'Ownership',
    width: 20,
    help: 'Choose from the list.',
    choices: OWNERSHIP_OPTIONS.map((o) => o.label),
  },
  { heading: 'Address', width: 30, help: 'Village, road or area' },
  { heading: 'Phone', width: 16, help: 'The head teacher’s. Parents see it. Like 0772123456' },
  { heading: 'Bursar’s phone', width: 16, help: 'Private.' },
  { heading: 'Director’s phone', width: 16, help: 'Private.' },
  { heading: 'WhatsApp', width: 16, help: 'Like 0772123456' },
  { heading: 'Email', width: 26, help: 'One address' },
  { heading: 'Website', width: 24, help: 'Like www.school.ug' },
  { heading: 'Lowest fees (UGX)', width: 19, help: 'For one term, only the number: 450000' },
  { heading: 'Highest fees (UGX)', width: 19, help: 'For one term, only the number: 900000' },
  { heading: 'Bursaries', width: 26, help: 'Like: Half bursaries' },
  { heading: 'UNEB centre', width: 20, help: 'The name of the centre' },
  { heading: 'UNEB centre no', width: 16, help: 'Like U0001' },
  { heading: 'UNEB ranking', width: 16, help: 'As you know it' },
  { heading: 'Subjects', width: 34, help: 'With commas: English, Physics' },
  { heading: 'Combinations', width: 24, help: 'With commas: PCM, HEG' },
  {
    heading: 'Combination type',
    width: 20,
    help: 'Choose from the list.',
    choices: COMB_TYPES.map((t) => label(t)),
  },
  {
    heading: 'Vocational',
    width: 18,
    help: 'Choose from the list.',
    choices: VOCATIONAL_STATUSES.map((t) => label(t)),
  },
  { heading: 'Vocational subjects', width: 30, help: 'With commas' },
];

/** Made-up schools, for the "Example" sheet. */
const EXAMPLES: (string | number)[][] = [
  [
    'Example Hill Primary School',
    'Wakiso',
    'Nursery & Primary',
    'Mixed Day and Boarding',
    'UNEB',
    'Anglican',
    'Private',
    'Kira Road, Kira',
    '0772123456',
    '0772123457',
    '0772123458',
    '0772123456',
    'info@example.com',
    'www.example.com',
    450000,
    900000,
    'Half bursaries',
  ],
  [
    'Example Girls Secondary School',
    'Mukono',
    'Secondary School - O and A Level',
    'Girls Boarding',
    'UNEB & Cambridge',
    'Catholic',
    'Church-Owned',
    'Seeta',
    '0752123456',
    '',
    '',
    '',
    '',
    '',
    1200000,
    1200000,
    '',
    'Example Girls',
    'U0000',
    '',
    'English, Mathematics, Physics',
    'PCM, PCB',
    'Arts and Sciences',
  ],
  // Only what is needed.
  ['Example Junior School', 'Gulu', 'Primary School'],
];

const LAST_ROW = 1001; // the upload takes at most 1,000 schools
const GREEN = 'FF14532D';

export async function schoolTemplate(districts: Pick<District, 'name'>[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const main = wb.addWorksheet('Schools', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
  const example = wb.addWorksheet('Example', { views: [{ state: 'frozen', ySplit: 1 }] });
  const help = wb.addWorksheet('Help');
  const lists = wb.addWorksheet('Lists');

  for (const ws of [main, example]) {
    ws.columns = TEMPLATE_COLUMNS.map((c) => ({ header: c.heading, width: c.width }));
    const head = ws.getRow(1);
    head.height = 24;
    head.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
      cell.alignment = { vertical: 'middle' };
    });
    TEMPLATE_COLUMNS.forEach((c, i) => {
      // Phones as text, or Excel drops the first 0.
      if (/phone|whatsapp/i.test(c.heading)) ws.getColumn(i + 1).numFmt = '@';
      if (/fees/i.test(c.heading)) ws.getColumn(i + 1).numFmt = '#,##0';
    });
  }
  example.addRows(EXAMPLES);

  help.columns = [{ width: 24 }, { width: 90 }];
  help.addRows([
    ['How to use this file'],
    ['1.', 'Fill in the sheet “Schools”: one row for each school. Look at the sheet “Example” first.'],
    ['2.', 'Keep the green headings. Leave a cell empty when you do not know the answer.'],
    ['3.', 'Save the file, then upload it in Dashboard → Upload. You check every row before it goes live.'],
    [],
    ['Column', 'What to write'],
    ...TEMPLATE_COLUMNS.map((c) => [c.heading, c.help]),
  ]);
  for (const n of [1, 6]) help.getRow(n).font = { bold: true, color: { argb: GREEN } };

  // The choices sit on their own sheet: a list written into the cell itself may only have 255 letters.
  const choices = TEMPLATE_COLUMNS.map((c) =>
    c.heading === 'District' ? districts.map((d) => d.name).sort((a, b) => a.localeCompare(b)) : c.choices,
  );
  let col = 0;
  choices.forEach((list, i) => {
    if (!list?.length) return;
    col += 1;
    const heading = TEMPLATE_COLUMNS[i]!.heading;
    lists.getColumn(col).values = [heading, ...list];
    lists.getColumn(col).width = 34;
    const from = lists.getColumn(col).letter;
    for (let r = 2; r <= LAST_ROW; r++)
      main.getCell(r, i + 1).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [`Lists!$${from}$2:$${from}$${list.length + 1}`],
        showErrorMessage: true,
        errorStyle: 'warning', // other ways to write it are often read too
        errorTitle: heading,
        error: 'This is not in the list. Choose from the list to be sure it is read.',
      };
  });
  lists.getRow(1).font = { bold: true };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
