// eslint-disable-next-line @typescript-eslint/no-require-imports -- a plain script, run in the container as it is
const script = () => require('../../scripts/import-old-site.cjs');
jest.mock('../../dist/admin/access-file.js', () => jest.requireActual('./access-file'), { virtual: true });

const page = (slug: string, name: string, more: object = {}, text = 'School level\nPrimary') => ({
  slug,
  text: `About the school\n${text}`,
  ld: {
    name,
    address: { addressRegion: 'Luwero', addressLocality: 'Bombo', streetAddress: 'Bombo' },
    ...more,
  },
});
const districts = [{ id: 'd1', name: 'Luweero' }];
const here = (o: object) => ({
  id: 's1',
  slug: 'x',
  districtId: 'd1',
  logoKey: null,
  _count: { memberships: 0 },
  ...o,
});

describe('schools of the old site', () => {
  it('reads a page without guessing what it does not say', () => {
    const r = script().read(
      page(
        'a',
        'SEETA H.S',
        { telephone: '+256 392 001 786', identifier: { value: '308196' } },
        'School level\nSecondary\nOwnership\nPrivate\nDay or boarding\nDay & boarding\nUACE\n2025\nresults\n(A-level)\n707\n#\n7\nof\n2,400\nin Uganda',
      ),
    );
    expect(r.data).toMatchObject({
      levels: ['O_LEVEL', 'A_LEVEL'],
      type: 'SECONDARY_O_A_LEVEL',
      boardingType: 'BOTH',
      categoryKnown: false, // girls, boys or mixed is not on the page
      ownership: 'PRIVATE',
      phone: '+256392001786',
      registrationNo: 'EMIS 308196',
      unebRanking: 'UACE 2025: 7 of 2,400',
      examRank: 7,
      examRankIn: 'UACE 2025',
      address: 'Bombo',
    });
  });
  it('knows a school under another spelling and only fills in what is empty', () => {
    const p = script().plan(
      [page('b', 'Seeta H.S', { telephone: '+256392001786', email: 'a@b.ug' })],
      [here({ name: 'SEETA HIGH SCHOOL', phone: '+256700000000' })],
      districts,
    );
    expect(p.add).toHaveLength(0);
    expect(p.fill.get('s1')).toMatchObject({ email: 'a@b.ug' });
    expect(p.fill.get('s1')).not.toHaveProperty('phone');
  });
  it('never changes a school with its own team', () => {
    const p = script().plan(
      [page('b', 'Hill Primary School', { email: 'a@b.ug' })],
      [here({ name: 'Hill P/S', _count: { memberships: 1 } })],
      districts,
    );
    expect([p.add.length, p.fill.size, p.count.team]).toEqual([0, 0, 1]);
  });
  it('joins two pages of one school, but not two schools with one name', () => {
    const a = page('a', 'Hill Primary School', { identifier: { value: '1' } });
    const same = page('b', 'Hill P.S', { telephone: '+256772000001' });
    const other = page('c', 'Hill Primary School', {
      identifier: { value: '2' },
      telephone: '+256772000002',
    });
    expect(script().plan([a, same], [], districts).add).toHaveLength(1);
    expect(script().plan([a, other], [], districts).add).toHaveLength(2);
  });
  it('adds nothing twice when it runs again, and still tells two schools with one name apart', () => {
    const was = here({
      slug: 'a',
      name: 'Hill Primary School',
      needsClaim: true,
      registrationNo: 'EMIS 1',
      phone: null,
    });
    const a = page('a', 'Hill Primary School', { identifier: { value: '1' }, alternateName: ['Old Hill'] });
    const twin = page('b', 'Old Hill');
    const other = page('c', 'Hill Primary School', { identifier: { value: '2' } });
    expect(script().plan([twin, a], [was], districts).add).toHaveLength(0);
    const p = script().plan([a, other], [was], districts);
    expect(p.add.map((x: { slug: string }) => x.slug)).toEqual(['c']);
  });
});
