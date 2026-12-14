// Re-process the school and institution logos that were uploaded before logos were cleaned at upload (owner,
// 2026-12-14: "the logos have to be very clear"). The same steps as MediaService.cleanLogo: trim the empty border,
// enlarge to 512 px with Lanczos, sharpen lightly, save as a high-quality WebP. Logos already cleaned (key ends in
// -clean.webp) are skipped, so it is safe to run again.
//   node scripts/clean-logos.cjs [--dry-run]       (dev: pnpm --filter @edu/api clean-logos)
const sharp = require('sharp');
sharp.cache(false);
sharp.concurrency(1);
const { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { createPrismaClient } = require('@edu/db');

const env = process.env;
const DRY = process.argv.includes('--dry-run');
const s3 = new S3Client({
  region: env.S3_REGION || 'us-east-1',
  endpoint: env.S3_INTERNAL_ENDPOINT || env.S3_ENDPOINT,
  forcePathStyle: Boolean(env.S3_INTERNAL_ENDPOINT) || env.S3_FORCE_PATH_STYLE === 'true',
  credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});
const BUCKET = env.S3_BUCKET_PUBLIC || 'edu-public';
const LOGO = 512;

async function cleanLogo(input) {
  let img = sharp(input, { failOn: 'none' }).rotate();
  try {
    const t = await img.clone().trim({ threshold: 12 }).toBuffer({ resolveWithObject: true });
    if (t.info.width >= 16 && t.info.height >= 16) img = sharp(t.data);
  } catch {
    /* nothing to trim */
  }
  const meta = await img.metadata();
  const small = Math.max(meta.width ?? 0, meta.height ?? 0) < LOGO;
  return img
    .resize({ width: LOGO, height: LOGO, fit: 'inside', kernel: 'lanczos3', withoutEnlargement: false })
    .sharpen(small ? { sigma: 0.9, m1: 0.6, m2: 2 } : { sigma: 0.5 })
    .webp({ quality: 92, alphaQuality: 100, smartSubsample: true, effort: 5 })
    .toBuffer();
}

async function main() {
  const prisma = createPrismaClient();
  const rows = [
    ...(await prisma.school.findMany({ where: { logoKey: { not: null } }, select: { id: true, logoKey: true } })).map(
      (r) => ({ ...r, model: 'school' }),
    ),
    ...(
      await prisma.institution.findMany({ where: { logoKey: { not: null } }, select: { id: true, logoKey: true } })
    ).map((r) => ({ ...r, model: 'institution' })),
  ].filter((r) => !r.logoKey.endsWith('-clean.webp'));
  console.log(`${rows.length} logo(s) to clean${DRY ? ' (dry run)' : ''}`);
  let before = 0;
  let after = 0;
  for (const r of rows) {
    try {
      const obj = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: r.logoKey }));
      const input = Buffer.from(await obj.Body.transformToByteArray());
      const out = await cleanLogo(input);
      before += input.length;
      after += out.length;
      const next = r.logoKey.replace(/\.[a-z0-9]+$/i, '') + '-clean.webp';
      console.log(`${r.model} ${r.id}: ${input.length} → ${out.length} bytes`);
      if (DRY) continue;
      await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: next, Body: out, ContentType: 'image/webp' }));
      await prisma[r.model].update({ where: { id: r.id }, data: { logoKey: next } });
      await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: r.logoKey }));
    } catch (e) {
      console.warn(`${r.model} ${r.id}: skipped (${e.message})`);
    }
  }
  console.log(`Done: ${before} → ${after} bytes in total`);
  await prisma.$disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
