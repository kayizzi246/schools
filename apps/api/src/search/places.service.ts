import { Injectable, Logger } from '@nestjs/common';
import { env } from '../config/env';
import { GooglePlaces } from './google-places';
import { radiusOf, type Place } from './place';

/** A row for the Location box. Without a point, ask `point(id)` once it is picked (Google). */
export type PlaceRow = Pick<Place, 'name' | 'area'> &
  Partial<Place> & {
    id?: string;
    source: 'google' | 'osm';
    /** It is a school of ours: its page. */
    href?: string;
  };

interface NominatimHit {
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  boundingbox?: [string, string, string, string];
  address?: Record<string, string>;
}

const DAY_MS = 24 * 60 * 60 * 1000;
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
  private readonly google =
    env.GOOGLE_MAPS_API_KEY && env.GEOCODER !== 'off' && env.NODE_ENV !== 'test'
      ? new GooglePlaces(env.GOOGLE_MAPS_API_KEY)
      : null;

  /**
   * Rows for the Location box while someone types: Google Maps when there is a key (owner, 2026-12-19), else, or when
   * Google fails (no credit, wrong key), OpenStreetMap.
   */
  async suggest(text: string, session?: string): Promise<PlaceRow[]> {
    const q = text.trim().slice(0, 60);
    if (this.google && q.length >= 3)
      try {
        return (await this.google.suggest(q, session)).map((p) => ({ ...p, source: 'google' }));
      } catch (e) {
        this.logger.warn(`Google suggestions failed, using OpenStreetMap: ${(e as Error).message}`);
      }
    return (await this.find(q)).map((p) => ({ ...p, source: 'osm' }));
  }

  /** The point of a Google place, or null. */
  async point(id: string, session?: string) {
    if (!this.google) return null;
    try {
      return await this.google.point(id, session);
    } catch (e) {
      this.logger.warn(`Google place details failed: ${(e as Error).message}`);
      return null;
    }
  }

  get enabled() {
    return env.GEOCODER !== 'off' && env.NODE_ENV !== 'test';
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
