// Puts the schools of the owner's old site (iwatsolutions.com, read into a .jsonl file) on this one (owner, 2026-12-30).
//   node scripts/import-old-site.cjs <schools.jsonl> --dry-run   only says what it would do
//   node scripts/import-old-site.cjs <schools.jsonl>             does it; can be run again: it finishes what is missing
//   (dev: pnpm --filter @edu/api import-old-site <file>; build the api first)
//
// The rules of the Access upload: new schools are live at once with no owner; a school that is here already only gets
// what is empty; a school with a team of its own is never changed. Nothing is guessed: day or boarding, or girls and
// boys, are shown only when both are known. Head teachers' names stay in the file. Logos: afterwards run clean-logos.cjs.
const fs = require('node:fs');
const { createPrismaClient } = require('@edu/db');
const { niceName, typeOfLevels, profileStrength } = require('@edu/shared');
const { nameKey } = require('../dist/admin/access-file.js');

const { RELIGIONS, CURRICULA } = require('@edu/shared');

const SITE = 'https://www.iwatsolutions.com';
const DISTRICT = { luwero: 'luweero', ssembabule: 'sembabule', kasangati: 'wakiso' };
const letters = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/\b(city|bomba)\b/g, '')
    .replace(/[^a-z]/g, '');

function after(lines, label) {
  const i = lines.indexOf(label);
  return i < 0 ? null : (lines[i + 1] ?? null);
}

/** What the school's own website says (rec.web, read by hand and by agents), as columns; only what is of the right kind. */
function ownSite(web) {
  if (!web) return {};
  const words = (v, max) =>
    (Array.isArray(v) ? v : [])
      .filter((x) => typeof x === 'string' && x.trim())
      .map((x) => x.trim().slice(0, max));
  const one = (v, list) => (list.includes(v) ? v : null);
  return {
    description: typeof web.description === 'string' ? web.description.trim().slice(0, 1500) || null : null,
    foundedYear:
      Number.isInteger(web.foundedYear) &&
      web.foundedYear > 1850 &&
      web.foundedYear <= new Date().getFullYear()
        ? web.foundedYear
        : null,
    religion: one(web.religion, RELIGIONS),
    otherFacilities: words(web.otherFacilities, 60).slice(0, 6),
    combinationsALevel: words(web.combinations, 20).slice(0, 30),
    day: one(web.boardingType, ['DAY', 'BOARDING', 'BOTH']),
    gender: one(web.gender, ['BOYS', 'GIRLS', 'MIXED']),
    curricula: words(web.curricula, 20).filter((c) => CURRICULA.includes(c)),
    phone: /^\+256\d{9}$/.test(web.phone ?? '') ? web.phone : null,
    email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(web.email ?? '') ? web.email.toLowerCase() : null,
    address: typeof web.address === 'string' ? web.address.trim().slice(0, 200) || null : null,
  };
}

/** A page of the old site as the columns of a school; `why` when it cannot be used. */
function read(rec) {
  const { ld } = rec;
  const lines = (rec.text ?? '').split('\n').map((l) => l.trim());
  const name = niceName(String(ld.name).trim().slice(0, 120));
  if (name.length < 3) return { why: 'No name' };
  const level = after(lines, 'School level');
  const more = (after(lines, 'Levels') ?? '').toLowerCase();
  const rank = (exam) => {
    const at = lines.findIndex(
      (l, i) => l === exam && /^20\d\d$/.test(lines[i + 1] ?? '') && lines[i + 2] === 'results',
    );
    if (at < 0) return null;
    const part = lines.slice(at, at + 24);
    const uganda = part.indexOf('in Uganda');
    return uganda > 2 && part[uganda - 2] === 'of'
      ? `${exam} ${lines[at + 1]}: ${part[uganda - 3]} of ${part[uganda - 1]}`
      : null;
  };
  const has = (exam) => lines.some((l, i) => l === exam && lines[i + 2] === 'results');
  const levels = [];
  if (/nursery|kindergarten|pre-?primary/i.test(`${level} ${more}`) || /\bnursery\b/i.test(name))
    levels.push('KINDERGARTEN');
  if (/^primary/i.test(level ?? '') || /(^|[^-e])primary/.test(more) || has('PLE')) levels.push('PRIMARY');
  if (/secondary/i.test(level ?? '')) {
    const a = /a level/.test(more) || has('UACE');
    // "International" and "Vocational" say the kind of school, not the classes.
    if (!/level/.test(more) || /o level/.test(more) || has('UCE')) levels.push('O_LEVEL');
    if (a) levels.push('A_LEVEL');
  }
  if (!levels.length) return { why: `Not a school we list (${level ?? 'no level'})` };
  const own = ownSite(rec.web);
  const day =
    { Day: 'DAY', Boarding: 'BOARDING', 'Day & boarding': 'BOTH' }[after(lines, 'Day or boarding')] ??
    own.day;
  const gender = /\bgirls?\b/i.test(name) ? 'GIRLS' : /\bboys?\b/i.test(name) ? 'BOYS' : own.gender;
  // Every number of the school, never whose it is (owner, 2026-12-30: "if the school has two numbers, add both").
  const phones = [
    ...new Set(
      [ld.telephone, ...[ld.contactPoint ?? []].flat().map((c) => c?.telephone), own.phone]
        .map((v) => String(v ?? '').replace(/[^+\d]/g, ''))
        .filter((v) => /^\+256\d{9}$/.test(v)),
    ),
  ];
  const web = [ld.sameAs ?? []]
    .flat()
    .find(
      (u) =>
        /^https?:\/\/[^\s]+\.[^\s]+$/.test(u) && !/facebook|twitter|instagram|youtube|tiktok|x\.com/i.test(u),
    );
  const place = [ld.address.streetAddress, ld.address.addressLocality].filter(
    (x) => x && x !== ld.address.addressRegion,
  );
  const district = letters(ld.address.addressRegion);
  const unebRanking = rank('UACE') ?? rank('UCE') ?? rank('PLE');
  const exam = /^(\w+ \d{4}): ([\d,]+) of/.exec(unebRanking ?? '');
  return {
    slug: rec.slug,
    web: rec.web ?? null,
    names: [name, ...(ld.alternateName ?? [])],
    district: DISTRICT[district] ?? district,
    districtText: ld.address.addressRegion,
    logo: typeof ld.logo === 'string' && ld.logo.startsWith(`${SITE}/api/files/`) ? ld.logo : null,
    data: {
      name,
      type: more === 'international' ? 'INTERNATIONAL_SCHOOL' : typeOfLevels(levels),
      levels,
      boardingType: day ?? 'DAY',
      gender: gender ?? 'MIXED',
      categoryKnown: Boolean(day && gender),
      curricula: own.curricula?.length ? own.curricula : more === 'international' ? [] : ['UNEB'],
      vocationalStatus: more === 'vocational' ? 'VOCATIONAL' : null,
      ownership: { Government: 'GOVERNMENT', Private: 'PRIVATE' }[after(lines, 'Ownership')] ?? null,
      phone: phones[0] ?? null,
      otherPhones: phones.slice(1, 6),
      email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(ld.email ?? '')
        ? ld.email.toLowerCase()
        : (own.email ?? null),
      website: web && web.length <= 200 ? web : null,
      // The parish and the sub-county, without saying one name twice.
      address: [...new Set(place)].join(', ').slice(0, 200) || own.address || null,
      registrationNo: ld.identifier?.value ? `EMIS ${ld.identifier.value}` : null,
      unebRanking,
      examRank: exam ? Number(exam[2].replace(/,/g, '')) : null,
      examRankIn: exam ? exam[1] : null,
      description: own.description ?? null,
      foundedYear: own.foundedYear ?? null,
      religion: own.religion ?? null,
      otherFacilities: own.otherFacilities ?? [],
      combinationsALevel: own.combinationsALevel ?? [],
    },
  };
}

const FILL = [
  'type',
  'ownership',
  'phone',
  'otherPhones',
  'email',
  'website',
  'address',
  'registrationNo',
  'unebRanking',
  'examRank',
  'examRankIn',
  'description',
  'foundedYear',
  'religion',
  'otherFacilities',
  'combinationsALevel',
];
const none = (v) => v == null || (Array.isArray(v) && !v.length);
const phonesOf = (d) => [d.phone, ...(d.otherPhones ?? [])].filter(Boolean);
/** The numbers of `data` that `now` does not have. */
const morePhones = (now, data) => {
  const known = [...phonesOf(now), now.bursarPhone, now.directorPhone];
  return phonesOf(data).filter((p) => !known.includes(p));
};
/** No number in common, though both have one. */
const otherNumbers = (a, b) =>
  phonesOf(a).length > 0 && phonesOf(b).length > 0 && !phonesOf(b).some((p) => phonesOf(a).includes(p));
const empties = (now, data) => {
  const found = Object.fromEntries(
    FILL.filter((k) => none(now[k]) && !none(data[k])).map((k) => [k, data[k]]),
  );
  delete found.otherPhones;
  if (none(now.otherPhones)) {
    // Without a number yet, the first one becomes `phone`.
    const more = morePhones({ ...now, phone: now.phone ?? found.phone }, data).slice(0, 5);
    if (more.length) found.otherPhones = more;
  }
  return found;
};
/** Added from the old site without day / boarding and boys / girls: known now. */
const category = (now, data) =>
  now.needsClaim && now.categoryKnown === false && data.categoryKnown
    ? { boardingType: data.boardingType, gender: data.gender, categoryKnown: true }
    : {};

/** What to add and what to fill in. `now`: the schools on the site. */
function plan(records, now, districts) {
  const byLetters = new Map(districts.map((d) => [letters(d.name), d]));
  const bySlug = new Map(now.map((s) => [s.slug, s]));
  const byName = new Map(now.map((s) => [`${nameKey(s.name)}|${s.districtId}`, s]));
  const add = [];
  const fill = new Map();
  const logos = [];
  /** Facilities and photos from the schools' own websites; saved apart, because they are not columns. */
  const web = [];
  const out = {};
  const left = [];
  const count = { read: 0, here: 0, team: 0, twice: 0 };
  const mine = new Map();
  const leave = (why, name) => {
    out[why] = (out[why] ?? 0) + 1;
    left.push({ name, reason: why });
  };
  // The fullest page of a school first, so its twin only adds to it.
  const weight = (r) => FILL.filter((k) => !none(r.data?.[k])).length;
  const rows = records
    .map((r) => ({ ...read(r), title: String(r.ld.name) }))
    .sort((a, b) => weight(b) - weight(a));
  // Run again: a school that is here is also known by its other names on the old site, which are not saved here.
  for (const r of rows) {
    const s = !r.why && bySlug.get(r.slug);
    if (s)
      for (const n of r.names) {
        const k = `${nameKey(n)}|${s.districtId}`;
        if (!byName.has(k)) byName.set(k, s);
      }
  }
  for (const r of rows) {
    count.read++;
    if (r.why) {
      leave(r.why, r.title);
      continue;
    }
    const d = byLetters.get(r.district);
    if (!d) {
      leave(`District not known: ${r.districtText}`, r.title);
      continue;
    }
    const keys = r.names.map((n) => `${nameKey(n)}|${d.id}`);
    const named = keys.map((k) => byName.get(k)).find(Boolean);
    // Added by an earlier run of this script, with other numbers: another school with the same name.
    const another =
      named?.needsClaim &&
      ((named.registrationNo && r.data.registrationNo && named.registrationNo !== r.data.registrationNo) ||
        otherNumbers(named, r.data));
    const here = bySlug.get(r.slug) ?? (another ? undefined : named);
    if (here) {
      count.here++;
      if (here._count.memberships) {
        count.team++;
        continue;
      }
      const data = { ...empties(here, r.data), ...category(here, r.data), ...fill.get(here.id) };
      if (Object.keys(data).length) fill.set(here.id, data);
      if (r.logo && !here.logoKey) logos.push({ slug: here.slug, url: r.logo });
      if (r.web) web.push({ slug: here.slug, web: r.web });
      continue;
    }
    // Two pages with one name in a district are one school, unless their numbers say otherwise.
    const twin = keys.map((k) => mine.get(k)).find(Boolean);
    const differs = (k) => twin.data[k] && r.data[k] && twin.data[k] !== r.data[k];
    if (twin && !differs('registrationNo') && !otherNumbers(twin.data, r.data)) {
      count.twice++;
      Object.assign(twin.data, empties(twin.data, r.data));
      twin.data.otherPhones = [...twin.data.otherPhones, ...morePhones(twin.data, r.data)].slice(0, 5);
      twin.data.levels = [...new Set([...twin.data.levels, ...r.data.levels])];
      twin.data.type = typeOfLevels(twin.data.levels);
      if (r.logo && !twin.logo) twin.logo = r.logo;
      continue;
    }
    const row = { ...r, districtId: d.id };
    add.push(row);
    for (const k of keys) if (!mine.has(k)) mine.set(k, row);
  }
  for (const r of add) if (r.logo) logos.push({ slug: r.slug, url: r.logo });
  for (const r of add) if (r.web) web.push({ slug: r.slug, web: r.web });
  return { add, fill, logos, web, count, out, left };
}

const score = (d) =>
  profileStrength({ ...d, photos: 0, hasCover: false, documents: 0, fees: 0, lat: null }, 'school').score;

async function saveLogos(prisma, logos) {
  const sharp = require('sharp');
  const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
  const env = process.env;
  const s3 = new S3Client({
    region: env.S3_REGION || 'us-east-1',
    endpoint: env.S3_INTERNAL_ENDPOINT || env.S3_ENDPOINT,
    forcePathStyle: Boolean(env.S3_INTERNAL_ENDPOINT) || env.S3_FORCE_PATH_STYLE === 'true',
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  let saved = 0;
  let next = 0;
  const work = async () => {
    while (next < logos.length) {
      const { slug, url } = logos[next++];
      try {
        const s = await prisma.school.findUnique({ where: { slug }, select: { id: true, logoKey: true } });
        if (!s || s.logoKey) continue;
        const r = await fetch(url, { signal: AbortSignal.timeout(40_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        // Drawn again as a PNG: only a real picture gets through.
        const png = await sharp(Buffer.from(await r.arrayBuffer()))
          .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
          .png()
          .toBuffer();
        const key = `schools/${s.id}/logo/old-site.png`;
        await s3.send(
          new PutObjectCommand({
            Bucket: env.S3_BUCKET_PUBLIC || 'edu-public',
            Key: key,
            Body: png,
            ContentType: 'image/png',
          }),
        );
        await prisma.school.updateMany({ where: { id: s.id, logoKey: null }, data: { logoKey: key } });
        saved++;
      } catch (e) {
        console.warn(`Logo of ${slug}: skipped (${e.message})`);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, work));
  return saved;
}

/** The lines of the file. The last one may be half written while the old site is still being read. */
function parse(text) {
  const bySlug = new Map();
  for (const raw of text.split('\n')) {
    // A power cut leaves empty bytes at the start of a line.
    const line = raw.replace(/^\0+/, '');
    if (!line) continue;
    try {
      const r = JSON.parse(line);
      if (/^[a-z0-9-]{1,200}$/.test(r?.slug) && r.ld?.name && r.ld.address) bySlug.set(r.slug, r);
    } catch {
      // half a line
    }
  }
  return [...bySlug.values()];
}

/** What the file would do on the site as it is now. Writes nothing. */
async function prepare(prisma, records) {
  const [now, districts] = await Promise.all([
    prisma.school.findMany({ include: { _count: { select: { memberships: true } } } }),
    prisma.district.findMany({ select: { id: true, name: true } }),
  ]);
  return { ...plan(records, now, districts), before: now.length };
}

/** Adds and fills in, without the logos. If it stops half way, the next run finishes it. */
async function save(prisma, p, log = () => {}) {
  for (let i = 0; i < p.add.length; i += 500) {
    const part = p.add.slice(i, i + 500);
    await prisma.school.createMany({
      data: part.map((r) => ({
        ...r.data,
        slug: r.slug,
        districtId: r.districtId,
        status: 'VERIFIED',
        needsClaim: true,
        verifiedAt: new Date(),
        profileScore: score(r.data),
      })),
      skipDuplicates: true,
    });
    if (i % 5000 === 0) log(`Added ${i + part.length} of ${p.add.length}`);
  }
  for (const [id, data] of p.fill) await prisma.school.update({ where: { id }, data });
}

async function main() {
  const DRY = process.argv.includes('--dry-run');
  const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!file) throw new Error('Give the .jsonl file');
  const prisma = createPrismaClient();
  const p = await prepare(prisma, parse(fs.readFileSync(file, 'utf8')));
  console.log(`${p.count.read} pages read; ${p.before} schools here before`);
  console.log(
    `New: ${p.add.length}. Here already: ${p.count.here} (${p.fill.size} get something that was empty, ${p.count.team} with their own team are left alone). Twice on the old site: ${p.count.twice}. Logos: ${p.logos.length}`,
  );
  for (const [why, n] of Object.entries(p.out)) console.log(`Left out, ${why}: ${n}`);
  if (!DRY) {
    await save(prisma, p, console.log);
    const logos = process.argv.includes('--no-logos') ? 0 : await saveLogos(prisma, p.logos);
    await prisma.auditLog.create({
      data: {
        entity: 'School',
        entityId: 'old-site',
        action: 'import_old_site',
        after: { new: p.add.length, filled: p.fill.size, logos },
      },
    });
    console.log(
      `Done: ${p.add.length} added, ${p.fill.size} filled in, ${logos} logos. Now run clean-logos.cjs.`,
    );
  }
  await prisma.$disconnect();
}

module.exports = { read, plan, parse, prepare, save };
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
