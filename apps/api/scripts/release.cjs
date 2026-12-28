// Release job run on every deploy (Coolify stack: the "migrate" service). In order:
//   1. database migrations (scripts/migrate.cjs)                      — failure stops the deploy
//   2. storage buckets + CORS (scripts/s3-setup.cjs)                  — failure only warns
//   3. demo data, only with SEED_DEMO=true and only once (while the demo admin +256700000010 does not exist).
//      The demo seed WIPES ALL USERS AND LISTINGS first, so it never runs again by itself. Then demo pictures
//      (scripts/demo-images.cjs).                                     — failure only warns
//      Never after the demo data was removed, and never over schools or institutions that are not demo.
//   4. your admin from ADMIN_PHONE / ADMIN_NAME / ADMIN_PASSWORD, created if that phone has no account
//      (so it is restored right after the demo seed)                 — failure only warns
//   5. the demo data goes, once (scripts/remove-demo.cjs; owner, 2026-12-28), after your admin is there — failure only warns
// S3_INTERNAL_ENDPOINT (e.g. http://storage:8333) is used for step 2 so it does not depend on the public domain.
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const DEMO_ADMIN_PHONE = '+256700000010';

function run(file, args = [], extraEnv = {}) {
  const r = spawnSync(process.execPath, [file, ...args], {
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
  return r.status ?? 1;
}
const script = (name) => path.join(__dirname, name);

async function demoSeeded() {
  const { createPrismaClient } = require('@edu/db');
  const prisma = createPrismaClient();
  try {
    return (await prisma.user.count({ where: { phone: DEMO_ADMIN_PHONE } })) > 0;
  } finally {
    await prisma.$disconnect();
  }
}

/** The seed wipes everything: only into a site without listings, and never again once the demo data was removed. */
async function maySeed() {
  const { createPrismaClient } = require('@edu/db');
  const prisma = createPrismaClient();
  try {
    if (await prisma.setting.findUnique({ where: { key: 'demo.removed' } })) return false;
    return (await prisma.school.count()) + (await prisma.institution.count()) === 0;
  } finally {
    await prisma.$disconnect();
  }
}

/** Demo data loaded on purpose by this deploy stays: step 5 is for the demo data from before 2026-12-28. */
async function keepNewDemo() {
  const { createPrismaClient } = require('@edu/db');
  const prisma = createPrismaClient();
  try {
    const value = 'kept: loaded on a new site';
    await prisma.setting.upsert({ where: { key: 'demo.removed' }, update: { value }, create: { key: 'demo.removed', value } });
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * On a public server the published demo password (Demo1234) must not open admin powers: give the demo SUPER_ADMIN
 * and MODERATOR random passwords nobody knows. The other demo roles keep Demo1234 for showing the site.
 */
async function lockDemoStaff() {
  const { createPrismaClient } = require('@edu/db');
  const { hash } = require('@node-rs/argon2');
  const { randomBytes } = require('node:crypto');
  const prisma = createPrismaClient();
  try {
    const r = await prisma.user.updateMany({
      where: { phone: { in: ['+256700000009', DEMO_ADMIN_PHONE] } },
      data: { passwordHash: await hash(randomBytes(24).toString('hex')) },
    });
    console.log(`Locked ${r.count} demo staff logins (demo moderator and super admin).`);
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const migrated = run(script('migrate.cjs'));
  if (migrated !== 0) process.exit(migrated);

  const s3Env = process.env.S3_INTERNAL_ENDPOINT
    ? { S3_ENDPOINT: process.env.S3_INTERNAL_ENDPOINT, S3_FORCE_PATH_STYLE: 'true' }
    : {};
  if (run(script('s3-setup.cjs'), [], s3Env) !== 0) console.warn('WARNING: storage setup failed (uploads may not work yet).');

  if (process.env.SEED_DEMO === 'true') {
    if (await demoSeeded()) {
      console.log('Demo data already loaded: skipping the demo seed.');
    } else if (!(await maySeed())) {
      console.log('SEED_DEMO=true is ignored: this site has its own data. Remove the variable.');
    } else {
      console.log('SEED_DEMO=true: loading demo data (wipes existing users and listings)...');
      const seed = path.join(__dirname, '..', 'dist-seed', 'seed.js');
      if (run(seed) !== 0) console.warn('WARNING: the demo seed failed.');
      else {
        await keepNewDemo();
        await lockDemoStaff();
        // Pictures for the demo listings and materials (only right after seeding, never for real listings).
        if (run(script('demo-images.cjs'), [], s3Env) !== 0) console.warn('WARNING: the demo images failed.');
      }
    }
  }
  // Demo data loaded earlier with drawn school pictures: swap them for the real photos (once; then a no-op).
  if (await demoSeeded()) {
    if (run(script('demo-images.cjs'), ['--real-photos'], s3Env) !== 0) console.warn('WARNING: the demo photo swap failed.');
  }

  if (process.env.ADMIN_PHONE) {
    const args = ['--phone', process.env.ADMIN_PHONE, '--name', process.env.ADMIN_NAME || 'Admin', '--only-if-missing'];
    if (run(script('create-admin.cjs'), args) !== 0) console.warn('WARNING: your admin login was not created.');
  }
  if (run(script('remove-demo.cjs'), ['--once'], s3Env) !== 0) console.warn('WARNING: the demo data was not removed.');
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
