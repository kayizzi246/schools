import { describe, expect, it } from 'vitest';
import { splitPlace } from './places';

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
