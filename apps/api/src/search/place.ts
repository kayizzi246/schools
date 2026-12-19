/** A place in Uganda: a suburb, village, town, trading centre... */
export interface Place {
  name: string;
  /** Where it is, e.g. "Kampala" (shown under the name). */
  area: string;
  lat: number;
  lng: number;
  /** How far round the point to search: half the place's size, between 2 and 15 km. */
  radiusKm: number;
}

const MIN_RADIUS_KM = 2;
const MAX_RADIUS_KM = 15;

/** Size of a bounding box (south, north, west, east) as a search radius in km. */
export function radiusOf(box: [string, string, string, string] | undefined): number {
  if (!box) return MIN_RADIUS_KM;
  const [s, n, w, e] = box.map(Number) as [number, number, number, number];
  const kmLat = (n - s) * 111;
  const kmLng = (e - w) * 111 * Math.cos((((s + n) / 2) * Math.PI) / 180);
  const half = Math.sqrt(kmLat ** 2 + kmLng ** 2) / 2;
  if (!Number.isFinite(half)) return MIN_RADIUS_KM;
  return Math.round(Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, half)) * 10) / 10;
}
