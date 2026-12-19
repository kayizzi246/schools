import { radiusOf, type Place } from './place';

/** A suggestion without its point: Google gives the point only for the one that is picked. */
export interface GoogleSuggestion {
  id: string;
  name: string;
  area: string;
}

interface Autocomplete {
  suggestions?: {
    placePrediction?: {
      placeId: string;
      structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
    };
  }[];
}
interface LatLng {
  latitude: number;
  longitude: number;
}
interface Details {
  location?: LatLng;
  viewport?: { low: LatLng; high: LatLng };
}

const BASE = 'https://places.googleapis.com/v1/';

/**
 * Google Places API (New), Uganda only. The letters typed and the pick after them carry one session token, which
 * is how Google bills them as one search. The answers are not cached (Google's terms allow keeping only ids).
 */
export class GooglePlaces {
  constructor(private readonly key: string) {}

  async suggest(q: string, session?: string): Promise<GoogleSuggestion[]> {
    const r = await this.call<Autocomplete>('places:autocomplete', {
      method: 'POST',
      body: JSON.stringify({
        input: q,
        includedRegionCodes: ['ug'],
        regionCode: 'ug',
        languageCode: 'en',
        ...(session && { sessionToken: session }),
      }),
      mask: 'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat',
    });
    return (r.suggestions ?? []).flatMap(({ placePrediction: p }) => {
      const name = p?.structuredFormat?.mainText?.text;
      if (!p || !name) return [];
      const area = (p.structuredFormat?.secondaryText?.text ?? '').replace(/(^|, )Uganda$/, '');
      return [{ id: p.placeId, name, area }];
    });
  }

  /** Where the picked place is, and how far round it to search. */
  async point(id: string, session?: string): Promise<Pick<Place, 'lat' | 'lng' | 'radiusKm'> | null> {
    const query = session ? `?sessionToken=${encodeURIComponent(session)}` : '';
    const r = await this.call<Details>(`places/${encodeURIComponent(id)}${query}`, {
      mask: 'location,viewport',
    });
    if (!r.location) return null;
    const v = r.viewport;
    return {
      lat: r.location.latitude,
      lng: r.location.longitude,
      radiusKm: radiusOf(
        v && [
          String(v.low.latitude),
          String(v.high.latitude),
          String(v.low.longitude),
          String(v.high.longitude),
        ],
      ),
    };
  }

  private async call<T>(path: string, o: { method?: string; body?: string; mask: string }): Promise<T> {
    const res = await fetch(BASE + path, {
      method: o.method ?? 'GET',
      body: o.body,
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': this.key,
        'X-Goog-FieldMask': o.mask,
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`Google Places ${res.status}`);
    return (await res.json()) as T;
  }
}
