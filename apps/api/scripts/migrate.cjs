// Release step: apply pending Prisma migrations (never resets data). Exit code is non-zero on failure, so the
// deploy stops before the new API starts. Usage inside the api image: node scripts/migrate.cjs
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const dbDir = path.dirname(require.resolve('@edu/db/package.json'));
const prisma = require.resolve('prisma/build/index.js', { paths: [dbDir] });
const r = spawnSync(process.execPath, [prisma, 'migrate', 'deploy', '--schema', path.join(dbDir, 'prisma/schema.prisma')], {
  stdio: 'inherit',
});
process.exit(r.status ?? 1);
