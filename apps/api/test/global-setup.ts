import { execSync } from 'child_process';
import path from 'path';

/** Create/migrate/seed the test database once per e2e run. */
export default async function globalSetup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://edu:edu@localhost:5440/edu_test?schema=public';
  const admin = url.replace(/\/edu_test/, '/edu');
  const db = path.resolve(__dirname, '../../../packages/db');
  const env = { ...process.env, DATABASE_URL: url };
  try {
    execSync(`npx prisma db execute --url "${admin}" --stdin`, {
      cwd: db,
      input: 'CREATE DATABASE edu_test;',
      stdio: 'pipe',
    });
  } catch {
    /* already exists */
  }
  execSync('npx prisma migrate deploy', { cwd: db, env, stdio: 'pipe' });
  if (!process.env.SKIP_SEED) execSync('npx tsx prisma/seed.ts', { cwd: db, env, stdio: 'pipe' });
}
