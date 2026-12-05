# Education Listing Platform (Uganda)

Find schools, universities, colleges and learning materials in Uganda. All listings are verified.

## Stack

Turborepo + pnpm · Next.js 15 (React 19, Tailwind 4) · NestJS 11 · Prisma + PostgreSQL 16/PostGIS · Redis/BullMQ ·
S3-compatible storage · EgoSMS · Brevo SMTP · Pesapal 3.0. Details and rules in `CLAUDE.md`.

```
apps/web         Next.js public site + dashboards        http://localhost:3001
apps/api         NestJS REST API (Swagger at /docs)      http://localhost:4000
packages/shared  types, zod schemas, constants
packages/db      Prisma schema, migrations, seed
```

## Run locally

Needs Node 20+, pnpm 9 (`npm i -g pnpm@9`) and Docker Desktop.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp packages/db/.env.example packages/db/.env
pnpm docker:up          # Postgres+PostGIS :5440, Redis :6379, S3 :9000, Mailpit :8025
pnpm db:migrate         # apply migrations
pnpm db:seed            # demo data + demo logins (printed)
pnpm dev                # web + api (+ worker)
```

Dev tools: emails → Mailpit http://localhost:8025 · SMS → printed in the API console (`SMS_PROVIDER=console`)
· payments → mocked (`PESAPAL_ENV=mock`).

## Scripts

| Command                            | What it does                                                      |
| ---------------------------------- | ----------------------------------------------------------------- |
| `pnpm dev`                         | start Docker services, then web + api in watch mode               |
| `pnpm build`                       | build everything                                                  |
| `pnpm lint` / `pnpm typecheck`     | ESLint / TypeScript checks                                        |
| `pnpm test`                        | unit tests (Vitest, Jest)                                         |
| `pnpm test:e2e`                    | API e2e (Supertest) + web e2e (Playwright; needs the app running) |
| `pnpm db:migrate` / `pnpm db:seed` | Prisma migrate dev / seed                                         |

## Documents

`docs/CONCEPT.md`, `docs/SEARCH_SPEC.md`, `docs/PROTOTYPE_SCREENS.md` (+ `docs/prototype/index.html`),
`docs/OPEN_QUESTIONS.md`, `docs/DECISIONS.md`, `docs/BUILD_PROMPTS.md`.

Handover: `docs/FINAL_REPORT.md` (status, QA results, known limits, Phase 2), `docs/DEPLOY.md` (production),
`docs/ADMIN_GUIDE.md`, `docs/SCHOOL_GUIDE.md`, `docs/IMPORT_GUIDE.md` (+ `docs/templates/import-template.xlsx`).
