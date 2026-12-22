// Generates the PWA icons and the favicon (run scripts/make-logo.cjs first; uses sharp from apps/api).
// Run: node scripts/make-icons.cjs
// - App icons: the logo's emblem (assets-src/logo-mark-large.png) on a white square.
// - Favicon (browser tab): the round magnifier with the school (assets-src/logo-favicon-large.png), which still reads
//   at 16 px: public/favicon.ico (16, 32, 48 px) and public/icons/favicon-32.png, favicon-96.png.
//   They are listed in src/app/layout.tsx (metadata.icons) with ?v=N: raise N when they change, so browsers fetch them again.
const fs = require('fs');
const path = require('path');
const sharp = require(require.resolve('sharp', { paths: [path.join(__dirname, '../../api')] }));
const out = path.join(__dirname, '../public/icons');
const pub = path.join(__dirname, '../public');
const mark = path.join(__dirname, '../assets-src/logo-mark-large.png');
const fav = path.join(__dirname, '../assets-src/logo-favicon-large.png');

/** The emblem centred on a white square of `size`; `pad` = free space on each side (maskable: safe zone 80%). */
async function icon(size, pad, file, round = true) {
  const inner = Math.round(size * (1 - pad * 2));
  const art = await sharp(mark).resize({ width: inner, height: inner, fit: 'inside' }).toBuffer();
  const r = round ? Math.round(size * 0.19) : 0;
  const bg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" fill="#ffffff"/></svg>`,
  );
  await sharp(bg).composite([{ input: art, gravity: 'center' }]).png({ compressionLevel: 9 }).toFile(file);
}

const favPng = (size) => sharp(fav).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();

/** An .ico file holding PNG images (supported by every current browser). */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2); // 1 = icon
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e);
    head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt8(0, e + 2); // no palette
    head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4); // colour planes
    head.writeUInt16LE(32, e + 6); // bits per pixel
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((x) => x.data)]);
}

(async () => {
  await icon(192, 0.06, path.join(out, 'icon-192.png'));
  await icon(512, 0.06, path.join(out, 'icon-512.png'));
  await icon(512, 0.14, path.join(out, 'maskable-512.png'), false);
  await icon(180, 0.08, path.join(out, 'apple-touch-icon.png'), false);
  const sizes = [16, 32, 48];
  const images = await Promise.all(sizes.map(async (size) => ({ size, data: await favPng(size) })));
  fs.writeFileSync(path.join(pub, 'favicon.ico'), ico(images));
  fs.writeFileSync(path.join(out, 'favicon-32.png'), await favPng(32));
  fs.writeFileSync(path.join(out, 'favicon-96.png'), await favPng(96));
  console.log('icons written');
})();
