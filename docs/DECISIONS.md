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

## 2026-12-05 · Phase 2 auth & notifications

- **Tokens:** JWT access token (15 min, `access_token` cookie) + opaque refresh token (30 days, `refresh_token`
  cookie, stored as SHA-256). Each refresh **rotates** the token; presenting an already-rotated token revokes the
  whole login family (theft detection). Cookies are httpOnly, SameSite=Lax, path `/`. In production set
  `COOKIE_DOMAIN=.yourdomain.ug` so the web app's middleware can read them, and `COOKIE_SECURE=true`.
- **Passwords:** argon2id (`@node-rs/argon2`, prebuilt binaries, works on Windows and Alpine).
- **OTP:** 6 digits, HMAC-hashed, 10 min, max 5 tries, max 3 sends per 15 min and 30 s between sends per phone,
  plus per-IP throttling on the endpoints. Only the newest code is valid.
- **New-device check:** a random `did` cookie identifies the device; logging in from an unknown device asks for an
  SMS code when `NEW_DEVICE_OTP=true` (on in production, off in dev for convenience).
- **Lockout:** 5 wrong passwords → locked for 15 minutes.
- **Email templates** are TypeScript functions producing branded, inline-styled HTML (`notifications/templates.ts`).
  Chosen over React Email/MJML: no extra build step, and the templates are short.
- **Queue:** BullMQ `notifications` queue, 3 attempts with exponential backoff; EgoSMS "Failed" answers are not
  retried (per Pahappa docs). Every send is logged in `NotificationLog`; OTP codes are redacted in logs.
  `QUEUE_MODE=inline` runs jobs in-process (tests). The worker runs inside the API when `RUN_WORKER=true` (dev)
  or as `node dist/worker.js` (production).
- **EgoSMS endpoint** is the Comms API `https://comms.egosms.co/api/v1/json/` (changed on 2026-12-17: our account is on www.egosms.co).
- **Dashboards are protected twice:** Next.js middleware (redirects by role, refreshes expired access tokens) and
  the API guards (the real security boundary).
- **E2E tests** use a separate `edu_test` database that is migrated and seeded before each run.

## 2026-12-05 · Phase 3 public site & search

- **Search runs as raw SQL** (`Prisma.sql`) in `search.service.ts`: one CTE filters by status + every chosen filter,
  computes the score from SEARCH_SPEC §5 and returns `count(*) OVER ()` so one round trip gives the page and the total.
  Category counts for the tabs come from three cheap `count` queries with the same filters.
- **Featured** items are chosen with `md5(id || current_date)` (fair daily rotation), only on page 1 and only for
  the default "Best match" sort, and are removed from the organic list so they never repeat (spec §5 updated).
- **`preview=1`** returns only the count (for "Show N results" in the phone filter sheet) and is not logged.
- **SearchLog** stores an anonymous random `sid` cookie, never the IP. Clicks are recorded with `POST /search/click`.
- **Measured on seed data** (local, warm, median of 5): keyword+district 37 ms, fees+boarding+price sort 14 ms,
  nearest within 10 km 14 ms, programmes "nursing" 15 ms, materials 12 ms, suggest 6–36 ms. Plans use the GIN
  (tsvector/trigram) and GiST (location) indexes once tables pass a few thousand rows; at seed size Postgres
  sequential-scans, which is faster. Re-check with `EXPLAIN ANALYZE` after loading real data.
- **Rendering:** profile and landing pages are server components with ISR (`revalidate = 300`, tags per listing for
  on-demand revalidation when an admin approves a change). The material page is dynamic because "in my library"
  depends on the visitor. Search results are `no-store` (they depend on the query and log each search).
- **SEO landing pages** reuse the search API: `/schools/[district]`, `/schools/[district]/[level]`,
  `/courses/[award]/[field]`, `/materials/[level]/[subject]` (the last shares a folder with `/materials/[slug]`).
  `sitemap.xml` is built from `GET /sitemap-data` and only contains verified/published items.
- **Compare** lives in `localStorage` (no login needed), max 3, same category; the compare pop-up reads `GET /compare`.
  Since 2026-12-12 (owner) there is no compare page: Compare is only a pop-up, opened by the tray's "Compare now" or any
  `#compare` link (header, footer, menus); the old web address `/compare` redirects to `/#compare`, which opens it on the home page.
- **Enquiry without an account:** the enquiry card creates a free LEARNER account, confirms the phone by SMS, then
  sends — one flow, no page change.
- **Tests:** Playwright covers AT-01…AT-11 on desktop and a phone viewport; the API e2e covers AT-10's SearchLog row,
  AT-12 (hidden statuses), featured rules and the enquiry flow incl. ownership checks.

## 2026-12-05 · Phase 4 dashboards

- **What needs review:** profile fields (description, contacts, location, facilities…) go live at once. Fees,
  programmes, documents and changes to a _published_ material create a `ChangeRequest` (before/after JSON); the live
  version stays visible and `hasPendingChanges` is set. Drafts and rejected items are edited directly.
- **One moderation service** (`admin/moderation.service.ts`) handles new listings, materials, reviews and change
  requests: oldest first, decision = approve / ask for changes / reject (a reason is required for the last two and
  is sent to the owner). Approving a change applies it in a transaction, writes the audit log and revalidates the
  public page by tag (`POST /api/revalidate` on the web app, shared secret `REVALIDATE_SECRET`).
- **Uploads go straight to storage** with presigned PUT URLs (type and size checked when signing and again with
  `HEAD` before attaching). The S3 client uses `requestChecksumCalculation: 'WHEN_REQUIRED'` so presigned PUTs work
  with MinIO/SeaweedFS/R2. A BullMQ `media` queue makes WebP photo sizes (400/800/1600) with sharp and a 3-page
  watermarked PDF preview with pdf-lib (inline in tests).
- **Plan limits:** photos Free 3 / Standard 20 / Featured 40; staff accounts and daily analytics need Standard+.
- **Payouts** reserve the amount from the provider balance with a conditional decrement when requested (no
  double-spend), one open payout at a time; a rejection refunds it. Admin actions use conditional updates so two
  admins cannot act on the same payout.
- **Reports** are built on the API as CSV (UTF-8 BOM for Excel, formula-injection guard) or A4 PDF (pdf-lib).
- **Programme import** is CSV (Excel → "CSV UTF-8"), always dry-run first; rows with errors are listed and skipped;
  existing programme names are skipped, not overwritten.
- **Web dashboards** are client components (data is per user, no SEO) sharing a small kit in
  `components/dashboard/*` and a `useApi` hook; the dashboard layout wraps pages in `<Suspense>` (needed for
  `useSearchParams` in the production build).
- **Search bar** now also works before JavaScript loads (plain `GET /search` form with hidden category).
- **E2E logins** are cached per role in `apps/web/e2e/.auth/` (git-ignored, 10 minutes) because `/auth/login` is
  limited to 10 attempts per minute per IP.

## 2026-12-05 · Phase 5 payments (Pesapal 3.0)

- **`PesapalClient`** is an abstract class with two implementations chosen by `PESAPAL_ENV`: `HttpPesapalClient`
  (sandbox `cybqa.pesapal.com/pesapalv3`, live `pay.pesapal.com/v3`, token cached ≤ 4 min) and
  `MockPesapalClient` (in-memory; the "checkout" is our `/payments/mock` page). Tests and local development use mock.
- **Never trust the IPN body.** `GET|POST /payments/ipn` only takes the tracking id and calls
  `GetTransactionStatus`. Pesapal status 1/2/3 are final (COMPLETED / FAILED / REVERSED); 0 "INVALID" and
  "pending" mean "not paid yet" and leave the payment PENDING. A completed payment whose amount, currency or
  merchant reference differs from ours becomes **INVALID** and grants nothing (logged as an error).
- **Idempotent fulfilment:** the Payment leaves PENDING with a conditional `updateMany(where status = PENDING)` in the
  same transaction that writes LibraryItem, Earning (via `splitEarning`), provider balance and sales count, or the
  subscription. The IPN, the return page and the reconcile job can all call `handle()` any number of times.
- **Reconcile job** (every 30 min): asks Pesapal about payments still pending after 15 minutes (IPN lost), and
  cancels orders unpaid after 48 h. **Subscriptions job** (daily 06:00 Kampala): reminders (email 7 days, SMS 3 days
  before the end, each sent once) and expiry → Free (Featured removed unless an admin featured it beyond the term).
  Both are BullMQ job schedulers in the worker; `POST /admin/jobs/:name/run` (super admin) runs them on demand.
- **Plans:** paying for the same plan while one is active queues a renewal that starts when the current term
  ends; a different plan starts now and replaces the current one (no pro-rata refund in the MVP). Featured plan sets
  `isFeatured` until the term ends.
- **Reversed payments** (after completion) are flagged in the audit log and the reconciliation report; access and
  earnings are not removed automatically — an admin decides.
- **Paid PDFs** are stamped on every page with "Licensed to <name> - <masked phone>" (pdf-lib), stored once per
  buyer and file version under `watermarked/` in the private bucket, and opened through 5-minute signed URLs. PDFs
  over 40 MB and videos (signed MP4 URLs, range requests supported by S3) are served unstamped. HLS is a later option.
- **Receipts** are email + in-app (`receipt` template); the learner's Purchases page lists material orders, and the
  plan page lists subscription payments.
- **Reconciliation report** (`/admin/reports/reconciliation`, CSV/PDF): payment vs order vs earnings with a
  "Check" column (amount differs, paid but order not paid, missing earnings, reversed, invalid).
- **IPN registration:** `pnpm --filter @edu/api pesapal:register-ipn` registers `${API_PUBLIC_URL}/payments/ipn`
  (GET) and prints `PESAPAL_IPN_ID`.
- **Local DB URL** uses `127.0.0.1` with `connect_timeout=15&pool_timeout=20`: on Windows + Docker Desktop,
  `localhost` connections through the port proxy were dropped now and then under parallel e2e load ("Can't reach
  database server"). After the change the full Playwright run is clean and about 3× faster.
- **E2E logins** go through `apps/web/e2e/auth.ts` (shared, atomic cache file per role).

## Phase 6 — PWA, performance, security, analytics (2026-12-05)

- **Service worker is hand-written** (`apps/web/public/sw.js`, ~90 lines, no build step) instead of Serwist/next-pwa:
  those plugins need the webpack build hook and add moving parts for a small set of rules. Rules: precache the
  offline page and icons; cache-first for `/_next/static` and icons (content-hashed); stale-while-revalidate for
  images (max 120); network-first for public pages with the last copy as fallback (max 40), then `/offline.html` (since 2026-12-29 one file with its own styles: the Next page showed without its design, because the design files were never saved; `/offline` stays for the health check).
  Private paths (`/dashboard`, `/login`, `/payments`, …) and all non-GET requests are never cached. Bump `VERSION`
  to drop old caches. Registered only in production builds.
- **Install prompt** on phones only (≤767px), outside the dashboard, at most once every 30 days after "Not now".
  Icons are generated by `pnpm --filter @edu/web make-icons` (sharp, inline SVG, includes a maskable icon).
- **CSRF:** auth cookies are `SameSite=Lax`; in addition `csrfGuard` (Express middleware after cookie-parser)
  rejects state-changing requests that carry our auth cookies unless `Origin` (fallback `Referer`) is one of
  `WEB_ORIGIN`. Requests without cookies (Pesapal IPN, health, server-to-server) pass. No token round-trip needed.
- **Security headers:** Helmet on the API; `next.config.ts headers()` on the web (HSTS, nosniff, frame SAMEORIGIN,
  referrer policy, permissions policy). `sw.js` is served `no-cache`.
- **Virus scan:** uploads are scanned with ClamAV (`clamd` INSTREAM over TCP, `CLAMAV_HOST`) when the client
  confirms the upload, before the file is attached. Fails **closed** (file rejected) if clamd is down, unless
  `CLAMAV_FAIL_OPEN=true` (development). Files over `CLAMAV_MAX_MB` are skipped and logged. Unset `CLAMAV_HOST`
  disables scanning (development only).
- **Rate limits:** global 120/min/IP; login 10/min; OTP 5/min; enquiries 10/h; upload presign 30/min.
  `THROTTLE_MULTIPLIER` (default 1, must be 1 in production — checked at boot) raises them locally so repeated
  Playwright runs from one IP are not blocked. Unit/e2e tests (`NODE_ENV=test`) use fixed high factors.
- **Search cache:** Redis, 60 s (`SEARCH_CACHE_SECONDS`), key = cache version + Kampala date + hash of the
  normalised params; skipped for "near me" (lat/lng) searches and in tests. Any approval/edit that revalidates
  `listings`, `material:*` or `programme:*` bumps the version, so results never lag an admin decision. Search logs
  are still written on cache hits. Public read endpoints (home, plans, lists) send `s-maxage=300` for Cloudflare.
- **Error tracking without an SDK:** API (`common/error-reporter.ts`) and browser (`lib/report-error.ts`) post
  Sentry envelopes directly when `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` is set — works with Sentry or self-hosted
  GlitchTip, keeps bundles small. Only 5xx/unhandled errors are sent; no request bodies or cookies.
- **GA4** only when `NEXT_PUBLIC_GA_ID` is set; events: search, filter_used, view_listing, shortlist, compare,
  enquiry_sent, purchase. No personal data (ids, categories and amounts only); `anonymize_ip`.
- **Auth-loading race fixed:** Buy, Shortlist, Send enquiry and the review link wait for `/me` (`loading`) — before,
  a signed-in user who tapped quickly on a slow phone was treated as a guest and sent to the login page.
- **E2E:** the shared login helper checks a cached session with `GET /me`, logs in through the API (waiting out a
  429), and the login form has its own spec. Local runs use 4 workers and 10 s assertion timeouts.

## Phase 7 — Deployment (2026-12-05)

- **One API image, three commands:** `node dist/main.js` (API), `node dist/worker.js` (BullMQ worker),
  `node scripts/migrate.cjs` (`prisma migrate deploy`, the one-off release job). The Prisma CLI is therefore a
  runtime dependency of `@edu/db`. Multi-stage build on `node:22-bookworm-slim` (glibc keeps sharp/argon2/Prisma
  prebuilt binaries working), production-only `node_modules`, non-root `node` user, `tini` as PID 1.
- **Web image** uses Next standalone output (~450 MB with Chromium-free deps). `NEXT_PUBLIC_*` are build args
  (one image per environment, built in GitHub Actions); server-only values are runtime env. The build never needs
  a live API: build-time pages fall back and refresh via ISR.
- **Images are built in GitHub Actions and pushed to GHCR** (`latest` + short sha); Coolify only pulls. Deploy runs
  after CI succeeds on `main`, then calls the Coolify webhook. Rollback = `IMAGE_TAG=<sha>`.
- **Release order** is enforced in compose: `migrate` must exit 0 (`service_completed_successfully`) before api and
  worker start; web waits for a healthy api.
- **Worker healthcheck** is a heartbeat file written every 30 s after a Redis ping (no HTTP server in the worker).
- **Production storage:** SeaweedFS service (`files`) — MinIO no longer ships images — or Cloudflare R2.
  `S3_ENDPOINT` must be the public HTTPS address because browsers upload straight to presigned URLs. Buckets,
  public-read policy and CORS are created once with `scripts/s3-setup.cjs`.
- **Backups:** Postgres daily via Coolify to off-site S3 (R2/B2), files nightly via rclone container
  (`infra/scripts/backup-files.sh`), monthly `infra/scripts/restore-test.sh` (restores into a throwaway PostGIS
  container and checks counts). Docker logs rotate at 20 MB × 5 per container.
- Root `prepare` is `husky || true` so production installs (no dev deps) do not fail.

## Phase 8 — QA and handover (2026-12-05)

- **Accessibility:** `apps/web/e2e/a11y.spec.ts` runs axe (WCAG 2.1 A/AA) on the main public pages, profiles and
  dashboards in both Playwright projects; the suite fails on any violation. Leaflet tiles are excluded.
- **Bulk import** is a CLI (`pnpm db:import file.xlsx [--dry-run]`, ExcelJS) rather than an upload screen:
  imports are rare, done by our team, and a dry run with per-row errors is easier to get right than a web form.
  All-or-nothing transaction; existing listings are never overwritten; imported listings are PENDING;
  programmes are refused for already-verified institutions (they must go through the re-check flow).
- **Owner linking** for imported listings: `POST /admin/listings/:kind/:id/owner` (super admin, audited) with an
  "Owner account" box on the queue detail page. Same one-listing-per-account rule as self sign-up.
- **Legal pages** (/terms, /privacy, /refunds) are drafts describing actual behaviour, marked for legal review;
  refund rules recorded as open question 18.
- **Guide screenshots** are generated by Playwright (`pnpm --filter @edu/web docs:screenshots` → docs/img), so they
  can be refreshed after UI changes.

## Brand update (2026-12-05)

- **Primary colour** changed to `#091e6c` (royal navy, from the client's swatch); deep variant `#061450` for active
  navigation and the footer. White on navy is ~15:1 and navy on orange ~7:1, so contrast rules still hold (axe
  checks pass). Updated everywhere: Tailwind theme, manifest/theme colour, app icons, map pins, emails, PDF reports,
  Excel template, prototype.
- **Heading font** changed from Space Grotesk to **Manrope** (500–800) for headings, navigation, hero text and titles;
  **Inter** stays for body, forms, tables and buttons. Manrope is self-hosted with `next/font/local`
  (`apps/web/src/app/fonts/manrope-latin-var.woff2`, SIL Open Font Licence): `next/font/google` failed on
  Google's Manrope file URLs, and a local file also makes builds independent of Google at build time.

## Sign-in options and UI refresh (2026-12-05)

- **Sign-in order** (client request): phone number first (password, or a one-time **SMS code** instead), then
  **Google**, then **email** as the last option. Sign-up stays phone-first; email is optional and listed last.
- **SMS-code login**: `POST /auth/login/code/request` then `POST /auth/login/code` (new OTP purpose `LOGIN`, same
  limits as other codes: 3 sends per 15 min, 5 tries). Unknown numbers get the same answer and no SMS. Possessing
  the phone also counts as device verification. Each login by code costs one SMS.
- **Google sign-in**: OAuth authorization-code flow handled by the API (`GET /auth/google` → Google →
  `/auth/google/callback`), no extra library. The ID token comes straight from Google's token endpoint over TLS
  with our client secret, so its claims (issuer, audience, expiry) are checked without a signature check (OIDC Core
  §3.1.3.7). Off until `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are set; the web asks `GET /auth/providers`.
  - Existing accounts are found by `googleId`, or linked by a **Google-verified** email (never an unverified one).
  - A first Google sign-in must still add a **phone number confirmed by SMS** (`/register/google`), because
    enquiries and notifications go by SMS and `User.phone` is required. The Google account has a random unknown
    password; the user can set one with "Forgot password".
  - Google sign-in skips the new-device SMS check (Google already authenticated the person).
- Redirects after login go through `safeNextPath` (shared): same-site paths only, closing a `//host` open
  redirect in the verify page.
- **UI**: no em dashes in user-facing copy (empty values read "Not given"); one-step-smaller type scale; dark
  five-column footer with social icons only when `NEXT_PUBLIC_SOCIAL_*` are set; split login/sign-up layout; the
  home hero uses the client's image (`apps/web/public/images/hero.png`).
- **Ranked comparison layout** (client reference: a dark comparison site; kept on our light brand): search
  results and the new home section "Compare the best … in Uganda, {year}" use ranked rows with a rank badge
  (gold, silver and bronze for the top 3), logo, name, rating, details as chips, price and actions. **Featured
  (paid) results never get a rank number**; they show "Featured" instead, so payment never looks like a ranking.
  The home table comes from `GET /search/top` (sort by rating, verified only, no Featured, not written to
  SearchLog so it does not skew search analytics).

## Vercel deployment as one project (2026-12-07)

- Client wants to try Vercel before the VPS. `vercel.json` uses **Vercel Services**: one project and one domain,
  `/backend/*` → NestJS (prefix stripped by a `request.path` transform), everything else → Next.js. Same domain
  means login cookies work on `*.vercel.app` (two separate projects could not share cookies: `vercel.app` is a
  public suffix).
- No Redis there: `QUEUE_MODE=inline`, `SEARCH_CACHE_SECONDS=0`. Scheduled jobs do not run on Vercel.
- The temporary Google sign-in cookie path now follows the path of `API_PUBLIC_URL` (`/backend/auth` on Vercel,
  `/auth` elsewhere).
- Contabo + Coolify (`docs/DEPLOY.md`) stays the production plan. Steps: `docs/DEPLOY_VERCEL.md`.

## Coolify builds from GitHub (2026-12-07)

- Client prefers "push to GitHub → Coolify deploys" with databases as Coolify resources. New
  `docker-compose.coolify.yml`: Coolify (GitHub App, Docker Compose build pack) builds the api and web images on
  the VPS; PostgreSQL (image `postgis/postgis:16-3.4`) and Redis are Coolify database resources (UI backups),
  reached through "Connect to Predefined Network". No ClamAV (shared server).
- web ↔ api server-side calls use the public URLs (`API_INTERNAL_URL`, `WEB_INTERNAL_URL`), because service names
  are not reliable on Coolify's predefined network. **Replaced 2026-12-18:** with the whole stack on its own network
  (predefined network off) the compose file fixes them to `http://api:4000` / `http://web:3000`. On the real domain
  (schoolsportalug.com, behind Cloudflare) the web server's calls to the public API address made `/schools` fail.
- Until a domain is bought: `*.161.97.109.77.sslip.io` names.
- The GHCR Deploy workflow is now manual only; `docker-compose.prod.yml` + docs/DEPLOY.md remain the GHCR variant.
- **Update, same day:** Postgres and Redis moved into the Coolify stack (Coolify magic variables
  `SERVICE_PASSWORD_POSTGRES` / `SERVICE_PASSWORD_REDIS` generate the passwords), so a deploy needs no separate
  database resources or network settings ("Connect to Predefined Network" stays off). The release job
  `scripts/release.cjs` runs migrations (retrying while Postgres starts), storage setup and the first super admin
  (`ADMIN_*` variables, `create-admin.cjs --only-if-no-admin`). Postgres healthchecks now use TCP
  (`pg_isready -h 127.0.0.1`): the socket check passed during the image's first-time init, before Postgres accepted
  network connections, so migrate failed with P1001 on a fresh volume.
- **Backups without extra cost** (client: pay only for server and domain): a `backup` service in the Coolify
  stack (`infra/backup/`, postgres:16-alpine + a shell loop) dumps the database at start and nightly 02:00 Kampala
  (14 days) and archives the SeaweedFS data weekly (4 weeks) into the `backups` volume; unhealthy when the last
  dump is older than 26 h. Off-server copy: `infra/scripts/download-backups.ps1` (scp to the client's PC). An
  S3/B2 upload can be added later if the client accepts a (free-tier) storage account.
- **Gateway for Coolify domains:** in the client's Coolify (v4.7.10) every domain added to the compose resource
  landed on the service `files` (ports 3000/4000 then hit SeaweedFS → 502). Instead of depending on that UI, the
  service named `files` is now an nginx gateway (`infra/gateway`) that routes by the domain's internal port
  (3000 → web, 4000 → api, 8333 → storage); SeaweedFS is renamed `storage` (same `filesdata` volume). The gateway
  passes `Host` exactly (`$http_host`, S3 presigned signatures cover it) and `X-Forwarded-*` unchanged (API
  `trust proxy 1` still sees the visitor's IP). Verified locally: site, /health, admin login, presigned upload and
  public read through the gateway.

## Demo data and pictures on the server (2026-12-07)

- `SEED_DEMO=true` makes the release job load the demo seed once (compiled to `apps/api/dist-seed/seed.js` in the
  api image; `@prisma/client` reached through `@edu/db`). The seed wipes all users, so the client's own admin is
  re-created right after (`create-admin --only-if-missing`, replacing `--only-if-no-admin` in the release job).
- The demo SUPER_ADMIN and MODERATOR get random passwords on the server: `Demo1234` is published in the docs.
- Demo pictures are drawn with sharp from SVG (`scripts/demo-images.cjs`): original, no licences, no text (the
  runtime image has no fonts). Uganda's flag on campus scenes. Only run right after a demo seed, so real listings
  never get demo pictures.
- **Gateway routes by host name, not port (2026-12-07):** on the live server Coolify's proxy sent
  `files.161.97.109.77.sslip.io` to the gateway's port 3000 (the site) although the domain was set to 8333, so all
  pictures 404'd. nginx now picks the upstream from the host on every port: `api.*` → api, `files.*` → storage,
  else → web. The `api.` and `files.` prefixes must be kept on the real domain.

## Web UI libraries (2026-12-07)

- Added to `apps/web`: `motion` + `gsap`/`@gsap/react` (animation), `lenis` (smooth scroll), Radix primitives
  (`@radix-ui/react-*`, for shadcn/ui components), `react-hook-form` + `@hookform/resolvers` (zod forms), `sonner`
  (toasts), `recharts` (+ its `react-is` peer; dashboards), `embla-carousel-react`, `next-themes`,
  `@tanstack/react-query` (client-side fetching), `zustand` (client state, e.g. compare tray).
- zod range raised to `^3.25.0` (required by `@hookform/resolvers` 7).
- React Bits is not an npm package: copy components in with `npx shadcn add https://reactbits.dev/r/<name>` when needed.
- Animations must respect `prefers-reduced-motion`; dark mode is not in the approved design yet, so `next-themes`
  stays unused until it is designed.

## Home page redesign (2026-12-07)

- Layout follows a reference the client supplied: cream hero with a floating card stack, quick-link strip, bento
  feature grid, "Why" accordion with phone mockups, reviews carousel, closing call to action. Kept in our
  brand colours (navy / orange; new token `cream` #fbf5ea for the light bands) rather than the reference palette.
- Every number and name on the page comes from live data (`GET /home`): no invented figures, partner logos or
  testimonials. The logo row became links by level; testimonials are `testimonials` from `/home`: published
  4–5 star reviews with a comment of 40+ characters, on VERIFIED/PUBLISHED items, author shown as "First L.".
- The search bar stays in the hero (moved above the cards on phones). "Top rated" and "Popular" sections kept.
- Scroll-in animation (`components/home/reveal.tsx`) never hides content in the server HTML: only blocks
  below the fold at hydration are hidden and animated; nothing moves with "reduce motion". Floating cards use
  `motion` with `reducedMotion="user"`. Carousel: embla. Accordion: Radix.

## React Bits effects (2026-12-07)

- Copied (MIT) into `apps/web/src/components/react-bits/`: CountUp, BlurText, SpotlightCard, ShinyText (TS + Tailwind
  versions from reactbits.dev/r/<Name>-TS-TW.json). Local edits are marked `local:` — strict index types,
  CountUp renders the final number in the server HTML, BlurText can render as an `h2` with an id, SpotlightCard
  merges classes with `cn`. All four respect "reduce motion".
- Used on: home hero (shine on "shape their future", counting numbers), section headings (blur-in), bento
  cards (spotlight on hover, counting numbers), school profile "Details" card (spotlight).
- To add more: download the registry JSON, read it, copy into that folder, fix strict-mode errors.

## 2026-12-08 — Dark home hero (comparison-site style)

The home page top is a dark navy band (`#040b2e` → navy) in our brand colours (orange accents, no new palette):
centred "Compare the best schools" headline, live counts as chips, search, a "List your school for free" banner,
and a grid of the 8 most viewed verified schools (Kampala/Wakiso, `popularity30d`). The ranked table follows on
the same dark band with pill tabs. All figures are live data; nothing is placeholder content.

## 2026-12-08 — Dark two-row header; real demo school photos

- Header: dark bar (`#040b2e`) in two rows. Row 1: logo, search (Ctrl/⌘ K command palette using
  `/search/suggest`), category switch (Schools / Universities / E-Learning), Log in / Sign up, and a menu drawer
  with every section. Row 2: page tabs with an animated orange underline on the current page. Hides on scroll
  down and comes back on scroll up; a thin orange line shows page progress. The drawer renders in a portal
  because the header's backdrop-filter/transform would trap a fixed element.
- Demo school photos: `apps/api/scripts/demo-photos` holds 9 Unsplash-License photos (mostly taken in Uganda;
  credits in CREDITS.md). Generic classrooms and pupils only, never a named real school, so made-up demo listings
  never borrow a real school's identity. `node scripts/demo-images.cjs --real-photos` swaps drawn school
  pictures for them on an existing server. Institutions and material covers are still drawn.
- **One font: Inter** (2026-12-08). Manrope was dropped: headings, navigation and titles now use Inter too
  (`--font-display` points at Inter, so existing `font-display` classes keep working). Inter's variable font
  covers 400–900, so `font-black` is a real 900 (the text-stroke workaround for Manrope's 800 limit is gone).
  One font file fewer to download.
- **Dashboard dark mode** (2026-12-08). A Moon/Sun button in the dashboard header toggles `.dash-dark` on the
  dashboard shell. The choice is saved in localStorage `dash-theme`; with nothing saved it follows the device
  setting. The public site stays light. Inside `.dash-dark`, the colour tokens (ink, muted, line, card, badge
  colours) are swapped, and the few hard-coded light colours get dark twins in globals.css, so pages need no
  `dark:` classes. Form fields take their accent and focus glow from `--field-accent` / `--field-ring` /
  `--field-pick`. Shared form parts (ui/input.tsx, dashboard/fields.tsx) have:
  - focus rings
  - a required star
  - a character counter
  - card-style checkboxes and radios
  - a real switch
  - one dropdown arrow on every browser
- **One search page per category** (2026-12-09). Schools, Universities and E-Learning each have their own page —
  `/schools`, `/institutions`, `/materials` — with a heading, search bar, advanced search and results. Searching,
  filters, sort and paging stay on that page; there are no category tabs inside the search box any more. The
  category is the path, not `?category=`; `lib/search-url.ts` (`searchHref`) builds every search link. The
  category pages share `components/search/category-search-page.tsx`. The API is unchanged (`GET /search?category=`).
  `/search` stays only as a permanent redirect for old links, bookmarks and installed-app shortcuts; robots.txt
  disallows it. The plain category pages are indexable; keyword/filter variants are `noindex`.
- **Section pages** (2026-12-09). Each category is also split by level/type into its own pages, e.g.
  `/schools/primary`, `/universities`, `/materials/past-papers` (full list in docs/SEARCH_SPEC.md §2 and
  `SECTIONS` in `lib/search-url.ts`). A section page is the category page with one filter fixed on the server;
  that filter is hidden from the filters panel and quick filters, and a row of section links ("All schools ·
  Nursery · Primary · Secondary") sits above the search bar. Static folders win over `schools/[slug]` and
  `materials/[slug]`, so a school or material can't use a slug like `primary` or `notes`.
- **Home directory** (2026-12-09). The home hero panel starts with "Browse the directory": icon tiles for each type
  (nursery, primary, secondary, boarding, day, international; universities, colleges,
  vocational; past papers, notes, revision guides, e-books, videos, short courses, free). Each tile opens a page with
  only that type (`components/home/directory.tsx`).
- **Search page layout** (2026-12-09). Every category and section page now has: a blue band with a switch between
  the three directories, the title and one search bar; breadcrumb and "Title (count)"; a bar with section chips and
  their counts (preview searches, not logged; the API caches them), sort, list/map and an "Advanced filters" button
  that opens the filters as a drawer (bottom sheet on phones); results as a table (S/N, name, facts, price,
  View/Compare/Shortlist), each row a card on phones; a right column with a help card and "More ways we help";
  and "Pick up where you left off" (profiles opened in this browser, localStorage `recently-viewed`, max 8; removed, owner, 2026-12-29).
  Featured rows show "Featured" instead of an S/N.
- **School page template** (2026-12-09). The school profile follows the client's "School page template":
  1 School information (label/value table: address, phone, email, country, district, website, type, curriculum,
  ownership, category, gender, religious leaning, downloadable school profile PDF), 2 Facilities (photos linked to
  a facility, with captions; facilities without a photo shown as chips), 3 Personnel (photo + name + title +
  caption), subjects (O-Level subjects, A-Level combinations, vocational), 4 UNEB performance (PLE/UCE/UACE first
  grades, latest 2 years, % of candidates when given), 5 Co-curricular activities (fee per term or Free) and games,
  6 School fees (class × Day/Boarding table), 7 Applications (open admissions + "Apply now" to the enquiry form).
  Empty optional sections are hidden. New tables `SchoolPersonnel`, `SchoolActivity`, `SchoolResult`; `Photo.facilityId`;
  School gains `ownership`, subject lists and `profileDocKey`. Personnel, activities, results, subjects and the profile
  PDF go live straight away (audit log only, no review), like the other profile fields; fees and registration documents
  still go through Pending review. New upload kinds: `person` (images, public bucket `people/`) and `brochure` (PDF, public
  `brochures/`). The dashboard has new pages Personnel, UNEB performance and Co-curricular; the admin verification view
  shows a school in the same 7 sections.
- **One listing card everywhere** (2026-12-09). Search results (all categories and sections, also "Load more" on
  phones) and the "Similar …" lists on profile pages use the same row card as the home "Best rated" list
  (`ListingRow` in `components/search/result-card.tsx`): number (gold/silver/bronze for 1–3, "Featured" for paid
  results, no number in similar lists), logo, name, verified, place and rating, chips, price, and View / Compare /
  Shortlist. It replaces the results table. Related programmes and materials now include their `id` so they can be
  compared and shortlisted. The search page band is near-black with a purple glow, like the home hero.
- **Header over the search band** (2026-12-09). On search pages the header is see-through at the top (like the home
  page) and the dark band runs up behind it, so header and band are one surface; it turns solid on scroll.
- **Demo data for the school page sections** (2026-12-09). The seed gives every demo school an ownership, personnel
  (made-up names, no photos), co-curricular activities and games, UNEB first grades for 2024–2025 (only the exams of
  its levels) and, for secondary schools, O-Level subjects, A-Level combinations and sometimes vocational subjects.
  `demo-images.cjs` links classroom and sports-field photos to those facilities.
- **School information card** (2026-12-09). On the school page the info table became a card: contact tiles (address,
  phone, email, website, each a link), "Key facts" icon tiles (type, curriculum, category, gender, ownership,
  religious leaning, founded, students, registration no.) and a download bar for the school profile PDF. Facts the
  school has not given are left out instead of showing "Not given". The admin view keeps the plain table.
- **Logos** (2026-12-09). Schools and institutions can upload a logo (PNG/JPG/WebP ≤ 2 MB, no SVG; upload kind `logo`,
  public bucket `<kind>s/<id>/logo/`, `PUT/DELETE /manage/:kind/logo`, live straight away like photos). The profile
  header and the listing cards show the logo (whole, on white) and fall back to the first photo. Demo listings get a
  drawn crest (no text, no real school's logo) from `demo-images.cjs`, also on `--real-photos` release runs, but only
  for listings whose photos are demo pictures, so real listings are never touched.
- **Universities & colleges list institutions first** (2026-12-09). `/institutions`, `/universities`, `/colleges` and
  `/vocational` show the institutions by default (view=institutions is set by the web page; the API default is
  unchanged); the "Programmes" switch shows single programmes. An institution card opens its page at the programme
  list (`#programmes`).
- **Lighter type** (2026-12-09). The site read too dark and heavy. In `globals.css` every Tailwind weight is drawn one
  step lighter (medium 470, semibold 520, bold 600, extrabold 660, black 720; Inter is variable, so no extra font
  files) and the text colour is a softer near-black `#2f3a47` (11.6:1 on white, 10.7:1 on the page grey). One place
  to tune it; no component classes changed.
- **Floating compare panel** (2026-12-09, revised). Folded by default into a small tab on the right edge (bottom
  corner on phones) showing "n/3"; adding an item only bumps the tab (the owner did not want it to open), a tap on the tab opens it, and it folds on Escape,
  the close button or a click outside. Open, it is a small card at the right (full width at
  the bottom on phones). It shows numbered slots and only offers
  "Compare now" once 2 items are picked.
- **Bursaries directory** (2026-12-09). New `Bursary` table owned by exactly one school or institution (DB CHECK
  constraint). Schools/institutions add them in the dashboard (Bursaries); each new or edited bursary is PENDING and
  goes through the admin queue (new "Bursaries" tab) before it appears. Public `/bursaries` lists published bursaries
  of VERIFIED listings whose deadline (Kampala date) has not passed, soonest deadline first, with level, cover and
  district filters. A partial bursary must give a % or an amount; money in whole UGX.
- **Tighter profile pages** (2026-12-09). Less vertical spacing on school/institution/programme/material pages, card
  radius 12px (was 22px) and one button style for the action strip; "Send enquiry" is the orange primary button.
- **Flat look, site-wide** (2026-12-09). No box shadows and no outline or divider lines on cards, panels, chips,
  table rows or dark sections; cards stand out by fill colour alone. One unlayered rule in `globals.css` makes every
  `border-line` / `divide-line` transparent except on form fields, buttons, links styled as buttons, choice labels and
  dashed drop zones, which keep their line so they still read as controls. Kept on purpose: the focus ring on fields,
  the highlighted plan card on the pricing pages, and the compare panel outline (it floats over content).
- **Compare page layout** (2026-12-09). Follows the approved reference: a "What matters" column of row labels with
  small icons, one highlighted column (soft green, rising above and below the white card) and plain columns with thin
  row lines (drawn with an explicit colour, so the flat rule does not hide them). The first item is highlighted; the
  user can highlight another. Built as a CSS grid with table roles; the label column sticks while the grid scrolls
  sideways on phones. The compare tray is hidden on this page.
- **Green and orange palette, no black** (2026-12-09). The owner chose forest green as the primary colour with orange
  kept as the second brand colour. The `navy` / `navy-deep` tokens now hold `#0b4a2d` / `#083a23` (names kept to avoid
  touching ~every file); the header, hero and search bands, footer and dark panels moved from black to deep greens
  (`#0a3d24` and lighter steps), the purple glows became green, the dashboard blues became greens, and dashboard dark
  mode uses very dark greens instead of true black. `#0b4a2d` was chosen over a lighter green so text on orange keeps
  4.5:1 (4.85:1) and white on green is 10:1. PWA icons regenerated. Status badge colours are unchanged.
- **White glow bands** (2026-12-09). The home hero, the search-page bands and the bursaries band are white with soft,
  slowly drifting light (`GlowBand`: green low left, orange high right, mint centre, a faint dot grid fading to the
  edges, and a fade into the page grey); the lights stand still with reduced motion. Text on the bands is green/ink,
  the search bar and directory panel are light (frosted white, pale-green fields). The header no longer turns
  see-through over the bands: it is always solid green, since white header text cannot sit on a white band.
  "2026" in the headline uses a darker orange `#c96a0a` (3.8:1, large text).
- **The owner's green #0e7911** (2026-12-09). Replaces the darker #0b4a2d as `navy`; deeper steps of the same hue
  for the footer and cards (#0b630e …). White on #0e7911 is 5.6:1, but the green on orange is only 2.6:1, so text on
  solid orange uses a new token `on-orange` (#094a0b, 4.9:1). Brand orange text on the green is under 3:1, so green
  surfaces carry an `on-green` class that turns orange text light orange (#ffc46e); faint white text there is 85%+.
  The header is solid #0e7911; the white glow bands use a grass-green light.
- **Easier for first-time visitors** (2026-12-09). Aim: more parents understand the site at a glance.
  - Home: big start buttons under the search ("Or tap what you are looking for": Nursery, Primary, Secondary,
    University or college, Past papers, Bursaries) replace the quick chips; the full directory panel stays on larger
    screens and is hidden on phones.
  - Plain words for parents and schools: "enquiry" → "message" ("Ask the school", "Send message", "My messages",
    "Messages" inbox), "Shortlist" → "Save"/"Saved", "Advanced filters" → "More filters". URLs, API names and the
    legal pages (privacy, terms) keep the old words.
  - WhatsApp: optional `whatsapp` number on School and Institution (migration `20261209190000_listing_whatsapp`),
    edited in the profile form; profiles show "Chat on WhatsApp" next to "Ask the school", opening `wa.me/<digits>`
    with a ready greeting. Contact details change straight away like phone and website (no re-check).
- **Deep forest green + new home hero** (2026-12-09). The owner switched the primary to deep forest green `#14532d`
  (deeper steps `#0f3f22` …; white on it 9.6:1). Text on orange keeps `on-orange` #094a0b. Home hero rebuilt after an
  owner-supplied reference layout, with our own words and real data only: lime-to-mint light with fine concentric
  rings (`.hero-rings`), a proof pill with the real count of verified listings (from `/home`), a big two-line
  headline, the search, the start buttons, and an "app window" with the real counts and the top-rated schools (from
  `/search/top`, every row a link). The full directory moved under the hero (hidden on phones). Header unchanged.
- **Home hero, second reference** (2026-12-09). Replaces the lime hero and its app window. After an owner-supplied
  layout: off-white `#f8f8fc` with faint grain (`.hero-paper`), headline "Find the Right School For Your Child In
  Uganda" with the key phrase in a pale-green pill, "Find a School" (green gradient) and "How It Works" (orange
  outline), a note line, and floating cards with real data only: verified schools, universities & colleges, fees at
  the top-rated schools (bars), top-rated this year (3 links), what is on the site (pie of counts), study materials.
  Ribbons, dot grids, a plus and a triangle decorate wide screens (1440px+). Below 1280px the cards sit in a grid;
  phones show two of them. The search bar sits right under the hero, followed by the directory (shown on phones too).
  The big start buttons were removed at the owner's request.
- **Floating header and starfield hero** (2026-12-09). After an owner-supplied layout, in our green with our own
  words. Header: one white bar with rounded corners that floats 8–12px below the top and stays pinned (`--header-h`
  = 64px phones / 76px from 640px; sticky strips, section nav and anchor offsets use it). Logo with a green cap mark,
  centre links (Home, Schools, Universities, E-Learning, Bursaries, For schools; Top rated and Compare from 1536px),
  active link in a pale-green pill with an underline, then "Sign up free" (orange) + "Log in" (outline), Saved (heart),
  search and menu. The old two-row green header (category segments + tabs + progress bar) is gone; the announcement
  bar is hidden on the home page. Home hero: deep forest green with a soft glow and small stars (`.hero-stars`),
  pulled up under the bar; a scrolling ticker of top-rated listings (pauses on hover/focus, still for reduced
  motion); left: "Verified Schools & Colleges Directory." with orange accents, the search, 12 quick-link tiles,
  "Schools by district" chips and "List your school free" / "Sign up free"; right: "Top on EducationListing" with the
  real counts, fees of top-rated schools, one big picture card and three thumbnails (all from `/home` and
  `/search/top`). The separate search + directory block under the hero was removed (the tiles replace it).
- **Home hero trimmed** (2026-12-09). At the owner's request the listings ticker and the "Top on EducationListing"
  panel were removed; the hero is now one centred column (title, search, 12 tiles in two rows, district chips, two
  buttons) with less padding, about 640px tall on desktop.
- **Home hero, dark redesign** (2026-12-09). After an owner-supplied layout, with our own words, green and orange in
  place of its pink: warm near-black `#100e0f` (the only near-black surface; noted in CLAUDE.md), no glow or stars.
  Centred "Compare the Best Schools in Uganda for <year>", subtitle, the search, a row of real counts (schools,
  universities & colleges, courses, materials) plus "How we check listings", a green banner "List your school for
  free" with a real school photo fading in from the left, a panel with a green-to-orange edge showing the eight
  best-rated schools (logo or initials, real rating, fees from per term, View), and a row of quick-link chips.
  Follow-up the same day: the counts sit right under the subtitle with the search after them, soft green glows at
  the left and right edges, content at most 1400px wide. The quick links became a "Browse the directory" panel in
  the same style as the best-rated panel (gradient edge; chip, title, arrows with dots; 8 cards a page with an icon
  box, name, group pill and an "Open / Browse" box; 2 across with no box on phones).
  The "List your school for free" banner inside the hero was removed at the owner's request (the separate banner
  lower on the page stays).
  Later the same day: the best-rated schools panel was removed from the hero too. Both panels now use green only:
  a green edge, a green-tinted fill and darker cards. The search/category pages and bursaries use the same dark band
  (`GlowBand`, now `#100e0f` pulled up under the header, light text) with stronger green glows at both sides that
  drift slowly (still with reduced motion); the home hero uses the same glows.
- **Search hints, weights, footer, admin, compare pop-up** (2026-12-09).
  - Search boxes (home, search pages, header palette, bursaries) show a short hint that always fits ("School or
    level", "District or town"), then type example searches one after another ("Try: Primary boarding", "In:
    Kampala") while the box is empty; plain hint before JavaScript and with reduced motion (`useTypingHint` in
    `lib/use-typing-hint.ts`). Inputs are 16px on phones so iPhones do not zoom in on focus.
  - The theme maps `font-black` to 720, so true 900 is written `font-[900]`: page titles, the site name in the header
    and footer. School names in results are 800 and a little larger. The home title has "Best Schools" in a green
    gradient and an orange swoosh under the year.
  - Footer and the dashboard shell (admin and every dashboard) use the near-black `#100e0f` with green glows; the
    dashboard content area stays white; the "Need help?" card is green instead of green-to-purple. Dashboard dark mode
    still swaps the shell to its deepest green.
  - "Compare now" in the tray opens the comparison in a pop-up (`CompareModal`, a native `<dialog>`: bottom sheet on
    phones, large window on bigger screens, "Open full page" link). On phones the comparison is a swipe carousel of
    one card per item (scroll snap, arrows and dots above); from 640px it stays the side-by-side table.
- **Mobile pass** (2026-12-09). Most users are on phones, so every public page was checked at 360px and 320px for
  sideways scrolling and small touch targets.
  - Header: on phones under 400px the site name is a little smaller and the bar padding tighter, so the name fits in
    full down to 320px.
  - Profiles (school, institution, programme): below 1024px a bar pinned to the bottom appears after scrolling past
    the top (price + "Ask" + WhatsApp; WhatsApp is icon-only under 420px). It sets `--action-bar-h`, which lifts the
    compare tab above it, and adds room at the end of the page.
  - Footer: on phones each link group is a tap-to-open row (`<details>`) with 44px links; from 768px it is the
    usual columns.
  - Touch targets raised to 40–44px: "Forgot password?", "Back to log in", "Log in to write a review", the legal
    pages' contents links, the bursary district picker and the map zoom buttons (40px). Links inside sentences stay
    inline (exempt).
  - Results grid has a shrinkable phone column, so result cards no longer push the page wider at 320px.
- **Listing rows, dark** (2026-12-09). After an owner-supplied row design, every listing row (search results, home
  top-rated, "similar" lists on profiles) is a white card (first dark `#151413`; the owner asked for no black): rank (gold, silver and bronze trophies for the
  top three, with a matching edge and logo ring), a 56px logo box, name with "Verified · place", then columns split
  by thin lines: rating pill + stars + reviews, up to 4 fact chips (+N), price with unit, and a two-part View /
  Compare box (orange-to-green edge) plus Save. The full row shows from 1280px (about 122px tall, same for all);
  below that the same card stacks. The column header bar is brand green. The home title stays on one line from 1024px
  (30–40px).
- **Phone speed** (2026-12-09). Owner reported pages loading badly, parts staying blank and taps feeling stuck on
  phones. Measured on a simulated low-cost phone (4× slower CPU, slow 4G):
  - The blurred, drifting glow shapes (home hero, search band, footer) were the main cost (search page 4.7 s vs
    2.3 s without them) and iPhones can leave blank areas with large blur filters. They are now plain radial
    gradients (`GlowBg`), no filter, no animation. All `backdrop-blur` (header bars, pop-up backdrops, action bar)
    and the dashboard's fixed background were removed.
  - The typing search hints write the placeholder straight onto the input (no re-render per letter).
  - The profile map (Leaflet + tiles) loads only when scrolled near.
  - Instant feedback on navigation: a thin orange progress bar (`NavProgress`, root layout) starts on any internal
    link tap (capture-phase listener, since `<Link>` cancels the click) and finishes when the new URL renders; plus a
    `(site)/loading.tsx` skeleton where Next can show it.
  - Fees column in listing rows widened (150px) so seven- and eight-digit fees fit; Save is icon-only 1280–1535px.

## For-schools page redesign (2026-12-09)

- `/for-schools` follows the owner's SaaS-landing reference: split hero with a dark panel and phone screens, a
  "who can list" strip, feature cards, an orange block of tools, a dashboard screen, steps beside a phone, plans,
  a teachers section and a closing call. The reference's lime is our orange; sparkles and underline swooshes in orange.
- The screens are drawn in HTML/CSS (`components/for-schools/art.tsx`), not images, so they load instantly on
  phones. They carry an "Example" tag; the page shows no invented numbers, logos or testimonials (the
  reference's client logos and quote were replaced by the kinds of schools that can list, and the teachers section).
- Second pass, closer to the reference: three phones in the hero panel, "Learn more" links on the tools, two
  phones in the steps section, a "Be seen first" Featured section (reference's chart + text layout), and the
  closing box takes a phone number (GET `/register?type=SCHOOL_ADMIN&phone=…`; the register form pre-fills it,
  the API still validates).

## Parent / student passes (2026-12-10)

Owner's decision: parents and students have **no dashboard**. They search for free; **View** and **Compare** open a
pop-up that asks for a phone number, then an SMS code, then a pass (Day / Week / Month), then Pesapal's checkout
inside the same pop-up. Their pass and its payments are in a small **My pass** pop-up (header button).

- What is locked (owner chose "lock the whole profile"): `GET /schools/:slug`, `/institutions/:slug`,
  `/programmes/:slug` and `/compare` (not materials) answer **402** with a small teaser (name, district, logo) when the
  visitor has no active pass. The check is in the API (`AccessService.assertCanView`), so the data never reaches a
  visitor without one. MODERATOR / SUPER_ADMIN and the listing's own team need no pass. Search, district/level
  landing pages and materials stay free. Google now sees only the teaser on profile pages (`noindex` when locked).
- Profile pages are now rendered per visitor (`serverProfile`, cookies forwarded, `force-dynamic`), not cached
  for 5 minutes. Without a pass they show `LockedProfile` and open the pop-up; after paying they reload.
- Model `AccessPass` (plan, price, status, startsAt, endsAt) and `Order.type = ACCESS_PASS`. Fulfilment goes through
  the same idempotent `PaymentsService.handle()` as materials and plans. A pass bought while another is running
  starts when that one ends (passes add up). Durations: 1, 7, 30 days.
- Prices are settings (`passDayUGX` 2,000 / `passWeekUGX` 5,000 / `passMonthUGX` 10,000 by default), editable by
  the super admin on the Plans & settings page. The price is always read on the server.
- Sign-in in the pop-up: `POST /access/phone` creates a LEARNER account on first use (name "Parent", random password)
  and sends an SMS code (same answer for every number); `POST /access/phone/verify` confirms the phone and logs in
  (any role, like the existing "log in with a code"). Existing OTP send limits and attempt limits apply.
- Payment inside the pop-up: Pesapal's `redirect_url` in an iframe (our own pages may be framed: `X-Frame-Options:
SAMEORIGIN`; there is no CSP). The pop-up asks `/payments/status` every 4 s; the return page, when it loads
  inside the frame, also posts a message to the pop-up. A link opens the checkout in a new tab if the frame is blank.
- `homeFor(LEARNER)` is now `/` (the middleware sends learners away from `/dashboard`). The learner pages under
  `/dashboard/*` (library, orders…) still exist but are no longer linked from the header.

## 2026-12-10 — Search pages: three dropdowns instead of the filter toolbar (owner's request)

- The toolbar (section chips, sort, list/map, "More filters" sheet, "Near me") is gone. Above the list there are three
  dropdowns (`quick-filters.tsx`): schools Day or boarding / Gender / Location; institutions Award / Study mode /
  Location; materials Level / Type / Price. A pick reloads the page with that URL param; section pages keep their filter.
- Fees, curriculum, rating, sort and distance filters still work from the URL (and the active-filter chips can remove
  them), but have no control on the page any more.
- A sticky strip (search box + quick links to sections and popular picks) pins under the header after the top search
  scrolls away. Home hero search bar removed; home directory: "Boarding" removed, "Colleges" became "Institutions".

## 2026-12-11 — Leads to schools by WhatsApp, not email (owner's choice)

- New notification channel `WHATSAPP` (enum value, migration `20261211100000_whatsapp_channel`) sent through the
  **Meta WhatsApp Cloud API** (`CloudWhatsAppProvider`; `console` in development). Business-started messages need
  approved templates: two carry everything, `lead_alert` and `school_update` (wording in docs/WHATSAPP.md).
- Routing (`routeChannels`): a user with any school / institution membership gets every notice whose template has a
  WhatsApp version by WhatsApp + in-app; email and SMS are dropped. OTP and password reset are unchanged. Parents are
  unchanged.
- Lead alert recipients: the listing's `whatsapp` number when set (one alert; the team gets in-app), otherwise each
  team member's phone. The alert includes the parent's name, phone, class and message, and a button to the
  conversation. Applies to institutions too (same team model).
- A WhatsApp alert that fails for good (4xx, e.g. number not on WhatsApp) is re-sent by SMS when the template has an
  SMS text. 429 / 5xx / network errors retry (3 attempts). Without `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` the
  server behaves as before (SMS + email), so production keeps working until Meta approves the templates.

## 2026-12-11 — School dashboard: task first (owner's choice)

- Menu for schools: Home · Leads (count of new ones) · My school · Results & activities · Team · Plan & stats.
  Institutions: Home · Leads · My institution · Team · Plan & stats. Grouped pages keep their own URLs and show as
  tabs at the top (`PortalTabs`, `tabGroups()` in `components/portal/section-tabs.tsx`); the dashboard search still
  lists every page.
- Home: a green header card (name, live state, reply time, number of new leads with "Answer now", and where WhatsApp
  alerts go / a prompt to add the WhatsApp number), latest leads as cards with **Reply on WhatsApp**, "Get more
  parents" (profile score ring + the next 4 tips, each linking to the page that fixes it), plan card, 30-day numbers.
- "Messages" for schools is now "Leads": cards instead of a table. "Reply on WhatsApp" opens `wa.me/<parent>` with a
  greeting and marks a NEW lead as Replied; a hand-set Replied now counts as the first reply for the reply time.
- Search results on phones and tablets (< 1280px) are stacked cards (photo 64px + name, rank / Featured badge on the
  right, key facts, rating and fees, then View / Compare / Save) instead of a table that scrolls sideways. Same DOM
  as the desktop ranked row (CSS grid areas), so each result is still one `result-card`. Desktop is unchanged. No
  WhatsApp button on cards: contact details stay behind the parent pass.

## 2026-12-11 — Livelier site (owner's request)

- Home trust bar, "three steps" and "What parents say" removed again (owner, 2026-12-11); the home hero is taller instead.
- New web dependencies: `tw-animate-css` (enter / exit animations for pop-ups: search dropdowns, photo viewer) and
  `@number-flow/react` (`CountUp`: numbers roll up when they come into view: home counts, dashboard numbers).
  `lenis` (already installed, unused) now gives smooth scrolling on the public site (`SmoothScroll`), off on touch
  screens, with reduced motion and inside dialogs / pop-ups.
- `Reveal` (motion): sections fade and lift in once when scrolled into view: every profile section, the home steps
  and reviews (staggered), with hover lift on cards. Everything is static with `prefers-reduced-motion`.

## 2026-12-11 — SMS switched off while testing (owner's request)

- New env `SMS_ENABLED` (API). `false` = no SMS is sent at all and no code is ever asked: sign-up (form, Google, the
  message card) confirms the phone at once and logs in; login is phone/email + password only (no new-device code,
  "Get a login code by SMS" hidden); password reset by email only; SMS notices are dropped (WhatsApp / email /
  in-app still go). `GET /auth/providers` tells the web (`sms: false`).
- Pass pop-up without SMS: **phone + password** (`POST /access/phone/password`). A new number gets a parent account
  with that password; a known number of any role must give its own password (same lock-out as login). "Any code
  works" was rejected: anyone could have logged in as an admin or school owner by typing their phone number.
- Compose files default to `SMS_ENABLED=false` for now; set it to `true` once EgoSMS is ready. Old pop-up accounts
  (random password, no email) cannot log in while SMS is off. API e2e tests always run with SMS on.

## 2026-12-11 — Parent pass switched off while the designs are worked on (owner's request)

- New env `ACCESS_PASS_REQUIRED` (API). `false` = `AccessService.canView` lets everyone in, so profiles and Compare
  never answer 402; `/auth/providers` says `pass: false` and the web treats every visitor as unlocked (no pass
  pop-up, no "My pass" buttons). Payments, passes already bought and the settings stay as they are.
- Compose files default to `false` for now; set `true` to bring the pass back. API e2e tests always run with it on;
  the web e2e pass tests (pass.spec.ts) need it on too.

## 2026-12-11 — One search panel on every search page

Owner's choice: every search page (category, section and SEO landing pages) has one search panel. It has four labelled dropdowns (schools: type, gender, religion, district; institutions: type, award, mode, district; materials: type, level, price, subject), then the name search and a Search button. The dark pill search bar ("What / Where"), the sticky search strip, the quick-filter dropdowns and the section count chips were removed. Native `<select>` elements are used so they work well on phones and with screen readers.

## 2026-12-11 — School page order, each thing shown once

Owner's order for the school profile: name and key facts (type, gender, day/boarding, religion, curriculum, ownership, founded, students, reg. no.) → description and photos → facilities → school fees → personnel, subjects, UNEB results, co-curricular, applications, reviews, contact & location. Nothing repeats: the school name is shown only in the title (breadcrumb, sticky strip, "… details" heading and "… at a glance" title dropped); the key facts appear only in the header (the school information card is gone); fees appear only in their section (the "Fees from" box and the side fees card are gone). The phone bottom bar still shows "fees from".

## 2026-12-11 — School page: no message form, floating WhatsApp / Call

Owner's choice: the school profile has no enquiry form and no "Ask the school" button. "WhatsApp us" and "Call us" float at the bottom left on every screen (`FloatingContact`; each shows only when the school has that number). This replaces the phone bottom bar on school pages. Key facts: "Day or boarding" is now "Type", and the levels fact is "Level" so there are not two "type" labels. The public fee table shows tuition only, and classes are short (S1 – S2, P7). The admin check still shows the requirements cost. Institution and programme pages keep their form.

## 2026-12-11 — No shadows; search pages without a title row; day/boarding dropdown

- No shadows on the site (owner): every `shadow-*` utility was removed, and so were the decorative shadows on the dashboard buttons. Focus rings stay because they are needed for accessibility. Cards and pop-ups are set apart by borders and rings instead.
- Search and section pages no longer show the breadcrumb or the "… in Uganda (10)" title. The count is kept in a screen-reader heading. SEO landing pages keep their title and intro for search engines.
- The school search panel has five dropdowns: Level, Type (day / boarding), Gender, Religion and District. ("School type" was renamed "Level" so it matches the profile page.)

## 2026-12-11 — Bold custom dropdowns, sticky search on phones, header hides on scroll

- The search panel's dropdowns are now a custom listbox (`PanelSelect`, built on a Radix Popover) instead of native `<select>`. Each has a bold 2px border, a bold label on the border and a tick on the chosen item. Long lists (districts, subjects) get a "find" box. Arrow keys, Enter and Escape work. Picking an item searches straight away.
- Phones: the panel is full width and sticks to the top while scrolling. The dropdowns sit in one row that scrolls sideways, with the name search under them.
- The site header slides away while scrolling down and comes back on scroll up (or at the top, or when it gets keyboard focus). `<html data-header-hidden>` sets `--header-offset` to 0, so sticky parts (search panel, profile strip, section tabs) move up into its place. `--header-h` stays the layout height.

## 2026-12-11 — Less padding, no rating box in profile headers

- Page side padding is smaller everywhere (`container-page`): 12px on phones, 20px on tablets, 24px on desktops (was 16 / 24 / 32). The top and bottom padding of the main pages is smaller too. Parts that run edge to edge on phones (the sticky search, the section tabs) use the same 12px.
- The big rating box (number, stars, 5→1 bars) was removed from the school, institution, programme and material headers. Ratings still show in the Reviews section and on the result cards.

## 2026-12-14 — School plans (owner's subscription model) and online applications

- Plans are **Basic (free) / Standard UGX 50,000 / Premium UGX 100,000 per term** (owner's PDF). The database codes stay `FREE / STANDARD / FEATURED`, so existing subscriptions, Pesapal orders and the Featured logic carry over: Premium includes Featured placement. Names, prices and feature lists were changed in the Plan rows by migration `20261214064406_school_plans_applications` (admins can still edit prices).
- What each plan shows lives in one table, `SCHOOL_PLAN_FEATURES` (`packages/shared/src/plans.ts`): contact, fees, facilities for all; subjects/combinations, UNEB results, WhatsApp chat ("live chat") and online application from Standard; video, flier and map on Premium; photos 2 / 5 / 20.
- The API hides what the plan does not include on the public school page (`PublicService.school`); the data stays saved and shows again after an upgrade. The dashboard shows a "Standard plan and up" / "Premium plan" note with an Upgrade button on each locked section. Uploads that need a plan (flier, video, photos over the limit) are refused with 403.
- Video = a YouTube / Facebook / Vimeo link (`School.videoUrl`), embedded with youtube-nocookie / Vimeo / Facebook players. Only links we can embed are accepted (`videoEmbedUrl`).
- Flier = the old "school profile" PDF upload, now Premium, and pictures are allowed too.
- Online applications: new `SchoolApplication` table and `/applications` endpoints. Parents must be logged in (confirmed phone); one open application per child per school. The school sees them under **Applications** in the dashboard menu, can call / WhatsApp the parent, and accepts or declines; the parent gets email + in-app. The team alert uses the approved `school_update` WhatsApp template, so no new Meta template is needed.
- Institutions keep their previous photo limits and features.

## 2026-12-14 — Images: smaller pictures in lists, clean logos

- Search results and the home carousels now use the 800 px WebP version of a photo (`variants.md`) instead of the
  original upload (phone photos are often 3–5 MB). Profiles already used the variants.
- Logos are cleaned at upload with sharp (`MediaService.logo`): trim the empty border, enlarge to 512 px with Lanczos,
  sharpen lightly, save as high-quality WebP (transparency kept). Old logos: `pnpm --filter @edu/api clean-logos`
  (prod: `node scripts/clean-logos.cjs` in the api container; `--dry-run` to preview).
- AI upscaling (owner asked, 2026-12-14): small logos (under 512 px after trimming) are sent to Real-ESRGAN on Replicate in a background media job (`logo-ai`), then cleaned to 512 px WebP and swapped in only if the logo was not changed meanwhile. Off until `REPLICATE_API_TOKEN` is set; model in `LOGO_AI_MODEL`. Logos are flattened on white first (they are shown on white). Failure keeps the sharp-only logo. (Replaced by Gemini on 2026-12-16, see below.)
- Videos are YouTube/Vimeo links in a lazy iframe, so the site hosts no video files to compress.
- Dashboards: TanStack Table pinned to v8 (v9 renamed the whole API; shadcn's data table is written for v8).

## 2026-12-15 — Saved is a panel, not a page

- The heart in the header opens a panel from the right (`SavedDrawer`); on phones it opens from "Saved" in the menu. The page /dashboard/shortlist and its dashboard menu item are gone; the old address redirects to `/#saved`, which opens the panel on the home page. The "Saved" number on the parent overview links there too.
- `lib/saved-store.ts` holds the saved ids for all Save buttons and the panel, so removing an item in the panel also clears the heart on the page. API routes keep the name `shortlist`.

## 2026-12-15 — Geist replaces Inter

- The whole site uses Geist Sans (npm package `geist`, variable font, hosted by us, so the build no longer downloads from Google Fonts). The root layout sets `--font-geist-sans`; `globals.css` points the body, display and heading stacks at it. Emails keep their own font list.

## 2026-12-15 — Compare redesigned as cards

- Compare shows one card per item (photo, price with a bar and the gap to the lowest, facts, ticked facilities) instead of a table. On laptops (from 1024px) the cards share their rows with CSS subgrid and the photo gives up height first, so three schools fit a 1366×650 window without scrolling. Below that the same cards are a swipe carousel with name tabs.
- "Lowest" and "Top rated" are marked only when one item wins alone. The "Only differences" switch hides rows where all items are the same. The old "Highlight" button is gone.
- Compare details (same day): fees are drawn as a range on one scale for all cards; ties are tagged "Joint lowest". White facts differ between the items, plain ones are the same, green is the best (fastest replies) or a facility only one of them has. Facilities show "7 of 13" with a meter and their own icons; pointing at a fact or facility lights it up in every card.
- The home tiles keep their strong colours; the section behind them is off-white (#f8f7f3), the same as the profile pages (was light green; owner). "Top schools" below it has the same off-white.

## 2026-12-15 · Compare, Key features and the top bands restyled (owner)

- Compare cards (replaces the colours and meter described above): white cards without boxes inside, a large fee, plain label + value facts. Facts all the items share are grey; differences are dark and semi-bold; green marks the best. Facilities are a tick or a dash, with a solid tick when only one item has it.
- Key features on profiles: plain one-colour lists in named groups (Learning, Sport and activities, Living and care, Also here) from 6 features up; a shorter list has no groups. Groups are picked from words in the name (`listing-layout.tsx`).
- `bg-hero` is a grainy gradient, deep blue-green to leaf green. Home lists the top 10 of each category (was 5).

## 2026-12-15 · Dashboard redesign and a simpler home page (owner)

- **Your week** (dashboard home): three goals (answer every parent, reply within 2 days, complete the profile) as rings, a weekly reply streak, this week against last week, and milestones. All numbers come from real enquiries, views and reviews (`apps/api/src/manage/momentum.ts`, returned as `week` by the overview endpoint). Nothing is stored, so there is no new table.
- **Plans & payments**: days left in the term, one card per plan (each lists only what it adds), and one comparison table from `SCHOOL_PLAN_FEATURES`.
- **Leads**: the four steps (New, Replied, Visit booked, Admitted) are the filters. Each card shows how long the parent has waited and one button for the next step.
- **Photos**: a photo wall with a large cover. Tap a photo to change its caption, facility, place or cover; drag works with a mouse. Video and flier share one Premium card while locked.
- **Home**: the crowded blocks (carousels, chat card) were replaced by four plain tiles and one animated 2027 panel. It counts down to New Year from the real date and makes no offers. The panel is for this season: remove or change `components/home/promo-2027.tsx` after the first-term intake. The block is at most 1200px wide, narrower than the page.
- All animations stop when the device asks for reduced motion.
- Charts are hidden from the keyboard order (`accessibilityLayer={false}`): the same numbers are in the day-by-day table.
- **Dashboard home, lower half** (same day): number tiles with a trend line, one Activity chart (page views, leads or saved, for 7 / 14 / 30 days, each with its own scale), where the leads stand, and the last 30 days as a calendar instead of a five-page table. Leads per day are counted from the messages, not from `DailyStat`, so the numbers always agree with the list of leads.
- **Price cards** (owner's reference, same day): `components/plans/price-card.tsx` is used on "For schools" and in the dashboard: white cards with a large price, the button above a ticked list, and one highlighted plan with a thick green edge. "For schools" highlights Standard; the dashboard highlights the next plan up.
- **Apply online** (same day): the long form became three short steps (child, class, check and send) with a white header. Each step is checked with `schoolApplicationSchema`, the same rules as the API. What was typed stays in this browser tab (`sessionStorage`) until it is sent, and the log-in link returns to the open form (`#apply`). Decisions reach parents by email only, so the "sent" screen promises an email only when the account has one. Test: `apps/web/e2e/apply.spec.ts`.

## 2026-12-16 · Dashboard in the look of the hosting.com customer area (owner)

- **Structure**: a top bar over the full width (logo, section, Upgrade, search, help, notifications, theme, account), a light sidebar with one main button, menu groups that open in place, a plan card at the bottom (closing it hides it for 7 days) and a round handle to collapse it. Home pages start on a deep green welcome band with the number bar over its edge.
- **Font**: the reference uses Aeonik, a paid font (CoType), so its files are not used. Host Grotesk (SIL Open Font License, file and licence in `apps/web/src/app/fonts`) is the closest free match. To switch to Aeonik after buying a web licence: replace the file in `app/layout.tsx`. The public site uses it too (same day, owner) for all text except headings and the logo, which stay Geist.
- **Colours** stay ours: forest green and orange, not the mint and lime of the reference.
- `dashboard.css` is loaded by the dashboard layout only. It sets the type on the body while a dashboard is open, because menus and pop-ups open outside the shell.
- **Width** (same day): content is at most 1500px wide on screen and starts next to the sidebar (1280px was too narrow).
- **"Your week"** (same day): on the hero green (`bg-hero`) with two slow lights and small gold specks (`WeekSky`, `.week-sky`); they stand still with reduced motion. Replaces the white card with the green to gold edge.
- Replaces the black sidebar with the white page panel (2026-12-14) and the pastel number cards (2026-12-15).

## 2026-12-16 · Gemini makes photos and small logos clearer (owner; replaces Replicate; replaced 2026-12-17, see the end)

- `apps/api/src/media/image-ai.ts` calls the Gemini Interactions API with the "upscale" task (model `gemini-nano-banana-3`, the only one with it), to 2K. The task takes no prompt and keeps the composition and the shape. Off until `GEMINI_API_KEY` is set.
- Every logo (owner, 2026-12-17; before, only under 512 px) and every listing photo of 320 px or more go to it, in a background job. The plain version shows at once (owner, same day: "all uploaded images"; before, only photos under 1200 px). About $0.05 per photo, also when the result is not used.
- A blurry photo cannot be told from a sharp one by measuring it alone. So a large photo is sent at 1200 px, and the result is used only when it shows over 5% more edges than the upload (`moreDetail`). Sharp photos stay as they are. Very heavy noise can still hide that a result is better.
- Without a key photos also get a little sharper: light sharpening of edges and WebP quality 82 (70 for the smallest size).
- Not included: staff photos, because AI can change a face. `store: false` is sent and EXIF is removed first.
- The result is compared with the upload (shape and a 32x32 grey copy) and dropped if it differs too much. This does not catch small changes in faces or writing, so the plain sizes are kept (`plainSm/Md/Lg` in `Photo.variants`) and the school can tap "Use my own photo".
- Busy or server errors are tried again by the queue (3 times); refusals are not.
- **Open**: the Gemini API terms do not allow use in a site "directed towards or likely to be accessed by" people under 18. The owner must settle this before the key is set in production.
- With `QUEUE_MODE=inline` (Vercel) the AI step runs inside the upload request and can time out; leave the key empty there.

## 2026-12-16 · Login and sign-up in the look of the hosting.com login (owner)

- All pages in `app/(auth)`: a white form side (`.auth-side`; it was green-black for a few hours) with a large extra-bold title (900) over a form at most 480px wide (owner, same day: it was light and 700px) and one full-width orange-to-gold button, and a green side (`auth-showcase.tsx`, desktop only) with a photo and two small cards. Replaces the white form and the "Find Schools And Compare Fees" poster.
- **Fields** (owner, same day: "advanced forms", bolder borders): 2px black borders, an icon in front (`FieldBox`), a green tick when a phone number or email is complete, a word when Caps Lock is on, and white instead of light blue when the browser fills them in. Only on these pages.
- The cards say what the site does and hold no invented numbers. The photo (`public/images/auth-pupils.webp`) is one of the Unsplash demo photos; change it for an own photo when there is one, about 1070 x 1000 px.
- Log in with Google, an SMS code or email sits in one row under "Or"; only what is switched on is shown.

## 2026-12-16 · Sign-up is an onboarding, not a form (owner)

- `components/auth/onboarding.tsx`: one short question per screen. Parents: what they look for (opens that list at the end). Schools: name and district, levels and curriculum, day/boarding and gender. Institutions: name and district, type. Then the person, then the password. Links with `?type=` skip the first screen; with `?next=` parents skip "What are you looking for?".
- Schools and institutions leave with a saved **draft** listing (the existing `POST /manage/:kind`, no API change). With SMS on it is saved after the code (`createKeptListing`). If saving fails, the dashboard asks for the details as before.
- The contact person's phone number is not copied to the public page. They add a public number in the dashboard, which is needed before submitting anyway.
- On computers their page is drawn on the green side while they answer (`LivePage`, a portal into `#auth-live`).
- Answers stay in `sessionStorage`; the password is never stored. Google sign-ups still finish on the short form at /register/google.

## 2026-12-16 · The site is called SchoolsPortal UG (owner; was Education Listing)

- The web app takes the name from `apps/web/src/lib/brand.ts`, emails from `renderEmail`. `NEXT_PUBLIC_BRAND_NAME` (web build), `BRAND_NAME` and `EMAIL_FROM` (API) win when they are set, so a server that still holds the old name there must be changed too.
- "SchoolsPortal" is one word; in the logo the colour splits it. The installed app is called "SchoolsPortal". (It was "Schools Port UG" for a few minutes the same day.)
- The domain, database and Docker names did not change.

## 2026-12-16 · Profile photos: an automatic carousel that keeps its grid (owner)

- One large photo and two stacked beside it, as before; every 4.5 seconds each photo moves one place on (`photo-hero.tsx`, `.photo-tile` in globals.css). Arrows everywhere, swipe on phones, where one photo shows at a time.
- It waits while someone points at it, uses the keyboard on it, has a photo open, or has scrolled past it. It has a pause button, and starts paused with reduced motion: moving content without a way to stop it fails WCAG 2.2.2.
- Plain CSS transitions on position and size, not `transform`, so photos are cropped anew while they grow and never look stretched.

## 2026-12-17 · Larger logos in the lists (owner: "show clear and well")

- Result rows: 96px on desktop (was 72) and 76px on phones (was 64); bursaries 76 and 64px (was 44 and 40). The stored logos are 512px, so size was the limit: small lettering needs the pixels. The browser hint `-webkit-optimize-contrast` made no visible difference in a test.
- On narrow phones the line under the name wraps (the rating was cut off) and "/ term" sits under the price.

## 2026-12-17 · Image AI: every logo, a test command, and old pictures (owner)

- It "did not work" because `GEMINI_API_KEY` was not set, and nothing said so. Also, Gemini wraps errors in a list, which the code did not read, so a wrong key was logged as "no details". Now the API and worker log at start whether it is on, a wrong key or missing billing is logged as an error with Gemini's own words, and spaces or quotes around the key are removed.
- `scripts/image-ai.cjs` (`pnpm --filter @edu/api image-ai`): tests the key with one demo photo; `--old [--dry-run]` queues the photos and logos from before the key was set.
- A large logo changes only when the AI version shows more detail. The plain logo stays in storage (`-clean.webp` next to `-ai.webp`, no new column) and the school can tap "Use my own logo", because AI can get small lettering wrong.

## 2026-12-17 · Larger tiles and 2027 panel on the home page (owner)

- The four tiles and the 2027 panel are 1480px wide at most (was 1200), with taller tiles and larger text, numbers and bus.

## 2026-12-17 · Image AI is free and runs on our own server (owner: "i want free"; replaces Gemini)

- Gemini has no free tier for pictures. Now: Real-ESRGAN `realesr-general-x4v3` (denoise 0.5), BSD-3-Clause, as a 4.9 MB ONNX file in `apps/api/ai`, run on the processor with `onnxruntime-node` (MIT). No key, no cost, and no picture leaves the server. This also settles the open point on Google's terms and users under 18.
- It sharpens and removes noise; it does not invent what is not there. Unreadable words stay unreadable, and small lettering in a logo can get worse: the school's own picture stays saved and "Use my own photo / logo" stays.
- Each picture gets its own process (`ai/upscale.cjs`, two threads, low priority): a crash or lack of memory does not stop SMS, email and the other jobs. Own queue `image-ai`, one at a time.
- Pictures go in at 640 px at most and come out at up to 2560 px. More input takes longer and brought no more detail in a test.
- The model sharpens every edge a little, so a photo over 640 px changes only when the result shows over 32% more edges (`moreDetail`, was 5%). Test on 9 demo photos: all sharp ones stayed; of 27 blurred or enlarged copies 23 were improved.
- Only with `QUEUE_MODE=redis`: on Vercel it is off. Whether the size of onnxruntime fits Vercel's limit was not tested.
- The Docker build skips the graphics card files of onnxruntime (`ONNXRUNTIME_NODE_INSTALL=skip`) and removes its Windows and Mac files.

## 2026-12-17 · Pass pop-up in two sides, SMS login first, no "Parent or student" in sign-up (owner)

- View without a pass opens a wide pop-up: what a pass opens on the green of the page tops (`bg-hero`), and one thing to do on the white side. Step 1: the phone number (then the SMS code, or a password while SMS is off). Step 2: the pass, then Pesapal in the same window. The passes and prices did not change; "Best value" goes to the lowest price per day.
- It shows only with `ACCESS_PASS_REQUIRED=true`. The compose default stays `false`: with it on and Pesapal not live, nobody could open a profile.
- Login: with `SMS_ENABLED=true` the page starts with a code by SMS; email and password are the other ways. While SMS is off the SMS way is not shown, because no code could arrive.
- Sign-up lists schools, institutions and teachers only. `/register?next=<public page>` (saving, buying, reviewing, the footer button) goes straight to a parent / student sign-up of two screens. Google sign-ups that pick nothing are parents / students.
- **A few schools only** (owner, same day: "if not paid also show few"): `GET /search` gives a visitor without a pass the first 5 schools, institutions or programmes and `locked`, the number left; page 2 gives the same 5. The web shows "41 more schools · Unlock all 46" under them. The public `/search/top` list (home page) is also 5 then. Every other search shows its own first 5, and names still come up while typing. Google sees 5 per list too; the sitemap still holds every profile.

## 2026-12-17 · SMS only: email, WhatsApp and Google login are not used (owner)

- Their variables are gone from `docker-compose.coolify.yml`, because Coolify does not let anyone delete a variable that the file names. The code stays; adding the variables to that file again brings a service back.
- In production email counts as off without `SMTP_HOST`, and WhatsApp without a token. Nothing is queued for them, and school alerts that have an SMS text go by SMS. `/auth/providers` says `email`, so sign-up does not ask for an address and the password reset is by SMS only.
- Notices without an SMS text (listing approved, receipts, application decisions) are in-app only. The SMS list is a business rule and did not change.
- `/login` and `/register` are rendered on each visit (`force-dynamic`): as static pages they were built without the API and showed the wrong ways to log in for minutes after a deploy.
- **SMS turns itself on.** In the Coolify stack `SMS_ENABLED` is `true` and `SMS_PROVIDER` `egosms` by default, but SMS counts as off while `EGOSMS_USERNAME` or `EGOSMS_PASSWORD` is empty (`smsCanWork`). Otherwise people would wait for a code that never comes and nobody could log in. `node scripts/sms-test.cjs 07XXXXXXXX` sends one SMS and prints what EgoSMS answers.

## 2026-12-17 · Every payment pop-up looks the same (owner)

- Materials and plans use the two-sided look of the pass pop-up. The shared parts are in `components/payments/pay-parts.tsx`; `payment-modal.tsx` (materials, plans) and `pass-dialog.tsx` both use them.
- Step 1 shows what you pay for (plans: Standard and Premium, the pressed one ticked), step 2 is Pesapal. The order is now made at "Pay", not when the pop-up opens, so only looking leaves no unpaid order behind.
- A click outside does not close a payment pop-up; only the X and the Esc key do.
- The heart on a school, institution or programme opens the pass pop-up like "View", and saves the item after paying. With the pass switched off it asks to log in, as before. Materials need no pass, so their heart only asks to log in. Removing a saved item is always possible.

## 2026-12-17 · Larger text on the whole site; the API waits for the database (owner / incident)

- All text is about 1.5px bigger (headings over 25px: 2px): the `--text-*` scale and every fixed `text-[..px]`, dashboards included. The tiny drawings on For schools keep their size. On phones the logo and the home title stay as they were, so they fit.
- A deploy failed because the api container stopped right after its first start and came back by itself. The cause was not seen in a log; the likely one is the database being out of reach at that moment. `PrismaService` now tries 10 times, 2 seconds apart, before giving up.

## 2026-12-17 · EgoSMS address: www.egosms.co

- EgoSMS has two systems with the same request format and separate accounts. The owner's account is on `https://www.egosms.co/api/v1/json/`; `comms.egosms.co` (our default until now) answered "Wrong Username or Password." for the same login. Tested with a real SMS on 2026-12-17. `EGOSMS_URL` switches it.

## 2026-12-18 · Security, speed and ease-of-use pass (three audits)

- **Rate limits per visitor.** Behind Cloudflare → Coolify proxy → gateway, `req.ip` was a proxy, and the web
  server's own calls all came from one container, so the whole site shared one bucket (60 searches a minute
  site-wide → errors for everyone). `ClientIpThrottlerGuard` keys on `cf-connecting-ip`; the web server's calls send
  `x-internal-key` (= `REVALIDATE_SECRET`, already shared) and `x-client-ip`. Someone who reaches the server without
  Cloudflare can still fake `cf-connecting-ip`; the SMS daily cap below is the hard limit for what costs money.
- **SMS:** at most `SMS_DAILY_CAP` codes (default 1,500) a day for the whole site; per phone 5 codes in 15 minutes
  over all purposes (was 3 per purpose) and 15 wrong codes a day over all its codes. The pass pop-up makes the
  parent account only after the code is right (was: at step 1, for any number typed).
- **Logins:** the password lock-out no longer blocks SMS-code logins (anyone could keep a school locked out by typing
  wrong passwords). A refresh token used again within 30 s of its rotation (two tabs, prefetches) is refused without
  revoking the whole login family; later re-use still revokes it.
- **Speed:** the API sets a readable `sp_in=1` marker with the login cookies; the web asks `/me` only when it is there
  (or on /dashboard), so first visits skip `/me` + `/auth/refresh`. Users logged in before this change look logged out
  on public pages until they log in once more. Preconnect to the API; CORS pre-checks cached a day; `/auth/providers`
  cached 5 min; new uploads get `Cache-Control: immutable` (keys are never reused); `images.unoptimized` (next/image
  is not used; the open resizer is gone); the pass pop-up's code loads when it opens.
- **Ease of use:** pass price shown in the "Unlock all" box; District is the second filter on phones and the Filters
  button shows on phones; help under the SMS code field; "Try again" reloads server data; friendly 429 text.
- The API warns at start when production runs with test payments (`PESAPAL_ENV` not `live`).

## 2026-12-18 · Text back to the normal size

- Owner: "reduce the font sizes". The 2026-12-17 change (all text about 1.5px bigger, `f5268e1`) is undone for the
  website: type scale back to a 16px base, fixed sizes and list column widths as before. Kept from it: the material /
  listing title over the full width on phones.

## 2026-12-18 · Home page: locked clicks open the full list; sections fade in

- Owner: on the home page "Top … parents love" list, a visitor without a pass who clicks a school or university is
  taken to that full list (`/schools?sort=rating`, `/institutions?view=institutions&sort=rating`) instead of the pass
  pop-up. Home page only (`LockedHrefProvider` in `result-link.tsx`); elsewhere the pop-up opens as before. Only when
  the pass is switched on (`ACCESS_PASS_REQUIRED=true`).
- Owner: home page sections fade and rise in on scroll (`SectionReveal`, CSS only, off with reduce motion). The
  calmer no-animation rule of 2026-12-12 still holds for the rest of the site.

## 2026-12-18 · Place search (OpenStreetMap) and "Near me" in the District box

- Owner: typing "Mengo" must not search all of Kampala. The District box now also lists places from
  OpenStreetMap's free Nominatim service (Uganda only, `GET /search/places`), and "Near me" (phone location, 5 km,
  nearest first). A place goes into `?where=`; the API looks it up (`PlacesService`) and matches listings within the
  place's radius (half its size on the map, 2–15 km; Mengo ≈ 3 km) or with the name in their address. Nominatim's
  rules: one request a second (queued), a User-Agent naming the site, answers cached a week in memory. If it is down,
  search falls back to the address text, as before. `GEOCODER=off` switches it off. Picking a district clears the
  place / Near me; other boxes keep it.
- Owner, same day: the **View** button opens the pass pop-up (also on the home list); the name and logo there still
  open the full list (`ResultLink popup`).

## 2026-12-18 · Super admin adds schools (form, PDF / Excel upload); easier admin; faster codes and payments

- Owner: the super admin can add schools. They go live at once (VERIFIED, no owner: an admin adding a school _is_
  the check; a school can claim it later with Admin → assign owner). `POST /admin/schools` (form, optional day /
  boarding fee) and `POST /admin/schools/upload/preview` + `/admin/schools/upload` (a PDF with a table, or .xlsx).
  The file is read on the server (`admin/school-import.ts`; PDFs with `pdf2json`: words are grouped into lines by
  height and into columns by the header's left edges; a line with nothing under District joins the row above). The
  preview writes nothing; "Add" sends the same file again and the server reads it again, so no row from the browser
  is trusted. The same name in the same district is never added twice. Scanned PDFs have no text: Excel instead.
  The CLI import (`pnpm db:import`, PENDING) stays for big data moves.
- Owner: easier admin: big shortcut buttons on Overview, plain words (Parent / student, Blocked, Review queue,
  help lines), a shorter menu with Lists, Payouts, Reports, Search analytics and Audit log under "More", and Users as
  cards that read well on a phone.
- Owner: "SMS take longer to come": sign-in codes are sent from the API at once, not through the worker queue (the
  worker also runs the image AI and could be busy). A failed instant send is queued for retry.
- Owner: "make the payments very fast": the Pesapal token is kept ready (refreshed every 3.5 min, one request shared
  by parallel payments), so checkout skips the log-in call; the pass pop-up and return page check every 1.5 s for the
  first minute. Pesapal's own pages and the Mobile Money prompt set the rest of the time.
- Owner: phones lose the Filters button on search pages (wider name box), and the name box floats at the top of the
  screen once scrolled past.

## 2026-12-18 · Only the platform sells e-learning

- Owner: the super admin is the only one who sells e-learning. All super admins work on one shared seller profile
  (the oldest super admin's, made on first use; buyers see "SchoolsPortal UG" on every material). `/provider/*` is
  super admin only; their uploads, edits and new files go live at once (they are the checker). The payout request
  route is gone, seller sign-up is removed (`SELF_REGISTER_ROLES`), and the "Start selling" links on the public pages
  are gone.
- Money: a sale's whole price is the platform's (`splitEarning(price, 100, fee, 'PLATFORM')`, net 0); the Earning
  row stays as the sale record. The E-learning overview shows money in (price − payment fee) across all materials.
- Materials from former sellers stay on sale, unchanged in the database (no data moved, so this can be undone);
  they are shown as sold by SchoolsPortal UG and the super admin can edit them. Old balances and the admin Payouts page
  stay for history.

## 2026-12-19 · Text 1px bigger on the whole site

- Owner: "increase the fonts of the site". All text is 1px bigger, dashboards included: the `--text-*` scale and every
  fixed `text-[..px]`. This is a middle step: +1.5px (2026-12-17) was too big and was undone on 2026-12-18. The small
  drawings on For schools, the logo, and the home title and tiles on narrow phones keep their size, so they fit.

## 2026-12-19 · For schools: a very simple page

- Owner: "redesign this page to something very simple". `/for-schools` now has three parts: one message with one main
  button, three steps, and the price cards. This replaces the landing page of 2026-12-09; its drawings
  (`components/for-schools/art.tsx`) are deleted. Teachers are no longer invited, as only the platform sells e-learning.

## 2026-12-19 · Website words and contacts are edited by the super admin

- Owner: "put all dynamic data in the super admin section: footer contacts, hero section home". New page Dashboard →
  Website: contacts (email, phone, WhatsApp, address, social links), the footer line, the home title and text, and the
  strip above the menu (on / off and its words).
- One `Setting` row, `siteContent`, checked by `siteContentSchema` in `packages/shared`; no migration. Missing values
  use `SITE_CONTENT_DEFAULTS`. `GET /site-content` is public; `GET/PUT /admin/site-content` is super admin only and goes
  to the audit log. A save refreshes the pages at once (tag `site`); without that call they refresh within 5 minutes.
- Social links must be https and on the right site. `NEXT_PUBLIC_SOCIAL_*` still work when a box is empty.

## 2026-12-19 · For schools: 2027 animations

- Owner: "add animations to improve sales, like effects 2027, lotties". The page has the home page's 2027 pieces
  (fireworks, gold year, school bus, real countdown; now shared in `components/home/new-year.tsx`), a small moving
  drawing on each step, light passing over the main button, and sections that rise in. This is an exception to the
  calmer no-animation rule of 2026-12-12, like the home page.
- Drawn in SVG and CSS, not Lottie files: the same look with no player or animation files to download on mobile data.
  Everything stands still with "reduce motion".

## 2026-12-19 · Tighter spacing on the whole site

- Owner: "reduce spacing and padding on all site". Every padding, margin and gap from 16px up went one step down (16 → 12,
  20 → 16, 24 → 20, 32 → 24, 48 → 32, 64 → 40), dashboards included. Buttons and fields keep their height (44px touch
  targets). The room kept free for the 2027 school bus and the dashboard welcome band did not change.
- Names in the search lists: schools and institutions 15px; e-learning materials and bursaries 14px.

## 2026-12-19 · Location box with Google Maps, and a number on the heart

- Owner: "instead of district just say location, also add Google Maps, because a district is very big". The District box
  on the school and university search is now **Location**: type a town, area or road, or pick a district.
- Suggestions come from the Google Places API (New) through our API (`GET /search/places`), so the key stays on the
  server. It is on as soon as `GOOGLE_MAPS_API_KEY` is filled in (docs/GOOGLE_MAPS.md). Without a key, or when Google
  fails, OpenStreetMap answers as before. `GEOCODER=off` switches both off.
- A picked place carries its own point (`where` + `lat`, `lng`, `radiusKm` in the address), so "Kampala Road" no longer
  turns into the whole district of Kampala. Old links with only `where=` still work.
- Google's answers are not cached (its terms), and the box names its source ("Google Maps" / "© OpenStreetMap").
- The map on the profile pages stays Leaflet + OpenStreetMap.
- Owner: the heart in the header shows how many items are saved; on phones the number is in the menu, next to Saved.

## 2026-12-19 · The super admin's own dashboard, and course pages like school pages

- Owner (with a picture of the "Promage" dashboard): only the super admin's dashboard gets this look. Black menu over the
  full height, beige page, soft cards, round buttons, fields and filters. Moderators, schools and institutions keep theirs.
- One style file, `apps/web/src/app/dashboard-super.css`, under the class `.dash-super`, so every admin page follows
  without its own version. The server reads the role from the login cookie for the first paint only; the API still
  checks every request.
- The new Overview uses real numbers from `GET /admin/dashboard?days=7|30|90` (SUPER_ADMIN only): payments and leads next
  to the period before, newest listings, share of listings live, the review queue, leads by district.
- The e-learning pages are in the same menu now, so the super admin no longer switches sections.
- Course pages (`/programmes/…`) have the layout of the school and university pages. The photos, logo and contacts are
  the university's own; the API now sends them with the course.

## 2026-12-19 · Security test and fixes

- Owner asked for someone to try to hack the site. Each hole below worked before and has a test now
  (`apps/api/test/attacks.e2e-spec.ts`, `src/media/preview.spec.ts`, `src/common/cloudflare.spec.ts`).
- `cf-connecting-ip` counts only when the connection comes from one of Cloudflare's own addresses. Anyone could type it
  and so skip every rate limit. No setting to change when Cloudflare is put in front later.
- Password and SMS-code tries are counted before the check, in one database step. A device the person used before is not
  locked out, so strangers cannot keep a school out by typing wrong passwords.
- Without SMS, a number that a school added to its team cannot be signed up by anyone. The school gets a one-time link
  (7 days) to pass on instead.
- PDF previews are copied without links: these took hidden pages of the paid file along. At most a third of the pages,
  never more than 3, and none for a one-page file. Old previews are made again when the worker starts.
- Upload links are signed for one file type and size. Text typed by users is escaped in emails. Suspended people cannot
  return with a sign-up code. A new password logs out the other devices.
- Still the owner's to do: `PESAPAL_ENV=live` before selling, and no demo data on the real site (its school logins use a
  published password).

## 2026-12-19 · Found on Google and shared on WhatsApp

- Owner wants about 5,000 views a month. What the code can do is here; what only the owner can do is in `docs/GROWTH.md`.
- Every page has a share picture (`public/images/share.jpg`); listings use their own photo (`shareCard` in
  `apps/web/src/lib/seo.ts`). School, university, course and material pages have a **Share** button: the phone's own
  list, else a WhatsApp message.
- The plain search pages have titles and texts in the words people search with (`LANDING` in
  `category-search-page.tsx`) and a canonical address. Codes that Facebook or a campaign add to a link (`fbclid`,
  `utm_…`) no longer make a page `noindex`.
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` (build value, like the GA id) proves to Google Search Console that the site is ours.
- With the parent pass on, profiles stay `noindex`, so Google brings visitors only to the lists and the materials.
- Faster lists: the result rows are sent once (as data for a client component, before: as markup and again as data),
  and list photos are the 400px size.
- The loading shape no longer pulls the page under the header (`flow-root` on `<main>`): school, university and course
  pages jumped 64px when they arrived. The animation library is gone from the public pages (CSS instead), and phones
  get the 800px cover photo.

## 2026-12-19 · What six test visitors ran into

- An agent acted as six Ugandan parents and students on the demo site (not research with real people). What stopped them
  most was the search.
- `apps/api/src/search/understand.ts` reads the words people type: classes ("S1", "senior one", "baby class"), day or
  boarding, girls or boys, districts and about 70 suburbs (`areas.ts`, points from OpenStreetMap), "under 800,000",
  "cheap", "best", and for materials the subject ("maths"), class and kind. The page says what it read ("Showing:
  O-Level · in Mukono"). A listing with exactly those words in its name is always found too.
- Only when nothing is found does it try again with the spelling repaired ("secondry", "boding") and, for materials,
  with the whole level instead of one class.
- "Best" sorts by reviews and "cheap" by fees; as with any chosen order, no Featured listings are pinned then.
- No result: plain words and a link that does lead somewhere (same search in other places, further away, or the courses or
  papers that match). "Did you mean" is only offered when it finds something.
- The header search asks `GET /search/matches` how many schools, courses and materials match, and opens the likely one.
- College cards show the lowest fee of the courses that match the search, not of all courses.
- Phones: a fees dropdown in the search bar, the fees table fits 360px, and Buy stays at the bottom of the screen.
- Save and Buy without an account open the short sign-up (with a link to log in) instead of the login page; the item is
  saved by itself afterwards.
- Left for the owner to decide: a help phone number, and sending a message to a school without choosing a password.

## 2026-12-21 · Network hint in the payment pop-ups

- The payment pop-ups say which network to choose ("MTN number: choose MTN MoMo next"), read from the first
  digits of the account's phone (`mobileNetwork` in `packages/shared`): 076–079 MTN, 070 / 074 / 075 Airtel, no hint for
  others. It is only a hint: nothing about the network is sent to Pesapal, whose page has the real choice.
- The prefixes come from public lists, not from the UCC itself. Check them again if numbers can move between networks.
- The pass rows have fewer words (owner, 2026-12-21): "Day · 24 hours" and the price, in bold; no price per day.

## 2026-12-21 · The super admin's home page, richer and off-white

- Off-white page, white cards. `GET /admin/dashboard` also gives `series`: payments, leads, new users and new listings per
  Kampala day. The first day counts only from the hour the period starts, so the days add up to the totals above them.
- `SuperTabs` (`components/dashboard/super-tabs.tsx`) is the one tab design of this dashboard: home page and review queue.
  Moderators keep the plain tabs.

## 2026-12-21 · Scrollbars and search bar text

- One scrollbar for the whole site in `globals.css` (`::-webkit-scrollbar`), only with a mouse. `scrollbar-width: thin`
  is not used any more: Chrome then ignores our style and draws its own grey bar with arrows.
- The search bar's text is normal weight and 18px (before: 16px extra-bold).

## 2026-12-21 · Excel template for "Upload schools"

- `GET /admin/schools/upload/template` (`apps/api/src/admin/school-template.ts`): sheets Schools (headings only, lists to
  choose from), Example, Help and Lists. The upload reads only "Schools", so the made-up examples never go live.
- A test checks that every heading and every choice is one the upload understands: change both files together.

## 2026-12-21 · International schools

- `/schools/international` is a section page like Primary: schools with the curriculum Cambridge or IB (no new field in
  the database). Tile on the home page, link in the menu and footer.
- The Excel template has a Curriculum column, so uploaded schools can be international too; empty means UNEB.

## 2026-12-21 · Congratulations after a payment

- "Continue" after a confirmed payment (pass, material, plan) calls `celebrate(text)` (`apps/web/src/lib/celebrate.ts`);
  `Celebration` in the root layout shows the card and confetti for 6 seconds over the next page. CSS only, no library;
  no confetti with reduced motion.

## 2026-12-21 · Green dashboard menu

- The menu of all dashboards (computer and phone) is deep green #0f3f22 with white text; the open page is a white pill.
  Styles in `dashboard.css`. The super admin keeps the black menu.

## 2026-12-21 · Inter on the search pages and in the footer

- `apps/web/src/lib/inter.ts`: `INTER_TEXT` (text only, headings and names stay Geist) and `INTER_ALL` (footer). One 48 KB
  file on our own server, not preloaded.

## 2026-12-22 · The owner's logo picture

- Source: `apps/web/assets-src/logo-original.jpg` (1536×1024, light grey background). `scripts/make-logo.cjs` clears the
  background from the edges (white inside the artwork stays) and writes two see-through PNGs: `logo-mark.png` (emblem)
  and `logo-full.png` (emblem, name, slogan). `make-icons.cjs` now builds the app icons and favicon from the emblem on white.
- The dark green name of the picture does not show on green, so headers, footer and dashboards keep the text name and add
  the emblem (on a white tile on green surfaces); the full picture is used only on the white login / sign-up side.
- Later the same day (owner): the text name uses the picture's own colours everywhere (dark green / lime / gold;
  "SCHOOLS" turns white on green surfaces). The favicon is the round magnifier with the school, cut from the picture,
  because the whole emblem is unreadable at 16–32 px; `make-icons.cjs` writes `src/app/favicon.ico` (16/32/48 px) and
  `src/app/icon.png` (64 px).
- Final (owner, same day): the logo must look exactly like the picture. `<Logo>` now always shows the whole picture
  (`logo-full.png`); the typed name and its colours are gone. On green surfaces the picture sits on a white card. Only the
  folded super-admin menu (40 px wide) shows the emblem alone.
- Favicon fix: `metadata.icons` in the root layout set only the Apple icon, which turns off Next's own icon files, so
  browsers showed no tab icon. All icons are now plain files in `public/` (favicon.ico, icons/favicon-32/96.png) and listed
  in `metadata.icons` with `?v=2`, so browsers and Cloudflare fetch them again after a change.
- Header logo (owner, after trying bigger): bar 56 / 64 / 76 px (phone / 640+ / 1024+), logo 48 / 56 / 64 px tall; `--header-h` follows. Login / sign-up logo 64 / 72 px; footer 56 px; dashboards: top bar 36 / 44 px, menus 44 px.
- Footer (owner): an all-white logo with no card, `public/images/logo-full-white.png`, made by `make-logo.cjs` (colour
  turns white, the picture's own white parts turn see-through).
- Sign-up "Location" box (owner, 2026-12-26; before: a "District" dropdown fed by `/lists`, which some users saw fail
  to load): `components/auth/place-field.tsx`. The districts come from `@edu/shared` (built into the page, so they
  always show); places on the map come from `/search/places` (Google Maps when `GOOGLE_MAPS_API_KEY` is set, else
  OpenStreetMap). The district is read from the picked place's name and area; if it cannot be, a district list asks.
  The place text and map point are saved on the draft listing as `address` / `lat` / `lng`.
- Header links (owner, 2026-12-28): "E-Learning" left the top bar (still in the menu, home page and footer);
  "Institutions" (`/institutions`, all) took its place and "Universities" now opens `/universities`. "List your school"
  reads "List my school" everywhere on the site.
- Search bar (owner, 2026-12-28): from md up the dropdowns, Filters, Clear and Search are one joined bar; each dropdown is
  a segment with an icon and its label above the choice. Schools order: Level, Location, Religion, Fees, Type, Gender.
  Curriculum left the bar and is in Filters (phones have no Filters button, so not there). Phones keep the sideways row
  of pills, without the green Search button.
- Design check of the public pages (owner, 2026-12-28). Result cards on phones keep the place and rating on one line and
  show "Featured" on the photo; profile names use the full width with Save / Compare / Share above them; Bursaries has
  the joined search bar; headings on For schools and How it works match the home page (900, #111111).
- Spacing (owner, 2026-12-28): one scale in globals.css for the public pages: `section-y` / `section-t` / `section-b` (32px
  phones, 48px from md), `list-y` (list pages), `page-end` (own background down to the footer). The home hero is lower than before (80px above and below on computers).
- Dashboards (owner, 2026-12-28, after a taxi-dashboard picture; before: Promage): a black frame with the menu, one white
  panel with 34px corners, and an active menu item that runs into the panel. Same for every role; the super admin keeps a
  rust accent. Greeting, new-message count and log-out in the top bar; pastel number cards whose colours take turns
  (`KpiGrid` / `.kpi-grid`); tables with a rounded head; numbered pages in `DataTable`. Home pages: numbers and chart on the
  left, a list on the right. Public site: gold, silver and bronze for the top 3 on the home page (rank by reviews).
- One font (owner, 2026-12-28): Inter everywhere, headings 800. Geist, Archivo and Host Grotesk are no longer loaded (they
  were sent to every visitor without being used). Public texts cut to short, direct lines; more room in the search pages.
- Dashboards, simpler (owner, 2026-12-28): frame and menu in the green of the hero; the button in the menu is "Upgrade now"
  (hidden on the top plan) and the other upgrade cards are gone from the menu, the top bar and the home page. Home: numbers,
  chart, messages, this week. Before a listing is sent, home shows only the steps left, in one or two words each. The
  30-day calendar and the milestones moved to "Visitors & stats"; the audit list left the super admin home (it is under
  More). Page intros cut to one short line. Page headings are 900 everywhere.
- Paying before we verify (owner, 2026-12-28; before: only verified listings could buy a plan): the payment pop-up opens for
  every listing that is not suspended. The paid term waits (`Subscription` ACTIVE with no dates) and starts the day the admin
  verifies the listing (`payments/waiting-terms.ts`; the daily job is a safety net). One waiting plan at a time. A listing
  that is never verified must be refunded by hand.
- "Check your connection" at sign-up and login (2026-12-28): the live API allowed only the apex domain, so everybody on
  `www.` was blocked. `WEB_ORIGIN` now always allows an address with and without `www.` (`config/origins.ts`, CORS and CSRF).
  The web app retries a dropped read or password login once and says what is wrong (offline, or our server).
- Log in: two tabs (SMS code / Password), "Use email" and "Forgot it?" beside the fields. Sign-up: shorter words; a typed
  location that was not picked from the list is kept, and only the district is asked if it is not in the words.
- Dashboards: bold numbers and titles (800), names and buttons 700; message steps as coloured cards; `SectionJump` chips on
  the profile form; `Empty` can offer the next thing to do.
- **Security (2026-12-28):** a phone number with a confirmed account can no longer be registered again. Since 2026-12-26
  `POST /auth/register` replaced the password and role of any account but a super admin's, so a stranger could take over a
  school. Now it answers 409, and the sign-up page asks `POST /auth/phone-check` and offers "Continue with your account"
  (owner). That tells whether a number has an account: accepted, yes or no only, 10 tries a minute. A parent who logs in
  from the sign-up of a school becomes its owner with `POST /me/owner` and the page they described is saved.
- Messages: list or board (drag, or an arrow button), unread filter, order; with no messages, share the page.
- Uploads (2026-12-28): photos were refused with "Upload not found": the API checked the file through the public address
  (Cloudflare). It now uses `S3_INTERNAL_ENDPOINT` for its own requests; `S3_ENDPOINT` only signs links for browsers. Trouble
  with storage is logged and said, no longer reported as "not found". The storage CORS rules also cover `www.`.
- The dashboard menu shows the all-white logo without a card (owner, 2026-12-28).
- Dashboard home, richer (owner, 2026-12-28): number cards with a trend line and this week next to the one before; the chart
  has total, daily average and best day, and for 7 and 14 days the period before as a dashed line; messages show their step
  and a WhatsApp reply; message progress as one bar in parts (closed messages are left out); the next goal has a button.
- **School form from the owner's Access form (owner, 2026-12-28).** One list of fields in `packages/shared/src/school-fields.ts`,
  used by the dashboard, "Add a school", sign-up, the review page and the public page: School ID, name, type (14), category
  (6), faith, curriculum, district, ownership, country, bursaries (text), UNEB centre, centre number and ranking, subjects, combination type,
  combinations, vocational status and subjects, address, email, website, phones of the head teacher, bursar and director, and
  the class + term fees table. WhatsApp and the map pin stay (owner). Photos and videos stay.
  - Removed from the form and the public page: about, year founded, number of students, registration number, facilities. The
    columns and what was saved are kept. "School facilities" left the plan table.
  - Type, category and curriculum are translated to the old columns (levels, boarding, gender, curricula), so search works as
    before. New filters: type of school, ownership. The facilities filter is gone.
  - The phones of the bursar and the director are never sent by the public API.
  - School IDs of the site start at 20001, so they never clash with the Access numbers (last one 15370).
  - Lowest and highest fees (two columns of the Access table) are worked out from the class fees, not typed.
  - Districts use our own official list: the Access list has doubles and typing mistakes. The 7,614 Access schools are not
    imported (owner: only the form for now).
- **Universities, institutes and courses from the same Access file (owner, 2026-12-28).** `packages/shared/src/institute-fields.ts`:
  institute type (28), awarding category (3), ownership, country, awards, academic units, phones for inquiries (public),
  registrar, vice chancellor and dean (private); courses: category (16), award (6), class (4), duration (13), study programme
  (6), study format (3), key subjects, remarks. Stored as codes in text columns, checked by zod.
  - Institute type sets our group (university / college / technical); award sets the class; course category sets the field of
    study; duration sets the months. So search, filters and the old pages keep working. A course of weeks counts as 1 month.
  - Sign-up still asks one of three groups; the exact type is chosen in the dashboard.
  - About, year founded, students, accreditation and hostels stay for institutions: the owner removed them for schools only.
  - Not on the site: the Access lists of occupations (careers), a subject of their own; and its users and billing tables.
- Public words cut again, with the words of the Access form: type, category, faith, curriculum, fees (owner, 2026-12-28).
  Terms, privacy and refunds are left in full.

## 2026-12-28 · Schools free, universities and bursaries paid; the Access file; "Manage my school"

- **Free / paid** (owner): school pages, the whole list of schools and their Compare are open to all. Universities,
  colleges and courses need a pass (402), and their lists stop at `FREE_RESULTS`. Bursaries: without a pass the API
  leaves out who gives them, who can apply and how (`/bursaries` → `locked: true`, never cached); on a school page only
  "This school gives bursaries" shows. Without a pass a bursary search looks in the titles only, so it cannot be used
  to find out who gives one.
- **Access file** (`apps/api/src/admin/access-file.ts` reads, `access-import.service.ts` saves; Admin → Upload):
  - `mdb-reader` 2.x (plain JavaScript, no Access needed on the server). Only TblSchools, Schools, TblInstitutes,
    TblPrograms and TblInstitutes_Programs are opened; the tables with logins are never read. The file stays in memory.
  - A row is known by its number in the file: `School.schoolNo` = SchoolID (ours start at 20001),
    `Institution.instituteNo` = InstituteID. So the file can be uploaded again: new rows are added, corrected answers
    change, an empty cell never removes anything. A page with a team of its own is never changed by the file.
  - Schools that are only in the older sheet "Schools" (192 in the first file) come too, with the number they would have had.
  - District: the address wins over the district column, which has wrong matches ("Kagulu, Buyende" as Gulu). No district
    in either: left out and listed, to be fixed in Access.
  - Same name and district with no second phone number: one school typed twice, only the fuller row is used.
  - Fees of 0 mean "not known". The file has no day / boarding or boys / girls for nearly all schools:
    `School.categoryKnown = false`, so the site neither shows nor filters on a made-up answer. The same for a course's
    tuition and length (0 = not known, "Ask for tuition").
  - Ownership "PUBLIC" in capitals stands on every row of whole institute types, private ones too, so it is not used.
- **"Manage my school"** (`apps/api/src/auth/claim.service.ts`): `/me` returns `manage`, the listings with the person's
  number on them (public or private one; which one is not told). Because the head teacher's number is public, being
  logged in is not enough: an SMS code to the number is needed, typed in the last 30 minutes (sign-up, login:
  `OtpCode.provenAt`) or a new one; without SMS nothing is offered. The first person
  becomes the owner, the next ones join the team. One account manages one page.
- Photos on profiles: only 4:3 / 3:2 shapes (1, 2, 3 or 5 pictures) and an "All photos" button; no thin strip any more.
- The super admin can add an institution by form too (`POST /admin/institutions`).
- **Sign-up** asks the person first (name, number, password on one screen), then the code. If the number is on a school
  here: "Is this yours?", one tap, no questions about the school. Otherwise name and place, type (one tap goes on),
  category. The school is saved at the end, after the account, so nothing has to be kept in the browser over the code.
  Email is no longer asked. A parent who is logged in and taps "List my school" starts at the school.
- **Dashboards**: off-white page (#f8f6f0) with white cards; every home starts with four big buttons (`QuickTiles`),
  then the numbers, then what is new. Charts, goals and message progress moved to "My numbers"; for the super admin
  they are under "More numbers".
- Seen after the first day (owner): "Manage my school" on a public page shows only to that school's own people, never to
  other visitors; "Faith" reads **Religion** everywhere (codes and `FAITH_OPTIONS` keep their names); the Location box
  asks for a district, with the popular ones first, and forgives spellings ("Luwero", "Ssembabule").
- **Quicker to use on phones** (owner, 2026-12-28: "easy to understand, direct, fast"): the home page has the school
  name search under its title (it searches on the button or Enter, not while typing: the change of page would close the
  keyboard); the bar at the bottom of a school page also has "Apply" when the school takes online applications
  (link `#apply`, which `ApplyOnline` listens to); pages load the logo as a small WebP (26 KB, was a 71 KB PNG), made by
  `make-logo`.
- The "Start here" tiles left the home page (owner, 2026-12-28): the directory in the hero has the same links. The 2027 promo stays. **Back since 2026-12-29 (owner)**: above the 2027 promo, as fixed links that show also when the site has no listings.
- UNEB: the school form asks only for the centre number, no longer the name of the centre as well (owner, 2026-12-28). Saved names are kept; the public page shows a name only when there is no number.
- Subjects in the school form: three boxes, O-Level, A-Level (combination type and combinations) and Vocational, never mixed; the public page and the review say "O-Level subjects" too when the school teaches O-Level (owner, 2026-12-28).
- Fees form: one line per class with Day and Boarding side by side; the class is a drop-down with the classes of the levels taught (owner, 2026-12-28; before: one text box, "P1 Boarding"). Stored as before, one `SchoolFee` per class and kind. A day school sees no Boarding column. Older names such as "Senior 1 – Senior 2" stay until changed.
- Super admin → Schools (owner, 2026-12-28): a list of every school (search, district, status, what is missing) with an Edit button, and every page of the school's own dashboard under `/dashboard/admin/schools/<id>`. It draws the same components as the school's dashboard; `apps/web/src/lib/acting.ts` reads the id from the address and `api()` adds `?id=`, which the API accepts from the SUPER_ADMIN only for team, payments and inbox. The super admin's fees, documents and bursaries go live at once, and an older change waiting for the same part is closed. Writing to a parent in the school's name stays closed; the message stage can be changed.
- Public school page (owner, 2026-12-28): one "School details" block right after the name and fees (type, category, curriculum and religion joined it; "Levels" left, the type says it). Fees under the name: lowest to highest in one size, no "per term". The fees table has no "Lowest" marks any more.
- Every field of the owner's Access table `TblSchools` shows on the public school page, "Not given" when empty (owner, 2026-12-28; before: empty fields were left out). Not shown: phones of the bursar and director (private), UNEB for a nursery, A-Level for a school without secondary classes, subjects while the plan hides them.
- The line under the fees table (year, "as given by the school", "Day from UGX…") is gone (owner, 2026-12-28); screen readers still hear the year in the caption.
- The rating and reply time under the fees left the school page (owner, 2026-12-28); the reviews keep their own part lower down.
- Demo data removed from the live site (owner, 2026-12-28): `apps/api/scripts/remove-demo.cjs`, once, on the next deploy. It knows demo rows by the marks of the seed (two at a time), never by name alone; paid orders stay, so sold demo materials go offline and demo logins with payments are closed. `release.cjs` never runs the demo seed over a site that has listings, or after the removal (the seed wipes everything).
- **Delete a school** (owner, 2026-12-29): a bin button on each line of Dashboard → Schools, SUPER_ADMIN only (`DELETE /admin/schools/:id`), after one more question. The page, its files, messages, applications and reviews go for good; orders and payments stay, and the audit log keeps the name, number and who did it. The logins of its team stay, without a school. Not possible while a plan payment is still open (it closes by itself after 48 h). Uploading the Access file again adds the school again if it is still in the file.
- **The super admin fills in any school for free** (owner, 2026-12-29). No plan limits for the SUPER_ADMIN on subjects, UNEB results, WhatsApp, map, photos (20), video, flier, team and numbers. What they save and the plan would hide goes into `School.freeFeatures` (keys of `SchoolPlanFeatures`), and the public page shows it; taken away, it closes again. Online applications have a button of their own. Not a free Premium: no Featured place, and the school's team still needs the plan to edit those parts. Something the paid plan already shows stays with the plan. Schools from the Access file are not opened by the upload, only when the super admin saves them.
- Facilities are back (owner, 2026-12-29; removed 2026-12-28): a tick list in the school form for the SUPER_ADMIN only, and a part of the public page when any are ticked.
- **School, university and course pages** (owner, 2026-12-29): the name, place, fees and buttons come first, then the photos like a product gallery (`photo-hero.tsx`): one large picture to swipe or step through, small ones in a row under it, the contact card beside it. A picture that would lose more than 18% in its frame (posters, fliers) is shown whole on a blur of itself, using the size saved with the photo (`ratio` in the public API). A tap opens the full-screen viewer.
- **Reviews** (owner, 2026-12-29) come last, after the contact details (and the message form). None yet: one card with a button, no row of zeros. Otherwise the rating with bars and the two newest; all of them stay in the pop-up.
- **The bar at the bottom of a profile on phones and tablets** (owner, 2026-12-29) is one component for schools, universities and courses (`action-bar.tsx`): a floating card with the price and the buttons. Three buttons: the price hides on phones; narrow screens show WhatsApp as an icon.
- **Loading** (owner, 2026-12-29): placeholders shimmer everywhere (`.shimmer`; `.shimmer-band` over something with its own colour, such as a busy button), sign-up and login too. No more pulsing blocks.
- Sign-up, "None of these is yours?": one "Chat with us" button in place of our addresses (owner, 2026-12-29). It opens WhatsApp with a ready message; while Dashboard → Website has no WhatsApp number, it opens an email.
- **All information on one page** (owner, 2026-12-29): after adding a school or institution, and on Edit, the super admin sees every information part under each other (`components/admin/listing-all.tsx`, list `INFO_PARTS`), each with its own Save. Messages, applications, team, plan and numbers keep their tabs. Institutions have the same list and editor (`/dashboard/admin/institutions`).
- **Arts and Sciences** (owner, 2026-12-29): A-Level combinations have two boxes in the form and two lists on the page. `School.combinationsALevel` keeps all of them, `combinationsArts` the Arts ones; the rest are Sciences. The migration and the Access upload sort by the letters (`isArtsCombination`); a choice made by hand stays while the combinations are the same.
- **The super admin can do everything** (owner, 2026-12-29): also edit a suspended page, invite staff on any plan, remove an owner, put courses online at once, and answer a parent in a listing's inbox. The parent sees "SchoolsPortal UG" as the sender, never the school. Moderators cannot do these.
- **Sign-up starts with "Is your school already here?"** (owner, 2026-12-29). Yes: `GET /auth/claim/find` (public pages only, spelling mistakes allowed; words such as "primary school" do not count, so a school that is not here reads "not found") → `POST /auth/claim/numbers` → `/auth/claim/code` → `/auth/claim`. The numbers are those on the listing and those of its team. Some are private and nobody is logged in yet, so only the last three digits are sent, without whose number it is, plus a reference (HMAC) in place of the number. The right code logs the person in (a new number gets an account without a password; they log in by SMS code or set one with "Forgot password") and the rules of "Manage my school" apply: first = owner, next = team, one page per account. Not found, or No: the questions as before, with the typed name filled in. With SMS off nobody can prove a number, so the screen gives our contacts.
- **Search dropdowns: tick more than one** (owner, 2026-12-29: "choose two religions at the same time", easy for everybody). Level, location, religion, type, award, study mode and subject have big tick boxes and the line "You can tick more than one."; the list stays open and one button says "Show 12 schools" (live count). Closing the list in any other way searches too, so ticks are never lost. In the address: `religion=CATHOLIC,ISLAMIC`. "Secondary" ticks O-Level and A-Level. Fees, boarding, gender and price stay one choice. The labels of the boxes are bold.
- Phones: an animated "List my school" button under the search of the home page (owner, 2026-12-29), `list-school-button.tsx`; still with "reduce motion".
- **Delete a university or college** (owner, 2026-12-29): the same bin button and rules as for a school, SUPER_ADMIN only (`DELETE /admin/institutions/:id`). Its courses, campuses, faculties, bursaries, photos, messages and reviews go with it, and the numbers of its courses; orders and payments stay. Uploading the Access file again adds it again if it is still in the file.
- **After four test walks through the live site** (owner, 2026-12-29: "fix all the ones you can fix"; agents played parents, a head teacher, a bursar and a seller):
  - Google: the sitemap is made when asked for (it was baked at build time without the API, so every deploy hid all schools); "Schools in Kampala" links go to `/schools/kampala`; new page `/schools/boarding`; section and district pages without a single listing are noindex until they have one; our other names stand in the JSON-LD.
  - Our contacts: `contactHref` picks WhatsApp, then phone, then email. The example address (`…@example.ug`) is never shown.
  - Prices page: how to pay, prices for institutions too, and the picked plan goes along (`?plan=FEATURED`) through sign-up to its payment. "Parents call you" in place of "message you": school pages have no message form.
  - Sign-up: numbers with the same last three digits show one or two more (`phoneHints`).
  - Taps on Call and WhatsApp are counted (`POST /track/contact`, `DailyStat.clicks`) and stand on "My numbers" and in the listings report: that somebody tapped, never who.
  - A new online application goes to the owner by SMS as well (email is off on the server). A message or application for a page nobody manages yet shows in the super admin's notifications.
  - "Back to schools" returns to the last list with its filters (kept in the tab); empty lists offer "Add it free"; "skul", "vacancies" and years are understood; Basic can reach 100% (2 photos are enough there).
- **UNEB performance and Applications** on a school page stand open, no longer folded, with a design of their own (owner, 2026-12-29). A year with 0 first grades and no candidates counts as "Not given": that is an empty box in the form, not a result.
- **News by SMS** (owner, 2026-12-29: "send bulk SMS to all numbers in the Access file"). Uganda Communications (Text and Multimedia Messaging) Regulations, 2019: 5 and 20 forbid automatic SMS without prior consent, 12 asks for a way to stop, a last message that confirms it and 12 months of records, 19 forbids commercial messages from 19:00 to 06:00. Therefore:
  - `SmsContact` keeps who agreed (date, how, by which admin) and who stopped, for good. The super admin can write down the yes of a whole group at once, after ticking that it is true; it is in the audit log.
  - A sender name cannot receive "STOP", so every SMS ends with `schoolsportalug.com/s/<token>`. `/join` is the short address of the sign-up.
  - Sent by the worker, 240 a minute, each number once per message, marked before it is sent (after a crash a number is left out, never written to twice). Ten refusals in a row pause it.
  - Cost: 35 UGX per SMS (EgoSMS's published default) until the first ones are sent, then the real average that EgoSMS reports.
- **Home page, one look** (owner, 2026-12-29: "not uniform, looks disorganised, I want something calm"). Under the hero every block has the same background, width, distance, heading (`HomeHeading`: one or two green words on the orange stroke), white card (`homeCard`), green icon tile and round button; all in `components/home/heading.tsx`. New blocks use these. The four coloured tiles of "Start here" were white for a few hours and are back (owner, same day). Gone: the brush and arrow of "Start here", the light round the tabs, the coloured band at the end (now two equal cards, also under the lists). Order: Start here, the schools, the 2027 promo, what next. Tabs show only when there are two lists or more. The "List my school" button on phones is a small pill.
- **Phones first, straight to the point** (owner, 2026-12-29: most Ugandans use a phone). On phones: contact rows are one tap each (Call, Map, Write, Open); what is "Not given" is left out (larger screens still say it); the contact card is not repeated under the page, because its buttons are in the bar at the bottom (`ListingColumns bar`; hidden, not removed: the application form lives in it); courses of a university are cards, not a table cut off at the side; the rating without its bars and one review; a lower map; on the home page small cards, the trust line in one row, and five schools.
- **Dashboards on phones** (owner, 2026-12-29: "super responsive"): the four main places and "Menu" stand at the bottom of the screen (`bottom-tabs.tsx`; under 1024px), the save bar above them; every `TableBox` becomes cards under 640px by itself; messages come ten at a time; small buttons are 44px high; number cards are lower. The steps of a long form are one bar (`section-jump.tsx`), green, with the number in a circle.
- **A-Level in the school form** (owner, 2026-12-29): Sciences (blue) and Arts (orange) are two boxes side by side, each with its own combinations. The school page shows the same two boxes, without a label like "Arts only"; the type follows the combinations (`combTypeOf`) and is asked only while there are none.
- **Lower photo box on listing pages** (owner, 2026-12-29): 16:9 on larger screens and 3:2 on phones; 2:1 and square when all pictures are tall posters. The school ID is no longer in the school form; the admin list and the public page keep it.
- **Notifications** (owner, 2026-12-29): a payment for a plan is shown to the whole team of the school or institution, whoever paid, and says what it was for. Everybody can delete their own notifications, one or all (`DELETE /notifications[/:id]`); payments and messages themselves stay.
- **Facilities** (owner, 2026-12-30): 13 more in the list (brass band, bakery, football pitch, standby generator …; migration `more_facilities`). The school's own team ticks them too, no longer only the super admin. "Other facilities" takes what is not in the list: kept on that school (`School.otherFacilities`), so one school's words never show in another's form. A typed name that is in the list is ticked there. On the school page they stand right after "School details", in the same look.
- **Photos as a grid** (owner, 2026-12-30; before: one large picture with small ones under it), on school, university and course pages (`photo-hero.tsx`): the cover large, up to four beside it (phones: three under it), "+3" on the last one. Only posters: equal upright places side by side. Posters are still shown whole on a blur, and a tap opens the full-screen viewer.
- **Access upload, a name that is here already** (owner, 2026-12-30: "just import what that specific school is missing"): a school or institution that did not come from the file but has the same name in the same district (other spellings too, `nameKey`) gets only what is empty, fees and courses too; before, it was skipped. Rows known by their number in the file are still corrected by it. Two pages here with that name: left out and named in the list, unless the phone number says which.
- **Schools of the owner's old site** (owner, 2026-12-30: "get all the schools here and add them, also the logos"; iwatsolutions.com, about 25,000 public school pages, its database login is lost): read page by page by a small program, not by AI, so no number is guessed; the file stays in `imports/` (not in git). `apps/api/scripts/import-old-site.cjs` puts it on the site by the rules of the Access upload: new schools live at once without an owner, a school that is here already (other spellings too: "Seeta H.S") only gets what is empty, a school with its own team is never changed. Not taken over: head teachers' names and the subject results.
- **No "Verified" badge on the old site's schools until they claim their page** (owner, 2026-12-30): `School.needsClaim`; the badge is back as soon as the school has a team (`listings/badge.ts`). They are live and found like the others. Words that promised every school is verified (home page, How it works, district pages) now point to the green tick or leave it out.
- **Pause** (owner, 2026-12-30): a button on each line of Dashboard → Schools and Institutions, SUPER_ADMIN only (`POST /admin/schools/:id/pause`, `{ on }`). It uses the status SUSPENDED, now called "Paused" on screen, and `pausedFrom` keeps what it was, so a draft does not go live by resuming it. A school with a paid plan can be deleted; only a payment that is still open stops it (48 hours at most), because the money could still come in.
- **Delete on every admin list** (owner, 2026-12-30): users, the review queue (schools, institutions, materials, reviews, bursaries), e-learning and sent SMS, SUPER_ADMIN only, one question box for all (`DeleteDialog`). A user goes for good; when paid orders, materials or answers to other people hang on the account, an empty row stays (`User.deletedAt`: "Deleted user", no phone, email or login) and no list shows it. An open payment stops it (48 hours at most). No delete on purpose: payments, payouts and the activity log (records of the money and of who did what), an edit in the queue (reject it), districts, and subjects or facilities in use. Who agreed to SMS and who said stop always stays.
- **Old site: upload in the dashboard** (owner, 2026-12-30: "just add the schools"): the file read from the old site (`.jsonl`) goes in at Dashboard → Schools → Upload, like the Access file (`old-site-import.service.ts`; the rules stay in `scripts/import-old-site.cjs`, used by both). The server's SSH port is closed, so the command line is not needed any more. Logos are fetched after the answer; uploading again adds nothing twice and fetches logos that failed.
- **"Claim / List my school"** (owner, 2026-12-30; before: "List my school"), everywhere on the site, from one place (`components/layout/claim-list.tsx`): thousands of schools are here already and only need claiming. In the header "Claim" is green on the orange stroke (`ClaimList`); buttons have the plain words (`CLAIM_LIST`).
- **Points for schools without a map pin** (owner, 2026-12-30: "make sure locations work well"; "near me" found nothing within 50 km). `School/Institution.placeLat/placeLng/placeLevel`, worked out from name and address inside the listing's own district: the school itself, its village, its sub-county, else the district (`apps/api/src/places`). The places are a file made once from OpenStreetMap (`apps/api/data/places.json.gz`, ODbL, © OpenStreetMap contributors; `scripts/make-places.cjs`), so it costs nothing and nothing is asked from Google. Of the first 8,150 schools 80% got more than the district. Rules: `lat`/`lng` stay for a real pin and only that is shown on a map; other distances say "about"; a listing of which only the district is known counts only in searches of 20 km and more. The worker looks every two minutes; a trigger (`forget_place`) asks for it again after a new name, address or district. Nothing as close as asked: the nearest ones (10, 20, 50, 100 km), with a line that says so (`widerKm`).
- **Google Maps in every search box** (owner, 2026-12-30): the big box and the header search also offer places while typing ("Near Ntinda"), like the Location box; "primary in Ntinda" keeps "primary". One hook for all (`lib/places.ts`), one Google session per pick. More letters typed means more Google cost: keep the budget alert of docs/GOOGLE_MAPS.md on.
- **Top schools on the home page** (owner, 2026-12-30): parents' reviews first, then the rank in the national exams (UACE, UCE, PLE) as published, with a line that says so. `School.examRank/examRankIn` come only from the old site's file, never from the free text a school types (`unebRanking`). A rank is shown on a card only up to 500.
- **International schools** (owner, 2026-12-30): the type, a Cambridge / Oxford / IB curriculum or "International" in the name; the page is now `schoolType=INTERNATIONAL_SCHOOL`. Before, only the curriculum counted and the page was empty.
- **Sharp logos** (owner, 2026-12-30): `GET /logo/<width>/<key>` sends a logo at the size it is shown (`LogoImg`); before, the browser squeezed 512 px into 60. Without a logo: the first letters on one of ten colours, always the same one for a school. School names on cards are 14.5–15px (owner, 2026-12-30: first made 17–18, then smaller again).
- **Filter boxes** (owner, 2026-12-30: "easy to understand, semi-bold, solid borders"; before: one joined bar): each filter is its own box with a solid green edge, full green while in use; the same on phones.
- **Carry on where you stopped** (owner, 2026-12-30: "features that make people come back"): the home page shows the last eight schools opened on this device, with "Rate it" and "Compare the last 3". Kept in the browser only (`lib/recent-store.ts`).
- **Photos and facts from the schools' own websites** (owner, 2026-12-30): read by a program and by agents, put in the old-site file as `web`, and saved by the same upload: only where a school has nothing yet and has no team; two photos at most (the free plan's number), with "Photo: <website>" under it. The photos belong to the schools: take one off at once when a school asks.
- **Exact areas** (owner, 2026-12-30: "in Kampala there are many locations, it has to be super easy"): our own list of about 120 areas with a point (`packages/shared/src/areas.ts`, OpenStreetMap), found from two letters and in any spelling (l = r, double letters, one mistake), before the rows of Google Maps. A search in a district shows its areas as buttons with their number of schools (`GET /search/areas`, the same rule as the list); in an area: how far (1, 2, 5, 10 km) and the areas close by (`area-bar.tsx`). An area of Kampala means 2 km. A place name in an address counts only within 20 km of the place: there is a Ntinda in Mukono too. Schools of which only the district is known are in no area.
- **No School ID on the public page** (owner, 2026-12-30); the super admin still sees it.
- **National exam result on the school page** (owner, 2026-12-30: "it has to show well, designed and clear"): a gold band with "No. 10 of 15,329 schools", the exam in words and "Top 1%" (best tenth only). Only for a published rank (`examPublished`); what a school typed stays plain text. In the lists and in Compare: one gold badge with a trophy, "No. 10" over "PLE 2025" (`ui/exam-badge.tsx`, `lib/exam.ts`).
- **Ratings show at once** (owner, 2026-12-30: "when a user rates, the rating will automatically view here"; before: an admin checked each). Insults, sexual and violent words (English, Luganda, Swahili), links and phone numbers become "***" (`cleanReview`). Because nobody checks first: a team cannot rate its own page, and Queue → Reviews also lists the live ones, to take down or delete. "Rate it" opens the page at the stars (`#rate`).
- **"Claim / List my school" card with a Lottie animation** beside the search results (owner, 2026-12-30). Our own drawing (`scripts/make-claim-lottie.mjs` → `src/assets/claim-school.json`), `lottie-web` light player, fetched only when the card is in view; pause button, still for people who asked for less motion.
- **"Call us" / "WhatsApp us" at sign-up** (owner, 2026-12-30): a school without a mobile number shows two large buttons with a small moving picture (CSS only; it stops within five seconds). The numbers come from Dashboard → Website; an empty one is not shown.
- **All reviews publish by themselves** (owner, 2026-12-30): the ones that still waited are published, without bad words, when the API starts (`publishWaiting`). A review by the page's own team stays in the queue.
- **"Is this your school?" on its page** (owner, 2026-12-30: "another animation saying claim; not when it is claimed already"): an animated card under the contact card (on phones after the reviews), only while nobody runs the page (`claimed` = a team member). It says how often the page was opened in 30 days (from 5 times) and leads straight to its numbers (`/register?claim=<id>`).
- **A page for every area** (owner, 2026-12-30: "more traffic, easy for users"): `/schools/ntinda` and `/schools/ntinda/primary`, with links between a district, its areas and the areas close by (`lib/school-place.ts`). In the sitemap from 3 schools. No school gets the address of a district or an area (`PLACE_SLUGS`).
- **"Not told us" is not "no"** (owner, 2026-12-30: "easy for a normal Ugandan"; found by four simulated visitors): most schools have not given their fees, day or boarding, or gender, so a filter on these used to say "No schools". When none that said so fits, the others are shown with "Call them and ask"; when some fit, a line gives the number of the others and "Show them too" (`unsure=1`, `notSaid` in the answer). The ones that did say always come first, and a Featured place is only for one that is known to fit. Cards say "Ask the school" in place of "Not given"; the school page calls with one tap.
- **The exam badge stays when parents have rated** (owner, 2026-12-30: "also show the UNEB ranking even after reviewing"): stars and badge together on every card.
- **Photos: one large, two beside it** (owner, 2026-12-30, with a picture; before: up to four small ones): "See all 7 photos" opens the viewer. Phones: a carousel to swipe, with dots and "2 / 7". Taller the same day ("increase the height"): 2:1 for the block, two photos almost square, 4:3 on phones; ordinary photos fill their place, posters are never cut.
- **Everyday words** (owner, 2026-12-30): "good school in kira", "best secondary boarding wakiso", "good uneb results" are read as "Top schools first". A named area in the words counts an address only within 20 km, like the Location box. One row over the list: Best match, Top schools, Nearest, Lowest fees.
- **Filter boxes, bolder** (owner, 2026-12-30: "make this bold borders"): 3px edges on phones, 4px on laptops; Fees and Boarding stand before Religion and Gender.
- **Phone and SMS code in a pop-up** (owner, 2026-12-30: "pop up if the user clicks send instead of navigating"): a visitor without an account writes the review first; "Send review" asks the phone number and the SMS code on the same page (`PhoneDialog`, the routes of the pass pop-up) and then sends it. Buying or getting a material does the same, then goes on to paying.
- **Payments that nearly failed** (owner, 2026-12-30: first sale): a FAILED payment is asked again at Pesapal for 24 hours (a wrong PIN, then paid on the same page); a wrong amount stays refused. The same material asked again within 30 minutes opens the same payment, not a second one. A material without a file cannot be bought. Plans get their receipt by SMS too, because email is off.
- **"Or we call you" at sign-up** (owner, 2026-12-30): somebody who cannot get the code leaves a name and number (`POST /auth/claim/call`); it goes to the super admins in the dashboard and by SMS (20 SMS a day at most, once a day per number and page).
- **"Combinations: A-Level Arts"** (owner, 2026-12-30; before: "A-Level Arts"), and the same for Sciences, on the school page.
- **"Faith", not "Religion"** (owner, 2026-12-30), everywhere people read it: school page, Compare, filters, the school form, the Excel template and the home page. In code, the database and links it stays `religion`, so old links and old files still work ("Religion" in an uploaded file is still read).
- **No page wider than the phone** (owner, 2026-12-30: "on mobile view it is not proportional"): hidden words for screen readers in "Carry on where you stopped" stood outside its sideways row, so iPhones zoomed the home page out. Every `overflow-x-auto` row now holds its own parts (`globals.css`).
- **Every number of a school** (owner, 2026-12-30: "if the school has two numbers, add both"): `School.otherPhones` (five at most) after `phone`; parents see each as its own row to call, without a person's name. The school's team and the super admin fill it in under Contact info. Each of them can claim the page. The old-site file gives them all, and an upload adds them to schools that are here with one number and no team. A number that is also the bursar's or the director's stays private.
- **Plans first after a login** (owner, 2026-12-30: "the first thing any user should see is the pricing page; they choose or leave without"): a school or institution on the free plan lands on `/dashboard/<kind>/plans?first=1` after signing up or logging in, with "Start free" and "Continue without a plan". Once per login, or after a week for those who stay logged in (`lib/plans-first.ts`, kept in the browser). A link to one page of the dashboard still opens that page.
- **All schools in Excel** (owner, 2026-12-30: "download in Excel, fill all the information"): Dashboard → Schools → Download Excel gives the schools of the list with every field (`school-export.ts`, written row by row). Uploaded again, the "SchoolsPortal ID" says which school a row is; only the cells that differ from the download are saved, an empty cell removes nothing, a school with its own team is not changed, and fees are only added where there are none. A row without an ID is a new school. The audit log keeps what was there before.
- **Exact schools in the search boxes** (owner, 2026-12-30: "Google Maps must read the exact results from the database"): the names of our own schools come first in every search box, with their place, and words may be a name and a place ("hillside naalya"). A school that Google Maps names and that is on our site opens its page (`withOurPages`); a name that fits two schools is not guessed.
- **They call us, not we them** (owner, 2026-12-30): "Or we call you" at sign-up is replaced by "Call us" and "WhatsApp us". The form stays only while Dashboard → Website has no phone and no WhatsApp number.
- **Schools with fees first** (owner, 2026-12-31: "all schools with the fees to come first on all lists"): every order of the search (best match, top, nearest, newest…), the home page and "similar schools" put schools with fees before the others. Featured (paid) stay on top of "Best match", and somebody who types the name of a school still gets that school first. The name suggestions keep the best name first and use fees only between equal ones. Dashboard lists and a parent's own saved list keep their order.
- **Logos from the schools' own websites** (owner, 2026-12-31: "search online for the logos for each school that has school fees"): only from a site that is surely that school's (same phone number, or same name and place), never from a school with the same name elsewhere. They go in by the old-site upload (`web.logo`, base64, in a `.jsonl` file): only on a school without a logo and without its own team. The file is `imports/iwat/upload-logos.jsonl` (not in git). A logo belongs to its school: take it off at once when a school asks.
- **Plans inside the sign-up** (owner, 2027-01-02: "after the SMS verification, the plans within the same onboarding, super easy, so I don't lose a sale"; before: a "You are in" screen, then the plans in the dashboard): the last step of every school and institution sign-up is `/register/plan` (`components/auth/plan-step.tsx`). Two paid plans to tick, one "Pay UGX …" button, Pesapal on the same page, and "Start free, choose later". A claimed school gets there straight after its SMS code; a new school after its few questions, because a payment needs a school to belong to. It has its own address, so a reload comes back to it. Standard is ticked unless another was picked on the prices page. Who has a plan already, or is staff, goes to the dashboard. The plans after a later login stay (`lib/plans-first.ts`), but do not show twice.
- **Geist is the one font again** (owner, 2027-01-02; before: Inter): from the npm package `geist`, hosted by us, on the public site and in all dashboards. The Inter files are removed.
- **No "We call you" form at sign-up** (owner, 2027-01-02: "remove this and say WhatsApp or call us"): the page says "WhatsApp or call us" with the two buttons. They need the numbers in Dashboard → Website; without any, nothing shows there. `POST /auth/claim/call` stays in the API, unused.
- **The plans right after the SMS code, before "Your school"** (owner, 2027-01-02, the same day; before: a new school saw them after its questions). A new person pays before there is a school: the `Subscription` has no school and no institution yet, and waits on the person (`noListing`, `GET /subscriptions/waiting`). `attachPlans` gives it to their listing in the same transaction that makes the membership (new school, claimed school, linked by an admin, joined a team), also when the payment is still open; both sides lock the row. The days still start when we verify the school. Somebody who paid and left is not asked to pay again: they go on to the questions. When their number is on a school here already, "Is this yours?" comes first, then the plans.
- **The steps of "Put your school online" open in a pop-up** (owner, 2027-01-02: "instead of navigating to another page let it just pop up"; before: a link to the right page). `portal/step-dialog.tsx` shows the form of that page itself, cut down to the one thing, so the rules are the same; a saved answer closes it, and the step is gone. "Logo" is a step now (10 points) and the licence is not ("add images and logo and remove license"). A licence can still be added under Photos, for us only.
- **Every plan card shows everything, ticked or crossed** (owner, 2027-01-02: "put everything, cross what they don't get and tick what they get"; before: "Everything in Basic, plus"), without the line under the name ("remove this subheading"). One list for the prices page, the dashboard and the sign-up: `planItems` in `plans/price-card.tsx`. In the sign-up it stands under the buttons, so that "Pay" is on the first screen of a phone.
- **Every field is a step on the home page** (owner, 2027-01-02: "add all fields here"): `profileStrength` gives `fields`, all a listing can fill in, each with done or not. Missing ones first, then what a higher plan adds (a crown; the pop-up sells it), then the ones that are filled in, ticked, to change them. The ring counts these fields. The score for the search counts only the `main` ones, as before, so a school is not put lower for an extra field. A new field of a school must be added there, and to `STEP` (`overview.tsx`) and `step-dialog.tsx`.
- **"Schools & numbers"** (owner, 2027-01-02: "where I can download all schools and numbers"): on the super admin's home page and on Dashboard → Schools, one Excel file with names, places, all phone numbers, WhatsApp and email (`/admin/schools/export?numbers=1`). The file with everything stays beside it as "All details (Excel)".
- **Less empty space everywhere** (owner, 2027-01-02: "reduce padding and spacing in all the site"; before: 32 / 48px between sections): 20px on phones, 32px from md up, through the shared utilities in `globals.css`; also the home page, the footer (its call to action is one row), lists, profiles and dashboards (`Panel`, `PageHeader`, `dashboard.css`). Buttons and links to tap stay 44px.
- **Very easy to find something** (owner, 2027-01-02): one-tap places under the home search ("Near me" and the districts with the most schools), "Schools by district" on the home page, and `/districts` with every district by region. They are also the links through which Google reaches every district page; before, most were only in the sitemap. A school page shows "Schools / its district / its level", and its similar schools end with "All schools in …".
- **For Google** (owner, 2027-01-02): a school's title has its district ("Name, Mubende: fees & contacts"), its text has what we know (fees, exam rank, rating); district, area and level pages say how many schools there are. Plain list pages send `BreadcrumbList` and `ItemList` (`list-json-ld.tsx`), filtered ones nothing, because Google does not list them.
- **Share on every list** (owner, 2027-01-02: "increase users"): the list as it stands, with its filters, to WhatsApp or the phone's own share list.
- **Words of "Is this your school?"** (owner, 2027-01-02): "Claim it to manage it and update its information: fees, photos etc." and the button "Click here to claim it for free". Always shown; how often the page was opened stands under it (from 5 times).
- **The heart asks the phone number in a pop-up** (owner, 2027-01-02: "pop up to register with number and SMS, not redirect"; before: the sign-up page): one `SaveDialog` for the whole site, opened by `askPhone()` in `lib/saved-store.ts`; the item is saved as soon as the code is right. The same pop-up in the Saved panel, in "Apply online" and when a question is sent with a number we know.
- **The site as text** (owner, 2027-01-02): `/sitemap.txt`, every public page one address a line, the same list as `sitemap.xml`; `/llms.txt`, a short guide in plain text for ChatGPT, Gemini and other assistants.
- **A person can be deleted while a payment is open** (owner, 2027-01-02: "even if the user has a payment I can delete"; before: wait two days): the pop-up says so first. The order stays without the name; money that still comes is recorded, a school's plan still starts, a pass does not (there is nobody to have it), and no SMS goes out.
