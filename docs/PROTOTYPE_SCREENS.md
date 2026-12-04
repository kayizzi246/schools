# Prototype Screens

> Status: **DRAFT v0.1**. Clickable static prototype: open `docs/prototype/index.html` in a browser.
> Colours, fonts and radius come from `CLAUDE.md` → Design system. Layouts below are the reference for Phases 3–4.

## Global

- **Header (navy `#16324f`, 64 px):** logo "EDUCATION" (white) + "LISTING" (orange), Space Grotesk 700.
  Links: Schools · Universities & Colleges · E-Learning · For schools. Right: "Log in" (ghost white) + "List your school" (orange).
  Phone: logo + hamburger → full-height drawer.
- **Footer (navy-deep `#0f2740`):** 4 columns (Find, For providers, Company, Help) → stacked on phone.
- Page background `#f4f6f9`, max content width 1200 px, 16 px side padding on phone, 24 px on desktop.

## S1 — Home `/`

```
┌───────────────────────────── HEADER ─────────────────────────────┐
│  HERO (navy)                                                      │
│  "Find the right school, course or study material in Uganda"      │
│  [ Schools ][ Universities & Colleges ][ E-Learning ]   ← tabs    │
│  ┌ What ───────────────┐ ┌ Where ──────────┐ [ Search ] (orange)  │
│  chips: Nursery · Primary · O-Level · A-Level · Boarding …        │
├───────────────────────────────────────────────────────────────────┤
│  Popular schools near Kampala        (4-col card grid → 1 col)    │
│  How it works: 1 Search  2 Compare  3 Enquire / Download          │
│  CTA strip: For schools | For universities | For teachers         │
└────────────────────────────── FOOTER ─────────────────────────────┘
```

## S2 — Search results `/search`

```
Tabs: Schools (128) | Universities & Colleges (42) | E-Learning (310)
Chips: [Primary ×] [Wakiso ×] [Up to UGX 1,000,000 ×]  Clear all
┌ Filters (280px) ┐ ┌ 128 schools · Sort [Best match ▾] · [List|Map] ┐
│ Level  ☐ ☐ ☐ ☐   │ │ ┌card┐ photo | name ✔Verified | Featured     │
│ District …       │ │ │     Wakiso · Primary · Boarding · Mixed      │
│ Fees ═══●══      │ │ │     Fees from UGX 850,000/term  ★4.6 (32)    │
│ Boarding ○ ○ ○   │ │ │     [♡ Shortlist] [+ Compare] [View]          │
│ …                │ │ └────┘ × 20, pagination                       │
└──────────────────┘ └──────────────────────────────────────────────────┘
Compare bar (fixed bottom, navy): 2 of 3 selected  [Compare now]
```

Phone: filters → bottom sheet; cards full width; "Load more".

## S3 — School profile `/schools/[slug]`

```
Gallery (1 large + 4 small; phone = swipe carousel)
Name  ✔Verified  ★4.6 (32 reviews)   Wakiso · Primary · Boarding · Mixed · UNEB
Section nav (sticky): About | Fees | Facilities | Admissions | Reviews | Location
┌ main (2/3) ─────────────────────┐ ┌ sticky enquiry card (1/3) ─┐
│ About text, quick facts grid     │ │ Ask this school            │
│ Fees  [Boarding | Day] toggle    │ │ Name / Phone / Class ▾     │
│  Class | Tuition | Requirements  │ │ Message                    │
│ Facilities icon grid             │ │ [Send enquiry] (orange)    │
│ Admissions: requirements, dates, │ │ [♡ Shortlist] [📞 Call]     │
│  places left per class           │ └────────────────────────────┘
│ Reviews: 5-bar breakdown + list  │
│ Location map + "Get directions"  │
│ Similar schools (3 cards)        │
└──────────────────────────────────┘
```

Phone: enquiry card becomes a sticky bottom bar "Enquire" + "Call" opening a sheet.
Success state: green tick "Enquiry sent — the school usually replies within 4 hours" + "Track in My enquiries".

## S4 — Institution / programme pages

Same frame as S3. Institution page: programmes table (Programme | Award | Duration | Modes | Intakes | UGX/semester)
with search box and award filter; campuses list + map; hostels. Programme page: entry requirements, intakes,
tuition per semester, careers, "Enquire now".

## S5 — Material `/materials/[slug]`

Left: cover + preview viewer (3 watermarked pages / 60 s clip). Right card: price or "Free", type, level, class,
subject, pages, provider (avatar, rating), [Buy UGX 5,000] or [Download free]. Below: description, reviews, more from provider.

## S6 — Compare `/compare`

Sticky header row with up to 3 items (photo, name, remove ×). Rows: fees/tuition, levels/award, boarding, gender,
curriculum, facilities (✔/—), rating, response time, location. Phone: horizontal scroll in a box, first column sticky.

## S7 — Dashboards `/dashboard/*`

```
┌ navy sidebar 240px ┐ ┌ Top bar: page title · notifications 🔔 · avatar ┐
│ logo               │ │ KPI cards ×4 (white, 14px radius)                 │
│ Overview (active = │ │ ┌ panel ─────────────────────────┐ ┌ panel ───┐ │
│   navy-deep)       │ │ │ Enquiry inbox table + badges   │ │ Profile  │ │
│ Enquiries  (3)     │ │ │ New · Replied · Visit booked … │ │ strength │ │
│ Profile            │ │ └────────────────────────────────┘ └──────────┘ │
│ Fees & classes     │ └──────────────────────────────────────────────────┘
│ Admissions / Plans │
└────────────────────┘
```

Phone: sidebar → top bar with menu button; KPI cards 2×2; tables scroll horizontally in a box.

Status badges: New (amber) · Replied (purple) · Visit booked (blue) · Admitted (green) · Closed (grey `#eef1f4`/`#5b6774`)
· Pending (amber) · In review (blue) · Live/Verified/Published (green) · Rejected (red) · Featured (amber).

Dashboard variants: Learner, School, Institution (+ Programmes manager), Provider (+ sales chart, upload),
Admin (+ verification queue with before/after, payouts, settings, reports, audit log, search analytics).
