# Final report — Education Listing Platform (Uganda)

Date: 2026-12-05 · Phases 0–8 complete · Brand placeholder: `[BRAND NAME]`

## 1. What is built

A responsive, installable web platform where parents and students find and contact schools, universities and
colleges, and buy or download learning materials. Every listing and material is checked by an admin before it goes
live.

| Area                       | Done                                                                                                                                                                                                                                                                                            |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Public site**            | Home with three search tabs; typo-tolerant search and autocomplete; filters (bottom sheet on phones); list and map views; "Near me"; shareable URLs; school, institution, programme and material pages; compare up to 3; SEO landing pages (district × level, course fields, subjects); sitemap |
| **Learners**               | Phone + password sign-up with SMS code; shortlist; compare; enquiries with status tracking; reviews (moderated, one per item); My Library; purchases                                                                                                                                            |
| **Schools / institutions** | Profile, photos, fees, admissions, programmes (with CSV import), campuses, staff, enquiry inbox, plans and payments, analytics. Edits to fees, programmes or documents return to Pending while the live version stays visible                                                                   |
| **Providers**              | Upload materials (direct to storage, auto previews), sales and earnings, payout requests                                                                                                                                                                                                        |
| **Admin**                  | Verification queue with before/after view for edits; users; lists; featured; plans and commission; payouts; reports (CSV/PDF, incl. reconciliation); search analytics; audit log; linking owners to imported listings                                                                           |
| **Payments**               | Pesapal 3.0 (Mobile Money + card) for materials and plans; IPN plus a 30-minute reconcile job; idempotent fulfilment; receipts; renewals and reminders; watermarked paid PDFs                                                                                                                   |
| **Platform**               | PWA (offline page, cached last results); security headers; CSRF guard; rate limits; ClamAV upload scan; Redis search cache; GA4 events; Sentry-compatible error reports                                                                                                                         |
| **Operations**             | Docker images (api/worker/migrate, web); production compose; GitHub Actions → GHCR → Coolify; backup and restore-test scripts; bulk Excel import                                                                                                                                                |
| **Legal pages**            | Terms of use, Privacy policy (Uganda Data Protection and Privacy Act 2019), Refund policy: drafts for legal review                                                                                                                                                                              |
| **Docs**                   | CONCEPT, SEARCH_SPEC, PROTOTYPE_SCREENS, OPEN_QUESTIONS, DECISIONS, DEPLOY, ADMIN_GUIDE, SCHOOL_GUIDE, IMPORT_GUIDE (+ Excel template)                                                                                                                                                          |

Stack as agreed: Next.js 15 (React 19, Tailwind 4) · NestJS 11 · Prisma 6 + PostgreSQL 16/PostGIS · Redis/BullMQ ·
S3-compatible storage · EgoSMS · Brevo · Pesapal · Coolify on Contabo. No Vue: one front-end framework (React)
keeps the bundle small and the team's work in one codebase (see DECISIONS.md).

## 2. QA results

### Test suites (final run, 2026-12-05)

| Suite                                                                                                        | Result                                                                    |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Lint + typecheck (all 4 packages)                                                                            | clean                                                                     |
| Shared unit tests (money, phone, slugs, schemas)                                                             | 20 / 20 passed                                                            |
| API unit tests                                                                                               | 4 / 4 passed                                                              |
| API e2e (auth, search, enquiries, dashboards, payments, security, owner linking, health)                     | 35 / 35 passed                                                            |
| Playwright, **desktop 1280 px + phone 390 px** (search, enquiry, purchase, dashboards, login, accessibility) | 67 passed, 5 skipped (desktop-only flows not repeated on phone), 0 failed |
| Docker images built and smoke-tested (migrate, API health as non-root, web pages, worker heartbeat)          | passed                                                                    |
| Restore test of a real database dump into a fresh PostGIS container                                          | passed                                                                    |

### Search acceptance tests (docs/SEARCH_SPEC.md)

| #     | Test                                                              | Result | Automated in  |
| ----- | ----------------------------------------------------------------- | ------ | ------------- |
| AT-01 | Home search → shareable URL, only verified Wakiso primary schools | Pass   | web e2e       |
| AT-02 | "kampla" suggests Kampala; nothing before 2 letters               | Pass   | web e2e       |
| AT-03 | Fees ≤ 1,000,000 + Boarding; chips shown                          | Pass   | web + API e2e |
| AT-04 | Remove chip, Clear all keeps category and q                       | Pass   | web e2e       |
| AT-05 | Copied URL gives same results, filters, sort                      | Pass   | web e2e       |
| AT-06 | Lowest price sorted across pages 1–2                              | Pass   | web e2e       |
| AT-07 | Nearest within 5 km, ascending                                    | Pass   | web e2e       |
| AT-08 | Max 3 Featured, always matching filters                           | Pass   | web + API e2e |
| AT-09 | Compare: 4th and other-category blocked; 3 columns                | Pass   | web e2e       |
| AT-10 | "zzqxw" empty state + SearchLog resultsCount 0                    | Pass   | web + API e2e |
| AT-11 | 360 px filters bottom sheet, "Show N results", no sideways scroll | Pass   | web e2e       |
| AT-12 | Pending/rejected never in results, suggestions, map, SEO pages    | Pass   | web + API e2e |

### Core flows (docs/CONCEPT.md)

| Flow                                                                                                 | Result | Evidence                                                                                                                         |
| ---------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------- |
| F1 Parent finds a school and sends an enquiry (incl. sign-up with SMS code, status changes, replies) | Pass   | enquiry.spec (desktop + phone), enquiry.e2e, dashboards.spec                                                                     |
| F2 Student finds a programme and enquires                                                            | Pass   | search.e2e (programme results, filters), enquiry.e2e (programme-linked enquiry; a programme from another institution is refused) |
| F3 Learner gets a material (free claim, paid via Pesapal mock, My Library, receipt, watermark)       | Pass   | purchase.spec, payments.e2e                                                                                                      |
| F4 School lists itself → Pending → Verified; edits back to Pending with live version kept            | Pass   | dashboards.e2e, dashboards.spec                                                                                                  |
| F5 Provider sells a material → earnings → payout request/approve/paid                                | Pass   | payments.e2e, dashboards.e2e                                                                                                     |
| F6 Admin verification queue, decisions, audit log, notifications                                     | Pass   | dashboards.e2e, dashboards.spec                                                                                                  |

### Accessibility (axe, WCAG 2.1 AA)

Checked on desktop and phone: home, the three search pages, school/institution/material profiles, for-schools,
login, register, compare, offline, terms, privacy, refunds, the school dashboard, the enquiry inbox and the admin queue. **No violations
remain.** Fixed during QA:

- the logo link's accessible name;
- star ratings needed a role;
- the notification bell's name;
- heading contrast on "For schools";
- list markup;
- the list/map toggle had no name on phones;
- scrollable tables could not be reached by keyboard.

### Bugs found and fixed in the final phases

- **Signed-in users treated as guests.** Buy, Shortlist, Send enquiry and Review treated a signed-in user as a
  guest if they tapped before their account had loaded, which sent them to the login page on slow phones.
  They now wait for the account to load.
- **Rate limits during local tests.** Repeated local test runs hit the rate limits. Fixed with a
  `THROTTLE_MULTIPLIER` setting, which must be 1 in production and is checked at start-up.
- **Production install failed** on the git-hook setup step. Fixed.
- **Worker healthcheck started late:** it missed the first heartbeat. Fixed.

## 3. Known limits (MVP)

- **Payouts are manual.** Admin pays by MoMo or bank, then marks the payout paid. No automatic disbursement API.
- **Payments are only tested against the mock.** Pesapal has been exercised only through the built-in mock; run
  one sandbox purchase and one live purchase after deploying (DEPLOY.md §4). The same applies to real EgoSMS and
  Brevo delivery: they are wired up but only proven in production.
- **Videos are not watermarked.** They stream through short-lived signed links; PDFs over 40 MB are not stamped.
  HLS streaming is not built yet.
- **Maps** use Leaflet with OpenStreetMap tiles (free, fair-use limits). Switching to Google Maps or Mapbox means
  replacing the map component; no provider interface exists yet.
- **Email allowance:** the Brevo free plan allows 300 emails a day. Upgrade once sign-ups grow.
- **Single server:** one VPS with no high availability. Recovery is from backups (daily database dump, nightly
  file sync).
- **English only.** Luganda/Swahili are not included.
- **Business rules still unconfirmed.** The items in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md) use the defaults
  shown there: commission 20%, who bears the Pesapal fee, payout minimum, refunds, plan prices and lengths.
  Please confirm them.
- **Placeholders to replace:** the brand name (`[BRAND NAME]`), domain, logo and support email. The Terms,
  Privacy and Refunds pages are drafts that describe how the platform works and are marked for legal review
  (OPEN_QUESTIONS 18–19).

## 4. Suggested Phase 2

1. **Saved searches and alerts:** "tell me when a boarding primary school in Wakiso lists fees under 1M"
   (SMS/email/push).
2. **Online applications:** apply to a school or programme with documents, application fee via Pesapal, and an
   admissions pipeline in the dashboard.
3. **Virtual tours:** 360° photos and short video tours on profiles.
4. **Quizzes and live classes:** practice quizzes for PLE/UCE/UACE, timed papers with marking, and paid live
   classes (Zoom/Jitsi) for providers.
5. **Mobile app:** wrap the PWA (Capacitor or TWA) for the Play Store, add push notifications and offline My
   Library.
6. **Automatic payouts:** MoMo disbursement API (MTN/Airtel or Pesapal B2C) once volumes justify it.
7. **School verification partners:** Ministry of Education data feeds for faster checks; review responses by
   schools.
8. **Growth:** referral codes for providers, and sponsored "scholarship" listings.

## 5. Handover checklist

- [ ] Confirm the open business rules in [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md).
- [ ] Choose the brand name and domain; replace `[BRAND NAME]` and `example.ug`.
- [ ] Create the accounts: Contabo, GitHub, Cloudflare, Pesapal (sandbox → live), EgoSMS (sender ID), Brevo,
      R2/B2 for backups, and optionally Sentry/GlitchTip and GA4.
- [ ] Follow [DEPLOY.md](DEPLOY.md) step by step, then run the release checklist at its end.
- [ ] Train moderators with [ADMIN_GUIDE.md](ADMIN_GUIDE.md), and send [SCHOOL_GUIDE.md](SCHOOL_GUIDE.md) to
      the first schools.
- [ ] Load the first districts with [IMPORT_GUIDE.md](IMPORT_GUIDE.md).
