// Create a new migration from schema changes without the interactive `prisma migrate dev`.
// Removes lines Prisma emits because it cannot model generated columns / extensions (see docs/DECISIONS.md).
// Usage: pnpm --filter @edu/db migrate:new <name>
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import 'dotenv/config';

const name = (process.argv[2] ?? 'change').replace(/[^a-z0-9_]/gi, '_');
const db = process.env.DATABASE_URL;
if (!db) throw new Error('DATABASE_URL is not set');
const shadow = db.replace(/\/([^/?]+)(\?|$)/, '/$1_shadow$2');
const sql = execSync(
  `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url "${shadow}" --script`,
  { encoding: 'utf8' },
);
const cleaned = sql
  .replace(/-- CreateExtension\nCREATE EXTENSION IF NOT EXISTS "[a-z_]+";\n*/g, '')
  .replace(
    /-- AlterTable\nALTER TABLE "\w+" ALTER COLUMN "(location|searchVector)" DROP DEFAULT(,\nALTER COLUMN "(location|searchVector)" DROP DEFAULT)?;\n*/g,
    '',
  )
  .trim();
if (!cleaned || /^(--.*\n?)*$/.test(cleaned)) {
  console.log('No schema changes.');
  process.exit(0);
}
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const dir = path.join('prisma', 'migrations', `${stamp}_${name}`);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'migration.sql'), cleaned + '\n');
console.log(`Created ${dir}/migration.sql — review it, then run: pnpm db:deploy`);
