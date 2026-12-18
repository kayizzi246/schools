import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  findDistrict,
  linesFromPdf,
  readAmounts,
  readBoarding,
  readLevels,
  readRow,
  toTable,
} from './school-import';

const districts = [
  { slug: 'kampala', name: 'Kampala' },
  { slug: 'wakiso', name: 'Wakiso' },
  { slug: 'mukono', name: 'Mukono' },
];

/** A PDF table the way a word processor writes one: words placed at x/y, no table structure. */
async function tablePdf(rows: string[][], xs: number[]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([842, 595]);
  page.drawText('List of schools 2026', { x: 40, y: 560, size: 14, font });
  rows.forEach((r, i) =>
    r.forEach((t, k) => t && page.drawText(t, { x: xs[k]!, y: 520 - i * 18, size: 9, font })),
  );
  return Buffer.from(await doc.save());
}

describe('school import', () => {
  it('reads levels, boarding and amounts the way people write them', () => {
    expect(readLevels('Nursery & Primary')).toEqual(['KINDERGARTEN', 'PRIMARY']);
    expect(readLevels('O-Level and A-Level')).toEqual(['O_LEVEL', 'A_LEVEL']);
    expect(readLevels('Secondary')).toEqual(['O_LEVEL']);
    expect(readLevels('Pre-primary')).toEqual(['KINDERGARTEN']);
    expect(readBoarding('Day and boarding')).toBe('BOTH');
    expect(readBoarding('Boarding')).toBe('BOARDING');
    expect(readAmounts('UGX 450,000 - 800,000')).toEqual([450000, 800000]);
    expect(readAmounts('1.2m')).toEqual([1200000]);
    expect(readAmounts('350k')).toEqual([350000]);
    expect(findDistrict('Wakiso District', districts)?.slug).toBe('wakiso');
    expect(findDistrict('Kampala Central', districts)?.slug).toBe('kampala');
    expect(findDistrict('Gulu', districts)).toBeNull();
  });

  it('turns a row into a school, with reasons when it cannot', () => {
    const cols = toTable([
      ['No.', 'School name', 'District', 'Level', 'Type', 'Fees (UGX)', 'Tel'],
      ['1', 'Hill View Primary School', 'Wakiso', '', 'Boarding', '650,000', '0772 123456'],
      ['2', 'Lake Side School', 'Gulu', 'Primary', '', '', 'none'],
    ])!;
    expect(cols.columns).toEqual([null, 'name', 'district', 'levels', 'boarding', 'fees', 'phone']);
    const ok = readRow(cols.rows[0]!.line, cols.columns, cols.rows[0]!.cells, districts, 2026);
    expect(ok.errors).toEqual([]);
    expect(ok.input).toMatchObject({
      name: 'Hill View Primary School',
      districtSlug: 'wakiso',
      levels: ['PRIMARY'], // from the name
      boardingType: 'BOARDING',
      phone: '+256772123456',
      feeYear: 2026,
      fees: [{ classLabel: 'All classes', boardingType: 'BOARDING', tuitionUGX: 650000 }],
    });
    const bad = readRow(cols.rows[1]!.line, cols.columns, cols.rows[1]!.cells, districts, 2026);
    expect(bad.input).toBeNull();
    expect(bad.errors).toEqual(['District “Gulu” not found']);
    expect(bad.warnings.join(' ')).toMatch(/Day or boarding not given/);
  });

  it('rebuilds the table from a PDF, joining a wrapped name to its row', async () => {
    const xs = [40, 70, 300, 400, 520, 620, 720];
    const pdf = await tablePdf(
      [
        ['No.', 'School name', 'District', 'Level', 'Day/Boarding', 'Fees', 'Phone'],
        [
          '1',
          'St. Mary’s Kitende School',
          'Wakiso',
          'O-Level, A-Level',
          'Boarding',
          '1,200,000',
          '0772123456',
        ],
        ['2', 'Bright Future Nursery and', 'Kampala', 'Nursery', 'Day', '380,000', ''],
        ['', 'Primary School', '', 'Primary', '', '', ''],
        ['3', 'Mukono Hill College', 'Mukono', 'Secondary', 'Day & Boarding', '900k', '0701 222333'],
      ],
      xs,
    );
    const lines = await linesFromPdf(pdf);
    const table = toTable(lines)!;
    expect(table.rows).toHaveLength(3);
    const rows = table.rows.map((r) => readRow(r.line, table.columns, r.cells, districts, 2026));
    expect(rows.map((r) => r.errors)).toEqual([[], [], []]);
    expect(rows.map((r) => r.input!.name)).toEqual([
      'St. Mary’s Kitende School',
      'Bright Future Nursery and Primary School',
      'Mukono Hill College',
    ]);
    expect(rows[1]!.input!.levels).toEqual(['KINDERGARTEN', 'PRIMARY']);
    expect(rows[2]!.input!).toMatchObject({ boardingType: 'BOTH', levels: ['O_LEVEL'] });
    expect(rows[0]!.input!.fees[0]!.tuitionUGX).toBe(1200000);
  });
});
