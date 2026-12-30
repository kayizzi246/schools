'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from './api';

/** A place from the API. Google's rows have an id and no point; the point is asked for when one is picked. */
export interface PlaceRow {
  id?: string;
  name: string;
  area: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  source: 'google' | 'osm';
}

/** Letters typed and the pick after them belong to one Google search (a new id for each). */
export const newSession = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/** "Primary schools in Ntinda": the place is "Ntinda" and the rest stays the search. Without such a word all is the place. */
export function splitPlace(text: string): { rest: string; place: string } {
  const m = /^(.*?)\s*\b(?:in|near|around|at|close to)\s+(\S.{2,})$/i.exec(text.trim());
  // "schools" says nothing more than the page itself.
  const rest = (m?.[1] ?? '').replace(/^(the )?(best |good )?schools?$/i, '').trim();
  return m ? { rest, place: m[2]!.trim() } : { rest: '', place: text.trim() };
}

/** Places on the map (Google Maps, else OpenStreetMap) for what is typed: from 3 letters, a moment after the last one. */
export function usePlaces(text: string, on: boolean, waitMs = 300) {
  const [rows, setRows] = useState<PlaceRow[]>([]);
  const [looking, setLooking] = useState(false);
  const session = useRef('');
  const q = text.trim().slice(0, 60);
  useEffect(() => {
    if (!on || q.length < 3) {
      setRows([]);
      setLooking(false);
      return;
    }
    let stale = false; // an answer for older letters never replaces a newer one
    setLooking(true);
    const t = window.setTimeout(() => {
      session.current ||= newSession();
      api<PlaceRow[]>(`/search/places?q=${encodeURIComponent(q)}&session=${session.current}`)
        .catch(() => [])
        .then((r) => {
          if (stale) return;
          setRows(r);
          setLooking(false);
        });
    }, waitMs);
    return () => {
      stale = true;
      window.clearTimeout(t);
    };
  }, [q, on, waitMs]);
  /** The search round a picked place; it also ends the Google session. */
  const pick = async (place: PlaceRow) => {
    const s = session.current;
    session.current = '';
    return placeSearch(place, s);
  };
  return { rows, looking, pick };
}

/** The part of a search address that means "round this place, nearest first". */
export async function placeSearch(place: PlaceRow, session: string): Promise<Record<string, string>> {
  let at: Partial<PlaceRow> | null = place;
  if (place.id)
    at = await api<Partial<PlaceRow>>(
      `/search/places/point?id=${encodeURIComponent(place.id)}&session=${session}`,
    ).catch(() => null); // no point: the API looks the name up instead
  return {
    lat: '',
    lng: '',
    radiusKm: '',
    district: '',
    where: place.name.toLowerCase(),
    ...(at?.lat !== undefined &&
      at.lng !== undefined && {
        lat: at.lat.toFixed(5),
        lng: at.lng.toFixed(5),
        radiusKm: String(at.radiusKm ?? 3),
      }),
    sort: 'distance',
  };
}
