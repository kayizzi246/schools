import ExcelJS from 'exceljs';
import {
  linesFromExcel,
  readBoarding,
  readCurricula,
  readGender,
  readLevels,
  readReligion,
  readRow,
  toTable,
} from './school-import';
import { schoolTemplate, TEMPLATE_COLUMNS } from './school-template';

const districts = ['Gulu', 'Mukono', 'Wakiso'].map((name) => ({ name, slug: name.toLowerCase() }));
const choices = (heading: string) => TEMPLATE_COLUMNS.find((c) => c.heading === heading)!.choices!;

async function open() {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await schoolTemplate(districts)) as unknown as ArrayBuffer);
  return wb;
}

describe('school template', () => {
  it('is read by the upload: every heading is used, and there is no school in it yet', async () => {
    const table = toTable(await linesFromExcel(await schoolTemplate(districts)))!;
    expect(table.columns).toEqual([
      'name',
      'district',
      'levels',
      'curricula',
      'boarding',
      'feesDay',
      'feesBoarding',
      'phone',
      'whatsapp',
      'email',
      'website',
      'address',
      'gender',
      'religion',
    ]);
    expect(table.rows).toEqual([]);
  });

  it('has examples that are read without errors or warnings', async () => {
    const wb = await open();
    const lines: string[][] = [];
    wb.getWorksheet('Example')!.eachRow((row) =>
      lines.push(TEMPLATE_COLUMNS.map((_, i) => String(row.getCell(i + 1).value ?? ''))),
    );
    const table = toTable(lines)!;
    const rows = table.rows.map((r) => readRow(r.line, table.columns, r.cells, districts, 2026));
    expect(rows).toHaveLength(3);
    expect(rows.flatMap((r) => r.errors)).toEqual([]);
    expect(rows[1]!.input).toMatchObject({ curricula: ['UNEB', 'CAMBRIDGE'] });
    expect(rows[0]!.warnings).toEqual([]);
    expect(rows[0]!.input).toMatchObject({
      levels: ['KINDERGARTEN', 'PRIMARY'],
      boardingType: 'BOTH',
      phone: '+256772123456',
      religion: 'ANGLICAN',
      fees: [{ tuitionUGX: 450000 }, { tuitionUGX: 900000 }],
    });
  });

  it('offers only choices the upload understands', async () => {
    expect(choices('Level').map((c) => readLevels(c).length)).toEqual([1, 1, 2, 1, 1, 2, 3, 4]);
    expect(choices('Curriculum').map(readCurricula)).toEqual([
      ['UNEB'],
      ['CAMBRIDGE'],
      ['IB'],
      ['UNEB', 'CAMBRIDGE'],
      ['CAMBRIDGE', 'IB'],
    ]);
    expect(choices('Day / Boarding').map(readBoarding)).toEqual(['DAY', 'BOARDING', 'BOTH']);
    expect(choices('Gender').map(readGender)).toEqual(['MIXED', 'BOYS', 'GIRLS']);
    expect(choices('Religion').map(readReligion)).toEqual([
      'CATHOLIC',
      'ANGLICAN',
      'ISLAMIC',
      'SDA',
      'PENTECOSTAL',
      'NON_DENOMINATIONAL',
      'OTHER',
    ]);
    const wb = await open();
    expect(wb.getWorksheet('Schools')!.getCell('B2').dataValidation.formulae).toEqual(['Lists!$A$2:$A$4']);
    expect(wb.getWorksheet('Lists')!.getCell('A4').value).toBe('Wakiso');
  });
});
