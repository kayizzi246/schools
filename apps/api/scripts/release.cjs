// Release job run on every deploy (Coolify stack: the "migrate" service). In order:
//   1. database migrations (scripts/migrate.cjs)                      — failure stops the deploy
//   2. storage buckets + CORS (scripts/s3-setup.cjs)                  — failure only warns
//   3. first super admin from ADMIN_PHONE / ADMIN_NAME / ADMIN_PASSWORD, only while no SUPER_ADMIN exists
//      (scripts/create-admin.cjs --only-if-no-admin)                  — failure only warns
// S3_INTERNAL_ENDPOINT (e.g. http://files:8333) is used for step 2 so it does not depend on the public domain.
const { spawnSync } = require('node:child_process');
const path = require('node:path');

function run(script, args = [], extraEnv = {}) {
  const r = spawnSync(process.execPath, [path.join(__dirname, script), ...args], {
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
  return r.status ?? 1;
}

const migrated = run('migrate.cjs');
if (migrated !== 0) process.exit(migrated);

const s3Env = process.env.S3_INTERNAL_ENDPOINT
  ? { S3_ENDPOINT: process.env.S3_INTERNAL_ENDPOINT, S3_FORCE_PATH_STYLE: 'true' }
  : {};
if (run('s3-setup.cjs', [], s3Env) !== 0) console.warn('WARNING: storage setup failed (uploads may not work yet).');

if (process.env.ADMIN_PHONE) {
  const args = ['--phone', process.env.ADMIN_PHONE, '--name', process.env.ADMIN_NAME || 'Admin', '--only-if-no-admin'];
  if (run('create-admin.cjs', args) !== 0) console.warn('WARNING: the admin login was not created.');
}
process.exit(0);
