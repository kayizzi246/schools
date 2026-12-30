import { matchPoint, placeKey, schoolKeys, type DistrictPlaces } from './match-point';

const d: DistrictPlaces = {
  centre: [0, 32],
  schools: {
    'p kabanga': [[0.1, 32.1]],
    's kabanga': [[0.5, 32.5]],
    'p st marys': [
      [0.2, 32.2],
      [0.8, 32.8],
    ],
  },
  villages: {
    kabanga: [[0.11, 32.1]],
    bukasa: [
      [0.2, 32.21],
      [0.8, 32.8],
    ],
    bumanya: [[0.3, 32.3]],
  },
  areas: { mpatta: [[0.1, 32.12]], kira: [[0.79, 32.8]] },
};

describe('matchPoint', () => {
  it('reads the many ways to write a school or a place', () => {
    expect(schoolKeys("St. Mary's P/S")).toEqual(schoolKeys('Saint Marys Primary School'));
    expect(schoolKeys('Kabanga Primary School')).toEqual(['p kabanga']);
    expect(schoolKeys('Kabanga S.S.S')).toEqual(['s kabanga']);
    expect(placeKey('Kasangati Town Council')).toBe('kasangati');
  });
  it('the school itself, never one of another kind', () => {
    expect(matchPoint({ name: 'Kabanga P/S', address: null }, d)).toEqual({
      pt: [0.1, 32.1],
      level: 'SCHOOL',
    });
    expect(matchPoint({ name: 'Kabanga SS', address: null }, d).pt).toEqual([0.5, 32.5]);
  });
  it('of several with one name, the one in its sub-county; without that, it does not guess', () => {
    expect(matchPoint({ name: 'St Marys Primary School', address: 'Zana, Kira' }, d).pt).toEqual([0.8, 32.8]);
    expect(matchPoint({ name: 'St Marys Primary School', address: null }, d).level).toBe('DISTRICT');
  });
  it('village, sub-county, the village in the name, district', () => {
    expect(matchPoint({ name: 'Hope Academy', address: 'Bukasa, Kira' }, d)).toEqual({
      pt: [0.8, 32.8],
      level: 'VILLAGE',
    });
    expect(matchPoint({ name: 'Hope Academy', address: 'Unknown, Mpatta' }, d)).toEqual({
      pt: [0.1, 32.12],
      level: 'AREA',
    });
    expect(matchPoint({ name: 'Bumanya Seed Sec. School', address: null }, d)).toEqual({
      pt: [0.3, 32.3],
      level: 'AREA',
    });
    expect(matchPoint({ name: 'Hope Academy', address: null }, d)).toEqual({
      pt: [0, 32],
      level: 'DISTRICT',
    });
  });
});
