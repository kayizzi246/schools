/**
 * Where a school without a map pin is, as well as its name and address can say (owner, 2026-12-30: "near me" found
 * nothing, because the schools of the old site have no pin). Everything stays inside the school's own district.
 */
export type PlaceLevel = 'SCHOOL' | 'VILLAGE' | 'AREA' | 'DISTRICT';
export type Pt = [lat: number, lng: number];
/** name key → its points in the district */
type Names = Record<string, Pt[]>;
export interface DistrictPlaces {
  centre: Pt;
  /** "p kabanga" (primary) / "s kabanga" (secondary) */
  schools: Names;
  villages: Names;
  /** Sub-counties and divisions, parishes */
  areas: Names;
}

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[’'`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const PRIMARY =
  /\b(primary|p ?s|pr|pri|prim|nursery|kindergarten|day care|daycare|infant|preparatory|junior)\b/;
const SECONDARY =
  /\b(secondary|sec|s ?s ?s?|sss|high|college|senior|seed|vocational|technical|institute|academy|h ?s)\b/;
const NOISE =
  /\b(primary|p ?s|pr|pri|prim|nursery|kindergarten|day|care|daycare|infant|and|the|of|secondary|sec|s ?s ?s?|sss|high|h ?s|senior|school|schools|schoool|sch|boarding|mixed)\b/g;

/** "St. Mary's P/S" and "St Marys Primary School" are one key; a primary and a secondary school never are. */
export function schoolKeys(name: string): string[] {
  const w = words(name);
  const core = w
    .replace(NOISE, ' ')
    .replace(/\bsaint\b/g, 'st')
    .replace(/\s+/g, ' ')
    .trim();
  if (core.length < 3) return [];
  const p = PRIMARY.test(w);
  const s = SECONDARY.test(w);
  return [...(p || !s ? [`p ${core}`] : []), ...(s || !p ? [`s ${core}`] : [])];
}

export function placeKey(name: string): string {
  return words(name)
    .replace(
      /\b(town council|town board|tc|t c|municipal council|municipality|municipal|sub ?county|subcounty|s ?c|division|divison|parish|ward|village|cell|trading cent(re|er)|district|city)\b/g,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

const RELIGIOUS =
  /\b(st|saint|cou|c o u|rc|r c|catholic|muslim|moslem|islamic|sda|umea|umeea|church|uganda|quran|parents|model|modern|community|public|private|seed|army|barracks|progressive|standard|junior|academy|college|integrated|intergrated|comprehensive|vocational|technical|institute|central|memorial|preparatory|international|christian|girls|boys|[ivx]+|\d+)\b/g;

export const kmApart = (a: Pt, b: Pt) => {
  const y = (a[0] - b[0]) * 110.6;
  const x = (a[1] - b[1]) * 111.3 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(x, y);
};
const middle = (p: Pt[]): Pt => {
  const mid = (i: 0 | 1) => p.map((x) => x[i]).sort((a, b) => a - b)[p.length >> 1]!;
  return [mid(0), mid(1)];
};

/** One point for a name: the nearest to `near`, or the middle when they are all close together; else it says nothing. */
function pick(pts: Pt[] | undefined, near: Pt | null, maxKm: number): Pt | null {
  if (!pts?.length) return null;
  if (near) {
    const best = [...pts].sort((a, b) => kmApart(a, near) - kmApart(b, near))[0]!;
    return kmApart(best, near) <= maxKm ? best : null;
  }
  const m = middle(pts);
  return pts.every((p) => kmApart(p, m) <= 3) ? m : null;
}

/** How far a village may be from the middle of its sub-county. */
const SAME_AREA_KM = 15;

export function matchPoint(
  s: { name: string; address: string | null },
  d: DistrictPlaces,
): { pt: Pt; level: PlaceLevel } {
  const parts = (s.address ?? '')
    .split(',')
    .map(placeKey)
    .filter((x) => x.length > 2);
  const areaName = parts.at(-1);
  let area: Pt | null = null;
  // The last part is the sub-county; when it is not known, the one before it.
  for (const p of [...parts].reverse()) {
    area = pick(d.areas[p], null, 0) ?? pick(d.villages[p], null, 0);
    if (area) break;
  }
  let village: Pt | null = null;
  for (const p of parts) {
    if (p === areaName && parts.length > 1) break;
    village = pick(d.villages[p] ?? d.areas[p], area, SAME_AREA_KM);
    if (village) break;
  }
  for (const k of schoolKeys(s.name)) {
    const at = pick(d.schools[k], village ?? area, SAME_AREA_KM);
    if (at) return { pt: at, level: 'SCHOOL' };
  }
  if (village) return { pt: village, level: 'VILLAGE' };
  if (area) return { pt: area, level: 'AREA' };
  // Many schools carry the name of their village: "Bumanya Seed Secondary School".
  const own = (schoolKeys(s.name)[0]?.slice(2) ?? '').replace(RELIGIOUS, ' ').replace(/\s+/g, ' ').trim();
  const named = own.length > 3 ? (pick(d.villages[own], null, 0) ?? pick(d.areas[own], null, 0)) : null;
  if (named) return { pt: named, level: 'AREA' };
  return { pt: d.centre, level: 'DISTRICT' };
}
