# Technical decisions log

Newest first. Each entry: date · decision · why.

## 2026-12-04 · Phase 0 setup choices

- **SeaweedFS instead of MinIO in development.** MinIO no longer publishes Docker images (`minio/minio`, `minio/mc`
  and quay.io all refuse pulls). All code uses the plain AWS S3 SDK with `S3_ENDPOINT` + path-style, so it works the
  same with SeaweedFS, MinIO (self-built image) or Cloudflare R2. Production recommendation: **Cloudflare R2**.
- **Ports:** web 3001, api 4000, Postgres **5440** (5432/5433 are used by other projects on the dev machine).
- **Validation:** zod everywhere (shared schemas in `packages/shared`), applied in the API with `ZodPipe`.
  No class-validator, so the web and API use the same rules.
- **Tailwind 4** (CSS `@theme` tokens in `apps/web/src/app/globals.css`) with shadcn-style components written in
  `apps/web/src/components/ui` (cva + tailwind-merge).
- **Front end is React only (Next.js).** Adding Vue as well was considered and rejected: two frameworks would double
  the work and the bundle size without improving the design.
- **`output: 'standalone'` only on Linux** (Docker). Windows blocks the symlinks it creates.
- **Tests:** Vitest in `packages/*` and the web app; Jest + Supertest in the API (best fit for Nest decorators); Playwright for web e2e.

## 2026-12-04 · Reference documents written as Markdown

- The concept paper, search spec and prototype screens live in `docs/` as Markdown plus a static clickable prototype.
  All are DRAFT v0.1; items marked **[CONFIRM]** are tracked in `docs/OPEN_QUESTIONS.md`.

## 2026-12-04 · School fees are per term, programme tuition per semester

- Ugandan schools bill per term (3 terms/year), and universities and colleges bill per semester. The UI always shows the unit.

## 2026-12-04 · Phase 1 database choices

- **Prisma 6.1** pinned (Prisma 7+ changes the client generator and needs driver adapters; not worth the risk now).
- **Locations:** tables keep plain `lat`/`lng` columns and a PostGIS `location geography(Point,4326)` column that is
  **GENERATED** from them in SQL. App code only writes lat/lng; search uses `location` (GiST index, `ST_DWithin`, `<->`).
- **Full-text:** `searchVector tsvector GENERATED` columns on School, Institution, Programme, Material, mixing the
  `simple` dictionary (names, places) and `english` (descriptions), weighted A–D. GIN indexes; trigram GIN on names.
- **Migrations without `prisma migrate dev`** (it is interactive and does not understand generated columns):
  `pnpm db:new-migration <name>` writes the SQL diff with the known noise removed (extension lines and
  "DROP DEFAULT" on generated columns); review the file, then `pnpm db:migrate` (= `migrate deploy`).
- **Pending edits** use a `ChangeRequest` table (before/after JSON). The live row only changes on approval, and the
  listing gets `hasPendingChanges = true` meanwhile.
- **Denormalised fields** for fast sorting: `School.minFeeUGX`, `avgRating`, `reviewCount`, `popularity30d`. They are
  updated by the services that change the underlying rows.
- **Seed:** all names are fictional so demo fees/reviews can't be mistaken for real schools. Password for all demo
  logins: `Demo1234`.
