import ExcelJS from 'exceljs';
import {
  COMB_TYPES,
  CURRICULUM_CHOICES,
  FAITH_OPTIONS,
  OWNERSHIP_OPTIONS,
  SCHOOL_CATEGORIES,
  SCHOOL_TYPES,
  VOCATIONAL_STATUSES,
  curriculaOf,
} from '@edu/shared';
import { answers } from './access-file';
import {
  linesFromExcel,
  readCurricula,
  readOwnership,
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
      'type',
      'category',
      'curricula',
      'religion',
      'ownership',
      'address',
      'phone',
      'bursarPhone',
      'directorPhone',
      'whatsapp',
      'email',
      'website',
      'fees',
      'feesHigh',
      'bursariesNote',
      'unebCentre',
      'unebCentreNo',
      'unebRanking',
      'subjectsOLevel',
      'combinationsALevel',
      'combType',
      'vocationalStatus',
      'vocationalSubjects',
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
    expect(rows[1]!.input).toMatchObject({
      curricula: ['UNEB', 'CAMBRIDGE'],
      type: 'SECONDARY_O_A_LEVEL',
      category: 'GIRLS_BOARDING',
      combinationsALevel: ['PCM', 'PCB'],
      combType: 'ARTS_SCIENCES',
      unebCentreNo: 'U0000',
      fees: [{ classLabel: 'All classes', boardingType: 'BOARDING', tuitionUGX: 1200000 }],
    });
    expect(rows[0]!.warnings).toEqual([]);
    expect(rows[0]!.input).toMatchObject({
      type: 'NURSERY_PRIMARY',
      category: 'MIXED_DAY_BOARDING',
      phone: '+256772123456',
      bursarPhone: '+256772123457',
      directorPhone: '+256772123458',
      ownership: 'PRIVATE',
      bursariesNote: 'Half bursaries',
      religion: 'ANGLICAN',
      fees: [{ tuitionUGX: 450000 }, { tuitionUGX: 900000 }],
    });
  });

  it('offers only choices the upload understands', async () => {
    expect(choices('School type').map(answers.type)).toEqual([...SCHOOL_TYPES]);
    expect(choices('School category').map(answers.category)).toEqual([...SCHOOL_CATEGORIES]);
    expect(choices('Curriculum').map(readCurricula)).toEqual(CURRICULUM_CHOICES.map(curriculaOf));
    expect(choices('Religion').map(readReligion)).toEqual(FAITH_OPTIONS.map((o) => o.value));
    expect(choices('Ownership').map(readOwnership)).toEqual(OWNERSHIP_OPTIONS.map((o) => o.value));
    expect(choices('Combination type').map(answers.combType)).toEqual([...COMB_TYPES]);
    expect(choices('Vocational').map(answers.vocational)).toEqual([...VOCATIONAL_STATUSES]);
  });

  it('never takes the private numbers for the phone parents see, whatever the order of the columns', () => {
    const table = toTable([
      [
        'SchoolID',
        'Director_Phone',
        'Bursar_Phone',
        'School_Name',
        'School_Type',
        'School_District',
        'HM_Phone',
      ],
      ['7473', '772000001', '772000002', 'Test Hill', 'International school', 'Gulu', '772000003'],
      ['7474', '772000004', '772000005', 'Test Low', 'Secondary School', 'Gulu', ''],
    ])!;
    const [one, two] = table.rows.map((r) => readRow(r.line, table.columns, r.cells, districts, 2026));
    expect(one!.name).toBe('Test Hill');
    expect(one!.input).toMatchObject({
      type: 'INTERNATIONAL_SCHOOL',
      phone: '+256772000003',
      bursarPhone: '+256772000002',
      directorPhone: '+256772000001',
    });
    expect(two!.input).toMatchObject({ phone: null, bursarPhone: '+256772000005' });
  });

  it('has the districts in its list', async () => {
    const wb = await open();
    expect(wb.getWorksheet('Schools')!.getCell('B2').dataValidation.formulae).toEqual(['Lists!$A$2:$A$4']);
    expect(wb.getWorksheet('Lists')!.getCell('A4').value).toBe('Wakiso');
  });
});
