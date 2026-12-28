// Makes the site logo files from the owner's logo picture (assets-src/logo-original.jpg, 1536x1024).
// Run: node scripts/make-logo.cjs (uses sharp from apps/api). Then: pnpm --filter @edu/web make-icons
// Output: public/images/logo-mark.png (emblem only) and public/images/logo-full.png (emblem + name + slogan),
// both with a see-through background.
const path = require('path');
const sharp = require(require.resolve('sharp', { paths: [path.join(__dirname, '../../api')] }));

const src = path.join(__dirname, '../assets-src/logo-original.jpg');
const outDir = path.join(__dirname, '../public/images');

// Areas of the picture (left, top, width, height).
const MARK = { left: 318, top: 30, width: 900, height: 562 };
const FULL = { left: 30, top: 30, width: 1478, height: 836 };

/** Clears the light background reachable from the picture's edge; white parts inside the artwork stay. */
async function cutOut(area) {
  const { data, info } = await sharp(src).extract(area).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const BG = 247;
  const diff = (i) => Math.max(Math.abs(data[i * 3] - BG), Math.abs(data[i * 3 + 1] - BG), Math.abs(data[i * 3 + 2] - BG));
  const alpha = new Uint8Array(w * h).fill(255);
  const seen = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop();
    if (seen[p]) continue;
    seen[p] = 1;
    const d = diff(p);
    if (d > 60) continue; // artwork edge: keep
    // Soft edge: near-background pixels fade out.
    alpha[p] = d < 14 ? 0 : Math.round(((d - 14) / 46) * 255);
    if (d >= 30) continue; // do not spread into the artwork
    const x = p % w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w);
    if (p < w * (h - 1)) stack.push(p + w);
  }
  // The emblem's crop also catches the top of the "l" of the name: the bottom strip is cleared except the book's tip.
  if (area === MARK) {
    for (let y = 545 - area.top; y < h; y++)
      for (let x = 0; x < w; x++) if (x + area.left < 690 || x + area.left > 840) alpha[y * w + x] = 0;
  }
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = data[i * 3];
    rgba[i * 4 + 1] = data[i * 3 + 1];
    rgba[i * 4 + 2] = data[i * 3 + 2];
    rgba[i * 4 + 3] = alpha[i];
  }
  return sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

(async () => {
  const mark = await sharp(await cutOut(MARK)).trim().toBuffer();
  await sharp(mark).resize({ height: 192 }).png({ palette: true, quality: 90, compressionLevel: 9, effort: 10 }).toFile(path.join(outDir, 'logo-mark.png'));
  await sharp(mark).png().toFile(path.join(__dirname, '../assets-src/logo-mark-large.png'));
  const full = await sharp(await cutOut(FULL)).trim().toBuffer();
  await sharp(full).resize({ width: 720 }).png({ palette: true, quality: 90, compressionLevel: 9, effort: 10 }).toFile(path.join(outDir, 'logo-full.png'));
  // All-white logo for green surfaces (footer; owner, 2026-12-22): every coloured or dark pixel turns white; the
  // picture's own white parts (windows, inside of the magnifier, slogan letters) turn see-through, so they show the green.
  {
    const { data, info } = await sharp(full).resize({ width: 720 }).raw().toBuffer({ resolveWithObject: true });
    const out = Buffer.alloc(info.width * info.height * 4);
    for (let i = 0; i < info.width * info.height; i++) {
      const [r, g, b, a] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]];
      const ink = Math.min(1, Math.max(0, (235 - Math.min(r, g, b)) / 120)); // 0 = white paper, 1 = colour
      out.fill(255, i * 4, i * 4 + 3);
      out[i * 4 + 3] = Math.round(a * ink);
    }
    await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
      .png({ palette: true, quality: 90, compressionLevel: 9, effort: 10 })
      .toFile(path.join(outDir, 'logo-full-white.png'));
  }
  // What the pages load: the same pictures at nearly 3x their largest size on screen, as WebP (the large PNGs were the
  // heaviest file on most pages).
  for (const f of ['logo-full', 'logo-full-white', 'logo-mark'])
    await sharp(path.join(outDir, `${f}.png`))
      .resize({ height: 192, withoutEnlargement: true })
      .webp({ quality: 82, alphaQuality: 80, effort: 6 })
      .toFile(path.join(outDir, `${f}.webp`));
  // Favicon art: the magnifier with the school (gold ring centred at 763,361, radius ~150), cut round.
  const R = 153;
  const disc = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${R * 2}" height="${R * 2}"><circle cx="${R}" cy="${R}" r="${R}" fill="#fff"/></svg>`,
  );
  await sharp(src)
    .extract({ left: 763 - R, top: 361 - R, width: R * 2, height: R * 2 })
    .ensureAlpha()
    .composite([{ input: disc, blend: 'dest-in' }])
    .png()
    .toFile(path.join(__dirname, '../assets-src/logo-favicon-large.png'));
  for (const f of ['logo-mark.png', 'logo-full.png']) {
    const m = await sharp(path.join(outDir, f)).metadata();
    console.log(f, m.width, 'x', m.height);
  }
})();
