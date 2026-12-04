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
