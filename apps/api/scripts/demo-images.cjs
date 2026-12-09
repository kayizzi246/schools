// Demo images for the demo data (run by release.cjs after the demo seed, or by hand in the api container):
//   node scripts/demo-images.cjs                 add pictures to demo items that have none
//   node scripts/demo-images.cjs --real-photos   only swap drawn demo school pictures for the photos (release.cjs runs it)
// Schools use real photos from scripts/demo-photos (Unsplash License, see demo-photos/CREDITS.md); generic
// classrooms and pupils only, never a photo of a named real school.
// Everything else is drawn with sharp (SVG → WebP, no downloads, no licences, no text so no fonts needed):
//   schools: campus, classroom, sports field · institutions: campus, library, lecture hall · materials: a cover
// Uploads them to the public bucket and links them (Photo rows with sm/md/lg variants, Material.coverKey).
// Demo schools and institutions also get a drawn crest logo (logoKey), also on --real-photos runs.
// Idempotent: listings that already have photos and materials that already have a cover are skipped.
const sharp = require('sharp');
// Low memory: one image at a time, no cache (the server and dev machines are small).
sharp.cache(false);
sharp.concurrency(1);
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { createPrismaClient } = require('@edu/db');

const env = process.env;
const s3 = new S3Client({
  region: env.S3_REGION || 'us-east-1',
  endpoint: env.S3_INTERNAL_ENDPOINT || env.S3_ENDPOINT,
  forcePathStyle: Boolean(env.S3_INTERNAL_ENDPOINT) || env.S3_FORCE_PATH_STYLE === 'true',
  credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});
const BUCKET = env.S3_BUCKET_PUBLIC || 'edu-public';
const PHOTO_DIR = require('node:path').join(__dirname, 'demo-photos');
const PHOTOS = require('node:fs').existsSync(PHOTO_DIR)
  ? require('node:fs')
      .readdirSync(PHOTO_DIR)
      .filter((f) => f.endsWith('.jpg'))
      .sort()
  : [];
const REPLACE = process.argv.includes('--real-photos');

// ---------- deterministic randomness per item ----------
function rng(seedText) {
  let h = 2166136261;
  for (const c of seedText) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let s = h >>> 0 || 1;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return {
    r,
    int: (a, b) => Math.floor(a + r() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(r() * arr.length)],
  };
}

const SKIES = [
  ['#7ec8f2', '#d9f1ff'],
  ['#5fa8e6', '#cfe9ff'],
  ['#f6b26b', '#fde3c4'],
  ['#8fb8ea', '#eaf3ff'],
];
const WALLS = ['#f4e6c8', '#efe2d0', '#e8d5b5', '#f2efe6', '#e9e1d3', '#dce6ef'];
const ROOFS = ['#9c3d2e', '#7a2e24', '#5b6770', '#8a5a2b', '#2f4b7c', '#3f6b4a'];
const ACCENTS = ['#091e6c', '#f39c32', '#1d6b37', '#a3261b', '#4b2fa3', '#22488f'];
const GREENS = ['#4f9a45', '#3f8a3a', '#5aa84f', '#478f3d'];

// ---------- scenes (1200 x 800) ----------
function tree(x, y, s, g) {
  return `<rect x="${x - 6 * s}" y="${y - 40 * s}" width="${12 * s}" height="${40 * s}" fill="#6b4a2b"/>
  <circle cx="${x}" cy="${y - 60 * s}" r="${34 * s}" fill="${g}"/>
  <circle cx="${x - 22 * s}" cy="${y - 45 * s}" r="${24 * s}" fill="${g}"/>
  <circle cx="${x + 22 * s}" cy="${y - 45 * s}" r="${24 * s}" fill="${g}"/>`;
}

function building(x, y, w, floors, wall, roof, accent, R) {
  const fh = 70;
  const h = floors * fh;
  const cols = Math.max(3, Math.floor(w / 70));
  let win = '';
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + 20 + c * ((w - 40) / cols);
      const wy = y - h + 18 + f * fh;
      win += `<rect x="${wx}" y="${wy}" width="${(w - 40) / cols - 16}" height="34" rx="3" fill="#2d4a66" opacity="0.85"/>
      <rect x="${wx}" y="${wy}" width="${(w - 40) / cols - 16}" height="34" rx="3" fill="none" stroke="#fff" stroke-width="3"/>`;
    }
  }
  const roofH = R.int(40, 70);
  return `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${wall}"/>
  <rect x="${x}" y="${y - h}" width="${w}" height="10" fill="${accent}" opacity="0.8"/>
  <polygon points="${x - 18},${y - h} ${x + w / 2},${y - h - roofH} ${x + w + 18},${y - h}" fill="${roof}"/>
  ${win}
  <rect x="${x + w / 2 - 28}" y="${y - 62}" width="56" height="62" fill="${accent}"/>
  <rect x="${x + w / 2 - 22}" y="${y - 56}" width="44" height="56" fill="#3a2a1a" opacity="0.6"/>`;
}

function campus(R) {
  const [s1, s2] = R.pick(SKIES);
  const g = R.pick(GREENS);
  const wall = R.pick(WALLS);
  const roof = R.pick(ROOFS);
  const accent = R.pick(ACCENTS);
  const ground = 620;
  let blocks = '';
  const n = R.int(1, 3);
  const widths = n === 1 ? [R.int(520, 700)] : n === 2 ? [R.int(380, 460), R.int(300, 380)] : [300, 340, 280];
  let x = 600 - widths.reduce((a, b) => a + b + 40, -40) / 2;
  for (const w of widths) {
    blocks += building(x, ground, w, R.int(1, 3), wall, roof, accent, R);
    x += w + 40;
  }
  let trees = '';
  for (let i = 0; i < R.int(3, 6); i++) trees += tree(R.int(30, 1170), ground + R.int(10, 40), R.r() * 0.5 + 0.8, g);
  const flagX = R.pick([90, 1110]);
  return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient></defs>
  <rect width="1200" height="800" fill="url(#sky)"/>
  <circle cx="${R.int(150, 1050)}" cy="${R.int(90, 160)}" r="${R.int(40, 60)}" fill="#fff6c8" opacity="0.9"/>
  <ellipse cx="300" cy="640" rx="520" ry="120" fill="${g}" opacity="0.55"/>
  <ellipse cx="950" cy="650" rx="520" ry="110" fill="${g}" opacity="0.45"/>
  ${blocks}
  <rect y="${ground}" width="1200" height="${800 - ground}" fill="${g}"/>
  <path d="M520 800 L560 ${ground} L640 ${ground} L680 800 Z" fill="#cdb89a"/>
  <rect x="${flagX}" y="${ground - 260}" width="8" height="260" fill="#666"/>
  ${['#000', '#fcdc04', '#d90000', '#000', '#fcdc04', '#d90000']
    .map((c, i) => `<rect x="${flagX + 8}" y="${ground - 258 + i * 10}" width="90" height="10" fill="${c}"/>`)
    .join('')}
  <circle cx="${flagX + 53}" cy="${ground - 228}" r="11" fill="#fff"/>
  ${trees}`;
}

function classroom(R) {
  const wall = R.pick(WALLS);
  const accent = R.pick(ACCENTS);
  let chalk = '';
  for (let i = 0; i < R.int(4, 7); i++) {
    const y = 140 + i * 38;
    chalk += `<line x1="300" y1="${y}" x2="${300 + R.int(250, 560)}" y2="${y}" stroke="#e8f0e8" stroke-width="5" stroke-linecap="round" opacity="0.8"/>`;
  }
  let desks = '';
  for (let row = 0; row < 3; row++) {
    for (let c = 0; c < 4; c++) {
      const w = 170 + row * 30;
      const x = 120 + c * (w + 40) - row * 40;
      const y = 520 + row * 95;
      desks += `<rect x="${x}" y="${y}" width="${w}" height="24" rx="4" fill="#9a6b3f"/>
      <rect x="${x + 12}" y="${y + 24}" width="10" height="${50 + row * 10}" fill="#6b4a2b"/>
      <rect x="${x + w - 22}" y="${y + 24}" width="10" height="${50 + row * 10}" fill="#6b4a2b"/>
      <rect x="${x + w / 2 - 40}" y="${y - 6}" width="34" height="8" fill="${R.pick(ACCENTS)}"/>`;
    }
  }
  return `<rect width="1200" height="800" fill="${wall}"/>
  <rect y="470" width="1200" height="330" fill="#b89a74"/>
  <rect x="260" y="90" width="680" height="300" rx="8" fill="#6b4a2b"/>
  <rect x="275" y="105" width="650" height="270" fill="#24493a"/>
  ${chalk}
  <rect x="40" y="110" width="160" height="220" fill="#bfe3f7" stroke="#fff" stroke-width="10"/>
  <line x1="120" y1="110" x2="120" y2="330" stroke="#fff" stroke-width="8"/>
  <rect x="1000" y="110" width="160" height="220" fill="#bfe3f7" stroke="#fff" stroke-width="10"/>
  <line x1="1080" y1="110" x2="1080" y2="330" stroke="#fff" stroke-width="8"/>
  <rect x="0" y="455" width="1200" height="16" fill="${accent}"/>
  ${desks}`;
}

function sportsField(R) {
  const [s1, s2] = R.pick(SKIES);
  const g = R.pick(GREENS);
  let stripes = '';
  for (let i = 0; i < 8; i++)
    stripes += `<rect x="0" y="${380 + i * 52}" width="1200" height="26" fill="#ffffff" opacity="0.06"/>`;
  let trees = '';
  for (let i = 0; i < 7; i++) trees += tree(80 + i * 175 + R.int(-30, 30), 360, 0.9, R.pick(GREENS));
  return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient></defs>
  <rect width="1200" height="800" fill="url(#sky)"/>
  ${trees}
  <rect y="360" width="1200" height="440" fill="${g}"/>
  ${stripes}
  <rect y="360" width="1200" height="40" fill="#c0563a"/>
  <rect x="120" y="440" width="960" height="320" fill="none" stroke="#fff" stroke-width="6"/>
  <line x1="600" y1="440" x2="600" y2="760" stroke="#fff" stroke-width="6"/>
  <circle cx="600" cy="600" r="70" fill="none" stroke="#fff" stroke-width="6"/>
  <rect x="120" y="530" width="110" height="140" fill="none" stroke="#fff" stroke-width="6"/>
  <rect x="970" y="530" width="110" height="140" fill="none" stroke="#fff" stroke-width="6"/>
  <rect x="96" y="560" width="24" height="80" fill="none" stroke="#eee" stroke-width="6"/>
  <rect x="1080" y="560" width="24" height="80" fill="none" stroke="#eee" stroke-width="6"/>
  <circle cx="${R.int(450, 750)}" cy="${R.int(560, 680)}" r="12" fill="#fff" stroke="#333" stroke-width="2"/>`;
}

function library(R) {
  const wall = R.pick(WALLS);
  let shelves = '';
  for (let s = 0; s < 3; s++) {
    const sx = 80 + s * 360;
    shelves += `<rect x="${sx}" y="120" width="320" height="560" fill="#7a5233"/>`;
    for (let row = 0; row < 5; row++) {
      const y = 140 + row * 108;
      shelves += `<rect x="${sx + 12}" y="${y + 88}" width="296" height="10" fill="#5a3c25"/>`;
      let bx = sx + 16;
      while (bx < sx + 296) {
        const w = R.int(14, 26);
        const h = R.int(60, 86);
        if (bx + w > sx + 304) break;
        shelves += `<rect x="${bx}" y="${y + 88 - h}" width="${w}" height="${h}" fill="${R.pick([...ACCENTS, ...ROOFS, '#d9a441', '#5c8a8a'])}"/>`;
        bx += w + 3;
      }
    }
  }
  return `<rect width="1200" height="800" fill="${wall}"/>
  <rect y="690" width="1200" height="110" fill="#9a7a58"/>
  ${shelves}
  <rect x="380" y="640" width="440" height="30" rx="6" fill="#6b4a2b"/>
  <rect x="410" y="670" width="16" height="90" fill="#5a3c25"/><rect x="774" y="670" width="16" height="90" fill="#5a3c25"/>
  <rect x="520" y="612" width="70" height="28" fill="${R.pick(ACCENTS)}"/><rect x="600" y="618" width="60" height="22" fill="#f4f4f4"/>`;
}

function lectureHall(R) {
  const wall = R.pick(['#e6e9ee', '#ece6dc', '#dfe6ee']);
  const accent = R.pick(ACCENTS);
  let rows = '';
  for (let r = 0; r < 6; r++) {
    const y = 470 + r * 55;
    const inset = 160 - r * 28;
    rows += `<rect x="${inset}" y="${y}" width="${1200 - inset * 2}" height="34" rx="6" fill="${r % 2 ? '#8a5a2b' : '#9a6b3f'}"/>`;
    for (let c = inset + 20; c < 1200 - inset - 40; c += 70)
      rows += `<rect x="${c}" y="${y + 34}" width="44" height="16" rx="3" fill="${accent}" opacity="0.9"/>`;
  }
  return `<rect width="1200" height="800" fill="${wall}"/>
  <rect x="300" y="70" width="600" height="320" rx="6" fill="#1c2733"/>
  <rect x="316" y="86" width="568" height="288" fill="#f4f6f9"/>
  <rect x="350" y="120" width="${R.int(200, 420)}" height="26" fill="${accent}"/>
  <rect x="350" y="170" width="${R.int(300, 480)}" height="14" fill="#9aa5b1"/>
  <rect x="350" y="200" width="${R.int(250, 480)}" height="14" fill="#9aa5b1"/>
  <rect x="350" y="230" width="${R.int(200, 480)}" height="14" fill="#9aa5b1"/>
  <rect x="${R.int(600, 700)}" y="270" width="140" height="80" fill="${R.pick(ACCENTS)}" opacity="0.7"/>
  <rect y="430" width="1200" height="370" fill="#b9a58a"/>
  ${rows}`;
}

// ---------- material covers (600 x 800) ----------
function cover(R, type) {
  const bg = R.pick(['#091e6c', '#1d6b37', '#4b2fa3', '#a3261b', '#22488f', '#8a4b00', '#1c2733', '#0f5e63']);
  const fg = R.pick(['#f39c32', '#fcdc04', '#7ec8f2', '#ffffff', '#f6b26b']);
  let shapes = '';
  for (let i = 0; i < 6; i++)
    shapes += `<circle cx="${R.int(0, 600)}" cy="${R.int(0, 800)}" r="${R.int(40, 160)}" fill="#ffffff" opacity="${(R.r() * 0.08 + 0.03).toFixed(2)}"/>`;
  const icons = {
    PAST_PAPER: `<rect x="200" y="260" width="200" height="260" rx="8" fill="#fff"/>${[0, 1, 2, 3, 4, 5, 6]
      .map((i) => `<rect x="225" y="${300 + i * 28}" width="${R.int(100, 150)}" height="10" rx="5" fill="${bg}" opacity="0.5"/>`)
      .join('')}<circle cx="370" cy="290" r="18" fill="${fg}"/>`,
    NOTES: `<rect x="190" y="250" width="220" height="280" rx="10" fill="#fffbe8"/>${[0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => `<line x1="210" y1="${290 + i * 28}" x2="390" y2="${290 + i * 28}" stroke="#9bc4e2" stroke-width="3"/>`)
      .join('')}<line x1="235" y1="250" x2="235" y2="530" stroke="#e57373" stroke-width="3"/>`,
    REVISION_GUIDE: `<rect x="185" y="250" width="230" height="280" rx="10" fill="#fff"/><path d="M230 400 l40 40 l90 -110" stroke="${bg}" stroke-width="22" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    EBOOK: `<rect x="180" y="250" width="240" height="300" rx="16" fill="#1c2733"/><rect x="198" y="272" width="204" height="250" rx="4" fill="#f4f6f9"/>${[0, 1, 2, 3, 4, 5]
      .map((i) => `<rect x="215" y="${295 + i * 34}" width="${R.int(110, 170)}" height="10" rx="5" fill="#9aa5b1"/>`)
      .join('')}`,
    VIDEO: `<circle cx="300" cy="400" r="130" fill="#fff" opacity="0.95"/><polygon points="265,330 265,470 385,400" fill="${bg}"/>`,
    COURSE: `<polygon points="300,280 470,350 300,420 130,350" fill="#fff"/><rect x="215" y="380" width="170" height="80" fill="#fff" opacity="0.9"/><line x1="450" y1="360" x2="450" y2="460" stroke="${fg}" stroke-width="8"/><circle cx="450" cy="468" r="14" fill="${fg}"/>`,
  };
  return `<rect width="600" height="800" fill="${bg}"/>${shapes}
  <rect x="0" y="0" width="600" height="150" fill="${fg}" opacity="0.9"/>
  <rect x="40" y="50" width="${R.int(260, 420)}" height="22" rx="11" fill="${bg}" opacity="0.8"/>
  <rect x="40" y="88" width="${R.int(160, 300)}" height="14" rx="7" fill="${bg}" opacity="0.5"/>
  ${icons[type] || icons.NOTES}
  <rect x="0" y="700" width="600" height="100" fill="#000" opacity="0.18"/>
  <rect x="40" y="735" width="${R.int(180, 320)}" height="16" rx="8" fill="#fff" opacity="0.8"/>`;
}

// ---------- crest logos (512 x 512, no text) ----------
const CREST_COLOURS = [
  ['#091e6c', '#f39c32'],
  ['#1d6b37', '#f4c542'],
  ['#7a1f2b', '#f2d16b'],
  ['#22488f', '#ffffff'],
  ['#4b2fa3', '#f39c32'],
  ['#0f5f6b', '#f6e7b4'],
  ['#3a3a3a', '#e0a82e'],
  ['#a3261b', '#ffffff'],
];
const EMBLEMS = {
  book: (c) => `<path d="M176 230 Q216 210 256 232 Q296 210 336 230 L336 330 Q296 312 256 334 Q216 312 176 330 Z" fill="${c}"/>
    <path d="M256 232 L256 334" stroke="rgba(0,0,0,.25)" stroke-width="6"/>`,
  star: (c) => `<path d="M256 200 L276 258 L338 258 L288 294 L306 354 L256 318 L206 354 L224 294 L174 258 L236 258 Z" fill="${c}"/>`,
  torch: (c) => `<path d="M236 270 L276 270 L266 360 L246 360 Z" fill="${c}"/>
    <path d="M256 196 C286 226 290 248 256 266 C222 248 226 226 256 196 Z" fill="${c}" opacity=".9"/>`,
  tree: (c) => `<circle cx="256" cy="250" r="56" fill="${c}"/><rect x="246" y="290" width="20" height="70" rx="4" fill="${c}"/>`,
  cap: (c) => `<path d="M256 214 L346 252 L256 290 L166 252 Z" fill="${c}"/>
    <path d="M206 272 L206 316 Q256 344 306 316 L306 272 L256 294 Z" fill="${c}" opacity=".85"/>
    <path d="M336 256 L336 312" stroke="${c}" stroke-width="6"/>`,
};
function crest(R) {
  const [main, accent] = R.pick(CREST_COLOURS);
  const emblem = EMBLEMS[R.pick(Object.keys(EMBLEMS))](accent);
  const band = R.pick([
    `<path d="M116 170 L396 170 L396 196 L116 196 Z" fill="${accent}" opacity=".9"/>`,
    `<path d="M128 360 L384 360 L370 392 L142 392 Z" fill="${accent}" opacity=".9"/>`,
    '',
  ]);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    <rect width="512" height="512" fill="#ffffff"/>
    <path d="M256 52 L420 104 L420 250 C420 352 352 420 256 462 C160 420 92 352 92 250 L92 104 Z" fill="${accent}"/>
    <path d="M256 72 L402 118 L402 250 C402 340 342 402 256 440 C170 402 110 340 110 250 L110 118 Z" fill="${main}"/>
    ${band}${emblem}
  </svg>`;
}

/**
 * Crest logos for demo listings without a logo. Only listings whose photos are demo pictures (keys under demo/)
 * are touched, so it is safe on every release and never adds a logo to a real school or institution.
 */
async function demoLogos(prisma) {
  let n = 0;
  const demo = { some: { key: { startsWith: 'demo/' } } };
  const sel = { id: true, slug: true };
  const rows = [
    ...(await prisma.school.findMany({ where: { logoKey: null, photos: demo }, select: sel })).map((x) => ['school', x]),
    ...(await prisma.institution.findMany({ where: { logoKey: null, photos: demo }, select: sel })).map((x) => [
      'institution',
      x,
    ]),
  ];
  for (const [kind, x] of rows) {
    const key = `demo/${kind}s/${x.slug}/logo.webp`;
    await put(key, await sharp(Buffer.from(crest(rng(`logo:${x.slug}`)))).resize(256, 256).webp({ quality: 85 }).toBuffer());
    if (kind === 'school') await prisma.school.update({ where: { id: x.id }, data: { logoKey: key } });
    else await prisma.institution.update({ where: { id: x.id }, data: { logoKey: key } });
    n++;
  }
  if (n) console.log(`Demo images: ${n} crest logos.`);
}

// ---------- rendering + upload ----------
async function put(key, body) {
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: 'image/webp' }));
}

async function uploadPhoto(base, svgBody, w = 1200, h = 800) {
  const png = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${svgBody}</svg>`))
    .png()
    .toBuffer();
  return uploadImage(base, png, w, h);
}

/** A photo from scripts/demo-photos, cropped to 3:2 (1200 x 800). */
async function uploadFile(base, file) {
  const buf = await sharp(require('node:path').join(PHOTO_DIR, file))
    .resize(1200, 800, { fit: 'cover' })
    .toBuffer();
  return uploadImage(base, buf, 1200, 800);
}

async function uploadImage(base, png, w, h) {
  const key = `${base}.webp`;
  await put(key, await sharp(png).webp({ quality: 80 }).toBuffer());
  const variants = {};
  for (const [name, width] of [
    ['sm', 400],
    ['md', 800],
    ['lg', 1200],
  ]) {
    const vk = `${base}-${name}.webp`;
    await put(vk, await sharp(png).resize({ width }).webp({ quality: name === 'sm' ? 70 : 78 }).toBuffer());
    variants[name] = vk;
  }
  return { key, variants, width: w, height: h };
}

async function main() {
  const prisma = createPrismaClient();
  let photos = 0;
  let covers = 0;
  try {
    // --real-photos: swap ONLY drawn demo school pictures (keys demo/schools/<slug>/<n>; real ones end in /p<n>).
    // Schools with their own uploads are never touched and nothing else is added, so it is safe on every release.
    let only = null;
    if (REPLACE) {
      if (!PHOTOS.length) {
        console.log('No photos in scripts/demo-photos: nothing to swap.');
        return await demoLogos(prisma);
      }
      const drawn = { schoolId: { not: null }, key: { startsWith: 'demo/schools/' }, NOT: { key: { contains: '/p' } } };
      const rows = await prisma.photo.findMany({ where: drawn, select: { schoolId: true } });
      only = [...new Set(rows.map((r) => r.schoolId))];
      if (!only.length) {
        console.log('Demo school photos: already real, nothing to swap.');
        return await demoLogos(prisma);
      }
      const gone = await prisma.photo.deleteMany({ where: drawn });
      console.log(`Removed ${gone.count} drawn pictures from ${only.length} demo schools.`);
    }
    const schools = await prisma.school.findMany({
      where: only ? { id: { in: only }, photos: { none: {} } } : { photos: { none: {} } },
      select: { id: true, slug: true },
      orderBy: { slug: 'asc' },
    });
    // Photos of a classroom or a sports field are linked to that facility (the school page shows them in
    // "School facilities"); the school gets the facility too if it did not list it.
    const facilityIds = Object.fromEntries(
      (await prisma.facility.findMany({ where: { slug: { in: ['classrooms', 'sports-field'] } } })).map((x) => [x.slug, x.id]),
    );
    const facilityOf = (name) =>
      name.startsWith('classroom') ? 'classrooms' : name.startsWith('sports-field') ? 'sports-field' : null;
    const CAPTION = { classrooms: 'A classroom', 'sports-field': 'Sports field' };
    const linkFacility = async (schoolId, slug) => {
      const id = slug && facilityIds[slug];
      if (!id) return {};
      await prisma.school.update({ where: { id: schoolId }, data: { facilities: { connect: { id } } } });
      return { facilityId: id };
    };
    for (const [n, s] of schools.entries()) {
      const R = rng(s.slug);
      if (PHOTOS.length) {
        // Three different photos per school; neighbouring schools start on different photos.
        const captions = ['Our school', 'Learning', 'School life'];
        for (let i = 0; i < 3; i++) {
          const file = PHOTOS[(n + i * 3) % PHOTOS.length];
          const img = await uploadFile(`demo/schools/${s.slug}/p${i + 1}`, file);
          const fac = facilityOf(file);
          const link = await linkFacility(s.id, fac);
          const caption = fac ? CAPTION[fac] : captions[i];
          await prisma.photo.create({ data: { schoolId: s.id, caption, sortOrder: i, isCover: i === 0, ...img, ...link } });
          photos++;
        }
        continue;
      }
      const scenes = [
        ['Our campus', campus],
        ['A classroom', classroom],
        ['Sports field', sportsField],
      ];
      for (const [i, [caption, draw]] of scenes.entries()) {
        const img = await uploadPhoto(`demo/schools/${s.slug}/${i + 1}`, draw(R));
        const link = await linkFacility(s.id, i === 1 ? 'classrooms' : i === 2 ? 'sports-field' : null);
        await prisma.photo.create({ data: { schoolId: s.id, caption, sortOrder: i, isCover: i === 0, ...img, ...link } });
        photos++;
      }
    }
    if (REPLACE) {
      console.log(`Demo images: ${photos} real school photos.`);
      await demoLogos(prisma);
      return;
    }
    const insts = await prisma.institution.findMany({ where: { photos: { none: {} } }, select: { id: true, slug: true } });
    for (const s of insts) {
      const R = rng(s.slug);
      const scenes = [
        ['Main campus', campus],
        ['Library', library],
        ['Lecture hall', lectureHall],
      ];
      for (const [i, [caption, draw]] of scenes.entries()) {
        const img = await uploadPhoto(`demo/institutions/${s.slug}/${i + 1}`, draw(R));
        await prisma.photo.create({ data: { institutionId: s.id, caption, sortOrder: i, isCover: i === 0, ...img } });
        photos++;
      }
    }
    const materials = await prisma.material.findMany({ where: { coverKey: null }, select: { id: true, slug: true, type: true } });
    for (const m of materials) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800">${cover(rng(m.slug), m.type)}</svg>`;
      const key = `demo/materials/${m.slug}.webp`;
      await put(key, await sharp(Buffer.from(svg)).webp({ quality: 80 }).toBuffer());
      await prisma.material.update({ where: { id: m.id }, data: { coverKey: key } });
      covers++;
    }
    console.log(`Demo images: ${photos} photos, ${covers} material covers.`);
    await demoLogos(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
