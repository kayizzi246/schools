import { describe, expect, it } from 'vitest';
import { splitPlace, withOwn } from './places';

describe('splitPlace', () => {
  it('takes the place out of a sentence and keeps the rest', () => {
    expect(splitPlace('primary boarding in Ntinda')).toEqual({ rest: 'primary boarding', place: 'Ntinda' });
    expect(splitPlace('schools near Kira Road')).toEqual({ rest: '', place: 'Kira Road' });
    expect(splitPlace('Best schools in Gulu')).toEqual({ rest: '', place: 'Gulu' });
  });
  it('without such a word everything is the place', () => {
    expect(splitPlace(' Mengo ')).toEqual({ rest: '', place: 'Mengo' });
    expect(splitPlace('Princeton in')).toEqual({ rest: '', place: 'Princeton in' });
  });
});

describe('withOwn', () => {
  const g = (name: string, area: string) => ({ id: 'x', name, area, source: 'google' as const });
  it('our areas first, the same place once, another place of that name stays', () => {
    const rows = withOwn('ntinda', [
      g('Ntinda', 'Kampala'),
      g('Ntinda Complex', 'Kampala'),
      g('Ntinda', 'Mukono'),
    ]);
    expect(rows.map((r) => [r.name, r.area, r.source])).toEqual([
      ['Ntinda', 'Kampala', 'own'],
      ['Ntinda Complex', 'Kampala', 'google'],
      ['Ntinda', 'Mukono', 'google'],
    ]);
  });
});
