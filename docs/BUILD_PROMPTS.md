# Build prompts (paste one at a time, in order)

Finish, test and commit each phase before pasting the next. Anything in `[SQUARE BRACKETS]` is yours to fill in.
Reference docs: `CLAUDE.md`, `docs/CONCEPT.md`, `docs/SEARCH_SPEC.md`, `docs/PROTOTYPE_SCREENS.md`, `docs/prototype/index.html`.

---

## Phase 0 — Project setup

```text
Read CLAUDE.md and everything in docs/. Then set up the project skeleton:

1. Turborepo + pnpm monorepo with apps/web (Next.js App Router, TS, Tailwind, shadcn/ui), apps/api (NestJS),
   packages/shared, packages/db (Prisma).
2. docker-compose.dev.yml with PostgreSQL 16 + PostGIS, Redis 7, MinIO (with a bucket created on start), and Mailpit
   (to catch emails in development).
3. Enable PostGIS and pg_trgm extensions in the first Prisma migration.
4. ESLint + Prettier shared config, strict TypeScript, Husky + lint-staged pre-commit.
5. Tailwind theme with the colours, fonts, radius from CLAUDE.md. Install next/font Inter + Space Grotesk.
6. NestJS: config module (env validation with zod), health check endpoint GET /health, Swagger at /docs,
   global validation pipe, global error filter, request logging (pino), CORS for the web app, rate limiting.
7. Root scripts: dev, build, test, test:e2e, lint, typecheck, db:migrate, db:seed.
8. .env.example for each app. README with how to run locally.
9. GitHub Actions CI: install, lint, typecheck, test on every push.

Show me the folder tree when done, then run lint, typecheck and the health check to prove it works. Commit.
```

## Phase 1 — Database schema

```text
Design the full Prisma schema in packages/db for everything in CLAUDE.md. Include at least:

- User (phone unique, email optional unique, passwordHash, role, name, district, isPhoneVerified, status),
  RefreshToken, OtpCode
- District (seed all Uganda districts), Region
- School: name, slug, levels[] (KINDERGARTEN, PRIMARY, O_LEVEL, A_LEVEL), boardingType (DAY, BOARDING, BOTH),
  gender (MIXED, GIRLS, BOYS), curricula[] (UNEB, CAMBRIDGE, IB, OTHER), religion, foundedYear, description,
  address, districtId, location (PostGIS geography Point), phone, email, website, studentsCount,
  facilities[] (relation), photos (relation), status (DRAFT, PENDING, VERIFIED, REJECTED, SUSPENDED),
  isFeatured, featuredUntil, profileScore, avgRating, reviewCount, responseTimeMins, registrationNo, documents
- SchoolFee: schoolId, classLabel (e.g. "Senior 1 – Senior 2"), boardingType, tuitionUGX, requirementsUGX, year
- SchoolAdmissionInfo: requirements, interview date, reporting date, placesLeft per class
- Institution: name, slug, type (UNIVERSITY, COLLEGE, TECHNICAL), accreditationNo, campuses (relation with location),
  hostels bool, same status/featured/rating fields as School
- Faculty, Programme: institutionId, facultyId, name, slug, awardLevel (CERTIFICATE, DIPLOMA, DEGREE, POSTGRAD),
  durationMonths, studyModes[] (DAY, EVENING, WEEKEND, ONLINE), intakes[] (JAN, MAY, AUG), tuitionPerSemesterUGX,
  entryRequirements, status
- Material: providerId, title, slug, type (PAST_PAPER, NOTES, REVISION_GUIDE, EBOOK, VIDEO, COURSE), level, classLabel,
  subject, curriculum, year (for past papers), description, priceUGX (0 = free), fileKey, previewKey, videoDurationSec,
  pages, status (DRAFT, IN_REVIEW, PUBLISHED, REJECTED, REMOVED), avgRating, salesCount
- ProviderProfile: userId, type (TEACHER, PUBLISHER, SCHOOL, INSTITUTION), payout method + number, balanceUGX
- Membership: links staff users to a School or Institution with role (OWNER, STAFF)
- Enquiry: senderId, target (schoolId | institutionId), programmeId?, classLabel, message, status (NEW, REPLIED,
  VISIT_BOOKED, ADMITTED, CLOSED), messages thread (EnquiryMessage), timestamps
- Shortlist, CompareSet
- Review: userId, target (school | institution | material), rating 1–5, comment, status (PENDING, PUBLISHED, REJECTED)
- Plan (FREE, STANDARD, FEATURED; priceUGX; features JSON), Subscription (listing, plan, start, end, status)
- Order + OrderItem (materials), Payment (Pesapal tracking id, merchant ref, method, status, raw IPN JSON),
  LibraryItem (userId, materialId), Earning (provider, order, gross, commission, fee, net), Payout (requested, approved, paid)
- Verification log: AuditLog (actorId, entity, entityId, action, before, after, reason, createdAt)
- Notification (in-app), NotificationLog (channel SMS/EMAIL, to, template, status, providerResponse, cost)
- SearchLog (category, query, filters JSON, resultsCount, clickedId, userId?, createdAt), SavedSearch (Phase 2 ready)
- Settings (commissionRate, featuredPerPage, etc.)

Add the right indexes: GIN trigram on names, full-text tsvector columns (generated) for schools, programmes, materials,
GiST on locations, B-tree on status/category/district/fees/price/rating.
Write a realistic seed: 30 schools across Kampala/Wakiso/Mukono/Jinja/Mbarara with fees and GPS points, 8 institutions
with 40 programmes, 60 materials, demo users for every role (print their logins), plans.
Run the migration and seed. Commit.
```

## Phase 2 — Auth & roles (API + web)

```text
Build authentication and authorization:

API (NestJS):
- POST /auth/register (phone, name, password, role LEARNER or PROVIDER or SCHOOL_ADMIN or INSTITUTION_ADMIN)
  → sends OTP by SMS → POST /auth/verify-phone
- POST /auth/login (phone or email + password) → access token (15 min) + refresh token (30 days, rotated) in httpOnly cookies
- POST /auth/refresh, POST /auth/logout, POST /auth/forgot-password (email link or SMS OTP), POST /auth/reset-password
- OTP: 6 digits, 10 min expiry, max 5 tries, rate limit per phone and per IP. Phone numbers normalised to +256 format.
- Roles guard + ownership guard (user must be a member of the school/institution they edit).
- GET /me

Notifications module (used here and later):
- NotificationService.send({ userId | phone | email, template, data, channels }) → queues a BullMQ job
- SmsProvider interface with EgoSmsProvider (read developers.pahappa.com for the exact HTTP API; credentials from env:
  EGOSMS_USERNAME, EGOSMS_PASSWORD, EGOSMS_SENDER_ID) and a ConsoleSmsProvider for development
- EmailProvider with Nodemailer SMTP (Brevo in production: smtp-relay.brevo.com, Mailpit in development)
- Email templates (React Email or MJML) in the brand colours: welcome, OTP, password reset, enquiry received,
  enquiry reply, listing approved/rejected, material approved/rejected, receipt, payout sent, subscription expiring
- Log every send in NotificationLog. Retry 3 times with backoff. Never block the request on SMS/email.
- SMS policy: send SMS only for OTP, new enquiry (to school/institution), enquiry reply (to parent),
  subscription expiring (3 days before). Everything else email + in-app.

Web (Next.js):
- /login, /register (choose account type with 4 clear cards), /verify, /forgot-password
- Auth context using the cookies, middleware to protect /dashboard/* by role
Tests for auth services and e2e for register → verify → login → refresh → logout. Commit.
```

## Phase 3 — Public site: home, search, advanced search, profiles

```text
Build the public website exactly like the approved prototype (docs/ has the screens). Server-render everything
for SEO.

Pages:
- / Home: hero with 3 category tabs (Schools / Universities & Colleges / E-Learning). The two search boxes and quick
  chips change per tab (see docs). Popular results grid, "How it works", CTAs for schools/institutions/providers.
- /search?category=schools|institutions|materials&q=&where=&filters…  (all filters live in the URL so searches can be shared)
  - Category tabs with counts, filter panel (left on desktop, bottom sheet on phones), active filter chips with ×,
    "Clear all", sort (Best match, Lowest price, Highest price, Top rated, Nearest, Newest, Most popular),
    List / Map toggle (Leaflet), result cards, pagination 20 per page ("Load more" on phones),
    "+ Compare" (max 3, same category) with a compare bar, empty state with suggestions.
  - Filters per category exactly as in docs/SEARCH_SPEC.md.
- /schools/[slug] School profile: gallery, badges, rating, tags, section nav, about, fees table with
  Boarding/Day toggle, facilities, admissions (requirements + key dates + places left), reviews with star breakdown,
  location map + directions link, sticky enquiry card (name, phone, class, message → "Send enquiry" → success state
  with link to track), Shortlist, Call, quick facts, similar schools.
- /institutions/[slug] and /programmes/[slug]: same pattern with programmes table, entry requirements, intakes,
  tuition per semester, campuses, hostels, "Enquire now".
- /materials/[slug]: cover, preview (first pages of PDF / short video clip), provider, reviews, price,
  "Download free" or "Buy" (Phase 5 handles payment).
- /compare?ids=… side-by-side table.
- SEO landing pages: /schools/[district], /schools/[district]/[level], /courses/[award]/[field], /materials/[level]/[subject]
  with proper titles, meta descriptions, JSON-LD (EducationalOrganization, Course, Product), sitemap.xml, robots.txt.

API:
- GET /search with the same params. Ranking for "Best match" as in docs/SEARCH_SPEC.md §5.
- GET /search/suggest?q= (autocomplete after 2 letters: names, programmes, subjects, districts; typo tolerant)
- Log every search in SearchLog (no personal data if not logged in).
- Performance target: < 300 ms API time for typical searches on the seed data; add EXPLAIN ANALYZE notes to docs/DECISIONS.md.

Write Playwright tests for the 12 acceptance tests in docs/SEARCH_SPEC.md §9. Commit.
```

## Phase 4 — Dashboards

```text
Build the dashboards exactly like the prototype (navy sidebar, KPI cards, white panels). All under /dashboard,
protected by role.

1. Learner (/dashboard): KPIs (shortlisted, open enquiries, new replies, library count), My enquiries with status
   badges and thread view + reply, Shortlist & compare table, My Library (open PDF in a secure viewer / stream video),
   Account settings.
2. School portal (/dashboard/school): KPIs (new enquiries, profile views 30d, shortlisted by parents, rating),
   Enquiry inbox (Reply → Mark visit booked → Mark admitted → Close, with thread), Profile editor (all fields,
   photos upload with drag & drop, reorder, cover photo), Fees & classes editor, Admissions editor, Staff users
   (invite by phone), Profile strength meter with tips, Plans & payments (upgrade CTA), Analytics.
3. Institution portal (/dashboard/institution): same as school plus Faculties & Programmes manager (CRUD, bulk import
   from Excel/CSV), intakes, campuses, "Most-enquired programmes" chart, intake campaign CTA.
4. Content Provider (/dashboard/provider): KPIs (available balance, sales this month, published, rating),
   sales chart (8 weeks), materials table with status, Upload flow (title, level, class, subject, curriculum, type,
   free/paid + price, file upload direct to S3 with a presigned URL, auto preview generation job for PDFs:
   first 3 pages watermarked), Earnings history, Request payout.
5. Admin (/dashboard/admin): KPIs (waiting for review, live schools, live institutions, published materials,
   revenue this month), Verification queue with filter tabs (All / Schools / Institutions / Materials / Reviews)
   and side-by-side "before / after" for edits, Approve / Reject (reason required) / Request changes,
   Users, Categories & lists (levels, subjects, districts, facilities), Featured placements, Plans & prices,
   Commission setting, Payout requests (approve → mark paid with reference), Reports with CSV/PDF export,
   AuditLog viewer, Search analytics (top searches, zero-result searches).
Every admin action writes to AuditLog and triggers the right notification. Tests for verification and enquiry flows.
Commit.
```

## Phase 5 — Payments (Pesapal), library and earnings

```text
Integrate Pesapal API 3.0 (read the official docs; env: PESAPAL_CONSUMER_KEY, PESAPAL_CONSUMER_SECRET,
PESAPAL_ENV=sandbox|live, PESAPAL_IPN_ID).

- PaymentsModule: get token, register IPN URL (script), SubmitOrderRequest, redirect user to Pesapal checkout
  (Mobile Money + card), callback page, IPN endpoint → GetTransactionStatus → update Payment (idempotent, safe to
  receive the same IPN many times), verify amounts.
- Uses: (a) School/Institution plan subscriptions (Standard, Featured) with start/end dates, expiry reminders
  (email 7 days before, SMS 3 days before), auto-downgrade to Free on expiry; (b) Material purchases →
  LibraryItem + Earning rows (gross, commission, Pesapal fee, net) → provider balance.
- Secure file delivery: paid files only via short-lived signed URLs (5 min) after checking LibraryItem;
  PDFs streamed with user watermark (name + phone) where possible; videos via HLS or signed MP4 range requests.
- Receipts by email, order history in dashboards.
- Payouts: provider requests (min amount from Settings), admin approves and marks paid with reference.
- Reconciliation report for admin (payments vs orders vs earnings), CSV export.
Tests with a mocked Pesapal. Commit.
```

## Phase 6 — PWA, performance, security, analytics

```text
- PWA: manifest, icons, service worker (next-pwa or Serwist): offline page, cache static assets and the last
  search results; "Add to home screen" prompt on phones.
- Image pipeline: uploads resized to webp in several sizes by a BullMQ worker (sharp); next/image with our loader.
- Performance: Lighthouse ≥ 90 on mobile for home, search and profile pages; lazy-load maps; cache public pages
  with ISR / revalidate tags; Redis cache for popular searches; Cloudflare cache headers.
- Security: Helmet headers, CSRF protection for cookie auth, rate limits on auth/search/enquiry/upload,
  file type + size checks and virus scan hook for uploads, SQL injection safe (Prisma only, parameterised raw SQL),
  audit of every admin action, account lockout after failed logins, privacy: phone numbers masked in school inbox
  until the parent sends the enquiry.
- GA4 events: search, filter_used, view_listing, shortlist, compare, enquiry_sent, purchase.
- Error tracking hook (Sentry-compatible, optional by env).
Commit.
```

## Phase 7 — Deployment on Contabo with Coolify

```text
Prepare production deployment for a Contabo VPS running Coolify:

1. Multi-stage Dockerfiles for apps/web (Next.js standalone) and apps/api (NestJS), small final images,
   non-root user, healthchecks. A worker entrypoint for BullMQ jobs (same api image, different command).
2. docker-compose.prod.yml (for reference / Coolify "Docker Compose" build pack): web, api, worker,
   postgres+postgis, redis, minio — with volumes and healthchecks. Also document the alternative of using
   Coolify's own Postgres/Redis resources.
3. GitHub Actions: build and push images to GitHub Container Registry on push to main (so the VPS does not have
   to build), then call the Coolify deploy webhook.
4. Prisma migrate deploy on release (one-off job before api starts).
5. Environment variable list for Coolify (web, api, worker) in docs/DEPLOY.md.
6. Domains: [yourdomain.ug] → web, api.[yourdomain.ug] → api, files.[yourdomain.ug] → MinIO (or Cloudflare R2).
   Cloudflare DNS + proxy, SSL (Coolify Let's Encrypt), www redirect.
7. Backups: Coolify scheduled Postgres backups daily to S3-compatible storage off the server (R2/Backblaze),
   MinIO bucket replication or nightly sync, and a restore test script.
8. Monitoring: Coolify alerts, uptime check for /health, log retention.
9. docs/DEPLOY.md step by step: install Coolify on Contabo (Ubuntu), connect GitHub, create resources,
   set env vars, first deploy, register Pesapal IPN URL, set EgoSMS sender ID, Brevo domain authentication
   (SPF, DKIM, DMARC records), Cloudflare Email Routing for info@ / support@.
Commit.
```

## Phase 8 — Final QA and handover

```text
- Run the full test suite and all Playwright flows on desktop and a 390px phone viewport.
- Go through every acceptance test in docs/SEARCH_SPEC.md and every flow in docs/CONCEPT.md; list pass/fail.
- Fix all issues found. Check accessibility (axe) on main pages.
- Write docs/ADMIN_GUIDE.md (how to verify listings, manage plans, approve payouts) and docs/SCHOOL_GUIDE.md
  (how a school lists itself and answers enquiries), short and simple, with screenshots from Playwright.
- Create a data import guide + Excel template for bulk loading schools, institutions and programmes.
- Final report: what is done, known limits, Phase 2 suggestions (saved searches & alerts, online applications,
  virtual tours, quizzes & live classes, mobile app).
```

---

## Handy follow-up prompts

- "Explain what you changed in plain English and list the files you touched."
- "Run lint, typecheck and all tests, then fix anything that fails."
- "Make this page look exactly like the screen in docs/[file] — compare carefully: spacing, colours, font sizes, badges."
- "Check this module for security problems (auth, ownership checks, input validation) and fix them."
- "Write a Playwright test for this flow and run it on a phone-size screen."
- "Prepare a short demo script I can follow to show the client every feature."
