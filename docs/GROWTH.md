# Getting to 5,000 views a month

5,000 views a month is about 170 a day. If one visitor opens 4 pages, that is about 42 visitors a day.

## Do these first (only you can)

1. **Buy a real address**, for example a `.ug` or `.com` name. People do not trust or remember a number address, and
   everything below starts again from zero when the address changes. Then set `NEXT_PUBLIC_SITE_URL` and
   `NEXT_PUBLIC_API_URL` to it in Coolify and redeploy.
2. **Take off the demo schools and put in real ones.** Start with 50 real schools in Kampala and Wakiso, with real fees
   and real photos. Dashboard → Upload schools takes an Excel table.
3. **Tell Google.** The code of Google Search Console is in the site already (2027-01-02, `apps/web/src/app/layout.tsx`;
   `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` in Coolify replaces it). Open search.google.com/search-console, press Verify,
   then open Sitemaps and add `sitemap.xml`. Never take the code out: Google checks it again and again.
4. **Count visits.** Make a free Google Analytics 4 property and put its id (`G-…`) in `NEXT_PUBLIC_GA_ID`. Redeploy.

## Every week

- **Share lists from the site.** Every list of schools has a **Share** button: open "Schools in Mbarara" or your own
  filters, tap Share, pick a WhatsApp group.
- **Schools bring parents.** Ask each school to put its page link on its WhatsApp status and Facebook page.
- **Share one useful list**, not the home page: "Primary schools in Wakiso", "Bursaries open now", "Past papers".
  Good places: parents' WhatsApp groups, old students' groups, Facebook education groups. Follow each group's rules.
- **Add free past papers and notes.** Students come back for these often, and some later buy.
- **Follow the school year**: before each term opens, when PLE, UCE and UACE results come out, and at university intakes.

## Know what works

Add a code to the link you share, so Analytics shows where people came from:
`/schools/primary?utm_source=whatsapp` or `?utm_source=facebook`.

Look once a month at: visits, searches, messages sent to schools, and paid plans and materials. Messages to schools
matter most: a school that gets messages from parents has a reason to pay for a plan.

## Sales

- Show a Basic school how many times its page was viewed and what Standard adds, then offer it.
- `PESAPAL_ENV` must be `live` before anyone can really pay.
- If the parent pass is on, Google does not list school pages. Keep it off until the site has steady visitors.
