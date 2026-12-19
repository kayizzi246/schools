import { GooglePlaces } from './google-places';
import { radiusOf } from './place';
import { PlacesService } from './places.service';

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

describe('GooglePlaces', () => {
  const answer = (body: unknown, status = 200) =>
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
  afterEach(() => jest.restoreAllMocks());

  it('asks for Uganda only and drops "Uganda" from the area', async () => {
    const f = answer({
      suggestions: [
        {
          placePrediction: {
            placeId: 'abc',
            structuredFormat: { mainText: { text: 'Kireka' }, secondaryText: { text: 'Kira, Uganda' } },
          },
        },
        {
          placePrediction: {
            placeId: 'def',
            structuredFormat: { mainText: { text: 'Kampala' }, secondaryText: { text: 'Uganda' } },
          },
        },
        {},
      ],
    });
    expect(await new GooglePlaces('k').suggest('kire', 's1')).toEqual([
      { id: 'abc', name: 'Kireka', area: 'Kira' },
      { id: 'def', name: 'Kampala', area: '' },
    ]);
    const body = JSON.parse(f.mock.calls[0]![1]!.body as string);
    expect(body).toMatchObject({ input: 'kire', includedRegionCodes: ['ug'], sessionToken: 's1' });
  });

  it('turns the size of the place into a search radius', async () => {
    answer({
      location: { latitude: 0.35, longitude: 32.55 },
      viewport: { low: { latitude: 0.3, longitude: 32.5 }, high: { latitude: 0.4, longitude: 32.6 } },
    });
    const p = await new GooglePlaces('k').point('abc', 's1');
    expect(p).toMatchObject({ lat: 0.35, lng: 32.55 });
    expect(p!.radiusKm).toBeCloseTo(7.8, 0);
  });

  it('an error from Google is thrown, so the caller can use OpenStreetMap', async () => {
    answer({}, 403);
    await expect(new GooglePlaces('k').suggest('kire')).rejects.toThrow('403');
  });
});
