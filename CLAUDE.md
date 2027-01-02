# SchoolsPortal UG (education listing platform, Uganda)

## What we are building

A responsive web platform (installable PWA) where parents, students and learners in Uganda find and contact
education providers, and buy or download learning materials. Three categories:

1. **Schools** — Kindergarten / Nursery, Primary, Secondary (O-Level & A-Level)
2. **Institutions** — Universities and Colleges (incl. technical / vocational institutes) with programmes & courses
3. **E-Learning Materials** — notes, past papers, revision guides, e-books, video lessons, short courses (free or paid)

Every listing and every material is verified by an Admin before it goes live.
Paid placements are always labelled "Featured" and never shown if they do not match the user's filters.

## Reference documents (read before each phase)

- `docs/CONCEPT.md` — concept paper: problem, users, core flows F1–F6, business model
- `docs/SEARCH_SPEC.md` — search filters, URL format, ranking, featured rules, 12 acceptance tests
- `docs/PROTOTYPE_SCREENS.md` + `docs/prototype/index.html` — approved screen layouts
- `docs/OPEN_QUESTIONS.md` — unconfirmed business rules and the defaults in use
- `docs/BUILD_PROMPTS.md` — phase-by-phase build plan
- `docs/DECISIONS.md` — technical decisions log
- `docs/TROUBLESHOOTING.md` — production runbook: "something went wrong", 502 / origin-overload (OOM), www-vs-apex CORS

## Users / roles

- PUBLIC (not logged in): schools are free (list, pages, Compare; owner, 2026-12-28), browse library; universities, courses and bursary details need a pass (pop-up: phone → SMS code → pass → Pesapal)
- LEARNER (parent / student): no dashboard and not in the sign-up list; the account is made in the pass pop-up, or in a pop-up with phone and SMS code when they send a review or buy (owner, 2026-12-30), save, or apply online (`PhoneDialog`; owner, 2027-01-02): never send a parent to another page to log in. Day / Week / Month pass opens universities, courses and bursaries; pass + payments in the "My pass" pop-up; enquiries, reviews, buy materials
- SCHOOL_ADMIN, SCHOOL_STAFF: manage one school listing, enquiry inbox, plans. "Manage my school" (owner, 2026-12-28): whoever logs in with a number the admin put on a school takes it on with an SMS code (first = owner, next = staff). Sign-up starts with "Is your school already here?" (owner, 2026-12-29): search, pick one of its numbers (only the last 3 digits show), SMS code, dashboard
- INSTITUTION_ADMIN, INSTITUTION_STAFF: manage one institution, programmes, enquiry inbox, plans
- PROVIDER: closed (owner, 2026-12-18). Only the platform sells e-learning: the SUPER_ADMIN uploads and sells in Dashboard → E-learning, on one shared seller profile shown as "SchoolsPortal UG"; nobody signs up as a seller, and old seller accounts can no longer upload or ask for payouts
- MODERATOR: verify listings/materials/reviews (limited admin)
- SUPER_ADMIN: everything, incl. commission rate, payouts, reports, users, and the website's contacts and home page words (Dashboard → Website)

## Tech stack (do not change without asking)

- Monorepo: **Turborepo + pnpm**
  - `apps/web` — **Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui**, `output: "standalone"`
  - `apps/api` — **NestJS (TypeScript)** REST API, OpenAPI/Swagger at `/docs`
  - `packages/shared` — shared TypeScript types, zod schemas, constants (categories, levels, districts)
  - `packages/db` — **Prisma** schema + migrations + seed (PostgreSQL)
- Database: **PostgreSQL 16 + PostGIS** (location search) + `pg_trgm` (typo-tolerant search) + full-text search
- Queue / cache: **Redis + BullMQ** (SMS, email, payment callbacks, payouts, image processing)
- File storage: **S3-compatible** — MinIO in development and on the server; code must also work with Cloudflare R2 (env switch)
- Auth: phone number + password (JWT access + refresh tokens in httpOnly cookies); SMS OTP only at sign-up / new device; email + password also allowed
- SMS: **EgoSMS** (Pahappa) HTTP API — docs at developers.pahappa.com
- Email: **Brevo** free plan (300 emails/day) via SMTP + Nodemailer
- Payments: **Pesapal API 3.0** (Mobile Money + card) — subscriptions and material purchases, IPN callbacks
- Maps: Leaflet + OpenStreetMap tiles in MVP (free); keep a map provider interface so Google Maps / Mapbox can be added later
- Hosting: **Contabo VPS + Coolify** (Docker). Each app has its own Dockerfile. Cloudflare in front (DNS, caching, SSL proxy)
- Testing: Vitest/Jest for units, Supertest for API e2e, **Playwright** for web e2e
- Analytics: Google Analytics 4 (web) + our own `SearchLog` table

## Design system (from the approved prototype)

- Font: **Geist for everything** (owner, 2027-01-02; before: Inter): `--font-geist-sans`, from the npm package `geist` via `lib/geist.ts` (`GEIST_VAR` on `<html>`); `--font-heading` / `--font-sans` / `--font-display` in `globals.css` all point to it. Page headings (h1) are font-weight **900** on every page, dashboards too; other public headings 800, with tight tracking. No other font is loaded. Dashboards keep their own scale (block titles 500, the one main button of a block 700).
- Words: short and direct, one line where possible (owner, 2026-12-28).
- Spacing: `section-y` / `section-t` / `section-b` (20px phones, 32px from md; owner, 2027-01-02: "reduce padding"), `list-y`, `page-end` in `globals.css`.
- Colours:
  - deep forest green `#14532d` (header, primary dark buttons, links, headings), green-deep `#0f3f22` (footer,
    dark cards, active nav). No black surfaces, except the top band (hero) of each page that has one (home, search/category pages, bursaries, For schools, How it works): a grainy gradient from deep blue-green #052a1b (left) to leaf green #395f2e (right) (`bg-hero` utility; owner, 2026-12-15). Everything under the top band stays light (owner, 2026-12-12). Dashboards (owner, 2026-12-28; before: a Promage look): a frame in the hero green (`bg-hero`) with the menu on it and one off-white panel (`#f8f6f0`, owner 2026-12-28) with 34px corners; the active menu item is off-white and runs into the panel; white cards with a hairline edge; every home starts with four big buttons (`QuickTiles`), charts sit on "My numbers"; pastel number cards whose colours take turns (`KpiGrid`), tables with a rounded head and no lines, a greeting in the top bar; dark mode is deep green-black. Styles in `apps/web/src/app/dashboard.css`. The SUPER_ADMIN has the same look with a rust accent and round buttons and fields (`apps/web/src/app/dashboard-super.css`, all under `.dash-super`). Login and sign-up pages: a white form side with a photo side in the hero green (`bg-hero`; `.auth-side` / `.auth-showcase` in globals.css); sign-up is a few short screens: "Is your school already here?" (owner, 2026-12-29), then for a new one the person first, then the school, or one tap when their number is already on one (owner, 2026-12-28). Right after the SMS code: the plans, paid on the same page, or "Start free" (`/register/plan`, `plan-step.tsx`; owner, 2027-01-02); only then the questions about a new school. (Tokens keep the names `navy` / `navy-deep` in code.) On green surfaces
    add the `on-green` class: orange text there turns light orange `#ffc46e`; faint white text is at least 85%.
  - orange `#f39c32` (primary call-to-action buttons — text on orange is `text-on-orange` `#094a0b` (4.9:1), never white or the brand green)
  - orange-text `#b25a00` (orange text on white, for contrast)
  - page bg `#f4f6f9`, card bg `#ffffff`, border `#e3e8ee`, text `#1c2733`, muted text `#5b6774`
  - badges: green `#dff3e6`/`#1d6b37` (Verified, Live, Admitted), amber `#fdf0df`/`#8a4b00` (New, Pending, Featured),
    purple `#e7e2fb`/`#4b2fa3` (Replied), blue `#e3ebf8`/`#22488f` (In review), red `#fbe3e1`/`#a3261b` (Rejected)
- Radius: cards 14px, buttons 9px, chips 999px. Buttons min height 44px (touch targets).
- Name: **SchoolsPortal UG** (owner, 2026-12-16; before: Education Listing), in code `BRAND` from `apps/web/src/lib/brand.ts`. Logo (owner, 2026-12-22): always the owner's logo picture exactly as given (emblem, "Schoolsportalug", slogan "All schools information in one place"), `<Logo>` in `apps/web/src/components/layout/logo.tsx`; never retype or recolour the name. In the footer the all-white version (`<Logo white>`, logo-full-white.png, no card); on other green surfaces it sits on a white card. The dashboard menu also uses the all-white version, straight on the green (owner, 2026-12-28). Favicon: the round magnifier with the school from the logo. "SchoolsPortal" is one word in text.
- Every page must work at 360px phone width: sidebars stack, tables scroll horizontally in a box, search pages show the filter dropdowns above the list, each a box with a bold green edge (3px), full green while in use (owner, 2026-12-30). Dashboards on phones (owner, 2026-12-29): the main pages stand at the bottom of the screen (`bottom-tabs.tsx`), and every table made with `TableBox` turns into cards by itself; nothing scrolls sideways in a table.
- Accessibility: real <button>/<a>/<label>, visible focus rings, text contrast ≥ 4.5:1.

## Business rules

- Only VERIFIED listings and PUBLISHED materials appear in public search.
- Dashboard → Schools and Institutions (owner, 2026-12-28; institutions 2026-12-29): the SUPER_ADMIN finds any listing and edits every page it has itself (`/dashboard/admin/schools/<id>`, `/dashboard/admin/institutions/<id>`, the same parts; all information on one page, `INFO_PARTS`; `lib/acting.ts` adds the id). Changes go live at once. The bin button deletes a school or an institution (with its courses) for good (owner, 2026-12-29); orders and payments stay. A new page in the school dashboard must be added to `school-sections-list.ts` too.
- The SUPER_ADMIN can add schools (Admin → Add a school / Upload schools: form, or the owner's Access file, Excel or PDF) and institutions; they are VERIFIED at once, with no owner (owner, 2026-12-18). The Access file can be uploaded again: it adds and corrects, only fills in what is missing on a school that is here by name but not from the file (owner, 2026-12-30), but never changes a page that has its own team (docs/DECISIONS.md, 2026-12-28).
- Schools from the owner's old site have no "Verified" badge until somebody of the school claims the page (`School.needsClaim`; owner, 2026-12-30).
- Location (owner, 2026-12-30): a school without a map pin gets a point from its name and address (`apps/api/src/places`, worker); only a real pin is shown on a map, other distances say "about". Every search box offers places from Google Maps (`lib/places.ts`). Our own list of areas comes first (`packages/shared/src/areas.ts`; add a missing area there); results show the areas of a district as buttons, and how far to look.
- A school that has not given its fees, day / boarding or gender is never counted as "no" (owner, 2026-12-30): shown after the ones that fit, with "call and ask" (`unsure`, `notSaid`).
- Schools with fees come first in every public list, whatever the order (owner, 2026-12-31); only Featured and a school looked up by its own name stand above them.
- Finding by place (owner, 2027-01-02): "Near me" and the largest districts under the home search, "Schools by district" on the home page, all of them on `/districts` (`GET /districts`). Titles and texts for Google: `lib/seo.ts`; list data: `search/list-json-ld.tsx`. The site as text: `/sitemap.txt` (every page) and `/llms.txt` (a guide for ChatGPT and others).
- "Top schools" (owner, 2026-12-30): parents' reviews first, then the published national exam rank (`School.examRank`), never what a school typed.
- Primary, secondary and nursery schools are free: full list, page and Compare (owner, 2026-12-28). Materials stay open.
- Without a pass a search shows the first 5 institutions / programmes (`FREE_RESULTS`) and "View all"; the API does not send the rest (owner, 2026-12-17).
- Institution / programme profiles and their Compare open only with an active parent pass (API answers 402 + teaser otherwise). Bursaries: without a pass only title, level, cover and deadline; who gives it and how to apply are paid (owner, 2026-12-28). Staff and the listing's own team need none. Pass prices are settings (default 2,000 / 5,000 / 10,000 UGX).
- Any edit to fees, programmes or documents by a school/institution goes back to "Pending" for re-check (the live version stays visible until approved).
- Featured listings: max 3 per results page, always labelled "Featured", must match the filters.
- School fields and drop-downs come from the owner's Access forms (owner, 2026-12-28): `packages/shared/src/school-fields.ts`; institutions and courses: `institute-fields.ts`. All numbers of a school are kept and shown (`phone`, then `otherPhones`; owner, 2026-12-30). Private, never in a public answer: phones of the bursar and director (schools), registrar, vice chancellor and dean (institutions).
- Excel (owner, 2026-12-30): Dashboard → Schools → "All details (Excel)" has every field ("Schools & numbers": only names and phones; owner, 2027-01-02); filled in and uploaded again it saves only the changed cells, by "SchoolsPortal ID". A new school field must be added to `school-export.ts` too.
- A school or institution without a paid plan sees the plans first after each login, and can go on without (owner, 2026-12-30).
- What the SUPER_ADMIN puts on a school is free (owner, 2026-12-29): every field and the Premium limits, on any plan, and parents see it (`School.freeFeatures`, `shownSchoolPlan` in `plans.ts`). The school's own team keeps the limits of its plan; Featured is still only for Premium. Facilities (owner, 2026-12-30): the school's team and the SUPER_ADMIN tick them and can type their own ("Other facilities", `School.otherFacilities`, for that school only); the shared list is in Dashboard → Categories & lists.
- School plans (owner, 2026-12-14): Basic free / Standard 50,000 / Premium 100,000 UGX per term (codes FREE / STANDARD / FEATURED; Premium includes Featured). What each plan shows is in `packages/shared/src/plans.ts`; the public page hides the rest, the data stays saved. Online applications and WhatsApp chat from Standard; video, flier and map on Premium.
- A listing can pay for a plan before it is verified; the term starts the day we verify it (owner, 2026-12-28). At sign-up even before the school is saved: the plan waits on the person (`attachPlans`, `waiting-terms.ts`; call it wherever a membership is made; owner, 2027-01-02).
- Names of schools, institutions and courses typed all in capitals (or all small) become "Sandmart Secondary School" by themselves when saved or uploaded; short names (SS, UMEA) stay (`niceName`, owner, 2026-12-29).
- Marketing (owner, 2026-12-29): the SUPER_ADMIN sends one SMS to many schools (`apps/api/src/marketing`, ready texts in `packages/shared/src/sms.ts`), with the cost shown first. Only numbers that agreed (`SmsContact`), a stop link in every SMS, 7:00 to 18:00 only: the rules of the UCC (2019). Never send around these checks.
- Compare: up to 3 items of the same category.
- Paid materials: the whole price is the platform's (each sale is still recorded as an Earning with net 0). The super admin's own materials and edits go live at once (no review). The commission setting and Payouts page stay only for the history from before 2026-12-18 (owner).
- Reviews show at once (owner, 2026-12-30; before: moderated first), without bad words, links and phone numbers (`cleanReview`, `packages/shared/src/clean-words.ts`); an admin can take one down (Queue → Reviews). One review per user per item, never on a page you manage.
- Money is stored as integers in UGX (no decimals).
- All timestamps UTC in DB; display in Africa/Kampala.

## Coding rules

- TypeScript strict everywhere. No `any` unless commented why.
- Validate all input with zod (web) / class-validator or zod pipes (api). Never trust the client.
- Role checks in the API with guards; every school/institution/provider endpoint must check ownership.
- No secrets in code. Use `.env` files; keep `.env.example` up to date.
- Write tests for every service with business logic and an e2e test for every main flow.
- Small, focused commits with clear messages. Run lint, typecheck and tests before saying a task is done.
- When something is unclear, ask me before guessing on business rules. For technical details, pick the
  simplest solution that fits this file and tell me what you chose.
- Keep `docs/DECISIONS.md` updated with any important technical decision.

## Commands (keep this section updated)

- `pnpm dev` — run web + api + (docker) postgres, redis, minio
- `pnpm test` / `pnpm test:e2e` / `pnpm lint` / `pnpm typecheck`
- `pnpm db:migrate` (apply) / `pnpm db:new-migration <name>` (create from schema) / `pnpm db:seed` / `pnpm db:reset`
- `pnpm docker:up` / `pnpm docker:down` — dev services: Postgres :5440, Redis :6379, S3 :9000, Mailpit :8025
- `pnpm --filter @edu/api create-admin --phone 07XXXXXXXX --name "Name" [--role MODERATOR]` — create or promote an admin login (prod: `node scripts/create-admin.cjs` in the api container)
- `pnpm --filter @edu/api pesapal:register-ipn` — register the Pesapal IPN URL (sandbox/live), prints PESAPAL_IPN_ID
- Payments in development: `PESAPAL_ENV=mock` → test checkout page at /payments/mock
- `pnpm --filter @edu/web make-logo` — cut the logo files (public/images/logo-mark.png, logo-full.png) from apps/web/assets-src/logo-original.jpg; then `make-icons` — regenerate PWA icons (public/icons) and the favicon (public/favicon.ico, public/icons/favicon-*.png); after a change raise `?v=` in `metadata.icons` (apps/web/src/app/layout.tsx)
- Local e2e: set `THROTTLE_MULTIPLIER=50` in apps/api/.env (keep 1 in production); API on :4000 and web on :3001 must be running
- Docker images: `docker build -f apps/api/Dockerfile -t edu-api .` / `docker build -f apps/web/Dockerfile -t edu-web .` (from repo root)
- Vercel (one project, web + api): `vercel.json`, steps in docs/DEPLOY_VERCEL.md
- Coolify from GitHub (current server): `docker-compose.coolify.yml`, steps in docs/DEPLOY_COOLIFY_GIT.md
- Demo data on the server: removed for good on the next deploy (owner, 2026-12-28), by `apps/api/scripts/remove-demo.cjs` (`--dry-run` only counts; in the api container: `node scripts/remove-demo.cjs`). Only on a new, empty server: env `SEED_DEMO=true` + redeploy (once; wipes users/listings, adds pictures); see docs/DEPLOY_COOLIFY_GIT.md §6
- SMS on/off: `SMS_ENABLED=false` (API env) = no SMS and no codes, passwords only (testing). In the Coolify stack SMS is on as soon as `EGOSMS_USERNAME` and `EGOSMS_PASSWORD` are filled in; without them it counts as off. Test: `pnpm --filter @edu/api sms-test 07XXXXXXXX` (prod: `node scripts/sms-test.cjs 07XXXXXXXX` in the api container)
- Parent pass on/off: `ACCESS_PASS_REQUIRED=false` (API env) = universities and bursaries open to all, no pass pop-up (compose default for now; `true` to bring it back)
- Google Maps in the Location box: on as soon as `GOOGLE_MAPS_API_KEY` (API env) is filled in, else OpenStreetMap; steps in docs/GOOGLE_MAPS.md
- WhatsApp alerts to schools: `WHATSAPP_PROVIDER=console` in dev (printed in the API log); production set-up and the two Meta templates in docs/WHATSAPP.md
- Google Search Console: `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` (web build value); plan for more visitors in docs/GROWTH.md
- Backups (Coolify stack): automatic `backup` service; copy to PC: `powershell -ExecutionPolicy Bypass -File infra\scripts\download-backups.ps1`
- Production (GHCR variant): `docker-compose.prod.yml` + `.env.prod.example`; step by step in docs/DEPLOY.md. In the api container: `node scripts/migrate.cjs`, `node scripts/s3-setup.cjs`
- Restore test: `infra/scripts/restore-test.sh <backup.dmp>`
- Bulk import: `pnpm db:import <file.xlsx> [--dry-run]` / `pnpm db:import-template` (docs/IMPORT_GUIDE.md)
- Schools of the owner's old site: `pnpm --filter @edu/api import-old-site <schools.jsonl> [--dry-run]`, then `clean-logos` (prod: `node scripts/import-old-site.cjs …` in the api container); the file is in `imports/iwat/`, not in git
- Map points: `apps/api/data/places.json.gz` (OpenStreetMap), made by `node scripts/make-places.cjs` (see its head); filled in by the worker
- Logos: shown through `GET /logo/<width>/<key>` (`LogoImg`), cleaned at upload; logos and listing photos are made clearer by a free AI model on our own server (`apps/api/ai`, in the worker; off with `IMAGE_AI=false`). Test it: `pnpm --filter @edu/api image-ai`; pictures from before: `image-ai --old [--dry-run]` (prod: `node scripts/image-ai.cjs` in the api container). Old logos: `pnpm --filter @edu/api clean-logos [--dry-run]` (prod: `node scripts/clean-logos.cjs` in the api container)
- Guide screenshots: `pnpm --filter @edu/web docs:screenshots` (API + web running) → docs/img
- Demo logins: phones +256700000001…10, password `Demo1234` (see seed output)
