// Generates the PWA icons and the favicon from the logo's emblem (assets-src/logo-mark-large.png, made by
// scripts/make-logo.cjs) on a white square. Run: node scripts/make-icons.cjs (uses sharp from apps/api).
const path = require('path');
const sharp = require(require.resolve('sharp', { paths: [path.join(__dirname, '../../api')] }));
const out = path.join(__dirname, '../public/icons');
const mark = path.join(__dirname, '../assets-src/logo-mark-large.png');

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

(async () => {
  await icon(192, 0.06, path.join(out, 'icon-192.png'));
  await icon(512, 0.06, path.join(out, 'icon-512.png'));
  await icon(512, 0.14, path.join(out, 'maskable-512.png'), false);
  await icon(180, 0.08, path.join(out, 'apple-touch-icon.png'), false);
  await icon(32, 0, path.join(__dirname, '../src/app/icon.png'), false);
  console.log('icons written');
})();
