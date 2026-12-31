# Search Specification

> Status: **DRAFT v0.1** (2026-12-04). Items marked **[CONFIRM]** need client sign-off.
> Applies to the home search, the category search pages (`/schools`, `/institutions`, `/materials`), SEO landing pages and `GET /search`.

## 1. Entry points

| Home tab                | Box 1 ("What")                                      | Box 2 ("Where")                                       | Quick chips                                                           |
| ----------------------- | --------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- |
| Schools                 | "School name or level" (e.g. _Primary boarding_)    | District, town or "Near me"                           | Nursery · Primary · O-Level · A-Level · Boarding · International      |
| Universities & Colleges | "Course, programme or institution" (e.g. _Nursing_) | District or "Anywhere"                                | Degrees · Diplomas · Certificates · Evening · Online · January intake |
| E-Learning              | "Subject, topic or title" (e.g. _S4 Chemistry_)     | Level (dropdown: Primary, O-Level, A-Level, Tertiary) | Past papers · Free · PLE · UCE · UACE · Video lessons                 |

Autocomplete (`GET /search/suggest?q=`) starts after **2 characters**, max 8 suggestions, grouped by type
(Schools / Institutions / Programmes / Subjects / Districts), typo tolerant (trigram similarity ≥ 0.3).

## 2. URL format

Each category has its own search page (search bar, advanced search, results); a search never leaves it.
The category is the path: `/schools`, `/institutions` (universities, colleges, programmes) and `/materials`
(e-learning). All other state lives in the URL so a search can be shared or bookmarked:

```
/schools?q=boarding&where=wakiso&level=PRIMARY&feesMax=1500000&boarding=BOARDING&sort=fees_asc&page=2
```

- Multi-value filters repeat the key or use commas: `curriculum=UNEB,CAMBRIDGE`.
- Unknown parameters are ignored. Invalid values are dropped (never a 500 error).
- The API (`GET /search`) still takes `category` (default `schools`); the web page adds it from the path.
- Old `/search?category=x&…` links redirect (308) to the category page with the same parameters.
- **Section pages** fix one filter of a category and have their own heading, search bar, advanced search and
  results; searching there stays there. The fixed filter is not in the URL and not offered as a filter.

  | Category     | Section pages (fixed filter)                                                                                                                                                                                     |
  | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Schools      | `/schools/nursery` (level=KINDERGARTEN), `/schools/primary` (PRIMARY), `/schools/secondary` (O_LEVEL,A_LEVEL)                                                                                                    |
  | Universities | `/universities` (type=UNIVERSITY), `/colleges` (COLLEGE), `/vocational` (TECHNICAL)                                                                                                                              |
  | E-Learning   | `/materials/past-papers`, `/materials/notes`, `/materials/revision-guides`, `/materials/e-books`, `/materials/videos`, `/materials/short-courses` (type=PAST_PAPER, NOTES, REVISION_GUIDE, EBOOK, VIDEO, COURSE) |

  Any link whose params hold exactly a section's filter goes to that section page (`searchHref` in
  `apps/web/src/lib/search-url.ts`, where the list of sections lives).

## 3. Filters per category

### 3.1 Schools (results are schools)

| Filter        | Param                  | Type      | Values                                                                                                                   |
| ------------- | ---------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------ |
| Level         | `level`                | multi     | KINDERGARTEN, PRIMARY, O_LEVEL, A_LEVEL                                                                                  |
| District      | `district`             | multi     | district slugs                                                                                                           |
| Distance      | `lat`,`lng`,`radiusKm` | number    | 2, 5, 10, 25, 50 km (only with a location)                                                                               |
| Fees per term | `feesMin`,`feesMax`    | UGX range | slider 0 – 5,000,000, step 50,000. Matches if **any** class fee (tuition) for the chosen boarding type is in range       |
| Boarding      | `boarding`             | single    | DAY, BOARDING, BOTH                                                                                                      |
| Gender        | `gender`               | single    | MIXED, GIRLS, BOYS                                                                                                       |
| Curriculum    | `curriculum`           | multi     | UNEB, CAMBRIDGE, IB, OTHER                                                                                               |
| Faith         | `religion`             | multi     | CATHOLIC, ANGLICAN, ISLAMIC, SDA, PENTECOSTAL, NON_DENOMINATIONAL, CHRISTIAN, OTHER                                      |
| Type          | `schoolType`           | multi     | the 14 types in `packages/shared/src/school-fields.ts`                                                                   |
| Ownership     | `ownership`            | multi     | the owner's list, same file                                                                                              |
| Rating        | `ratingMin`            | single    | 3, 4, 4.5                                                                                                                |
| Verified only | `verified`             | bool      | always true for the public (kept for admin/preview)                                                                      |
| Not said too  | `unsure`               | bool      | also schools that have not given their fees, day / boarding or gender, after the ones that fit; automatic when none fits |

### 3.2 Universities & Colleges (results are programmes; toggle `view=institutions` to list institutions)

| Filter               | Param                               | Type       | Values                                                                     |
| -------------------- | ----------------------------------- | ---------- | -------------------------------------------------------------------------- |
| Institution type     | `type`                              | multi      | UNIVERSITY, COLLEGE, TECHNICAL                                             |
| Award level          | `award`                             | multi      | CERTIFICATE, DIPLOMA, DEGREE, POSTGRAD                                     |
| Faculty / field      | `faculty`                           | multi      | e.g. health, business, education, engineering, ict, law, agriculture, arts |
| Study mode           | `mode`                              | multi      | DAY, EVENING, WEEKEND, ONLINE                                              |
| Intake               | `intake`                            | multi      | JAN, MAY, AUG                                                              |
| Tuition per semester | `tuitionMin`,`tuitionMax`           | UGX range  | 0 – 6,000,000, step 100,000                                                |
| Duration             | `durationMax`                       | months     | 6, 12, 24, 36, 48, 60                                                      |
| Location             | `district` / `lat`,`lng`,`radiusKm` | as schools |                                                                            |
| Accredited (NCHE)    | `accredited`                        | bool       |                                                                            |
| Hostels              | `hostels`                           | bool       |                                                                            |

### 3.3 E-Learning Materials

| Filter             | Param               | Type   | Values                                                    |
| ------------------ | ------------------- | ------ | --------------------------------------------------------- |
| Level              | `level`             | multi  | PRIMARY, O_LEVEL, A_LEVEL, TERTIARY                       |
| Class              | `class`             | multi  | P1–P7, S1–S6, Year 1–4                                    |
| Subject            | `subject`           | multi  | subject slugs                                             |
| Type               | `type`              | multi  | PAST_PAPER, NOTES, REVISION_GUIDE, EBOOK, VIDEO, COURSE   |
| Curriculum         | `curriculum`        | multi  | UNEB, CAMBRIDGE, OTHER                                    |
| Price              | `price`             | single | FREE, PAID ; plus `priceMin`,`priceMax` (UGX 0 – 100,000) |
| Provider type      | `providerType`      | multi  | TEACHER, PUBLISHER, SCHOOL, INSTITUTION                   |
| Rating             | `ratingMin`         | single | 3, 4, 4.5                                                 |
| Year (past papers) | `yearMin`,`yearMax` | number | 2000 – current                                            |

## 4. Sort options

| Label                | Param `sort` | Rule                                                                             |
| -------------------- | ------------ | -------------------------------------------------------------------------------- |
| Best match (default) | `relevance`  | Score in §5                                                                      |
| Lowest price         | `price_asc`  | Schools: lowest tuition in range; programmes: tuition/semester; materials: price |
| Highest price        | `price_desc` | reverse                                                                          |
| Top rated            | `rating`     | Bayesian average: `(v·R + m·C)/(v+m)`, m = 5, C = site mean                      |
| Nearest              | `distance`   | needs a location; otherwise hidden                                               |
| Newest               | `newest`     | verifiedAt / publishedAt desc                                                    |
| Most popular         | `popular`    | enquiries (listings) or sales+downloads (materials) in last 30 days              |

**Schools with fees first** (owner, 2026-12-31): in every order above, schools that have given their fees come before those
that have not; the chosen order applies inside each part. Featured stay on top of "Best match", and so does a school
whose own name was typed.

Ties are always broken by `id` so pagination is stable.

## 5. "Best match" ranking

Hard filters first (status VERIFIED/PUBLISHED + every filter chosen). Then score 0–100:

| Signal               | Weight | Notes                                                                                                          |
| -------------------- | ------ | -------------------------------------------------------------------------------------------------------------- |
| Text match           | 40     | `ts_rank` (full-text, name weighted A, tags/levels B, description C) + trigram similarity on name; 0 if no `q` |
| Distance             | 15     | only when location given: `1 − min(d, radius)/radius`                                                          |
| Profile completeness | 15     | `profileScore` 0–100                                                                                           |
| Rating × confidence  | 15     | Bayesian average (above) normalised to 0–1                                                                     |
| Response time        | 5      | ≤ 2 h = 1, ≥ 72 h = 0, linear between                                                                          |
| Recent popularity    | 10     | log-scaled views + enquiries (30 days)                                                                         |

Plan level **does not** change this score. **[CONFIRM]**

### Featured placement

- Up to **3** featured items per page (setting `featuredPerPage`), shown first, with a visible **Featured** badge —
  only with the default "Best match" sort. When the user picks another sort (price, rating, nearest…), results follow
  that order exactly and nothing is pinned.
- They must match **all** filters and the text query (text match > 0 when `q` is given).
- A featured item is not repeated lower on the same page.
- Featured items rotate fairly (random seed per day) when more than 3 qualify.

### Words in the search box

`q` is read before it is matched (2026-12-19, `apps/api/src/search/understand.ts`): level or class, day / boarding, gender,
religion, district or suburb, "under 800,000", "cheap" (lowest price first), "best" (top rated); courses: award, study
mode, type; materials: subject, class, kind, free. Only the words left over are looked for in names. Nothing found: a
second try with the spelling repaired. The answer has `readAs`, which the page shows as "Showing: …".
`GET /search/matches?q=` gives the numbers per category for the header search.

## 6. Results UI

- Category tabs with counts for the current query.
- (Changed 2026-12-19 by the owner.) The District dropdown is called Location: districts, "Near me", and any town, area or road (Google Maps or OpenStreetMap). A picked place sends `where` with its own `lat`, `lng`, `radiusKm`.
- (Changed 2026-12-10 by the owner.) No filter panel or sheet: three dropdowns above the list. Schools: Day or boarding, Gender, Location. Institutions: Award, Study mode, Location. Materials: Level, Type, Price. Sort, map view and "Near me" were removed from the page; their URL params still work.
- Active filter chips with × and "Clear all".
- List / Map toggle (Leaflet, markers clustered, map loads lazily).
- 20 results per page; numbered pagination on desktop, "Load more" on phones.
- "+ Compare" on each card (max 3, same category). Compare bar fixed at the bottom.
- Empty state: "No results for …" + suggestions: remove the most restrictive filter (show its count),
  nearby districts, spelling suggestion ("Did you mean …").

### Result cards

- **School:** cover photo, name, Verified badge, district, levels, boarding/gender chips, "Fees from UGX x / term",
  rating ★ (count), distance if known, Shortlist ♡, + Compare.
- **Programme:** programme name, institution + logo, award, duration, modes, next intake, "UGX x / semester", rating.
- **Material:** cover, title, type badge, level/class/subject, provider, rating, price or "Free", pages/duration.

## 7. Logging & analytics

Every search writes a `SearchLog` row: category, q, filters JSON, resultsCount, sort, page, userId (only if logged in),
anonymous session id (random, no IP stored), createdAt. Clicks update `clickedId`.
Admin sees top searches, zero-result searches and filter usage.

## 8. Performance

- API p95 < 300 ms for typical searches on seed data; suggest < 100 ms.
- Popular searches cached in Redis for 60 s; cache cleared when a listing is verified or changed.

## 9. Acceptance tests (Playwright)

| #     | Given / When                                                               | Then                                                                                                             |
| ----- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| AT-01 | Home, Schools tab, type "Primary" in What, "Wakiso" in Where, press Search | URL is `/schools?q=Primary&where=wakiso…`; only verified Wakiso schools offering Primary are shown               |
| AT-02 | Type "kampla" in the Where box                                             | Suggestions include "Kampala" (typo tolerant); no suggestions are requested before 2 characters                  |
| AT-03 | Set fees max 1,000,000 and Boarding = Boarding                             | Every card shows "Fees from" ≤ UGX 1,000,000 for boarding; chips "Up to UGX 1,000,000" and "Boarding" appear     |
| AT-04 | Remove one chip with ×, then "Clear all"                                   | Results and URL update each time; Clear all leaves only `q` (on the same category page)                          |
| AT-05 | Copy the URL of a filtered search into a new tab                           | Same results, same filters, same sort                                                                            |
| AT-06 | Sort "Lowest price"                                                        | Fees on cards are in ascending order across pages 1 and 2                                                        |
| AT-07 | Allow location, sort "Nearest", radius 5 km                                | Every result shows a distance ≤ 5 km, ascending (schools with fees first)                                        |
| AT-08 | Search where more than 3 featured schools exist                            | Max 3 cards with a "Featured" badge on the page, all matching filters; none appear for a filter they don't match |
| AT-09 | Add 3 schools to Compare, then try a 4th / a programme                     | 4th is blocked with a message; a different category is blocked with a message; Compare page shows 3 columns      |
| AT-10 | Search "zzqxw"                                                             | Empty state with suggestions; SearchLog row has resultsCount = 0                                                 |
| AT-11 | Phone viewport 360 px: open Filters                                        | Bottom sheet opens, "Show N results" applies filters, no horizontal page scroll                                  |
| AT-12 | A listing in PENDING or REJECTED state matches the query                   | It never appears in results, suggestions, the map or SEO pages                                                   |
