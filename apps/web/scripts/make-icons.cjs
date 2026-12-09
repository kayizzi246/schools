// Generates the PWA icons from an inline SVG. Run: node scripts/make-icons.cjs (uses sharp from apps/api).
const path = require('path');
const sharp = require(require.resolve('sharp', { paths: [path.join(__dirname, '../../api')] }));
const out = path.join(__dirname, '../public/icons');

// Graduation cap on forest green. `pad` shrinks the artwork for maskable icons (safe zone = inner 80%).
const svg = (pad) => {
  const s = 512, inner = s * (1 - pad * 2), o = s * pad, k = inner / 512;
  const g = (x, y) => `${(o + x * k).toFixed(1)},${(o + y * k).toFixed(1)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" rx="${pad ? 0 : 96}" fill="#0e7911"/>
  <polygon points="${g(256, 120)} ${g(456, 210)} ${g(256, 300)} ${g(56, 210)}" fill="#f39c32"/>
  <path d="M ${g(146, 255)} L ${g(146, 340)} Q ${g(256, 410)} ${g(366, 340)} L ${g(366, 255)} L ${g(256, 305)} Z" fill="#f39c32"/>
  <rect x="${o + 420 * k}" y="${o + 212 * k}" width="${14 * k}" height="${120 * k}" fill="#ffffff"/>
  <circle cx="${o + 427 * k}" cy="${o + 342 * k}" r="${18 * k}" fill="#ffffff"/>
</svg>`;
};

(async () => {
  await sharp(Buffer.from(svg(0))).resize(192).png().toFile(path.join(out, 'icon-192.png'));
  await sharp(Buffer.from(svg(0))).resize(512).png().toFile(path.join(out, 'icon-512.png'));
  await sharp(Buffer.from(svg(0.1))).resize(512).png().toFile(path.join(out, 'maskable-512.png'));
  await sharp(Buffer.from(svg(0))).resize(180).png().toFile(path.join(out, 'apple-touch-icon.png'));
  await sharp(Buffer.from(svg(0))).resize(32).png().toFile(path.join(__dirname, '../src/app/icon.png'));
  console.log('icons written');
})();
