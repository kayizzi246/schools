// Makes data/places.json.gz: the schools, villages and sub-counties of Uganda with their points, by district
// (OpenStreetMap, ODbL). Only needed again to refresh the map data; build the api first.
//   node scripts/make-places.cjs <folder with schools.json, places.json, districts.json> <districts.txt: id|name|slug>
// The three files are answers of https://overpass-api.de/api/interpreter for area ISO3166-1=UG:
//   schools   nwr[amenity=school][name](area.a);out center tags;
//   places    nwr[place][name](area.a);out center tags;
//   districts rel[boundary=administrative][admin_level~"^[45]$"][name](area.a);out geom;
const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { schoolKeys, placeKey } = require('../dist/places/match-point.js');

const [dir, list] = process.argv.slice(2);
const load = (f) => JSON.parse(fs.readFileSync(path.join(dir, `${f}.json`), 'utf8')).elements;
const letters = (s) =>
  s
    .toLowerCase()
    .replace(/district/g, '')
    .replace(/[^a-z]/g, '');
const SAME = { luwero: 'luweero', ssembabule: 'sembabule', kassanda: 'kasanda' };
// Cities cut out of the district the listings still name.
const CITY = {
  fortportalcity: 'kabarole',
  entebbecity: 'wakiso',
  soroticity: 'soroti',
  mbalecity: 'mbale',
  jinjacity: 'jinja',
  masakacity: 'masaka',
  mbararacity: 'mbarara',
  aruacity: 'arua',
  hoimacity: 'hoima',
  gulucity: 'gulu',
  liracity: 'lira',
};
const key = (s) => SAME[letters(s)] ?? letters(s);
const round = (n) => Math.round(n * 1e4) / 1e4;

const districts = fs
  .readFileSync(list, 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((l) => l.split('|'))
  .map(([, name, slug]) => ({ name, slug, key: key(name) }));
const shapes = load('districts').map((r) => {
  const edges = [];
  for (const m of r.members)
    if (m.type === 'way' && m.role !== 'inner' && m.geometry)
      for (let i = 1; i < m.geometry.length; i++)
        if (m.geometry[i] && m.geometry[i - 1])
          edges.push([m.geometry[i - 1].lat, m.geometry[i - 1].lon, m.geometry[i].lat, m.geometry[i].lon]);
  return { name: r.tags.name, level: r.tags.admin_level, key: key(r.tags.name), b: r.bounds, edges };
});
const inside = (s, lat, lng) => {
  if (lat < s.b.minlat || lat > s.b.maxlat || lng < s.b.minlon || lng > s.b.maxlon) return false;
  let odd = false;
  for (const [y1, x1, y2, x2] of s.edges)
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) odd = !odd;
  return odd;
};
const byKey = new Map();
for (const d of districts) {
  const s = shapes.filter((x) => x.level === '4' && (x.key === d.key || CITY[x.key] === d.key));
  if (!s.length) console.log('No boundary:', d.name);
  else byKey.set(d.slug, s);
}
console.log(
  'Boundaries not ours:',
  shapes
    .filter((s) => s.level === '4' && !districts.some((d) => d.key === s.key))
    .map((s) => s.name)
    .join(', '),
);

const out = Object.fromEntries(
  districts.map((d) => [d.slug, { centre: null, schools: {}, villages: {}, areas: {} }]),
);
const add = (o, k, pt) => {
  if (k.length > 2) (Object.hasOwn(o, k) ? o[k] : (o[k] = [])).push(pt);
};
const slugAt = (lat, lng) =>
  districts.find((d) => byKey.has(d.slug) && byKey.get(d.slug).some((s) => inside(s, lat, lng)))?.slug;
const pt = (e) => [round(e.lat ?? e.center.lat), round(e.lon ?? e.center.lon)];
const towns = {};
let none = 0;
for (const e of load('places')) {
  const at = pt(e);
  const slug = slugAt(...at);
  if (!slug) {
    none++;
    continue;
  }
  if (/^(country|region|farm|square|plot|hotel|public)$/.test(e.tags.place)) continue;
  add(out[slug].villages, placeKey(e.tags.name), at);
  if (/^(town|city)$/.test(e.tags.place))
    (towns[slug] ??= []).push({ k: placeKey(e.tags.name), at, city: e.tags.place === 'city' });
}
for (const e of load('schools')) {
  const at = pt(e);
  const slug = slugAt(...at);
  if (!slug) {
    none++;
    continue;
  }
  for (const k of schoolKeys(e.tags.name)) add(out[slug].schools, k, at);
  // The survey of the schools wrote the sub-county and the parish with each of them.
  for (const t of ['addr:subcounty', 'addr:parish'])
    if (e.tags[t]) add(out[slug].areas, placeKey(e.tags[t]), at);
}
const mid = (p) => [0, 1].map((i) => p.map((x) => x[i]).sort((a, b) => a - b)[p.length >> 1]);
for (const [slug, d] of Object.entries(out)) {
  // Of a sub-county only its middle is kept.
  for (const k of Object.keys(d.areas)) d.areas[k] = [mid(d.areas[k])];
  const all = Object.values(d.schools).flat();
  const own = districts.find((x) => x.slug === slug);
  const town = towns[slug]?.find((t) => t.k === placeKey(own.name)) ?? towns[slug]?.find((t) => t.city);
  const b = byKey.get(slug)?.[0].b;
  d.centre =
    town?.at ??
    (all.length ? mid(all) : b ? [round((b.minlat + b.maxlat) / 2), round((b.minlon + b.maxlon) / 2)] : null);
  if (!d.centre) console.log('No middle:', slug);
}
fs.writeFileSync(path.join(__dirname, '../data/places.json.gz'), gzipSync(JSON.stringify(out), { level: 9 }));
console.log('Outside every district:', none);
