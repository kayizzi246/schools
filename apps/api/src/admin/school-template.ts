import ExcelJS from 'exceljs';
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
    heading: 'Level',
    width: 30,
    help: 'Needed. Choose from the list.',
    choices: [
      'Nursery',
      'Primary',
      'Nursery & Primary',
      'O-Level',
      'A-Level',
      'O-Level & A-Level',
      'Primary, O-Level & A-Level',
      'Nursery, Primary, O-Level & A-Level',
    ],
  },
  {
    heading: 'Curriculum',
    width: 20,
    help: 'Empty means UNEB. Schools with Cambridge or IB also show under “International”.',
    choices: ['UNEB', 'Cambridge', 'IB', 'UNEB & Cambridge', 'Cambridge & IB'],
  },
  {
    heading: 'Day / Boarding',
    width: 18,
    help: 'Empty means Day.',
    choices: ['Day', 'Boarding', 'Day & Boarding'],
  },
  { heading: 'Day fees (UGX)', width: 17, help: 'For one term, only the number: 450000' },
  { heading: 'Boarding fees (UGX)', width: 21, help: 'For one term, only the number: 900000' },
  { heading: 'Phone', width: 16, help: 'Like 0772123456' },
  { heading: 'WhatsApp', width: 16, help: 'Like 0772123456' },
  { heading: 'Email', width: 26, help: 'One address' },
  { heading: 'Website', width: 24, help: 'Like www.school.ug' },
  { heading: 'Address', width: 30, help: 'Village, road or area' },
  { heading: 'Gender', width: 12, help: 'Empty means Mixed.', choices: ['Mixed', 'Boys', 'Girls'] },
  {
    heading: 'Religion',
    width: 20,
    help: 'Choose from the list, or leave empty.',
    choices: ['Catholic', 'Anglican', 'Islamic', 'SDA', 'Pentecostal', 'Non-denominational', 'Other'],
  },
];

/** Made-up schools, for the "Example" sheet. */
const EXAMPLES: (string | number)[][] = [
  [
    'Example Hill Primary School',
    'Wakiso',
    'Nursery & Primary',
    'UNEB',
    'Day & Boarding',
    450000,
    900000,
    '0772123456',
    '0772123456',
    'info@example.com',
    'www.example.com',
    'Kira Road, Kira',
    'Mixed',
    'Anglican',
  ],
  [
    'Example Girls Secondary School',
    'Mukono',
    'O-Level & A-Level',
    'UNEB & Cambridge',
    'Boarding',
    '',
    1200000,
    '0752123456',
    '',
    '',
    '',
    'Seeta',
    'Girls',
    'Catholic',
  ],
  // Only what is needed.
  ['Example Junior School', 'Gulu', 'Primary'],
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
    [
      '3.',
      'Save the file, then upload it in Dashboard → Upload schools. You check every row before it goes live.',
    ],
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
