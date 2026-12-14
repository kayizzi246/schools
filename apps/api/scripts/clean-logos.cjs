// Re-process the school and institution logos that were uploaded before logos were cleaned at upload (owner,
// 2026-12-14: "the logos have to be very clear"). The same steps as MediaService.cleanLogo: trim the empty border,
// enlarge to 512 px with Lanczos, sharpen lightly, save as a high-quality WebP. Logos already cleaned (key ends in
// -clean.webp or -ai.webp) are skipped, so it is safe to run again. With REPLICATE_API_TOKEN set, small logos (under
// 512 px after trimming) are first upscaled by AI (Real-ESRGAN, same as MediaService.aiUpscale; paid per image).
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
const AI_MODEL =
  env.LOGO_AI_MODEL ||
  'nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b';

async function isSmall(input) {
  try {
    const t = await sharp(input, { failOn: 'none' })
      .rotate()
      .trim({ threshold: 12 })
      .toBuffer({ resolveWithObject: true });
    return Math.max(t.info.width, t.info.height) < LOGO;
  } catch {
    const m = await sharp(input, { failOn: 'none' }).metadata();
    return Math.max(m.width ?? 0, m.height ?? 0) < LOGO;
  }
}

async function aiUpscale(input) {
  const png = await sharp(input, { failOn: 'none' })
    .rotate()
    .flatten({ background: '#ffffff' })
    .png()
    .toBuffer();
  const meta = await sharp(png).metadata();
  const scale = Math.max(meta.width ?? 0, meta.height ?? 0) < 200 ? 4 : 2;
  const [model, version] = AI_MODEL.split(':');
  const url = version
    ? 'https://api.replicate.com/v1/predictions'
    : `https://api.replicate.com/v1/models/${model}/predictions`;
  const auth = `Bearer ${env.REPLICATE_API_TOKEN}`;
  let p = await (
    await fetch(url, {
      method: 'POST',
      headers: { authorization: auth, 'content-type': 'application/json', prefer: 'wait=60' },
      body: JSON.stringify({
        ...(version ? { version } : {}),
        input: { image: `data:image/png;base64,${png.toString('base64')}`, scale, face_enhance: false },
      }),
      signal: AbortSignal.timeout(90000),
    })
  ).json();
  for (let i = 0; i < 30 && !['succeeded', 'failed', 'canceled'].includes(p.status) && p.urls?.get; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    p = await (await fetch(p.urls.get, { headers: { authorization: auth } })).json();
  }
  const out = Array.isArray(p.output) ? p.output[0] : p.output;
  if (p.status !== 'succeeded' || !out) throw new Error(`AI upscale ${p.status}: ${p.error ?? 'no output'}`);
  return Buffer.from(await (await fetch(out)).arrayBuffer());
}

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
    ...(
      await prisma.school.findMany({ where: { logoKey: { not: null } }, select: { id: true, logoKey: true } })
    ).map((r) => ({ ...r, model: 'school' })),
    ...(
      await prisma.institution.findMany({
        where: { logoKey: { not: null } },
        select: { id: true, logoKey: true },
      })
    ).map((r) => ({ ...r, model: 'institution' })),
  ].filter((r) => !/-(clean|ai)\.webp$/.test(r.logoKey));
  const ai = Boolean(env.REPLICATE_API_TOKEN);
  console.log(`${rows.length} logo(s) to clean${ai ? ', small ones with AI' : ''}${DRY ? ' (dry run)' : ''}`);
  let before = 0;
  let after = 0;
  for (const r of rows) {
    try {
      const obj = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: r.logoKey }));
      const input = Buffer.from(await obj.Body.transformToByteArray());
      const useAi = ai && (await isSmall(input));
      if (DRY) {
        console.log(`${r.model} ${r.id}: ${input.length} bytes${useAi ? ', AI upscale' : ''}`);
        continue;
      }
      let src = input;
      if (useAi)
        src = await aiUpscale(input).catch((e) => (console.warn(`  AI skipped: ${e.message}`), input));
      const out = await cleanLogo(src);
      before += input.length;
      after += out.length;
      const next = r.logoKey.replace(/\.[a-z0-9]+$/i, '') + (src !== input ? '-ai.webp' : '-clean.webp');
      console.log(`${r.model} ${r.id}: ${input.length} → ${out.length} bytes${src !== input ? ' (AI)' : ''}`);
      await s3.send(
        new PutObjectCommand({ Bucket: BUCKET, Key: next, Body: out, ContentType: 'image/webp' }),
      );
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
