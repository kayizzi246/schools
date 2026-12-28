// One-off production setup for S3-compatible storage (SeaweedFS, MinIO or Cloudflare R2):
//   - creates S3_BUCKET_PUBLIC and S3_BUCKET_PRIVATE if missing
//   - public bucket: anonymous read (photos, logos, previews). On R2 enable "Public access" in the dashboard instead.
//   - both buckets: CORS so browsers can PUT presigned uploads from WEB_ORIGIN
// Usage inside the api image: node scripts/s3-setup.cjs   (reads the same env vars as the API)
const {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
  PutBucketPolicyCommand,
  PutBucketCorsCommand,
} = require('@aws-sdk/client-s3');

const env = process.env;
const s3 = new S3Client({
  region: env.S3_REGION || 'us-east-1',
  endpoint: env.S3_ENDPOINT,
  forcePathStyle: env.S3_FORCE_PATH_STYLE === 'true',
  credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
});
// Each address with and without "www.", like the API (src/config/origins.ts): on the one left out, uploads were blocked.
const origins = [
  ...new Set(
    (env.WEB_ORIGIN || '')
      .split(',')
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean)
      .flatMap((o) => {
        const m = /^(https?:\/\/)(www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(:\d+)?$/i.exec(o);
        return m && !/^[\d.]+$/.test(m[3]) ? [o, `${m[1]}${m[2] ? '' : 'www.'}${m[3]}${m[4] || ''}`] : [o];
      }),
  ),
];

async function step(label, fn) {
  try {
    await fn();
    console.log(`ok    ${label}`);
  } catch (e) {
    console.log(`skip  ${label}: ${e.name || ''} ${e.message}`);
  }
}

(async () => {
  for (const [kind, Bucket] of [['public', env.S3_BUCKET_PUBLIC || 'edu-public'], ['private', env.S3_BUCKET_PRIVATE || 'edu-private']]) {
    const exists = await s3.send(new HeadBucketCommand({ Bucket })).then(() => true, () => false);
    if (!exists) await step(`create ${Bucket}`, () => s3.send(new CreateBucketCommand({ Bucket })));
    else console.log(`ok    ${Bucket} exists`);
    if (kind === 'public') {
      const Policy = JSON.stringify({
        Version: '2012-10-17',
        Statement: [{ Effect: 'Allow', Principal: '*', Action: ['s3:GetObject'], Resource: [`arn:aws:s3:::${Bucket}/*`] }],
      });
      await step(`public read on ${Bucket}`, () => s3.send(new PutBucketPolicyCommand({ Bucket, Policy })));
    }
    if (origins.length)
      await step(`CORS on ${Bucket} for ${origins.join(', ')}`, () =>
        s3.send(
          new PutBucketCorsCommand({
            Bucket,
            CORSConfiguration: {
              CORSRules: [
                { AllowedOrigins: origins, AllowedMethods: ['GET', 'PUT', 'HEAD'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 3600 },
              ],
            },
          }),
        ),
      );
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
