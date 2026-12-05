# Data import guide — load schools, institutions and programmes in bulk

Use this to load many listings at once, for example a district list from the Ministry, or institutions and
programmes collected by the field team. For a single institution adding its own courses, use the CSV import on its
dashboard (**Programmes → Import**) instead.

**Template:** [`docs/templates/import-template.xlsx`](templates/import-template.xlsx). Regenerate it with
`pnpm db:import-template`.

## 1. Fill the template

The workbook has four sheets: **Read me**, **Schools**, **Institutions** and **Programmes**.

- Row 1 holds the headers. Columns marked `*` are required. Row 2 explains each column, and hovering a header
  shows the same help.
- The grey row 3 is an example. Overwrite it or delete it; rows identical to the example are ignored.
- Codes come from drop-downs where possible: Boarding (`DAY`/`BOARDING`/`BOTH`), Type
  (`UNIVERSITY`/`COLLEGE`/`TECHNICAL`), Award (`CERTIFICATE`/`DIPLOMA`/`DEGREE`/`POSTGRAD`) and so on.
- **Lists** are comma-separated:
  - Levels `KINDERGARTEN,PRIMARY,O_LEVEL,A_LEVEL`
  - Curricula `UNEB,CAMBRIDGE,IB,OTHER`
  - Study modes `DAY,EVENING,WEEKEND,ONLINE`
  - Intakes `JAN,MAY,AUG`
- **District:** any Ugandan district name as it appears on the site, e.g. `Wakiso` or `Kampala`.
- **Money** is whole shillings (`1450000`; commas and "UGX" are tolerated). **Coordinates** are decimal degrees
  inside Uganda (`0.3476`, `32.5825`). They are optional, but without them the listing won't appear in "Near me"
  searches.
- **Phone:** `07XX XXX XXX` or `+256…`.
- **Programmes:** the _Institution_ column must match the **name or short name** of an institution on the
  Institutions sheet, or one already in the system that is not yet verified.

## 2. Check, then import

Run these from a checkout of this repository (after `pnpm install`), with `DATABASE_URL` in `packages/db/.env`
pointing at the target database. The production database is not exposed to the internet; reach it through an SSH
tunnel. Find the container IP with `docker inspect <postgres-container>`, then:

```bash
ssh -N -L 5433:<postgres-container-ip>:5432 deploy@<server>
# packages/db/.env: DATABASE_URL=postgresql://edu:<password>@127.0.0.1:5433/edu?schema=public
```

Then:

```bash
pnpm db:import ~/Downloads/wakiso-schools.xlsx --dry-run   # checks every row, writes nothing
pnpm db:import ~/Downloads/wakiso-schools.xlsx             # imports (all or nothing)
```

Each row gets a line in the output:

```
Schools      row    3  ok      Hilltop Primary School (Wakiso)
Schools      row    4  ERROR   District "Wakisso" not found
Institutions row    3  skipped Kampala Institute of Health Sciences (Kampala) already exists
```

- **ERROR:** fix the row in Excel and run again. If any row has an error, **nothing** is imported.
- **skipped:** a listing with the same name in the same district (or the same programme at the same institution)
  already exists. Imports never overwrite existing data, so it is safe to run the same file twice.

## 3. What happens next

1. Imported schools and institutions are **Pending**. They appear in **Admin → Verification queue** and are not
   public until a moderator approves each one, the same as listings that schools create themselves.
2. Programmes of a pending institution go live together with it.
3. Programmes for an institution that is **already live** are refused. Add those from the institution's
   dashboard so each change is checked.
4. **Owners:** imported listings have no owner yet. When the school or institution wants to manage its page, the
   owner registers as a school or institution account. A super admin then enters the owner's phone in the
   **Owner account** box on the listing's queue page (see [ADMIN_GUIDE.md](ADMIN_GUIDE.md)).
5. Fees, photos and admissions are added later by the owner, or by your team using the owner's dashboard during
   onboarding.

## Tips

- Import a district at a time (a few hundred rows). Check the dry run, then import.
- Keep the original spreadsheets: they are your record of where the data came from.
