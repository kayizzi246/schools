# Concept Paper — Education Listing Platform (Uganda)

> Status: **DRAFT v0.1** (2026-12-04). Written from the project brief in `CLAUDE.md`.
> Items marked **[CONFIRM]** are assumptions the client must confirm before they are built.

## 1. Problem

Parents, students and adult learners in Uganda struggle to find reliable, comparable information about education:

- **Schools:** fees, requirements, boarding options and admission dates spread across WhatsApp groups, word of mouth,
  newspaper adverts and printed circulars. Fees are hard to compare, and many school websites are out of date or missing.
- **Universities & colleges:** programme lists, entry requirements, intakes and tuition are buried in PDFs. Learners
  can't easily compare similar programmes across institutions, or check accreditation.
- **Learning materials:** past papers, notes and revision guides are passed around as photocopies or low-quality scans.
  Teachers who write good material have no simple way to sell it, and buyers can't judge quality before paying.

Schools and institutions in turn struggle to reach parents cheaply and to manage the enquiries they get.

## 2. Solution

One trusted, mobile-first website (installable as an app / PWA) with three categories:

| Category                | What users find                                                              | What users do                                                          |
| ----------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Schools                 | Nursery/Kindergarten, Primary, Secondary (O & A Level)                       | Search by area, fees, boarding, curriculum → compare → enquire         |
| Universities & Colleges | Universities, colleges, technical/vocational institutes and their programmes | Search programmes by award, field, intake, tuition → compare → enquire |
| E-Learning Materials    | Past papers, notes, revision guides, e-books, video lessons, short courses   | Preview → download free or buy with Mobile Money/card → My Library     |

**Trust is the product:** every listing and every material is checked by an admin before it goes live. Paid
"Featured" placements are always labelled and never shown when they don't match the user's filters.

## 3. Users and goals

| User                                          | Main goals                                                                                    |
| --------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Parent                                        | Find a nearby school within budget, compare fees & facilities, ask questions, book a visit    |
| Student / learner                             | Find a programme they qualify for, compare tuition & intakes, get revision materials          |
| School (admin + staff)                        | Keep an accurate profile, receive and answer enquiries, track admissions, get more visibility |
| Institution (admin + staff)                   | Publish programmes and intakes, receive enquiries per programme, run intake campaigns         |
| Content provider (teacher, publisher, school) | Upload materials, sell them, see sales, get paid by Mobile Money                              |
| Moderator                                     | Verify listings, materials and reviews quickly and fairly                                     |
| Super admin                                   | Run the business: plans, prices, commission, payouts, reports, users                          |

## 4. Core user flows

### F1 — Parent finds a school and sends an enquiry

1. Home → Schools tab → "What" (level, e.g. "Primary boarding") + "Where" (district / "Near me").
2. Search results with filters (fees range, boarding, gender, curriculum…), list or map view.
3. Opens school profile → checks fees table (Day/Boarding toggle), admissions dates, reviews.
4. Adds up to 3 schools to Compare → side-by-side table.
5. Sends an enquiry (name, phone, class, message). If not logged in, signs up with phone + OTP inline.
6. School gets SMS + in-app alert → replies → parent gets SMS + in-app alert → status moves
   New → Replied → Visit booked → Admitted → Closed.

### F2 — Student finds a programme

1. Home → Universities & Colleges tab → "Course" + "Where".
2. Results are **programmes** by default, grouped by institution, with filters (award, faculty, study mode, intake,
   tuition, duration, accredited, hostels).
3. Programme page → entry requirements, tuition per semester, intakes → "Enquire now" (same enquiry flow, linked to the programme).

### F3 — Learner gets a material

1. Home → E-Learning tab → subject / level search.
2. Material page → preview (first 3 watermarked pages or short video clip), reviews, provider.
3. Free: "Download free" (login required) → added to My Library.
   Paid: "Buy" → Pesapal checkout (MTN MoMo, Airtel Money, card) → IPN confirms → My Library → receipt by email.
4. Paid files open only in the secure viewer / via short-lived links, watermarked with the buyer's name + phone.

### F4 — School lists itself

1. Register → "I represent a school" → phone OTP → create school (basic info, location pin, levels, contacts,
   registration number + document upload).
2. Status **Pending** → moderator checks documents and details → **Verified** (live) or **Rejected** (reason given).
3. School completes profile (photos, fees, facilities, admissions) — profile strength meter shows what's missing.
4. Later edits to fees, programmes or documents go back to Pending; the current live version stays visible until approved.
5. Optional upgrade to Standard or Featured plan via Pesapal.

### F5 — Provider sells a material

1. Register as provider → provider profile (type, payout Mobile Money number).
2. Upload → metadata + file (direct to storage) → auto preview generated → **In review**.
3. Moderator approves → **Published**. Each sale creates an Earning (gross − commission − Pesapal fee = net).
4. Provider requests payout (≥ minimum) → admin approves → pays manually → marks paid with reference → provider notified.

### F6 — Admin verification

Queue with tabs (All / Schools / Institutions / Materials / Reviews), oldest first. For edits a side-by-side
before/after view. Actions: Approve / Reject (reason required) / Request changes. Each action is written to the
AuditLog and notifies the owner.

## 5. Business model

| Revenue stream      | Detail                                                                                                                                                                                                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Listing plans       | **Free** (basic profile, enquiries), **Standard** (full gallery, analytics, priority in ranking signals that don't override relevance), **Featured** (labelled Featured slots, max 3 per results page). Prices **[CONFIRM]**, e.g. Standard UGX 150,000/term, Featured UGX 400,000/term. |
| Material commission | Default 20% of each paid sale, set by super admin. Who pays the Pesapal fee is a setting **[CONFIRM default: provider]**.                                                                                                                                                                |
| Later               | Intake campaigns, sponsored SMS to opted-in learners, online applications (Phase 2).                                                                                                                                                                                                     |

## 6. Rules that build trust

- Only **Verified** listings and **Published** materials appear publicly.
- Featured: max 3 per page, always labelled, must match filters.
- Reviews are moderated, and each user can review each item once. Only logged-in users with a verified phone can review.
- Fees shown with the year they apply to; old fees clearly marked.
- Parent phone numbers are hidden from schools until the parent sends an enquiry.
- Money is stored as whole UGX; times are stored in UTC and shown in Kampala time.

## 7. Scope

**MVP (this build):** everything in Phases 0–8 of `docs/BUILD_PROMPTS.md`.

**Phase 2 (later):** saved searches & alerts, online applications with document upload, virtual tours,
quizzes & live classes, native mobile apps, Luganda / Swahili interface, school transport routes.

## 8. Success measures (first 6 months after launch) **[CONFIRM targets]**

- 500 verified schools, 40 institutions, 1,000 published materials
- 20,000 monthly searches; < 10% zero-result searches
- Median enquiry response time < 24 h
- 3% of material page views convert to a download or purchase

## 9. Risks and mitigations

| Risk                           | Mitigation                                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Fake or outdated listings      | Document check at verification; edits re-checked; "Report this listing" link; annual re-verification |
| Low-end phones, expensive data | PWA, small pages, webp images, Lighthouse ≥ 90 mobile, offline last results                          |
| Pirated / copied materials     | Copyright declaration at upload, takedown flow, watermarking, provider strikes                       |
| Payment disputes               | Idempotent IPN handling, reconciliation report, receipts, admin refund note                          |
| SMS costs                      | SMS only for OTP, new enquiry, enquiry reply, subscription expiring; rest email + in-app             |
