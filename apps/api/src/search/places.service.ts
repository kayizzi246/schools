import { Injectable, Logger } from '@nestjs/common';
import { env } from '../config/env';

/** A place in Uganda from OpenStreetMap: a suburb, village, town, trading centre... */
export interface Place {
  name: string;
  /** Where it is, e.g. "Kampala" (shown under the name). */
  area: string;
  lat: number;
  lng: number;
  /** How far round the point to search: half the place's size, between 2 and 15 km. */
  radiusKm: number;
}

interface NominatimHit {
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  boundingbox?: [string, string, string, string];
  address?: Record<string, string>;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_RADIUS_KM = 2;
const MAX_RADIUS_KM = 15;

/** Size of a bounding box (south, north, west, east) as a search radius in km. */
export function radiusOf(box: NominatimHit['boundingbox']): number {
  if (!box) return MIN_RADIUS_KM;
  const [s, n, w, e] = box.map(Number) as [number, number, number, number];
  const kmLat = (n - s) * 111;
  const kmLng = (e - w) * 111 * Math.cos((((s + n) / 2) * Math.PI) / 180);
  const half = Math.sqrt(kmLat ** 2 + kmLng ** 2) / 2;
  if (!Number.isFinite(half)) return MIN_RADIUS_KM;
  return Math.round(Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, half)) * 10) / 10;
}

/**
 * Place names → map points, so "Mengo" searches round Mengo instead of all of Kampala (owner, 2026-12-18).
 * OpenStreetMap's free Nominatim service, Uganda only. Its rules are kept: at most one request a second (queued
 * here), a User-Agent naming the site, and answers cached (a week in memory; a place does not move). When the
 * service is slow or down the answer is empty and search falls back to matching the address text.
 * GEOCODER=off switches it off (tests always).
 */
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);
  private readonly cache = new Map<string, { at: number; places: Place[] }>();
  private queue: Promise<unknown> = Promise.resolve();
  private last = 0;

  get enabled() {
    return env.GEOCODER === 'osm' && env.NODE_ENV !== 'test';
  }

  /** Up to 5 places matching the text, best first. */
  async find(text: string): Promise<Place[]> {
    const q = text.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 60);
    if (q.length < 3 || !this.enabled) return [];
    const hit = this.cache.get(q);
    if (hit && Date.now() - hit.at < 7 * DAY_MS) return hit.places;
    const places = await this.lookup(q);
    if (this.cache.size > 5000) this.cache.clear();
    if (places) this.cache.set(q, { at: Date.now(), places });
    return places ?? [];
  }

  /** The best match, or null. */
  async first(text: string): Promise<Place | null> {
    return (await this.find(text))[0] ?? null;
  }

  /** null = the service failed (not cached, so it is tried again later). */
  private lookup(q: string): Promise<Place[] | null> {
    const run = async () => {
      const wait = this.last + 1100 - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.last = Date.now();
      const url = new URL('search', env.NOMINATIM_URL);
      url.search = new URLSearchParams({
        q,
        countrycodes: 'ug',
        format: 'jsonv2',
        addressdetails: '1',
        limit: '5',
        'accept-language': 'en',
      }).toString();
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': `SchoolsPortalUG/1.0 (${env.WEB_ORIGIN.split(',')[0]})` },
          signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) throw new Error(`Nominatim ${res.status}`);
        const hits = (await res.json()) as NominatimHit[];
        // One row per name and area (OpenStreetMap often has several villages of one name).
        const seen = new Set<string>();
        return hits
          .map((h) => toPlace(h, q))
          .filter((p) => {
            const k = `${p.name}|${p.area}`.toLowerCase();
            return seen.has(k) ? false : (seen.add(k), true);
          });
      } catch (e) {
        this.logger.warn(`Place lookup "${q}" failed: ${(e as Error).message}`);
        return null;
      }
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }
}

function toPlace(h: NominatimHit, q: string): Place {
  const a = h.address ?? {};
  const name = h.name || h.display_name.split(',')[0]?.trim() || q;
  const area = [a.city ?? a.town ?? a.county ?? a.state_district ?? a.region, a.state]
    .filter((x): x is string => Boolean(x) && x !== name)
    .slice(0, 1)
    .join(', ');
  return { name, area, lat: Number(h.lat), lng: Number(h.lon), radiusKm: radiusOf(h.boundingbox) };
}
