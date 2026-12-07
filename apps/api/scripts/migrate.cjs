// Release step: apply pending Prisma migrations (never resets data). Exit code is non-zero on failure, so the
// deploy stops before the new API starts. Usage inside the api image: node scripts/migrate.cjs
// Retries while the database is not reachable yet (P1001, e.g. Postgres still starting), up to ~60 s.
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const dbDir = path.dirname(require.resolve('@edu/db/package.json'));
const prisma = require.resolve('prisma/build/index.js', { paths: [dbDir] });
const args = [prisma, 'migrate', 'deploy', '--schema', path.join(dbDir, 'prisma/schema.prisma')];
const ATTEMPTS = 12;

for (let i = 1; i <= ATTEMPTS; i++) {
  const r = spawnSync(process.execPath, args, { encoding: 'utf8' });
  process.stdout.write(r.stdout ?? '');
  process.stderr.write(r.stderr ?? '');
  if (r.status === 0) process.exit(0);
  const unreachable = /P1001|Can't reach database server/.test(`${r.stdout}${r.stderr}`);
  if (!unreachable || i === ATTEMPTS) process.exit(r.status ?? 1);
  console.log(`Database not reachable yet, retrying in 5 s (${i}/${ATTEMPTS - 1})...`);
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000);
}
