import { PlacesService, radiusOf } from './places.service';

/** Place search (owner, 2026-12-18): "Mengo" covers Mengo, not all of Kampala. */
describe('radiusOf', () => {
  it('a small suburb gets the 2 km minimum', () => {
    // about 1 km across
    expect(radiusOf(['0.300', '0.309', '32.560', '32.569'])).toBe(2);
  });
  it('a town gets half its size', () => {
    // about 11 km × 11 km → half the diagonal ≈ 7.8 km
    expect(radiusOf(['0.30', '0.40', '32.50', '32.60'])).toBeCloseTo(7.8, 0);
  });
  it('a whole region is capped at 15 km', () => {
    expect(radiusOf(['0', '2', '31', '34'])).toBe(15);
  });
  it('no box → the minimum', () => {
    expect(radiusOf(undefined)).toBe(2);
  });
});

describe('PlacesService', () => {
  it('never calls the map service in tests or for very short text', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const s = new PlacesService();
    expect(await s.find('mengo')).toEqual([]);
    expect(await s.find('me')).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
