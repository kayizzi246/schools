import { typos } from '@edu/shared';
import { guessCategory, understand } from './understand';

const school = (q: string, loose = false) => understand(q, 'schools', loose);

describe('understand: the words people type', () => {
  it.each([
    ['S1', ['O_LEVEL']],
    ['senior one', ['O_LEVEL']],
    ['s.5', ['A_LEVEL']],
    ['P7', ['PRIMARY']],
    ['primary one', ['PRIMARY']],
    ['baby class', ['KINDERGARTEN']],
    ['secondary schools', ['O_LEVEL', 'A_LEVEL']],
  ])('%s is a level', (q, levels) => {
    expect(school(q)).toMatchObject({ levels: [levels], rest: '' });
  });

  it('reads class, boarding and district together', () => {
    expect(school('senior one boarding in Gulu fees')).toMatchObject({
      levels: [['O_LEVEL']],
      boarding: true,
      district: { slug: 'gulu' },
      rest: '',
      readAs: ['O-Level', 'Boarding', 'in Gulu'],
    });
  });

  it('knows suburbs, also two words', () => {
    expect(school('ntinda')).toMatchObject({ area: { name: 'Ntinda' }, rest: '' });
    expect(school('girls fort portal')).toMatchObject({ gender: 'GIRLS', area: { name: 'Fort Portal' } });
  });

  it('reads money and "cheap"', () => {
    expect(school('boarding under 800,000').maxUGX).toBe(800_000);
    expect(school('less than 1.5m').maxUGX).toBe(1_500_000);
    expect(school('below 600k').maxUGX).toBe(600_000);
    expect(school('cheap schools')).toMatchObject({ sort: 'price_asc', rest: '' });
    expect(school('best schools in kampala')).toMatchObject({
      sort: 'rating',
      district: { slug: 'kampala' },
    });
  });

  it('reads "good", "best" and "good results" the way parents write them', () => {
    expect(school('good school in kira')).toMatchObject({ sort: 'rating', area: { name: 'Kira' }, rest: '' });
    expect(school('best secondary boarding wakiso')).toMatchObject({
      sort: 'rating',
      boarding: true,
      levels: [['O_LEVEL', 'A_LEVEL']],
      district: { slug: 'wakiso' },
      rest: '',
    });
    expect(school('nice primary school ntinda')).toMatchObject({ area: { name: 'Ntinda' }, rest: '' });
    expect(school('school with good uneb results')).toMatchObject({ sort: 'rating', rest: '' });
    // Names keep their words.
    expect(school('good shepherd').rest).toBe('good shepherd');
    expect(school('top care').rest).toBe('top care');
  });

  it('knows "skul", and that a year or "vacancies" names nothing', () => {
    expect(school('boarding skul wakiso')).toMatchObject({ rest: '', district: { slug: 'wakiso' } });
    expect(school('S1 vacancies 2027')).toMatchObject({ rest: '' });
  });

  it('keeps names', () => {
    expect(school('Greenfields Primary School').rest).toBe('greenfields');
    expect(school("St. Joseph's").rest).toBe('st josephs');
    expect(school('near me')).toMatchObject({ rest: '', readAs: [] });
  });

  it('repairs spelling only in the second try', () => {
    expect(school('secondry boding').levels).toEqual([]);
    expect(school('secondry boding kampla', true)).toMatchObject({
      levels: [['O_LEVEL', 'A_LEVEL']],
      boarding: true,
      district: { slug: 'kampala' },
    });
    expect(typos('boding', 'boarding')).toBe(2);
    expect(typos('mukuno', 'mukono')).toBe(1);
  });

  it('materials: subject, class and kind', () => {
    expect(understand('UNEB maths S4', 'materials')).toMatchObject({
      subject: 'mathematics',
      classLabel: 'S4',
      rest: '',
    });
    expect(understand('free biology past papers', 'materials')).toMatchObject({
      subject: 'biology',
      types: ['PAST_PAPER'],
      price: 'FREE',
      rest: '',
    });
    // Second try: any class of that level.
    const wide = understand('biology s4', 'materials', true);
    expect(wide.levels).toEqual([['O_LEVEL']]);
    expect(wide.classLabel).toBeUndefined();
  });

  it('courses: award, place and the subject that is left', () => {
    expect(understand('nursing certificate in Mukono', 'institutions')).toMatchObject({
      awards: ['CERTIFICATE'],
      district: { slug: 'mukono' },
      rest: 'nursing',
    });
  });

  it.each([
    ['nursing certificate', 'institutions'],
    ['S4 chemistry past papers', 'materials'],
    ['maths', 'materials'],
    ['boarding primary mukono', 'schools'],
    ['science schools', 'schools'],
  ])('%s belongs to %s', (q, c) => expect(guessCategory(q)).toBe(c));
});
