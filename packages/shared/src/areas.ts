import { DISTRICTS, slugify } from './districts';

/**
 * Suburbs and towns people name in a search that are not districts ("S1 boarding Ntinda"). Middle points from
 * OpenStreetMap (© OpenStreetMap contributors), 2026-12-19 and 2026-12-30. No point: matched by the address only.
 */
export interface Area {
  name: string;
  /** Slug of its district. */
  district: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
}
export type AreaOnMap = Required<Area>;
/** An area and how many schools of the search are there. */
export type AreaCount = AreaOnMap & { schools: number };

export const AREAS: Area[] = [
  { name: 'Ntinda', district: 'kampala', lat: 0.3544, lng: 32.6136, radiusKm: 2 },
  { name: 'Bukoto', district: 'kampala', lat: 0.3542, lng: 32.6007, radiusKm: 2 },
  { name: 'Kisaasi', district: 'kampala', lat: 0.3629, lng: 32.5997, radiusKm: 2 },
  { name: 'Kyanja', district: 'kampala', lat: 0.3952, lng: 32.5948, radiusKm: 2 },
  { name: 'Kulambiro', district: 'kampala', lat: 0.3744, lng: 32.6089, radiusKm: 2 },
  { name: 'Naguru', district: 'kampala', lat: 0.3419, lng: 32.6064, radiusKm: 2 },
  { name: 'Kololo', district: 'kampala', lat: 0.3341, lng: 32.5933, radiusKm: 2 },
  { name: 'Nakasero', district: 'kampala', lat: 0.324, lng: 32.5813, radiusKm: 2 },
  { name: 'Kamwokya', district: 'kampala', lat: 0.3438, lng: 32.5901, radiusKm: 2 },
  { name: 'Wandegeya', district: 'kampala', lat: 0.3334, lng: 32.5755, radiusKm: 2 },
  { name: 'Makerere', district: 'kampala', lat: 0.3377, lng: 32.5629, radiusKm: 2 },
  { name: 'Mulago', district: 'kampala', lat: 0.3408, lng: 32.5794, radiusKm: 2 },
  { name: 'Kawempe', district: 'kampala', lat: 0.3664, lng: 32.5779, radiusKm: 5 },
  { name: 'Bwaise', district: 'kampala', lat: 0.3478, lng: 32.5594, radiusKm: 2 },
  { name: 'Kalerwe', district: 'kampala', lat: 0.3492, lng: 32.572, radiusKm: 2 },
  { name: 'Kasubi', district: 'kampala', lat: 0.3313, lng: 32.5564, radiusKm: 2 },
  { name: 'Namungoona', district: 'kampala', lat: 0.3401, lng: 32.5461, radiusKm: 2 },
  { name: 'Rubaga', district: 'kampala', lat: 0.303, lng: 32.5555, radiusKm: 5 },
  { name: 'Mengo', district: 'kampala', lat: 0.3101, lng: 32.5557, radiusKm: 2 },
  { name: 'Nateete', district: 'kampala', lat: 0.2986, lng: 32.5325, radiusKm: 2 },
  { name: 'Lungujja', district: 'kampala', lat: 0.3129, lng: 32.538, radiusKm: 2 },
  { name: 'Makindye', district: 'kampala', lat: 0.266, lng: 32.6255, radiusKm: 5 },
  { name: 'Nsambya', district: 'kampala', lat: 0.2914, lng: 32.5883, radiusKm: 2 },
  { name: 'Kabalagala', district: 'kampala', lat: 0.3026, lng: 32.5952, radiusKm: 2 },
  { name: 'Kansanga', district: 'kampala', lat: 0.292, lng: 32.6046, radiusKm: 2 },
  { name: 'Muyenga', district: 'kampala', lat: 0.2991, lng: 32.6186, radiusKm: 2 },
  { name: 'Ggaba', district: 'kampala', lat: 0.2615, lng: 32.6316, radiusKm: 2 },
  { name: 'Munyonyo', district: 'kampala', lat: 0.2445, lng: 32.6217, radiusKm: 2 },
  { name: 'Bugolobi', district: 'kampala', lat: 0.3139, lng: 32.622, radiusKm: 2 },
  { name: 'Luzira', district: 'kampala', lat: 0.2975, lng: 32.6528, radiusKm: 2 },
  { name: 'Mutungo', district: 'kampala', lat: 0.3159, lng: 32.6426, radiusKm: 2 },
  { name: 'Mbuya', district: 'kampala', lat: 0.3226, lng: 32.6266, radiusKm: 2 },
  { name: 'Nakawa', district: 'kampala', lat: 0.3292, lng: 32.615, radiusKm: 5 },
  { name: 'Kyambogo', district: 'kampala', lat: 0.3562, lng: 32.6267, radiusKm: 2 },
  { name: 'Banda', district: 'kampala' },
  { name: 'Lugogo', district: 'kampala', lat: 0.3272, lng: 32.6036, radiusKm: 2 },
  { name: 'Kibuli', district: 'kampala', lat: 0.3117, lng: 32.5958, radiusKm: 2 },
  { name: 'Katwe', district: 'kampala', lat: 0.2972, lng: 32.5759, radiusKm: 2 },
  { name: 'Najjanankumbi', district: 'kampala', lat: 0.2798, lng: 32.5666, radiusKm: 2 },
  { name: 'Kiwatule', district: 'kampala', lat: 0.3727, lng: 32.6299, radiusKm: 2 },
  { name: 'Kitintale', district: 'kampala', lat: 0.3093, lng: 32.6376, radiusKm: 2 },
  { name: 'Namuwongo', district: 'kampala', lat: 0.3116, lng: 32.6007, radiusKm: 2 },
  { name: 'Kisugu', district: 'kampala', lat: 0.3025, lng: 32.6037, radiusKm: 2 },
  { name: 'Bukasa', district: 'kampala', lat: 0.2891, lng: 32.6269, radiusKm: 2 },
  { name: 'Ndeeba', district: 'kampala', lat: 0.2922, lng: 32.5646, radiusKm: 2 },
  { name: 'Kibuye', district: 'kampala', lat: 0.289, lng: 32.5712, radiusKm: 2 },
  { name: 'Busega', district: 'kampala', lat: 0.3093, lng: 32.519, radiusKm: 2 },
  { name: 'Mutundwe', district: 'kampala', lat: 0.2827, lng: 32.5327, radiusKm: 2 },
  { name: 'Kabowa', district: 'kampala', lat: 0.2829, lng: 32.5569, radiusKm: 2 },
  { name: 'Lukuli', district: 'kampala', lat: 0.2866, lng: 32.5879, radiusKm: 2 },
  { name: 'Buziga', district: 'kampala', lat: 0.2589, lng: 32.6177, radiusKm: 2 },
  { name: 'Salaama', district: 'kampala', lat: 0.248, lng: 32.615, radiusKm: 2 },
  { name: 'Kanyanya', district: 'kampala', lat: 0.37, lng: 32.5776, radiusKm: 2 },
  { name: 'Mpererwe', district: 'kampala', lat: 0.3782, lng: 32.5775, radiusKm: 2 },
  { name: 'Komamboga', district: 'kampala', lat: 0.3852, lng: 32.5915, radiusKm: 2 },
  { name: 'Kyebando', district: 'kampala', lat: 0.3567, lng: 32.5807, radiusKm: 2 },
  { name: 'Kawaala', district: 'kampala', lat: 0.343, lng: 32.5502, radiusKm: 2 },
  { name: 'Lubya', district: 'kampala', lat: 0.3319, lng: 32.5452, radiusKm: 2 },
  { name: 'Nakulabye', district: 'kampala', lat: 0.3281, lng: 32.5635, radiusKm: 2 },
  { name: 'Namirembe', district: 'kampala', lat: 0.3182, lng: 32.5592, radiusKm: 2 },
  { name: 'Old Kampala', district: 'kampala', lat: 0.317, lng: 32.5686, radiusKm: 2 },
  { name: 'Kikoni', district: 'kampala', lat: 0.3442, lng: 32.5613, radiusKm: 2 },
  { name: 'Butabika', district: 'kampala', lat: 0.3191, lng: 32.6567, radiusKm: 2 },
  { name: 'Luwafu', district: 'kampala', lat: 0.2715, lng: 32.5943, radiusKm: 2 },
  { name: 'Kitebi', district: 'kampala', lat: 0.2735, lng: 32.5469, radiusKm: 2 },
  { name: 'Kikaya', district: 'kampala', lat: 0.3657, lng: 32.5868, radiusKm: 2 },
  { name: 'Masanafu', district: 'kampala', lat: 0.3333, lng: 32.5355, radiusKm: 2 },
  { name: 'Kisenyi', district: 'kampala', lat: 0.3119, lng: 32.5692, radiusKm: 2 },
  { name: 'Biina', district: 'kampala', lat: 0.3107, lng: 32.6478, radiusKm: 2 },
  { name: 'Entebbe', district: 'wakiso', lat: 0.0664, lng: 32.4775, radiusKm: 3 },
  { name: 'Kira', district: 'wakiso', lat: 0.4003, lng: 32.6392, radiusKm: 5 },
  { name: 'Najjera', district: 'wakiso', lat: 0.3749, lng: 32.6252, radiusKm: 3 },
  { name: 'Naalya', district: 'wakiso', lat: 0.3725, lng: 32.6363, radiusKm: 3 },
  { name: 'Namugongo', district: 'wakiso', lat: 0.3907, lng: 32.6542, radiusKm: 3 },
  { name: 'Kyaliwajjala', district: 'wakiso', lat: 0.3802, lng: 32.6468, radiusKm: 3 },
  { name: 'Bweyogerere', district: 'wakiso', lat: 0.356, lng: 32.6786, radiusKm: 3 },
  { name: 'Kireka', district: 'wakiso', lat: 0.3452, lng: 32.6484, radiusKm: 3 },
  { name: 'Kajjansi', district: 'wakiso', lat: 0.2148, lng: 32.5367, radiusKm: 5 },
  { name: 'Seguku', district: 'wakiso', lat: 0.2325, lng: 32.5514, radiusKm: 3 },
  { name: 'Lubowa', district: 'wakiso', lat: 0.2462, lng: 32.5528, radiusKm: 3 },
  { name: 'Zana', district: 'wakiso', lat: 0.2536, lng: 32.5612, radiusKm: 3 },
  { name: 'Kitende', district: 'wakiso', lat: 0.187, lng: 32.5387, radiusKm: 3 },
  { name: 'Nansana', district: 'wakiso', lat: 0.3658, lng: 32.5292, radiusKm: 5 },
  { name: 'Gayaza', district: 'wakiso', lat: 0.4518, lng: 32.6111, radiusKm: 5 },
  { name: 'Kasangati', district: 'wakiso', lat: 0.4377, lng: 32.6049, radiusKm: 5 },
  { name: 'Matugga', district: 'wakiso', lat: 0.4616, lng: 32.5251, radiusKm: 3 },
  { name: 'Kakiri', district: 'wakiso', lat: 0.4187, lng: 32.3908, radiusKm: 5 },
  { name: 'Buloba', district: 'wakiso', lat: 0.318, lng: 32.4387, radiusKm: 3 },
  { name: 'Kyengera', district: 'wakiso', lat: 0.2946, lng: 32.5021, radiusKm: 5 },
  { name: 'Nsangi', district: 'wakiso', lat: 0.2785, lng: 32.4573, radiusKm: 3 },
  { name: 'Bulenga', district: 'wakiso', lat: 0.3216, lng: 32.5031, radiusKm: 3 },
  { name: 'Kawanda', district: 'wakiso', lat: 0.4173, lng: 32.5355, radiusKm: 3 },
  { name: 'Buwate', district: 'wakiso', lat: 0.4, lng: 32.6167, radiusKm: 3 },
  { name: 'Bunamwaya', district: 'wakiso', lat: 0.2651, lng: 32.546, radiusKm: 5 },
  { name: 'Kiteezi', district: 'wakiso', lat: 0.4176, lng: 32.5715, radiusKm: 3 },
  { name: 'Maganjo', district: 'wakiso', lat: 0.3808, lng: 32.551, radiusKm: 3 },
  { name: 'Nabweru', district: 'wakiso', lat: 0.3615, lng: 32.551, radiusKm: 3 },
  { name: 'Wattuba', district: 'wakiso', lat: 0.4371, lng: 32.5371, radiusKm: 3 },
  { name: 'Namulonge', district: 'wakiso', lat: 0.5256, lng: 32.6137, radiusKm: 3 },
  { name: 'Busukuma', district: 'wakiso', lat: 0.5074, lng: 32.6085, radiusKm: 3 },
  { name: 'Kasanje', district: 'wakiso', lat: 0.151, lng: 32.4016, radiusKm: 3 },
  { name: 'Katabi', district: 'wakiso', lat: 0.0844, lng: 32.4705, radiusKm: 3 },
  { name: 'Kisubi', district: 'wakiso', lat: 0.1248, lng: 32.531, radiusKm: 3 },
  { name: 'Nakawuka', district: 'wakiso', lat: 0.1907, lng: 32.4618, radiusKm: 3 },
  { name: 'Masajja', district: 'wakiso', lat: 0.2741, lng: 32.5723, radiusKm: 3 },
  { name: 'Ndejje', district: 'wakiso', lat: 0.2436, lng: 32.5734, radiusKm: 3 },
  { name: 'Bulindo', district: 'wakiso', lat: 0.4276, lng: 32.6418, radiusKm: 3 },
  { name: 'Bwebajja', district: 'wakiso', lat: 0.1738, lng: 32.5401, radiusKm: 3 },
  { name: 'Busabala', district: 'wakiso', lat: 0.2097, lng: 32.6178, radiusKm: 3 },
  { name: 'Lweza', district: 'wakiso', lat: 0.2246, lng: 32.5475, radiusKm: 3 },
  { name: 'Nabbingo', district: 'wakiso', lat: 0.2774, lng: 32.4784, radiusKm: 3 },
  { name: 'Seeta', district: 'mukono', lat: 0.3667, lng: 32.7131, radiusKm: 3 },
  { name: 'Namanve', district: 'mukono', lat: 0.3562, lng: 32.7136, radiusKm: 3 },
  { name: 'Goma', district: 'mukono', lat: 0.3737, lng: 32.7086, radiusKm: 3 },
  { name: 'Mbalala', district: 'mukono', lat: 0.3667, lng: 32.8167, radiusKm: 3 },
  { name: 'Sonde', district: 'mukono', lat: 0.3949, lng: 32.6815, radiusKm: 3 },
  { name: 'Lugazi', district: 'buikwe', lat: 0.3693, lng: 32.9367, radiusKm: 3 },
  { name: 'Njeru', district: 'buikwe', lat: 0.4408, lng: 33.1797, radiusKm: 3 },
  { name: 'Nyenga', district: 'buikwe', lat: 0.3789, lng: 33.1372, radiusKm: 3 },
  { name: 'Nkokonjeru', district: 'buikwe', lat: 0.2365, lng: 32.9227, radiusKm: 3 },
  { name: 'Bugembe', district: 'jinja', lat: 0.4797, lng: 33.2344, radiusKm: 3 },
  { name: 'Walukuba', district: 'jinja', lat: 0.4472, lng: 33.2367, radiusKm: 3 },
  { name: 'Mpumudde', district: 'jinja', lat: 0.46, lng: 33.2052, radiusKm: 3 },
  { name: 'Kakira', district: 'jinja', lat: 0.5083, lng: 33.2878, radiusKm: 5 },
  { name: 'Bombo', district: 'luweero' },
  { name: 'Fort Portal', district: 'kabarole', lat: 0.65, lng: 30.2667, radiusKm: 3 },
  { name: 'Ishaka', district: 'bushenyi', lat: -0.5433, lng: 30.1372, radiusKm: 5 },
  { name: 'Nyendo', district: 'masaka', lat: -0.2939, lng: 31.735, radiusKm: 3 },
];

export const AREAS_ON_MAP = AREAS.filter((a): a is AreaOnMap => a.lat !== undefined);

/** /schools/kampala and /schools/ntinda are pages of their own: no school gets such an address. */
export const PLACE_SLUGS: ReadonlySet<string> = new Set([
  ...DISTRICTS.map((d) => d.slug),
  ...AREAS.map((a) => slugify(a.name)),
]);

/** "Lubaga" is "Rubaga" and "Natete" is "Nateete": l and r, capitals, spaces and double letters do not count. */
export const areaKey = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/l/g, 'r')
    .replace(/(.)\1+/g, '$1');

/** Typing mistakes between two words: letters added, left out, changed or swapped. */
export function typos(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  return d[a.length]![b.length]!;
}

/**
 * The areas for what is typed, best first: "ki" → Kisaasi, Kira…; "ntinda kampala" → Ntinda; a district's name →
 * all its areas. When nothing begins like that, one typing mistake is forgiven ("ntida").
 */
export function findAreas(text: string): AreaOnMap[] {
  let t = areaKey(text);
  if (t.length < 2) return [];
  const district = DISTRICTS.find((d) => {
    const k = areaKey(d.name);
    return AREAS_ON_MAP.some((a) => a.district === d.slug) && (t === k || t.startsWith(k) || t.endsWith(k));
  });
  const old = AREAS_ON_MAP.filter((a) => areaKey(a.name) === t);
  if (old.length) return old;
  const pool = district ? AREAS_ON_MAP.filter((a) => a.district === district.slug) : AREAS_ON_MAP;
  if (district) {
    t = t.replace(areaKey(district.name), '');
    if (!t) return pool;
  }
  const begins = pool.filter((a) => areaKey(a.name).startsWith(t));
  if (begins.length || t.length < 4) return begins;
  // "kampa": the rest of the district's name is still being typed.
  const coming = district ? undefined : DISTRICTS.find((d) => areaKey(d.name).startsWith(t));
  const its = AREAS_ON_MAP.filter((a) => a.district === coming?.slug);
  if (its.length || t.length < 5) return its;
  return pool.filter((a) => typos(areaKey(a.name), t) === 1);
}

export const kmBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  Math.hypot((a.lat - b.lat) * 110.6, (a.lng - b.lng) * 111.3 * Math.cos((a.lat * Math.PI) / 180));

/** The areas closest to a point, without the one it is the middle of. */
export const areasNear = (at: { lat: number; lng: number }, maxKm = 6): AreaOnMap[] =>
  AREAS_ON_MAP.map((a) => ({ a, km: kmBetween(a, at) }))
    .filter((x) => x.km > 0.05 && x.km <= maxKm)
    .sort((x, y) => x.km - y.km)
    .map((x) => x.a);

/** A district and how many schools it has in public. */
export interface DistrictCount {
  slug: string;
  name: string;
  region: string;
  schools: number;
}
